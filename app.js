/*
 * Lógica de Pathnode: estado, pantallas y eventos. Los datos (lugares, profesores, eventos, iconos, roles,
 * usuarios de ejemplo) viven en datos.js, que se carga antes y publica `window.PN_DATOS`.
 *
 * Flujo de pantallas (S.screen):
 *   splash → entrada → (login) → home ⇄ lista → ficha → (permiso) → partida → route → nav → done
 *                                  ↘ mapa / recientes (pestañas de la barra inferior) / perfil → ayuda, ajustes, tutorial
 *   Solo profesores y personal, desde tarjetas de home (un solo nivel global: la barra inferior):
 *     ubicacion → config                        (compartir la ubicación y, con "Cambiar", su nivel de detalle y duración)
 *     miseventos → crear → confirmar → publicado (crear, editar y eliminar eventos; to() los bloquea con 'sinpermiso')
 *   Pantallas de estado (RF-22), todas con un mensaje sencillo y una acción: permisonegado, camaranegada, offline,
 *   sinpermiso y los "sin resultados" de las listas. Se arman con los mismos componentes (estadoPantalla, sinResultados).
 *
 * Qué ve cada rol (S.user): visitante (null) → Lugares, Eventos y Seguridad e información. Estudiante → además Profesores
 * (ubicación que ellos comparten). Profesor o personal → todo lo anterior + Ubicación y Mis eventos. El rol sale de la
 * cuenta (USUARIOS), no se elige. Se recuerda la sesión en localStorage (SESION) hasta que se cierra.
 *
 * Formato de ubicación único (Tabla III): "Edificio › Piso › Lugar", siempre en ese orden (ver ubic()).
 *
 * Los permisos de ubicación (S.geo) y de cámara (S.cam) se piden ANTES de la pantalla que los usa: la ubicación antes
 * de "Punto de partida", la cámara al abrir la guía AR. Todo está simulado: no hay geolocalización, ni cámara AR, ni
 * servidor. Las respuestas se recuerdan mientras la página esté abierta y se cambian en Ajustes.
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
// Formato único de ubicación: Edificio › Piso › Lugar (el último es opcional).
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
function fechaLarga(s){return fechaDe(s).toLocaleDateString('es',{day:'numeric',month:'long',year:'numeric'})}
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
 *   query    texto del buscador        cat, edif, pis  filtros combinables de Lugares ('todos' = sin filtro)
 *   ev       pestaña de Eventos ('hoy' | 'semana')
 *   place    destino elegido (ver byId)   geo, cam  permisos simulados: null (sin preguntar) | 'ok' | 'no'
 *   sel      opción marcada en "Punto de partida": 'aqui' | 'norte' | 'sur' | 'lugar' (olugar = id del lugar elegido)
 *   origin   partida confirmada: {t:'aqui'} | {t:'punto',k} | {t:'lugar',id}      qp  buscador del selector de lugar
 *   modo     'plano' (mapa 2D) | 'ar' (guía AR simulada)       vista  piso que se dibuja en el mapa     f0  piso de partida
 *   steps    pasos de la ruta (buildSteps)   step  índice del paso actual   recalc  true mientras "recalcula"
 *   pinMapa  destino que resalta la pestaña Mapa tras "Ver en el mapa" (o null)
 *   track    estado del seguimiento AR: 'ubicando' | 'activo' | 'perdida'      retorno  pantalla a la que vuelve la guía AR
 *   tut      paso del tutorial   tutVuelta  pantalla a la que vuelve el tutorial si se abrió desde Ayuda (o null)
 *   offline  true si no hay conexión (real o simulada en Ajustes)   pend  acción que "Reintentar" repite   modal  hoja abierta
 *   ayVuelta, offVuelta, ajVuelta  pantallas de las que se llegó a Ayuda, a "Sin conexión" y a Ajustes   offNota  "sigue sin conexión"
 *   lu       usuario escrito en el último intento de inicio de sesión fallido (para no obligar a escribirlo de nuevo)
 *   recents  ids de destinos alcanzados, el último primero (máx. 6)
 *   loc      ubicación compartida del personal: {on, nivel, dur (min), hasta (ms)}     cfg  borrador de Configuración
 *   mtab     filtro de Mis eventos   ed  borrador del evento que se crea/edita (o null)   pub  último evento publicado
 *   _focus   pide enfocar el buscador en el próximo render (se apaga solo)
 */
var S={screen:'splash',group:'lugares',user:SES.user,recordada:SES.recordada,err:'',from:'home',query:'',cat:'todos',edif:'todos',pis:'todos',
  ev:'hoy',place:null,geo:null,cam:null,sel:'aqui',olugar:0,origin:null,qp:'',modo:'plano',vista:0,f0:0,step:0,steps:[],recalc:false,
  track:'ubicando',retorno:'route',tut:0,tutVuelta:null,offline:navigator.onLine===false,pend:null,modal:null,ayVuelta:'perfil',
  offVuelta:'home',offNota:false,ajVuelta:'perfil',lu:'',pinMapa:null,recents:[],
  loc:{on:false,nivel:'edificio',dur:60,hasta:0},cfg:null,mtab:'todos',ed:null,pub:null};

function esPersonal(){return !!S.user&&S.user.rol==='personal'}
// Pantallas que solo abre el personal. to() las bloquea para cualquier otro rol (Tabla I, H6): no basta con ocultar la tarjeta.
var SOLO_PERSONAL=['ubicacion','config','miseventos','crear','confirmar','publicado'];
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
 *   evento     hereda edificio, piso y ruta de su lugar; añade `lug` (nombre del lugar) y `e` (el evento).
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
function modo(){return ESCRITORIO.matches?'plano':S.modo}

