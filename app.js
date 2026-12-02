/*
 * Lógica de Pathnode: estado, pantallas y eventos. Los datos (lugares, profesores, eventos, iconos, roles,
 * usuarios de ejemplo) viven en datos.js, que se carga antes y publica `window.PN_DATOS`.
 *
 * Flujo de pantallas (S.screen):
 *   entrada → (login) → home ⇄ lista → (ficha: solo eventos y profesores) → (permiso) → (partida) → nav → done
 *   (con sesión recordada se arranca en home; lugares y puntos de atención saltan la ficha; con el permiso de ubicación dado
 *   se salta también la partida: se sale de "Tu ubicación" y "Cambiar inicio" está en la hoja de la X de la guía; no hay vista previa de la ruta. Recortes del 2026-11-11.)
 *                                  ↘ mapa / recientes (pestañas de la barra inferior) / perfil → ayuda, ajustes, tutorial
 *   Solo profesores y personal, desde tarjetas de home (un solo nivel global: la barra inferior):
 *     ubicacion                  (compartir la ubicación, con su nivel de detalle y duración en la misma pantalla)
 *     miseventos → crear         (tocar un evento lo edita; "Eliminar evento" está dentro del formulario; to() los bloquea con 'sinpermiso')
 *   Pantallas de estado (RF-22), todas con un mensaje sencillo y una acción: permisonegado, camaranegada, offline,
 *   sinpermiso y los "sin resultados" de las listas. Se arman con los mismos componentes (estadoPantalla, sinResultados).
 *
 * Qué ve cada rol (S.user): visitante (null) → Lugares, Eventos y Seguridad e información. Estudiante → además Profesores
 * (ubicación que ellos comparten). Profesor o personal → todo lo anterior + Ubicación y Mis eventos. El rol sale de la
 * cuenta (USUARIOS), no se elige. Se recuerda la sesión en localStorage (SESION) hasta que se cierra.
 *
 * Historial y recarga: to() empuja una entrada en el historial y el botón Atrás la deshace (popstate); el estado de la
 * navegación se guarda en sessionStorage y se repone al recargar (ver mostrar/guardarEstado/restaurar).
 *
 * Formato de ubicación único (Tabla III): "Zona › Piso › Lugar", siempre en ese orden (ver ubic()).
 *
 * Los permisos de ubicación (S.geo) y de cámara (S.cam) se piden ANTES de la pantalla que los usa: la ubicación antes
 * de "Punto de partida", la cámara al abrir la guía AR. La CÁMARA ES REAL desde el MVP del 2026-12-02 (ver CAM): la guía AR
 * pone la cámara trasera de fondo, pero las flechas siguen el paso de la ruta y no están ancladas al pasillo (eso es WebXR,
 * plan-ar.md). Lo demás sigue simulado: no hay geolocalización ni servidor. Las respuestas se recuerdan mientras la
 * página esté abierta y se cambian en Ajustes.
 *
 * La guía (pantalla nav) es una simulación que avanza SOLA, como un GPS, en sus dos vistas (Guía AR, la principal, y Mapa; se
 * cambia entre ellas con el selector de arriba): la persona "camina" por la ruta (S.pos metros), las indicaciones cambian al llegar a cada
 * tramo y al final llega automáticamente (2026-11-11: se quitaron Anterior / Siguiente / "Sí, llegué" / "Todavía no"). En la
 * vista AR espera a que el seguimiento esté activo (S.track) antes de caminar.
 *
 * Cómo funciona: una sola función render() vuelve a pintar #app con el HTML de la pantalla
 * actual (PANTALLAS[S.screen]). Los botones llevan data-a (acción) y data-v (valor) y un único
 * listener de clic en #app los despacha (ACCIONES); los formularios se despachan por submit.
 * Los textos que vienen de datos editables pasan por esc(). No hay framework ni dependencias.
 */
