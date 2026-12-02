/*
 * Geometría y rutas reales del campus (RF-07). Funciones puras sobre window.PN_CAMPUS (campus.js): sin DOM, para poder
 * probarlas en Node (al final se exportan con module.exports). Se carga después de campus.js y antes de app.js.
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

/* ---------- Grafo: se arma una sola vez ---------- */
var G=null;
function grafo(){
  if(G)return G;
  G={ady:[],tipo:{},principal:[]};
  if(!C)return G;
  var N=C.nodos;
  for(var i=0;i<N.length;i++)G.ady.push([]);
  function unir(a,b,t){
    var d=dist(N[a],N[b]);
    if(t==='steps')d*=1.5;   // subir escalones cuesta más que caminar: se prefiere la rampa o el camino si es parecido
    G.ady[a].push([b,d]);G.ady[b].push([a,d]);
    if(t==='steps')G.tipo[a+'-'+b]=G.tipo[b+'-'+a]='steps';
  }
  C.vias.forEach(function(v){for(var k=1;k<v[1].length;k++)unir(v[1][k-1],v[1][k],v[0])});
  C.puentes.forEach(function(p){unir(p[0],p[1],'puente')});
  // Componente conexa más grande: solo se engancha a ella (los trozos sueltos dejarían rutas imposibles).
  var comp=new Array(N.length),mayor=-1,tam=0,id=0;
  for(i=0;i<N.length;i++){
    if(comp[i]!==undefined)continue;
    var pila=[i],n=0;comp[i]=id;
    while(pila.length){var u=pila.pop();n++;G.ady[u].forEach(function(e){if(comp[e[0]]===undefined){comp[e[0]]=id;pila.push(e[0])}})}
    if(n>tam){tam=n;mayor=id}
    id++;
  }
  for(i=0;i<N.length;i++)if(comp[i]===mayor)G.principal.push(i);
  return G;
}
function nodoCercano(p){
  var g=grafo(),mejor=-1,dm=Infinity;
  g.principal.forEach(function(i){var d=dist(p,C.nodos[i]);if(d<dm){dm=d;mejor=i}});
  return {i:mejor,d:dm};
}
/*
 * Dijkstra desde el DESTINO con varias fuentes: cada nodo a menos de ENGANCHE m del destino empieza con la distancia
 * recta hasta él. Así no importa a qué nodo concreto se enganche el destino. O(n²) con ~650 nodos: < 10 ms.
 */