/*
 * Pasos de la ruta, calculados con los metros del destino (p.m).
 * Desde un lugar: |m destino − m origen| (mínimo 15 m) + 30 m si es otro edificio; el resto de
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
function remaining(){return S.steps.slice(S.step).reduce(function(a,s){return a+s.m},0)}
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

// Cabecera con botón "Volver" a la pantalla `back`.
function header(title,back){return '<header class="hd"><button class="ib" data-a="to" data-v="'+back+'" aria-label="Volver">'+ic('chev-l')+'</button><h2>'+title+'</h2></header>'}
function titleHeader(title){return '<header class="hd"><h2 style="padding-left:12px">'+title+'</h2></header>'}
// Cabecera de ruta y navegación: "Volver" + pestañas Mapa / Guía AR (en escritorio no hay AR: solo el título).
// Con `cerrar` añade la X de "Terminar guía" (H3): abre la hoja que permite seguir, cambiar de destino o terminar.
function headerModo(back,etq,titulo,cerrar){
  return '<header class="hd"><button class="ib" data-a="to" data-v="'+back+'" aria-label="'+etq+'">'+ic('chev-l')+'</button>'+
    (ESCRITORIO.matches?'<h2>'+titulo+'</h2>':seg('modo',S.modo,[['plano','Mapa'],['ar','Guía AR']]))+
    (cerrar?'<button class="ib" data-a="terminar" aria-label="Terminar guía">'+ic('x')+'</button>':'')+'</header>';
}
// Punto de color junto al nombre de un profesor: verde si solo comparte un estado, gris si no comparte nada.
function punto(p){return p.g==='profesores'&&(!p.on||p.modo==='estado')?'<i class="dot '+(p.on?'on':'off')+'"></i>':''}
// Fila de lista; `accion` es lo que hace al tocarla (por defecto, abrir su ficha). Un profesor sin ubicación
// navegable sale atenuado, pero se abre igual: la ficha le explica por qué no hay ruta.
function item(p,soloHora,accion){
  var cu=p.g==='eventos'?'<small>'+cuando(p.e,soloHora)+'</small>':'';
  var cuerpo='<span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+punto(p)+'</b><small>'+sub(p)+'</small>'+cu+'</span>';
  return '<button class="li'+(p.g==='profesores'&&!p.nav?' off':'')+'" data-a="'+(accion||'pick')+'" data-v="'+p.id+'">'+cuerpo+ic('chev-r')+'</button>';
}
// Tarjeta del destino elegido (evento, partida, ruta, llegada).
function destCard(p){return '<div class="dest"><span class="tl">'+ic(p.k)+'</span><div><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small>'+(p.g==='eventos'?'<small>'+cuando(p.e)+'</small>':'')+'</div></div>'}
function pinLogo(w,h,dot){return '<svg width="'+w+'" height="'+h+'" viewBox="-14 -26 28 28" aria-hidden="true"><path d="'+PIN+'" fill="#FF7A3D"/><circle cy="-19" r="4.6" fill="'+dot+'"/></svg>'}
// Tarjeta grande de menú: acción, valor, color y icono de la miniatura, título, detalle e icono final.
function card(a,v,color,icono,titulo,det,fin){
  return '<button class="card" data-a="'+a+'" data-v="'+v+'"><span class="ct" style="background:'+color+'">'+ic(icono)+'</span><span class="tx"><b>'+titulo+'</b><small>'+det+'</small></span>'+ic(fin||'chev-r')+'</button>';
}
function tabsBar(cur){
  var T=[['home','home','Inicio'],['mapa','map','Mapa'],['recientes','clock','Recientes']];
  return '<nav class="tabs" aria-label="Secciones">'+T.map(function(t){return '<button class="tab" data-a="tab" data-v="'+t[0]+'" '+(cur===t[0]?'aria-current="page"':'')+'>'+ic(t[1])+t[2]+'</button>'}).join('')+'</nav>';
}
// Pestañas con forma de selector segmentado (type=button: dentro de un formulario no deben enviarlo).
function seg(accion,actual,opciones){
  return '<div class="seg" role="radiogroup">'+opciones.map(function(o){return '<button type="button" role="radio" aria-checked="'+(actual===o[0])+'" data-a="'+accion+'" data-v="'+o[0]+'">'+o[1]+'</button>'}).join('')+'</div>';
}
// Filtros en píldoras. El texto de cada opción puede llevar HTML.
function chips(accion,actual,opciones){
  return '<div class="chips" role="group">'+opciones.map(function(o){return '<button type="button" class="chip" data-a="'+accion+'" data-v="'+o[0]+'" aria-pressed="'+(actual===o[0])+'">'+o[1]+'</button>'}).join('')+'</div>';
}
// Opción de una lista de selección única (radio).
function opcion(accion,val,actual,icono,titulo,det){
  return '<button type="button" class="opt" role="radio" aria-checked="'+(actual===val)+'" data-a="'+accion+'" data-v="'+val+'">'+ic(icono)+'<span class="tx"><b>'+titulo+'</b>'+(det?'<small>'+det+'</small>':'')+'</span><span class="rd"></span></button>';
}
function campo(id,etq,valor,extra){return '<label class="fld"><span>'+etq+'</span><input name="'+id+'" value="'+esc(valor)+'" autocomplete="off" '+(extra||'')+'></label>'}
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
// Fila "etiqueta / valor" del resumen (ficha, confirmar evento).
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
  return '<div class="live'+(on?' on':'')+'" role="status"><i class="dot '+(on?'on':'off')+'"></i><div><b>'+(on?'Ubicación compartida':'Ubicación pausada')+'</b><small>'+
    (on?esc(nombreDe(NIVELES,S.loc.nivel))+' · quedan '+restoTxt()+' (hasta las '+hastaTxt()+')':'Nadie ve dónde estás')+'</small></div>'+
    (on?'<button class="link" data-a="apagar">Detener</button>':'')+'</div>';
}
// Fila de "Mis eventos": abre el evento y trae Editar y Eliminar a la vista (H3 / RF-21).
function filaEvento(e){
  return '<div class="evrow">'+item(destinoEvento(e),false,'verev')+'<div class="acts"><button class="btn-mini" data-a="editarev" data-v="'+e.id+'">'+ic('edit')+'Editar</button>'+
    '<button class="btn-mini danger" data-a="pedirborrar" data-v="'+e.id+'">'+ic('trash')+'Eliminar</button></div></div>';
}

/*
 * Destinos que ve el usuario en un grupo, con un orden visible (Tabla III):
 *   lugares     por edificio, luego piso y nombre (la lista pinta un encabezado por edificio)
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
// Lugares con un encabezado por edificio (llegan ya ordenados por edificio).
function porEdificio(r){
  var h='',b=null;
  r.forEach(function(p){if(p.b!==b){b=p.b;h+='<h3 class="sec">'+esc(b)+'</h3>'}h+=item(p)});
  return h;
}
function hayFiltros(){return !!S.query.trim()||(S.group==='lugares'&&(S.cat!=='todos'||S.edif!=='todos'||S.pis!=='todos'))}
// Selector desplegable de un filtro; `ops` = [[valor, texto]]. Cambiarlo repinta solo la lista (copiar()).
function selFiltro(k,icono,etq,ops,val){
  return '<label class="dur">'+ic(icono)+'<select data-flt="'+k+'" aria-label="'+etq+'">'+ops.map(function(o){
    return '<option value="'+esc(o[0])+'"'+(val===o[0]?' selected':'')+'>'+esc(o[1])+'</option>'}).join('')+'</select></label>';
}
// Filtros de edificio y piso de Lugares; se combinan entre sí y con la categoría (Tabla III, búsqueda).
function filtrosLugar(){
  var ed=[],pi=[];
  D.LUGARES.forEach(function(p){if(ed.indexOf(p.b)<0)ed.push(p.b);if(pi.indexOf(p.f)<0)pi.push(p.f)});
  ed.sort(function(a,b){return a.localeCompare(b,'es')});pi.sort(function(a,b){return a-b});
  return '<div class="selrow">'+selFiltro('edif','building','Edificio',[['todos','Edificio: todos']].concat(ed.map(function(b){return [b,b]})),S.edif)+
    selFiltro('pis','stairs','Piso',[['todos','Piso: todos']].concat(pi.map(function(f){return [String(f),piso(f)]})),S.pis)+'</div>';
}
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
    return (S.cat==='todos'||p.c===S.cat)&&(S.edif==='todos'||p.b===S.edif)&&(S.pis==='todos'||String(p.f)===S.pis)});
  if(S.group==='eventos')r=r.filter(function(p){return enRango(p.e,S.ev)});
  if(!r.length){
    if(S.group==='eventos')return S.ev==='hoy'?sinResultados('No hay eventos hoy.',['ev','Ver esta semana','semana']):sinResultados('No hay eventos esta semana.');
    return sinResultados('No encontramos resultados con esos filtros.',hayFiltros()?['limpiar',S.group==='lugares'?'Quitar filtros':'Borrar búsqueda']:null);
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
 *   yo       [x,y] punto de partida de ejemplo   yoPin  [x,y] pin de "estás aquí" (Compartir mi ubicación)
 */