(function(){
'use strict';
var D=window.PN_DATOS, ICONOS=D.ICONOS, PIN=D.PIN, GRUPOS=D.GRUPOS, FRECUENTES=D.FRECUENTES, PUNTOS=D.PUNTOS,
    ROLES=D.ROLES, USUARIOS=D.USUARIOS, NIVELES=D.NIVELES, DURACIONES=D.DURACIONES, TIPOS=D.TIPOS, CATEGORIAS=D.CATEGORIAS,
    TUTORIAL=D.TUTORIAL, AYUDA=D.AYUDA;
var $=function(s){return document.querySelector(s)};

function ic(n){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONOS[n]+'</svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
// Sin abreviaturas: "PB" no lo entiende un visitante (Tabla III, rotulado).
function piso(f){return f===0?'Planta baja':'Piso '+f}
// Formato único de ubicación: Zona › Piso › Lugar (el último es opcional).
function ubic(b,f,lugar){return b+' › '+piso(f)+(lugar?' › '+lugar:'')}
// Búsqueda sin mayúsculas ni tildes ("Cafetería" se encuentra con "cafeteria").
function norm(s){return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}

/* ---------- Fechas: los eventos guardan "AAAA-MM-DD" (hora local) y "HH:MM" (24 h) ---------- */

function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function hoy(){return iso(new Date())}
function masDias(n){var d=new Date();d.setDate(d.getDate()+n);return iso(d)}
function fechaDe(s){var a=s.split('-');return new Date(+a[0],+a[1]-1,+a[2])}
// Días entre hoy y la fecha (negativo si ya pasó). Math.round absorbe el cambio de horario.
function difDias(s){return Math.round((fechaDe(s)-fechaDe(hoy()))/864e5)}
function horaTxt(h){var a=h.split(':'),n=+a[0];return (n%12||12)+':'+a[1]+(n<12?' a. m.':' p. m.')}
function diaTxt(s){
  var n=difDias(s);
  if(n===0)return 'Hoy';
  if(n===1)return 'Mañana';
  var t=fechaDe(s).toLocaleDateString('es',{weekday:'short',day:'numeric'});
  return t.charAt(0).toUpperCase()+t.slice(1);
}
// Hora por defecto de un evento nuevo: la próxima hora en punto (más allá de las 23:00 se queda en 23:00).
function horaSig(){return ('0'+Math.min(new Date().getHours()+1,23)).slice(-2)+':00'}
function cuando(e,soloHora){return soloHora?horaTxt(e.h):diaTxt(e.fecha)+' · '+horaTxt(e.h)}
function porFecha(a,b){return (a.fecha+a.h)<(b.fecha+b.h)?-1:1}
// "hoy" = la fecha de hoy; "semana" = de hoy a 6 días después; cualquier otro valor no filtra.
function enRango(e,tab){var n=difDias(e.fecha);return tab==='hoy'?n===0:tab==='semana'?n>=0&&n<=6:true}

/*
 * Eventos: copia editable de D.EVENTOS. El personal los cambia en "Mis eventos" y se guardan en localStorage
 * (si el navegador lo bloquea, los cambios duran hasta cerrar la página). Los de ejemplo traen `dia` (días desde
 * hoy) y se les recalcula `fecha` en cada carga; ver datos.js.
 */
var CLAVE='pn_eventos', SESION='pn_sesion', TUTO='pn_tutorial';
// localStorage puede estar bloqueado (modo privado): si falla, todo dura hasta cerrar la página.
function leer(c){try{return JSON.parse(localStorage.getItem(c))}catch(e){return null}}
function escribir(c,v){try{if(v==null)localStorage.removeItem(c);else localStorage.setItem(c,JSON.stringify(v))}catch(e){}}
var EVENTOS=cargar();
function cargar(){
  var g=leer(CLAVE), l=Array.isArray(g)?g:JSON.parse(JSON.stringify(D.EVENTOS));
  l.forEach(function(e){if(e.dia!=null)e.fecha=masDias(e.dia)});
  return l;
}
function guardar(){escribir(CLAVE,EVENTOS)}

/*
 * Sesión recordada (Tabla I, H8 / RF-25). SESION guarda la cuenta {n,rol,u} o {visitante:true}. Al cargar se valida
 * contra USUARIOS: si la cuenta o su rol ya no existen se descarta (el rol nunca se toma de lo guardado a ciegas).
 */
function sesionGuardada(){
  var g=leer(SESION);
  if(!g)return {user:null,recordada:false};
  if(g.visitante)return {user:null,recordada:true};
  var ok=USUARIOS.filter(function(x){return x.u===g.u&&x.rol===g.rol})[0];
  return ok?{user:{n:ok.n,rol:ok.rol,u:ok.u},recordada:true}:{user:null,recordada:false};
}
var SES=sesionGuardada();

/*
 * Estado único de la app.
 *   screen   pantalla visible          group    grupo de la lista actual ('todo' = búsqueda global)
 *   user     {n,rol,u} con sesión, o null (visitante)   recordada  true si había una sesión (o visita) guardada
 *   from     pantalla desde la que se eligió el destino (a ella vuelve "Volver")
 *   query    texto del buscador        cat  categoría de Lugares ('todos' = sin filtro; zona y piso se buscan escribiéndolos)
 *   ev       pestaña de Eventos ('hoy' | 'semana')
 *   place    destino elegido (ver byId)   geo, cam  permisos simulados: null (sin preguntar) | 'ok' | 'no'
 *   sel      opción marcada en "Punto de partida": 'aqui' | 'norte' | 'sur' | 'lugar' (olugar = id del lugar elegido)
 *   origin   partida confirmada: {t:'aqui'} | {t:'punto',k} | {t:'lugar',id}      qp  buscador del selector de lugar
 *   modo     'ar' (guía AR simulada, la vista principal y la de arranque) | 'plano' (mapa 2D, la alternativa; ver modo())
 *   vista    piso que se dibuja en el mapa     f0  piso de partida
 *   track    estado del seguimiento AR: 'ubicando' | 'activo' | 'perdida'      retorno  pantalla a la que vuelve la guía AR
 *   tutVuelta  pantalla a la que vuelve el tutorial si se abrió desde Ayuda (o null)
 *   steps    pasos de la ruta (buildSteps)   step  índice del paso actual (sale de pos)
 *   pos      metros ya recorridos en la guía simulada   hold  ticks de espera antes de empezar a caminar   esperaLleg  ticks desde que llegó
 *   viaPartida  true si en este viaje se pasó por "Punto de partida"
 *   offline  true si no hay conexión (real o simulada en Ajustes)   pend  acción que "Reintentar" repite   modal  hoja abierta
 *   ayVuelta, offVuelta, ajVuelta  pantallas de las que se llegó a Ayuda, a "Sin conexión" y a Ajustes   offNota  "sigue sin conexión"
 *   lu       usuario escrito en el último intento de inicio de sesión fallido (para no obligar a escribirlo de nuevo)
 *   recents  ids de destinos alcanzados, el último primero (máx. 6)
 *   loc      ubicación compartida del personal: {on, nivel, dur (min), hasta (ms)}
 *   mtab     filtro de Mis eventos   ed  borrador del evento que se crea/edita (o null)
 *   _focus   pide enfocar el buscador en el próximo render (se apaga solo)
 */
var S={screen:SES.recordada?'home':'entrada',group:'lugares',user:SES.user,recordada:SES.recordada,err:'',from:'home',query:'',cat:'todos',
  ev:'hoy',place:null,geo:null,cam:null,sel:'aqui',olugar:0,origin:null,qp:'',modo:'ar',vista:0,f0:0,step:0,steps:[],pos:0,hold:0,esperaLleg:0,
  track:'ubicando',retorno:'nav',tutVuelta:null,viaPartida:false,offline:navigator.onLine===false,pend:null,modal:null,ayVuelta:'perfil',
  offVuelta:'home',offNota:false,ajVuelta:'perfil',pfVuelta:'home',lu:'',recents:[],
  loc:{on:false,nivel:'edificio',dur:60,hasta:0},mtab:'todos',ed:null,ed0:null,toast:null,undo:null};

function esPersonal(){return !!S.user&&S.user.rol==='personal'}
// Pantallas que solo abre el personal. to() las bloquea para cualquier otro rol (Tabla I, H6): no basta con ocultar la tarjeta.
var SOLO_PERSONAL=['ubicacion','miseventos','crear'];
function permitido(){if(esPersonal())return true;to('sinpermiso');return false}
function nombreDe(lista,k,i){return lista.filter(function(x){return x[0]===k})[0][i===undefined?1:i]}

/*
 * Ubicación compartida del personal. Se apaga sola al pasar `hasta`: locActiva() lo comprueba cada vez que se lee,
 * y programar() agenda un repintado para que la pantalla no siga mostrándola. Cerrar sesión NO la apaga (para poder
 * entrar como estudiante y verla en Profesores); se apaga con "Detener" o al terminar la duración.
 */
var tLoc=0, iLoc=0, PANT_LOC=['home','perfil','lista','ubicacion'];
function locActiva(){if(S.loc.on&&Date.now()>=S.loc.hasta)S.loc.on=false;return S.loc.on}
// Agenda el repintado del final y uno cada 30 s para que "quedan X min" no se quede viejo.
function programar(){
  clearTimeout(tLoc);clearInterval(iLoc);
  tLoc=setTimeout(function(){
    locActiva();
    if(PANT_LOC.indexOf(S.screen)>-1)render();
  },Math.max(0,S.loc.hasta-Date.now())+50);
  iLoc=setInterval(function(){if(locActiva()&&PANT_LOC.indexOf(S.screen)>-1)render()},30000);
}
function hastaTxt(){var d=new Date(S.loc.hasta);return horaTxt(('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2))}
function restoTxt(){
  var m=Math.max(1,Math.ceil((S.loc.hasta-Date.now())/60000));
  return m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'');
}

/*
 * Destinos. Todo lo navegable se normaliza a {id,g,n,b,f,m,turn,k,...}: lugares y puntos de atención ya vienen así;
 * eventos y profesores se calculan al pedirlos (byId) porque dependen de otro dato:
 *   evento     hereda zona, piso y ruta de su lugar; añade `lug` (nombre del lugar) y `e` (el evento).
 *   profesor   añade `on`, `modo`, `s` y `nav`; `nav` es false si no comparte ubicación o solo comparte un estado.
 */
function lugById(id){return D.LUGARES.filter(function(p){return p.id===+id})[0]}
function destinoEvento(e){var l=lugById(e.l);return {id:e.id,g:'eventos',n:e.n,b:l.b,f:l.f,m:l.m,turn:l.turn,k:'calendar',lug:l.n,e:e}}
function estadoProf(pr){return pr.u?{on:locActiva(),modo:S.loc.nivel}:{on:pr.on,modo:pr.modo}}
function destinoProf(pr){
  var e=estadoProf(pr);
  return {id:pr.id,g:'profesores',n:pr.n,k:'user',b:pr.b,f:pr.f,m:pr.m,turn:pr.turn,s:pr.s,on:e.on,modo:e.modo,nav:e.on&&e.modo!=='estado'};
}
function byId(id){
  id=+id;
  var p=D.LUGARES.concat(D.ATENCION).filter(function(x){return x.id===id})[0];
  if(p)return p;
  var e=EVENTOS.filter(function(x){return x.id===id})[0];
  if(e)return destinoEvento(e);
  var pr=D.PROFESORES.filter(function(x){return x.id===id})[0];
  if(pr)return destinoProf(pr);
}
// Segunda línea de un destino (texto sin escapar / escapado).
function subT(p){
  if(p.g==='profesores'){
    if(!p.on)return 'Ubicación no disponible';
    if(p.modo==='estado')return 'Disponible para consulta';
    return ubic(p.b,p.f,p.modo==='salon'?p.s:'');
  }
  if(p.g==='eventos')return ubic(p.b,p.f,p.lug);
  return ubic(p.b,p.f);
}
function sub(p){return esc(subT(p))}


// La guía AR solo existe en teléfono y tableta (puntero táctil); en escritorio (ratón) solo hay Mapa 2D.
var ESCRITORIO=window.matchMedia('(hover:hover) and (pointer:fine)');
// Vista que se dibuja de verdad. La AR es la principal (2026-11-18), pero solo se muestra con la cámara simulada permitida:
// sin permiso (o con él retirado en Ajustes) se ve el mapa y el selector lo marca, para que lo que se ve y lo que se marca coincidan.
function modo(){return ESCRITORIO.matches||S.cam!=='ok'?'plano':S.modo}

/*
 * Pasos de la ruta, calculados con los metros del destino (p.m).
 * Desde un lugar: |m destino − m origen| (mínimo 15 m) + 30 m si es otra zona; el resto de
 * partidas usan p.m con ajuste: entrada sur +15 m, "Tu ubicación" −20 m. Todas las partidas que no son un
 * lugar arrancan en PB; S.f0 guarda el piso de partida para dibujar el mapa y la escalera.
 * Reparto: 60 % del recorrido recto (mínimo 10 m), 12 m de escaleras si cambia el piso, 40 %
 * hasta el giro final, y un último paso de llegada con 0 m.
 */
function buildSteps(){
  var p=S.place, o=S.origin||{t:'aqui'}, tm=p.m, adj=0, f0=0, org;
  if(o.t==='lugar'){org=lugById(o.id);tm=Math.max(15,Math.abs(p.m-org.m)+(org.b!==p.b?30:0));f0=org.f}
  else if(o.t==='punto'&&o.k==='sur')adj=15;
  else if(o.t==='aqui')adj=-20;
  var walk=Math.round(tm*0.6)+adj;
  var st=[{i:'arrow-up',t:'Sigue recto',m:Math.max(10,walk)}];
  if(p.f!==f0) st.push({i:'stairs',t:(p.f>f0?'Sube':'Baja')+' por las escaleras',d:'Al llegar, gira a la '+p.turn,m:12,up:p.f>f0,pf:p.f});
  st.push({i:p.turn==='derecha'?'turn-r':'turn-l',t:'Gira a la '+p.turn,m:Math.round(tm*0.4)});
  st.push({i:'pin',t:'Tu destino está adelante',m:0});
  S.steps=st;S.f0=f0;
}
function total(){return S.steps.reduce(function(a,s){return a+s.m},0)}

/*
 * Guía simulada. Cada tick (250 ms) la persona avanza 1 m por la ruta: unos 4 m/s, a propósito más rápido que caminar para que
 * una demostración de 20-80 m dure 5-20 s. Antes de empezar espera 4 ticks (1 s) para que se lea la primera indicación. Mientras
 * hay una hoja abierta (¿Terminar la guía?) o se está en otra pantalla, no avanza. El punto se mueve por el plano de ejemplo
 * siguiendo la misma ruta que dibuja mapSVG; el cambio de indicación repinta la pantalla y el resto solo actualiza textos y el punto.
 * Con la cámara real encendida (2026-12-02) la persona camina de verdad con el teléfono, así que el avance baja a 0,3 m por tick
 * (1,2 m/s, una caminata normal); sin cámara se conserva el ritmo rápido de demostración.
 */
var PASO_SIM=1, PASO_CAMINATA=0.3;
var tSim=0;
function inicios(){var t=0;return S.steps.map(function(s){var a=t;t+=s.m;return a})}
function pasoEn(pos){var c=inicios(),k=0;c.forEach(function(a,i){if(pos>=a)k=i});return k}
function restante(){return Math.max(0,Math.ceil(total()-S.pos))}
// Tramo del plano (puntos [x,y]) que recorre cada paso; coincide con la ruta de mapSVG (escalera en (150,90), destino en (249,52)).
function tramo(i){
  var s=S.steps[i], esc=S.steps.some(function(x){return x.i==='stairs'});
  if(s.i==='pin')return [[249,52]];
  if(s.i==='arrow-up')return [[40,90],esc?[150,90]:[249,90]];
  if(s.i==='stairs')return [[150,90]];
  return esc?[[150,90],[249,90],[249,52]]:[[249,90],[249,52]];
}
function puntoEn(pts,f){
  if(pts.length===1)return pts[0];
  var L=0,k;
  for(k=1;k<pts.length;k++)L+=Math.abs(pts[k][0]-pts[k-1][0])+Math.abs(pts[k][1]-pts[k-1][1]);
  L*=f;
  for(k=1;k<pts.length;k++){
    var d=Math.abs(pts[k][0]-pts[k-1][0])+Math.abs(pts[k][1]-pts[k-1][1]);
    if(L<=d||k===pts.length-1){var t=d?Math.min(1,L/d):1;return [pts[k-1][0]+(pts[k][0]-pts[k-1][0])*t,pts[k-1][1]+(pts[k][1]-pts[k-1][1])*t]}
    L-=d;
  }
}
// Hacia dónde mira la persona en el plano, en grados SVG (0 = derecha/este, −90 = arriba/norte). Es simulado: coincide con el sentido en que
// camina por la ruta (primero por el pasillo hacia la derecha y, al final, hacia arriba hacia el destino). Parada en la escalera mira al este;
// en el último paso (el destino está adelante) mira al norte, hacia el aula.
function rumboEn(pts,f){
  var L=0,k;
  for(k=1;k<pts.length;k++)L+=Math.abs(pts[k][0]-pts[k-1][0])+Math.abs(pts[k][1]-pts[k-1][1]);
  L*=f;
  for(k=1;k<pts.length;k++){
    var dx=pts[k][0]-pts[k-1][0], dy=pts[k][1]-pts[k-1][1], d=Math.abs(dx)+Math.abs(dy);
    if(L<=d||k===pts.length-1)return Math.round(Math.atan2(dy,dx)*180/Math.PI);
    L-=d;
  }
  return 0;
}
function rumboXY(){
  var i=pasoEn(S.pos), s=S.steps[i], pts=tramo(i);
  if(pts.length===1)return s.i==='pin'?-90:0;
  return rumboEn(pts,s.m?Math.min(1,(S.pos-inicios()[i])/s.m):1);
}
function posXY(){
  var i=pasoEn(S.pos), s=S.steps[i];
  return puntoEn(tramo(i),s.m?Math.min(1,(S.pos-inicios()[i])/s.m):1);
}
// Segunda línea de la indicación: la fija del paso (escaleras), "Ya casi llegas" al final o los metros que faltan para el giro.
function subPaso(i){
  var s=S.steps[i];
  if(s.d)return s.d;
  if(!s.m)return 'Ya casi llegas';
  return 'en '+Math.max(1,Math.ceil(inicios()[i]+s.m-S.pos))+' m';
}
function pintarSim(){
  var m=$('#sim-m');if(!m)return;
  m.textContent=restante();
  var mn=$('#sim-min');if(mn)mn.textContent=Math.max(1,Math.ceil(restante()/30));
  var d=$('#sim-d');if(d)d.textContent=subPaso(S.step);
  var y=$('#you');if(y){var q=posXY();y.setAttribute('transform','translate('+q[0]+' '+q[1]+')')}
  var dir=$('#you-dir');if(dir)dir.setAttribute('transform','rotate('+rumboXY()+')');
}
function simTick(){
  if(S.screen!=='nav'||S.modal)return;
  if(modo()==='ar'&&S.track!=='activo')return;   // en la vista AR no se camina mientras se ubica o se pierde la posición
  if(S.hold>0){S.hold--;return}
  if(S.pos>=total()){
    if(++S.esperaLleg>=6)ACCIONES.arrive();   // 1,5 s mostrando "Tu destino está adelante" y llega solo
    return;
  }
  S.pos=Math.min(total(),S.pos+(modo()==='ar'&&camEnVivo()?PASO_CAMINATA:PASO_SIM));
  var i=pasoEn(S.pos);
  if(i!==S.step){S.step=i;S.vista=pisoPaso();render()}else pintarSim();
}
function iniciarSim(){clearInterval(tSim);tSim=setInterval(simTick,250)}
function detenerSim(){clearInterval(tSim);tSim=0}
function nombreOrigen(){
  var o=S.origin||{t:'aqui'};
  if(o.t==='lugar')return lugById(o.id).n;
  if(o.t==='punto')return nombreDe(PUNTOS,o.k,2);
  return 'Tu ubicación';
}
// Piso que se dibuja en el paso actual: el de partida hasta llegar a la escalera, el del destino después.
function pisoPaso(){
  var k=-1;
  S.steps.forEach(function(s,i){if(s.i==='stairs')k=i});
  return k>-1&&S.step>k?S.place.f:S.f0;
}

/* ---------- Piezas de HTML que se repiten entre pantallas ---------- */

/*
 * Barra superior FIJA (decisión 2026-11-11, consistencia): logo "Pathnode" (siempre lleva al inicio), Ayuda y Perfil, idéntica
 * en todas las pantallas, también en la guía. Va fuera de la pantalla que se desliza, así que no se mueve al navegar. En la guía,
 * el logo abre la hoja "¿Terminar la guía?" en vez de salir de golpe. Las cabeceras de cada pantalla ("Volver" + título) quedan debajo.
 */
function barraSup(){
  var u=S.user;
  // El logo (2026-11-18) es logo.svg: la misma imagen sirve de favicon (index.html). Cambiarlo allí lo cambia en toda la app.
  return '<header class="topbar"><button class="logo" data-a="logo" aria-label="Pathnode, ir al inicio"><img class="lg" src="logo.svg" alt="" width="30" height="30"><span>Pathnode</span></button>'+
    '<button class="ib" data-a="ayuda" aria-label="Ayuda">'+ic('help')+'</button>'+
    '<button class="ib" data-a="perfil" aria-label="Perfil de '+esc(u?u.n:'visitante')+'">'+ic('user-circle')+(esPersonal()&&locActiva()?'<i class="dot on pdot" role="img" aria-label="ubicación simulada activa"></i>':'')+'</button></header>';
}
// Cabecera con botón "Volver" a la pantalla `back`.
function header(title,back){return '<header class="hd"><button class="ib" data-a="to" data-v="'+back+'" aria-label="Volver">'+ic('chev-l')+'</button><h2>'+title+'</h2></header>'}
function titleHeader(title){return '<header class="hd"><h2 style="padding-left:12px">'+title+'</h2></header>'}
// Cabecera de ruta y navegación: "Volver" + pestañas Guía AR / Mapa, con la AR primero por ser la función principal
// (en escritorio no hay AR: solo el título).
// Con `cerrar` añade la X de "Terminar guía" (H3): abre la hoja que permite seguir, cambiar de destino o terminar.
function headerModo(back,etq,titulo,cerrar){
  return '<header class="hd"><button class="ib" data-a="to" data-v="'+back+'" aria-label="'+etq+'">'+ic('chev-l')+'</button>'+
    (ESCRITORIO.matches?'<h2>'+titulo+'</h2>':seg('modo',modo(),[['ar','Guía AR'],['plano','Mapa']]))+
    (cerrar?'<button class="ib" data-a="terminar" aria-label="Terminar guía">'+ic('x')+'</button>':'')+'</header>';
}
// Punto de color junto al nombre de un profesor: verde si solo comparte un estado, gris si no comparte nada.
function punto(p){return p.g==='profesores'&&(!p.on||p.modo==='estado')?'<i class="dot '+(p.on?'on':'off')+'"></i>':''}
// Fila de lista; `accion` es lo que hace al tocarla (por defecto, abrir su ficha). Un profesor sin ubicación
// navegable sale atenuado y deshabilitado; la fila explica por qué no hay ruta.
function item(p,soloHora,accion){
  // Eventos al estilo de Gmail: la hora a la derecha, como la hora de un correo; el día (si no es la lista de hoy) va debajo.
  var cu=p.g==='eventos'&&!soloHora?'<small>'+diaTxt(p.e.fecha)+'</small>':'';
  var hora=p.g==='eventos'?'<span class="n">'+horaTxt(p.e.h)+'</span>':'';
  var cuerpo='<span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+punto(p)+'</b><small>'+sub(p)+'</small>'+cu+'</span>'+hora;
  // Un profesor sin ubicación navegable no abre nada: su fila ya dice por qué (antes abría una ficha que solo lo repetía).
  if(p.g==='profesores'&&!p.nav)return '<button class="li off" disabled>'+cuerpo+'</button>';
  return '<button class="li" data-a="'+(accion||'pick')+'" data-v="'+p.id+'">'+cuerpo+ic('chev-r')+'</button>';
}
// Tarjeta del destino elegido (evento, partida, ruta, llegada).
function destCard(p){return '<div class="dest"><span class="tl">'+ic(p.k)+'</span><div><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small>'+(p.g==='eventos'?'<small>'+cuando(p.e)+'</small>':'')+'</div></div>'}
// Tarjeta grande de menú: acción, valor, color y icono de la miniatura, título, detalle e icono final.
function card(a,v,color,icono,titulo,det,fin){
  return '<button class="card" data-a="'+a+'" data-v="'+v+'"><span class="ct" style="background:'+color+';color:'+(['#14B8A6','#FF7A3D'].indexOf(color)>-1?'#10202C':'#fff')+'">'+ic(icono)+'</span><span class="tx"><b>'+titulo+'</b><small>'+det+'</small></span>'+ic(fin||'chev-r')+'</button>';
}
// Fila de las listas agrupadas de Inicio (estilo Mail): icono, título, dato opcional a la derecha (número o estado) y flecha.
function filaGrupo(a,v,icono,titulo,dato){
  return '<button class="rw" data-a="'+a+'" data-v="'+v+'">'+ic(icono)+'<span class="tx"><b>'+titulo+'</b></span>'+
    (dato!==''&&dato!=null?'<span class="n">'+dato+'</span>':'')+ic('chev-r')+'</button>';
}
function tabsBar(cur){
  var T=[['home','home','Inicio'],['mapa','map','Mapa'],['recientes','clock','Recientes']];
  return '<nav class="tabs" aria-label="Secciones">'+T.map(function(t){return '<button class="tab" data-a="tab" data-v="'+t[0]+'" '+(cur===t[0]?'aria-current="page"':'')+'>'+ic(t[1])+t[2]+'</button>'}).join('')+'</nav>';
}
// Pestañas con forma de selector segmentado (type=button: dentro de un formulario no deben enviarlo).
function seg(accion,actual,opciones){
  return '<div class="seg" role="radiogroup" aria-label="'+({modo:'Vista de la guía',tipo:'Tipo de evento',ev:'Fecha de los eventos',mtab:'Fecha de los eventos'}[accion]||'Opciones')+'">'+opciones.map(function(o){return '<button type="button" role="radio" aria-label="'+esc(o[1])+'" tabindex="'+(actual===o[0]?0:-1)+'" aria-checked="'+(actual===o[0])+'" data-a="'+accion+'" data-v="'+o[0]+'">'+o[1]+'</button>'}).join('')+'</div>';
}
// Filtros en píldoras. El texto de cada opción puede llevar HTML.
function chips(accion,actual,opciones){
  return '<div class="chips" role="group">'+opciones.map(function(o){return '<button type="button" class="chip" aria-label="'+esc(o[1])+'" data-a="'+accion+'" data-v="'+o[0]+'" aria-pressed="'+(actual===o[0])+'">'+o[1]+'</button>'}).join('')+'</div>';
}
// Opción de una lista de selección única (radio).
function opcion(accion,val,actual,icono,titulo,det){
  return '<button type="button" class="opt" role="radio" tabindex="'+(actual===val?0:-1)+'" aria-checked="'+(actual===val)+'" data-a="'+accion+'" data-v="'+val+'">'+ic(icono)+'<span class="tx"><b>'+titulo+'</b>'+(det?'<small>'+det+'</small>':'')+'</span><span class="rd"></span></button>';
}
function campo(id,etq,valor,extra){return '<label class="fld"><span>'+etq+((extra||'').indexOf('required')>=0?' <span aria-hidden="true">*</span>':'')+'</span><input name="'+id+'" value="'+esc(valor)+'" autocomplete="'+(id==='u'?'username':'off')+'" '+(extra||'')+'></label>'}
// Estado vacío dentro de una lista (H5). `a` = [acción, texto del botón, valor opcional] sugiere qué hacer.
function sinResultados(t,a){
  return '<div class="none" role="status">'+ic('search')+'<p>'+(t||'No encontramos resultados.')+'</p>'+
    (a?'<button class="btn btn-soft" data-a="'+a[0]+'"'+(a[2]?' data-v="'+a[2]+'"':'')+'>'+a[1]+'</button>':'')+'</div>';
}
// Pantalla de estado completa (error, permiso denegado, sin conexión): icono, mensaje en lenguaje sencillo y botones.
// `tono` 'warn' pinta el icono en rojo suave; vacío, en gris.
function estadoPantalla(back,icono,titulo,texto,botones,tono){
  return '<section class="screen">'+header('',back)+'<div class="perm" role="alert"><span class="checkc '+(tono||'')+'">'+ic(icono)+'</span><h2>'+titulo+'</h2><p>'+texto+'</p></div>'+
    '<div class="foot">'+botones+'</div></section>';
}
function btn(cls,a,v,txt,ico){return '<button class="btn btn-'+cls+'" data-a="'+a+'"'+(v?' data-v="'+v+'"':'')+'>'+txt+(ico?' '+ic(ico):'')+'</button>'}
// Fila "etiqueta / valor" del resumen de la ficha.
function fila(a,b){return '<div><dt>'+a+'</dt><dd>'+esc(b)+'</dd></div>'}
// Interruptor de Ajustes (role=switch).
function interruptor(a,v,icono,titulo,det,on){
  return '<button type="button" class="opt" role="switch" aria-checked="'+on+'" data-a="'+a+'" data-v="'+v+'">'+ic(icono)+'<span class="tx"><b>'+titulo+'</b><small>'+det+'</small></span><span class="tg"></span></button>';
}
// Fila de menú del perfil (mismo estilo que las filas de lista).
function filaMenu(a,v,icono,titulo){return '<button class="li" data-a="'+a+'"'+(v?' data-v="'+v+'"':'')+'><span class="tl">'+ic(icono)+'</span><span class="tx"><b>'+titulo+'</b></span>'+ic('chev-r')+'</button>'}
/*
 * Indicador de la ubicación compartida (H1 / RF-18). Un solo componente para Inicio, Perfil y Ubicación: activa (con el
 * nivel, el tiempo que queda y "Detener") o pausada (nadie te ve).
 */
function estadoUbic(){
  var on=locActiva();
  return '<div class="live'+(on?' on':'')+'" role="status"><i class="dot '+(on?'on':'off')+'"></i><div><b>'+(on?'Ubicación simulada activa':'Ubicación simulada pausada')+'</b><small>'+
    (on?esc(nombreDe(NIVELES,S.loc.nivel))+' · quedan '+restoTxt()+' (hasta las '+hastaTxt()+')':'No se comparte tu ubicación real')+'</small></div>'+
    (on?'<button class="link" data-a="apagar">Detener</button>':'')+'</div>';
}
// Fila de "Mis eventos": tocarla abre el formulario de edición, donde está "Eliminar evento" (decisión 2026-11-11).
function filaEvento(e){return item(destinoEvento(e),false,'editarev')}

/*
 * Destinos que ve el usuario en un grupo, con un orden visible (Tabla III):
 *   lugares     por zona, luego piso y nombre (la lista pinta un encabezado por zona)
 *   profesores  primero los que se pueden buscar (ubicación navegable), luego los que solo dan un estado, luego los
 *               sin ubicación; dentro de cada uno, por apellido. Solo con sesión.
 *   eventos     por fecha y hora, desde hoy
 */
function apellido(p){return p.n.replace(/^Prof\.\s*/,'')}
function rango(p){return p.nav?0:p.on?1:2}
function visibles(g){
  if(g==='lugares')return D.LUGARES.slice().sort(function(a,b){return a.b.localeCompare(b.b,'es')||a.f-b.f||a.n.localeCompare(b.n,'es')});
  if(g==='atencion')return D.ATENCION;
  if(g==='profesores')return S.user?D.PROFESORES.map(destinoProf).sort(function(a,b){return rango(a)-rango(b)||apellido(a).localeCompare(apellido(b),'es')}):[];
  return EVENTOS.filter(function(e){return difDias(e.fecha)>=0}).sort(porFecha).map(destinoEvento);
}
// Lugares con un encabezado por zona del campus (llegan ya ordenados por zona).
function porEdificio(r){
  var h='',b=null;
  r.forEach(function(p){if(p.b!==b){b=p.b;h+='<h3 class="sec">'+esc(b)+'</h3>'}h+=item(p)});
  return h;
}
function hayFiltros(){return !!S.query.trim()||(S.group==='lugares'&&S.cat!=='todos')}
function results(){
  var q=norm(S.query).split(/\s+/).filter(Boolean);
  function ok(p){var h=norm(p.n+' '+subT(p)+(p.g==='eventos'?' '+diaTxt(p.e.fecha):''));return q.every(function(w){return h.indexOf(w)>-1})}
  if(S.group==='todo'){
    var h='';
    Object.keys(GRUPOS).forEach(function(g){
      var r=visibles(g).filter(ok);
      if(r.length)h+='<h3 class="sec">'+GRUPOS[g][0]+'</h3>'+r.map(function(p){return item(p)}).join('');
    });
    return h||sinResultados(S.query.trim()?'No encontramos "'+esc(S.query.trim())+'". Prueba con otra palabra.':'',hayFiltros()?['limpiar','Borrar búsqueda']:null);
  }
  var r=visibles(S.group).filter(ok);
  if(S.group==='lugares')r=r.filter(function(p){
    return S.cat==='todos'||p.c===S.cat});
  if(S.group==='eventos')r=r.filter(function(p){return enRango(p.e,S.ev)});
  if(!r.length){
    if(S.group==='eventos')return S.ev==='hoy'?sinResultados('No hay eventos hoy.',['ev','Ver esta semana','semana']):sinResultados('No hay eventos esta semana.');
    return sinResultados(S.query.trim()?'No encontramos resultados. Prueba con otra palabra.':'No encontramos resultados con ese filtro.',hayFiltros()?['limpiar',S.query.trim()?'Borrar búsqueda':'Quitar filtro']:null);
  }
  if(S.group==='lugares')return porEdificio(r);
  return r.map(function(p){return item(p,S.group==='eventos'&&S.ev==='hoy')}).join('');
}
// Selector de lugar de partida: todos los lugares menos el destino, filtrados por S.qp.
function listaPartida(){
  var q=norm(S.qp).split(/\s+/).filter(Boolean);
  var l=D.LUGARES.filter(function(p){var h=norm(p.n+' '+p.b);return !(S.place&&p.id===S.place.id)&&q.every(function(w){return h.indexOf(w)>-1})});
  return l.length?l.map(function(p){
    return '<button class="li" data-a="olugar" data-v="'+p.id+'"><span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small></span>'+ic('chev-r')+'</button>';
  }).join(''):sinResultados('No encontramos ese lugar.',S.qp.trim()?['limpiarqp','Borrar búsqueda']:null);
}

/*
 * Planos de ejemplo (siempre el mismo dibujo; el piso solo cambia qué se marca).
 *   piso     piso que se dibuja               ruta     true: dibuja la ruta de S.place desde S.f0 (con la escalera
 *   destino  destino a resaltar sin ruta        si cambia el piso: sube por (150,90), a mitad del pasillo)
 *   yo       [x,y] punto de partida de ejemplo   you  [x,y] punto móvil de la guía (id=you, simTick lo mueve), youF su piso y rumbo los grados hacia donde mira (triángulo y cono)
 */
function mapSVG(o){
  var f=o.piso, p=o.ruta?S.place:o.destino, fin=!!p&&p.f===f;
  var ini=!!o.ruta&&f===S.f0, mid=!!o.ruta&&S.f0!==S.place.f;
  var d=ini&&fin?'M40 90H249V50':ini&&mid?'M40 90H150':fin&&mid?'M150 90H249V50':'';
  var bloque='fill="#D6DDE2"', dest='fill="#FFE2D3" stroke="#B74312" stroke-width="1.5"';
  return '<svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid meet" aria-label="'+(o.ruta?'Mapa de la ruta':'Plano del campus')+'" role="img">'+
   '<rect width="300" height="180" fill="#E6EBEE"/>'+
   '<rect x="16" y="16" width="70" height="50" rx="4" '+bloque+'/><rect x="100" y="16" width="70" height="50" rx="4" '+bloque+'/><rect x="214" y="16" width="70" height="50" rx="4" '+(fin?dest:bloque)+'/>'+
   '<rect x="16" y="114" width="70" height="50" rx="4" '+bloque+'/><rect x="100" y="114" width="70" height="50" rx="4" '+bloque+'/><rect x="214" y="114" width="70" height="50" rx="4" '+bloque+'/>'+
   '<rect x="8" y="76" width="284" height="28" fill="#FAFBFC"/>'+
   (d?'<path class="route" d="'+d+'" fill="none" stroke="#006B60" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 6"/>':'')+
   (mid&&(ini||fin)?'<g transform="translate(150 90)"><rect x="-12" y="-12" width="24" height="24" rx="7" fill="#fff" stroke="#006B60" stroke-width="2"/><path d="M-6 6h4v-4h4v-4h4" fill="none" stroke="#006B60" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>':'')+
   (o.you&&o.youF===f?'<defs><linearGradient id="vista" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="44" y2="0"><stop offset="0" stop-color="#006B60" stop-opacity=".6"/><stop offset="1" stop-color="#006B60" stop-opacity="0"/></linearGradient></defs>'+
     // Cono de visión (se desvanece hacia delante) y triángulo de rumbo: apuntan hacia donde mira la persona (ver rumboXY).
     '<g id="you" transform="translate('+o.you[0]+' '+o.you[1]+')"><g id="you-dir" transform="rotate('+(o.rumbo||0)+')"><path d="M0 0L44 -21A48.8 48.8 0 0 1 44 21Z" fill="url(#vista)"/>'+
     '<circle r="11" fill="#006B60" opacity=".25"/><circle r="6.5" fill="#006B60" stroke="#fff" stroke-width="2.6"/><path d="M10 -7L20 0L10 7Z" fill="#006B60" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></g></g>':'')+
   (o.yo?'<circle cx="'+o.yo[0]+'" cy="'+o.yo[1]+'" r="11" fill="#006B60" opacity=".25"/><circle cx="'+o.yo[0]+'" cy="'+o.yo[1]+'" r="6.5" fill="#006B60" stroke="#fff" stroke-width="2.6"/>':'')+
   (fin?'<g transform="translate(249 56)"><path d="'+PIN+'" fill="#B74312" stroke="#fff" stroke-width="1.6"/><circle cy="-19" r="4" fill="#fff"/></g>':'')+'</svg>';
}
/*
 * Mapa con una etiqueta pequeña encima que dice el piso en que te encuentras (2026-11-18, pedido del usuario). Ya no hay selector de pisos:
 * en la guía el piso cambia solo al subir o bajar por la escalera (S.vista = pisoPaso()); en la pestaña Mapa es el último piso conocido.
 */
function mapBox(o){return '<div class="mapbox"><p class="mapfloor">'+ic('pin')+'<span class="sr-only">Piso actual: </span>'+piso(o.piso)+'</p><div class="map">'+mapSVG(o)+'</div></div>'}

/*
 * Escena de la guía AR (simulada): un pasillo en perspectiva con la indicación del paso `s` (s.i):
 * flechas hacia delante, giro, escalera (con el piso al que se sube) o el pin de destino al fondo.
 */
function arSVG(s,oculto,cam){
  var T='#2FD6C3';
  function chev(y,sc,op){return '<path transform="translate(150 '+y+') scale('+sc+')" d="M-36 8L0 -14L36 8L36 20L0 -2L-36 20Z" fill="'+T+'" opacity="'+op+'"/>'}
  var g='';
  // Medido el 2026-11-17: opacidad .6 daba 2,84:1 sobre el suelo; .7 supera 3:1.
  if(s.i==='arrow-up')g=chev(232,1.25,1)+chev(190,.9,.8)+chev(158,.6,.7);
  else if(s.i==='turn-r')g='<path d="M150 238V196Q150 166 182 166H214" fill="none" stroke="'+T+'" stroke-width="16" stroke-linecap="round"/><polygon points="212,146 242,166 212,186" fill="'+T+'"/>';
  else if(s.i==='turn-l')g='<path d="M150 238V196Q150 166 118 166H86" fill="none" stroke="'+T+'" stroke-width="16" stroke-linecap="round"/><polygon points="88,146 58,166 88,186" fill="'+T+'"/>';
  else if(s.i==='stairs')g=
    '<rect x="55" y="205" width="190" height="30" rx="3" fill="#56677A"/><rect x="75" y="178" width="150" height="27" rx="3" fill="#4B5C6E"/>'+
    '<rect x="95" y="153" width="110" height="25" rx="3" fill="#41515F"/><rect x="115" y="131" width="70" height="22" rx="3" fill="#374652"/>'+
    '<text x="150" y="64" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">'+piso(s.pf).toUpperCase()+'</text>'+
    '<path d="'+(s.up?'M150 118V84M136 98l14-14 14 14':'M150 84V118M136 104l14 14 14-14')+'" fill="none" stroke="'+T+'" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
  else g='<ellipse cx="150" cy="152" rx="34" ry="7" fill="#000" opacity=".25"/><g transform="translate(150 150) scale(2.3)"><path d="'+PIN+'" fill="#FF7A3D" stroke="#fff" stroke-width="1"/><circle cy="-19" r="4" fill="#fff"/></g>';
  if(oculto)g='';   // sin posición no se dibuja la indicación: mostrarla sería mentir
  // Con la cámara en vivo el pasillo dibujado sobra: solo va la indicación, encima del video (sombra en styles.css, .ar.cam).
  if(cam)return '<svg viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+g+'</svg>';
  return '<svg viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
   '<rect width="300" height="260" fill="#1F2A33"/><polygon points="0,0 300,0 190,85 110,85" fill="#18222A"/>'+
   '<polygon points="0,0 110,85 110,135 0,260" fill="#2A3640"/><polygon points="300,0 190,85 190,135 300,260" fill="#2A3640"/>'+
   '<polygon points="25,78.7 60,87.1 60,191.8 25,231.6" fill="#1F2A33" stroke="#3E4C58"/><polygon points="275,78.7 240,87.1 240,191.8 275,231.6" fill="#1F2A33" stroke="#3E4C58"/>'+
   '<rect x="110" y="85" width="80" height="50" fill="#34424D"/><polygon points="0,260 110,135 190,135 300,260" fill="#3B4955"/>'+g+'</svg>';
}
/*
 * Caja de la guía AR. Con `vivo` (solo en la navegación) muestra el estado del seguimiento (S.track): "Ubicándote…"
 * al empezar, "Seguimiento activo" y "Posición perdida". Al perderse oculta la flecha y ofrece Reintentar o pasar al
 * mapa. "Simular pérdida" existe solo para probar ese estado y únicamente se muestra con `?demo` en la URL
 * (index.html?demo): un usuario normal no debe ver un botón de prueba (decisión 2026-11-11).
 */
var DEMO=/[?&]demo(&|$)/.test(location.search);
function arBox(s,vivo){
  var txt={ubicando:'Ubicándote…',activo:'Seguimiento activo',perdida:'Posición perdida'};
  // El video de la cámara no va en este HTML: colocarCam() lo mete en .ar después de cada render (ver CAM).
  var cam=vivo&&camEnVivo();
  return '<div class="ar'+(cam?' cam':'')+'">'+arSVG(s,vivo&&S.track!=='activo',cam)+
    (!(vivo&&S.track==='perdida')?'<span class="badge">'+(cam?'Cámara en vivo · indicaciones de demostración':'Simulación de guía AR')+'</span>':'')+
    (vivo&&S.track!=='perdida'?'<span class="trk '+S.track+'" role="status">'+txt[S.track]+'</span>':'')+
    (vivo&&S.track==='perdida'?'<div class="lost" role="alert">'+ic('alert')+'<b>Seguimiento simulado interrumpido</b><p>Reintenta la simulación o sigue con el mapa.</p>'+
      '<div class="two">'+btn('teal','reubicar','','Reintentar')+btn('soft','modo','plano','Ver en el mapa')+'</div></div>':'')+
    (vivo&&DEMO&&S.track==='activo'?'<button class="sim" data-a="perder">Simular pérdida</button>':'')+'</div>'+
    '<span class="safe">'+ic('alert')+'Mira por dónde caminas</span>';
}

/* ---------- Pantallas: cada una devuelve su HTML a partir de S ---------- */

// A dónde vuelve "Volver" desde el permiso y la partida: lugares y puntos de atención no tienen ficha, así que vuelve a la lista.
function atrasFicha(){return S.place&&(S.place.g==='lugares'||S.place.g==='atencion')?S.from:'ficha'}
// Desde la guía: a la partida solo si se pasó por ella en este viaje.
function atrasRuta(){return S.viaPartida?'partida':atrasFicha()}
// Pestaña de la barra inferior que se marca en una pantalla de detalle: la de donde se llegó, o Inicio.
function tabDe(desde){return desde==='mapa'||desde==='recientes'?desde:'home'}

var PANTALLAS={
  // Entrada (Tabla II, ley de Jakob): como en las apps conocidas, se entra sin cuenta o se inicia sesión; el rol sale de la cuenta.
  // Texto cambiado el 2026-11-18: la pregunta "¿Cómo quieres entrar?" sonaba rara. Se sigue el patrón de las apps conocidas: saludo,
  // una frase de lo que hace la app y dos botones con verbo. "Continuar como visitante" va primero (decisión del usuario, 2026-11-18):
  // es la entrada más rápida y la que usa la mayoría de quien llega por primera vez.
  entrada:function(){
    return '<section class="screen"><div class="body"><h2 class="ask">Bienvenido a Pathnode</h2><p class="note" style="margin:0">Encuentra salones, oficinas y eventos del campus UCAB Guayana, paso a paso.</p>'+
      '<div class="cards">'+card('visitante','','#64748B','user','Continuar como visitante','Explora lugares y eventos sin cuenta')+
      card('login','','#0F766E','lock','Iniciar sesión','Para estudiantes, profesores y personal')+'</div>'+
      '</div></section>';
  },
  login:function(){
    return '<section class="screen">'+header('Iniciar sesión','entrada')+'<form class="form" data-f="login"><p class="required-note">* Campos obligatorios</p>'+
      campo('u','Usuario',S.lu,' autocapitalize="none" required'+(S.err?' aria-invalid="true" aria-describedby="login-error"':''))+
      '<label class="fld"><span>Contraseña <span aria-hidden="true">*</span></span><input name="p" type="password" autocomplete="current-password" required'+(S.err?' aria-invalid="true" aria-describedby="login-error"':'')+'></label>'+
      (S.err?'<p id="login-error" class="err" role="alert">'+S.err+'</p>':'')+
      '<p class="note" style="margin:0">Tu rol se toma de la cuenta y tu sesión se recuerda en este dispositivo. Cuentas de prueba: <b>estudiante</b> o <b>personal</b>, con la clave <b>1234</b>.</p>'+
      '<div class="foot"><button class="btn btn-or" type="submit">Entrar</button></div></form></section>';
  },
  home:function(){
    var ph=S.user?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    // Lista agrupada al estilo de "Buzones" de Mail (decisión del usuario, 2026-11-18): icono lineal en un solo color, una línea,
    // número a la derecha y flecha. Los números son lo que verás al abrir cada lista (eventos: los de hoy, la pestaña por defecto).
    var cuantos={lugares:D.LUGARES.length,profesores:visibles('profesores').length,atencion:D.ATENCION.length,
      eventos:EVENTOS.filter(function(e){return enRango(e,'hoy')}).length};
    function filaDe(k){var g=GRUPOS[k];return filaGrupo('open',k,g[2],g[0],k==='eventos'?(cuantos[k]?cuantos[k]+' hoy':''):cuantos[k])}
    var claves=Object.keys(GRUPOS).filter(function(k){return !GRUPOS[k][5]||S.user});
    var principal=claves.filter(function(k){return k!=='atencion'}).map(filaDe).join('');
    // Ubicación y Mis eventos son filas del menú, no pestañas: la barra inferior es el único nivel global (Tabla III).
    var personal=esPersonal()?'<h3 class="sec">Para profesores y personal</h3><div class="grp">'+
      filaGrupo('to','ubicacion','pin','Ubicación',locActiva()?'Activa':'Pausada')+
      filaGrupo('to','miseventos','calendar','Mis eventos',EVENTOS.filter(function(e){return e.by===S.user.u}).length)+'</div>':'';
    return '<section class="screen"><div class="body">'+
      '<h2 class="ask">¿Qué deseas encontrar?</h2>'+
      '<button class="search" data-a="open" data-v="todo" data-focus="1">'+ic('search')+ph+'</button>'+
      (S.offline?'<p class="offbar" role="status">'+ic('wifi-off')+'Sin conexión. La ruta se calculará cuando vuelvas a conectarte.</p>':'')+
      '<div class="grp">'+principal+'</div><div class="grp">'+filaDe('atencion')+'</div>'+personal+'</div>'+tabsBar('home')+'</section>';
  },
  // Perfil (Tabla III: destino que no estaba diseñado): quién eres, la ubicación compartida y las opciones de la cuenta.
  perfil:function(){
    var u=S.user;
    return '<section class="screen">'+header('Perfil',S.pfVuelta||'home')+'<div class="body"><div class="avbig"><span>'+ic('user-circle')+'</span><h2>'+esc(u?u.n:'Visitante')+'</h2><p>'+(u?ROLES[u.rol][0]:'Sin iniciar sesión')+'</p></div>'+
      (esPersonal()?estadoUbic():'')+
      '<div class="menu">'+filaMenu('ayuda','','help','Ayuda')+filaMenu('ajustes','perfil','settings','Ajustes y permisos')+
      (u?filaMenu('sesion','','logout','Cerrar sesión'):filaMenu('login','','lock','Iniciar sesión'))+'</div></div>'+tabsBar('home')+'</section>';
  },
  mapa:function(){
    return '<section class="screen">'+titleHeader('Mapa')+mapBox({piso:S.vista})+
      '<p class="note">Plano de ejemplo del campus. Busca un lugar para ver tu ruta sobre el plano.</p>'+
      '<div class="foot"><button class="btn btn-or" data-a="open" data-v="lugares" data-focus="1">Buscar un lugar</button></div>'+tabsBar('mapa')+'</section>';
  },
  // Los destinos frecuentes viven aquí y no en Inicio (2026-11-18): en Inicio competían con la barra inferior, que es la
  // navegación principal, y desordenaban la jerarquía. Aquí son atajos de lo mismo que esta pestaña: volver a sitios conocidos.
  recientes:function(){
    var r=S.recents.filter(byId);
    var frec=FRECUENTES.filter(function(f){return byId(f[0])}).map(function(f){var q=byId(f[0]);return '<button class="fq" data-a="pick" data-v="'+q.id+'"><span class="th" style="background:'+f[2]+'">'+ic(f[1])+'</span><span class="l">'+esc(q.n)+'</span></button>'}).join('');
    return '<section class="screen">'+titleHeader('Recientes')+'<div class="list">'+(r.length?r.map(function(id){return item(byId(id))}).join(''):
      sinResultados('Aún no has llegado a ningún lugar. Tus destinos recientes aparecerán aquí.',['open','Buscar un lugar','lugares']))+
      (frec?'<h3 class="sec">Destinos frecuentes</h3><div class="freq">'+frec+'</div>':'')+'</div>'+tabsBar('recientes')+'</section>';
  },
  // Lista de un grupo (Lugares, Profesores, Eventos, Seguridad e información) o búsqueda global ('todo').
  lista:function(){
    var G=GRUPOS[S.group], ph=G?G[4]:S.user?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    return '<section class="screen">'+header(G?G[0]:'Buscar','home')+
      (S.group==='eventos'?'':'<label class="search">'+ic('search')+'<input id="q" type="text" autocomplete="off" placeholder="'+ph+'" value="'+esc(S.query)+'" aria-label="'+ph+'"></label>')+
      (S.group==='lugares'?chips('cat',S.cat,CATEGORIAS):'')+
      (S.group==='eventos'?seg('ev',S.ev,[['hoy','Hoy'],['semana','Esta semana']]):'')+
      '<div class="list" id="list">'+results()+'</div><p class="sr-only" id="resultados" role="status"></p>'+
      (S.group==='atencion'?'<p class="vis">'+ic('info')+'Visible para todos</p>':'')+tabsBar('home')+'</section>';
  },
  /*
   * Ficha de evento o profesor navegable (RF-24): muestra los detalles antes de elegir la partida.
   * Los lugares y puntos de atención saltan la ficha; los profesores sin ubicación navegable quedan deshabilitados en la lista.
   */
  ficha:function(){
    var p=S.place, e=p.e, tit, f;
    if(p.g==='eventos'){
      tit='Evento';
      f=fila('Cuándo',cuando(e))+fila('Zona',p.b)+fila('Piso',piso(p.f))+fila('Lugar',p.lug)+fila('Tipo',nombreDe(TIPOS,e.t))+(e.d?fila('Descripción',e.d):'');
    }else{
      tit='Profesor';   // solo se llega con ubicación navegable (item() no abre a los demás)
      f=fila('Estado','Ubicación compartida')+fila('Zona',p.b)+fila('Piso',piso(p.f))+(p.modo==='salon'?fila('Cubículo',p.s):'');
    }
    return '<section class="screen">'+header(tit,S.from)+'<div class="body">'+destCard(p)+'<div class="resumen"><dl>'+f+'</dl></div>'+
      // Anticipa el flujo (Shneiderman 4): se sabe qué sigue antes de tocar "Cómo llegar".
      '<p class="note" style="margin:12px 0 0">Después elegirás desde dónde sales y te guiaremos paso a paso.</p></div>'+
      '<div class="foot">'+btn('or','ir','','Cómo llegar','arrow-r')+'</div>'+tabsBar(tabDe(S.from))+'</section>';
  },
  // Permiso de ubicación (simulado): se pide ANTES de "Punto de partida" (Tabla III, orden de los pasos).
  permiso:function(){
    return '<section class="screen">'+header('Tu ubicación',atrasFicha())+
      '<div class="perm"><span class="checkc">'+ic('pin')+'</span><h2>Permitir ubicación</h2><p>Pathnode usa tu ubicación para saber desde dónde sales. Es una simulación: no se usa tu ubicación real.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitir">Permitir mientras uso la app</button><button class="btn btn-soft" data-a="rechazar">Ahora no</button></div></section>';
  },
  permisonegado:function(){
    return estadoPantalla(atrasFicha(),'pin','Ubicación desactivada','Sin tu ubicación no sabemos dónde empezar. Actívala en los ajustes o elige una entrada o un lugar como punto de inicio.',
      btn('or','ajustes','permisonegado','Abrir ajustes')+btn('soft','otroinicio','','Elegir otro punto de inicio'),'warn');
  },
  // Punto de partida: muestra el destino arriba (H7). "Mi ubicación exacta" solo se marca con el permiso dado.
  partida:function(){
    var yo={aqui:[150,90],norte:[40,90],sur:[260,90],lugar:[135,40]}[S.sel];
    return '<section class="screen">'+header('Punto de partida',atrasFicha())+'<p class="eb">Tu destino</p>'+destCard(S.place)+'<div class="body">'+
      '<div class="map mini">'+mapSVG({piso:0,yo:yo})+'</div>'+
      '<h3 class="sec">Selecciona tu punto de inicio</h3><div class="opts" role="radiogroup" aria-label="Punto de inicio">'+
      opcion('sel','aqui',S.sel,'target','Mi ubicación exacta',S.geo==='ok'?'':'Permiso desactivado · toca para ver cómo activarlo')+
      opcion('sel','norte',S.sel,'pin',nombreDe(PUNTOS,'norte',2),'')+opcion('sel','sur',S.sel,'pin',nombreDe(PUNTOS,'sur',2),'')+
      opcion('sel','lugar',S.sel,'map','Elegir un lugar',S.olugar?esc(lugById(S.olugar).n):'Busca un salón u oficina')+'</div></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="inicio">Confirmar inicio</button></div></section>';
  },
  elegirlugar:function(){
    return '<section class="screen">'+header('Elegir lugar de inicio','partida')+
      '<label class="search">'+ic('search')+'<input id="qp" type="text" autocomplete="off" placeholder="Buscar un lugar" value="'+esc(S.qp)+'" aria-label="Buscar lugar de inicio"></label>'+
      '<div class="list" id="listp">'+listaPartida()+'</div><p class="sr-only" id="resultados" role="status"></p></section>';
  },
  // Guía simulada, en vista Mapa o Guía AR: sin botones de avance; el recorrido avanza solo (ver simTick). La X abre la hoja de terminar/cambiar; el logo también.
  nav:function(){
    var p=S.place, s=S.steps[S.step], ar=modo()==='ar';
    var cab=headerModo(atrasRuta(),'Volver','Guía paso a paso',true);
    var banner='<div class="banner"><div class="t"><b>'+esc(p.n)+'</b><span>'+esc(ubic(p.b,p.f))+'</span></div>'+
      '<div class="d"><b><i id="sim-m">'+restante()+'</i> m</b><span>restantes · <i id="sim-min">'+Math.max(1,Math.ceil(restante()/30))+'</i> min</span></div></div>';
    return '<section class="screen nav'+(ar?'':' np')+'">'+cab+'<p class="simulation-note">'+(ar&&camEnVivo()?'Demostración: las indicaciones avanzan a ritmo de caminata.':'Simulación: el recorrido avanza automáticamente.')+'</p>'+banner+(ar?arBox(s,true):mapBox({piso:S.vista,ruta:true,you:posXY(),youF:pisoPaso(),rumbo:rumboXY()}))+
      '<div class="inst" role="status" aria-live="polite">'+ic(s.i)+'<div><b>'+s.t+'</b><small id="sim-d">'+subPaso(S.step)+'</small></div></div>'+
      '<div class="dots" role="img" aria-label="Indicación '+(S.step+1)+' de '+S.steps.length+'">'+S.steps.map(function(_,i){return '<i class="'+(i<=S.step?'on':'')+'"></i>'}).join('')+'</div></section>';
  },
  done:function(){
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>¡Llegaste!</h1>'+destCard(S.place)+
      '<div class="foot"><button class="btn btn-teal" data-a="to" data-v="home">Volver al inicio</button></div></section>';
  },

  /* ----- Guía AR: tutorial y permiso de cámara (RF-26, RF-22) ----- */

  // Tutorial de la primera vez: una sola pantalla con los consejos (antes eran 4 diapositivas con "Saltar", y quien saltaba no
  // leía el aviso de seguridad). El último consejo es el aviso de seguridad al caminar.
  tutorial:function(){
    return '<section class="screen">'+titleHeader('Guía AR')+'<div class="body"><div class="tips">'+TUTORIAL.map(function(t,i){
      return '<div class="tip'+(i===TUTORIAL.length-1?' warn':'')+'"><span class="tl">'+ic(t[0])+'</span><div><b>'+t[1]+'</b><p>'+t[2]+'</p></div></div>'}).join('')+'</div></div>'+
      '<div class="foot">'+btn('or','tutfin','','Entendido','check')+'</div></section>';
  },
  permisocam:function(){
    return '<section class="screen">'+header('Cámara',S.retorno)+
      '<div class="perm"><span class="checkc">'+ic('camera')+'</span><h2>Permitir la cámara</h2><p>La guía usa la cámara trasera para mostrar las indicaciones sobre lo que tienes delante. No se graba ni se envía nada, y se apaga al salir de la guía.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitircam">Permitir mientras uso la app</button><button class="btn btn-soft" data-a="rechazarcam">Ahora no</button></div></section>';
  },
  camaranegada:function(){
    // Si el navegador ya bloqueó la cámara, Reintentar vuelve aquí: hay que permitirla en los permisos del sitio del navegador.
    return estadoPantalla(S.retorno,'camera','Cámara desactivada','Para ver la guía sobre la cámara, permítela (si el navegador la bloqueó, en los permisos del sitio). Mientras tanto, puedes seguir con el mapa.',
      btn('or','permitircam','','Reintentar')+btn('soft','usarmapa','','Seguir con el mapa'),'warn');
  },

  /* ----- Estados: sin conexión, sin permiso ----- */

  offline:function(){
    return estadoPantalla(S.offVuelta,'wifi-off','Sin conexión',S.offNota?'Sigue sin conexión. Cuando vuelva, toca Reintentar.':'Necesitamos internet para esto. Revisa tu Wi-Fi o tus datos móviles e inténtalo de nuevo.',
      btn('or','reintentar','','Reintentar')+btn('soft','ajustes','offline','Abrir ajustes'),'');
  },
  // Rol insuficiente (H6): lo que ve quien llega a una pantalla del personal sin serlo.
  sinpermiso:function(){
    return estadoPantalla('home','lock','Solo para profesores y personal','Esta sección es para profesores y personal. Inicia sesión con una cuenta de profesor o personal para entrar.',
      btn('or','login','','Iniciar sesión')+btn('soft','to','home','Volver al inicio'),'warn');
  },

  /* ----- Ayuda y ajustes (H10) ----- */

  ayuda:function(){
    return '<section class="screen">'+header('Ayuda',S.ayVuelta)+'<div class="body">'+
      AYUDA.map(function(q){return '<details class="faq"><summary>'+esc(q[0])+'</summary><p>'+esc(q[1])+'</p></details>'}).join('')+
      '<div class="cards">'+card('vertut','','#0F766E','camera','Tutorial de la guía AR','Cómo seguir las flechas con seguridad')+'</div></div>'+tabsBar('home')+'</section>';
  },
  // Ajustes simulados: reemplazan los del teléfono para poder probar permisos denegados y la falta de conexión.
  ajustes:function(){
    var est=function(v){return v==='ok'?'Permitida':v==='no'?'Denegada':'Aún no se ha pedido'};
    return '<section class="screen">'+header('Ajustes y permisos',S.ajVuelta)+'<div class="body"><p class="note" style="margin:8px 0 12px">La cámara es real: apagarla aquí la detiene en la guía. Ubicación y conexión son simuladas y no cambian los ajustes de tu teléfono.</p>'+
      '<div class="opts">'+interruptor('aj','geo','pin','Ubicación',est(S.geo),S.geo==='ok')+interruptor('aj','cam','camera','Cámara',est(S.cam),S.cam==='ok')+
      interruptor('aj','red','wifi','Conexión a internet',S.offline?'Sin conexión (simulada)':'Con conexión',!S.offline)+'</div></div>'+
      '<div class="foot">'+btn('or','ajlisto','','Listo')+'</div></section>';
  },

  /* ----- Profesores y personal: ubicación (Compartir y Configuración van en una sola pantalla) ----- */

  ubicacion:function(){
    var on=locActiva();
    return '<section class="screen">'+header('Ubicación','home')+'<div class="body">'+estadoUbic()+
      '<p class="note">Simulación local: no se obtiene ni se comparte tu ubicación real.</p><h3 class="sec">Qué compartes</h3><div class="opts" role="radiogroup" aria-label="Nivel de detalle">'+NIVELES.map(function(n){return opcion('nivel',n[0],S.loc.nivel,n[3],n[1],esc(n[2]))}).join('')+'</div>'+
      '<h3 class="sec">Durante</h3><label class="dur">'+ic('clock')+'<select data-loc="dur" aria-label="Duración">'+DURACIONES.map(function(d){return '<option value="'+d[0]+'"'+(S.loc.dur===d[0]?' selected':'')+'>'+d[1]+'</option>'}).join('')+'</select></label>'+
      '<p class="note" style="margin:10px 0 0">El estado es local y se apaga al terminar el tiempo; nadie recibe tu ubicación.</p></div>'+
      '<div class="foot">'+(on?btn('soft','apagar','','Detener ubicación'):btn('or','compartir','','Compartir ubicación'))+'</div>'+tabsBar('home')+'</section>';
  },

  /* ----- Profesores y personal: eventos ----- */

  miseventos:function(){
    var l=EVENTOS.filter(function(e){return S.user&&e.by===S.user.u&&enRango(e,S.mtab)}).sort(porFecha);
    return '<section class="screen">'+header('Mis eventos','home')+seg('mtab',S.mtab,[['todos','Todos'],['hoy','Hoy'],['semana','Esta semana']])+
      '<div class="list fabpad">'+(l.length?l.map(filaEvento).join(''):sinResultados('No hay eventos aquí. Crea el primero.',['nuevo','Crear evento']))+'</div>'+
      '<button class="fab" data-a="nuevo">'+ic('plus')+'Crear evento</button>'+tabsBar('home')+'</section>';
  },
  crear:function(){
    var e=S.ed;
    return '<section class="screen">'+header(e.id?'Editar evento':'Crear evento','miseventos')+'<form class="form" data-f="evento">'+
      seg('tipo',e.t,TIPOS)+'<p class="required-note">* Campos obligatorios</p>'+
      campo('n','Nombre del evento',e.n,'data-ed="n" required placeholder="Escribe el nombre…"')+
      '<label class="fld"><span>Lugar <span aria-hidden="true">*</span></span><select name="l" data-ed="l" required><option value="">Selecciona un lugar…</option>'+D.LUGARES.map(function(p){return '<option value="'+p.id+'"'+(+e.l===p.id?' selected':'')+'>'+esc(p.n+' · '+piso(p.f))+'</option>'}).join('')+'</select></label>'+
      campo('fecha','Fecha',e.fecha,'data-ed="fecha" type="date" min="'+hoy()+'" required')+
      campo('h','Hora',e.h,'data-ed="h" type="time" required')+
      '<label class="fld"><span>Descripción (opcional)</span><textarea name="d" data-ed="d" rows="2" placeholder="Añade una descripción…">'+esc(e.d)+'</textarea></label>'+
      (e.err?'<p class="err" role="alert">'+e.err+'</p>':'')+
      // Eliminar vive aquí dentro, no en la lista (decisión 2026-11-11); type=button para que no envíe el formulario.
      '<div class="foot"><button class="btn btn-or" type="submit">'+(e.id?'Guardar cambios':'Publicar evento')+'</button>'+
      (e.id?'<button class="btn btn-soft danger" type="button" data-a="pedirborrar" data-v="'+e.id+'">Eliminar evento</button>':'')+'</div></form></section>';   // sin barra inferior: así todo cabe y no se sale del formulario por error
  }
};

/*
 * Hoja de confirmación (reemplaza a confirm(), que bloquea la página y no se puede probar ni estilizar). Cubre las
 * confirmaciones: terminar la guía (con cambio de destino, RF-20), descartar cambios y eliminar un evento (H6).
 * Se dibuja encima de la pantalla; el fondo oscuro la cierra y Escape también.
 */
/*
 * Aviso (Shneiderman 3 y 6): confirma lo ocurrido y ofrece Deshacer tras borrar. Los avisos informativos duran 6 s;
 * Deshacer permanece hasta cambiar de pantalla. S.undo guarda lo necesario para revertir el último borrado.
 */
var tToast=0;
function aviso(txt,conDeshacer){
  S.toast={t:txt,u:!!conDeshacer};
  clearTimeout(tToast);
  // Deshacer permanece disponible hasta cambiar de pantalla: no exige reaccionar antes de seis segundos.
  if(!conDeshacer)tToast=setTimeout(function(){S.toast=null;var e=$('.toast');if(e)e.remove()},6000);
  render();
}
function toastHTML(){
  return S.toast?'<div class="toast" role="status"><span>'+esc(S.toast.t)+(S.toast.u?'<small>Alt + Z para ir a Deshacer</small>':'')+'</span>'+(S.toast.u?'<button class="link" data-a="deshacer">Deshacer</button>':'')+'</div>':'';
}
function modalHTML(){
  var m=S.modal, c;
  if(!m)return '';
  if(m.t==='terminar')
    c='<h2 id="mt">¿Terminar la guía?</h2><p>Vas hacia <b>'+esc(S.place.n)+'</b> desde '+esc(nombreOrigen())+'. Puedes seguir, cambiar el inicio, elegir otro destino o terminar.</p>'+
      btn('teal','cerrarmodal','','Seguir con la guía')+btn('soft','cambiarinicio','','Cambiar punto de inicio')+btn('soft','cambiardestino','','Cambiar de destino')+btn('soft danger','terminarok','','Terminar guía');
  else if(m.t==='descartar')
    c='<h2 id="mt">¿Salir sin guardar?</h2><p>Los cambios que hiciste no se guardarán.</p>'+
      btn('teal','cerrarmodal','','Seguir editando')+btn('soft danger','descartarok','','Salir sin guardar');
  else{
    var e=EVENTOS.filter(function(x){return x.id===m.id})[0];
    if(!e)return '';
    c='<h2 id="mt">¿Eliminar este evento?</h2><p><b>'+esc(e.n)+'</b> dejará de verse en la agenda. Podrás deshacerlo mientras permanezcas en la lista.</p>'+
      btn('soft danger','borrarok','','Eliminar evento')+btn('soft','cerrarmodal','','Cancelar');
  }
  return '<div class="scrim" data-a="cerrarmodal"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt">'+c+'</div>';
}

// Profundidad en el flujo: más profunda entra por la derecha (.fwd), menos profunda por la izquierda (.rev).
var PROFUNDIDAD={entrada:1,login:2,home:3,mapa:3,recientes:3,perfil:4,lista:4,ubicacion:4,miseventos:4,ayuda:5,ajustes:6,
  ficha:5,sinpermiso:5,crear:5,permiso:6,permisonegado:6,partida:7,elegirlugar:8,nav:10,done:11,
  tutorial:11,permisocam:11,camaranegada:11,offline:11};

var ultima='', focoModal=null, observadorAviso=null;
function render(){
  var vista=PANTALLAS[S.screen];
  var activo=document.activeElement, accion=activo&&activo.dataset&&activo.dataset.a;
  var valor=activo&&activo.dataset&&activo.dataset.v;
  var focoDeLectura=activo&&activo.matches('h1,h2,.screen');
  var mismoEstado=ultima===S.screen;
  $('#app').classList.toggle('osc',S.screen==='nav');
  if(observadorAviso){observadorAviso.disconnect();observadorAviso=null}
  $('#app').innerHTML=barraSup()+(vista?vista():'')+modalHTML()+toastHTML();
  // El aviso puede crecer con texto ampliado; el FAB se desplaza por su altura real.
  var avisoEl=$('.toast');
  if(avisoEl&&$('.fab')){observadorAviso=new ResizeObserver(function(){
    $('#app').style.setProperty('--toast-height',avisoEl.offsetHeight+'px');
  });observadorAviso.observe(avisoEl)}
  // Volver a pintar la misma pantalla (cambiar de piso, de filtro…) no repite la animación de entrada.
  var el=$('#app .screen');
  if(el){
    el.setAttribute('role','main');
    if(S.screen==='nav')el.setAttribute('aria-label','Guía paso a paso simulada');
    // Un tutorial largo sin controles internos también debe poder desplazarse con el teclado.
    el.querySelectorAll('.body,.perm').forEach(function(region){
      if(!region.querySelector('button,input,select,textarea,summary,a[href]'))region.tabIndex=0;
    });
  }
  if(el&&ultima===S.screen)el.classList.add('same');
  ultima=S.screen;
  colocarCam();
  if(S.screen==='lista'&&S._focus){var q=$('#q');if(q)q.focus();S._focus=false}
  if(S.modal){
    // aria-modal no desactiva el fondo por sí solo; inert también lo retira del recorrido del lector.
    Array.from($('#app').children).forEach(function(n){if(!n.matches('.sheet,.scrim'))n.inert=true});
    var b=$('.sheet [data-a="cerrarmodal"]')||$('.sheet button');if(b)b.focus();
  }
  else if(mismoEstado&&accion){
    var candidato=Array.from(document.querySelectorAll('#app [data-a]')).find(function(e){return e.dataset.a===accion&&e.dataset.v===valor});
    if(candidato)candidato.focus({preventScroll:true});
  }
  else if(mismoEstado&&focoDeLectura){
    // Un aviso tras guardar repinta la vista: conserva el título que mostrar() acababa de enfocar.
    var lectura=$('#app .screen h1,#app .screen h2')||el;
    if(lectura){lectura.tabIndex=-1;lectura.focus({preventScroll:true})}
  }
  guardarEstado();
}
// Muestra una pantalla SIN tocar el historial del navegador (lo usan to() y el botón Atrás). Devuelve la pantalla real.
function mostrar(scr){
  // Rol insuficiente (H6): las pantallas del personal no se abren para nadie más, aunque se llegue por otro camino.
  if(SOLO_PERSONAL.indexOf(scr)>-1&&!esPersonal())scr='sinpermiso';
  var d=PROFUNDIDAD[scr]-PROFUNDIDAD[S.screen];
  if(scr!==S.screen){S.toast=null;S.undo=null;clearTimeout(tToast)}   // un aviso pertenece a la pantalla donde salió: no tapa la siguiente
  if(scr==='partida')S.viaPartida=true;
  if(scr==='nav'){
    iniciarSim();   // la guía camina sola mientras se ve; fuera de ella se pausa
    // Si la AR pasa a ser la vista activa sin haber pasado por continuarAR (p. ej. cámara permitida en Ajustes), el seguimiento
    // se quedaría en "Ubicándote…" y la guía no caminaría nunca.
    if(modo()==='ar'&&S.track==='ubicando')seguimiento();
  }else detenerSim();
  S.modal=null;S.screen=scr;render();
  var el=$('#app .screen');
  if(el&&d)el.classList.add(d>0?'fwd':'rev');
  // El foco pasa al título o a la región principal si no hay título, salvo que ya esté en un control (el buscador).
  var h=$('#app .screen h1, #app .screen h2')||el;
  if(h&&!$('#app').contains(document.activeElement)){h.setAttribute('tabindex','-1');h.focus({preventScroll:true})}
  return scr;
}
// Cambia de pantalla y deja una entrada en el historial, para que el botón Atrás del navegador (o el del teléfono)
// vuelva a la pantalla anterior en vez de sacar al usuario de la app (Shneiderman 6 y 7; probado 2026-11-11: antes
// history.length no crecía y Atrás dejaba la página). `reemplazar` sustituye la entrada actual: se usa al entrar con
// o sin cuenta, para que Atrás no vuelva al login.
// ¿Hay cambios sin guardar en el formulario del evento? (Shneiderman 5: no perderlos en silencio)
function edKey(e){return [e.n,e.t,e.l,e.fecha,e.h,e.d].join('|')}
function sinGuardar(){
  if(S.screen==='crear'&&S.ed&&S.ed0!=null)return edKey(S.ed)!==S.ed0;
  return false;
}
function to(scr,reemplazar,forzar){
  if(!forzar&&scr!==S.screen&&sinGuardar()){S.modal={t:'descartar',dest:scr};render();return}
  var antes=S.screen;
  scr=mostrar(scr);
  if(reemplazar||scr===antes)history.replaceState({s:scr},'');else history.pushState({s:scr},'');
}

/*
 * Recarga y botón Atrás. El estado de la sesión de navegación (pantalla, destino, partida, paso de la guía, borrador del
 * evento…) se guarda en sessionStorage tras cada render y se repone al cargar: recargar ya no devuelve a la portada.
 * Dura lo que la pestaña. La cuenta, los eventos y el tutorial siguen en localStorage. No se guardan la hoja abierta
 * (modal), la acción pendiente sin conexión (pend, es una función) ni el estado sin conexión (se lee del navegador).
 */
var EST='pn_estado';
function guardarEstado(){
  try{sessionStorage.setItem(EST,JSON.stringify({screen:S.screen,group:S.group,from:S.from,query:S.query,cat:S.cat,
    ev:S.ev,place:S.place?S.place.id:0,geo:S.geo,cam:S.cam,sel:S.sel,olugar:S.olugar,origin:S.origin,qp:S.qp,modo:S.modo,
    vista:S.vista,pos:S.pos,recents:S.recents,tutVuelta:S.tutVuelta,viaPartida:S.viaPartida,retorno:S.retorno,ayVuelta:S.ayVuelta,pfVuelta:S.pfVuelta,
    offVuelta:S.offVuelta,ajVuelta:S.ajVuelta,loc:S.loc,mtab:S.mtab,ed:S.ed,ed0:S.ed0}))}catch(e){}
}
// Pantalla a la que se puede ir de verdad con el estado actual: si falta lo que necesita (destino, borrador…), la más cercana.
function valida(scr){
  if(!PANTALLAS[scr])return 'home';
  if(SOLO_PERSONAL.indexOf(scr)>-1&&!esPersonal())return 'sinpermiso';
  if(['ficha','permiso','permisonegado','partida','elegirlugar','nav','done'].indexOf(scr)>-1&&!S.place)return 'home';
  if(scr==='crear'&&!S.ed)return 'miseventos';
  if(scr==='offline')return S.offVuelta||'home';   // la acción pendiente no sobrevive: no se queda una pantalla sin salida
  return scr;
}
function restaurar(){
  var g;
  try{g=JSON.parse(sessionStorage.getItem(EST))}catch(e){g=null}
  if(!g)return;
  ['group','from','query','cat','ev','geo','cam','sel','olugar','origin','qp','modo','vista','recents','tutVuelta','viaPartida',
   'retorno','ayVuelta','pfVuelta','offVuelta','ajVuelta','loc','mtab','ed','ed0'].forEach(function(k){if(g[k]!==undefined)S[k]=g[k]});
  S.place=g.place?byId(g.place)||null:null;
  if(S.loc.on&&Date.now()<S.loc.hasta)programar();else S.loc.on=false;
  if(S.place){buildSteps();S.pos=Math.min(Math.max(+g.pos||0,0),total());S.step=pasoEn(S.pos)}
  S.screen=valida(g.screen);
  if(S.screen==='nav'){if(modo()==='ar')seguimiento();iniciarSim()}
}
// Atrás / Adelante del navegador: se muestra la pantalla guardada en esa entrada del historial.
window.addEventListener('popstate',function(e){
  var s=e.state&&e.state.s;
  if(!s)return;
  if(S.modal){history.pushState({s:S.screen},'');S.modal=null;render();restaurarFocoModal();return}
  clearTimeout(tTrack);
  var v=valida(s);
  if(v!==S.screen&&sinGuardar()){history.pushState({s:S.screen},'');S.modal={t:'descartar',dest:v};render();return}
  if(v!==s)history.replaceState({s:v},'');
  mostrar(v);
  if(v==='nav'&&modo()==='ar')seguimiento();
});

/* ---------- Flujo del destino: ficha → (permiso) → partida → ruta ---------- */

// Sin conexión (H5): guarda la acción en S.pend y muestra la pantalla "Sin conexión"; Reintentar la repite.
function conRed(fn){
  if(!S.offline){fn();return}
  S.pend=fn;S.offVuelta=S.screen;S.offNota=false;to('offline');
}
function reintentar(){
  if(S.offline){S.offNota=true;render();return}
  var f=S.pend;S.pend=null;
  if(f)f();else to(S.offVuelta);
}
// Una ruta nueva (destino o partida elegidos) empieza la guía en el paso 0, sin pantalla de vista previa (se quitó el
// 2026-11-11: obligaba a tocar "Iniciar guía" justo después de dar el punto de partida). El tiempo estimado está en el banner.
// La AR es la vista de arranque (2026-11-18): la primera vez pasa por el tutorial y el permiso de cámara antes de la guía
// (S.retorno='nav'). Con la cámara ya rechazada no se insiste: la guía abre en el mapa y "Guía AR" sigue disponible.
function ruta(reemplazar){conRed(function(){
  buildSteps();S.pos=0;S.step=0;S.hold=4;S.esperaLleg=0;S.vista=pisoPaso();
  if(!ESCRITORIO.matches&&S.modo==='ar'&&(!leer(TUTO)||S.cam===null)){S.retorno='nav';S.tutVuelta=null;entrarAR(reemplazar);return}
  if(modo()==='ar')seguimiento();
  to('nav',reemplazar);
})}
/*
 * Entrar a "Punto de partida". El permiso de ubicación se pide ANTES de esta pantalla (Tabla III, prioridad alta):
 * sin preguntar → pantalla de permiso; ya dado → directo a la ruta desde "Tu ubicación"; ya rechazado → parte una entrada
 * (no se insiste) y la opción explica cómo activarlo.
 */
function abrirPartida(){
  S.olugar=0;S.qp='';
  if(S.geo===null){to('permiso');return}
  // Con el permiso dado se sale de "Tu ubicación" sin pasar por "Punto de partida" (−1 toque); "Cambiar inicio" sigue en la ruta.
  if(S.geo==='ok'){S.sel='aqui';S.origin={t:'aqui'};ruta();return}
  S.sel='norte';
  to('partida');
}

/* ---------- Guía AR: tutorial → cámara → seguimiento ---------- */

/*
 * Pasa a la guía AR desde la navegación (S.retorno). Orden: tutorial la primera vez (se recuerda en TUTO) → permiso de
 * cámara (S.cam) → vista AR. Cada paso llama de nuevo a continuarAR() al terminar. Rechazar la cámara no bloquea la app:
 * siempre queda el mapa.
 */
function entrarAR(reemplazar){if(!leer(TUTO))to('tutorial',reemplazar);else continuarAR(reemplazar)}
function continuarAR(reemplazar){
  if(S.cam!=='ok'){to(S.cam==='no'?'camaranegada':'permisocam',reemplazar);return}
  S.modo='ar';
  if(S.retorno==='nav')seguimiento();
  to(S.retorno,reemplazar);
}
// El seguimiento simulado tarda 1,6 s en "ubicarte"; después queda activo hasta que se pierde (Simular pérdida).
var tTrack=0;
function seguimiento(){
  S.track='ubicando';clearTimeout(tTrack);
  tTrack=setTimeout(function(){if(S.track==='ubicando'){S.track='activo';if(S.screen==='nav')render()}},1600);
}

/*
 * Cámara real de la guía AR (MVP 2026-12-02). Trampas:
 *   - getUserMedia solo existe en contexto seguro (https o localhost). Abierto con doble clic o por http en el teléfono no
 *     hay cámara: la guía cae al pasillo dibujado sin errores (camDisponible() falso).
 *   - render() reescribe #app entero en cada cambio de indicación; un <video> dentro del HTML se recrearía y parpadearía.
 *     Por eso hay UN solo <video> (CAM.video) que colocarCam() vuelve a meter en .ar después de cada render: mover el
 *     elemento no corta el stream.
 *   - Fuera de la guía AR la cámara se apaga (privacidad y batería); al volver se pide otra vez el stream, que el
 *     navegador concede sin preguntar si el permiso del sitio ya está dado.
 *   - Si falla al encenderse sola (colocarCam), CAM.fallo evita reintentar en cada render; Reintentar o Ajustes lo limpian.
 */
var CAM={stream:null,video:null,pidiendo:false,fallo:false};
function camDisponible(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)}
function camEnVivo(){return !!CAM.stream}
// ok() con el stream listo; fallo('negada') si la persona o el navegador la bloquean, fallo('error') si no hay cámara o está ocupada.
function encenderCam(ok,fallo){
  if(CAM.stream){ok();return}
  if(!camDisponible()){fallo('error');return}
  CAM.pidiendo=true;
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false}).then(function(st){
    CAM.pidiendo=false;CAM.fallo=false;CAM.stream=st;
    if(!CAM.video){
      CAM.video=document.createElement('video');CAM.video.className='camfondo';
      CAM.video.muted=true;CAM.video.setAttribute('playsinline','');CAM.video.setAttribute('aria-hidden','true');   // playsinline: sin él iOS abre el video a pantalla completa
    }
    CAM.video.srcObject=st;ok();
  },function(e){
    CAM.pidiendo=false;
    fallo(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'negada':'error');
  });
}
function apagarCam(){
  if(CAM.stream){CAM.stream.getTracks().forEach(function(t){t.stop()});CAM.stream=null}
  if(CAM.video){CAM.video.srcObject=null;if(CAM.video.parentNode)CAM.video.parentNode.removeChild(CAM.video)}
}
// Se llama al final de cada render(): mete el video en la caja AR de la guía, o apaga la cámara si ya no se ve.
function colocarCam(){
  var box=S.screen==='nav'&&modo()==='ar'?$('#app .ar'):null;
  if(!box){apagarCam();return}
  if(CAM.stream){
    box.insertBefore(CAM.video,box.firstChild);   // primero: el dibujo de la indicación y las etiquetas quedan encima
    var p=CAM.video.play();if(p&&p.catch)p.catch(function(){});
  }else if(S.cam==='ok'&&camDisponible()&&!CAM.pidiendo&&!CAM.fallo){
    // Se volvió a la guía (o se recargó la página) con el permiso ya dado: se enciende sola y se repinta con el video.
    encenderCam(function(){if(S.screen==='nav')render()},function(){CAM.fallo=true});
  }
}

/* ---------- Eventos: un solo listener, una acción por data-a ---------- */

// t = el botón pulsado (t.dataset.v es su valor, t.dataset.focus pide enfocar el buscador).
var ACCIONES={
  to:function(t){to(t.dataset.v)},
  tab:function(t){to(t.dataset.v)},

  // Sesión: el rol sale de la cuenta (ver FORMULARIOS.login). Se recuerda hasta cerrar sesión (H8).
  visitante:function(){S.user=null;S.recordada=true;escribir(SESION,{visitante:true});to('home',true)},
  login:function(){S.err='';S.lu='';to('login')},
  sesion:function(){S.user=null;S.recordada=false;escribir(SESION,null);to('entrada')},

  // Logo: al inicio (o a la entrada si aún no se ha elegido cómo entrar); en la guía abre la hoja de terminar.
  logo:function(){
    if(S.screen==='nav'){S.modal={t:'terminar'};render();return}
    to(S.recordada?'home':'entrada');
  },
  // Ayuda y Perfil guardan de dónde se vino (también desde la guía: "Volver" regresa a ella con su progreso).
  ayuda:function(){if(S.screen!=='ayuda')S.ayVuelta=S.screen;to('ayuda')},
  perfil:function(){if(S.screen!=='perfil')S.pfVuelta=S.screen;to('perfil')},
  ajustes:function(t){S.ajVuelta=t.dataset.v||S.screen;to('ajustes')},
  // Interruptores de Ajustes: ubicación (simulada) y cámara alternan permitida/denegada; conexión (simulada), con/sin.
  // La cámara es real: desde aquí no se puede retirar el permiso del navegador, pero apagarla impide usarla en la guía.
  // Encenderla solo marca el permiso; el navegador la pide de verdad al abrir la guía AR (colocarCam).
  aj:function(t){
    var v=t.dataset.v;
    if(v==='cam')CAM.fallo=false;
    if(v==='red')S.offline=!S.offline;
    else S[v]=S[v]==='ok'?'no':'ok';
    render();
  },
  // "Listo" en Ajustes: si se llegó desde un error y ya se arregló, sigue con lo que se estaba haciendo.
  ajlisto:function(){
    var v=S.ajVuelta;
    if(v==='permisonegado'&&S.geo==='ok'){S.sel='aqui';S.origin={t:'aqui'};ruta()}
    else if(v==='camaranegada'&&S.cam==='ok')continuarAR();
    else if(v==='offline'&&!S.offline)reintentar();
    else to(v);
  },
  reintentar:function(){reintentar()},

  open:function(t){S.group=t.dataset.v;S.query='';S.cat='todos';S.ev='hoy';S._focus=t.dataset.focus==='1';to('lista')},
  cat:function(t){S.cat=t.dataset.v;render()},
  ev:function(t){S.ev=t.dataset.v;render()},
  // "Quitar filtros" / "Borrar búsqueda" del estado sin resultados.
  limpiar:function(){S.query='';S.cat='todos';render()},
  limpiarqp:function(){S.qp='';render()},
  pick:function(t){
    var p=byId(t.dataset.v); if(!p) return;
    if(p.g==='profesores'&&!p.nav)return;
    S.from=S.screen;S.place=p;S.origin=null;S.viaPartida=false;
    // Lugares y puntos de atención: la fila ya trae zona y piso, así que se salta la ficha (−1 toque).
    if(p.g==='lugares'||p.g==='atencion')abrirPartida();else to('ficha');
  },
  ir:function(){abrirPartida()},
  sel:function(t){
    var v=t.dataset.v;
    if(v==='lugar'){S.qp='';to('elegirlugar')}
    else if(v==='aqui'&&S.geo!=='ok')to(S.geo===null?'permiso':'permisonegado');
    else{S.sel=v;render()}
  },
  olugar:function(t){S.olugar=+t.dataset.v;S.sel='lugar';to('partida')},
  inicio:function(){
    if(S.sel==='aqui'){
      if(S.geo!=='ok'){to(S.geo===null?'permiso':'permisonegado');return}
      S.origin={t:'aqui'};
    }else if(S.sel==='lugar')S.origin={t:'lugar',id:S.olugar};
    else S.origin={t:'punto',k:S.sel};
    ruta();
  },
  // Estas dos reemplazan la pantalla de permiso en el historial: Atrás no vuelve a preguntar.
  permitir:function(){S.geo='ok';S.sel='aqui';S.olugar=0;S.qp='';S.origin={t:'aqui'};ruta(true)},
  // "Ahora no" va directo a elegir una entrada (la pantalla de error solo sale al tocar "Mi ubicación exacta").
  rechazar:function(){S.geo='no';S.sel='norte';S.olugar=0;S.qp='';to('partida',true)},
  otroinicio:function(){S.sel='norte';S.olugar=0;S.qp='';to('partida')},

  // Cambiar a la guía AR pasa por el tutorial y el permiso de cámara (ver continuarAR); volver al mapa es directo.
  modo:function(t){
    if(t.dataset.v==='ar'){
      S.retorno=S.screen;S.tutVuelta=null;
      entrarAR();
    }else{S.modo=t.dataset.v;render()}
  },
  tutfin:function(){
    escribir(TUTO,1);
    var v=S.tutVuelta;S.tutVuelta=null;
    if(v)to(v);else continuarAR();
  },
  vertut:function(){S.tutVuelta=S.screen;to('tutorial')},
  // Permiso real (2026-12-02): pide la cámara al navegador. Sin https o sin cámara no hay a quién pedirla: se sigue con el
  // pasillo dibujado (S.cam='ok' sin stream) en vez de bloquear la guía.
  permitircam:function(){
    CAM.fallo=false;
    encenderCam(function(){S.cam='ok';continuarAR()},function(r){
      if(r==='negada'){S.cam='no';to('camaranegada',S.screen==='camaranegada')}
      else{S.cam='ok';CAM.fallo=true;continuarAR()}
    });
  },
  rechazarcam:function(){S.cam='no';to('camaranegada')},
  usarmapa:function(){S.modo='plano';to(S.retorno)},
  // Seguimiento AR (RF-19): "Simular pérdida" solo existe para poder probar el estado; Reintentar vuelve a ubicar.
  perder:function(){S.track='perdida';render()},
  reubicar:function(){seguimiento();render()},

  // Terminar la guía (H3 / RF-20): la hoja (la simulación queda en pausa mientras está abierta) ofrece seguir, cambiar el inicio, cambiar de destino o terminar.
  terminar:function(){S.modal={t:'terminar'};render()},
  terminarok:function(){to('home')},
  // Vuelve a "Punto de partida" con la opción actual marcada; al confirmar, la guía empieza de nuevo desde el nuevo inicio.
  cambiarinicio:function(){
    var o=S.origin||{t:'aqui'};
    S.sel=o.t==='punto'?o.k:o.t==='lugar'?'lugar':'aqui';
    if(o.t==='lugar')S.olugar=o.id;
    to('partida');
  },
  cambiardestino:function(){ACCIONES.open({dataset:{v:'todo',focus:'1'}})},
  cerrarmodal:function(){S.modal=null;render();restaurarFocoModal()},   // la simulación sigue donde se quedó (simTick no avanza con una hoja abierta)
  // Al llegar (la guía lo llama sola al terminar el recorrido), el destino pasa al inicio de "Recientes" sin duplicarse.
  arrive:function(){S.recents=[S.place.id].concat(S.recents.filter(function(x){return x!==S.place.id})).slice(0,6);to('done')},

  // Ubicación del personal (cada acción revisa el rol además de que la pantalla ya esté bloqueada)
  // El nivel y la duración se aplican al instante (no hay "Guardar"): si se está compartiendo, el aviso de arriba lo refleja.
  nivel:function(t){if(!permitido())return;S.loc.nivel=t.dataset.v;render()},
  compartir:function(){if(!permitido())return;S.loc.on=true;S.loc.hasta=Date.now()+S.loc.dur*60000;programar();to('ubicacion')},
  apagar:function(){if(!permitido())return;S.loc.on=false;clearTimeout(tLoc);clearInterval(iLoc);render()},

  // Eventos del personal
  mtab:function(t){S.mtab=t.dataset.v;render()},
  // Fecha y hora vienen rellenas (hoy, próxima hora): lo habitual es cambiar una sola cosa.
  nuevo:function(){S.ed={id:0,n:'',t:'evento',l:'',fecha:hoy(),h:horaSig(),d:'',err:''};S.ed0=edKey(S.ed);to('crear')},
  editarev:function(t){
    if(!permitido())return;
    S.ed=JSON.parse(JSON.stringify(EVENTOS.filter(function(e){return e.id===+t.dataset.v})[0]));S.ed.err='';S.ed0=edKey(S.ed);to('crear');
  },
  tipo:function(t){S.ed.t=t.dataset.v;render()},
  publicar:function(){
    if(!permitido())return;
    conRed(function(){
      var e=S.ed, r={id:e.id,n:e.n,t:e.t,l:+e.l,fecha:e.fecha,h:e.h,d:e.d,by:e.by||S.user.u};
      // Al editar uno de ejemplo no se copia `dia`: desde ahora manda la fecha elegida.
      if(e.id)EVENTOS=EVENTOS.map(function(x){return x.id===e.id?r:x});
      else{r.id=EVENTOS.reduce(function(a,x){return Math.max(a,x.id)},100)+1;EVENTOS.push(r)}
      guardar();S.mtab='todos';S.ed=null;
      // Vuelve a la lista (reemplaza el formulario en el historial) y lo confirma con un aviso: ya no hay pantalla "¡Evento publicado!".
      to('miseventos',true);aviso(e.id?'Evento actualizado':'Evento publicado');
    });
  },
  pedirborrar:function(t){if(!permitido())return;S.modal={t:'borrar',id:+t.dataset.v};render()},
  borrarok:function(){
    if(!permitido())return;
    var id=S.modal.id, i=EVENTOS.map(function(x){return x.id}).indexOf(id);
    var u={ev:EVENTOS[i],i:i,rec:S.recents.slice()};
    EVENTOS=EVENTOS.filter(function(x){return x.id!==id});
    S.recents=S.recents.filter(function(x){return x!==id});
    guardar();S.ed=null;to('miseventos',true);
    S.undo=u;aviso('Evento eliminado',true);   // después de to(): cambiar de pantalla limpia el aviso y su S.undo
  },
  deshacer:function(){
    var u=S.undo;if(!u)return;
    EVENTOS.splice(u.i,0,u.ev);S.recents=u.rec;S.undo=null;S.toast=null;clearTimeout(tToast);
    guardar();render();aviso('Evento recuperado');
    var recuperado=Array.from(document.querySelectorAll('[data-a="editarev"]')).find(function(b){return +b.dataset.v===u.ev.id});
    if(recuperado)recuperado.focus();
  },
  descartarok:function(){var d=S.modal.dest;S.ed0=null;to(d,false,true)}
};
var FORMULARIOS={
  // Inicio de sesión simulado: busca la cuenta en USUARIOS (datos.js); su rol es el que vale (H6, RF-23).
  login:function(f){
    var u=f.u.value.trim().toLowerCase(), p=f.p.value;
    var cuenta=USUARIOS.filter(function(x){return x.u===u&&x.p===p})[0];
    if(!cuenta){S.lu=f.u.value;S.err='Usuario o contraseña incorrectos. Revísalos e inténtalo de nuevo.';render();var er=$('.err');if(er){er.setAttribute('tabindex','-1');er.focus()}return}
    S.user={n:cuenta.n,rol:cuenta.rol,u:cuenta.u};S.recordada=true;escribir(SESION,S.user);S.err='';S.lu='';to('home',true);
  },
  // Crear o editar un evento: valida y pasa al resumen (todavía no se guarda).
  evento:function(f){
    var e=S.ed;
    e.n=f.n.value.trim();e.l=f.l.value;e.fecha=f.fecha.value;e.h=f.h.value;e.d=f.d.value.trim();
    if(!e.n||!e.l||!e.fecha||!e.h){e.err='Completa el nombre, el lugar, la fecha y la hora.';render();return}
    if(e.fecha<hoy()){e.err='La fecha no puede ser anterior a hoy.';render();return}
    e.err='';ACCIONES.publicar();
  }
};

$('#app').addEventListener('click',function(e){
  var t=e.target.closest('[data-a]'); if(!t) return;
  if(!S.modal)focoModal={accion:t.dataset.a,valor:t.dataset.v};
  var f=ACCIONES[t.dataset.a]; if(f) f(t);
});
function restaurarFocoModal(){
  if(!focoModal){var h=$('.screen h1,.screen h2');if(h){h.tabIndex=-1;h.focus()}return;}
  var destino=Array.from(document.querySelectorAll('#app [data-a]')).find(function(e){return e.dataset.a===focoModal.accion&&e.dataset.v===focoModal.valor});
  if(destino)destino.focus({preventScroll:true});
  focoModal=null;
}
$('#app').addEventListener('submit',function(e){
  e.preventDefault();
  var f=FORMULARIOS[e.target.dataset.f]; if(f) f(e.target);
});
// Escribir filtra la lista sin repintar la pantalla (no se pierde el foco); los campos con data-ed
// copian su valor al borrador (S.ed) para que cambiar de pestaña dentro del formulario no los borre; los
// selector con data-loc fija la duración de la ubicación.
function copiar(e){
  var t=e.target;
  if(t.dataset.ed&&S.ed)S.ed[t.dataset.ed]=t.value;
  if(t.dataset.loc&&esPersonal()){
    S.loc.dur=+t.value;
    if(locActiva()){S.loc.hasta=Date.now()+S.loc.dur*60000;programar()}   // cambiar la duración reinicia el tiempo, como antes al guardar
    render();var sd=$('[data-loc]');if(sd)sd.focus();
  }
  guardarEstado();   // escribir no repinta, así que se guarda aquí para que recargar no pierda lo escrito
}
$('#app').addEventListener('input',function(e){
  if(e.target.id==='q'){S.query=e.target.value;$('#list').innerHTML=results()}
  if(e.target.id==='qp'){S.qp=e.target.value;$('#listp').innerHTML=listaPartida()}
  if(e.target.id==='q'||e.target.id==='qp'){
    var lista=$('#list')||$('#listp'),anuncio=$('#resultados');
    var cantidad=lista.querySelectorAll('.li').length;
    if(anuncio)anuncio.textContent=cantidad+(cantidad===1?' resultado.':' resultados.');
  }
  copiar(e);
});
$('#app').addEventListener('change',copiar);
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&e.target.matches('.ib'))e.target.classList.add('tip-oculto');
  if(!S.modal&&S.undo&&e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='z'&&!e.target.closest('input,textarea,select,[contenteditable="true"]')){
    var deshacer=$('[data-a="deshacer"]');if(deshacer){e.preventDefault();deshacer.focus()}return;
  }
  // Los radios hechos con botones conservan Tab y ofrecen también las flechas esperadas por ARIA.
  var radio=e.target.closest('[role="radio"]');
  if(!S.modal&&radio&&['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].indexOf(e.key)>-1){
    var grupo=radio.closest('[role="radiogroup"]'),opciones=Array.from(grupo.querySelectorAll('[role="radio"]'));
    var i=opciones.indexOf(radio),n=e.key==='Home'?0:e.key==='End'?opciones.length-1:(i+(['ArrowRight','ArrowDown'].indexOf(e.key)>-1?1:-1)+opciones.length)%opciones.length;
    e.preventDefault();opciones[n].focus();opciones[n].click();return;
  }
  if(!S.modal)return;
  if(e.key==='Escape'){S.modal=null;render();restaurarFocoModal();return}
  // La hoja es modal: el teclado no debe alcanzar controles de la pantalla que queda detrás.
  if(e.key==='Tab'){
    var botones=Array.from(document.querySelectorAll('.sheet button:not([disabled])'));
    if(!botones.length)return;
    var primero=botones[0],ultimo=botones[botones.length-1];
    if(!$('.sheet').contains(document.activeElement)){e.preventDefault();primero.focus();return}
    if(e.shiftKey&&document.activeElement===primero){e.preventDefault();ultimo.focus()}
    else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primero.focus()}
  }
});
$('#app').addEventListener('focusin',function(e){e.target.classList.remove('tip-oculto')});
$('#app').addEventListener('pointerover',function(e){var b=e.target.closest('.ib');if(b)b.classList.remove('tip-oculto')});
// Conexión real del navegador: se suma a la simulada en Ajustes. Solo repinta donde se ve el estado.
function cambioRed(){S.offline=navigator.onLine===false;if(['home','offline','ajustes'].indexOf(S.screen)>-1)render()}
window.addEventListener('online',cambioRed);
window.addEventListener('offline',cambioRed);
// Si el dispositivo cambia de táctil a ratón (o al revés), repinta para mostrar u ocultar la guía AR.
if(ESCRITORIO.addEventListener)ESCRITORIO.addEventListener('change',render);
restaurar();
history.replaceState({s:S.screen},'');
render();
})();
