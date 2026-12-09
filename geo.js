/*
 * Geometría y rutas reales del campus (RF-07). Funciones puras sobre window.PN_CAMPUS (campus.js) y los caminos interiores
 * (window.PN_CAMINOS de caminos.js, más los locales que pasa app.js con ponerCaminos): sin DOM, para poder probarlas en
 * Node (al final se exportan con module.exports). Pruebas: `node herramientas/prueba_geo.js`.
 * Se carga después de campus.js y caminos.js, y antes de app.js.
 *
 * Por qué así:
 *   - Coordenadas locales en metros (x = este, y = norte) alrededor del centro del campus: el campus mide ~400 m, así que la
 *     proyección equirectangular tiene un error despreciable y las cuentas (distancias, proyecciones, ángulos) son simples.
 *   - La ruta va por la red peatonal de OpenStreetMap (footway, steps, service…) con Dijkstra. El origen y el destino casi
 *     nunca están sobre un camino: se "enganchan" al nodo más cercano de la componente conexa principal y se dibuja el tramo
 *     recto que falta. Si el enganche queda más lejos que ir en línea recta, o no hay red, la ruta es la línea recta.
 *   - Los pasos (instrucciones) salen de los ángulos entre tramos: un giro de más de GIRO_MIN grados es "Gira"; un tramo de
 *     escaleras es "Toma las escaleras". Cada paso tiene `m` = metros que dura, como esperaba la guía simulada de app.js.
 */
(function(raiz){
'use strict';
var C=raiz.PN_CAMPUS;
var R=6371000, LAT0=8.29713, LNG0=-62.71165, KX=Math.cos(LAT0*Math.PI/180)*111320, KY=110574;
var GIRO_MIN=35;        // grados: por debajo, un cambio de dirección del camino no merece instrucción
var AVISO_GIRO=20;      // metros antes del giro en que la indicación pasa de "Sigue recto" a "Gira…"
var RADIO_CAMPUS=700;   // metros desde el centro: más lejos, "Tu ubicación" no sirve como partida

function aXY(p){return [(p[1]-LNG0)*KX,(p[0]-LAT0)*KY]}
function aLL(q){return [LAT0+q[1]/KY,LNG0+q[0]/KX]}
// Distancia en metros entre [lat,lng].
function dist(a,b){var p=aXY(a),q=aXY(b);return Math.hypot(p[0]-q[0],p[1]-q[1])}
// Rumbo de a hacia b en grados (0 = norte, 90 = este), como una brújula.
function rumbo(a,b){var p=aXY(a),q=aXY(b);return (Math.atan2(q[0]-p[0],q[1]-p[1])*180/Math.PI+360)%360}
// Diferencia de ángulos en (−180, 180]: positiva = a la derecha.
function difAng(a,b){var d=((b-a)%360+540)%360-180;return d===-180?180:d}
function enCampus(p){return dist(p,[LAT0,LNG0])<=RADIO_CAMPUS}

// Punto dentro de polígono [[lat,lng]...] (ray casting).
function dentro(p,pol){
  var x=p[1],y=p[0],r=false;
  for(var i=0,j=pol.length-1;i<pol.length;j=i++){
    var xi=pol[i][1],yi=pol[i][0],xj=pol[j][1],yj=pol[j][0];
    if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))r=!r;
  }
  return r;
}
// Centro aproximado de un polígono (promedio de vértices: suficiente para edificios).
function centro(pol){var a=0,b=0;pol.forEach(function(p){a+=p[0];b+=p[1]});return [a/pol.length,b/pol.length]}
/*
 * Zona de un punto: el edificio con nombre que lo contiene, o "Junto a <edificio>" si hay uno con nombre a menos de 40 m,
 * o "Campus UCAB Guayana". Es el `b` (zona) que app.js muestra en "Zona › Piso".
 */