function mapSVG(o){
  var f=o.piso, p=o.ruta?S.place:o.destino, fin=!!p&&p.f===f;
  var ini=!!o.ruta&&f===S.f0, mid=!!o.ruta&&S.f0!==S.place.f;
  var d=ini&&fin?'M40 90H249V50':ini&&mid?'M40 90H150':fin&&mid?'M150 90H249V50':'';
  var bloque='fill="#D6DDE2"', dest='fill="#FFE2D3" stroke="#FF7A3D" stroke-width="1.5"';
  return '<svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid meet" aria-label="'+(o.ruta?'Mapa de la ruta':'Plano del edificio')+'" role="img">'+
   '<rect width="300" height="180" fill="#E6EBEE"/>'+
   '<rect x="16" y="16" width="70" height="50" rx="4" '+bloque+'/><rect x="100" y="16" width="70" height="50" rx="4" '+bloque+'/><rect x="214" y="16" width="70" height="50" rx="4" '+(fin?dest:bloque)+'/>'+
   '<rect x="16" y="114" width="70" height="50" rx="4" '+bloque+'/><rect x="100" y="114" width="70" height="50" rx="4" '+bloque+'/><rect x="214" y="114" width="70" height="50" rx="4" '+bloque+'/>'+
   '<rect x="8" y="76" width="284" height="28" fill="#FAFBFC"/>'+
   (d?'<path class="route" d="'+d+'" fill="none" stroke="#14B8A6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 6"/>':'')+
   (mid&&(ini||fin)?'<g transform="translate(150 90)"><rect x="-12" y="-12" width="24" height="24" rx="7" fill="#fff" stroke="#14B8A6" stroke-width="2"/><path d="M-6 6h4v-4h4v-4h4" fill="none" stroke="#0E9F8E" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>':'')+
   (ini?'<circle cx="40" cy="90" r="11" fill="#14B8A6" opacity=".25"/><circle cx="40" cy="90" r="6.5" fill="#14B8A6" stroke="#fff" stroke-width="2.6"/>':'')+
   (o.yo?'<circle cx="'+o.yo[0]+'" cy="'+o.yo[1]+'" r="11" fill="#14B8A6" opacity=".25"/><circle cx="'+o.yo[0]+'" cy="'+o.yo[1]+'" r="6.5" fill="#14B8A6" stroke="#fff" stroke-width="2.6"/>':'')+
   (o.yoPin?'<circle class="halo" cx="'+o.yoPin[0]+'" cy="'+o.yoPin[1]+'" r="26" fill="#14B8A6" opacity=".22"/><g transform="translate('+o.yoPin[0]+' '+(o.yoPin[1]+6)+')"><path d="'+PIN+'" fill="#0F1E2B" stroke="#fff" stroke-width="1.6"/><circle cy="-19" r="4" fill="#fff"/></g>':'')+
   (fin?'<g transform="translate(249 56)"><path d="'+PIN+'" fill="#FF7A3D" stroke="#fff" stroke-width="1.6"/><circle cy="-19" r="4" fill="#fff"/></g>':'')+'</svg>'+
   (o.yoPin||o.yo?'':'<span class="chipf">'+piso(f)+'</span>');
}
// Selector de piso: planta baja y pisos 1 a 3 (los de los datos de ejemplo). Botones de 48 px de alto como mínimo (ley de Fitts).
function pisos(sel){return '<div class="floors" role="group" aria-label="Piso">'+[3,2,1,0].map(function(n){return '<button data-a="piso" data-v="'+n+'" aria-pressed="'+(n===sel)+'">'+piso(n)+'</button>'}).join('')+'</div>'}
function mapBox(o){return '<div class="mapbox"><div class="map">'+mapSVG(o)+'</div>'+pisos(o.piso)+'</div>'}

/*
 * Escena de la guía AR (simulada): un pasillo en perspectiva con la indicación del paso `s` (s.i):
 * flechas hacia delante, giro, escalera (con el piso al que se sube) o el pin de destino al fondo.
 */
function arSVG(s,oculto){
  var T='#2FD6C3';
  function chev(y,sc,op){return '<path transform="translate(150 '+y+') scale('+sc+')" d="M-36 8L0 -14L36 8L36 20L0 -2L-36 20Z" fill="'+T+'" opacity="'+op+'"/>'}
  var g='';
  if(s.i==='arrow-up')g=chev(232,1.25,1)+chev(190,.9,.8)+chev(158,.6,.6);
  else if(s.i==='turn-r')g='<path d="M150 238V196Q150 166 182 166H214" fill="none" stroke="'+T+'" stroke-width="16" stroke-linecap="round"/><polygon points="212,146 242,166 212,186" fill="'+T+'"/>';
  else if(s.i==='turn-l')g='<path d="M150 238V196Q150 166 118 166H86" fill="none" stroke="'+T+'" stroke-width="16" stroke-linecap="round"/><polygon points="88,146 58,166 88,186" fill="'+T+'"/>';
  else if(s.i==='stairs')g=
    '<rect x="55" y="205" width="190" height="30" rx="3" fill="#56677A"/><rect x="75" y="178" width="150" height="27" rx="3" fill="#4B5C6E"/>'+
    '<rect x="95" y="153" width="110" height="25" rx="3" fill="#41515F"/><rect x="115" y="131" width="70" height="22" rx="3" fill="#374652"/>'+
    '<text x="150" y="64" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">'+piso(s.pf).toUpperCase()+'</text>'+
    '<path d="'+(s.up?'M150 118V84M136 98l14-14 14 14':'M150 84V118M136 104l14 14 14-14')+'" fill="none" stroke="'+T+'" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
  else g='<ellipse cx="150" cy="152" rx="34" ry="7" fill="#000" opacity=".25"/><g transform="translate(150 150) scale(2.3)"><path d="'+PIN+'" fill="#FF7A3D" stroke="#fff" stroke-width="1"/><circle cy="-19" r="4" fill="#fff"/></g>';
  if(oculto)g='';   // sin posición no se dibuja la indicación: mostrarla sería mentir
  return '<svg viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
   '<rect width="300" height="260" fill="#1F2A33"/><polygon points="0,0 300,0 190,85 110,85" fill="#18222A"/>'+
   '<polygon points="0,0 110,85 110,135 0,260" fill="#2A3640"/><polygon points="300,0 190,85 190,135 300,260" fill="#2A3640"/>'+
   '<polygon points="25,78.7 60,87.1 60,191.8 25,231.6" fill="#1F2A33" stroke="#3E4C58"/><polygon points="275,78.7 240,87.1 240,191.8 275,231.6" fill="#1F2A33" stroke="#3E4C58"/>'+
   '<rect x="110" y="85" width="80" height="50" fill="#34424D"/><polygon points="0,260 110,135 190,135 300,260" fill="#3B4955"/>'+g+'</svg>';
}
/*
 * Caja de la guía AR. Con `vivo` (solo en la navegación) muestra el estado del seguimiento (S.track): "Ubicándote…"
 * al empezar, "Seguimiento activo" y "Posición perdida". Al perderse oculta la flecha y ofrece Reintentar o pasar al
 * mapa. "Simular pérdida" existe solo para poder probar ese estado en la simulación.
 */
function arBox(s,vivo){
  var txt={ubicando:'Ubicándote…',activo:'Seguimiento activo',perdida:'Posición perdida'};
  return '<div class="ar">'+arSVG(s,vivo&&S.track!=='activo')+'<span class="badge">Simulación de guía AR</span>'+
    (vivo?'<span class="trk '+S.track+'" role="status">'+txt[S.track]+'</span>':'')+
    (vivo&&S.track==='perdida'?'<div class="lost" role="alert">'+ic('alert')+'<b>Perdimos tu posición</b><p>Apunta la cámara al pasillo y camina despacio, o sigue con el mapa.</p>'+
      '<div class="two">'+btn('teal','reubicar','','Reintentar')+btn('soft','modo','plano','Ver en el mapa')+'</div></div>':'')+
    '<span class="safe">'+ic('alert')+'Mira por dónde caminas</span>'+
    (vivo&&S.track==='activo'?'<button class="sim" data-a="perder">Simular pérdida</button>':'')+'</div>';
}

/* ---------- Pantallas: cada una devuelve su HTML a partir de S ---------- */

// Pestaña de la barra inferior que se marca en una pantalla de detalle: la de donde se llegó, o Inicio.
function tabDe(desde){return desde==='mapa'||desde==='recientes'?desde:'home'}

