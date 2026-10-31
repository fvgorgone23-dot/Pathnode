/*
 * Lógica de Pathnode: estado, pantallas y eventos. Los datos (lugares, profesores, eventos, iconos, roles,
 * usuarios de ejemplo) viven en datos.js, que se carga antes y publica `window.PN_DATOS`.
 *
 * Flujo de pantallas (S.screen):
 *   splash → entrada → (login) → home ⇄ lista → (evento) → partida → (permiso) → route → nav → done
 *                                  ↘ mapa / recientes (pestañas de la barra inferior) / perfil
 *   Solo personal autorizado, desde las pestañas de home:
 *     ubicacion → compartir | config            (compartir la ubicación: nivel de detalle y duración)
 *     miseventos → crear → confirmar → publicado (crear y publicar eventos; tocar uno abre confirmar para editar o borrar)
 *
 * Qué ve cada rol (S.user): visitante (null) → Lugares, Eventos y Puntos de atención. Estudiante → además Profesores
 * (ubicación que ellos comparten). Personal → todo lo anterior + Ubicación y Mis eventos.
 *
 * El permiso de ubicación (simulado) se pide en "Punto de partida", solo si eliges "Mi ubicación exacta" y aún no lo
 * diste (S.geo). Todo está simulado: no hay geolocalización, ni cámara AR, ni servidor. La respuesta se recuerda
 * mientras la página esté abierta.
 *
 * Cómo funciona: una sola función render() vuelve a pintar #app con el HTML de la pantalla
 * actual (PANTALLAS[S.screen]). Los botones llevan data-a (acción) y data-v (valor) y un único
 * listener de clic en #app los despacha (ACCIONES); los formularios se despachan por submit.
 * Los textos que vienen de datos editables pasan por esc(). No hay framework ni dependencias.
 */