function zona(p){
  if(!C)return 'Campus UCAB Guayana';
  var con=C.edificios.filter(function(e){return e.n&&dentro(p,e.p)})[0];
  if(con)return con.n;
  var mejor=null,dm=40;
  C.edificios.forEach(function(e){if(!e.n)return;var d=dist(p,centro(e.p));if(d<dm){dm=d;mejor=e}});
  return mejor?'Junto a '+mejor.n:'Campus UCAB Guayana';
}

/*
 * ---------- Caminos interiores (puntos intermedios) ----------
 * OSM no tiene pasillos ni escaleras por dentro de los edificios: sin esto, el último tramo era una recta que cruzaba
 * paredes. El personal marca CAMINOS: cadenas de puntos {lat, lng, f (piso), t?:'puerta'} donde cada punto queda unido al
 * anterior (caminos.js publicados + cambios del teléfono, que app.js pasa con ponerCaminos). Sus puntos se suman al MISMO
 * grafo que OSM y Dijkstra elige: la ruta pasa por ellos solo si es el camino más corto. (Se descartó "ir al punto
 * intermedio más cercano y luego al siguiente": un punto 5 m detrás del origen hacía retroceder; decisión 2026-12-03.)
 *   - Escalera implícita: dos puntos seguidos con distinto piso son un tramo de escalera (no hay tipo "escalera").
 *   - Dos puntos del mismo piso a menos de FUNDIR m son el mismo nodo: así un camino nuevo puede salir de otro (ramas).
 *   - Unión con el exterior: solo las PUERTAS de planta baja se unen al nodo OSM más cercano (≤ UNION m). Si un grupo de
 *     caminos unidos no tiene ninguna puerta, se une su primer punto marcado. No se unen todos los extremos porque un
 *     camino que termina en un salón junto a la pared se uniría a la acera de afuera atravesando el muro.
 *   - Un camino sin unión (ni puerta ni primer punto en planta baja cerca de OSM) queda fuera de la componente principal
 *     y se ignora, como los trozos sueltos de OSM.
 */
var CAM=raiz.PN_CAMINOS||[];
var ALTO_PISO=3.5;   // metros por piso: la misma suposición que el barómetro de app.js (sin medir en el campus)
var UNION=40, FUNDIR=1.5;
function ptValido(q){return q&&isFinite(+q.lat)&&isFinite(+q.lng)}
// Cambia los caminos (publicados + locales) y obliga a rehacer el grafo en la próxima ruta.
function ponerCaminos(l){CAM=Array.isArray(l)?l:[];G=null}