var PANTALLAS={
  splash:function(){
    return '<section class="screen splash">'+pinLogo(74,92,'#0A2033')+'<h1>Pathnode</h1><p>Tu guía dentro de cualquier edificio</p><div class="foot">'+
      (S.recordada?'<p class="who">'+(S.user?'Sesión de '+esc(S.user.n):'Entraste como visitante')+'</p>':'')+
      '<button class="btn btn-or" data-a="start">'+(S.recordada?'Continuar':'Comenzar')+' '+ic('arrow-r')+'</button></div></section>';
  },
  // Entrada (Tabla II, ley de Jakob): como en las apps conocidas, se entra sin cuenta o se inicia sesión; el rol sale de la cuenta.
  entrada:function(){
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1></div><h2 class="ask">¿Cómo quieres entrar?</h2>'+
      '<div class="cards">'+card('visitante','','#64748B','user','Entrar como visitante','Lugares, eventos y seguridad e información, sin cuenta')+
      card('login','','#0F766E','lock','Iniciar sesión','Estudiantes, profesores y personal')+'</div>'+
      (S.user?'<button class="btn btn-soft" data-a="to" data-v="home" style="margin-top:16px">Cancelar</button>':'')+'</div></section>';
  },
  login:function(){
    return '<section class="screen">'+header('Iniciar sesión','entrada')+'<form class="form" data-f="login">'+
      campo('u','Usuario',S.lu,' autocapitalize="none" required')+
      '<label class="fld"><span>Contraseña</span><input name="p" type="password" autocomplete="off" required></label>'+
      (S.err?'<p class="err" role="alert">'+S.err+'</p>':'')+
      '<p class="note" style="margin:0">Tu rol se toma de la cuenta y tu sesión se recuerda en este dispositivo. Cuentas de prueba: <b>estudiante</b> o <b>personal</b>, con la clave <b>1234</b>.</p>'+
      '<div class="foot" style="padding:0;margin-top:auto"><button class="btn btn-or" type="submit">Entrar</button></div></form></section>';
  },
  home:function(){
    var ph=S.user?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    var tarjetas=Object.keys(GRUPOS).filter(function(k){return !GRUPOS[k][5]||S.user}).map(function(k){var g=GRUPOS[k];return card('open',k,g[3],g[2],g[0],g[1])}).join('');
    // Ubicación y Mis eventos son tarjetas del menú, no pestañas: la barra inferior es el único nivel global (Tabla III).
    if(esPersonal())tarjetas+=card('to','ubicacion','#0F766E','pin','Ubicación',locActiva()?'Compartiendo · quedan '+restoTxt():'Pausada · nadie te ve')+
      card('to','miseventos','#64748B','calendar','Mis eventos','Crea, edita y elimina tus eventos');
    var frec=FRECUENTES.filter(function(f){return byId(f[0])}).map(function(f){var q=byId(f[0]);return '<button class="fq" data-a="pick" data-v="'+q.id+'"><span class="th" style="background:'+f[2]+'">'+ic(f[1])+'</span><span class="l">'+esc(q.n)+'</span></button>'}).join('');
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1>'+
      '<button class="ib" data-a="ayuda" aria-label="Ayuda">'+ic('help')+'</button>'+
      '<button class="ib" data-a="to" data-v="perfil" aria-label="Perfil de '+esc(S.user?S.user.n:'visitante')+'">'+ic('user-circle')+(esPersonal()&&locActiva()?'<i class="dot on pdot" role="img" aria-label="ubicación compartida"></i>':'')+'</button></div>'+
      '<h2 class="ask">¿Qué deseas encontrar?</h2>'+
      '<button class="search" data-a="open" data-v="todo" data-focus="1">'+ic('search')+ph+'</button>'+
      (S.offline?'<p class="offbar" role="status">'+ic('wifi-off')+'Sin conexión. La ruta se calculará cuando vuelvas a conectarte.</p>':'')+
      (esPersonal()?estadoUbic():'')+
      '<div class="cards">'+tarjetas+'</div>'+
      '<h3 class="sec">Destinos frecuentes</h3><div class="freq">'+frec+'</div></div>'+tabsBar('home')+'</section>';
  },
  // Perfil (Tabla III: destino que no estaba diseñado): quién eres, la ubicación compartida y las opciones de la cuenta.
  perfil:function(){
    var u=S.user;
    return '<section class="screen">'+header('Perfil','home')+'<div class="body"><div class="avbig"><span>'+ic('user-circle')+'</span><h2>'+esc(u?u.n:'Visitante')+'</h2><p>'+(u?ROLES[u.rol][0]:'Sin iniciar sesión')+'</p></div>'+
      (esPersonal()?estadoUbic():'')+
      '<div class="menu">'+filaMenu('ayuda','','help','Ayuda')+filaMenu('vertut','','camera','Tutorial de la guía AR')+filaMenu('ajustes','perfil','settings','Ajustes y permisos')+
      (u?filaMenu('cambiarrol','','swap','Cambiar de rol')+filaMenu('sesion','','logout','Cerrar sesión'):filaMenu('login','','lock','Iniciar sesión'))+'</div></div>'+tabsBar('home')+'</section>';
  },
  mapa:function(){
    var p=S.pinMapa;
    return '<section class="screen">'+titleHeader('Mapa')+mapBox({piso:S.vista,destino:p})+
      '<p class="note">'+(p?'Destino: <b>'+esc(p.n)+'</b> · '+esc(ubic(p.b,p.f))+'.':'Plano de ejemplo del edificio. Busca un lugar para ver tu ruta sobre el plano.')+'</p>'+
      '<div class="foot"><button class="btn btn-or" data-a="open" data-v="lugares" data-focus="1">Buscar un lugar</button></div>'+tabsBar('mapa')+'</section>';
  },
  recientes:function(){
    var r=S.recents.filter(byId);
    return '<section class="screen">'+titleHeader('Recientes')+'<div class="list">'+(r.length?r.map(function(id){return item(byId(id))}).join(''):
      sinResultados('Aún no has llegado a ningún lugar. Tus destinos recientes aparecerán aquí.',['open','Buscar un lugar','lugares']))+'</div>'+tabsBar('recientes')+'</section>';
  },
  // Lista de un grupo (Lugares, Profesores, Eventos, Seguridad e información) o búsqueda global ('todo').
  lista:function(){
    var G=GRUPOS[S.group], ph=G?G[4]:S.user?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    return '<section class="screen">'+header(G?G[0]:'Buscar','home')+
      (S.group==='eventos'?'':'<label class="search">'+ic('search')+'<input id="q" type="text" autocomplete="off" placeholder="'+ph+'" value="'+esc(S.query)+'" aria-label="'+ph+'"></label>')+
      (S.group==='lugares'?chips('cat',S.cat,CATEGORIAS)+filtrosLugar():'')+
      (S.group==='eventos'?seg('ev',S.ev,[['hoy','Hoy'],['semana','Esta semana']]):'')+
      '<div class="list" id="list">'+results()+'</div>'+
      (S.group==='atencion'?'<p class="vis">'+ic('info')+'Visible para todos</p>':'')+tabsBar('home')+'</section>';
  },
  /*
   * Ficha de un lugar, evento, profesor o punto de atención (RF-24): lo que se sabe de él y el botón "Cómo llegar".
   * Es el paso que faltaba entre elegir algo en una lista y "Punto de partida" (Tabla III, navegación). Un profesor
   * sin ubicación navegable tiene la ficha pero el botón apagado, con la razón escrita.
   */
  ficha:function(){
    var p=S.place, e=p.e, tit, f;
    if(p.g==='eventos'){
      tit='Evento';
      f=fila('Cuándo',cuando(e))+fila('Edificio',p.b)+fila('Piso',piso(p.f))+fila('Lugar',p.lug)+fila('Tipo',nombreDe(TIPOS,e.t))+(e.d?fila('Descripción',e.d):'');
    }else if(p.g==='profesores'){
      tit='Profesor';
      f=fila('Estado',!p.on?'No comparte su ubicación ahora':p.modo==='estado'?'Disponible para consulta':'Ubicación compartida')+
        (p.nav?fila('Edificio',p.b)+fila('Piso',piso(p.f))+(p.modo==='salon'?fila('Cubículo',p.s):''):'');
    }else if(p.g==='atencion'){
      tit='Seguridad e información';
      f=fila('Zona',p.b)+fila('Piso',piso(p.f))+fila('Visible para','Todos');
    }else{
      tit='Lugar';
      f=fila('Edificio',p.b)+fila('Piso',piso(p.f))+fila('Tipo',p.c==='otro'?'Espacio común':nombreDe(CATEGORIAS,p.c))+fila('Desde la entrada','Unos '+p.m+' m');
    }
    var sinRuta=p.g==='profesores'&&!p.nav;
    return '<section class="screen">'+header(tit,S.from)+'<div class="body">'+destCard(p)+'<div class="resumen"><dl>'+f+'</dl></div>'+
      (sinRuta?'<p class="note" style="margin:12px 0 0">'+(p.on?'Solo comparte que está disponible para consulta, así que no se puede trazar una ruta hasta él.':'Este profesor no comparte su ubicación ahora. Inténtalo más tarde.')+'</p>':'')+'</div>'+
      '<div class="foot">'+(sinRuta?'<button class="btn btn-or" disabled>Cómo llegar</button>':btn('or','ir','','Cómo llegar','arrow-r'))+'</div>'+tabsBar(tabDe(S.from))+'</section>';
  },
  // Permiso de ubicación (simulado): se pide ANTES de "Punto de partida" (Tabla III, orden de los pasos).
  permiso:function(){
    return '<section class="screen">'+header('Tu ubicación','ficha')+
      '<div class="perm"><span class="checkc">'+ic('pin')+'</span><h2>Permitir ubicación</h2><p>Pathnode usa tu ubicación para saber desde dónde sales. Es una simulación: no se usa tu ubicación real.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitir">Permitir mientras uso la app</button><button class="btn btn-soft" data-a="rechazar">Ahora no</button></div></section>';
  },
  permisonegado:function(){
    return estadoPantalla('ficha','pin','Ubicación desactivada','Sin tu ubicación no sabemos dónde empezar. Actívala en los ajustes o elige una entrada o un lugar como punto de inicio.',
      btn('or','ajustes','permisonegado','Abrir ajustes')+btn('soft','otroinicio','','Elegir otro punto de inicio'),'warn');
  },
  // Punto de partida: muestra el destino arriba (H7). "Mi ubicación exacta" solo se marca con el permiso dado.
  partida:function(){
    var yo={aqui:[150,90],norte:[40,90],sur:[260,90],lugar:[135,40]}[S.sel];
    return '<section class="screen">'+header('Punto de partida','ficha')+'<p class="eb">Tu destino</p>'+destCard(S.place)+'<div class="body">'+
      '<div class="map mini">'+mapSVG({piso:0,yo:yo})+'</div>'+
      '<h3 class="sec">Selecciona tu punto de inicio</h3><div class="opts" role="radiogroup" aria-label="Punto de inicio">'+
      opcion('sel','aqui',S.sel,'target','Mi ubicación exacta',S.geo==='ok'?'':'Permiso desactivado · toca para ver cómo activarlo')+
      opcion('sel','norte',S.sel,'pin','Entrada norte','')+opcion('sel','sur',S.sel,'pin','Entrada sur','')+
      opcion('sel','lugar',S.sel,'map','Elegir un lugar',S.olugar?esc(lugById(S.olugar).n):'Busca un salón u oficina')+'</div></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="inicio">Confirmar inicio</button></div></section>';
  },
  elegirlugar:function(){
    return '<section class="screen">'+header('Elegir lugar de inicio','partida')+
      '<label class="search">'+ic('search')+'<input id="qp" type="text" autocomplete="off" placeholder="Buscar un lugar" value="'+esc(S.qp)+'" aria-label="Buscar lugar de inicio"></label>'+
      '<div class="list" id="listp">'+listaPartida()+'</div></section>';
  },
  route:function(){
    var ar=modo()==='ar';
    return '<section class="screen rt">'+headerModo('partida','Volver','Ruta a tu destino')+destCard(S.place)+
      '<div class="from"><span>Desde</span><b>'+esc(nombreOrigen())+'</b><button class="link" data-a="to" data-v="partida">Cambiar inicio</button></div>'+
      '<div class="stats"><div style="display:flex;gap:10px;align-items:center">'+ic('clock')+'<div><b>'+Math.max(1,Math.ceil(total()/30))+' min</b><small>Tiempo estimado</small></div></div><div style="display:flex;gap:10px;align-items:center">'+ic('route')+'<div><b>'+total()+' m</b><small>Distancia total</small></div></div></div>'+
      (ar?arBox(S.steps[0]):mapBox({piso:S.vista,ruta:true}))+
      '<div class="foot"><button class="btn btn-or" data-a="go">Iniciar guía '+ic('arrow-r')+'</button></div></section>';
  },
  nav:function(){
    var p=S.place, s=S.steps[S.step], last=S.step===S.steps.length-1, ar=modo()==='ar';
    var cab=headerModo('route','Volver a la ruta','Guía paso a paso',true);
    var banner='<div class="banner"><div class="t"><b>'+esc(p.n)+'</b><span>'+esc(ubic(p.b,p.f))+'</span></div><div class="d"><b>'+remaining()+' m</b><span>restantes</span></div></div>';
    if(S.recalc)return '<section class="screen nav">'+cab+banner+'<div class="big" role="status"><div class="circle">'+ic('route')+'</div><h2>Recalculando ruta…</h2><p>Buscando el mejor camino</p></div></section>';
    return '<section class="screen nav'+(ar?'':' np')+'">'+cab+banner+(ar?arBox(s,true):mapBox({piso:S.vista,ruta:true}))+
      '<div class="inst" role="status" aria-live="polite">'+ic(s.i)+'<div><b>'+s.t+'</b><small>'+(s.d||(s.m?'durante '+s.m+' m':'Ya casi llegas'))+'</small></div></div>'+
      '<div class="dots" aria-hidden="true">'+S.steps.map(function(_,i){return '<i class="'+(i<=S.step?'on':'')+'"></i>'}).join('')+'</div>'+
      '<div class="foot">'+(last?'<button class="btn btn-teal" data-a="arrive">Sí, llegué '+ic('check')+'</button><button class="btn btn-soft" data-a="again">Todavía no</button>'
        :'<button class="btn btn-teal" data-a="next">Siguiente indicación '+ic('arrow-r')+'</button>')+'</div></section>';
  },
  done:function(){
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>¡Llegaste!</h1>'+destCard(S.place)+
      '<div class="foot"><button class="btn btn-teal" data-a="vermapa">Ver en el mapa</button><button class="btn btn-soft" data-a="to" data-v="home">Volver al inicio</button></div></section>';
  },

  /* ----- Guía AR: tutorial y permiso de cámara (RF-26, RF-22) ----- */

  // Tutorial de la primera vez, con "Saltar". El último paso es el aviso de seguridad al caminar.
  tutorial:function(){
    var t=TUTORIAL[S.tut], ult=S.tut===TUTORIAL.length-1;
    return '<section class="screen">'+titleHeader('Guía AR')+'<div class="perm"><span class="checkc'+(ult?' warn':'')+'">'+ic(t[0])+'</span><h2>'+t[1]+'</h2><p>'+t[2]+'</p>'+
      '<div class="dots lt" role="img" aria-label="Paso '+(S.tut+1)+' de '+TUTORIAL.length+'">'+TUTORIAL.map(function(_,i){return '<i class="'+(i<=S.tut?'on':'')+'"></i>'}).join('')+'</div></div>'+
      '<div class="foot">'+(ult?btn('or','tutfin','','Entendido','check'):btn('or','tutsig','','Siguiente','arrow-r')+btn('soft','tutfin','','Saltar tutorial'))+'</div></section>';
  },
  permisocam:function(){
    return '<section class="screen">'+header('Cámara',S.retorno)+
      '<div class="perm"><span class="checkc">'+ic('camera')+'</span><h2>Permitir la cámara</h2><p>La guía AR usa la cámara para dibujar las flechas sobre el pasillo. Es una simulación: no se enciende tu cámara.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitircam">Permitir mientras uso la app</button><button class="btn btn-soft" data-a="rechazarcam">Ahora no</button></div></section>';
  },
  camaranegada:function(){
    return estadoPantalla(S.retorno,'camera','Sin acceso a la cámara','La guía AR necesita la cámara para funcionar. Actívala en los ajustes o sigue con el mapa.',
      btn('or','ajustes','camaranegada','Abrir ajustes')+btn('soft','usarmapa','','Seguir con el mapa'),'warn');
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
      '<div class="cards">'+card('vertut','','#0F766E','camera','Tutorial de la guía AR','Cómo seguir las flechas con seguridad')+
      card('ajustes','ayuda','#64748B','settings','Ajustes y permisos','Ubicación, cámara y conexión')+'</div></div>'+tabsBar('home')+'</section>';
  },
  // Ajustes simulados: reemplazan los del teléfono para poder probar permisos denegados y la falta de conexión.
  ajustes:function(){
    var est=function(v){return v==='ok'?'Permitida':v==='no'?'Denegada':'Aún no se ha pedido'};
    return '<section class="screen">'+header('Ajustes y permisos',S.ajVuelta)+'<div class="body"><p class="note" style="margin:8px 0 12px">Simulación: estos interruptores reemplazan los ajustes de tu teléfono.</p>'+
      '<div class="opts">'+interruptor('aj','geo','pin','Ubicación',est(S.geo),S.geo==='ok')+interruptor('aj','cam','camera','Cámara',est(S.cam),S.cam==='ok')+
      interruptor('aj','red','wifi','Conexión a internet',S.offline?'Sin conexión (simulada)':'Con conexión',!S.offline)+'</div></div>'+
      '<div class="foot">'+btn('or','ajlisto','','Listo')+'</div></section>';
  },

  /* ----- Profesores y personal: ubicación (Compartir y Configuración van en una sola pantalla) ----- */

  ubicacion:function(){
    var on=locActiva();
    return '<section class="screen">'+header('Ubicación','home')+'<div class="body">'+estadoUbic()+'<div class="map share">'+mapSVG({piso:0,yoPin:[150,92]})+'</div>'+
      '<div class="resumen sm"><dl>'+fila('Qué compartes',nombreDe(NIVELES,S.loc.nivel))+fila('Durante',nombreDe(DURACIONES,S.loc.dur))+'</dl><button class="link" data-a="config">Cambiar</button></div>'+
      '<p class="note" style="margin:10px 0 0">Solo la ven las personas con sesión iniciada. Se apaga sola al terminar el tiempo.</p></div>'+
      '<div class="foot">'+(on?btn('soft','apagar','','Detener ubicación'):btn('or','compartir','','Compartir ubicación'))+'</div>'+tabsBar('home')+'</section>';
  },
  config:function(){
    var c=S.cfg;
    return '<section class="screen">'+header('Configuración de ubicación','ubicacion')+'<div class="body">'+
      '<h3 class="sec">Nivel de detalle</h3><div class="opts" role="radiogroup" aria-label="Nivel de detalle">'+NIVELES.map(function(n){return opcion('nivel',n[0],c.nivel,n[3],n[1],esc(n[2]))}).join('')+'</div>'+
      '<h3 class="sec">Duración</h3><label class="dur">'+ic('clock')+'<select data-cfg="dur" aria-label="Duración">'+DURACIONES.map(function(d){return '<option value="'+d[0]+'"'+(c.dur===d[0]?' selected':'')+'>'+d[1]+'</option>'}).join('')+'</select></label>'+
      '<p class="note" style="margin:10px 0 0">Al terminar el tiempo, tu ubicación se apaga sola.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="guardarcfg">Guardar</button></div>'+tabsBar('home')+'</section>';
  },

  /* ----- Profesores y personal: eventos ----- */

  miseventos:function(){
    var l=EVENTOS.filter(function(e){return S.user&&e.by===S.user.u&&enRango(e,S.mtab)}).sort(porFecha);
    return '<section class="screen">'+header('Mis eventos','home')+chips('mtab',S.mtab,[['todos','Todos'],['hoy','Hoy'],['semana','Esta semana']])+
      '<div class="list fabpad">'+(l.length?l.map(filaEvento).join(''):sinResultados('No hay eventos aquí. Crea el primero.',['nuevo','Crear evento']))+'</div>'+
      '<button class="fab" data-a="nuevo">'+ic('plus')+'Crear evento</button>'+tabsBar('home')+'</section>';
  },
  crear:function(){
    var e=S.ed;
    return '<section class="screen">'+header(e.id?'Editar evento':'Crear evento','miseventos')+'<form class="form" data-f="evento">'+
      seg('tipo',e.t,TIPOS)+
      campo('n','Nombre del evento',e.n,'data-ed="n" required placeholder="Escribe el nombre…"')+
      '<label class="fld"><span>Lugar</span><select name="l" data-ed="l" required><option value="">Selecciona un lugar…</option>'+D.LUGARES.map(function(p){return '<option value="'+p.id+'"'+(+e.l===p.id?' selected':'')+'>'+esc(p.n+' · '+piso(p.f))+'</option>'}).join('')+'</select></label>'+
      campo('fecha','Fecha',e.fecha,'data-ed="fecha" type="date" min="'+hoy()+'" required')+
      campo('h','Hora',e.h,'data-ed="h" type="time" required')+
      '<label class="fld"><span>Descripción (opcional)</span><textarea name="d" data-ed="d" rows="2" placeholder="Añade una descripción…">'+esc(e.d)+'</textarea></label>'+
      (e.err?'<p class="err" role="alert">'+e.err+'</p>':'')+
      '<div class="foot" style="padding:0;margin-top:auto"><button class="btn btn-or" type="submit">Revisar evento</button></div></form>'+tabsBar('home')+'</section>';
  },
  // Resumen del evento. Antes de publicar (ver=false): Publicar / Editar. Un evento ya guardado que se abre desde
  // la lista (ver=true): Editar / Eliminar.
  confirmar:function(){
    var e=S.ed, l=lugById(e.l);
    return '<section class="screen">'+header(e.ver?'Evento':'Confirmar evento',e.ver?'miseventos':'crear')+
      '<div class="body"><div class="resumen"><div class="rh"><span class="tl">'+ic('calendar')+'</span><b>'+esc(e.n)+'</b></div><dl>'+
      fila('Edificio',l.b)+fila('Piso',piso(l.f))+fila('Lugar',l.n)+fila('Fecha',fechaLarga(e.fecha))+fila('Hora',horaTxt(e.h))+fila('Tipo',nombreDe(TIPOS,e.t))+(e.d?fila('Descripción',e.d):'')+'</dl></div></div>'+
      '<div class="foot">'+(e.ver?'<button class="btn btn-or" data-a="editar">Editar</button><button class="btn btn-soft danger" data-a="pedirborrar" data-v="'+e.id+'">Eliminar evento</button>'
        :'<button class="btn btn-or" data-a="publicar">'+(e.id?'Guardar cambios':'Publicar evento')+'</button><button class="btn btn-soft" data-a="editar">Editar</button>')+'</div>'+tabsBar('home')+'</section>';
  },
  publicado:function(){
    var nuevo=S.pub.nuevo;
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>'+(nuevo?'¡Evento publicado!':'¡Evento actualizado!')+'</h1>'+
      '<p class="lead">El evento ya está en la agenda y todos pueden verlo.</p>'+destCard(destinoEvento(S.pub.ev))+
      '<div class="foot"><button class="btn btn-teal" data-a="to" data-v="miseventos">Ver mis eventos</button><button class="btn btn-soft" data-a="to" data-v="home">Volver al inicio</button></div>'+tabsBar('home')+'</section>';
  }
};