var ENGANCHE=30, FUERA=1.5;   // FUERA: caminar fuera de un camino de OSM (césped, entre edificios) cuesta más
function cercanos(p){
  var g=grafo(),l=g.principal.filter(function(i){return dist(p,C.nodos[i])<=ENGANCHE});
  if(!l.length){var n=nodoCercano(p);if(n.i>=0)l=[n.i]}
  return l;
}
function dijkstraDesde(fuentes,p){
  var g=grafo(),n=g.ady.length,dd=new Array(n),sig=new Array(n),hecho=new Array(n),i;
  for(i=0;i<n;i++){dd[i]=Infinity;sig[i]=-1}
  fuentes.forEach(function(f){dd[f]=dist(p,C.nodos[f])*FUERA});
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
 */
function ruta(a,b){
  var pts=null,esc={};
  if(C&&C.nodos.length){
    var directa=dist(a,b), fb=cercanos(b), fa=cercanos(a);
    if(fb.length&&fa.length){
      var D=dijkstraDesde(fb,b), mejor=-1, costo=Infinity;
      fa.forEach(function(i){var c=dist(a,C.nodos[i])*FUERA+D.dd[i];if(c<costo){costo=c;mejor=i}});
      // Destinos a menos de 30 m o desvíos absurdos: línea recta.
      if(directa>=30&&mejor>=0&&costo<Infinity&&costo<=directa*2.5+60){
        var cam=[mejor];
        while(D.sig[cam[cam.length-1]]>=0)cam.push(D.sig[cam[cam.length-1]]);
        pts=[a];
        cam.forEach(function(i){pts.push(C.nodos[i])});
        pts.push(b);
        for(var k=0;k+1<cam.length;k++)if(grafo().tipo[cam[k]+'-'+cam[k+1]]==='steps')esc[k+1]=true;   // tramo k+1 de pts
      }
    }
  }
  var recta=!pts;
  if(recta)pts=[a,b];
  // Quita puntos repetidos o a menos de 1 m (el enganche suele caer encima del nodo).
  var limpio=[pts[0]],escL=[];
  for(var i=1;i<pts.length;i++){
    if(dist(limpio[limpio.length-1],pts[i])<1&&i<pts.length-1)continue;
    if(esc[i-1]||esc[i])escL[limpio.length-1]=true;
    limpio.push(pts[i]);
  }
  if(limpio.length<2)limpio.push(b);
  var acum=[0];
  for(i=1;i<limpio.length;i++)acum.push(acum[i-1]+dist(limpio[i-1],limpio[i]));
  return {pts:limpio,acum:acum,total:acum[acum.length-1],esc:escL,recta:recta};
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
    if(escA!==escB){cand.push({v:i,giro:0,borde:true});continue}
    if(escA)continue;
    var g=difAng(rumbo(puntoEn(r,a[i]-SUAVE),pts[i]),rumbo(pts[i],puntoEn(r,a[i]+SUAVE)));
    if(Math.abs(g)>=GIRO_MIN)cand.push({v:i,giro:g});
  }
  var man=[];
  cand.forEach(function(c){
    var u=man[man.length-1];
    if(u&&!u.borde&&!c.borde&&a[c.v]-a[u.v]<JUNTAR){if(Math.abs(c.giro)>Math.abs(u.giro))man[man.length-1]=c}
    else man.push(c);
  });
  var segs=[],ini=0;
  man.forEach(function(c){segs.push({a:ini,b:c.v,giro:c.giro,esc:!!r.esc[ini]});ini=c.v});
  segs.push({a:ini,b:pts.length-1,giro:0,esc:!!r.esc[ini]});
  // El giro que importa al terminar un segmento es el de su vértice final; la maniobra la decide el segmento siguiente si es escalera.
  var st=[];
  segs.forEach(function(s,k){
    var L=r.acum[s.b]-r.acum[s.a], sig=segs[k+1];
    if(s.esc){st.push({i:'stairs',t:'Sigue por la escalera',m:L,k:s.b});return}
    if(!sig){st.push({i:'arrow-up',t:k?'Sigue recto':'Sigue por el camino',m:L,k:s.b});return}
    var man=sig.esc?{i:'stairs',t:'Toma las escaleras'}:
      Math.abs(s.giro)>=135?{i:'arrow-up',t:'Da la vuelta'}:
      {i:s.giro>0?'turn-r':'turn-l',t:(Math.abs(s.giro)<60?'Gira ligeramente a la ':'Gira a la ')+(s.giro>0?'derecha':'izquierda')};
    if(L>AVISO_GIRO+5){st.push({i:'arrow-up',t:k?'Sigue recto':'Sigue por el camino',m:L-AVISO_GIRO,k:s.b});st.push({i:man.i,t:man.t,m:AVISO_GIRO,k:s.b})}
    else st.push({i:man.i,t:man.t,m:L,k:s.b});
  });
  // Limpieza: un paso de menos de 3 m (descansos entre escaleras, el enganche al camino) no se llega a leer: se suma al
  // anterior; y dos pasos seguidos con el mismo texto son uno ("Sigue por la escalera" partida en varios tramos de OSM).
  var out=[];
  st.forEach(function(s){
    var u=out[out.length-1];
    if(u&&(u.t===s.t||s.m<3)){u.m+=s.m;u.k=s.k}
    else if(u&&u.m<3&&u.i!=='pin'){s.m+=u.m;out[out.length-1]=s}
    else out.push(s);
  });
  var f=destino&&destino.f||0;
  out.push({i:'pin',t:'Tu destino está adelante',m:0,k:pts.length-1,d:f?'Entra y sube al '+(f===1?'piso 1':'piso '+f):'Ya casi llegas'});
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
 */
function proyectar(r,p,desde){
  var q=aXY(p),mejor={m:0,d:Infinity},min=Math.max(0,(desde||0)-15);
  for(var i=1;i<r.pts.length;i++){
    if(r.acum[i]<min)continue;
    var a=aXY(r.pts[i-1]),b=aXY(r.pts[i]),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy||1;
    var t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L2));
    var x=a[0]+dx*t,y=a[1]+dy*t,d=Math.hypot(q[0]-x,q[1]-y);
    if(d<mejor.d)mejor={m:r.acum[i-1]+Math.sqrt(L2)*t,d:d};
  }
  return mejor;
}
// Rumbo que hay que seguir estando a `m` metros: hacia el punto de la ruta que está `adelante` metros más allá.
function rumboRuta(r,m,adelante){return rumbo(puntoEn(r,m),puntoEn(r,Math.min(r.total,m+(adelante||8))))}

var API={dist:dist,rumbo:rumbo,difAng:difAng,enCampus:enCampus,zona:zona,dentro:dentro,ruta:ruta,pasos:pasos,
  puntoEn:puntoEn,proyectar:proyectar,rumboRuta:rumboRuta,CENTRO:[LAT0,LNG0]};
raiz.PN_GEO=API;
if(typeof module!=='undefined'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:globalThis);