/* ---------- Grafo: se arma una sola vez (o al cambiar los caminos) ---------- */
// pos[i] = [lat,lng]; piso[i] (OSM = 0); cam[i] = nodo de un camino interior; puerta[i] = punto marcado como puerta.
var G=null;
function grafo(){
  if(G)return G;
  G={ady:[],tipo:{},principal:[],pos:[],piso:[],cam:[],puerta:{}};
  if(!C)return G;
  var N=C.nodos,i,j;
  for(i=0;i<N.length;i++){G.ady.push([]);G.pos.push(N[i]);G.piso.push(0);G.cam.push(false)}
  function unir(a,b,t,costo){
    var d=costo!=null?costo:dist(G.pos[a],G.pos[b]);
    if(t==='steps')d*=1.5;   // subir escalones cuesta más que caminar: se prefiere la rampa o el camino si es parecido
    G.ady[a].push([b,d]);G.ady[b].push([a,d]);
    if(t==='steps')G.tipo[a+'-'+b]=G.tipo[b+'-'+a]='steps';
  }
  C.vias.forEach(function(v){for(var k=1;k<v[1].length;k++)unir(v[1][k-1],v[1][k],v[0])});
  C.puentes.forEach(function(p){unir(p[0],p[1],'puente')});
  // Caminos interiores: nodos después de los de OSM.
  var primero=N.length;
  function nodoCam(q){
    var p=[+q.lat,+q.lng],f=+q.f||0;
    for(var k=primero;k<G.pos.length;k++)if(G.piso[k]===f&&dist(G.pos[k],p)<FUNDIR)return k;
    G.ady.push([]);G.pos.push(p);G.piso.push(f);G.cam.push(true);
    return G.pos.length-1;
  }
  CAM.forEach(function(c){
    var ids=(c&&c.pts||[]).filter(ptValido).map(function(q){var k=nodoCam(q);if(q.t==='puerta')G.puerta[k]=true;return k});
    for(var k=1;k<ids.length;k++){
      var a=ids[k-1],b=ids[k],df=Math.abs(G.piso[a]-G.piso[b]);
      if(a===b)continue;
      if(df)unir(a,b,'steps',dist(G.pos[a],G.pos[b])+df*ALTO_PISO);
      else unir(a,b,'interior');
    }
  });
  // Grupos de caminos unidos entre sí (todavía sin OSM) y su unión con el exterior.
  var grupo={};
  for(i=primero;i<G.pos.length;i++){
    if(grupo[i])continue;
    var miembros=[i],pila=[i];grupo[i]=true;
    while(pila.length){var u=pila.pop();G.ady[u].forEach(function(e){if(!grupo[e[0]]){grupo[e[0]]=true;miembros.push(e[0]);pila.push(e[0])}})}
    var pb=miembros.filter(function(k){return G.piso[k]===0}).sort(function(x,y){return x-y});
    var unidos=pb.filter(function(k){return G.puerta[k]});
    if(!unidos.length&&pb.length)unidos=[pb[0]];   // el menor índice es el primer punto marcado del grupo
    unidos.forEach(function(k){
      var mejor=-1,dm=UNION;
      for(j=0;j<primero;j++){var d=dist(G.pos[k],G.pos[j]);if(d<dm){dm=d;mejor=j}}
      if(mejor>=0)unir(k,mejor,'union',dm*FUERA);
    });
  }
  // Componente conexa más grande: solo se engancha a ella (los trozos sueltos dejarían rutas imposibles).
  var n=G.pos.length,comp=new Array(n),mayor=-1,tam=0,id=0;
  for(i=0;i<n;i++){
    if(comp[i]!==undefined)continue;
    var pila2=[i],m=0;comp[i]=id;
    while(pila2.length){var v=pila2.pop();m++;G.ady[v].forEach(function(e){if(comp[e[0]]===undefined){comp[e[0]]=id;pila2.push(e[0])}})}
    if(m>tam){tam=m;mayor=id}
    id++;
  }
  for(i=0;i<n;i++)if(comp[i]===mayor)G.principal.push(i);
  return G;
}
/*
 * Piso en el que se engancha un punto: el pedido si hay nodos de la red en ese piso a menos de 60 m; si no, planta baja.
 * Sin caminos interiores todo es planta baja y la ruta es la de antes (la guía termina con "Entra y sube al piso N").
 */
function pisoEf(p,f){
  f=+f||0;
  if(!f)return 0;
  var g=grafo();
  return g.principal.some(function(i){return g.piso[i]===f&&dist(p,g.pos[i])<=60})?f:0;
}
function nodoCercano(p,f){
  var g=grafo(),mejor=-1,dm=Infinity;
  g.principal.forEach(function(i){if(g.piso[i]!==(f||0))return;var d=dist(p,g.pos[i]);if(d<dm){dm=d;mejor=i}});
  return {i:mejor,d:dm};
}
/*
 * Dijkstra desde el DESTINO con varias fuentes: cada nodo a menos de ENGANCHE m del destino empieza con la distancia
 * recta hasta él. Así no importa a qué nodo concreto se enganche el destino. O(n²) con ~650 nodos: < 10 ms.
 * Dentro de un edificio con camino interior cerca, se engancha al punto interior más cercano: la acera o un punto más
 * lejano del pasillo podrían ganar al cálculo y hacer que la ruta atraviese una pared.
 */