/*
 * Hoja de confirmación (reemplaza a confirm(), que bloquea la página y no se puede probar ni estilizar). Cubre las dos
 * confirmaciones que hay: terminar la guía (con la opción de cambiar de destino, RF-20) y eliminar un evento (H6).
 * Se dibuja encima de la pantalla; el fondo oscuro la cierra y Escape también.
 */
function modalHTML(){
  var m=S.modal, c;
  if(!m)return '';
  if(m.t==='terminar')
    c='<h2 id="mt">¿Terminar la guía?</h2><p>Vas hacia <b>'+esc(S.place.n)+'</b>. Puedes seguir, elegir otro destino o terminar.</p>'+
      btn('teal','cerrarmodal','','Seguir con la guía')+btn('soft','cambiardestino','','Cambiar de destino')+btn('soft danger','terminarok','','Terminar guía');
  else{
    var e=EVENTOS.filter(function(x){return x.id===m.id})[0];
    if(!e)return '';
    c='<h2 id="mt">¿Eliminar este evento?</h2><p><b>'+esc(e.n)+'</b> dejará de verse en la agenda. No se puede deshacer.</p>'+
      btn('soft danger','borrarok','','Eliminar evento')+btn('soft','cerrarmodal','','Cancelar');
  }
  return '<div class="scrim" data-a="cerrarmodal"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt">'+c+'</div>';
}

