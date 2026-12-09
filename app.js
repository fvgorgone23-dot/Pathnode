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
 * perfil del servidor, no se elige. La sesión real la administra Supabase; el modo visitante se recuerda localmente.
 *
 * Historial y recarga: to() empuja una entrada en el historial y el botón Atrás la deshace (popstate); el estado de la
 * navegación se guarda en sessionStorage y se repone al recargar (ver mostrar/guardarEstado/restaurar).
 *
 * Formato de ubicación único (Tabla III): "Zona › Piso › Lugar", siempre en ese orden (ver ubic()). La zona es el edificio
 * de OpenStreetMap donde cae el lugar (GEO.zona).
 *
 * Los permisos de ubicación (S.geo) y de cámara (S.cam) se piden ANTES de la pantalla que los usa: la ubicación antes
 * de "Punto de partida", la cámara al abrir la guía AR. Desde el MVP del 2026-12-02 son REALES: GPS (ver GPS), cámara
 * trasera (ver CAM) y brújula (ver BRUJ). Las flechas de la guía AR siguen la ruta y, con brújula, apuntan hacia donde sigue;
 * no están ancladas al espacio (eso es WebXR, plan-ar.md). Siguen simulados: la conexión de Ajustes y la ubicación
 * compartida del personal (local). La web usa Supabase para lugares, caminos, eventos y acceso con Google.
 *
 * Mapa y rutas reales (RF-07): mapa.js (Leaflet + OpenStreetMap/satélite), geo.js (rutas por los caminos de campus.js) y los
 * lugares de lugares.js más los que el personal carga en "Lugares del campus" (ver recargarLugares).
 *
 * La guía (pantalla nav) avanza sola en sus dos vistas (Guía AR, la principal, y Mapa; se cambia entre ellas con el selector
 * de arriba): con "Tu ubicación" la mueve el GPS; con otra partida es una simulación del recorrido. Las indicaciones cambian
 * al llegar a cada tramo y la persona confirma la llegada al final. En la vista AR simulada espera a que el seguimiento
 * esté activo (S.track) antes de caminar.
 *
 * Cómo funciona: una sola función render() vuelve a pintar #app con el HTML de la pantalla
 * actual (PANTALLAS[S.screen]). Los botones llevan data-a (acción) y data-v (valor) y un único
 * listener de clic en #app los despacha (ACCIONES); los formularios se despachan por submit.
 * Los textos que vienen de datos editables pasan por esc(). No hay framework ni dependencias.
 */