var ENGANCHE=30, FUERA=1.5;   // FUERA: caminar fuera de un camino de OSM (césped, entre edificios) cuesta más
function cercanos(p,f){
  f=f||0;
  var g=grafo(),l=g.principal.filter(function(i){return g.piso[i]===f&&dist(p,g.pos[i])<=ENGANCHE});
  if(!f&&C.edificios.some(function(e){return dentro(p,e.p)})){
    var int=l.filter(function(i){return g.cam[i]});
    if(int.length)l=int;
  }
  if(!l.length){var n=nodoCercano(p,f);if(n.i>=0)l=[n.i]}
  // Dentro del edificio, enganchar a todos los puntos cercanos permite saltarse pasillos y atravesar paredes.
  if(l.length&&g.cam[l[0]])l=[l.reduce(function(a,b){return dist(p,g.pos[a])<=dist(p,g.pos[b])?a:b})];
  return l;
}
function dijkstraDesde(fuentes,p){
  var g=grafo(),n=g.ady.length,dd=new Array(n),sig=new Array(n),hecho=new Array(n),i;
  for(i=0;i<n;i++){dd[i]=Infinity;sig[i]=-1}
  fuentes.forEach(function(f){dd[f]=dist(p,g.pos[f])*FUERA});
  for(;;){
    var u=-1,m=Infinity;
    for(i=0;i<n;i++)if(!hecho[i]&&dd[i]<m){m=dd[i];u=i}
    if(u<0)break;
    hecho[u]=true;
    g.ady[u].forEach(function(e){var v=e[0],nd=dd[u]+e[1];if(nd<dd[v]){dd[v]=nd;sig[v]=u}});
  }
  return {dd:dd,sig:sig};
}

/*
 * Ruta de `a` a `b` ([lat,lng]). Devuelve {pts:[[lat,lng]...], acum:[metros hasta cada punto], total, esc:[índices de
 * tramos que son escaleras], recta:true si no se usó la red}.
 * Lección del 2026-12-02: enganchar el origen al nodo MÁS CERCANO daba 1021 m desde un punto junto a la Vía Colombia
 * hasta la Biblioteca (el nodo más cercano era de la avenida y la ruta la rodeaba). Ahora, entre los nodos a menos de
 * ENGANCHE m del origen, se elige el que minimiza (tramo recto hasta él × FUERA + red hasta el destino). Y si aun así la ruta
 * sale más de 2,5 veces la línea recta + 60 m, se usa la línea recta: un desvío así es casi seguro un hueco en OSM.
 *
 * Pisos (caminos interiores): `o` = {fa, fb}, piso del origen y del destino (0 si no se pasan). Cada uno se engancha en su
 * piso si hay caminos ahí (ver pisoEf). Además devuelve pisos[] (piso de cada punto), puerta[] e interior[] (por punto) y
 * pisoFin: el piso al que llega la ruta (si es menor que el del destino, la guía dice "Entra y sube al piso N").
 * En acum, un tramo de escalera suma ALTO_PISO m por piso: arriba y abajo tienen casi las mismas coordenadas y, sin eso,
 * el paso de la escalera mediría 0 m y desaparecería de la guía.
 */