// Profundidad en el flujo: más profunda entra por la derecha (.fwd), menos profunda por la izquierda (.rev).
var PROFUNDIDAD={splash:0,entrada:1,login:2,home:3,mapa:3,recientes:3,perfil:4,lista:4,ubicacion:4,miseventos:4,ayuda:5,ajustes:6,
  ficha:5,sinpermiso:5,config:5,crear:5,permiso:6,permisonegado:6,confirmar:6,partida:7,publicado:7,elegirlugar:8,route:9,nav:10,done:11,
  tutorial:11,permisocam:11,camaranegada:11,offline:11};

var ultima='';
function render(){
  var vista=PANTALLAS[S.screen];
  $('#app').innerHTML=(vista?vista():'')+modalHTML();
  // Volver a pintar la misma pantalla (cambiar de piso, de filtro…) no repite la animación de entrada.
  var el=$('#app .screen');
  if(el&&ultima===S.screen)el.classList.add('same');
  ultima=S.screen;
  if(S.screen==='lista'&&S._focus){var q=$('#q');if(q)q.focus();S._focus=false}
  if(S.modal){var b=$('.sheet button');if(b)b.focus()}
}
function to(scr){
  // Rol insuficiente (H6): las pantallas del personal no se abren para nadie más, aunque se llegue por otro camino.
  if(SOLO_PERSONAL.indexOf(scr)>-1&&!esPersonal())scr='sinpermiso';
  var d=PROFUNDIDAD[scr]-PROFUNDIDAD[S.screen];
  S.modal=null;S.screen=scr;render();
  var el=$('#app .screen');
  if(el&&d)el.classList.add(d>0?'fwd':'rev');
}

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
function ruta(){conRed(function(){buildSteps();S.vista=S.place.f;to('route')})}
/*
 * Entrar a "Punto de partida". El permiso de ubicación se pide ANTES de esta pantalla (Tabla III, prioridad alta):
 * sin preguntar → pantalla de permiso; ya dado → parte marcada "Mi ubicación exacta"; ya rechazado → parte una entrada
 * (no se insiste) y la opción explica cómo activarlo.
 */