(function(){
'use strict';
var D=window.PN_DATOS, ICONOS=D.ICONOS, PIN=D.PIN, GRUPOS=D.GRUPOS, FRECUENTES=D.FRECUENTES, GEO=window.PN_GEO, MAPA=window.PN_MAPA, SERVICIO=window.PN_SERVICIO,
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
 * Eventos: se consultan en Supabase y se conserva una copia de lectura en pn_publicos_cache. CLAVE mantiene los eventos
 * antiguos de este dispositivo para no perderlos durante la migración; no se publican automáticamente.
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
// Como escribir(), pero dice si se pudo: guardar un lugar con foto puede llenar el localStorage (unos 5 MB).
function escribirOk(c,v){try{localStorage.setItem(c,JSON.stringify(v));return true}catch(e){return false}}

/*
 * Lugares: los destinos (MVP 2026-12-02: ya no hay lugares de ejemplo). Vienen de dos fuentes:
 *   - publicados: Supabase, con lugares.js como respaldo inicial mientras se cargan los datos compartidos;
 *   - cambios de ESTE dispositivo: el personal crea, edita o borra en "Lugares del campus" y se guardan en localStorage
 *     (CLAVE_LUG = {id: lugar | null}; null = borrado). Al publicar se sincronizan con Supabase; los cambios antiguos
 *     se conservan para revisarlos y pueden exportarse sin reemplazar los datos de otros dispositivos.
 * normLugar() les añade lo que el resto de la app espera de un destino: g (grupo), k (icono), b (zona: el edificio de
 * OSM donde cae el punto, ver GEO.zona) y f (piso).
 */
var CLAVE_LUG='pn_lugares_cambios';
// Categoría → [nombre en el formulario, icono]. 'seguridad' e 'info' forman el grupo "Seguridad e información";
// 'entrada' se ofrece además como punto de partida.
var CAT={salon:['Salón o aula','users'],oficina:['Oficina','briefcase'],lab:['Laboratorio','flask'],servicio:['Servicio (biblioteca, cafetín…)','building'],
  entrada:['Entrada o punto de encuentro','door'],seguridad:['Seguridad','shield'],info:['Información','info'],otro:['Otro','pin']};
var LUGARES=[], ATENCION=[], ENTRADAS=[];
function cambiosLug(){var c=leer(CLAVE_LUG);return c&&typeof c==='object'&&!Array.isArray(c)?c:{}}
function lugValido(x){return x&&x.id&&x.n&&isFinite(+x.lat)&&isFinite(+x.lng)}
// Lista combinada (publicados con los cambios de este dispositivo aplicados), en el formato de lugares.js. `local`
// marca lo que todavía no está publicado.
function lugaresCrudos(){
  var c=cambiosLug(), vistos={}, out=[];
  (window.PN_LUGARES||[]).forEach(function(x){
    vistos[x.id]=1;
    if(c[x.id]===null)return;
    out.push(c[x.id]?Object.assign({},c[x.id],{local:true}):x);
  });
  Object.keys(c).forEach(function(id){if(!vistos[id]&&c[id])out.push(Object.assign({},c[id],{local:true}))});
  return out.filter(lugValido);
}
function normLugar(x){
  var c=CAT[x.c]?x.c:'otro';
  return {id:+x.id,g:c==='seguridad'||c==='info'?'atencion':'lugares',n:x.n,c:c,k:CAT[c][1],lat:+x.lat,lng:+x.lng,f:+x.f||0,
    d:x.d||'',foto:x.foto||'',b:GEO.zona([+x.lat,+x.lng]),local:!!x.local};
}
/*
 * Limpia los cambios locales que ya están publicados (el mismo lugar llegó en lugares.js): si no, quien los creó los vería
 * marcados "Sin publicar" para siempre. La foto debe coincidir exactamente: una foto local distinta puede ser un cambio
 * pendiente y no debe desaparecer al descargar una versión antigua del lugar.
 */
function limpiarPublicados(){
  var c=cambiosLug(), pub={}, cambio=false;
  (window.PN_LUGARES||[]).forEach(function(x){pub[x.id]=x});
  Object.keys(c).forEach(function(id){
    var l=c[id], p=pub[id];
    if(l===null){if(!p){delete c[id];cambio=true}return}
    if(!p)return;
    var igual=['n','c','lat','lng','d'].every(function(k){return String(l[k]||'')===String(p[k]||'')})&&(+l.f||0)===(+p.f||0)&&
      (l.foto||'')===(p.foto||'');
    if(igual){delete c[id];cambio=true}
  });
  if(cambio)escribir(CLAVE_LUG,c);
}
function recargarLugares(){
  var t=lugaresCrudos().map(normLugar);
  LUGARES=t.filter(function(p){return p.g==='lugares'});
  ATENCION=t.filter(function(p){return p.g==='atencion'});
  ENTRADAS=t.filter(function(p){return p.c==='entrada'}).sort(function(a,b){return a.n.localeCompare(b.n,'es')});
}
/*
 * Caminos interiores (puntos intermedios, 2026-12-03): pasillos, puertas y escaleras que OSM no tiene. Mismo esquema que
 * los lugares: publicados en Supabase (caminos.js es el respaldo inicial) + cambios de este dispositivo en localStorage
 * (CLAVE_CAM = {id: camino | null}; null = borrado). Al guardar se publican con servicio.js.
 * Se conservan para recuperar y convertir datos anteriores; la navegación actual usa únicamente la red de red.js.
 */
var CLAVE_CAM='pn_caminos_cambios';
function cambiosCam(){var c=leer(CLAVE_CAM);return c&&typeof c==='object'&&!Array.isArray(c)?c:{}}
function camValido(x){return x&&Number.isSafeInteger(+x.id)&&+x.id>0&&typeof x.n==='string'&&x.n.trim()&&Array.isArray(x.pts)&&x.pts.length>1&&x.pts.every(function(q){return q&&Number.isFinite(q.lat)&&Number.isFinite(q.lng)&&Number.isInteger(q.f)&&q.f>=0&&q.f<=5&&GEO.enCampus([q.lat,q.lng])&&(!q.t||q.t==='puerta')})}
function caminosCrudos(){
  var c=cambiosCam(), vistos={}, out=[];
  (window.PN_CAMINOS||[]).forEach(function(x){
    vistos[x.id]=1;
    if(c[x.id]===null)return;
    out.push(c[x.id]?Object.assign({},c[x.id],{local:true}):x);
  });
  Object.keys(c).forEach(function(id){if(!vistos[id]&&c[id])out.push(Object.assign({},c[id],{local:true}))});
  return out.filter(camValido);
}
// Como limpiarPublicados() con los lugares: lo que ya llegó igual en caminos.js deja de contar como "Sin publicar".
function limpiarCaminosPublicados(){
  var c=cambiosCam(), pub={}, cambio=false;
  (window.PN_CAMINOS||[]).forEach(function(x){pub[x.id]=x});
  Object.keys(c).forEach(function(id){
    var l=c[id], p=pub[id];
    if(l===null){if(!p){delete c[id];cambio=true}return}
    if(p&&l.n===p.n&&JSON.stringify(l.pts)===JSON.stringify(p.pts)){delete c[id];cambio=true}
  });
  if(cambio)escribir(CLAVE_CAM,c);
}
function recargarCaminos(){GEO.ponerCaminos(caminosCrudos())}

limpiarPublicados();
limpiarCaminosPublicados();
iniciarPiso();   // solo hace algo dentro de la app Android
recargarLugares();
recargarCaminos();

/*
 * Sesión recordada (Tabla I, H8 / RF-25). SESION solo recuerda al visitante; Supabase recupera las cuentas reales y
 * el rol se consulta al servidor. Se descartan los datos de las antiguas cuentas de demostración.
 */
function sesionGuardada(){
  var g=leer(SESION);
  if(!g)return {user:null,recordada:false};
  if(g.visitante)return {user:null,recordada:true};
  return {user:null,recordada:false}; // La identidad se recupera de Supabase, nunca del rol guardado en el teléfono.
}
var SES=sesionGuardada();

/*
 * Estado único de la app.
 *   screen   pantalla visible          group    grupo de la lista actual ('todo' = búsqueda global)
 *   user     {n,rol,u} con sesión, o null (visitante)   recordada  true si había una sesión (o visita) guardada
 *   from     pantalla desde la que se eligió el destino (a ella vuelve "Volver")
 *   query    texto del buscador        cat  categoría de Lugares ('todos' = sin filtro; zona y piso se buscan escribiéndolos)
 *   ev       pestaña de Eventos ('hoy' | 'semana')
 *   place    destino elegido (ver byId)   geo, cam  permisos (reales): null (sin preguntar) | 'ok' | 'no'
 *   sel      opción marcada en "Punto de partida": 'aqui' | 'e<id>' (una entrada) | 'mapa' (omapa) | 'lugar' (olugar = id)
 *   origin   partida confirmada: {t:'aqui'} (GPS) | {t:'lugar',id} | {t:'mapa',ll}      qp  buscador del selector de lugar
 *   modo     'ar' (guía AR simulada, la vista principal y la de arranque) | 'plano' (mapa 2D, la alternativa; ver modo())
 *   vista    (sin uso desde el mapa real; se conserva en el estado guardado)
 *   track    estado del seguimiento AR: 'ubicando' | 'activo' | 'perdida'      retorno  pantalla a la que vuelve la guía AR
 *   tutVuelta  pantalla a la que vuelve el tutorial si se abrió desde Ayuda (o null)
 *   steps    pasos de la ruta (buildSteps)   step  índice del paso actual (sale de pos)
 *   pos      metros ya recorridos (GPS proyectado sobre la ruta, o simulados)   hold  ticks de espera antes de empezar a caminar   esperaLleg  ticks desde que llegó
 *   viaPartida  true si en este viaje se pasó por "Punto de partida"
 *   offline  true si no hay conexión (real o simulada en Ajustes)   pend  acción que "Reintentar" repite   modal  hoja abierta
 *   ayVuelta, offVuelta, ajVuelta  pantallas de las que se llegó a Ayuda, a "Sin conexión" y a Ajustes   offNota  "sigue sin conexión"
 *   lu       usuario escrito en el último intento de inicio de sesión fallido (para no obligar a escribirlo de nuevo)
 *   recents  ids de destinos alcanzados, el último primero (máx. 6)
 *   loc      ubicación compartida del personal: {on, nivel, dur (min), hasta (ms)}
 *   mtab     filtro de Mis eventos   ed  borrador del evento que se crea/edita (o null)
 *   _focus   pide enfocar el buscador en el próximo render (se apaga solo)
 *   omapa    [lat,lng] del punto de partida marcado en el mapa (sel 'mapa')     llego  la guía con GPS ya llegó (espera para "¡Llegaste!")
 *   lf, lf0  borrador del lugar que se crea/edita y su clave para "salir sin guardar"   lfBusca  {acc} mientras el formulario busca el GPS
 */
var S={screen:SES.recordada?'home':'entrada',group:'lugares',user:SES.user,recordada:SES.recordada,err:'',from:'home',query:'',cat:'todos',
  ev:'hoy',place:null,geo:null,cam:null,sel:'aqui',olugar:0,origin:null,qp:'',modo:'ar',vista:0,f0:0,step:0,steps:[],pos:0,hold:0,esperaLleg:0,
  track:'ubicando',retorno:'nav',tutVuelta:null,viaPartida:false,offline:navigator.onLine===false,pend:null,modal:null,ayVuelta:'perfil',
  offVuelta:'home',offNota:false,ajVuelta:'perfil',pfVuelta:'home',lu:'',recents:[],
  loc:{on:false,nivel:'edificio',dur:60,hasta:0,l:0},mtab:'todos',ed:null,ed0:null,edClave:null,edAutor:null,toast:null,undo:null,
  omapa:null,lf:null,lf0:null,lfBusca:null,llego:false,
  cm:null,cmBusca:null,usuarios:null};   // cm: camino que se está marcando {pts:[{lat,lng,f,t?}], f: piso del próximo punto, puerta, n, err}

function esPersonal(){return !!S.user&&(S.user.rol==='personal'||S.user.rol==='administrador')}
ROLES.administrador=['Administrador','Con sesión','briefcase','#14B8A6'];
ROLES.pendiente=['Cuenta sin verificar','Permisos pendientes','user','#64748B'];
function rolVerificado(){return !!S.user&&S.user.rol!=='pendiente'}
// Los permisos son una ayuda visual; la base vuelve a comprobarlos en cada operación.
function puede(capacidad){return !!S.user&&(S.user.rol==='administrador'||(capacidad==='eventos'&&S.user.rol==='personal')||!!S.user[capacidad])}
function errorServicio(e){return navigator.onLine===false?'Sin conexión. Conservamos el borrador para que lo intentes de nuevo.':(e&&e.message||'No se pudo guardar. Inténtalo de nuevo.')}
var CLAVE_PUBLICOS='pn_publicos_cache';
// La red nueva se consulta por separado mientras coexiste con los caminos anteriores.
var RED_DATOS={puntos:[],conexiones:[],enlaces:[]}, RED_ESTADO='sin consultar', RED_FORM=null, RED_CONSULTA=0, RED_VINCULAR=null, RED_PISO='todos', RED_GRAFO=null;
var RED_CONECTAR=false, RED_SELECCION=[], RED_SEGMENTO=null, RED_ACCESO={lugar:'',punto:''};
async function actualizarRed(){
  var consulta=++RED_CONSULTA;
  try{
    var red=await SERVICIO.leerRed();
    if(consulta!==RED_CONSULTA)return;
    var cambio=JSON.stringify([RED_DATOS.puntos,RED_DATOS.conexiones,RED_DATOS.enlaces,RED_DATOS.accesos])!==JSON.stringify([red.puntos,red.conexiones,red.enlaces,red.accesos]);
    RED_DATOS=red;RED_ESTADO='disponible';red.descargado=Date.now();escribir('pn_red_cache',red);
    if(cambio){RED_GRAFO=null;ultReintentoInterior=null;if(S.screen==='nav'&&!ESCALERA_ESPERA){buildSteps();S.pos=0;S.step=0;S.llego=false;render()}}
    var activo=document.activeElement;
    if(S.screen==='gestred'&&!S.modal&&!(activo&&activo.matches('input,textarea,select')))render();
  }catch(e){if(consulta===RED_CONSULTA)RED_ESTADO='no disponible';throw e}
}
function seleccionarPuntoConexion(id){
  if(!RED_CONECTAR||!RED_DATOS.puntos.some(function(p){return p.id===id}))return;
  if(RED_SELECCION.length===2)RED_SELECCION=[];
  if(RED_SELECCION[0]===id){RED_SELECCION=[];render();return}
  RED_SELECCION.push(id);render();
}
async function guardarConexionSeleccionada(){
  if(!permitido()||!puede('caminos')||RED_SELECCION.length!==2)return;
  var a=RED_DATOS.puntos.find(function(p){return p.id===RED_SELECCION[0]}),b=RED_DATOS.puntos.find(function(p){return p.id===RED_SELECCION[1]});
  if(!a||!b)return;
  if(RED_DATOS.conexiones.some(function(c){return (c.desde===a.id&&c.hasta===b.id)||(c.desde===b.id&&c.hasta===a.id)})){
    aviso('Estos puntos ya tienen una conexión. Revisa su estado en la lista.');return;
  }
  var tipo=a.piso!==b.piso?'escalera':'pasillo';
  try{
    await SERVICIO.crearElementoRed('conexiones_red_pathnode',{desde:a.id,hasta:b.id,tipo:tipo,estado:'pendiente'});
    RED_SELECCION=[b.id];await actualizarRed();render();aviso('Conexión pendiente guardada. Revisa el tramo antes de verificarlo.');
  }catch(e){aviso('No se pudo confirmar la conexión. Actualiza la lista antes de reintentar.')}
}
async function cambiarEstadoConexion(id,estado){
  if(!permitido()||!puede('caminos'))return;
  var c=RED_DATOS.conexiones.find(function(x){return x.id===id});if(!c)return;
  if(estado==='verificada'&&!window.confirm('Confirma que comprobaste en el campus que este tramo se puede recorrer y que conecta los pisos indicados.'))return;
  try{await SERVICIO.cambiarElementoRed('conexiones_red_pathnode',id,c.version,{estado:estado});await actualizarRed();aviso('Conexión actualizada.')}
  catch(e){aviso('No se pudo actualizar la conexión. Revisa los pisos y vuelve a cargar la lista.')}
}
async function cambiarEstadoEnlace(id,estado){
  if(!permitido()||!puede('caminos'))return;
  var e=RED_DATOS.enlaces.find(function(x){return x.id===id});if(!e)return;
  if(estado==='verificada'&&e.mapa_version!==window.PN_RED.versionMapa(window.PN_CAMPUS)){aviso('El mapa cambió. Elimina este enlace y selecciona de nuevo el tramo.');return}
  if(estado==='verificada'&&!window.confirm('Confirma que comprobaste en el campus el paso entre la puerta y el tramo de OSM.'))return;
  try{await SERVICIO.cambiarElementoRed('enlaces_osm_pathnode',id,e.version,{estado:estado});await actualizarRed();aviso('Enlace actualizado.')}
  catch(err){aviso('No se pudo actualizar el enlace. Vuelve a cargar la lista.')}
}
async function cambiarEstadoAcceso(id,estado){
  if(!permitido()||!puede('caminos'))return;
  var a=(RED_DATOS.accesos||[]).find(function(x){return x.id===id});if(!a)return;
  if(estado==='verificada'&&!window.confirm('Confirma que comprobaste que se puede caminar entre el lugar y el punto seleccionado.'))return;
  try{await SERVICIO.cambiarElementoRed('accesos_lugares_pathnode',id,a.version,{estado:estado});await actualizarRed();aviso('Acceso actualizado.')}
  catch(e){aviso('No se pudo actualizar el acceso. Revisa el piso y vuelve a cargar la lista.')}
}
function seleccionarSegmentoOsm(a,b){
  if(!permitido()||!puede('caminos')||!RED_VINCULAR)return;
  RED_SEGMENTO={a:a,b:b};render();
}
async function guardarEnlaceOsm(){
  if(!permitido()||!puede('caminos')||!RED_VINCULAR||!RED_SEGMENTO)return;
  var a=RED_SEGMENTO.a,b=RED_SEGMENTO.b;
  var repetido=RED_DATOS.enlaces.some(function(e){return e.punto===RED_VINCULAR.id&&e.mapa_version===window.PN_RED.versionMapa(window.PN_CAMPUS)&&
    ((e.lat_a===a[0]&&e.lng_a===a[1]&&e.lat_b===b[0]&&e.lng_b===b[1])||(e.lat_a===b[0]&&e.lng_a===b[1]&&e.lat_b===a[0]&&e.lng_b===a[1]))});
  if(repetido){aviso('Esta puerta ya tiene un enlace a ese tramo. Revisa su estado.');return}
  try{
    await SERVICIO.crearElementoRed('enlaces_osm_pathnode',{punto:RED_VINCULAR.id,mapa_version:window.PN_RED.versionMapa(window.PN_CAMPUS),
      lat_a:a[0],lng_a:a[1],lat_b:b[0],lng_b:b[1],estado:'pendiente'});
    RED_VINCULAR=null;RED_SEGMENTO=null;await actualizarRed();to('gestred',true);aviso('Enlace guardado para revisar.');
  }catch(e){aviso('No se pudo confirmar el enlace. Actualiza la lista antes de reintentar.')}
}
function aplicarPublicos(d){
  window.PN_LUGARES=d.lugares;window.PN_CAMINOS=d.caminos;EVENTOS=d.eventos;
  limpiarPublicados();limpiarCaminosPublicados();recargarLugares();recargarCaminos();
}
var consultaPublicos=0,ultimaConsultaAplicada=0,publicosPendientesDeMostrar=false;
async function actualizarPublicos(){
  var consulta=++consultaPublicos,d=await SERVICIO.publicados();
  // Una respuesta antigua no debe sobrescribir otra consulta iniciada después y ya completada.
  if(consulta<ultimaConsultaAplicada)return;
  ultimaConsultaAplicada=consulta;
  var cambio=JSON.stringify([window.PN_LUGARES,window.PN_CAMINOS,EVENTOS])!==JSON.stringify([d.lugares,d.caminos,d.eventos]);
  var origenAnterior=S.screen==='nav'?JSON.stringify([origenLL(),pisoOrigen()]):null;
  var destinoAnterior=S.screen==='nav'&&S.place?JSON.stringify([S.place.lat,S.place.lng,S.place.f,S.place.lugarId,!!S.place.destinoEliminado]):null;
  escribir(CLAVE_PUBLICOS,d);aplicarPublicos(d);
  if(cambio&&S.screen==='nav'&&S.place){
    var anterior=S.place,actual;
    if(anterior.g==='eventos'){var evento=EVENTOS.find(function(e){return e.id===anterior.id});actual=evento&&destinoEvento(evento)}
    else if(anterior.g==='profesores'){var profesor=D.PROFESORES.find(function(p){return p.id===anterior.id});actual=profesor&&destinoProf(profesor)}
    else actual=lugById(anterior.id);
    S.place=actual&&actual.nav!==false?actual:Object.assign({},anterior,{destinoEliminado:true});
    var destinoActual=JSON.stringify([S.place.lat,S.place.lng,S.place.f,S.place.lugarId,!!S.place.destinoEliminado]);
    if(destinoAnterior!==destinoActual||origenAnterior!==JSON.stringify([origenLL(),pisoOrigen()])){
      buildSteps();S.pos=0;S.step=0;S.llego=false;ultRuta=Date.now();render();
    }
  }
  publicosPendientesDeMostrar=publicosPendientesDeMostrar||cambio;
  // render() reemplaza todo el HTML: evita borrar lo que se escribe o interrumpir un formulario, modal o navegación.
  var activo=document.activeElement;
  if(publicosPendientesDeMostrar&&!S.modal&&['home','lista','mapa','recientes','miseventos','gestlugares','gestcaminos'].indexOf(S.screen)>-1&&
    !(activo&&activo.matches('input,textarea,select'))){publicosPendientesDeMostrar=false;render()}
}
// La sesión de Supabase llega después de restaurar la navegación; no se muestra una pantalla privada hasta verificarla.
var pantallaAlAutenticar=null;
async function cambioSesion(tipo,sesion){
  if(!sesion){if(S.user){S.user=null;S.recordada=false;escribir(SESION,null);to('entrada',true)}return}
  var u=sesion.user, email=(u.email||'').toLowerCase(), dominio=email.split('@')[1];
  if(!u.email_confirmed_at||['est.ucab.edu.ve','ucab.edu.ve'].indexOf(dominio)<0){
    await SERVICIO.salir();S.err='Usa tu cuenta institucional de la UCAB.';to('login',true);return;
  }
  try{
    var p=await SERVICIO.perfil(u);
    S.user={u:u.id,n:(u.user_metadata||{}).full_name||email,rol:p?p.rol:'pendiente',lugares:!!(p&&p.editar_lugares),caminos:!!(p&&p.editar_caminos)};
    if(S.edAutor&&S.edAutor!==u.id){S.ed=null;S.ed0=null;S.edClave=null;S.edAutor=null;if(pantallaAlAutenticar==='crear')pantallaAlAutenticar='miseventos'}
    S.recordada=true;escribir(SESION,null);
    var destino=pantallaAlAutenticar;pantallaAlAutenticar=null;
    if(destino&&(S.screen==='entrada'||S.screen==='login'||S.screen==='sinpermiso'))to(valida(destino),true);
    else if(S.screen==='entrada'||S.screen==='login'||S.screen==='sinpermiso')to('home',true);else render();
  }catch(e){S.user=null;S.err='No pudimos comprobar tus permisos. Revisa tu conexión.';to('login',true)}
}
// Pantallas que solo abre el personal. to() las bloquea para cualquier otro rol (Tabla I, H6): no basta con ocultar la tarjeta.
var SOLO_PERSONAL=['ubicacion','miseventos','crear','gestlugares','lugarform','gestcaminos','marcarcamino','gestred','puntoform','enlaceosm','usuarios'];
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
 * Destinos. Todo lo navegable se normaliza a {id,g,n,b,f,lat,lng,k,...}: lugares y puntos de atención salen de normLugar;
 * eventos y profesores se calculan al pedirlos (byId) porque dependen de otro dato:
 *   evento     hereda zona, piso y coordenadas de su lugar; añade `lug` (nombre del lugar) y `e` (el evento).
 *   profesor   añade `on`, `modo`, `s` y `nav`; `nav` es false si no comparte ubicación o solo comparte un estado.
 */
function lugById(id){return LUGARES.concat(ATENCION).filter(function(p){return p.id===+id})[0]}
// Un evento cuyo lugar se borró sigue en "Mis eventos" (para poder corregirlo) pero no se puede navegar (nav:false).
function destinoEvento(e){
  var l=lugById(e.l);
  if(!l)return {id:e.id,g:'eventos',n:e.n,b:'Lugar no disponible',f:0,k:'calendar',lug:'',e:e,nav:false};
  return {id:e.id,g:'eventos',lugarId:l.id,n:e.n,b:l.b,f:l.f,lat:l.lat,lng:l.lng,foto:l.foto,k:'calendar',lug:l.n,e:e};
}
function estadoProf(pr){return pr.u?{on:locActiva(),modo:S.loc.nivel,l:S.loc.l}:{on:pr.on,modo:pr.modo,l:pr.l}}
// El profesor está en un lugar de la lista (`l`): de ahí salen zona, piso y coordenadas. Sin lugar no hay ruta.
function destinoProf(pr){
  var e=estadoProf(pr), l=lugById(e.l);
  return {id:pr.id,g:'profesores',lugarId:l&&l.id,n:pr.n,k:'user',b:l?l.b:'',f:l?l.f:0,lat:l&&l.lat,lng:l&&l.lng,s:l?l.n:'',on:e.on&&(!!l||e.modo==='estado'),modo:e.modo,
    nav:!!l&&e.on&&e.modo!=='estado'};
}
function byId(id){
  id=+id;
  var p=LUGARES.concat(ATENCION).filter(function(x){return x.id===id})[0];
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
 * Ruta por la red: prioriza conexiones revisadas; puede incluir enlaces aproximados de puertas a OSM. El acceso desde el origen y hasta el
 * destino puede ser aproximado; la guía identifica ese límite y no confirma una llegada automática.
 * RUTA guarda la geometría ({pts, acum, total}) para el mapa y para seguir el avance; S.steps los
 * pasos con el formato de siempre ({i, t, m, d}), así que el banner, la instrucción, los puntos y la guía AR no cambian.
 * Partidas (S.origin): {t:'aqui'} (GPS real), {t:'lugar', id} (un lugar o una entrada) o {t:'mapa', ll:[lat,lng]}.
 * Con 'aqui' y aún sin lectura del GPS, la ruta queda pendiente: un solo paso "Buscando tu ubicación…" (alMoverse la
 * calcula con la primera lectura).
 */
var RUTA=null, ESTADO_RUTA='esperando', PISO_MANUAL=null, AVISO_PISO=false;
var ESCALERA_ESPERA=null, ORIGEN_CONFIRMADO=null;
// Ritmo para el tiempo estimado: 70 m/min (~1,2 m/s, caminata normal). Estimación: el informe de factibilidad pide
// cronometrar recorridos reales y ajustarlo.
var VEL=70;
function origenLL(){
  var o=S.origin||{t:'aqui'};
  if(o.t==='aqui')return gpsFresco()?[GPS.pos.lat,GPS.pos.lng]:null;
  if(o.t==='mapa')return o.ll||null;
  var l=lugById(o.id);return l?[l.lat,l.lng]:null;
}
function buildSteps(){
  AVISO_PISO=false;
  var o=ORIGEN_CONFIRMADO||origenLL();
  ESCALERA_ESPERA=null;
  if(S.place&&S.place.destinoEliminado){RUTA=null;ESTADO_RUTA='sin ruta';S.steps=[{i:'target',t:'Destino no disponible',m:0}];return}
  if(!o&&S.origin&&S.origin.t==='lugar'){RUTA=null;ESTADO_RUTA='sin ruta';S.steps=[{i:'target',t:'Inicio no disponible',m:0}];return}
  if(!o||!S.place||S.place.lat==null){RUTA=null;ESTADO_RUTA='esperando';S.steps=[{i:'target',t:'Buscando tu ubicación…',m:0,d:'Si tarda, sal a un lugar abierto'}];return}
  var C=window.PN_CAMPUS, RED=window.PN_RED, destino=[S.place.lat,S.place.lng];
  var origenId=!ORIGEN_CONFIRMADO&&S.origin&&S.origin.t==='lugar'?S.origin.id:null;
  var destinoId=S.place.g==='eventos'||S.place.g==='profesores'?S.place.lugarId:S.place.id;
  function acceso(id){return id==null?null:(RED_DATOS.accesos||[]).find(function(a){return String(a.lugar)===String(id)})}
  var extremos={accesoOrigen:acceso(origenId),accesoDestino:acceso(destinoId),escaleraCercana:true};
  if(!RED_GRAFO)RED_GRAFO=RED.crear(C,RED_DATOS,RED.versionMapa(C));
  RUTA=RED.rutaUbicaciones(RED_GRAFO,o,pisoOrigen(),destino,+S.place.f||0,C.edificios,GEO.dentro,extremos);
  var grafoAproximado=null;
  if(!RUTA){
    grafoAproximado=RED.crear(C,RED_DATOS,RED.versionMapa(C),{enlacesAutomaticos:true});
    RUTA=RED.rutaUbicaciones(grafoAproximado,o,pisoOrigen(),destino,+S.place.f||0,C.edificios,GEO.dentro,extremos);
  }
  // Las plantas repetidas son una alternativa aproximada cuando no hay una red verificada para el piso elegido.
  if(!RUTA){
    var repetido=RED.crear(C,RED_DATOS,RED.versionMapa(C),{pisosRepetidos:true});
    RUTA=RED.rutaUbicaciones(repetido,o,pisoOrigen(),destino,+S.place.f||0,C.edificios,GEO.dentro,extremos);
    if(!RUTA){repetido=RED.crear(C,RED_DATOS,RED.versionMapa(C),{pisosRepetidos:true,enlacesAutomaticos:true});
      RUTA=RED.rutaUbicaciones(repetido,o,pisoOrigen(),destino,+S.place.f||0,C.edificios,GEO.dentro,extremos)}
  }
  // Si falta la conexión final, todavía se puede guiar hasta una escalera y recalcular al confirmar.
  if(!RUTA){
    var zonaOrigen=C.edificios.find(function(e){return GEO.dentro(o,e.p)});
    var mismaZona=zonaOrigen&&GEO.dentro(destino,zonaOrigen),pisoActual=pisoOrigen();
    var pisoEscalera=mismaZona&&(+S.place.f||0)!==pisoActual?(+S.place.f||0):0;
    if(pisoActual!==pisoEscalera){
      RUTA=RED.rutaHastaEscalera(RED_GRAFO,o,pisoActual,pisoEscalera,C.edificios,GEO.dentro)||
        RED.rutaHastaEscalera(repetido,o,pisoActual,pisoEscalera,C.edificios,GEO.dentro);
    }
  }
  // Un acceso final incompleto no debe borrar la salida interior ni los caminos exteriores ya conectados.
  if(!RUTA&&C.edificios.some(function(e){return GEO.dentro(destino,e.p)})){
    var parcial={accesoOrigen:extremos.accesoOrigen,destinoExterior:true};
    RUTA=RED.rutaUbicaciones(RED_GRAFO,o,pisoOrigen(),destino,0,C.edificios,GEO.dentro,parcial)||
      RED.rutaUbicaciones(grafoAproximado,o,pisoOrigen(),destino,0,C.edificios,GEO.dentro,parcial);
  }
  var soloExterior=false;
  if(!RUTA&&pisoOrigen()===0&&!C.edificios.some(function(e){return GEO.dentro(o,e.p)})){RUTA=RED.rutaExterior(RED_GRAFO,o,destino)||RED.rutaExterior(grafoAproximado,o,destino);soloExterior=!!RUTA}
  if(!RUTA){
    RUTA=null;ESTADO_RUTA='sin ruta';S.steps=[{i:'target',t:'No hay una ruta conectada',m:0,d:'Falta revisar la conexión con el origen o el destino.'}];return;
  }
  RUTA.soloExterior=soloExterior;
  ESTADO_RUTA=soloExterior||RUTA.destinoIncompleto?'parcial':'ruta';S.steps=GEO.pasos(RUTA,S.place);
  if(soloExterior||RUTA.destinoIncompleto)S.steps[S.steps.length-1]={i:'pin',t:'Fin de la red disponible',m:0,d:'Falta una conexión hasta el destino.'};
  else if(RUTA.etapaEscalera)S.steps[S.steps.length-1]={i:'stairs',t:'Continúa desde la escalera',m:0};
  else S.steps[S.steps.length-1]={i:'pin',t:'Destino al final del recorrido',m:0,d:RUTA.distanciaDestino>0.01&&!RUTA.accesoDestinoVerificado?'El acceso final es aproximado. Confirma que puedes pasar.':'Confirma que llegaste al destino.'};
}
// El piso confirmado tiene prioridad; una partida elegida conserva su piso y el GPS comienza en planta baja.
function pisoOrigen(){
  var o=S.origin||{t:'aqui'};
  if(PISO_MANUAL!=null)return PISO_MANUAL;
  if(o.t==='lugar'){var l=lugById(o.id);return l?+l.f||0:0}
  return 0;
}
// Una transición vertical se detiene por distancia de la geometría, no por indicaciones redondeadas.
function limitarEscalera(pos){
  if(!RUTA||ESCALERA_ESPERA)return ESCALERA_ESPERA?S.pos:pos;
  for(var j=0;j<RUTA.esc.length;j++){
    if(!['escalera','escalera_inferida'].includes(RUTA.tramos[j])||RUTA.pisos[j]===RUTA.pisos[j+1]||RUTA.acum[j]+0.001<S.pos)continue;
    if(pos+0.001<RUTA.acum[j])break;
    var fin=j+1;
    while(fin<RUTA.esc.length&&['escalera','escalera_inferida'].includes(RUTA.tramos[fin])&&
      Math.sign(RUTA.pisos[fin+1]-RUTA.pisos[fin])===Math.sign(RUTA.pisos[j+1]-RUTA.pisos[j]))fin++;
    ESCALERA_ESPERA={inicio:j,fin:fin,piso:RUTA.pisos[fin],sube:RUTA.pisos[fin]>RUTA.pisos[j]};
    return RUTA.acum[j];
  }
  return pos;
}
function confirmarPiso(){
  if(!ESCALERA_ESPERA||!RUTA)return;
  PISO_MANUAL=ESCALERA_ESPERA.piso;ORIGEN_CONFIRMADO=RUTA.pts[ESCALERA_ESPERA.fin].slice();
  ESCALERA_ESPERA=null;buildSteps();S.pos=0;S.step=0;S.llego=false;ultRuta=Date.now();render();
}
// La etapa visible termina en la escalera; el destino se calcula de nuevo al confirmar el piso.
function siguienteEscalera(){
  if(!RUTA)return null;
  for(var i=0;i<RUTA.tramos.length;i++){
    if(['escalera','escalera_inferida'].includes(RUTA.tramos[i])&&RUTA.pisos[i]!==RUTA.pisos[i+1]&&RUTA.acum[i]+0.001>=S.pos)return i;
  }
  return null;
}
function rutaVisible(){
  var i=siguienteEscalera();
  if(i===null)return RUTA;
  var r=Object.assign({},RUTA,{pts:RUTA.pts.slice(0,i+1),aproximados:RUTA.aproximados.slice(0,i),total:RUTA.acum[i]});
  if(r.pts.length===1)r.pts.push(r.pts[0]);
  return r;
}
function total(){return S.steps.reduce(function(a,s){return a+s.m},0)}
// La guía sigue el GPS real cuando se sale de "Tu ubicación"; con cualquier otra partida es una simulación del recorrido.
function modoGPS(){return (S.origin||{t:'aqui'}).t==='aqui'}
function minutos(m){return Math.max(1,Math.ceil(m/VEL))}

/*
 * Avance de la guía. Un temporizador de 250 ms (simTick) corre mientras se ve la guía:
 *   - Con GPS (modoGPS): no inventa nada; vigila que lleguen lecturas (sin lectura en 20 s → "Posición perdida") y cuenta la
 *     espera de la llegada. El avance real lo pone alMoverse() con cada lectura, proyectando la posición sobre la ruta.
 *   - Simulado (otra partida): la persona "camina" sola. Sin cámara, 1 m por tick (4 m/s, para que una demostración dure
 *     poco); con la cámara real encendida, 0,3 m por tick (1,2 m/s: se está caminando de verdad con el teléfono).
 * Antes de empezar espera 4 ticks (1 s) para que se lea la primera indicación. Con una hoja abierta o en otra pantalla no
 * avanza. El cambio de indicación repinta la pantalla; el resto solo actualiza textos, el punto del mapa y la flecha.
 */
var PASO_SIM=1, PASO_CAMINATA=0.3;
var tSim=0;
function inicios(){var t=0;return S.steps.map(function(s){var a=t;t+=s.m;return a})}
function pasoEn(pos){var c=inicios(),k=0;c.forEach(function(a,i){if(pos>=a)k=i});return k}
function restante(){var i=siguienteEscalera();return Math.max(0,Math.ceil((i===null?total():RUTA.acum[i])-S.pos))}
// Posición que se dibuja: la del GPS o, en la simulación, el punto de la ruta a S.pos metros.
function posActual(){
  if(modoGPS())return GPS.pos;
  if(!RUTA)return null;
  var q=GEO.puntoEn(RUTA,S.pos);return {lat:q[0],lng:q[1]};
}
// Segunda línea de la indicación: la fija del paso, o los metros que faltan para la próxima indicación.
function subPaso(i){
  var s=S.steps[i]||S.steps[0];
  if(!s)return '';
  if(s.d)return s.d;
  if(!s.m)return 'Ya casi llegas';
  return 'en '+Math.max(1,Math.ceil(inicios()[i]+s.m-S.pos))+' m';
}
function pintarSim(){
  MAPA.moverYo(conRumbo(posActual()));
  girarFlecha();
  var m=$('#sim-m');if(!m)return;
  m.textContent=restante();
  var mn=$('#sim-min');if(mn)mn.textContent=minutos(restante());
  var d=$('#sim-d');if(d)d.textContent=subPaso(S.step);
  var a=$('#sim-acc');if(a&&GPS.pos)a.textContent=GPS.pos.acc;
  var gpsAviso=$('#aviso-gps');if(gpsAviso)gpsAviso.textContent=GPS.pos&&GPS.pos.acc>25?'La ubicación es imprecisa. El avance está pausado.':'';
  var pisoAviso=$('#aviso-piso');if(pisoAviso)pisoAviso.textContent=AVISO_PISO?'La ruta no pasa por el piso seleccionado. Revisa el piso actual.':'';
}
function simTick(){
  if(S.screen!=='nav'||S.modal)return;
  if(modoGPS()){vigilarGPS();return}
  if(ESCALERA_ESPERA)return;
  // La partida guardada se borró (p. ej. tras recargar): sin ruta, total() es 0 y "llegaría" al instante.
  if(!RUTA)return;
  if(modo()==='ar'&&S.track!=='activo')return;   // en la vista AR no se camina mientras se ubica o se pierde la posición
  if(S.hold>0){S.hold--;return}
  if(S.pos>=total()){
    S.step=S.steps.length-1;render();detenerSim();
    return;
  }
  S.pos=limitarEscalera(Math.min(total(),S.pos+(modo()==='ar'&&camEnVivo()?PASO_CAMINATA:PASO_SIM)));
  if(ESCALERA_ESPERA){render();return}
  var i=pasoEn(S.pos);
  if(i!==S.step){S.step=i;render()}else pintarSim();
}
function iniciarSim(){clearInterval(tSim);tSim=setInterval(simTick,250)}
function detenerSim(){clearInterval(tSim);tSim=0}
function nombreOrigen(){
  var o=S.origin||{t:'aqui'};
  if(o.t==='lugar'){var l=lugById(o.id);return l?l.n:'un lugar'}
  if(o.t==='mapa')return 'el punto que marcaste en el mapa';
  return 'tu ubicación';
}

/*
 * GPS real (MVP 2026-12-02). Trampas:
 *   - Solo existe en contexto seguro (https o localhost), igual que la cámara.
 *   - La primera lectura puede tardar o venir con poca precisión (±50-100 m bajo techo); se muestra la precisión (±N m) y
 *     la guía no da por llegada una lectura imprecisa (ver alMoverse).
 *   - watchPosition gasta batería: solo corre mientras se ve la guía con GPS o el mapa con permiso dado (colocarGPS, tras
 *     cada render). El formulario de un lugar tiene su propia lectura, que se apaga sola (acción lfgps).
 *   - Fuera del campus (más de 700 m del centro, ver GEO.enCampus) "Tu ubicación" no sirve de partida: en escritorio, el
 *     navegador da una posición por la red que suele estar lejos.
 */
var GPS={pos:null,watch:null,ult:0};
var RED_UBICACION_ACTIVA=false,RED_GPS_ESTADO='',RED_GPS_SOLICITUD=0,RED_CENTRAR_PUNTO=0;
function geoDisponible(){return !!navigator.geolocation}
function guardarFix(p){GPS.pos={lat:p.coords.latitude,lng:p.coords.longitude,acc:Math.round(p.coords.accuracy)};GPS.ult=Date.now()}
function gpsFresco(){return !!GPS.pos&&Date.now()-GPS.ult<20000}
function gpsEnCampus(){return !!GPS.pos&&GEO.enCampus([GPS.pos.lat,GPS.pos.lng])}
// ok(pos) | fallo('negada' | 'error'). Pide una lectura (el navegador pregunta el permiso la primera vez).
function pedirUbicacion(ok,fallo){
  if(!geoDisponible()){fallo('error');return}
  navigator.geolocation.getCurrentPosition(function(p){guardarFix(p);ok(GPS.pos)},
    function(e){fallo(e&&e.code===1?'negada':'error')},{enableHighAccuracy:true,timeout:15000,maximumAge:10000});
}
function vigilar(){
  if(GPS.watch!==null||!geoDisponible())return;
  GPS.watch=navigator.geolocation.watchPosition(function(p){guardarFix(p);alMoverse()},
    function(e){if(e&&e.code===1){S.geo='no';RED_UBICACION_ACTIVA=false;dejarVigilar();if(S.screen==='nav')to('permisonegado');else if(S.screen==='puntoform'){RED_GPS_ESTADO='Permite la ubicación en el navegador o marca el punto en el mapa.';render()}}},{enableHighAccuracy:true,maximumAge:2000,timeout:20000});
}
function dejarVigilar(){if(GPS.watch!==null){navigator.geolocation.clearWatch(GPS.watch);GPS.watch=null}}
// Tras cada render: el GPS corre solo donde hace falta.
function colocarGPS(){
  var hace=(S.geo==='ok'&&((S.screen==='nav'&&modoGPS())||S.screen==='mapa'))||(S.screen==='puntoform'&&RED_UBICACION_ACTIVA);
  if(hace)vigilar();else dejarVigilar();
}
function alMoverse(){
  MAPA.moverYo(conRumbo(S.screen==='nav'?posActual():GPS.pos));   // fuera de la guía, posActual seguiría la última ruta simulada
  if(S.screen==='puntoform'&&RED_UBICACION_ACTIVA&&GPS.pos){var estado=$('#punto-gps-estado');if(estado)estado.textContent='Punto azul: tu ubicación · precisión GPS ±'+GPS.pos.acc+' m.'}
  if(S.screen==='nav'&&modoGPS())actualizarGuia();
}
/*
 * Avance real con cada lectura del GPS. La posición se proyecta sobre la ruta (GEO.proyectar) y S.pos no retrocede por el
 * ruido del GPS. Si la persona se aleja más de max(25 m, precisión), se recalcula desde donde está (como mucho cada 5 s).
 * El GPS no acredita la llegada: al final la persona la confirma. Una lectura peor de ±25 m pausa el avance.
 */
var ultRuta=0,ultReintentoInterior=null;
function actualizarGuia(){
  if(!GPS.pos)return;
  if(ESCALERA_ESPERA)return;
  var p=[GPS.pos.lat,GPS.pos.lng], cambio=false;
  if(ORIGEN_CONFIRMADO&&GPS.pos.acc<=25&&GEO.dist(p,ORIGEN_CONFIRMADO)<=Math.max(10,GPS.pos.acc))ORIGEN_CONFIRMADO=null;
  // Una lectura imprecisa puede saltar fuera del campus aunque la persona siga dentro.
  if(!GEO.enCampus(p)&&GPS.pos.acc>25){
    if(S.track!=='activo'){S.track='activo';render()}else pintarSim();
    return;
  }
  // Tras recargar (o volver de Ajustes) no hay lectura previa y abrirPartida deja pasar "Tu ubicación": si la primera lectura
  // cae fuera del campus, se pide la partida en vez de trazar una ruta de cientos de km (revisión 2026-12-02).
  if(!GEO.enCampus(p)){S.sel=selPorDefecto();to('partida',true);aviso('Estás fuera del campus: elige desde dónde sales.');return}
  if(S.track!=='activo'){S.track='activo';cambio=true}
  if(!RUTA){if(ESTADO_RUTA!=='esperando'&&Date.now()-ultRuta<5000)return;buildSteps();S.pos=0;S.step=0;ultRuta=Date.now();render();return}
  if(GPS.pos.acc>25){if(cambio)render();else pintarSim();return}
  // Una primera lectura GPS puede caer fuera del contorno del edificio por pocos metros. Si después entra en él,
  // intentar otra vez permite incorporar los puntos interiores sin esperar una desviación mayor de 25 m.
  if(!RUTA.interior.some(Boolean)&&Date.now()-ultRuta>5000&&(!ultReintentoInterior||GEO.dist(p,ultReintentoInterior)>5)&&window.PN_CAMPUS.edificios.some(function(e){
    return GEO.dentro(p,e.p)&&RED_DATOS.puntos.some(function(n){return n.piso===pisoOrigen()&&GEO.dist(p,[n.lat,n.lng])<=30&&GEO.dentro([n.lat,n.lng],e.p)});
  })){
    ultReintentoInterior=p;ultRuta=Date.now();buildSteps();S.pos=0;S.step=0;S.llego=false;render();return;
  }
  // Proyectar solo en el piso elegido impide saltar a un pasillo superpuesto de otra planta.
  var nivel=PISO_MANUAL!=null?PISO_MANUAL:0;
  var pr=nivel!=null?GEO.proyectar(RUTA,p,S.pos,nivel):null;
  if(nivel!=null&&(!pr||!isFinite(pr.d))){AVISO_PISO=true;if(cambio)render();else pintarSim();return}
  AVISO_PISO=false;
  if(!pr)pr=GEO.proyectar(RUTA,p,S.pos);
  if(pr.d>Math.max(25,GPS.pos.acc)&&Date.now()-ultRuta>5000){
    ultRuta=Date.now();buildSteps();S.pos=0;S.step=0;S.llego=false;render();return;
  }
  S.pos=limitarEscalera(Math.max(S.pos,Math.min(total(),pr.m,S.pos+Math.max(10,GPS.pos.acc))));
  if(ESCALERA_ESPERA){render();return}
  // La proximidad del GPS al destino no comprueba la llegada ni el último tramo interior.
  var i=pasoEn(S.pos);
  if(i!==S.step||cambio){S.step=i;render()}else pintarSim();
}
// Lo llama simTick en modo GPS para detectar la pérdida de señal o una llegada confirmada.
// Sin ninguna lectura en ESPERA_GPS (lección 2026-12-02, en un iPhone bajo techo y en el navegador de otra app: se quedaba
// para siempre en "Buscando tu GPS…" y sin trayecto en el mapa) se pasa a elegir la partida, que traza la ruta simulada.
var ESPERA_GPS=15000, tEsperaGPS=0;
function vigilarGPS(){
  if(S.llego){if(++S.esperaLleg>=8)ACCIONES.arrive();return}
  if(!RUTA&&ESTADO_RUTA==='esperando'&&tEsperaGPS&&Date.now()-tEsperaGPS>ESPERA_GPS){
    tEsperaGPS=0;S.sel=selPorDefecto();to('partida',true);
    aviso('No recibimos tu GPS. Elige desde dónde sales: una entrada o un punto del mapa.');return;
  }
  if(S.track==='activo'&&!gpsFresco()){S.track='perdida';render()}
}

/*
 * Brújula (MVP 2026-12-02): la flecha de la guía AR apunta de verdad hacia donde sigue la ruta: rumbo de la ruta
 * (GEO.rumboRuta, 10 m por delante de la posición, real o simulada) menos el rumbo del teléfono, y un texto en vivo dice
 * hacia dónde girar el teléfono (#ar-giro). En el mapa, el punto azul lleva un cono con ese rumbo (MAPA.girarYo). Antes
 * solo funcionaba con GPS; se extendió al recorrido simulado a pedido del usuario (2026-12-02). Android Chrome da 'deviceorientationabsolute'
 * (alpha respecto al norte, en sentido antihorario: rumbo = 360 − alpha); iPhone da webkitCompassHeading y exige pedir
 * permiso con un toque (pedirBrujula se llama desde "Permitir" de la cámara). Sin brújula se ven las flechas por paso.
 */
var BRUJ={rumbo:null,t:0,activa:false};
function escucharBrujula(){
  if(BRUJ.activa)return;BRUJ.activa=true;
  var ev='ondeviceorientationabsolute' in window?'deviceorientationabsolute':'deviceorientation';
  window.addEventListener(ev,function(e){
    var h=null;
    if(e.webkitCompassHeading!=null)h=e.webkitCompassHeading;
    else if(e.absolute&&e.alpha!=null)h=360-e.alpha;
    if(h==null)return;
    var giro=(screen.orientation&&screen.orientation.angle)||0;   // en horizontal el "frente" del teléfono rota
    var antes=flechaBrujula();
    BRUJ.rumbo=(h+giro+360)%360;BRUJ.t=Date.now();
    // Al aparecer (o volver) la brújula la guía AR cambia de flechas por paso a flecha de brújula: eso sí pide repintar.
    if(antes!==flechaBrujula()&&S.screen==='nav'&&modo()==='ar')render();else girarFlecha();
  },true);
}
// Escucha SIEMPRE y además pide el permiso donde exista: Chrome también trae requestPermission (visto el 2026-12-02 en
// Chrome de escritorio, donde respondía "denied") y esperar su "granted" dejaba la brújula apagada aunque los eventos llegaran.
// Si el permiso se niega (iPhone), simplemente no llegan eventos y se ven las flechas por paso.
function pedirBrujula(){
  escucharBrujula();
  try{
    if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==='function')
      DeviceOrientationEvent.requestPermission().catch(function(){});
  }catch(e){}
}
function brujulaActiva(){return BRUJ.rumbo!=null&&Date.now()-BRUJ.t<3000}
// ¿La guía AR muestra la flecha de brújula? Con ruta (GPS o simulada) y brújula viva, y mientras no se está llegando.
function flechaBrujula(){return !!RUTA&&brujulaActiva()&&S.steps[S.step]&&S.steps[S.step].i!=='pin'}
var rafFlecha=0;
function girarFlecha(){
  if(rafFlecha)return;
  rafFlecha=requestAnimationFrame(function(){
    rafFlecha=0;
    MAPA.girarYo(rumboYo());
    var f=$('#ar-flecha');if(!f||!RUTA||BRUJ.rumbo==null)return;
    var rel=GEO.difAng(BRUJ.rumbo,GEO.rumboRuta(RUTA,S.pos,10));   // + = la ruta sigue a la derecha de donde apunta el teléfono
    f.setAttribute('transform','rotate('+Math.round(rel)+' 150 190)');
    var g=$('#ar-giro');if(g){var t=textoGiro(rel);if(g.textContent!==t)g.textContent=t}
  });
}
// Margen de 25° para "Vas bien": la brújula del teléfono oscila unos ±10-15° al caminar.
function textoGiro(rel){var a=Math.abs(rel);return a<=25?'Vas bien: sigue de frente':a>=150?'Date la vuelta':rel>0?'Gira el teléfono a la derecha':'Gira el teléfono a la izquierda'}
// Rumbo del cono del punto azul: la brújula si está viva; si no, en el recorrido simulado, el sentido de la ruta.
function rumboYo(){
  if(brujulaActiva())return BRUJ.rumbo;
  if(S.screen==='nav'&&!modoGPS()&&RUTA)return GEO.rumboRuta(RUTA,S.pos,10);
  return null;
}
function conRumbo(p){if(!p)return p;var r=rumboYo();return r==null?p:{lat:p.lat,lng:p.lng,acc:p.acc,rumbo:r}}

/*
 * Piso con el barómetro (2026-12-02): SOLO en la app Android (Capacitor + @capgo/capacitor-barometer). En el navegador
 * window.Capacitor no existe y todo esto queda apagado: la web no puede leer el barómetro.
 *
 * Cómo se calcula:
 *   - La presión baja al subir: cerca del nivel del mar 1 hPa ≈ 8,3 m (M_POR_HPA). Se suaviza (media móvil, SUAVE_HPA)
 *     porque el sensor oscila unos ±0,05 hPa (≈ 40 cm).
 *   - Referencia de planta baja (PISO.base): se toma AFUERA, cuando el GPS es muy bueno (±8 m o mejor, GPS_AFUERA) y dentro
 *     del campus, y se va actualizando mientras se siga afuera (el clima cambia la presión ~1 hPa en horas). Bajo techo el GPS
 *     empeora y la referencia queda fija: la diferencia es la altura subida. El umbral era ±15 m y se bajó a ±8 m
 *     (2026-12-02): bajo techo Android puede dar ±10-15 m con el Wi-Fi, y la app habría creído seguir afuera, con el
 *     piso clavado en planta baja. Solo el GPS a cielo abierto baja de ±8 m. No está medido en un teléfono real.
 *   - piso = altura / ALTO_PISO. ALTO_PISO = 3,5 m es una suposición para edificios universitarios: medirlo en el campus
 *     (subir un piso con la app abierta y ver cuántos hPa cambia) y corregirlo aquí con la fecha.
 *   - Supone el campus plano: si una entrada está más alta que otra, la planta baja de ese edificio sale como piso ±1.
 *     Tocar la etiqueta del piso en la guía recalibra "aquí es planta baja" (acción calpiso).
 */
var M_POR_HPA=8.3, ALTO_PISO=3.5, SUAVE_HPA=.15, GPS_AFUERA=8;
var PISO={on:false,hpa:null,base:null,n:null};
function barometro(){
  var C=window.Capacitor;
  if(!C||!C.isNativePlatform||!C.isNativePlatform())return null;
  return (C.Plugins&&C.Plugins.CapacitorBarometer)||(C.registerPlugin?C.registerPlugin('CapacitorBarometer'):null);
}
function iniciarPiso(){
  var B=barometro();if(!B)return;
  B.isAvailable().then(function(r){
    if(!r||!r.isAvailable)return;
    PISO.on=true;
    B.addListener('measurement',function(m){if(m&&m.pressure)nuevaPresion(m.pressure)});
    return B.startMeasurementUpdates();
  }).catch(function(){PISO.on=false});
}
function nuevaPresion(h){
  PISO.hpa=PISO.hpa==null?h:PISO.hpa+SUAVE_HPA*(h-PISO.hpa);
  if(GPS.pos&&gpsFresco()&&GPS.pos.acc<=GPS_AFUERA&&gpsEnCampus())PISO.base=PISO.hpa;   // afuera, con GPS muy bueno: planta baja
  if(PISO.base==null)return;
  var n=Math.max(0,Math.round((PISO.base-PISO.hpa)*M_POR_HPA/ALTO_PISO));
  if(n!==PISO.n){PISO.n=n;if(S.screen==='nav')render()}
}
// Etiqueta del piso para la guía (vacía si no hay barómetro o aún no hay referencia).
function etiquetaPiso(destino){
  if(!PISO.on||PISO.n==null)return '';
  var dif=destino&&destino.f!=null&&destino.f!==PISO.n;
  return '<button class="piso'+(dif?' otro':'')+'" data-a="calpiso" aria-label="Estás en '+piso(PISO.n)+'. Toca si estás en planta baja para recalibrar">'+
    piso(PISO.n)+(dif?' · destino '+piso(destino.f):'')+'</button>';
}

/* ---------- Piezas de HTML que se repiten entre pantallas ---------- */

/*
 * Barra superior FIJA (decisión 2026-11-11, consistencia): logo "Pathnode" (siempre lleva al inicio), Ayuda y Perfil, idéntica
 * en todas las pantallas. Excepción (2026-12-02): en el móvil la guía va a pantalla completa y la barra se oculta (clase .lleno,
 * ver render y PANTALLAS.nav). Va fuera de la pantalla que se desliza, así que no se mueve al navegar. En la guía de escritorio,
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
  var foto=(p.g==='lugares'||p.g==='atencion')&&p.foto?'<img class="foto-lista" src="'+esc(p.foto)+'" alt="" loading="lazy" decoding="async">':'';
  var cuerpo='<span class="tl miniatura">'+ic(p.k)+foto+'</span><span class="tx"><b>'+esc(p.n)+punto(p)+'</b><small>'+sub(p)+'</small>'+cu+'</span>'+hora;
  // Un profesor sin ubicación navegable no abre nada: su fila ya dice por qué (antes abría una ficha que solo lo repetía).
  // Con `accion` (Mis eventos) sí se abre: un evento cuyo lugar se borró tiene que poder corregirse o borrarse.
  if(p.nav===false&&!accion)return '<button class="li off" disabled>'+cuerpo+'</button>';
  return '<button class="li" data-a="'+(accion||'pick')+'" data-v="'+p.id+'">'+cuerpo+ic('chev-r')+'</button>';
}
// Tarjeta del destino elegido (evento, partida, ruta, llegada).
function destCard(p){return '<div class="dest">'+(p.foto?'<img class="tl foto" src="'+esc(p.foto)+'" alt="">':'<span class="tl">'+ic(p.k)+'</span>')+'<div><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small>'+(p.g==='eventos'?'<small>'+cuando(p.e)+'</small>':'')+'</div></div>'}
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
  if(g==='lugares')return LUGARES.slice().sort(function(a,b){return a.b.localeCompare(b.b,'es')||a.f-b.f||a.n.localeCompare(b.n,'es')});
  if(g==='atencion')return ATENCION;
  if(g==='profesores')return rolVerificado()?D.PROFESORES.map(destinoProf).sort(function(a,b){return rango(a)-rango(b)||apellido(a).localeCompare(apellido(b),'es')}):[];
  return EVENTOS.filter(function(e){return difDias(e.fecha)>=0&&lugById(e.l)}).sort(porFecha).map(destinoEvento);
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
  // Sin ningún lugar cargado todavía (MVP: se cargan desde "Lugares del campus"), se dice eso y no "sin resultados".
  if((S.group==='lugares'||S.group==='atencion')&&!visibles(S.group).length)
    return sinResultados('Aún no hay lugares cargados.'+(esPersonal()?' Agrégalos desde Lugares del campus.':''),esPersonal()?['to','Lugares del campus','gestlugares']:null);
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
  var l=LUGARES.concat(ATENCION).filter(function(p){var h=norm(p.n+' '+p.b);return !(S.place&&p.id===S.place.id)&&q.every(function(w){return h.indexOf(w)>-1})});
  return l.length?l.map(function(p){
    return '<button class="li" data-a="olugar" data-v="'+p.id+'"><span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small></span>'+ic('chev-r')+'</button>';
  }).join(''):sinResultados('No encontramos ese lugar.',S.qp.trim()?['limpiarqp','Borrar búsqueda']:null);
}

/*
 * Mapa real (mapa.js): la pantalla solo deja un hueco `.lhueco` con data-mapa = qué dibujar; colocarMapa() (tras cada
 * render) mueve ahí el mapa único y lo configura (cfgMapa). Tipos: 'campus' (todos los lugares), 'ruta' (la guía),
 * 'partida' (tocar para marcar desde dónde sales), 'admin' (lugares para editar) y 'lugar' (formulario: marcar el punto).
 */
function mapBox(tipo,clase){return '<div class="mapbox"><div class="map'+(clase?' '+clase:'')+'"><div class="lhueco" data-mapa="'+tipo+'"></div></div></div>'}
function marcadores(l){return l.map(function(p){return {id:p.id,n:p.n,lat:p.lat,lng:p.lng,html:ic(p.k)}})}
function selLL(){
  if(S.sel==='aqui')return GPS.pos?[GPS.pos.lat,GPS.pos.lng]:null;
  if(S.sel==='mapa')return S.omapa;
  var l=lugById(S.sel==='lugar'?S.olugar:String(S.sel).slice(1));
  return l?[l.lat,l.lng]:null;
}
function cfgMapa(tipo){
  var todos=LUGARES.concat(ATENCION);
  if(tipo==='ruta'){var visible=rutaVisible(),escalera=siguienteEscalera();return {clave:'ruta'+S.place.id+JSON.stringify(S.origin)+(visible?JSON.stringify([visible.pts[0],visible.pts[visible.pts.length-1],visible.total]):''),encuadre:'ruta',ruta:visible,
    origen:visible&&visible.pts[0],destino:escalera===null?[S.place.lat,S.place.lng]:RUTA.pts[escalera],yo:conRumbo(posActual()),
    seguir:true,margen:ESCRITORIO.matches?null:[170,100]}}   // margen: alto de lo que tapa arriba y abajo (pantalla completa)
  if(tipo==='partida')return {clave:'partida'+S.place.id,encuadre:'campus',destino:[S.place.lat,S.place.lng],origen:selLL(),yo:GPS.pos,
    // Fuera del campus no hay caminos: la ruta salía en línea recta por la ciudad (3 km, visto el 2026-12-02).
    alTocar:function(ll){if(!GEO.enCampus(ll)){aviso('Ese punto está fuera del campus: marca dónde estás dentro de la UCAB.');return}S.omapa=ll;S.sel='mapa';render()}};
  if(tipo==='admin')return {clave:'admin'+todos.length,encuadre:todos.length>1?'lugares':'campus',lugares:marcadores(todos),yo:GPS.pos,
    alLugar:function(id){ACCIONES.editlug({dataset:{v:id}})}};
  // Caminos interiores: la lista (tocar un camino lo abre) y la pantalla de marcar (tocar el mapa agrega un punto; tocar
  // un punto existente une el camino nuevo a ese punto, con su piso).
  if(tipo==='caminos'){var cs=caminosCrudos();return {clave:'caminos'+cs.length,encuadre:'caminos',caminos:cs,yo:GPS.pos,
    alCamino:function(id){ACCIONES.vercamino({dataset:{v:id}})}}}
  if(tipo==='cadena')return {clave:'cadena',encuadre:S.cm.pts.length?'cadena':'caminos',caminos:caminosCrudos(),cadena:S.cm.pts,
    yo:S.cmBusca&&S.cmBusca.ult||null,
    alTocar:function(ll){agregarPunto(ll,null)},alPunto:function(q){agregarPunto([q.lat,q.lng],q.f)}};
  if(tipo==='red'){
    var lugarAcceso=lugById(RED_ACCESO.lugar),puntoAcceso=RED_DATOS.puntos.find(function(p){return p.id===RED_ACCESO.punto});
    return {clave:'red'+RED_DATOS.puntos.length+'-'+RED_PISO,encuadre:'caminos',puntosRed:RED_DATOS.puntos.filter(function(p){return RED_PISO==='todos'||p.piso===+RED_PISO}),conexionesRed:RED_DATOS.conexiones,yo:GPS.pos,
    accesoPrevio:lugarAcceso&&puntoAcceso?[[lugarAcceso.lat,lugarAcceso.lng],[puntoAcceso.lat,puntoAcceso.lng]]:null,
    seleccionRed:RED_SELECCION,alPuntoRed:function(id){if(RED_CONECTAR)seleccionarPuntoConexion(id);else ACCIONES.editarpunto({dataset:{v:id}})}};
  }
  if(tipo==='punto')return {clave:'punto'+(RED_FORM.id||'nuevo')+(RED_UBICACION_ACTIVA?'gps':'')+'-'+RED_CENTRAR_PUNTO,encuadre:RED_FORM.lat!=null?'marca':RED_UBICACION_ACTIVA&&GPS.pos?'yo':'campus',puntosRed:RED_DATOS.puntos,
    marca:RED_FORM.lat!=null?[RED_FORM.lat,RED_FORM.lng]:null,yo:RED_UBICACION_ACTIVA?GPS.pos:null,alTocar:marcarPuntoRed,alMarca:marcarPuntoRed};
  if(tipo==='enlaceosm')return {clave:'enlaceosm'+RED_VINCULAR.id,encuadre:'marca',marca:[RED_VINCULAR.lat,RED_VINCULAR.lng],
    puntosRed:[RED_VINCULAR],segmentoSeleccionado:RED_SEGMENTO,alSegmentoOsm:seleccionarSegmentoOsm};
  if(tipo==='lugar')return {clave:'lugar'+(S.lf.id||0)+'-'+(S.lf.centrar||0),encuadre:S.lf.lat!=null?'marca':'campus',
    marca:S.lf.lat!=null?[S.lf.lat,S.lf.lng]:null,yo:S.lf.acc!=null?{lat:S.lf.lat,lng:S.lf.lng,acc:S.lf.acc}:null,
    alTocar:marcarLugar,alMarca:marcarLugar};
  return {clave:'campus'+todos.length,encuadre:todos.length>1?'lugares':'campus',lugares:marcadores(todos),yo:S.geo==='ok'?conRumbo(GPS.pos):null,
    alLugar:function(id){ACCIONES.pick({dataset:{v:id}})}};
}
function colocarMapa(){
  var h=$('#app .lhueco');
  if(!h){MAPA.quitar();return}
  if(!MAPA.disponible()){h.innerHTML='<p class="sinmapa">'+ic('wifi-off')+'El mapa necesita internet para cargarse.</p>';return}
  MAPA.colocar(h,cfgMapa(h.dataset.mapa));
}
// Marcar el punto de un lugar en el formulario (toque o arrastre): deja de valer la precisión del GPS.
function marcarLugar(ll){S.lf.lat=+ll[0].toFixed(7);S.lf.lng=+ll[1].toFixed(7);S.lf.acc=null;render()}
function marcarPuntoRed(ll){if(!RED_FORM)return;if(!GEO.enCampus(ll)){aviso('Ese punto está fuera del campus.');return}RED_FORM.lat=+ll[0].toFixed(7);RED_FORM.lng=+ll[1].toFixed(7);render()}
// La lectura automática solo muestra el punto azul; únicamente el botón cambia la posición que se va a guardar.
function localizarPunto(usar){
  if(!RED_FORM||S.screen!=='puntoform')return;
  var formulario=RED_FORM,solicitud=++RED_GPS_SOLICITUD;
  if(!geoDisponible()){RED_GPS_ESTADO='La ubicación no está disponible. Toca el mapa para marcar el punto.';render();return}
  RED_GPS_ESTADO='Buscando tu ubicación…';render();
  navigator.geolocation.getCurrentPosition(function(pos){
    if(RED_FORM!==formulario||S.screen!=='puntoform'||solicitud!==RED_GPS_SOLICITUD)return;
    guardarFix(pos);RED_UBICACION_ACTIVA=true;
    RED_GPS_ESTADO='Punto azul: tu ubicación · precisión GPS ±'+GPS.pos.acc+' m.';
    if(usar){
      if(!GEO.enCampus([GPS.pos.lat,GPS.pos.lng])){RED_GPS_ESTADO='Tu ubicación está fuera del campus. Marca el punto en el mapa.';render();return}
      RED_FORM.lat=+GPS.pos.lat.toFixed(7);RED_FORM.lng=+GPS.pos.lng.toFixed(7);
      RED_CENTRAR_PUNTO++;
    }
    render();
  },function(){
    if(RED_FORM!==formulario||S.screen!=='puntoform'||solicitud!==RED_GPS_SOLICITUD)return;
    RED_UBICACION_ACTIVA=false;RED_GPS_ESTADO='No pudimos obtener tu ubicación. Revisa el permiso o toca el mapa.';render();
  },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
}

/*
 * Escena de la guía AR (simulada): un pasillo en perspectiva con la indicación del paso `s` (s.i):
 * flechas hacia delante, giro, escalera (con el piso al que se sube) o el pin de destino al fondo.
 */
function arSVG(s,oculto,cam,brujula){
  var T='#2FD6C3';
  function chev(y,sc,op){return '<path transform="translate(150 '+y+') scale('+sc+')" d="M-36 8L0 -14L36 8L36 20L0 -2L-36 20Z" fill="'+T+'" opacity="'+op+'"/>'}
  var g='';
  // Medido el 2026-11-17: opacidad .6 daba 2,84:1 sobre el suelo; .7 supera 3:1.
  // Con GPS y brújula (flechaBrujula) las flechas apuntan hacia donde sigue la ruta: girarFlecha() rota #ar-flecha sin repintar.
  if(brujula)g='<g transform="translate(45 57) scale(.7)"><g id="ar-flecha" transform="rotate(0 150 190)">'+chev(232,1.25,1)+chev(190,.9,.8)+chev(150,.6,.7)+'</g></g>';
  else if(s.i==='arrow-up')g=chev(232,1.25,1)+chev(190,.9,.8)+chev(158,.6,.7);
  else if(s.i==='turn-r')g='<path d="M150 238V196Q150 166 182 166H214" fill="none" stroke="'+T+'" stroke-width="16" stroke-linecap="round"/><polygon points="212,146 242,166 212,186" fill="'+T+'"/>';
  else if(s.i==='turn-l')g='<path d="M150 238V196Q150 166 118 166H86" fill="none" stroke="'+T+'" stroke-width="16" stroke-linecap="round"/><polygon points="88,146 58,166 88,186" fill="'+T+'"/>';
  else if(s.i==='stairs')g=
    '<rect x="55" y="205" width="190" height="30" rx="3" fill="#56677A"/><rect x="75" y="178" width="150" height="27" rx="3" fill="#4B5C6E"/>'+
    '<rect x="95" y="153" width="110" height="25" rx="3" fill="#41515F"/><rect x="115" y="131" width="70" height="22" rx="3" fill="#374652"/>'+
    (s.pf!=null?'<text x="150" y="64" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">'+piso(s.pf).toUpperCase()+'</text>':'')+
    '<path d="'+(s.up!==false?'M150 118V84M136 98l14-14 14 14':'M150 84V118M136 104l14 14 14-14')+'" fill="none" stroke="'+T+'" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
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
  var cam=vivo&&camEnVivo(), gps=vivo&&modoGPS(), bru=vivo&&flechaBrujula();
  // Etiqueta honesta de qué es real: cámara, GPS y brújula, o la simulación.
  var etq=gps?(cam?'Cámara en vivo · ':'')+(bru?'GPS y brújula':'GPS'):(cam?'Cámara en vivo · recorrido simulado':'Simulación de guía AR')+(bru?' · brújula':'');
  // En el móvil (pantalla completa) no van la etiqueta ni "Seguimiento activo": solo se avisa mientras ubica o si se pierde.
  // En iPhone la brújula pide permiso con un toque: si no llega, un botón lo ofrece (Safari no lo pregunta solo).
  var lleno=vivo&&!ESCRITORIO.matches;
  var pideBruj=lleno&&!bru&&S.track==='activo'&&window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission==='function';
  return '<div class="ar'+(cam?' cam':'')+'">'+arSVG(s,vivo&&S.track!=='activo',cam,bru)+
    (!(vivo&&S.track==='perdida')&&!lleno?'<span class="badge">'+etq+'</span>':'')+
    (bru&&S.track==='activo'?'<span class="giro" id="ar-giro" role="status"></span>':'')+
    (pideBruj?'<button class="btnbruj" data-a="brujula">'+ic('target')+'Activar brújula</button>':'')+
    (vivo&&S.track!=='perdida'&&!(lleno&&S.track==='activo')?'<span class="trk '+S.track+'" role="status">'+txt[S.track]+'</span>':'')+
    (vivo&&S.track==='perdida'?'<div class="lost" role="alert">'+ic('alert')+(gps?'<b>Perdimos tu ubicación</b><p>Sal a un lugar abierto y reintenta, o sigue con el mapa.</p>':'<b>Seguimiento simulado interrumpido</b><p>Reintenta la simulación o sigue con el mapa.</p>')+
      '<div class="two">'+btn('teal','reubicar','','Reintentar')+btn('soft','modo','plano','Ver en el mapa')+'</div></div>':'')+
    (vivo&&DEMO&&S.track==='activo'&&!lleno?'<button class="sim" data-a="perder">Simular pérdida</button>':'')+'</div>'+
    (lleno?'':'<span class="safe">'+ic('alert')+'Mira por dónde caminas</span>');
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
    return '<section class="screen">'+header('Iniciar sesión','entrada')+'<div class="form">'+
      (S.err?'<p id="login-error" class="err" role="alert">'+S.err+'</p>':'')+
      '<p class="note" style="margin:0">Entra con tu cuenta institucional de la UCAB. Los permisos de edición los asigna un administrador.</p>'+
      '<div class="foot"><button class="btn btn-or" data-a="entrargoogle">Continuar con Google</button></div></div></section>';
  },
  home:function(){
    var ph=rolVerificado()?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    // Lista agrupada al estilo de "Buzones" de Mail (decisión del usuario, 2026-11-18): icono lineal en un solo color, una línea,
    // número a la derecha y flecha. Los números son lo que verás al abrir cada lista (eventos: los de hoy, la pestaña por defecto).
    var cuantos={lugares:LUGARES.length,profesores:visibles('profesores').length,atencion:ATENCION.length,
      eventos:EVENTOS.filter(function(e){return enRango(e,'hoy')}).length};
    function filaDe(k){var g=GRUPOS[k];return filaGrupo('open',k,g[2],g[0],k==='eventos'?(cuantos[k]?cuantos[k]+' hoy':''):cuantos[k])}
    var claves=Object.keys(GRUPOS).filter(function(k){return !GRUPOS[k][5]||rolVerificado()});
    var principal=claves.filter(function(k){return k!=='atencion'}).map(filaDe).join('');
    // Ubicación y Mis eventos son filas del menú, no pestañas: la barra inferior es el único nivel global (Tabla III).
    var personal=esPersonal()?'<h3 class="sec">Para profesores y personal</h3><div class="grp">'+
      filaGrupo('to','gestlugares','building','Lugares del campus',LUGARES.length+ATENCION.length)+
      filaGrupo('to','ubicacion','pin','Ubicación',locActiva()?'Activa':'Pausada')+
      filaGrupo('to','miseventos','calendar','Mis eventos',EVENTOS.filter(function(e){return e.by===S.user.u}).length)+
      (S.user.rol==='administrador'?filaMenu('usuarios','','users','Administrar usuarios'):'')+'</div>':'';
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
  usuarios:function(){
    var lista=S.usuarios;
    return '<section class="screen">'+header('Administrar usuarios','home')+'<div class="body">'+
      '<p class="note">Aparecen las cuentas institucionales que iniciaron sesión. Verifica el rol de cada persona antes de asignarlo.</p>'+
      (!lista?'<p>Cargando usuarios…</p>':lista.map(function(u){
        var propio=u.usuario_id===S.user.u, rol=u.rol||'pendiente';
        return '<div class="grp" style="padding:12px;margin-bottom:12px"><b>'+esc(u.nombre||u.email)+'</b><p class="note">'+esc(u.email)+' · '+esc(rol==='pendiente'?'Sin verificar':ROLES[rol][0])+'</p>'+
          (propio?'<small>Tu cuenta de administrador</small>':
            '<div class="two"><button class="btn btn-soft" data-a="rolusuario" data-v="'+esc(u.usuario_id)+'" data-rol="estudiante">Estudiante</button>'+
            '<button class="btn btn-soft" data-a="rolusuario" data-v="'+esc(u.usuario_id)+'" data-rol="personal">Profesor o personal</button></div>'+
            '<button class="btn btn-soft" data-a="rolusuario" data-v="'+esc(u.usuario_id)+'" data-rol="administrador">Administrador</button>'+
            (rol==='personal'?'<div class="two"><button class="btn btn-soft" data-a="permusuario" data-v="'+esc(u.usuario_id)+'" data-perm="editar_lugares">'+(u.editar_lugares?'Quitar':'Permitir')+' lugares</button>'+
            '<button class="btn btn-soft" data-a="permusuario" data-v="'+esc(u.usuario_id)+'" data-perm="editar_caminos">'+(u.editar_caminos?'Quitar':'Permitir')+' caminos</button></div>':''))+'</div>';
      }).join(''))+'</div>'+tabsBar('home')+'</section>';
  },
  mapa:function(){
    var hay=LUGARES.length+ATENCION.length;
    return '<section class="screen">'+titleHeader('Mapa')+mapBox('campus')+
      '<p class="note">'+(hay?'Toca un lugar del mapa para ir, o búscalo por su nombre.':'Campus UCAB Guayana. Aún no hay lugares cargados'+(esPersonal()?': agrégalos en Inicio › Lugares del campus.':'.'))+'</p>'+
      (hay?'<div class="foot"><button class="btn btn-or" data-a="open" data-v="lugares" data-focus="1">Buscar un lugar</button></div>':'')+tabsBar('mapa')+'</section>';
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
      '<div class="perm"><span class="checkc">'+ic('pin')+'</span><h2>Permitir ubicación</h2><p>Pathnode usa el GPS de tu teléfono para saber desde dónde sales y seguirte por la ruta. Tu ubicación no sale de tu teléfono.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitir">Permitir mientras uso la app</button><button class="btn btn-soft" data-a="rechazar">Ahora no</button></div></section>';
  },
  permisonegado:function(){
    // Si el navegador ya la bloqueó, Reintentar vuelve aquí: hay que permitirla en los permisos del sitio del navegador.
    return estadoPantalla(atrasFicha(),'pin','Ubicación desactivada','Sin tu ubicación no sabemos dónde empezar. Permítela (si el navegador la bloqueó, en los permisos del sitio) o elige una entrada, un lugar o un punto del mapa.',
      btn('or','permitir','','Reintentar')+btn('soft','otroinicio','','Elegir otro punto de inicio'),'warn');
  },
  // Punto de partida: muestra el destino arriba (H7). "Mi ubicación exacta" solo se marca con el permiso dado.
  partida:function(){
    var ol=S.olugar&&lugById(S.olugar);
    return '<section class="screen">'+header('Punto de partida',atrasFicha())+'<p class="eb">Tu destino</p>'+destCard(S.place)+'<div class="body">'+
      '<div class="map mini">'+'<div class="lhueco" data-mapa="partida"></div></div>'+
      '<h3 class="sec">Selecciona tu punto de inicio</h3><div class="opts" role="radiogroup" aria-label="Punto de inicio">'+
      opcion('sel','aqui',S.sel,'target','Mi ubicación exacta',S.geo==='ok'?(GPS.pos&&!gpsEnCampus()?'Estás fuera del campus':'Con el GPS de tu teléfono'):'Permiso desactivado · toca para activarlo')+
      ENTRADAS.filter(function(p){return p.id!==S.place.id}).map(function(p){return opcion('sel','e'+p.id,S.sel,'door',esc(p.n),esc(p.b))}).join('')+
      opcion('sel','mapa',S.sel,'pin','Marcar en el mapa',S.omapa?'Punto marcado · toca el mapa para moverlo':'Toca el mapa donde estás')+
      opcion('sel','lugar',S.sel,'map','Elegir un lugar',ol?esc(ol.n):'Busca un salón u oficina')+'</div></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="inicio">Confirmar inicio</button></div></section>';
  },
  elegirlugar:function(){
    return '<section class="screen">'+header('Elegir lugar de inicio','partida')+
      '<label class="search">'+ic('search')+'<input id="qp" type="text" autocomplete="off" placeholder="Buscar un lugar" value="'+esc(S.qp)+'" aria-label="Buscar lugar de inicio"></label>'+
      '<div class="list" id="listp">'+listaPartida()+'</div><p class="sr-only" id="resultados" role="status"></p></section>';
  },
  // La guía avanza con GPS o simulación y espera confirmación en cada cambio de piso.
  /*
   * En el móvil la guía va a PANTALLA COMPLETA (pedido del usuario el 2026-12-02): la cámara o el mapa de fondo y encima
   * solo lo que sirve al caminar: arriba Atrás / Guía AR-Mapa / Terminar y la indicación; abajo destino, metros y minutos.
   * Se quitaron (solo en el móvil) la barra de Pathnode, la nota de simulación, "Seguimiento activo", "Mira por dónde
   * caminas" y los puntos de pasos: saturaban la imagen. El escritorio sigue con el diseño de dos columnas (más abajo).
   */
  nav:function(){
    var p=S.place, s=S.steps[S.step]||S.steps[0], ar=modo()==='ar';
    if(ESCALERA_ESPERA)s={i:'stairs',t:(ESCALERA_ESPERA.sube?'Sube hasta ':'Baja hasta ')+(ESCALERA_ESPERA.piso?'el piso '+ESCALERA_ESPERA.piso:'la planta baja'),m:0,pf:ESCALERA_ESPERA.piso,up:ESCALERA_ESPERA.sube};
    var actual=pisoOrigen(), selectorPiso='<label class="control-piso"><span aria-hidden="true">'+(actual?'P'+actual:'PB')+'</span><select data-piso-nav aria-label="Piso actual">'+[0,1,2,3,4,5].map(function(f){return '<option value="'+f+'"'+(actual===f?' selected':'')+'>'+piso(f)+'</option>'}).join('')+'</select></label>';
    var confirmarEscalera=ESCALERA_ESPERA?btn('teal','confirmarpiso','','Ya estoy en el piso'):'';
    if(ESTADO_RUTA==='sin ruta')return '<section class="screen">'+header('Ruta no disponible','partida')+'<div class="body"><p role="status">'+(p.destinoEliminado?'El destino ya no está disponible. Elige otro destino.':s&&s.t==='Inicio no disponible'?'El lugar de inicio ya no está disponible. Elige otro inicio.':'No encontramos una red conectada para este recorrido. Puede faltar una puerta, escalera o conexión revisada.')+'</p><small class="note">Versión de la aplicación: 20261209-11</small>'+selectorPiso+mapBox('ruta')+(p.destinoEliminado?btn('soft','cambiardestino','','Elegir otro destino'):btn('soft','to','partida','Cambiar inicio','arrow-r'))+'</div></section>';
    var confirmarLlegada=!ESCALERA_ESPERA&&RUTA&&!RUTA.etapaEscalera&&!RUTA.soloExterior&&!RUTA.destinoIncompleto&&S.step===S.steps.length-1?btn('soft','arrive','','Ya llegué'):'';
    if(!ESCRITORIO.matches){
      var dist=RUTA?'<b><i id="sim-m">'+restante()+'</i> m</b><span>de ruta · <i id="sim-min">'+minutos(restante())+'</i> min</span>':'<b>…</b><span>calculando</span>';
      var prec=modoGPS()&&GPS.pos?'<small class="prec">GPS ±<i id="sim-acc">'+GPS.pos.acc+'</i> m</small>':'';
      return '<section class="screen nav full">'+(ar?arBox(s,true):mapBox('ruta'))+
        '<div class="sobre arriba">'+headerModo(atrasRuta(),'Volver','Guía paso a paso',true)+
          '<div class="inst" role="status" aria-live="polite">'+ic(s.i)+'<div><b>'+s.t+'</b><small id="sim-d">'+(ESCALERA_ESPERA?'':subPaso(S.step))+'</small><small id="aviso-gps">'+(modoGPS()&&GPS.pos&&GPS.pos.acc>25?'La ubicación es imprecisa. El avance está pausado.':'')+'</small><small id="aviso-piso">'+(AVISO_PISO?'La ruta no pasa por el piso seleccionado. Revisa el piso actual.':'')+'</small><small>'+(RUTA&&RUTA.soloExterior?'Solo recorrido exterior.':RUTA&&RUTA.destinoIncompleto?'Recorrido parcial; falta la conexión al destino.':'')+(RED_ESTADO!=='disponible'?' Datos locales; pueden estar desactualizados.':'')+'</small></div></div></div>'+selectorPiso+
        '<div class="sobre abajo"><div class="meta"><div class="t"><b>'+esc(siguienteEscalera()===null?p.n:'Escalera')+'</b>'+prec+'</div><div class="d">'+dist+'</div></div>'+confirmarEscalera+confirmarLlegada+'</div></section>';
    }
    var cab=headerModo(atrasRuta(),'Volver','Guía paso a paso',true);
    // Sin ruta todavía (esperando la primera lectura del GPS) no hay distancia: "0 m" parecía que ya había llegado.
    var banner='<div class="banner"><div class="t"><b>'+esc(siguienteEscalera()===null?p.n:'Escalera')+'</b><span>'+esc(ubic(p.b,p.f))+'</span></div>'+
      (RUTA?'<div class="d"><b><i id="sim-m">'+restante()+'</i> m</b><span>de ruta · <i id="sim-min">'+minutos(restante())+'</i> min</span></div>':
        '<div class="d"><b>…</b><span>calculando ruta</span></div>')+'</div>';
    // Qué es real en esta guía: el GPS (con su precisión) o la simulación del recorrido desde una partida elegida.
    var nota=(modoGPS()?(GPS.pos?'Siguiendo tu GPS · precisión ±<i id="sim-acc">'+GPS.pos.acc+'</i> m':'Buscando tu GPS…'):
      ar&&camEnVivo()?'Recorrido simulado desde '+esc(nombreOrigen())+' a ritmo de caminata.':'Simulación: el recorrido avanza automáticamente.')+(RUTA&&RUTA.soloExterior?' Solo recorrido exterior.':RUTA&&RUTA.destinoIncompleto?' Recorrido parcial; falta la conexión al destino.':' Recorrido por la red conectada.')+(RED_ESTADO!=='disponible'?' Los datos locales pueden estar desactualizados.':'');
    return '<section class="screen nav'+(ar?'':' np')+'">'+cab+'<p class="simulation-note">'+nota+'</p>'+selectorPiso+banner+(ar?arBox(s,true):mapBox('ruta'))+
      '<div class="inst" role="status" aria-live="polite">'+ic(s.i)+'<div><b>'+s.t+'</b><small id="sim-d">'+(ESCALERA_ESPERA?'':subPaso(S.step))+'</small><small id="aviso-gps">'+(modoGPS()&&GPS.pos&&GPS.pos.acc>25?'La ubicación es imprecisa. El avance está pausado.':'')+'</small><small id="aviso-piso">'+(AVISO_PISO?'La ruta no pasa por el piso seleccionado. Revisa el piso actual.':'')+'</small></div></div>'+
      '<div class="dots" role="img" aria-label="Indicación '+(S.step+1)+' de '+S.steps.length+'">'+S.steps.map(function(_,i){return '<i class="'+(i<=S.step?'on':'')+'"></i>'}).join('')+'</div>'+confirmarEscalera+confirmarLlegada+'</section>';
  },
  done:function(){
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>¡Llegaste!</h1>'+destCard(S.place)+
      (S.place.foto?'<img class="fotodest" src="'+esc(S.place.foto)+'" alt="Foto de '+esc(S.place.n)+'">':'')+
      (S.place.d?'<p class="note">'+esc(S.place.d)+'</p>':'')+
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
    return '<section class="screen">'+header('Ajustes y permisos',S.ajVuelta)+'<div class="body"><p class="note" style="margin:8px 0 12px">La cámara y la ubicación son reales: apagarlas aquí deja de usarlas en Pathnode (el permiso del navegador se cambia en los ajustes del sitio). La conexión es simulada.</p>'+
      '<div class="opts">'+interruptor('aj','geo','pin','Ubicación',est(S.geo),S.geo==='ok')+interruptor('aj','cam','camera','Cámara',est(S.cam),S.cam==='ok')+
      interruptor('aj','red','wifi','Conexión a internet',S.offline?'Sin conexión (simulada)':'Con conexión',!S.offline)+'</div></div>'+
      '<div class="foot">'+btn('or','ajlisto','','Listo')+'</div></section>';
  },

  /* ----- Profesores y personal: ubicación (Compartir y Configuración van en una sola pantalla) ----- */

  ubicacion:function(){
    var on=locActiva();
    return '<section class="screen">'+header('Ubicación','home')+'<div class="body">'+estadoUbic()+
      '<p class="note">Simulación local: no se envía tu ubicación; los estudiantes de este dispositivo ven el lugar que elijas.</p>'+
      '<h3 class="sec">Dónde estás</h3><label class="dur">'+ic('building')+'<select data-loc="l" aria-label="Dónde estás"><option value="0">Elige un lugar…</option>'+
      LUGARES.concat(ATENCION).map(function(p){return '<option value="'+p.id+'"'+(+S.loc.l===p.id?' selected':'')+'>'+esc(p.n)+'</option>'}).join('')+'</select></label>'+
      '<h3 class="sec">Qué compartes</h3><div class="opts" role="radiogroup" aria-label="Nivel de detalle">'+NIVELES.map(function(n){return opcion('nivel',n[0],S.loc.nivel,n[3],n[1],esc(n[2]))}).join('')+'</div>'+
      '<h3 class="sec">Durante</h3><label class="dur">'+ic('clock')+'<select data-loc="dur" aria-label="Duración">'+DURACIONES.map(function(d){return '<option value="'+d[0]+'"'+(S.loc.dur===d[0]?' selected':'')+'>'+d[1]+'</option>'}).join('')+'</select></label>'+
      '<p class="note" style="margin:10px 0 0">El estado es local y se apaga al terminar el tiempo; nadie recibe tu ubicación.</p></div>'+
      '<div class="foot">'+(on?btn('soft','apagar','','Detener ubicación'):btn('or','compartir','','Compartir ubicación'))+'</div>'+tabsBar('home')+'</section>';
  },

  /* ----- Profesores y personal: eventos ----- */

  miseventos:function(){
    var l=EVENTOS.filter(function(e){return S.user&&e.by===S.user.u&&enRango(e,S.mtab)}).sort(porFecha);
    var borradores=borradoresEvento();
    return '<section class="screen">'+header('Mis eventos','home')+seg('mtab',S.mtab,[['todos','Todos'],['hoy','Hoy'],['semana','Esta semana']])+
      '<div class="list fabpad">'+(Object.keys(borradores).length?'<h3 class="sec">Borradores en este dispositivo</h3>'+Object.keys(borradores).map(function(k){return '<button class="li" data-a="recuperarev" data-v="'+esc(k)+'"><span class="tx"><b>'+esc(borradores[k].ed.n||'Evento sin nombre')+'</b><small>Sin publicar · Continuar editando</small></span>'+ic('chev-r')+'</button>'}).join(''):'')+
      (l.length?l.map(filaEvento).join(''):sinResultados('No hay eventos aquí. Crea el primero.',['nuevo','Crear evento']))+'</div>'+
      '<button class="fab" data-a="nuevo">'+ic('plus')+'Crear evento</button>'+tabsBar('home')+'</section>';
  },
  crear:function(){
    var e=S.ed, existente=!!e.id&&!(S.edClave||'').startsWith('nuevo-');
    return '<section class="screen">'+header(existente?'Editar evento':'Crear evento','miseventos')+'<form class="form" data-f="evento">'+
      seg('tipo',e.t,TIPOS)+'<p class="required-note">* Campos obligatorios</p>'+
      campo('n','Nombre del evento',e.n,'data-ed="n" required placeholder="Escribe el nombre…"')+
      '<label class="fld"><span>Lugar <span aria-hidden="true">*</span></span><select name="l" data-ed="l" required><option value="">'+(LUGARES.length+ATENCION.length?'Selecciona un lugar…':'Primero carga lugares en Lugares del campus')+'</option>'+LUGARES.concat(ATENCION).map(function(p){return '<option value="'+p.id+'"'+(+e.l===p.id?' selected':'')+'>'+esc(p.n+' · '+piso(p.f))+'</option>'}).join('')+'</select></label>'+
      campo('fecha','Fecha',e.fecha,'data-ed="fecha" type="date" min="'+hoy()+'" required')+
      campo('h','Hora',e.h,'data-ed="h" type="time" required')+
      '<label class="fld"><span>Descripción (opcional)</span><textarea name="d" data-ed="d" rows="2" placeholder="Añade una descripción…">'+esc(e.d)+'</textarea></label>'+
      (e.err?'<p class="err" role="alert">'+e.err+'</p>':'')+
      // Eliminar vive aquí dentro, no en la lista (decisión 2026-11-11); type=button para que no envíe el formulario.
      '<div class="foot"><button class="btn btn-or" type="submit">'+(existente?'Guardar cambios':'Publicar evento')+'</button>'+
      (existente?'<button class="btn btn-soft danger" type="button" data-a="pedirborrar" data-v="'+e.id+'">Eliminar evento</button>':'')+'</div></form></section>';   // sin barra inferior: así todo cabe y no se sale del formulario por error
  },

  /* ----- Personal: cargar los lugares del campus (MVP 2026-12-02) ----- */

  // Lista y mapa de todos los lugares; lo que aún no está publicado lleva la marca "Sin publicar".
  gestlugares:function(){
    var todos=LUGARES.concat(ATENCION).sort(function(a,b){return a.n.localeCompare(b.n,'es')});
    var pend=todos.filter(function(p){return p.local}).length+Object.keys(cambiosLug()).filter(function(k){return cambiosLug()[k]===null}).length;
    return '<section class="screen">'+header('Lugares del campus','home')+'<div class="body">'+
      '<p class="note" style="margin:4px 0 8px">Crea cada lugar con tu GPS o tocando el mapa. Al guardar se publica para todos; si falla, el borrador queda en este dispositivo.'+(pend?' <b>'+pend+' cambio'+(pend===1?'':'s')+' sin publicar.</b>':'')+'</p>'+
      mapBox('admin','admin')+
      '<div class="acciones">'+btn('soft','abrirred','','Puntos y conexiones','arrow-r')+'</div>'+
      '<div class="two acciones">'+btn('soft','exportlug','','Exportar','arrow-r')+'<label class="btn btn-soft">Importar<input type="file" id="implug" accept="application/json,.json" hidden></label></div>'+
      '<div class="list fabpad">'+(todos.length?todos.map(function(p){
        return '<button class="li" data-a="editlug" data-v="'+p.id+'">'+(p.foto?'<img class="tl foto" src="'+esc(p.foto)+'" alt="">':'<span class="tl">'+ic(p.k)+'</span>')+
          '<span class="tx"><b>'+esc(p.n)+(p.local?' <span class="tag">Sin publicar</span>':'')+'</b><small>'+esc(CAT[p.c][0]+' · '+ubic(p.b,p.f))+'</small></span>'+ic('chev-r')+'</button>';
      }).join(''):sinResultados('Aún no hay lugares. Crea el primero.',['nuevolug','Nuevo lugar']))+'</div></div>'+
      '<button class="fab" data-a="nuevolug">'+ic('plus')+'Nuevo lugar</button>'+tabsBar('home')+'</section>';
  },
  // Formulario de un lugar: nombre, categoría, piso, ubicación (GPS o mapa), foto y descripción.
  lugarform:function(){
    var l=S.lf;
    var ubi=l.lat!=null?'<b>'+esc(GEO.zona([l.lat,l.lng]))+'</b><small>'+l.lat.toFixed(6)+', '+l.lng.toFixed(6)+(l.acc!=null?' · GPS ±'+l.acc+' m':' · marcado en el mapa')+'</small>':
      '<b>Sin ubicación</b><small>Usa tu ubicación o toca el mapa</small>';
    return '<section class="screen">'+header(l.id?'Editar lugar':'Nuevo lugar','gestlugares')+'<form class="form" data-f="lugar"><p class="required-note">* Campos obligatorios</p>'+
      campo('n','Nombre',l.n,'data-lf="n" required placeholder="Ej.: Biblioteca Central"')+
      '<label class="fld"><span>Categoría</span><select name="c" data-lf="c">'+Object.keys(CAT).map(function(k){return '<option value="'+k+'"'+(l.c===k?' selected':'')+'>'+CAT[k][0]+'</option>'}).join('')+'</select></label>'+
      '<label class="fld"><span>Piso</span><select name="f" data-lf="f">'+[0,1,2,3,4,5].map(function(f){return '<option value="'+f+'"'+(+l.f===f?' selected':'')+'>'+piso(f)+'</option>'}).join('')+'</select></label>'+
      '<div class="fld"><span>Ubicación <span aria-hidden="true">*</span></span><div class="ubilug" role="status">'+ic('pin')+'<span class="tx">'+ubi+'</span></div>'+
      '<button type="button" class="btn btn-teal" data-a="lfgps"'+(S.lfBusca?' disabled':'')+'>'+(S.lfBusca?'Buscando tu ubicación… '+(S.lfBusca.acc?'±'+S.lfBusca.acc+' m':''):'Usar mi ubicación actual')+'</button>'+
      '<div class="map lugar"><div class="lhueco" data-mapa="lugar"></div></div><small class="ayuda">Toca el mapa o arrastra el pin para ajustar. Usa la capa Satélite para ver los techos.</small></div>'+
      '<div class="fld"><span>Foto (opcional)</span>'+(l.foto?'<img class="fotoprev" src="'+esc(l.foto)+'" alt="Foto del lugar">':'')+
      '<div class="two"><label class="btn btn-soft">'+(l.foto?'Cambiar foto':'Tomar o elegir foto')+'<input type="file" id="lffoto" accept="image/*" hidden></label>'+
      (l.foto?'<button type="button" class="btn btn-soft" data-a="lfsinfoto">Quitar foto</button>':'')+'</div></div>'+
      '<label class="fld"><span>Descripción (opcional)</span><textarea name="d" data-lf="d" rows="2" placeholder="Ej.: entrada por el pasillo central">'+esc(l.d)+'</textarea></label>'+
      (l.err?'<p class="err" role="alert">'+l.err+'</p>':'')+
      '<div class="foot"><button class="btn btn-or" type="submit">'+(l.id?'Guardar cambios':'Guardar lugar')+'</button>'+
      (l.id?'<button class="btn btn-soft danger" type="button" data-a="pedirborrarlug" data-v="'+l.id+'">Eliminar lugar</button>':'')+'</div></form></section>';
  },

  /* ----- Personal: caminos interiores (puntos intermedios, 2026-12-03) ----- */

  gestred:function(){
    var puntos=RED_DATOS.puntos, conexiones=RED_DATOS.conexiones;
    var aislados=puntos.filter(function(p){return !conexiones.some(function(c){return c.estado==='verificada'&&(c.desde===p.id||c.hasta===p.id)})}).length;
    var puertasSinEnlace=puntos.filter(function(p){return p.tipo==='puerta'&&!RED_DATOS.enlaces.some(function(e){return e.punto===p.id&&e.estado==='verificada'&&e.mapa_version===window.PN_RED.versionMapa(window.PN_CAMPUS)})}).length;
    function edificio(p){var e=window.PN_CAMPUS.edificios.find(function(x){return GEO.dentro([p.lat,p.lng],x.p)});return e&&e.n||'Sin edificio identificado'}
    function nombre(id){var p=puntos.find(function(x){return x.id===id});return p?(p.tipo+' · '+piso(p.piso)+' · '+edificio(p)+' · '+id.slice(0,8)):id.slice(0,8)}
    var resumen={};puntos.forEach(function(p){var n=edificio(p),r=resumen[n]||(resumen[n]={total:0,aislados:0});r.total++;if(!conexiones.some(function(c){return c.estado==='verificada'&&(c.desde===p.id||c.hasta===p.id)}))r.aislados++});
    var lugaresRed=LUGARES.concat(ATENCION).filter(function(l){return !l.local}),accesos=RED_DATOS.accesos;
    var formAcceso=Array.isArray(accesos)?'<h2>Vincular lugar a la red</h2><p class="note">Elige un lugar y un punto del mismo piso; la línea naranja aparece en el mapa de arriba.</p>'+
      '<form class="form" data-f="accesolugar"><label class="fld"><span>Lugar</span><select name="lugar" data-acceso="lugar"><option value="">Selecciona un lugar</option>'+lugaresRed.map(function(l){return '<option value="'+l.id+'"'+(String(l.id)===RED_ACCESO.lugar?' selected':'')+'>'+esc(l.n+' · '+piso(l.f))+'</option>'}).join('')+'</select></label>'+
      '<label class="fld"><span>Punto de la red</span><select name="punto" data-acceso="punto"><option value="">Selecciona un punto</option>'+puntos.map(function(p){return '<option value="'+esc(p.id)+'"'+(p.id===RED_ACCESO.punto?' selected':'')+'>'+esc(nombre(p.id))+'</option>'}).join('')+'</select></label><button class="btn btn-soft" type="submit">Guardar acceso pendiente</button></form>':'';
    var origenConexion=RED_SELECCION.length===1&&puntos.find(function(p){return p.id===RED_SELECCION[0]});
    var sugeridos=origenConexion?puntos.filter(function(p){return p.id!==origenConexion.id&&!conexiones.some(function(c){return (c.desde===p.id&&c.hasta===origenConexion.id)||(c.hasta===p.id&&c.desde===origenConexion.id)})})
      .map(function(p){return {p:p,d:GEO.dist([p.lat,p.lng],[origenConexion.lat,origenConexion.lng])}})
      .filter(function(x){return x.d<=30}).sort(function(a,b){return a.d-b.d}).slice(0,5):[];
    return '<section class="screen">'+header('Puntos y conexiones','gestlugares')+'<div class="body">'+
      '<p class="note">Los puntos publicados se comparten con todos. Solo las conexiones revisadas podrán formar parte de la red. Estado: '+esc(RED_ESTADO)+'.</p>'+
      '<label class="fld"><span>Filtrar mapa por piso</span><select data-redfiltro><option value="todos">Todos los pisos</option>'+[0,1,2,3,4,5].map(function(f){return '<option value="'+f+'"'+(RED_PISO===String(f)?' selected':'')+'>'+piso(f)+'</option>'}).join('')+'</select></label>'+
      '<p class="note">'+aislados+' punto'+(aislados===1?'':'s')+' sin conexión verificada · '+puertasSinEnlace+' puerta'+(puertasSinEnlace===1?'':'s')+' sin enlace verificado con OSM.</p>'+
      '<details><summary>Estado por edificio</summary>'+Object.keys(resumen).sort().map(function(n){return '<p>'+esc(n)+': '+resumen[n].total+' puntos, '+resumen[n].aislados+' sin conexión verificada.</p>'}).join('')+'</details>'+
      mapBox('red','admin')+'<div class="acciones">'+btn('soft','nuevopunto','','Agregar punto','plus')+btn('soft','modoconectar','',RED_CONECTAR?'Terminar selección':'Conectar desde el mapa')+'</div>'+
      (RED_CONECTAR?'<p class="note">Toca dos puntos en el mapa o en la lista. Revisa que el tramo sea transitable; después podrás verificarlo. '+RED_SELECCION.length+' de 2 seleccionados.</p>'+
      (sugeridos.length?'<p class="note">Puntos cercanos para revisar:</p>'+sugeridos.map(function(x){return btn('soft','seleccionarpuntored',x.p.id,esc(nombre(x.p.id))+' · '+Math.round(x.d)+' m')}).join(''):'')+
      (RED_SELECCION.length===2?btn('soft','guardarconexionmapa','','Guardar conexión pendiente'):''):'')+
      formAcceso+
      '<div class="list">'+puntos.map(function(p){return '<button class="li" data-a="'+(RED_CONECTAR?'seleccionarpuntored':'editarpunto')+'" data-v="'+esc(p.id)+'"><span class="tx"><b>'+esc(nombre(p.id))+(RED_SELECCION.indexOf(p.id)>=0?' · seleccionado':'')+'</b><small>'+p.lat.toFixed(6)+', '+p.lng.toFixed(6)+'</small></span>'+ic('chev-r')+'</button>'}).join('')+'</div>'+
      (puntos.length>1?'<h2>Conectar puntos</h2><form class="form" data-f="conexionred"><label class="fld"><span>Desde</span><select name="desde">'+puntos.map(function(p){return '<option value="'+esc(p.id)+'">'+esc(nombre(p.id))+'</option>'}).join('')+'</select></label>'+
      '<label class="fld"><span>Hasta</span><select name="hasta">'+puntos.map(function(p){return '<option value="'+esc(p.id)+'">'+esc(nombre(p.id))+'</option>'}).join('')+'</select></label>'+
      '<label class="fld"><span>Tipo</span><select name="tipo"><option value="pasillo">Pasillo</option><option value="puerta">Puerta</option><option value="escalera">Escalera</option></select></label><button class="btn btn-soft" type="submit">Guardar conexión pendiente</button></form>':'')+
      '<h2>Conexiones</h2><div class="list fabpad">'+(conexiones.length?conexiones.map(function(c){return '<div class="li red-item"><span class="tx"><b>'+esc(nombre(c.desde)+' → '+nombre(c.hasta))+'</b><small>'+esc(c.tipo+' · '+c.estado)+'</small></span>'+
      (c.estado!=='verificada'?'<button class="btn btn-soft" data-a="verificarconexion" data-v="'+esc(c.id)+'">Marcar verificada</button>':'<button class="btn btn-soft" data-a="pendienteconexion" data-v="'+esc(c.id)+'">Retirar verificación</button>')+
      '<button class="btn btn-soft danger" data-a="borrarconexion" data-v="'+esc(c.id)+'">Eliminar</button></div>'}).join(''):'<p>No hay conexiones.</p>')+'</div>'+
      '<h2>Enlaces con OSM</h2><div class="list fabpad">'+(RED_DATOS.enlaces.length?RED_DATOS.enlaces.map(function(e){return '<div class="li red-item"><span class="tx"><b>'+esc(nombre(e.punto))+'</b><small>'+esc(e.estado+(e.mapa_version!==window.PN_RED.versionMapa(window.PN_CAMPUS)?' · mapa cambiado, necesita revisión':''))+'</small></span>'+
      (e.estado!=='verificada'?'<button class="btn btn-soft" data-a="verificarenlace" data-v="'+esc(e.id)+'">Marcar verificado</button>':'<button class="btn btn-soft" data-a="pendienteenlace" data-v="'+esc(e.id)+'">Retirar verificación</button>')+
      '<button class="btn btn-soft danger" data-a="borrarenlace" data-v="'+esc(e.id)+'">Eliminar</button></div>'}).join(''):'<p>No hay enlaces.</p>')+'</div>'+
      '<h2>Accesos a lugares</h2>'+(Array.isArray(accesos)?
      '<div class="list">'+(accesos.length?accesos.map(function(a){var l=lugById(a.lugar);return '<div class="li red-item"><span class="tx"><b>'+esc((l?l.n:'Lugar no disponible')+' → '+nombre(a.punto))+'</b><small>'+esc(a.estado)+'</small></span>'+
      (a.estado==='verificada'?'<button class="btn btn-soft" data-a="pendienteacceso" data-v="'+esc(a.id)+'">Retirar verificación</button>':'<button class="btn btn-soft" data-a="verificaracceso" data-v="'+esc(a.id)+'">Marcar verificado</button>')+
      '<button class="btn btn-soft danger" data-a="borraracceso" data-v="'+esc(a.id)+'">Eliminar</button></div>'}).join(''):'<p>No hay accesos registrados.</p>')+'</div>':
      '<p class="note">La base todavía no admite accesos verificados a lugares.</p>')+'</div>'+tabsBar('home')+'</section>';
  },
  puntoform:function(){
    var p=RED_FORM;
    return '<section class="screen">'+header(p.id?'Editar punto':'Agregar punto','gestred')+'<form class="form" data-f="puntored">'+
      '<p class="note">Confirma la posición, el piso y el tipo antes de guardar. Mover un punto deja sus conexiones pendientes de revisión.</p>'+
      '<button class="btn btn-soft" type="button" data-a="puntogps">Usar mi ubicación como punto</button><small id="punto-gps-estado" class="ayuda" role="status">'+esc(RED_GPS_ESTADO||(S.geo==='no'?'Activa la ubicación o marca el punto en el mapa.':'El punto azul muestra tu ubicación actual.'))+'</small>'+mapBox('punto','lugar')+
      '<small class="ayuda">Toca el mapa o arrastra la marca para corregir la posición.'+(p.lat!=null?' '+p.lat+', '+p.lng:'')+'</small>'+
      '<label class="fld"><span>Piso</span><select data-redform="piso">'+[0,1,2,3,4,5].map(function(f){return '<option value="'+f+'"'+(p.piso===f?' selected':'')+'>'+piso(f)+'</option>'}).join('')+'</select></label>'+
      '<label class="fld"><span>Tipo</span><select data-redform="tipo">'+[['paso','Punto de paso'],['puerta','Puerta'],['escalera','Escalera']].map(function(t){return '<option value="'+t[0]+'"'+(p.tipo===t[0]?' selected':'')+'>'+t[1]+'</option>'}).join('')+'</select></label>'+
      (p.err?'<p class="err" role="alert">'+esc(p.err)+'</p>':'')+'<div class="foot"><button class="btn btn-or" type="submit">Guardar punto</button>'+
      (p.id&&p.tipo==='puerta'&&p.piso===0?'<button class="btn btn-soft" type="button" data-a="vincularosm">Vincular con OSM</button>':'')+
      (p.id?'<button class="btn btn-soft danger" type="button" data-a="borrarpunto">Eliminar punto</button>':'')+'</div></form></section>';
  },
  enlaceosm:function(){return '<section class="screen">'+header('Vincular con OSM','gestred')+'<div class="body"><p class="note">Toca el tramo azul que llega a esta puerta. La línea naranja muestra el acceso propuesto; comprueba que se puede caminar por él.</p>'+mapBox('enlaceosm','admin')+
    (RED_SEGMENTO?'<p class="note">El enlace quedará pendiente hasta revisarlo en el campus.</p>'+btn('soft','guardarenlaceosm','','Guardar enlace pendiente'):'')+'</div></section>'},
  // Mapa y lista de los caminos; tocar uno (en el mapa o la lista) ofrece eliminarlo.
  gestcaminos:function(){
    var cs=caminosCrudos(), borr=Object.keys(cambiosCam()).filter(function(k){return cambiosCam()[k]===null}).length;
    var pend=cs.filter(function(c){return c.local}).length+borr;
    return '<section class="screen">'+header('Caminos interiores','gestlugares')+'<div class="body">'+
      '<p class="note" style="margin:4px 0 8px">Marca por dónde se camina dentro de los edificios: puertas, pasillos y escaleras. '+
      'Las rutas los usan cuando son el camino más corto. Al guardar se publican para todos; si falla, el borrador queda en este dispositivo.'+
      (pend?' <b>'+pend+' cambio'+(pend===1?'':'s')+' sin publicar.</b>':'')+'</p>'+
      mapBox('caminos','admin')+
      '<div class="two acciones">'+btn('soft','exportcam','','Exportar','arrow-r')+'<label class="btn btn-soft">Importar<input type="file" id="impcam" accept="application/json,.json" hidden></label></div>'+
      '<div class="list fabpad">'+(cs.length?cs.map(function(c){
        return '<button class="li" data-a="vercamino" data-v="'+c.id+'"><span class="tl">'+ic('route')+'</span>'+
          '<span class="tx"><b>'+esc(c.n||'Camino')+(c.local?' <span class="tag">Sin publicar</span>':'')+'</b><small>'+esc(resumenCamino(c))+'</small></span>'+ic('chev-r')+'</button>';
      }).join(''):sinResultados('Aún no hay caminos interiores. Marca el primero desde la puerta de un edificio.',['nuevocamino','Marcar camino']))+'</div></div>'+
      '<button class="fab" data-a="nuevocamino">'+ic('plus')+'Marcar camino</button>'+tabsBar('home')+'</section>';
  },
  // Marcar un camino: cada punto se une al anterior. GPS ("Agregar punto aquí") o toque en el mapa.
  marcarcamino:function(){
    var c=S.cm, n=c.pts.length, u=c.pts[n-1];
    var estado=n?'<b>'+n+' punto'+(n===1?'':'s')+'</b><small>Último: '+esc(GEO.zona([u.lat,u.lng]))+' · '+piso(u.f)+(u.t==='puerta'?' · puerta':'')+'</small>':
      '<b>Sin puntos</b><small>Empieza afuera, en la puerta del edificio</small>';
    var buscando=S.cmBusca&&S.cmBusca.activo;
    return '<section class="screen">'+header('Marcar camino','gestcaminos')+'<form class="form" data-f="camino">'+
      '<div class="ubilug" role="status">'+ic('route')+'<span class="tx">'+estado+'</span></div>'+
      '<label class="fld"><span>Piso del próximo punto</span><select data-cm="f">'+[0,1,2,3,4,5].map(function(f){return '<option value="'+f+'"'+(c.f===f?' selected':'')+'>'+piso(f)+'</option>'}).join('')+'</select>'+
      '<small class="ayuda">Escalera: marca el pie, cambia el piso y marca donde termina arriba.'+(PISO.on&&PISO.n!=null?' El barómetro dice: '+piso(PISO.n)+'.':'')+'</small></label>'+
      interruptor('cmpuerta','','door','El próximo punto es una puerta','Por las puertas de planta baja el camino se une a los de afuera',c.puerta)+
      '<button type="button" class="btn btn-teal" data-a="cmgps"'+(buscando?' disabled':'')+'>'+(buscando?'Buscando tu ubicación… '+(S.cmBusca.acc?'±'+S.cmBusca.acc+' m':''):'Agregar punto aquí')+'</button>'+
      '<div class="map lugar"><div class="lhueco" data-mapa="cadena"></div></div>'+
      '<small class="ayuda">Toca el mapa para agregar un punto (dentro de los edificios suele ser más exacto que el GPS). Toca un punto de otro camino para unirlo a él.</small>'+
      (n?'<button type="button" class="btn btn-soft" data-a="cmdeshacer">Deshacer último punto</button>':'')+
      campo('n','Nombre del camino',c.n,'data-cm="n" placeholder="Ej.: Biblioteca: puerta a sala del piso 2"')+
      (c.err?'<p class="err" role="alert">'+c.err+'</p>':'')+
      '<div class="foot"><button class="btn btn-or" type="submit">Guardar camino</button></div></form></section>';
  }
};
// "3 puntos · Planta baja a Piso 2 · 1 puerta" para la lista de caminos.
function resumenCamino(c){
  var fs=c.pts.map(function(q){return +q.f||0}), mn=Math.min.apply(null,fs), mx=Math.max.apply(null,fs);
  var pu=c.pts.filter(function(q){return q.t==='puerta'}).length;
  return c.pts.length+' puntos · '+(mn===mx?piso(mn):piso(mn)+' a '+piso(mx))+(pu?' · '+pu+' puerta'+(pu===1?'':'s'):'');
}
/*
 * Agrega un punto al camino que se marca. `f` viene de un punto existente que se tocó (unir caminos): entonces el punto
 * toma su piso y sus coordenadas exactas, y geo.js los funde en un solo nodo (FUNDIR). Si no, va en el piso elegido.
 */
function agregarPunto(ll,f){
  var c=S.cm;if(!c)return;
  if(!GEO.enCampus(ll)){aviso('Ese punto está fuera del campus.');return}
  var q={lat:+ll[0].toFixed(7),lng:+ll[1].toFixed(7),f:f!=null?f:c.f}, u=c.pts[c.pts.length-1];
  if(u&&u.f===q.f&&GEO.dist([u.lat,u.lng],ll)<1.5){aviso('Ese punto ya está marcado: muévete un poco o toca más lejos.');return}
  if(c.puerta){q.t='puerta';c.puerta=false}
  if(f!=null)c.f=f;
  c.pts.push(q);c.err='';render();
}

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
  else if(m.t==='borrarlug'){
    var lg=lugById(m.id);if(!lg)return '';
    c='<h2 id="mt">¿Eliminar este lugar?</h2><p><b>'+esc(lg.n)+'</b> dejará de verse en las listas y en el mapa de este dispositivo.</p>'+
      btn('soft danger','borrarlugok','','Eliminar lugar')+btn('soft','cerrarmodal','','Cancelar');
  }
  else if(m.t==='borrarcam'){
    var cam=caminosCrudos().find(function(x){return +x.id===m.id});if(!cam)return '';
    c='<h2 id="mt">¿Eliminar este camino?</h2><p><b>'+esc(cam.n)+'</b> dejará de usarse en este dispositivo.</p>'+
      btn('soft danger','borrarcamok','','Eliminar camino')+btn('soft','cerrarmodal','','Cancelar');
  }
  else{
    var e=EVENTOS.filter(function(x){return x.id===m.id})[0];
    if(!e)return '';
    c='<h2 id="mt">¿Eliminar este evento?</h2><p><b>'+esc(e.n)+'</b> dejará de verse en la agenda. Podrás deshacerlo mientras permanezcas en la lista.</p>'+
      btn('soft danger','borrarok','','Eliminar evento')+btn('soft','cerrarmodal','','Cancelar');
  }
  return '<div class="scrim" data-a="cerrarmodal"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mt">'+c+'</div>';
}

// Profundidad en el flujo: más profunda entra por la derecha (.fwd), menos profunda por la izquierda (.rev).
var PROFUNDIDAD={entrada:1,login:2,home:3,mapa:3,recientes:3,perfil:4,lista:4,ubicacion:4,miseventos:4,usuarios:4,ayuda:5,ajustes:6,
  ficha:5,sinpermiso:5,crear:5,permiso:6,permisonegado:6,partida:7,elegirlugar:8,nav:10,done:11,
  tutorial:11,permisocam:11,camaranegada:11,offline:11,gestlugares:4,lugarform:5,gestcaminos:5,marcarcamino:6,gestred:5,puntoform:6,enlaceosm:6};

var ultima='', focoModal=null, observadorAviso=null;
function render(){
  var vista=PANTALLAS[S.screen];
  var activo=document.activeElement, accion=activo&&activo.dataset&&activo.dataset.a;
  var valor=activo&&activo.dataset&&activo.dataset.v;
  var focoDeLectura=activo&&activo.matches('h1,h2,.screen');
  var mismoEstado=ultima===S.screen;
  // La gestión puede tener muchos puntos: al elegir extremos no debe volver al inicio de la lista.
  var pantallaAnterior=mismoEstado&&S.screen==='gestred'?$('#app .screen'):null;
  var cuerpoAnterior=pantallaAnterior&&pantallaAnterior.querySelector('.body');
  var desplazamiento=pantallaAnterior?{pantalla:pantallaAnterior.scrollTop,cuerpo:cuerpoAnterior?cuerpoAnterior.scrollTop:0}:null;
  var focoAcceso=activo&&activo.dataset&&activo.dataset.acceso;
  $('#app').classList.toggle('osc',S.screen==='nav');
  $('#app').classList.toggle('lleno',S.screen==='nav'&&!ESCRITORIO.matches);   // guía a pantalla completa: sin barra de Pathnode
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
  if(el&&desplazamiento){el.scrollTop=desplazamiento.pantalla;var cuerpo=el.querySelector('.body');if(cuerpo)cuerpo.scrollTop=desplazamiento.cuerpo}
  ultima=S.screen;
  colocarCam();
  colocarMapa();
  colocarGPS();
  if(S.screen==='lista'&&S._focus){var q=$('#q');if(q)q.focus();S._focus=false}
  if(mismoEstado&&focoAcceso){var control=$('[data-acceso="'+focoAcceso+'"]');if(control)control.focus({preventScroll:true})}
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
  if(scr==='usuarios'&&(!S.user||S.user.rol!=='administrador'))scr='sinpermiso';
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
// Cada cuenta conserva sus borradores por separado y cada formulario tiene su propia clave, incluso antes de publicarse.
function claveBorradoresEvento(){return S.user?'pn_borradores_eventos:'+S.user.u:null}
function borradoresEvento(){var k=claveBorradoresEvento(),d=k&&leer(k);return d&&typeof d==='object'&&!Array.isArray(d)?d:{}}
function guardarBorradorEvento(){
  var k=claveBorradoresEvento();if(!k||S.screen!=='crear'||!S.ed||!S.edClave||S.edAutor!==S.user.u)return;
  if(edKey(S.ed)===S.ed0){quitarBorradorEvento();return}
  var d=borradoresEvento();d[S.edClave]={ed:S.ed,ed0:S.ed0};
  if(!escribirOk(k,d))S.ed.err='No se pudo guardar el borrador en este dispositivo. Revisa el espacio disponible.';
}
function quitarBorradorEvento(){var k=claveBorradoresEvento();if(!k||!S.edClave||S.edAutor!==S.user.u)return;var d=borradoresEvento();delete d[S.edClave];escribir(k,d)}
function sinGuardar(){
  if(S.screen==='crear'&&S.ed&&S.ed0!=null)return edKey(S.ed)!==S.ed0;
  if(S.screen==='lugarform'&&S.lf&&S.lf0!=null)return lfKey(S.lf)!==S.lf0;
  if(S.screen==='marcarcamino'&&S.cm)return S.cm.pts.length>0||!!S.cm.n.trim();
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
  guardarBorradorEvento();
  try{sessionStorage.setItem(EST,JSON.stringify({screen:S.screen,group:S.group,from:S.from,query:S.query,cat:S.cat,
    ev:S.ev,place:S.place?S.place.id:0,geo:S.geo,cam:S.cam,sel:S.sel,olugar:S.olugar,origin:S.origin,qp:S.qp,modo:S.modo,
    pisoManual:PISO_MANUAL,origenConfirmado:ORIGEN_CONFIRMADO,vista:S.vista,pos:S.pos,recents:S.recents,tutVuelta:S.tutVuelta,viaPartida:S.viaPartida,retorno:S.retorno,ayVuelta:S.ayVuelta,pfVuelta:S.pfVuelta,
    offVuelta:S.offVuelta,ajVuelta:S.ajVuelta,loc:S.loc,mtab:S.mtab,ed:S.ed,ed0:S.ed0,edClave:S.edClave,edAutor:S.edAutor,omapa:S.omapa,
    // La foto del borrador puede pesar cientos de kB: no se repite en cada guardado (al recargar se pierde solo la foto sin guardar).
    lf:S.lf?Object.assign({},S.lf,{foto:S.lf.foto&&S.lf.foto.length>2000?'':S.lf.foto}):null,lf0:S.lf0,cm:S.cm}))}catch(e){}
}
// Pantalla a la que se puede ir de verdad con el estado actual: si falta lo que necesita (destino, borrador…), la más cercana.
function valida(scr){
  if(!PANTALLAS[scr])return 'home';
  if(SOLO_PERSONAL.indexOf(scr)>-1&&!esPersonal())return 'sinpermiso';
  if(scr==='usuarios'&&(!S.user||S.user.rol!=='administrador'))return 'sinpermiso';
  if(['ficha','permiso','permisonegado','partida','elegirlugar','nav','done'].indexOf(scr)>-1&&(!S.place||S.place.lat==null))return 'home';   // sin coordenadas Leaflet falla
  if(scr==='crear'&&!S.ed)return 'miseventos';
  if(scr==='lugarform'&&!S.lf)return 'gestlugares';
  if(scr==='marcarcamino'&&!S.cm)return 'gestcaminos';
  if(scr==='puntoform'&&!RED_FORM)return 'gestred';
  if(scr==='enlaceosm'&&!RED_VINCULAR)return 'gestred';
  if(scr==='offline')return S.offVuelta||'home';   // la acción pendiente no sobrevive: no se queda una pantalla sin salida
  return scr;
}
function restaurar(){
  var g;
  try{g=JSON.parse(sessionStorage.getItem(EST))}catch(e){g=null}
  if(!g)return;
  ['group','from','query','cat','ev','geo','cam','sel','olugar','origin','qp','modo','vista','recents','tutVuelta','viaPartida',
   'retorno','ayVuelta','pfVuelta','offVuelta','ajVuelta','loc','mtab','ed','ed0','edClave','edAutor','omapa','lf','lf0','cm'].forEach(function(k){if(g[k]!==undefined)S[k]=g[k]});
  PISO_MANUAL=Number.isInteger(g.pisoManual)?g.pisoManual:null;
  ORIGEN_CONFIRMADO=Array.isArray(g.origenConfirmado)&&g.origenConfirmado.length===2?g.origenConfirmado:null;
  S.place=g.place?byId(g.place)||null:null;
  if(S.loc.on&&Date.now()<S.loc.hasta)programar();else S.loc.on=false;
  if(S.place){buildSteps();S.pos=Math.min(Math.max(+g.pos||0,0),total());S.step=pasoEn(S.pos)}
  // El permiso de ubicación dado se recuerda en la pestaña, pero la lectura no: la primera de watchPosition rehace la ruta.
  if(S.place&&modoGPS())S.pos=0;
  if(SOLO_PERSONAL.indexOf(g.screen)>-1&&!S.user)pantallaAlAutenticar=g.screen;
  S.screen=valida(g.screen);
  if(S.cam==='ok')escucharBrujula();   // los oyentes no sobreviven a la recarga (antes solo los ponía permitircam)
  if(S.screen==='nav'){tEsperaGPS=Date.now();if(modo()==='ar')seguimiento();iniciarSim()}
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
function ruta(reemplazar){
  ultReintentoInterior=null;ESCALERA_ESPERA=null;ORIGEN_CONFIRMADO=null;PISO_MANUAL=null;
  buildSteps();S.pos=0;S.step=0;S.hold=4;S.esperaLleg=0;S.llego=false;ultRuta=Date.now();tEsperaGPS=Date.now();
  if(!ESCRITORIO.matches&&S.modo==='ar'&&(!leer(TUTO)||S.cam===null)){S.retorno='nav';S.tutVuelta=null;entrarAR(reemplazar);return}
  if(modo()==='ar')seguimiento();
  to('nav',reemplazar);
}
/*
 * Entrar a "Punto de partida". El permiso de ubicación se pide ANTES de esta pantalla (Tabla III, prioridad alta):
 * sin preguntar → pantalla de permiso; ya dado → directo a la ruta desde "Tu ubicación"; ya rechazado → parte una entrada
 * (no se insiste) y la opción explica cómo activarlo.
 */
function abrirPartida(){
  S.olugar=0;S.qp='';
  if(S.geo===null){to('permiso');return}
  // Con el permiso dado se sale de "Tu ubicación" sin pasar por "Punto de partida" (−1 toque); "Cambiar inicio" sigue en la ruta.
  // Si la última lectura dice que se está fuera del campus, se pide la partida (desde casa no hay ruta que valga).
  if(S.geo==='ok'&&!(GPS.pos&&!gpsEnCampus())){S.sel='aqui';S.origin={t:'aqui'};ruta();return}
  S.sel=selPorDefecto();
  to('partida');
}
// Partida marcada al entrar sin GPS: la primera entrada cargada, o marcar en el mapa.
function selPorDefecto(){return ENTRADAS.filter(function(p){return !S.place||p.id!==S.place.id}).length?'e'+ENTRADAS.filter(function(p){return !S.place||p.id!==S.place.id})[0].id:'mapa'}

/* ---------- Guía AR: tutorial → cámara → seguimiento ---------- */

/*
 * Pasa a la guía AR desde la navegación (S.retorno). Orden: tutorial la primera vez (se recuerda en TUTO) → permiso de
 * cámara (S.cam) → vista AR. Cada paso llama de nuevo a continuarAR() al terminar. Rechazar la cámara no bloquea la app:
 * siempre queda el mapa.
 */
function entrarAR(reemplazar){if(!leer(TUTO))to('tutorial',reemplazar);else continuarAR(reemplazar)}
function continuarAR(reemplazar){
  if(S.cam!=='ok'){to(S.cam==='no'?'camaranegada':'permisocam',reemplazar);return}
  S.modo='ar';pedirBrujula();   // en iPhone el permiso de brújula exige un toque: este es uno
  if(S.retorno==='nav')seguimiento();
  to(S.retorno,reemplazar);
}
// El seguimiento simulado tarda 1,6 s en "ubicarte"; después queda activo hasta que se pierde (Simular pérdida).
var tTrack=0;
// Con GPS no hay temporizador: lo activa la primera lectura (actualizarGuia); si no, vigilarGPS lo daba por perdido a los 2 s.
function seguimiento(){
  if(modoGPS()){clearTimeout(tTrack);S.track=gpsFresco()?'activo':'ubicando';return}
  S.track='ubicando';clearTimeout(tTrack);
  tTrack=setTimeout(function(){if(S.track==='ubicando'){S.track='activo';if(S.screen==='nav')render()}},1600);
}

/*
 * Cámara real de la guía AR (MVP 2026-12-02). Trampas:
 *   - getUserMedia solo existe en contexto seguro (https o localhost). Abierto con doble clic o por http en el teléfono no
 *     hay cámara: la guía cae al pasillo dibujado sin errores (camDisponible() falso).
 *   - render() reescribe #app entero en cada cambio de indicación; un <video> dentro del HTML se recrearía y parpadearía.
 *     Dos videos reutilizan el mismo stream y se vuelven a colocar en .ar: el fondo disimula el espacio libre
 *     y el video principal conserva el encuadre completo sin pedir acceso a otra cámara.
 *   - Fuera de la guía AR la cámara se apaga (privacidad y batería); al volver se pide otra vez el stream, que el
 *     navegador concede sin preguntar si el permiso del sitio ya está dado.
 *   - Si falla al encenderse sola (colocarCam), CAM.fallo evita reintentar en cada render; Reintentar o Ajustes lo limpian.
 */
var CAM={stream:null,video:null,relleno:null,pidiendo:false,fallo:false};
function camDisponible(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)}
function camEnVivo(){return !!CAM.stream}
// ok() con el stream listo; fallo('negada') si la persona o el navegador la bloquean, fallo('error') si no hay cámara o está ocupada.
function encenderCam(ok,fallo){
  if(CAM.stream){ok();return}
  if(!camDisponible()){fallo('error');return}
  CAM.pidiendo=true;
  // Se prefiere 9:16 y se pide evitar el recorte digital; ambos valores son opcionales para cada navegador.
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},aspectRatio:{ideal:9/16},resizeMode:{ideal:'none'}},audio:false}).then(function(st){
    CAM.pidiendo=false;CAM.fallo=false;CAM.stream=st;
    if(!CAM.video){
      CAM.video=document.createElement('video');CAM.video.className='camfondo';
      CAM.relleno=document.createElement('video');CAM.relleno.className='camrelleno';
      [CAM.video,CAM.relleno].forEach(function(v){v.muted=true;v.setAttribute('playsinline','');v.setAttribute('aria-hidden','true')});
    }
    CAM.video.srcObject=st;CAM.relleno.srcObject=st;ok();
  },function(e){
    CAM.pidiendo=false;
    fallo(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'negada':'error');
  });
}
function apagarCam(){
  if(CAM.stream){CAM.stream.getTracks().forEach(function(t){t.stop()});CAM.stream=null}
  [CAM.video,CAM.relleno].forEach(function(v){if(v){v.srcObject=null;if(v.parentNode)v.parentNode.removeChild(v)}})
}
// Se llama al final de cada render(): mete el video en la caja AR de la guía, o apaga la cámara si ya no se ve.
function colocarCam(){
  var box=S.screen==='nav'&&modo()==='ar'?$('#app .ar'):null;
  if(!box){apagarCam();return}
  if(CAM.stream){
    box.insertBefore(CAM.video,box.firstChild);box.insertBefore(CAM.relleno,box.firstChild);
    [CAM.relleno,CAM.video].forEach(function(v){var p=v.play();if(p&&p.catch)p.catch(function(){})});
  }else if(S.cam==='ok'&&camDisponible()&&!CAM.pidiendo&&!CAM.fallo){
    // Se volvió a la guía (o se recargó la página) con el permiso ya dado: se enciende sola y se repinta con el video.
    encenderCam(function(){if(S.screen==='nav')render()},function(){CAM.fallo=true});
  }
}