function ruta(a,b,o){
  o=o||{};
  var pts=null,esc={},nod=null,g=grafo(),fa=pisoEf(a,o.fa),fb=pisoEf(b,o.fb);
  if(C&&C.nodos.length){
    var directa=dist(a,b), fB=cercanos(b,fb), fA=cercanos(a,fa);
    if(fB.length&&fA.length){
      var D=dijkstraDesde(fB,b), mejor=-1, costo=Infinity;
      fA.forEach(function(i){var c=dist(a,g.pos[i])*FUERA+D.dd[i];if(c<costo){costo=c;mejor=i}});
      // Sin caminos interiores se conserva el atajo de la versión anterior para trayectos cortos o desvíos absurdos.
      var interior=fA.some(function(i){return g.cam[i]})||fB.some(function(i){return g.cam[i]});
      if((interior||directa>=30||fa!==fb)&&mejor>=0&&costo<Infinity&&(interior||costo<=directa*2.5+60+Math.abs(fa-fb)*ALTO_PISO*3)){
        var cam=[mejor];
        while(D.sig[cam[cam.length-1]]>=0)cam.push(D.sig[cam[cam.length-1]]);
        pts=[a];nod=[-1];
        cam.forEach(function(i){pts.push(g.pos[i]);nod.push(i)});
        pts.push(b);nod.push(-1);
        for(var k=0;k+1<cam.length;k++)if(g.tipo[cam[k]+'-'+cam[k+1]]==='steps')esc[k+1]=true;   // tramo k+1 de pts
      }
    }
  }
  var recta=!pts;
  if(recta){pts=[a,b];nod=[-1,-1]}
  // Piso, puerta e interior de cada punto. El origen y el destino toman los de su nodo de enganche.
  var ult=nod.length-1, pisoFin=recta?fa:g.piso[nod[ult-1]];
  function info(k){
    var n=nod[k];
    if(n>=0)return {f:g.piso[n],p:!!g.puerta[n],i:g.cam[n]};
    var vec=k===0?nod[1]:nod[ult-1];
    return {f:k===0?(recta?fa:g.piso[vec]):pisoFin,p:false,i:vec>=0&&g.cam[vec]};
  }
  // Quita puntos repetidos o a menos de 1 m (el enganche suele caer encima del nodo), salvo el cambio de piso de una
  // escalera (arriba y abajo comparten coordenadas) y las puertas (dan la indicación "Entra al edificio").
  // El tramo nuevo (último guardado → pts[i]) cubre los tramos originales desde el último punto guardado hasta i−1: es
  // escalera si alguno lo era. (Antes se miraba esc[i−1]||esc[i] y cada escalera empezaba un tramo antes: la puerta
  // anterior a una escalera desaparecía y "Toma las escaleras" sonaba temprano; corregido el 2026-12-03.)
  var limpio=[pts[0]],escL=[],I0=info(0),pisos=[I0.f],puerta=[I0.p],interior=[I0.i],desde=0;
  for(var i=1;i<pts.length;i++){
    var I=info(i);
    if(dist(limpio[limpio.length-1],pts[i])<1&&i<pts.length-1&&I.f===pisos[pisos.length-1]&&!I.p)continue;
    for(var j=desde;j<i;j++)if(esc[j])escL[limpio.length-1]=true;
    desde=i;
    limpio.push(pts[i]);pisos.push(I.f);puerta.push(I.p);interior.push(I.i);
  }
  if(limpio.length<2){limpio.push(b);pisos.push(pisoFin);puerta.push(false);interior.push(false)}
  var acum=[0];
  for(i=1;i<limpio.length;i++)acum.push(acum[i-1]+dist(limpio[i-1],limpio[i])+Math.abs(pisos[i]-pisos[i-1])*ALTO_PISO);
  return {pts:limpio,acum:acum,total:acum[acum.length-1],esc:escL,recta:recta,pisos:pisos,puerta:puerta,interior:interior,pisoFin:pisoFin};
}

/*
 * Pasos de la guía a partir de la ruta. Agrupa tramos casi rectos en "segmentos" y, entre segmentos, decide la maniobra.
 * Formato de cada paso (el de app.js): {i: icono, t: texto, m: metros que dura, d?: segunda línea fija, k?: índice del
 * punto de la ruta donde termina el paso}. El último paso es el destino con m:0 (llegada).
 */