function abrirPartida(){
  S.olugar=0;S.qp='';
  if(S.geo===null){to('permiso');return}
  S.sel=S.geo==='ok'?'aqui':'norte';
  to('partida');
}

/* ---------- Guía AR: tutorial → cámara → seguimiento ---------- */

/*
 * Pasa a la guía AR desde Ruta o Navegación (S.retorno). Orden: tutorial la primera vez (se recuerda en TUTO) → permiso de
 * cámara (S.cam) → vista AR. Cada paso llama de nuevo a continuarAR() al terminar. Rechazar la cámara no bloquea la app:
 * siempre queda el mapa.
 */
function continuarAR(){
  if(S.cam!=='ok'){to(S.cam==='no'?'camaranegada':'permisocam');return}
  S.modo='ar';
  if(S.retorno==='nav')seguimiento();
  to(S.retorno);
}
// El seguimiento simulado tarda 1,6 s en "ubicarte"; después queda activo hasta que se pierde (Simular pérdida).
var tTrack=0;
function seguimiento(){
  S.track='ubicando';clearTimeout(tTrack);
  tTrack=setTimeout(function(){if(S.track==='ubicando'){S.track='activo';if(S.screen==='nav')render()}},1600);
}

/* ---------- Eventos: un solo listener, una acción por data-a ---------- */