(function(){
'use strict';
var D=window.PN_DATOS, ICONOS=D.ICONOS, PIN=D.PIN, GRUPOS=D.GRUPOS, FRECUENTES=D.FRECUENTES, PUNTOS=D.PUNTOS,
    ROLES=D.ROLES, USUARIOS=D.USUARIOS, NIVELES=D.NIVELES, DURACIONES=D.DURACIONES, TIPOS=D.TIPOS, CATEGORIAS=D.CATEGORIAS;
var $=function(s){return document.querySelector(s)};

function ic(n){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONOS[n]+'</svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function piso(f){return f===0?'PB':'Piso '+f}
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
var CLAVE='pn_eventos';
var EVENTOS=cargar();
function cargar(){
  var l=null;
  try{var g=JSON.parse(localStorage.getItem(CLAVE));if(Array.isArray(g))l=g}catch(e){}
  if(!l)l=JSON.parse(JSON.stringify(D.EVENTOS));
  l.forEach(function(e){if(e.dia!=null)e.fecha=masDias(e.dia)});
  return l;
}
function guardar(){try{localStorage.setItem(CLAVE,JSON.stringify(EVENTOS))}catch(e){}}

/*
 * Estado único de la app.
 *   screen   pantalla visible          group    grupo de la lista actual ('todo' = búsqueda global)
 *   user     {n,rol,u} con sesión, o null (visitante)   loginRol  rol que se intenta iniciar
 *   from     pantalla desde la que se eligió el destino (a ella vuelve "Volver")
 *   query    texto del buscador        cat  filtro de Lugares     ev  pestaña de Eventos ('hoy' | 'semana')
 *   place    destino elegido (ver byId)   geo  permiso simulado: null (sin preguntar) | 'ok' | 'no'
 *   sel      opción marcada en "Punto de partida": 'aqui' | 'norte' | 'sur' | 'lugar' (olugar = id del lugar elegido)
 *   origin   partida confirmada: {t:'aqui'} | {t:'punto',k} | {t:'lugar',id}      qp  buscador del selector de lugar
 *   modo     'plano' (mapa 2D) | 'ar' (guía AR simulada)       vista  piso que se dibuja en el mapa     f0  piso de partida
 *   steps    pasos de la ruta (buildSteps)   step  índice del paso actual   recalc  true mientras "recalcula"
 *   pinMapa  destino que resalta la pestaña Mapa tras "Ver en el mapa" (o null)
 *   recents  ids de destinos alcanzados, el último primero (máx. 6)
 *   loc      ubicación compartida del personal: {on, nivel, dur (min), hasta (ms)}     cfg  borrador de Configuración
 *   mtab     filtro de Mis eventos   ed  borrador del evento que se crea/edita (o null)   pub  último evento publicado
 *   _focus   pide enfocar el buscador en el próximo render (se apaga solo)
 */
var S={screen:'splash',group:'lugares',user:null,loginRol:'',err:'',from:'home',query:'',cat:'todos',ev:'hoy',place:null,geo:null,
  sel:'aqui',olugar:0,origin:null,qp:'',modo:'plano',vista:0,f0:0,step:0,steps:[],recalc:false,pinMapa:null,recents:[],
  loc:{on:false,nivel:'edificio',dur:60,hasta:0},cfg:null,mtab:'todos',ed:null,pub:null};

function esPersonal(){return !!S.user&&S.user.rol==='personal'}
function nombreDe(lista,k,i){return lista.filter(function(x){return x[0]===k})[0][i===undefined?1:i]}

/*
 * Ubicación compartida del personal. Se apaga sola al pasar `hasta`: locActiva() lo comprueba cada vez que se lee,
 * y programar() agenda un repintado para que la pantalla no siga mostrándola. Cerrar sesión NO la apaga (para poder
 * entrar como estudiante y verla en Profesores); se apaga con "Dejar de compartir" o al terminar la duración.
 */
var tLoc=0;
function locActiva(){if(S.loc.on&&Date.now()>=S.loc.hasta)S.loc.on=false;return S.loc.on}
function programar(){
  clearTimeout(tLoc);
  tLoc=setTimeout(function(){
    locActiva();
    if(['home','perfil','lista','ubicacion','compartir'].indexOf(S.screen)>-1)render();
  },Math.max(0,S.loc.hasta-Date.now())+50);
}
function hastaTxt(){var d=new Date(S.loc.hasta);return horaTxt(('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2))}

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
    return (p.modo==='salon'?p.s+' · ':'')+p.b+' · '+piso(p.f);
  }
  if(p.g==='eventos')return p.lug+' · '+piso(p.f);
  return p.b+' · '+piso(p.f);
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
function headerModo(back,etq,titulo){
  return '<header class="hd"><button class="ib" data-a="to" data-v="'+back+'" aria-label="'+etq+'">'+ic('chev-l')+'</button>'+
    (ESCRITORIO.matches?'<h2>'+titulo+'</h2>':seg('modo',S.modo,[['plano','Mapa'],['ar','Guía AR']]))+'</header>';
}
// Punto de color junto al nombre de un profesor: verde si solo comparte un estado, gris si no comparte nada.
function punto(p){return p.g==='profesores'&&(!p.on||p.modo==='estado')?'<i class="dot '+(p.on?'on':'off')+'"></i>':''}
// Fila de lista; `accion` es lo que hace al tocarla (por defecto, elegirla como destino). Un profesor sin
// ubicación navegable sale atenuado y sin acción.
function item(p,soloHora,accion){
  var cu=p.g==='eventos'?'<small>'+cuando(p.e,soloHora)+'</small>':'';
  var cuerpo='<span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+punto(p)+'</b><small>'+sub(p)+'</small>'+cu+'</span>';
  if(p.g==='profesores'&&!p.nav)return '<div class="li off" aria-disabled="true">'+cuerpo+'</div>';
  return '<button class="li" data-a="'+(accion||'pick')+'" data-v="'+p.id+'">'+cuerpo+ic('chev-r')+'</button>';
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
function sinResultados(t){return '<p class="none">'+(t||'No hay resultados para esa búsqueda.')+'</p>'}

// Destinos que ve el usuario en un grupo (los profesores solo con sesión; los eventos, desde hoy).
function visibles(g){
  if(g==='lugares')return D.LUGARES;
  if(g==='atencion')return D.ATENCION;
  if(g==='profesores')return S.user?D.PROFESORES.map(destinoProf):[];
  return EVENTOS.filter(function(e){return difDias(e.fecha)>=0}).sort(porFecha).map(destinoEvento);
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
    return h||sinResultados();
  }
  var r=visibles(S.group).filter(ok);
  if(S.group==='lugares'&&S.cat!=='todos')r=r.filter(function(p){return p.c===S.cat});
  if(S.group==='eventos')r=r.filter(function(p){return enRango(p.e,S.ev)});
  if(!r.length)return sinResultados(S.group==='eventos'?'No hay eventos '+(S.ev==='hoy'?'hoy':'esta semana')+'.':'');
  return r.map(function(p){return item(p,S.group==='eventos'&&S.ev==='hoy')}).join('');
}
// Selector de lugar de partida: todos los lugares menos el destino, filtrados por S.qp.
function listaPartida(){
  var q=norm(S.qp).split(/\s+/).filter(Boolean);
  var l=D.LUGARES.filter(function(p){var h=norm(p.n+' '+p.b);return !(S.place&&p.id===S.place.id)&&q.every(function(w){return h.indexOf(w)>-1})});
  return l.length?l.map(function(p){
    return '<button class="li" data-a="olugar" data-v="'+p.id+'"><span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small></span>'+ic('chev-r')+'</button>';
  }).join(''):sinResultados();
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
// Selector de piso: PB y pisos 1 a 3 (los de los datos de ejemplo).
function pisos(sel){return '<div class="floors" role="group" aria-label="Piso">'+[3,2,1,0].map(function(n){return '<button data-a="piso" data-v="'+n+'" aria-pressed="'+(n===sel)+'">'+(n?'Piso '+n:'PB')+'</button>'}).join('')+'</div>'}
function mapBox(o){return '<div class="mapbox"><div class="map">'+mapSVG(o)+'</div>'+pisos(o.piso)+'</div>'}

/*
 * Escena de la guía AR (simulada): un pasillo en perspectiva con la indicación del paso `s` (s.i):
 * flechas hacia delante, giro, escalera (con el piso al que se sube) o el pin de destino al fondo.
 */
function arSVG(s){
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
  return '<svg viewBox="0 0 300 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
   '<rect width="300" height="260" fill="#1F2A33"/><polygon points="0,0 300,0 190,85 110,85" fill="#18222A"/>'+
   '<polygon points="0,0 110,85 110,135 0,260" fill="#2A3640"/><polygon points="300,0 190,85 190,135 300,260" fill="#2A3640"/>'+
   '<polygon points="25,78.7 60,87.1 60,191.8 25,231.6" fill="#1F2A33" stroke="#3E4C58"/><polygon points="275,78.7 240,87.1 240,191.8 275,231.6" fill="#1F2A33" stroke="#3E4C58"/>'+
   '<rect x="110" y="85" width="80" height="50" fill="#34424D"/><polygon points="0,260 110,135 190,135 300,260" fill="#3B4955"/>'+g+'</svg>';
}
function arBox(s){return '<div class="ar">'+arSVG(s)+'<span class="badge">Simulación de guía AR</span></div>'}

/* ---------- Pantallas: cada una devuelve su HTML a partir de S ---------- */

var PANTALLAS={
  splash:function(){
    return '<section class="screen splash">'+pinLogo(74,92,'#0A2033')+'<h1>Pathnode</h1><p>Tu guía dentro de cualquier edificio</p><div class="foot"><button class="btn btn-or" data-a="start">Comenzar '+ic('arrow-r')+'</button></div></section>';
  },
  entrada:function(){
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1></div><h2 class="ask">¿Cómo entras?</h2>'+
      '<div class="cards">'+Object.keys(ROLES).map(function(k){var r=ROLES[k];return card('rol',k,r[3],r[2],r[0],r[1])}).join('')+'</div></div></section>';
  },
  login:function(){
    var r=ROLES[S.loginRol];
    return '<section class="screen">'+header('Iniciar sesión · '+r[0],'entrada')+'<form class="form" data-f="login">'+
      campo('u','Usuario','',' autocapitalize="none" required')+
      '<label class="fld"><span>Contraseña</span><input name="p" type="password" autocomplete="off" required></label>'+
      (S.err?'<p class="err" role="alert">'+S.err+'</p>':'')+
      '<p class="note" style="margin:0">Cuentas de prueba: <b>'+S.loginRol+'</b> / <b>1234</b></p>'+
      '<div class="foot" style="padding:0;margin-top:auto"><button class="btn btn-or" type="submit">Entrar</button></div></form></section>';
  },
  home:function(){
    var ph=S.user?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    var tarjetas=Object.keys(GRUPOS).filter(function(k){return !GRUPOS[k][5]||S.user}).map(function(k){var g=GRUPOS[k];return card('open',k,g[3],g[2],g[0],g[1])}).join('');
    var frec=FRECUENTES.filter(function(f){return byId(f[0])}).map(function(f){var q=byId(f[0]);return '<button class="fq" data-a="pick" data-v="'+q.id+'"><span class="th" style="background:'+f[2]+'">'+ic(f[1])+'</span><span class="l">'+esc(q.n)+'</span></button>'}).join('');
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1>'+
      '<button class="ib" data-a="to" data-v="perfil" aria-label="Perfil de '+esc(S.user?S.user.n:'visitante')+'">'+ic('user-circle')+'</button></div>'+
      '<h2 class="ask">¿Qué deseas encontrar?</h2>'+
      '<button class="search" data-a="open" data-v="todo" data-focus="1">'+ic('search')+ph+'</button>'+
      (esPersonal()?chips('tab','home',[['home','Navegación'],['ubicacion','Ubicación'+(locActiva()?'<i class="dot on" role="img" aria-label="activa"></i>':'')],['miseventos','Mis eventos']]):'')+
      '<div class="cards">'+tarjetas+'</div>'+
      '<h3 class="sec">Destinos frecuentes</h3><div class="freq">'+frec+'</div></div>'+tabsBar('home')+'</section>';
  },
  perfil:function(){
    var u=S.user, on=esPersonal()&&locActiva();
    return '<section class="screen">'+header('Perfil','home')+'<div class="body"><div class="avbig"><span>'+ic('user-circle')+'</span><h2>'+esc(u?u.n:'Visitante')+'</h2><p>'+(u?ROLES[u.rol][0]:'Sin iniciar sesión')+'</p></div>'+
      (esPersonal()?'<div class="live'+(on?' on':'')+'"><i class="dot '+(on?'on':'off')+'"></i><div><b>'+(on?'Compartiendo tu ubicación':'Ubicación desactivada')+'</b><small>'+(on?esc(nombreDe(NIVELES,S.loc.nivel))+' · hasta las '+hastaTxt():'Nadie la ve')+'</small></div></div>':'')+
      '<button class="btn btn-soft" data-a="sesion" style="margin-top:18px">'+(u?'Cerrar sesión':'Iniciar sesión')+'</button></div></section>';
  },
  mapa:function(){
    var p=S.pinMapa;
    return '<section class="screen">'+titleHeader('Mapa')+mapBox({piso:S.vista,destino:p})+
      '<p class="note">'+(p?'Destino: <b>'+esc(p.n)+'</b> · '+piso(p.f)+'.':'Plano de ejemplo del edificio. Busca un lugar para ver tu ruta sobre el plano.')+'</p>'+
      '<div class="foot"><button class="btn btn-or" data-a="open" data-v="lugares" data-focus="1">Buscar un lugar</button></div>'+tabsBar('mapa')+'</section>';
  },
  recientes:function(){
    var r=S.recents.filter(byId);
    return '<section class="screen">'+titleHeader('Recientes')+'<div class="list">'+(r.length?r.map(function(id){return item(byId(id))}).join(''):'<p class="none">Aún no has llegado a ningún lugar. Tus destinos recientes aparecerán aquí.</p>')+'</div>'+tabsBar('recientes')+'</section>';
  },
  // Lista de un grupo (Lugares, Profesores, Eventos, Puntos de atención) o búsqueda global ('todo').
  lista:function(){
    var G=GRUPOS[S.group], ph=G?G[4]:S.user?'Buscar lugar, profesor o evento…':'Buscar lugar o evento…';
    return '<section class="screen">'+header(G?G[0]:'Buscar','home')+
      (S.group==='eventos'?'':'<label class="search">'+ic('search')+'<input id="q" type="text" autocomplete="off" placeholder="'+ph+'" value="'+esc(S.query)+'" aria-label="'+ph+'"></label>')+
      (S.group==='lugares'?chips('cat',S.cat,CATEGORIAS):'')+
      (S.group==='eventos'?seg('ev',S.ev,[['hoy','Hoy'],['semana','Esta semana']]):'')+
      '<div class="list" id="list">'+results()+'</div>'+
      (S.group==='atencion'?'<p class="vis">'+ic('info')+'Visible para todos</p>':'')+'</section>';
  },
  evento:function(){
    var p=S.place, e=p.e;
    return '<section class="screen">'+header('Evento',S.from)+destCard(p)+
      '<p class="note">Sede: <b>'+esc(p.lug)+'</b>, '+esc(p.b)+', '+piso(p.f).toLowerCase()+'.</p>'+(e.d?'<p class="note">'+esc(e.d)+'</p>':'')+
      '<div class="foot"><button class="btn btn-or" data-a="ir">Ir a la sede '+ic('arrow-r')+'</button></div></section>';
  },
  // Punto de partida: "Mi ubicación exacta" pide permiso (simulado) al confirmar si todavía no lo diste.
  partida:function(){
    var yo={aqui:[150,90],norte:[40,90],sur:[260,90],lugar:[135,40]}[S.sel];
    return '<section class="screen">'+header('Punto de partida',S.place.g==='eventos'?'evento':S.from)+destCard(S.place)+'<div class="body">'+
      '<div class="map mini">'+mapSVG({piso:0,yo:yo})+'</div>'+
      '<h3 class="sec">Selecciona tu punto de inicio</h3><div class="opts" role="radiogroup" aria-label="Punto de inicio">'+
      opcion('sel','aqui',S.sel,'target','Mi ubicación exacta',S.geo==='no'?'Necesita el permiso de ubicación':'')+
      opcion('sel','norte',S.sel,'pin','Entrada norte','')+opcion('sel','sur',S.sel,'pin','Entrada sur','')+
      opcion('sel','lugar',S.sel,'map','Elegir un lugar',S.olugar?esc(lugById(S.olugar).n):'Busca un salón u oficina')+'</div></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="inicio">Confirmar inicio</button></div></section>';
  },
  elegirlugar:function(){
    return '<section class="screen">'+header('Elegir lugar de inicio','partida')+
      '<label class="search">'+ic('search')+'<input id="qp" type="text" autocomplete="off" placeholder="Buscar un lugar" value="'+esc(S.qp)+'" aria-label="Buscar lugar de inicio"></label>'+
      '<div class="list" id="listp">'+listaPartida()+'</div></section>';
  },
  permiso:function(){
    return '<section class="screen">'+header('Tu ubicación','partida')+
      '<div class="perm"><span class="checkc">'+ic('pin')+'</span><h2>Permitir ubicación</h2><p>Pathnode usa tu ubicación para guiarte. Es una simulación: no se usa tu ubicación real.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitir">Permitir mientras uso la app</button><button class="btn btn-soft" data-a="rechazar">Ahora no</button></div></section>';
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
    var cab=headerModo('route','Terminar guía','Guía paso a paso');
    var banner='<div class="banner"><div class="t"><b>'+esc(p.n)+'</b><span>'+piso(p.f)+' · '+esc(p.b)+'</span></div><div class="d"><b>'+remaining()+' m</b><span>restantes</span></div></div>';
    if(S.recalc)return '<section class="screen nav">'+cab+banner+'<div class="big" role="status"><div class="circle">'+ic('route')+'</div><h2>Recalculando ruta…</h2><p>Buscando el mejor camino</p></div></section>';
    return '<section class="screen nav'+(ar?'':' np')+'">'+cab+banner+(ar?arBox(s):mapBox({piso:S.vista,ruta:true}))+
      '<div class="inst" role="status" aria-live="polite">'+ic(s.i)+'<div><b>'+s.t+'</b><small>'+(s.d||(s.m?'durante '+s.m+' m':'Ya casi llegas'))+'</small></div></div>'+
      '<div class="dots" aria-hidden="true">'+S.steps.map(function(_,i){return '<i class="'+(i<=S.step?'on':'')+'"></i>'}).join('')+'</div>'+
      '<div class="foot">'+(last?'<button class="btn btn-teal" data-a="arrive">Sí, llegué '+ic('check')+'</button><button class="btn btn-soft" data-a="again">Todavía no</button>'
        :'<button class="btn btn-teal" data-a="next">Siguiente indicación '+ic('arrow-r')+'</button>')+'</div></section>';
  },
  done:function(){
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>¡Llegaste!</h1>'+destCard(S.place)+
      '<div class="foot"><button class="btn btn-teal" data-a="vermapa">Ver en el mapa</button><button class="btn btn-soft" data-a="to" data-v="home">Volver al inicio</button></div></section>';
  },

  /* ----- Personal autorizado: ubicación ----- */

  ubicacion:function(){
    var on=locActiva();
    return '<section class="screen">'+header('Ubicación','home')+'<div class="body">'+
      (on?'<div class="live on"><i class="dot on"></i><div><b>Compartiendo tu ubicación</b><small>'+esc(nombreDe(NIVELES,S.loc.nivel))+' · hasta las '+hastaTxt()+'</small></div><button class="link" data-a="apagar">Dejar de compartir</button></div>':'')+
      '<div class="cards">'+card('to','compartir','#14B8A6','pin','Compartir mi ubicación',on?'Ver o cambiar lo que compartes':'Compártela cuando quieras')+
      card('config','','#64748B','settings','Configuración','Nivel de detalle y duración')+'</div></div>'+tabsBar('home')+'</section>';
  },
  compartir:function(){
    var on=locActiva();
    return '<section class="screen">'+header('Compartir mi ubicación','ubicacion')+'<div class="body"><div class="map share">'+mapSVG({piso:0,yoPin:[150,92]})+'</div>'+
      '<p class="lead">'+(on?'Estás compartiendo tu ubicación hasta las <b>'+hastaTxt()+'</b>.':'Tu ubicación será visible para usuarios con sesión iniciada.')+'</p>'+
      '<p class="note" style="margin:6px 0 0;text-align:center">'+esc(nombreDe(NIVELES,S.loc.nivel))+' · '+esc(nombreDe(DURACIONES,S.loc.dur))+' <button class="link" data-a="config">Cambiar</button></p></div>'+
      '<div class="foot">'+(on?'<button class="btn btn-soft" data-a="apagar">Dejar de compartir</button>':'<button class="btn btn-or" data-a="compartir">Compartir ubicación</button>')+'</div>'+tabsBar('home')+'</section>';
  },
  config:function(){
    var c=S.cfg;
    return '<section class="screen">'+header('Configuración de ubicación','ubicacion')+'<div class="body">'+
      '<h3 class="sec">Nivel de detalle</h3><div class="opts" role="radiogroup" aria-label="Nivel de detalle">'+NIVELES.map(function(n){return opcion('nivel',n[0],c.nivel,n[3],n[1],esc(n[2]))}).join('')+'</div>'+
      '<h3 class="sec">Duración</h3><label class="dur">'+ic('clock')+'<select data-cfg="dur" aria-label="Duración">'+DURACIONES.map(function(d){return '<option value="'+d[0]+'"'+(c.dur===d[0]?' selected':'')+'>'+d[1]+'</option>'}).join('')+'</select></label>'+
      '<p class="note" style="margin:10px 0 0">Al terminar el tiempo, tu ubicación se apaga sola.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="guardarcfg">Guardar</button></div>'+tabsBar('home')+'</section>';
  },

  /* ----- Personal autorizado: eventos ----- */

  miseventos:function(){
    var l=EVENTOS.filter(function(e){return S.user&&e.by===S.user.u&&enRango(e,S.mtab)}).sort(porFecha);
    return '<section class="screen">'+header('Mis eventos','home')+chips('mtab',S.mtab,[['todos','Todos'],['hoy','Hoy'],['semana','Esta semana']])+
      '<div class="list fabpad">'+(l.length?l.map(function(e){return item(destinoEvento(e),false,'verev')}).join(''):sinResultados('No hay eventos aquí. Crea el primero.'))+'</div>'+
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
  // la lista (ver=true): Editar / Borrar.
  confirmar:function(){
    var e=S.ed, l=lugById(e.l);
    function fila(a,b){return '<div><dt>'+a+'</dt><dd>'+esc(b)+'</dd></div>'}
    return '<section class="screen">'+header(e.ver?'Evento':'Confirmar evento',e.ver?'miseventos':'crear')+
      '<div class="body"><div class="resumen"><div class="rh"><span class="tl">'+ic('calendar')+'</span><b>'+esc(e.n)+'</b></div><dl>'+
      fila('Lugar',l.n+' · '+piso(l.f))+fila('Fecha',fechaLarga(e.fecha))+fila('Hora',horaTxt(e.h))+fila('Tipo',nombreDe(TIPOS,e.t))+(e.d?fila('Descripción',e.d):'')+'</dl></div></div>'+
      '<div class="foot">'+(e.ver?'<button class="btn btn-or" data-a="editar">Editar</button><button class="btn btn-soft danger" data-a="borrar">Borrar evento</button>'
        :'<button class="btn btn-or" data-a="publicar">'+(e.id?'Guardar cambios':'Publicar evento')+'</button><button class="btn btn-soft" data-a="editar">Editar</button>')+'</div>'+tabsBar('home')+'</section>';
  },
  publicado:function(){
    var nuevo=S.pub.nuevo;
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>'+(nuevo?'¡Evento publicado!':'¡Evento actualizado!')+'</h1>'+
      '<p class="lead">El evento ya está en la agenda y todos pueden verlo.</p>'+destCard(destinoEvento(S.pub.ev))+
      '<div class="foot"><button class="btn btn-teal" data-a="to" data-v="miseventos">Ver mis eventos</button><button class="btn btn-soft" data-a="to" data-v="home">Volver al inicio</button></div>'+tabsBar('home')+'</section>';
  }
};

// Profundidad en el flujo: más profunda entra por la derecha (.fwd), menos profunda por la izquierda (.rev).
var PROFUNDIDAD={splash:0,entrada:1,login:2,home:3,mapa:3,recientes:3,perfil:4,lista:4,ubicacion:4,miseventos:4,
  evento:5,compartir:5,config:5,crear:5,partida:6,confirmar:6,elegirlugar:7,permiso:7,publicado:7,route:8,nav:9,done:10};

var ultima='';
function render(){
  var vista=PANTALLAS[S.screen];
  $('#app').innerHTML=vista?vista():'';
  // Volver a pintar la misma pantalla (cambiar de piso, de filtro…) no repite la animación de entrada.
  var el=$('#app .screen');
  if(el&&ultima===S.screen)el.classList.add('same');
  ultima=S.screen;
  if(S.screen==='lista'&&S._focus){var q=$('#q');if(q)q.focus();S._focus=false}
}
function to(scr){
  var d=PROFUNDIDAD[scr]-PROFUNDIDAD[S.screen];
  S.screen=scr;render();
  var el=$('#app .screen');
  if(el&&d)el.classList.add(d>0?'fwd':'rev');
}

/* ---------- Flujo del destino: partida → (permiso) → ruta ---------- */

function ruta(){buildSteps();S.vista=S.place.f;to('route')}
// Entrar a "Punto de partida": si ya rechazaste el permiso, parte marcada una entrada en vez de tu ubicación.
function abrirPartida(){S.sel=S.geo==='no'?'norte':'aqui';S.olugar=0;S.qp='';to('partida')}

/* ---------- Eventos: un solo listener, una acción por data-a ---------- */

// t = el botón pulsado (t.dataset.v es su valor, t.dataset.focus pide enfocar el buscador).
var ACCIONES={
  start:function(){to('entrada')},
  to:function(t){to(t.dataset.v)},
  tab:function(t){S.pinMapa=null;to(t.dataset.v)},
  rol:function(t){
    if(t.dataset.v==='visitante'){S.user=null;to('home')}
    else{S.loginRol=t.dataset.v;S.err='';to('login')}
  },
  sesion:function(){S.user=null;to('entrada')},
  open:function(t){S.group=t.dataset.v;S.query='';S.cat='todos';S.ev='hoy';S._focus=t.dataset.focus==='1';to('lista')},
  cat:function(t){S.cat=t.dataset.v;render()},
  ev:function(t){S.ev=t.dataset.v;render()},
  pick:function(t){
    S.from=S.screen;S.place=byId(t.dataset.v);S.origin=null;
    if(S.place.g==='eventos')to('evento');else abrirPartida();
  },
  ir:function(){abrirPartida()},
  sel:function(t){
    if(t.dataset.v==='lugar'){S.qp='';to('elegirlugar')}
    else{S.sel=t.dataset.v;render()}
  },
  olugar:function(t){S.olugar=+t.dataset.v;S.sel='lugar';to('partida')},
  // Confirma la partida elegida; "Mi ubicación exacta" pasa antes por el permiso si todavía no lo diste.
  inicio:function(){
    if(S.sel==='aqui'){
      if(S.geo!=='ok'){to('permiso');return}
      S.origin={t:'aqui'};
    }else if(S.sel==='lugar')S.origin={t:'lugar',id:S.olugar};
    else S.origin={t:'punto',k:S.sel};
    ruta();
  },
  permitir:function(){S.geo='ok';S.origin={t:'aqui'};ruta()},
  rechazar:function(){S.geo='no';S.sel='norte';to('partida')},
  modo:function(t){S.modo=t.dataset.v;render()},
  piso:function(t){S.vista=+t.dataset.v;render()},
  go:function(){S.step=0;S.recalc=false;S.vista=pisoPaso();to('nav')},
  next:function(){S.step++;S.vista=pisoPaso();render()},
  // "Todavía no": recalcula desde la ubicación actual (simulada) y retoma la navegación.
  again:function(){
    S.origin={t:'aqui'};buildSteps();S.step=0;S.vista=pisoPaso();S.recalc=true;render();
    setTimeout(function(){if(S.recalc){S.recalc=false;if(S.screen==='nav')render()}},1200);
  },
  // Al llegar, el destino pasa al inicio de "Recientes" sin duplicarse.
  arrive:function(){S.recents=[S.place.id].concat(S.recents.filter(function(x){return x!==S.place.id})).slice(0,6);to('done')},
  vermapa:function(){S.pinMapa=S.place;S.vista=S.place.f;to('mapa')},

  // Ubicación del personal
  config:function(){S.cfg={nivel:S.loc.nivel,dur:S.loc.dur};to('config')},
  nivel:function(t){S.cfg.nivel=t.dataset.v;render()},
  guardarcfg:function(){
    S.loc.nivel=S.cfg.nivel;S.loc.dur=S.cfg.dur;
    if(locActiva()){S.loc.hasta=Date.now()+S.loc.dur*60000;programar()}
    to('ubicacion');
  },
  compartir:function(){S.loc.on=true;S.loc.hasta=Date.now()+S.loc.dur*60000;programar();to('ubicacion')},
  apagar:function(){S.loc.on=false;clearTimeout(tLoc);render()},

  // Eventos del personal
  mtab:function(t){S.mtab=t.dataset.v;render()},
  nuevo:function(){S.ed={id:0,n:'',t:'evento',l:'',fecha:'',h:'',d:'',err:'',ver:false};to('crear')},
  verev:function(t){S.ed=JSON.parse(JSON.stringify(EVENTOS.filter(function(e){return e.id===+t.dataset.v})[0]));S.ed.err='';S.ed.ver=true;to('confirmar')},
  tipo:function(t){S.ed.t=t.dataset.v;render()},
  editar:function(){S.ed.err='';to('crear')},
  publicar:function(){
    var e=S.ed, r={id:e.id,n:e.n,t:e.t,l:+e.l,fecha:e.fecha,h:e.h,d:e.d,by:e.by||S.user.u};
    // Al editar uno de ejemplo no se copia `dia`: desde ahora manda la fecha elegida.
    if(e.id)EVENTOS=EVENTOS.map(function(x){return x.id===e.id?r:x});
    else{r.id=EVENTOS.reduce(function(a,x){return Math.max(a,x.id)},100)+1;EVENTOS.push(r)}
    guardar();S.pub={nuevo:!e.id,ev:r};S.ed=null;to('publicado');
  },
  borrar:function(){
    if(!confirm('¿Borrar "'+S.ed.n+'"?'))return;
    var id=S.ed.id;
    EVENTOS=EVENTOS.filter(function(x){return x.id!==id});
    S.recents=S.recents.filter(function(x){return x!==id});
    guardar();S.ed=null;to('miseventos');
  }
};
var FORMULARIOS={
  // Inicio de sesión simulado: coincide con USUARIOS (datos.js) y con el rol elegido.
  login:function(f){
    var u=f.u.value.trim().toLowerCase(), p=f.p.value;
    var cuenta=USUARIOS.filter(function(x){return x.u===u&&x.p===p&&x.rol===S.loginRol})[0];
    if(!cuenta){S.err='Usuario o contraseña incorrectos.';render();return}
    S.user={n:cuenta.n,rol:cuenta.rol,u:cuenta.u};S.err='';to('home');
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
// copian su valor al borrador (S.ed / S.cfg) para que cambiar de pestaña dentro del formulario no los borre.
function copiar(e){
  var t=e.target;
  if(t.dataset.ed&&S.ed)S.ed[t.dataset.ed]=t.value;
  if(t.dataset.cfg&&S.cfg)S.cfg[t.dataset.cfg]=+t.value;
}
$('#app').addEventListener('input',function(e){
  if(e.target.id==='q'){S.query=e.target.value;$('#list').innerHTML=results()}
  if(e.target.id==='qp'){S.qp=e.target.value;$('#listp').innerHTML=listaPartida()}
  copiar(e);
});
$('#app').addEventListener('change',copiar);
// Si el dispositivo cambia de táctil a ratón (o al revés), repinta para mostrar u ocultar la guía AR.
if(ESCRITORIO.addEventListener)ESCRITORIO.addEventListener('change',render);
render();
})();