function pasos(r,destino){
  /*
   * Los caminos de OSM zigzaguean (escalones con descansos, curvas dibujadas con muchos vértices): medido el 2026-12-02,
   * la ruta barrera oeste → Biblioteca daba 20 pasos, varios de 1-4 m y cuatro "Toma las escaleras" seguidos. Por eso:
   *   - el giro de cada vértice se mide con rumbos SUAVIZADOS (SUAVE m antes y después), no con el tramo de al lado;
   *   - los tramos de escalera seguidos son una sola escalera (sus vértices internos no son maniobras);
   *   - de dos maniobras a menos de JUNTAR m se queda la de mayor giro.
   */
  var SUAVE=10, JUNTAR=12, pts=r.pts, a=r.acum, cand=[];
  for(var i=1;i<pts.length-1;i++){
    var escA=!!r.esc[i-1], escB=!!r.esc[i];
    if(escA!==escB){cand.push({v:i,giro:0,borde:true,puerta:!!(r.puerta&&r.puerta[i])});continue}
    if(escA)continue;
    var g=difAng(rumbo(puntoEn(r,a[i]-SUAVE),pts[i]),rumbo(pts[i],puntoEn(r,a[i]+SUAVE)));
    // Una puerta siempre es maniobra ("Entra al edificio") y, como borde, no se funde con un giro cercano.
    if(r.puerta&&r.puerta[i])cand.push({v:i,giro:g,borde:true,puerta:true});
    else if(Math.abs(g)>=GIRO_MIN)cand.push({v:i,giro:g});
  }
  var man=[];
  cand.forEach(function(c){
    var u=man[man.length-1];
    if(u&&!u.borde&&!c.borde&&a[c.v]-a[u.v]<JUNTAR){if(Math.abs(c.giro)>Math.abs(u.giro))man[man.length-1]=c}
    else man.push(c);
  });
  var segs=[],ini=0;
  man.forEach(function(c){segs.push({a:ini,b:c.v,giro:c.giro,esc:!!r.esc[ini],puerta:!!c.puerta});ini=c.v});
  segs.push({a:ini,b:pts.length-1,giro:0,esc:!!r.esc[ini]});
  // Pisos al empezar y terminar un segmento (rutas viejas sin pisos: todo planta baja).
  function pz(k){return r.pisos?r.pisos[k]:0}
  function giroTxt(gi){return (Math.abs(gi)<60?'Gira ligeramente a la ':'Gira a la ')+(gi>0?'derecha':'izquierda')}
  // El giro que importa al terminar un segmento es el de su vértice final; la maniobra la decide el segmento siguiente si es escalera.
  // pf y up: piso de llegada y sentido de una escalera, que la guía AR dibuja (arSVG en app.js).
  var st=[];
  segs.forEach(function(s,k){
    var L=r.acum[s.b]-r.acum[s.a], sig=segs[k+1];
    if(s.esc){
      var f0=pz(s.a),f1=pz(s.b);
      st.push(f0===f1?{i:'stairs',t:'Sigue por la escalera',m:L,k:s.b}:
        {i:'stairs',t:(f1>f0?'Sube hasta ':'Baja hasta ')+(f1?'el piso '+f1:'la planta baja'),m:L,k:s.b,pf:f1,up:f1>f0});
      return;
    }
    if(!sig){st.push({i:'arrow-up',t:k?'Sigue recto':'Sigue por el camino',m:L,k:s.b});return}
    var man;
    if(s.puerta){
      // La transición de red debe anunciarse incluso si una escalera empieza junto a la puerta.
      var verbo=r.interior&&r.interior[s.b+1]?'entra al':'sal del';
      man=Math.abs(s.giro)>=GIRO_MIN?{i:s.giro>0?'turn-r':'turn-l',t:giroTxt(s.giro)+' y '+verbo+' edificio'}:
        {i:'arrow-up',t:verbo.charAt(0).toUpperCase()+verbo.slice(1)+' edificio'};
    }else if(sig.esc){
      var g0=pz(sig.a),g1=pz(sig.b);
      man=g0===g1?{i:'stairs',t:'Toma las escaleras'}:
        {i:'stairs',t:'Toma las escaleras y '+(g1>g0?'sube ':'baja ')+(g1?'al piso '+g1:'a la planta baja'),pf:g1,up:g1>g0};
    }else man=Math.abs(s.giro)>=135?{i:'arrow-up',t:'Da la vuelta'}:{i:s.giro>0?'turn-r':'turn-l',t:giroTxt(s.giro)};
    function paso(m){var p={i:man.i,t:man.t,m:m,k:s.b};if(s.puerta)p.transicion=true;if(man.pf!=null){p.pf=man.pf;p.up=man.up}return p}
    if(L>AVISO_GIRO+5){st.push({i:'arrow-up',t:k?'Sigue recto':'Sigue por el camino',m:L-AVISO_GIRO,k:s.b});st.push(paso(AVISO_GIRO))}
    else st.push(paso(L));
  });
  // Limpieza: un paso de menos de 3 m (descansos entre escaleras, el enganche al camino) no se llega a leer: se suma al
  // anterior; y dos pasos seguidos con el mismo texto son uno ("Sigue por la escalera" partida en varios tramos de OSM).
  var out=[];
  st.forEach(function(s){
    var u=out[out.length-1];
    if(u&&!s.transicion&&(u.t===s.t||s.m<3)){u.m+=s.m;u.k=s.k}
    else if(u&&!u.transicion&&u.m<3&&u.i!=='pin'){s.m+=u.m;out[out.length-1]=s}
    else out.push(s);
  });
  // Si la ruta ya llegó al piso del destino (por un camino interior), no hace falta decir que suba.
  var f=destino&&destino.f||0, fin=r.pisoFin||0;
  out.push({i:'pin',t:'Tu destino está adelante',m:0,k:pts.length-1,
    d:f===fin?'Ya casi llegas':(fin?'':'Entra y ')+(f>fin?'sube ':'baja ')+(f?'al piso '+f:'a la planta baja')});
  out.forEach(function(s){s.m=Math.max(0,Math.round(s.m))});
  return out;
}