// t = el botón pulsado (t.dataset.v es su valor, t.dataset.focus pide enfocar el buscador).
var ACCIONES={
  start:function(){to(S.recordada?'home':'entrada')},
  to:function(t){to(t.dataset.v)},
  tab:function(t){S.pinMapa=null;to(t.dataset.v)},

  // Sesión: el rol sale de la cuenta (ver FORMULARIOS.login). Se recuerda hasta cerrar sesión (H8).
  visitante:function(){S.user=null;S.recordada=true;escribir(SESION,{visitante:true});to('home')},
  login:function(){S.err='';S.lu='';to('login')},
  cambiarrol:function(){to('entrada')},
  sesion:function(){S.user=null;S.recordada=false;escribir(SESION,null);to('entrada')},

  ayuda:function(){S.ayVuelta=S.screen;to('ayuda')},
  ajustes:function(t){S.ajVuelta=t.dataset.v||S.screen;to('ajustes')},
  // Interruptores de Ajustes (simulados): ubicación y cámara alternan permitida/denegada; conexión, con/sin.
  aj:function(t){
    var v=t.dataset.v;
    if(v==='red')S.offline=!S.offline;
    else S[v]=S[v]==='ok'?'no':'ok';
    render();
  },
  // "Listo" en Ajustes: si se llegó desde un error y ya se arregló, sigue con lo que se estaba haciendo.
  ajlisto:function(){
    var v=S.ajVuelta;
    if(v==='permisonegado'&&S.geo==='ok'){S.sel='aqui';to('partida')}
    else if(v==='camaranegada'&&S.cam==='ok')continuarAR();
    else if(v==='offline'&&!S.offline)reintentar();
    else to(v);
  },
  reintentar:function(){reintentar()},

  open:function(t){S.group=t.dataset.v;S.query='';S.cat='todos';S.edif='todos';S.pis='todos';S.ev='hoy';S._focus=t.dataset.focus==='1';to('lista')},
  cat:function(t){S.cat=t.dataset.v;render()},
  ev:function(t){S.ev=t.dataset.v;render()},
  // "Quitar filtros" / "Borrar búsqueda" del estado sin resultados.
  limpiar:function(){S.query='';S.cat='todos';S.edif='todos';S.pis='todos';render()},
  limpiarqp:function(){S.qp='';render()},
  pick:function(t){
    var p=byId(t.dataset.v); if(!p) return;
    S.from=S.screen;S.place=p;S.origin=null;to('ficha');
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
  permitir:function(){S.geo='ok';S.sel='aqui';S.olugar=0;S.qp='';to('partida')},
  rechazar:function(){S.geo='no';to('permisonegado')},
  otroinicio:function(){S.sel='norte';S.olugar=0;S.qp='';to('partida')},

  // Cambiar a la guía AR pasa por el tutorial y el permiso de cámara (ver continuarAR); volver al mapa es directo.
  modo:function(t){
    if(t.dataset.v==='ar'){
      S.retorno=S.screen;
      if(!leer(TUTO)){S.tut=0;S.tutVuelta=null;to('tutorial')}else continuarAR();
    }else{S.modo=t.dataset.v;render()}
  },
  tutsig:function(){if(S.tut<TUTORIAL.length-1)S.tut++;render()},
  tutfin:function(){
    escribir(TUTO,1);
    var v=S.tutVuelta;S.tutVuelta=null;
    if(v)to(v);else continuarAR();
  },
  vertut:function(){S.tutVuelta=S.screen;S.tut=0;to('tutorial')},
  permitircam:function(){S.cam='ok';continuarAR()},
  rechazarcam:function(){S.cam='no';to('camaranegada')},
  usarmapa:function(){S.modo='plano';to(S.retorno)},
  // Seguimiento AR (RF-19): "Simular pérdida" solo existe para poder probar el estado; Reintentar vuelve a ubicar.
  perder:function(){S.track='perdida';render()},
  reubicar:function(){seguimiento();render()},

  piso:function(t){S.vista=+t.dataset.v;render()},
  go:function(){S.step=0;S.recalc=false;S.vista=pisoPaso();if(modo()==='ar')seguimiento();to('nav')},
  next:function(){S.step++;S.vista=pisoPaso();render()},
  // "Todavía no": recalcula desde la ubicación actual (simulada) y retoma la navegación.
  again:function(){
    S.origin={t:'aqui'};buildSteps();S.step=0;S.vista=pisoPaso();S.recalc=true;render();
    setTimeout(function(){
      if(S.recalc){S.recalc=false;if(modo()==='ar')seguimiento();if(S.screen==='nav')render()}
    },1200);
  },
  // Terminar la guía (H3 / RF-20): la hoja ofrece seguir, cambiar de destino o terminar.
  terminar:function(){S.modal={t:'terminar'};render()},
  terminarok:function(){clearTimeout(tTrack);S.recalc=false;to('home')},
  cambiardestino:function(){clearTimeout(tTrack);S.recalc=false;ACCIONES.open({dataset:{v:'todo',focus:'1'}})},
  cerrarmodal:function(){S.modal=null;render()},
  // Al llegar, el destino pasa al inicio de "Recientes" sin duplicarse.
  arrive:function(){S.recents=[S.place.id].concat(S.recents.filter(function(x){return x!==S.place.id})).slice(0,6);to('done')},
  vermapa:function(){S.pinMapa=S.place;S.vista=S.place.f;to('mapa')},

  // Ubicación del personal (cada acción revisa el rol además de que la pantalla ya esté bloqueada)
  config:function(){if(!permitido())return;S.cfg={nivel:S.loc.nivel,dur:S.loc.dur};to('config')},
  nivel:function(t){S.cfg.nivel=t.dataset.v;render()},
  guardarcfg:function(){
    if(!permitido())return;
    S.loc.nivel=S.cfg.nivel;S.loc.dur=S.cfg.dur;
    if(locActiva()){S.loc.hasta=Date.now()+S.loc.dur*60000;programar()}
    to('ubicacion');
  },
  compartir:function(){if(!permitido())return;S.loc.on=true;S.loc.hasta=Date.now()+S.loc.dur*60000;programar();to('ubicacion')},
  apagar:function(){if(!permitido())return;S.loc.on=false;clearTimeout(tLoc);clearInterval(iLoc);render()},

  // Eventos del personal
  mtab:function(t){S.mtab=t.dataset.v;render()},
  nuevo:function(){S.ed={id:0,n:'',t:'evento',l:'',fecha:'',h:'',d:'',err:'',ver:false};to('crear')},
  verev:function(t){S.ed=JSON.parse(JSON.stringify(EVENTOS.filter(function(e){return e.id===+t.dataset.v})[0]));S.ed.err='';S.ed.ver=true;to('confirmar')},
  editarev:function(t){
    if(!permitido())return;
    S.ed=JSON.parse(JSON.stringify(EVENTOS.filter(function(e){return e.id===+t.dataset.v})[0]));S.ed.err='';S.ed.ver=false;to('crear');
  },
  tipo:function(t){S.ed.t=t.dataset.v;render()},
  editar:function(){S.ed.err='';to('crear')},
  publicar:function(){
    if(!permitido())return;
    conRed(function(){
      var e=S.ed, r={id:e.id,n:e.n,t:e.t,l:+e.l,fecha:e.fecha,h:e.h,d:e.d,by:e.by||S.user.u};
      // Al editar uno de ejemplo no se copia `dia`: desde ahora manda la fecha elegida.
      if(e.id)EVENTOS=EVENTOS.map(function(x){return x.id===e.id?r:x});
      else{r.id=EVENTOS.reduce(function(a,x){return Math.max(a,x.id)},100)+1;EVENTOS.push(r)}
      guardar();S.pub={nuevo:!e.id,ev:r};S.ed=null;to('publicado');
    });
  },
  pedirborrar:function(t){if(!permitido())return;S.modal={t:'borrar',id:+t.dataset.v};render()},
  borrarok:function(){
    if(!permitido())return;
    var id=S.modal.id;
    EVENTOS=EVENTOS.filter(function(x){return x.id!==id});
    S.recents=S.recents.filter(function(x){return x!==id});
    guardar();S.ed=null;to('miseventos');
  }
};
var FORMULARIOS={
  // Inicio de sesión simulado: busca la cuenta en USUARIOS (datos.js); su rol es el que vale (H6, RF-23).
  login:function(f){
    var u=f.u.value.trim().toLowerCase(), p=f.p.value;
    var cuenta=USUARIOS.filter(function(x){return x.u===u&&x.p===p})[0];
    if(!cuenta){S.lu=f.u.value;S.err='Usuario o contraseña incorrectos. Revísalos e inténtalo de nuevo.';render();return}
    S.user={n:cuenta.n,rol:cuenta.rol,u:cuenta.u};S.recordada=true;escribir(SESION,S.user);S.err='';S.lu='';to('home');
  },
  // Crear o editar un evento: valida y pasa al resumen (todavía no se guarda).
  evento:function(f){
    var e=S.ed;
    e.n=f.n.value.trim();e.l=f.l.value;e.fecha=f.fecha.value;e.h=f.h.value;e.d=f.d.value.trim();
    if(!e.n||!e.l||!e.fecha||!e.h){e.err='Completa el nombre, el lugar, la fecha y la hora.';render();return}
    if(e.fecha<hoy()){e.err='La fecha no puede ser anterior a hoy.';render();return}
    e.err='';e.ver=false;to('confirmar');
  }
};

$('#app').addEventListener('click',function(e){
  var t=e.target.closest('[data-a]'); if(!t) return;
  var f=ACCIONES[t.dataset.a]; if(f) f(t);
});
$('#app').addEventListener('submit',function(e){
  e.preventDefault();
  var f=FORMULARIOS[e.target.dataset.f]; if(f) f(e.target);
});
// Escribir filtra la lista sin repintar la pantalla (no se pierde el foco); los campos con data-ed / data-cfg
// copian su valor al borrador (S.ed / S.cfg) para que cambiar de pestaña dentro del formulario no los borre; los
// selectores con data-flt (edificio, piso) cambian el filtro y repintan solo la lista.
function copiar(e){
  var t=e.target;
  if(t.dataset.ed&&S.ed)S.ed[t.dataset.ed]=t.value;
  if(t.dataset.cfg&&S.cfg)S.cfg[t.dataset.cfg]=+t.value;
  if(t.dataset.flt){S[t.dataset.flt]=t.value;$('#list').innerHTML=results()}
}
$('#app').addEventListener('input',function(e){
  if(e.target.id==='q'){S.query=e.target.value;$('#list').innerHTML=results()}
  if(e.target.id==='qp'){S.qp=e.target.value;$('#listp').innerHTML=listaPartida()}
  copiar(e);
});
$('#app').addEventListener('change',copiar);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&S.modal){S.modal=null;render()}});
// Conexión real del navegador: se suma a la simulada en Ajustes. Solo repinta donde se ve el estado.
function cambioRed(){S.offline=navigator.onLine===false;if(['home','offline','ajustes'].indexOf(S.screen)>-1)render()}
window.addEventListener('online',cambioRed);
window.addEventListener('offline',cambioRed);
// Si el dispositivo cambia de táctil a ratón (o al revés), repinta para mostrar u ocultar la guía AR.
if(ESCRITORIO.addEventListener)ESCRITORIO.addEventListener('change',render);
render();
})();