/* ---------- Eventos: un solo listener, una acción por data-a ---------- */

// t = el botón pulsado (t.dataset.v es su valor, t.dataset.focus pide enfocar el buscador).
var ACCIONES={
  confirmarpiso:function(){confirmarPiso()},
  to:function(t){to(t.dataset.v)},
  tab:function(t){to(t.dataset.v)},

  // Sesión: el rol sale de la cuenta (ver FORMULARIOS.login). Se recuerda hasta cerrar sesión (H8).
  visitante:function(){S.user=null;S.recordada=true;escribir(SESION,{visitante:true});to('home',true)},
  login:function(){S.err='';S.lu='';to('login')},
  entrargoogle:function(){if(!SERVICIO||!SERVICIO.disponible()){aviso('No se pudo cargar el inicio de sesión. Revisa tu conexión.');return}SERVICIO.entrar().catch(function(e){aviso(errorServicio(e))})},
  sesion:function(){if(SERVICIO&&SERVICIO.disponible())SERVICIO.salir().catch(function(e){aviso(errorServicio(e))});S.user=null;S.recordada=false;escribir(SESION,null);to('entrada')},
  usuarios:async function(){
    if(!S.user||S.user.rol!=='administrador'){to('sinpermiso');return}
    S.usuarios=null;to('usuarios');
    try{S.usuarios=await SERVICIO.usuarios();if(S.screen==='usuarios')render()}
    catch(e){if(S.screen==='usuarios'){S.usuarios=[];aviso('No se pudieron cargar los usuarios. Revisa la conexión.')}}
  },
  rolusuario:async function(t){
    if(!S.user||S.user.rol!=='administrador'||t.dataset.v===S.user.u)return;
    var u=(S.usuarios||[]).find(function(x){return x.usuario_id===t.dataset.v}),rol=t.dataset.rol;
    if(!u||['estudiante','personal','administrador'].indexOf(rol)<0)return;
    var p={usuario_id:u.usuario_id,rol:rol,editar_lugares:rol==='personal'&&!!u.editar_lugares,editar_caminos:rol==='personal'&&!!u.editar_caminos};
    try{await SERVICIO.guardarPerfil(p);S.usuarios=await SERVICIO.usuarios();render();aviso('Rol actualizado.')}
    catch(e){aviso('No se pudo actualizar el rol. Revisa la conexión.')}
  },
  permusuario:async function(t){
    if(!S.user||S.user.rol!=='administrador')return;
    var u=(S.usuarios||[]).find(function(x){return x.usuario_id===t.dataset.v}),k=t.dataset.perm;
    if(!u||u.rol!=='personal'||['editar_lugares','editar_caminos'].indexOf(k)<0)return;
    var p={usuario_id:u.usuario_id,rol:u.rol,editar_lugares:!!u.editar_lugares,editar_caminos:!!u.editar_caminos};p[k]=!p[k];
    try{await SERVICIO.guardarPerfil(p);S.usuarios=await SERVICIO.usuarios();render();aviso('Permiso actualizado.')}
    catch(e){aviso('No se pudo actualizar el permiso. Revisa la conexión.')}
  },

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
    // Encender la ubicación la pide de verdad al navegador (solo queda encendida si la concede).
    if(v==='geo'&&S.geo!=='ok'){pedirUbicacion(function(){S.geo='ok';render()},function(r){S.geo='no';render();aviso(r==='negada'?'El navegador bloqueó la ubicación: permítela en los ajustes del sitio.':'No pudimos obtener tu ubicación.')});return}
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
    if(p.nav===false||p.lat==null)return;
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
      if(GPS.pos&&!gpsEnCampus()){aviso('Estás fuera del campus: elige una entrada, un lugar o marca un punto en el mapa.');return}
      S.origin={t:'aqui'};
    }else if(S.sel==='lugar'){
      if(!lugById(S.olugar)){aviso('Elige el lugar desde donde sales.');return}
      S.origin={t:'lugar',id:S.olugar};
    }else if(S.sel==='mapa'){
      if(!S.omapa){aviso('Toca el mapa para marcar desde dónde sales.');return}
      S.origin={t:'mapa',ll:S.omapa};
    }else{
      if(!lugById(+String(S.sel).slice(1))){S.sel=selPorDefecto();aviso('Esa entrada ya no existe: elige otra partida.');render();return}
      S.origin={t:'lugar',id:+String(S.sel).slice(1)};
    }
    ruta();
  },
  // Permiso de ubicación REAL (2026-12-02): pide una lectura al navegador. Dentro del campus se sale desde ahí; fuera, o si
  // no hay lectura, se elige la partida. Reemplazan la pantalla de permiso en el historial: Atrás no vuelve a preguntar.
  permitir:function(){
    S.olugar=0;S.qp='';
    pedirUbicacion(function(){
      S.geo='ok';
      if(gpsEnCampus()){S.sel='aqui';S.origin={t:'aqui'};ruta(true);return}
      S.sel=selPorDefecto();to('partida',true);aviso('Estás fuera del campus: elige desde dónde sales.');
    },function(r){
      if(r==='negada'){S.geo='no';S.sel=selPorDefecto();to(S.screen==='permisonegado'?'permisonegado':'partida',true);return}
      S.sel=selPorDefecto();to('partida',true);aviso('No pudimos obtener tu ubicación. Elige desde dónde sales.');
    });
  },
  // "Ahora no" va directo a elegir una entrada (la pantalla de error solo sale al tocar "Mi ubicación exacta").
  rechazar:function(){S.geo='no';S.sel=selPorDefecto();S.olugar=0;S.qp='';to('partida',true)},
  otroinicio:function(){S.sel=selPorDefecto();S.olugar=0;S.qp='';to('partida')},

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
    pedirBrujula();   // en iPhone la brújula también pide permiso, y solo se puede pedir con un toque como este
    encenderCam(function(){S.cam='ok';continuarAR()},function(r){
      if(r==='negada'){S.cam='no';to('camaranegada',S.screen==='camaranegada')}
      else{S.cam='ok';CAM.fallo=true;continuarAR()}
    });
  },
  rechazarcam:function(){S.cam='no';to('camaranegada')},
  usarmapa:function(){S.modo='plano';to(S.retorno)},
  // Seguimiento AR (RF-19): "Simular pérdida" solo existe para poder probar el estado; Reintentar vuelve a ubicar.
  perder:function(){S.track='perdida';render()},
  calpiso:function(){if(PISO.hpa==null)return;PISO.base=PISO.hpa;PISO.n=0;render();aviso('Listo: aquí es la planta baja.')},
  // El permiso ya se pidió en el manejador de clics (pedirBrujula); se repinta cuando lleguen los primeros datos.
  brujula:function(){pedirBrujula();setTimeout(function(){if(!brujulaActiva())aviso('No llega la brújula: revisa "Movimiento y orientación" en los ajustes de Safari.');render()},1500)},
  reubicar:function(){if(modoGPS()){tEsperaGPS=Date.now();dejarVigilar();colocarGPS()}seguimiento();render()},

  // Terminar la guía (H3 / RF-20): la hoja (la simulación queda en pausa mientras está abierta) ofrece seguir, cambiar el inicio, cambiar de destino o terminar.
  terminar:function(){S.modal={t:'terminar'};render()},
  terminarok:function(){to('home')},
  // Vuelve a "Punto de partida" con la opción actual marcada; al confirmar, la guía empieza de nuevo desde el nuevo inicio.
  cambiarinicio:function(){
    var o=S.origin||{t:'aqui'};
    var esEntrada=o.t==='lugar'&&ENTRADAS.some(function(p){return p.id===o.id});
    S.sel=o.t==='mapa'?'mapa':esEntrada?'e'+o.id:o.t==='lugar'?'lugar':'aqui';
    if(o.t==='lugar'&&!esEntrada)S.olugar=o.id;
    if(o.t==='mapa')S.omapa=o.ll;
    to('partida');
  },
  cambiardestino:function(){ACCIONES.open({dataset:{v:'todo',focus:'1'}})},
  cerrarmodal:function(){S.modal=null;render();restaurarFocoModal()},   // la simulación sigue donde se quedó (simTick no avanza con una hoja abierta)
  // La confirmación del usuario pone el destino al inicio de "Recientes" sin duplicarlo.
  arrive:function(){if(!RUTA||RUTA.soloExterior||RUTA.destinoIncompleto)return;S.recents=[S.place.id].concat(S.recents.filter(function(x){return x!==S.place.id})).slice(0,6);to('done',true)},   // reemplaza a nav para no volver a una guía terminada

  // Ubicación del personal (cada acción revisa el rol además de que la pantalla ya esté bloqueada)
  // El nivel y la duración se aplican al instante (no hay "Guardar"): si se está compartiendo, el aviso de arriba lo refleja.
  nivel:function(t){if(!permitido())return;S.loc.nivel=t.dataset.v;render()},
  compartir:function(){if(!permitido())return;if(!lugById(S.loc.l)&&S.loc.nivel!=='estado'){aviso('Elige dónde estás para compartir tu ubicación.');return}S.loc.on=true;S.loc.hasta=Date.now()+S.loc.dur*60000;programar();to('ubicacion')},
  apagar:function(){if(!permitido())return;S.loc.on=false;clearTimeout(tLoc);clearInterval(iLoc);render()},

  // Eventos del personal
  mtab:function(t){S.mtab=t.dataset.v;render()},
  // Fecha y hora vienen rellenas (hoy, próxima hora): lo habitual es cambiar una sola cosa.
  nuevo:function(){if(!permitido())return;S.ed={id:0,n:'',t:'evento',l:'',fecha:hoy(),h:horaSig(),d:'',err:''};S.ed0=edKey(S.ed);S.edClave='nuevo-'+Date.now()+'-'+Math.random().toString(36).slice(2);S.edAutor=S.user.u;to('crear')},
  recuperarev:function(t){if(!permitido())return;var k=t.dataset.v,d=borradoresEvento()[k];if(!d||!d.ed)return;S.ed=d.ed;S.ed0=d.ed0;S.edClave=k;S.edAutor=S.user.u;to('crear')},
  editarev:function(t){
    if(!permitido())return;
    S.ed=JSON.parse(JSON.stringify(EVENTOS.filter(function(e){return e.id===+t.dataset.v})[0]));S.ed.err='';S.ed0=edKey(S.ed);S.edClave='evento-'+S.ed.id+'-'+Date.now()+'-'+Math.random().toString(36).slice(2);S.edAutor=S.user.u;to('crear');
  },
  tipo:function(t){S.ed.t=t.dataset.v;render()},
  publicar:async function(){
    if(!permitido())return;if(!puede('eventos')){aviso('No tienes permiso para publicar eventos.');return}
    var e=S.ed,nuevo=(S.edClave||'').startsWith('nuevo-'),r={id:e.id||Date.now(),n:e.n,t:e.t,l:+e.l,fecha:e.fecha,h:e.h,d:e.d},publicado=false;e.id=r.id;guardarEstado();
    try{await SERVICIO.guardarEvento(r,e.by||S.user.u);publicado=true;await actualizarPublicos();quitarBorradorEvento();S.mtab='todos';S.ed=null;S.ed0=null;S.edClave=null;S.edAutor=null;to('miseventos',true);aviso(nuevo?'Evento publicado':'Evento actualizado')}
    catch(err){if(S.ed===e){e.err=publicado?'El evento se publicó, pero no pudimos actualizar la lista. Reintenta.':'No se pudo confirmar la publicación. El borrador sigue aquí; revisa la conexión y los permisos.';render()}}
  },
  pedirborrar:function(t){if(!permitido())return;S.modal={t:'borrar',id:+t.dataset.v};render()},
  borrarok:async function(){
    if(!permitido())return;
    var id=S.modal.id,borrado=false;
    try{await SERVICIO.borrar('eventos_pathnode',id);borrado=true;await actualizarPublicos();quitarBorradorEvento();S.recents=S.recents.filter(function(x){return x!==id});S.ed=null;S.ed0=null;S.edClave=null;S.edAutor=null;S.modal=null;to('miseventos',true);aviso('Evento eliminado')}
    catch(e){S.modal=null;aviso(borrado?'El evento se eliminó, pero no pudimos actualizar la lista.':'No se pudo confirmar la eliminación. Revisa la conexión y tus permisos.')}
  },
  deshacer:function(){
    var u=S.undo;if(!u)return;
    EVENTOS.splice(u.i,0,u.ev);S.recents=u.rec;S.undo=null;S.toast=null;clearTimeout(tToast);
    guardar();render();aviso('Evento recuperado');
    var recuperado=Array.from(document.querySelectorAll('[data-a="editarev"]')).find(function(b){return +b.dataset.v===u.ev.id});
    if(recuperado)recuperado.focus();
  },
  descartarok:function(){var d=S.modal.dest;if(S.screen==='crear'){quitarBorradorEvento();S.ed=null;S.edClave=null;S.edAutor=null}S.ed0=null;S.lf0=null;to(d,false,true)},

  abrirred:function(){if(!permitido()||!puede('caminos')){aviso('No tienes permiso para editar la red.');return}to('gestred');actualizarRed().catch(function(){aviso('No se pudo actualizar la red. Se muestran los últimos datos guardados.')})},
  modoconectar:function(){if(!permitido()||!puede('caminos'))return;RED_CONECTAR=!RED_CONECTAR;RED_SELECCION=[];render()},
  seleccionarpuntored:function(t){seleccionarPuntoConexion(t.dataset.v)},
  guardarconexionmapa:async function(){await guardarConexionSeleccionada()},
  nuevopunto:function(){if(!permitido()||!puede('caminos'))return;RED_FORM=leer('pn_punto_borrador')||{lat:null,lng:null,piso:0,tipo:'paso',err:''};RED_UBICACION_ACTIVA=false;RED_GPS_ESTADO='';to('puntoform');if(S.geo!=='no')localizarPunto(false)},
  editarpunto:function(t){if(!permitido()||!puede('caminos'))return;var p=RED_DATOS.puntos.find(function(x){return x.id===t.dataset.v});if(p){RED_FORM=Object.assign({},p,{err:''});RED_UBICACION_ACTIVA=false;RED_GPS_ESTADO='';to('puntoform');if(S.geo!=='no')localizarPunto(false)}},
  puntogps:function(){
    if(!permitido()||!RED_FORM)return;
    localizarPunto(true);
  },
  vincularosm:function(){
    if(!permitido()||!puede('caminos')||!RED_FORM)return;
    var p=RED_DATOS.puntos.find(function(x){return x.id===RED_FORM.id});
    if(!p||p.tipo!=='puerta'||p.piso!==0||p.lat!==RED_FORM.lat||p.lng!==RED_FORM.lng||p.piso!==RED_FORM.piso||p.tipo!==RED_FORM.tipo){aviso('Guarda primero los cambios de la puerta.');return}
    RED_VINCULAR=p;RED_SEGMENTO=null;to('enlaceosm');
  },
  guardarenlaceosm:async function(){await guardarEnlaceOsm()},
  verificarenlace:async function(t){await cambiarEstadoEnlace(t.dataset.v,'verificada')},
  pendienteenlace:async function(t){await cambiarEstadoEnlace(t.dataset.v,'pendiente')},
  verificaracceso:async function(t){await cambiarEstadoAcceso(t.dataset.v,'verificada')},
  pendienteacceso:async function(t){await cambiarEstadoAcceso(t.dataset.v,'pendiente')},
  borraracceso:async function(t){
    if(!permitido()||!puede('caminos')||!window.confirm('¿Eliminar este acceso al lugar?'))return;
    var a=(RED_DATOS.accesos||[]).find(function(x){return x.id===t.dataset.v});if(!a)return;
    try{await SERVICIO.borrarElementoRed('accesos_lugares_pathnode',a.id,a.version);await actualizarRed();aviso('Acceso eliminado.')}
    catch(e){aviso(e&&e.message||'No se pudo confirmar la eliminación.')}
  },
  borrarenlace:async function(t){
    if(!permitido()||!puede('caminos')||!window.confirm('¿Eliminar este enlace con OSM?'))return;
    var enlace=RED_DATOS.enlaces.find(function(e){return e.id===t.dataset.v});if(!enlace)return;
    try{await SERVICIO.borrarElementoRed('enlaces_osm_pathnode',enlace.id,enlace.version);await actualizarRed();aviso('Enlace eliminado.')}
    catch(e){aviso(e&&e.message||'No se pudo confirmar la eliminación del enlace.')}
  },
  borrarpunto:async function(){
    if(!permitido()||!puede('caminos')||!RED_FORM||!RED_FORM.id)return;
    if(!window.confirm('¿Eliminar este punto? Si tiene conexiones, primero debes retirarlas.'))return;
    try{await SERVICIO.borrarElementoRed('puntos_red_pathnode',RED_FORM.id,RED_FORM.version);RED_FORM=null;await actualizarRed();to('gestred',true);aviso('Punto eliminado.')}
    catch(e){aviso(e&&/cambió o ya no existe/.test(e.message)?e.message:'No se pudo eliminar. Comprueba si tiene conexiones o si cambió tu permiso.')}
  },
  verificarconexion:async function(t){await cambiarEstadoConexion(t.dataset.v,'verificada')},
  pendienteconexion:async function(t){await cambiarEstadoConexion(t.dataset.v,'pendiente')},
  borrarconexion:async function(t){
    if(!permitido()||!puede('caminos')||!window.confirm('¿Eliminar esta conexión?'))return;
    var conexion=RED_DATOS.conexiones.find(function(c){return c.id===t.dataset.v});if(!conexion)return;
    try{await SERVICIO.borrarElementoRed('conexiones_red_pathnode',conexion.id,conexion.version);await actualizarRed();aviso('Conexión eliminada.')}
    catch(e){aviso(e&&e.message||'No se pudo confirmar la eliminación de la conexión.')}
  },
  nuevocamino:function(){
    if(!permitido())return;
    if(!puede('caminos')){aviso('No tienes permiso para publicar caminos.');return}
    S.cm={pts:[],f:PISO.on&&PISO.n>=0&&PISO.n<=5?PISO.n:0,puerta:false,n:'',err:''};S.cmBusca=null;to('marcarcamino');
  },
  cmpuerta:function(){if(!permitido()||!S.cm)return;S.cm.puerta=!S.cm.puerta;render()},
  cmdeshacer:function(){if(!permitido()||!S.cm)return;S.cm.pts.pop();render()},
  cmgps:function(){
    if(!permitido()||!S.cm)return;
    if(!geoDisponible()){aviso('Este navegador no da la ubicación. Toca el mapa para marcar el punto.');return}
    var mejor=null,id,terminado=false,borrador=S.cm;
    S.cmBusca={activo:true,acc:null};render();
    function acabar(){
      if(terminado)return;terminado=true;navigator.geolocation.clearWatch(id);S.cmBusca=null;
      if(S.screen!=='marcarcamino'||S.cm!==borrador)return;
      if(!mejor){aviso('No pudimos obtener tu ubicación. Toca el mapa para marcar el punto.');return}
      agregarPunto([mejor.lat,mejor.lng],null);
      if(mejor.acc>10)aviso('Precisión GPS ±'+mejor.acc+' m. Para más precisión, marca el punto en el mapa.');
    }
    id=navigator.geolocation.watchPosition(function(p){
      var q={lat:p.coords.latitude,lng:p.coords.longitude,acc:Math.round(p.coords.accuracy)};
      if(!mejor||q.acc<mejor.acc)mejor=q;
      if(S.cmBusca){S.cmBusca.acc=mejor.acc;var b=$('[data-a="cmgps"]');if(b)b.textContent='Buscando tu ubicación… ±'+mejor.acc+' m'}
      if(mejor.acc<=8)acabar();
    },function(){acabar()},{enableHighAccuracy:true,maximumAge:0,timeout:12000});
    setTimeout(acabar,12500);
  },
  vercamino:function(t){if(!permitido())return;if(!puede('caminos')){aviso('No tienes permiso para modificar caminos.');return}S.modal={t:'borrarcam',id:+t.dataset.v};render()},
  borrarcamok:async function(){
    if(!permitido()||!puede('caminos'))return;
    var id=S.modal.id,c=cambiosCam(),publicado=(window.PN_CAMINOS||[]).some(function(x){return +x.id===id}),borrado=false;
    try{if(publicado)await SERVICIO.borrar('caminos_pathnode',id);borrado=true;delete c[id];escribir(CLAVE_CAM,c);await actualizarPublicos();S.modal=null;aviso('Camino eliminado.')}
    catch(e){S.modal=null;aviso(borrado?'El camino se eliminó, pero no pudimos actualizar la lista.':'No se pudo confirmar la eliminación. Revisa la conexión y tus permisos.')}
  },
  exportcam:function(){
    if(!permitido())return;
    var l=caminosCrudos().map(function(x){var y=Object.assign({},x);delete y.local;return y});
    var nombre='caminos-pathnode-'+hoy()+'.json',a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(l,null,1)],{type:'application/json'}));a.download=nombre;document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000);aviso('Descargada la copia '+nombre+'.');
  },

  // Lugares del campus (personal). El borrador vive en S.lf; se guarda en este dispositivo (CLAVE_LUG) al enviar.
  nuevolug:function(){
    if(!permitido())return;
    if(!puede('lugares')){aviso('No tienes permiso para publicar lugares.');return}
    S.lf={id:0,n:'',c:'servicio',f:0,d:'',foto:'',lat:null,lng:null,acc:null,err:''};S.lf0=lfKey(S.lf);S.lfBusca=null;to('lugarform');
  },
  editlug:function(t){
    if(!permitido())return;
    if(!puede('lugares')){aviso('No tienes permiso para modificar lugares.');return}
    var x=lugaresCrudos().filter(function(p){return p.id===+t.dataset.v})[0];if(!x)return;
    S.lf={id:+x.id,n:x.n,c:x.c,f:+x.f||0,d:x.d||'',foto:x.foto||'',lat:+x.lat,lng:+x.lng,acc:null,err:''};S.lf0=lfKey(S.lf);S.lfBusca=null;to('lugarform');
  },
  // "Usar mi ubicación actual": escucha el GPS hasta 12 s y se queda con la lectura más precisa (para en cuanto baja de ±8 m).
  lfgps:function(){
    if(!geoDisponible()){aviso('Este navegador no da la ubicación (hace falta https).');return}
    var mejor=null, fin=Date.now()+12000, id;
    S.lfBusca={acc:null};render();
    function acabar(){
      navigator.geolocation.clearWatch(id);S.lfBusca=null;
      if(!S.lf||S.screen!=='lugarform')return;
      if(!mejor){render();aviso('No pudimos obtener tu ubicación. Toca el mapa para marcar el lugar.');return}
      if(!GEO.enCampus([mejor.lat,mejor.lng])){render();aviso('Tu ubicación está fuera del campus (±'+mejor.acc+' m). Marca el lugar tocando el mapa.');return}
      S.geo='ok';S.lf.lat=+mejor.lat.toFixed(7);S.lf.lng=+mejor.lng.toFixed(7);S.lf.acc=mejor.acc;S.lf.centrar=(S.lf.centrar||0)+1;render();
    }
    id=navigator.geolocation.watchPosition(function(p){
      var q={lat:p.coords.latitude,lng:p.coords.longitude,acc:Math.round(p.coords.accuracy)};
      if(!mejor||q.acc<mejor.acc)mejor=q;
      if(S.lfBusca){S.lfBusca.acc=mejor.acc;var b=$('[data-a="lfgps"]');if(b)b.textContent='Buscando tu ubicación… ±'+mejor.acc+' m'}
      if(mejor.acc<=8||Date.now()>fin)acabar();
    },function(e){mejor=null;if(e&&e.code===1)S.geo='no';acabar()},{enableHighAccuracy:true,maximumAge:0,timeout:12000});
    setTimeout(function(){if(S.lfBusca)acabar()},12500);
  },
  lfsinfoto:function(){S.lf.foto='';render()},
  pedirborrarlug:function(t){if(!permitido())return;S.modal={t:'borrarlug',id:+t.dataset.v};render()},
  borrarlugok:async function(){
    if(!permitido()||!puede('lugares'))return;
    var id=S.modal.id,c=cambiosLug(),pub=(window.PN_LUGARES||[]).some(function(p){return +p.id===id}),borrado=false;
    try{if(pub)await SERVICIO.borrar('lugares_pathnode',id);borrado=true;delete c[id];escribir(CLAVE_LUG,c);await actualizarPublicos();S.recents=S.recents.filter(function(x){return x!==id});S.lf=null;S.lf0=null;S.modal=null;to('gestlugares',true);aviso('Lugar eliminado')}
    catch(e){S.modal=null;aviso(borrado?'El lugar se eliminó, pero no pudimos actualizar la lista.':'No se pudo confirmar la eliminación. Puede estar asociado a un evento, o faltar conexión o permisos.')}
  },
  // Exporta la lista completa (publicados + cambios de este dispositivo) para publicarla con herramientas/lugares.py.
  exportlug:function(){
    var l=lugaresCrudos().map(function(x){var y=Object.assign({},x);delete y.local;return y});
    var nombre='lugares-pathnode-'+hoy()+'.json', blob=new Blob([JSON.stringify(l,null,1)],{type:'application/json'});
    var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombre;document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},1000);
    aviso('Descargada la copia '+nombre+' ('+l.length+' lugares).');
  }
};
function lfKey(l){return [l.n,l.c,l.f,l.d,l.lat,l.lng,(l.foto||'').length].join('|')}
// Reduce la foto en el teléfono (lado mayor 800 px, JPEG 0,7: ~60-120 kB) para que quepan decenas en localStorage.
function leerFoto(archivo,listo){
  var url=URL.createObjectURL(archivo), img=new Image();
  img.onload=function(){
    var k=Math.min(1,800/Math.max(img.naturalWidth,img.naturalHeight)), cv=document.createElement('canvas');
    cv.width=Math.round(img.naturalWidth*k);cv.height=Math.round(img.naturalHeight*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    URL.revokeObjectURL(url);listo(cv.toDataURL('image/jpeg',0.7));
  };
  img.onerror=function(){URL.revokeObjectURL(url);listo(null)};
  img.src=url;
}
// Importa un archivo exportado (de otro teléfono o de la PC): pasa a ser la lista de este dispositivo.
function importarLugares(archivo){
  var fr=new FileReader();
  fr.onload=function(){
    var l;try{l=JSON.parse(fr.result);if(l&&!Array.isArray(l))l=l.lugares}catch(e){l=null}
    if(!Array.isArray(l)){aviso('Ese archivo no es una lista de lugares de Pathnode.');return}
    l=l.filter(lugValido);
    var c={}, ids={};
    l.forEach(function(x){ids[x.id]=1;c[x.id]={id:+x.id,n:x.n,c:x.c,lat:+x.lat,lng:+x.lng,f:+x.f||0,d:x.d||'',foto:x.foto||''}});
    (window.PN_LUGARES||[]).forEach(function(x){if(!ids[x.id])c[x.id]=null});
    if(!escribirOk(CLAVE_LUG,c)){aviso('No hay espacio en este dispositivo para tantas fotos.');return}
    limpiarPublicados();recargarLugares();render();aviso(l.length+' lugares importados como cambios locales sin publicar.');
  };
  fr.readAsText(archivo);
}
// La importación reemplaza la lista local completa; se valida antes de modificarla para no perder datos por un archivo inválido.
function importarCaminos(archivo){
  if(!permitido())return;
  var fr=new FileReader();fr.onload=function(){
    var l;try{l=JSON.parse(fr.result);if(l&&!Array.isArray(l))l=l.caminos}catch(e){l=null}
    var ids={};
    if(!Array.isArray(l)||!l.every(function(x){if(!camValido(x)||ids[x.id])return false;ids[x.id]=true;return true})){
      aviso('El archivo contiene caminos inválidos o identificadores repetidos. No se importó.');return;
    }
    var c={};l.forEach(function(x){c[x.id]={id:+x.id,n:x.n.trim(),pts:x.pts.map(function(q){var p={lat:q.lat,lng:q.lng,f:q.f};if(q.t)p.t=q.t;return p})}});
    (window.PN_CAMINOS||[]).forEach(function(x){if(!ids[x.id])c[x.id]=null});
    if(!escribirOk(CLAVE_CAM,c)){aviso('No hay espacio para importar los caminos.');return}
    limpiarCaminosPublicados();recargarCaminos();aviso(l.length+' caminos importados como cambios locales sin publicar.');
  };fr.onerror=function(){aviso('No se pudo leer el archivo.')};fr.readAsText(archivo);
}
var FORMULARIOS={
  accesolugar:async function(){
    if(!permitido()||!puede('caminos')||!Array.isArray(RED_DATOS.accesos))return;
    var lugar=lugById(RED_ACCESO.lugar),punto=RED_DATOS.puntos.find(function(p){return p.id===RED_ACCESO.punto});
    if(!lugar||lugar.local||!punto){aviso('Selecciona un lugar publicado y un punto.');return}
    if(lugar.f!==punto.piso){aviso('El lugar y el punto deben estar en el mismo piso.');return}
    if(RED_DATOS.accesos.some(function(a){return String(a.lugar)===String(lugar.id)})){aviso('Este lugar ya tiene un acceso. Revisa su estado en la lista.');return}
    try{await SERVICIO.crearElementoRed('accesos_lugares_pathnode',{lugar:lugar.id,punto:punto.id,estado:'pendiente'});RED_ACCESO={lugar:'',punto:''};await actualizarRed();aviso('Acceso guardado para revisar.')}
    catch(e){aviso('No se pudo confirmar el acceso. Actualiza la lista antes de reintentar.')}
  },
  puntored:async function(){
    if(!permitido()||!puede('caminos')||!RED_FORM)return;
    var p=RED_FORM;if(p.lat==null||p.lng==null){p.err='Marca la posición en el mapa.';render();return}
    if(!p.id&&!p.nuevo_id){
      if(!window.crypto||!window.crypto.randomUUID){p.err='Este navegador no puede generar un identificador seguro.';render();return}
      p.nuevo_id=window.crypto.randomUUID();
    }
    var datos={lat:p.lat,lng:p.lng,piso:p.piso,tipo:p.tipo};
    if(!escribirOk('pn_punto_borrador',p)){p.err='No se pudo conservar el borrador en este dispositivo.';render();return}
    try{
      if(p.id)await SERVICIO.cambiarElementoRed('puntos_red_pathnode',p.id,p.version,datos);
      else{
        datos.id=p.nuevo_id;
        // Si la respuesta se perdió, el mismo identificador permite reconocer la creación anterior sin duplicarla.
        try{await SERVICIO.crearElementoRed('puntos_red_pathnode',datos)}catch(error){
          var existente=await SERVICIO.buscarElementoRed('puntos_red_pathnode',p.nuevo_id);
          if(!existente||existente.lat!==datos.lat||existente.lng!==datos.lng||existente.piso!==datos.piso||existente.tipo!==datos.tipo)throw error;
        }
      }
      escribir('pn_punto_borrador',null);RED_FORM=null;
      var actualizado=true;try{await actualizarRed()}catch(e){actualizado=false}
      to('gestred',true);aviso(actualizado?'Punto guardado.':'El punto se guardó, pero no se pudo actualizar la lista.');
    }catch(e){p.err='No se pudo confirmar el guardado. El borrador permanece en este dispositivo. '+errorServicio(e);render()}
  },
  conexionred:async function(f){
    if(!permitido()||!puede('caminos'))return;
    var a=f.desde.value,b=f.hasta.value,t=f.tipo.value;
    if(a===b){aviso('Selecciona dos puntos distintos.');return}
    var pa=RED_DATOS.puntos.find(function(p){return p.id===a}),pb=RED_DATOS.puntos.find(function(p){return p.id===b});
    if(!pa||!pb||((t==='escalera')===(pa.piso===pb.piso))){aviso('Las escaleras unen pisos distintos; los demás tramos, el mismo piso.');return}
    try{await SERVICIO.crearElementoRed('conexiones_red_pathnode',{desde:a,hasta:b,tipo:t,estado:'pendiente'});await actualizarRed();aviso('Conexión guardada para revisar.')}
    catch(e){aviso('No se pudo confirmar la conexión. Actualiza la lista antes de reintentar.')}
  },
  camino:async function(f){
    if(!permitido()||!S.cm)return;if(!puede('caminos')){aviso('No tienes permiso para publicar caminos.');return}
    var c=S.cm;c.n=f.n.value.trim();
    if(!c.n||c.pts.length<2){c.err=!c.n?'Escribe el nombre del camino.':'Marca al menos dos puntos.';render();return}
    var cambios=cambiosCam(),id=c.id||Date.now();if(!c.id)while(cambios[id]||(window.PN_CAMINOS||[]).some(function(x){return +x.id===id}))id++;c.id=id;
    cambios[id]={id:id,n:c.n,pts:c.pts};
    if(!escribirOk(CLAVE_CAM,cambios)){c.err='No se pudo guardar en este dispositivo.';render();return}
    var publicado=false;
    try{await SERVICIO.guardarCamino(cambios[id]);publicado=true;await actualizarPublicos();cambios=cambiosCam();delete cambios[id];escribir(CLAVE_CAM,cambios);recargarCaminos();S.cm=null;to('gestcaminos',true);aviso('Camino publicado.')}
    catch(e){c.err=publicado?'El camino se publicó, pero no pudimos actualizar la lista. Reintenta.':'No se pudo confirmar la publicación. El borrador está guardado en este dispositivo.';render()}
  },
  // Crear o editar un evento: valida y pasa al resumen (todavía no se guarda).
  // Conservar el borrador antes de publicar para que un fallo de red no descarte la foto o la ubicación.
  lugar:async function(f){
    if(!permitido())return;if(!puede('lugares')){aviso('No tienes permiso para publicar lugares.');return}
    var l=S.lf;
    l.n=f.n.value.trim();l.c=f.c.value;l.f=+f.f.value;l.d=f.d.value.trim();
    if(!l.n||l.lat==null){l.err=!l.n?'Escribe el nombre del lugar.':'Marca dónde está: usa tu ubicación o toca el mapa.';render();var er=$('.err');if(er){er.tabIndex=-1;er.focus()}return}
    var nuevo=!l.id,id=l.id||Date.now(), c=cambiosLug();l.id=id;
    c[id]={id:id,n:l.n,c:l.c,lat:l.lat,lng:l.lng,f:l.f,d:l.d,foto:l.foto};
    if(!escribirOk(CLAVE_LUG,c)){l.err='No hay espacio en este dispositivo para la foto. Quita la foto o exporta y publica los lugares.';render();return}
    var publicado=false;
    try{await SERVICIO.guardarLugar(c[id]);publicado=true;await actualizarPublicos();c=cambiosLug();delete c[id];escribir(CLAVE_LUG,c);recargarLugares();S.lf=null;S.lf0=null;to('gestlugares',true);aviso(nuevo?'Lugar publicado.':'Cambios publicados.')}
    catch(e){l.err=publicado?'El lugar se publicó, pero no pudimos actualizar la lista. Reintenta.':'No se pudo confirmar la publicación. El borrador está guardado en este dispositivo.';render()}
  },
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
  // iPhone solo deja pedir la brújula dentro de un toque, y la ruta se abre tras un paso asíncrono (conRed): se pide aquí.
  if(!brujulaActiva()&&['nav','partida','ficha','mapa','permisocam','lugares','home'].indexOf(S.screen)>-1)pedirBrujula();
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
  if(t.dataset.lf&&S.lf)S.lf[t.dataset.lf]=t.dataset.lf==='f'?+t.value:t.value;
  if(t.dataset.cm&&S.cm)S.cm[t.dataset.cm]=t.dataset.cm==='f'?+t.value:t.value;
  if(t.dataset.redform&&RED_FORM)RED_FORM[t.dataset.redform]=t.dataset.redform==='piso'?+t.value:t.value;
  if(e.type==='change'&&t.dataset.acceso){RED_ACCESO[t.dataset.acceso]=t.value;render();return}
  if(e.type==='change'&&t.hasAttribute('data-piso-nav')){var ubicacion=posActual();PISO_MANUAL=+t.value;ESCALERA_ESPERA=null;ORIGEN_CONFIRMADO=ubicacion?[ubicacion.lat,ubicacion.lng]:null;AVISO_PISO=false;buildSteps();S.pos=0;S.step=0;ultRuta=Date.now();render();return}
  if(e.type==='change'&&t.hasAttribute('data-redfiltro')){RED_PISO=t.value;render();return}
  if(e.type==='change'&&t.id==='lffoto'&&t.files&&t.files[0]&&S.lf){
    leerFoto(t.files[0],function(u){if(!u){aviso('No pudimos leer esa foto.');return}if(S.lf){S.lf.foto=u;render()}});
  }
  if(e.type==='change'&&t.id==='implug'&&t.files&&t.files[0])importarLugares(t.files[0]);
  if(e.type==='change'&&t.id==='impcam'&&t.files&&t.files[0])importarCaminos(t.files[0]);
  if(t.dataset.loc==='l'&&esPersonal()){S.loc.l=+t.value;render();var sl=$('[data-loc="l"]');if(sl)sl.focus()}
  else if(t.dataset.loc&&esPersonal()){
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
// Las imágenes no siempre están disponibles sin conexión; el icono queda debajo para ese caso.
$('#app').addEventListener('error',function(e){if(e.target.matches('img.foto-lista'))e.target.hidden=true},true);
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
// Las copias locales también se usan si el SDK del servicio no pudo cargarse al arrancar sin conexión.
var redCache=leer('pn_red_cache');
if(redCache&&Array.isArray(redCache.puntos)&&Array.isArray(redCache.conexiones)&&Array.isArray(redCache.enlaces)){RED_DATOS=redCache;RED_ESTADO='copia local'}
var cachePublicos=leer(CLAVE_PUBLICOS);
if(cachePublicos&&Array.isArray(cachePublicos.lugares)&&Array.isArray(cachePublicos.caminos)&&Array.isArray(cachePublicos.eventos)){
  aplicarPublicos(cachePublicos);
}
restaurar();
history.replaceState({s:S.screen},'');
render();
if(SERVICIO&&SERVICIO.disponible()){
  SERVICIO.escuchar(cambioSesion);
  actualizarPublicos().catch(function(){/* Se conservan los últimos datos descargados y los borradores locales. */});
  actualizarRed().catch(function(){/* La red nueva puede aún no estar instalada en el servidor. */});
  SERVICIO.vigilarPublicados(function(){return Promise.allSettled([actualizarPublicos(),actualizarRed()])});
}
})();