// Punto a `m` metros del inicio de la ruta.
function puntoEn(r,m){
  var a=r.acum,p=r.pts;
  if(m<=0)return p[0];
  for(var i=1;i<p.length;i++){
    if(a[i]>=m){var t=(m-a[i-1])/((a[i]-a[i-1])||1),q=aXY(p[i-1]),s=aXY(p[i]);return aLL([q[0]+(s[0]-q[0])*t,q[1]+(s[1]-q[1])*t])}
  }
  return p[p.length-1];
}
/*
 * Proyecta una posición (GPS) sobre la ruta: {m: metros recorridos a lo largo de la ruta, d: distancia a la ruta}.
 * `desde` evita saltar hacia atrás a un tramo anterior que pase cerca (rutas en U): solo busca desde ahí − 15 m.
 * `piso` (opcional, del barómetro): descarta los tramos que no tocan ese piso. En el plano 2D los pasillos de pisos
 * distintos se superponen y, sin esto, la posición podría saltar al piso equivocado.
 * Los metros se reparten con acum (que incluye la altura de las escaleras), no con la longitud 2D del tramo.
 */
function proyectar(r,p,desde,piso){
  var q=aXY(p),mejor={m:0,d:Infinity},min=Math.max(0,(desde||0)-15);
  for(var i=1;i<r.pts.length;i++){
    if(r.acum[i]<min)continue;
    if(piso!=null&&r.pisos&&r.pisos[i-1]!==piso&&r.pisos[i]!==piso)continue;
    var a=aXY(r.pts[i-1]),b=aXY(r.pts[i]),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy||1;
    var t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L2));
    var x=a[0]+dx*t,y=a[1]+dy*t,d=Math.hypot(q[0]-x,q[1]-y);
    if(d<mejor.d)mejor={m:r.acum[i-1]+(r.acum[i]-r.acum[i-1])*t,d:d};
  }
  return mejor;
}
// Rumbo que hay que seguir estando a `m` metros: hacia el punto de la ruta que está `adelante` metros más allá.
function rumboRuta(r,m,adelante){return rumbo(puntoEn(r,m),puntoEn(r,Math.min(r.total,m+(adelante||8))))}

var API={dist:dist,rumbo:rumbo,difAng:difAng,enCampus:enCampus,zona:zona,dentro:dentro,ruta:ruta,pasos:pasos,
  puntoEn:puntoEn,proyectar:proyectar,rumboRuta:rumboRuta,ponerCaminos:ponerCaminos,ALTO_PISO:ALTO_PISO,CENTRO:[LAT0,LNG0]};
raiz.PN_GEO=API;
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
