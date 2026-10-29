/*
 * Lógica de Pathnode: estado, pantallas y eventos. Los datos (lugares, iconos, roles, usuarios
 * de ejemplo) viven en datos.js, que se carga antes y publica `window.PN_DATOS`.
 *
 * Flujo de pantallas (S.screen):
 *   splash → entrada → (login) → home ⇄ search → (evento) → permiso → partida → route → nav → done
 *                                  ↘ mapa / recientes / gestionar (pestañas de la barra inferior)
 * El permiso de ubicación se pide DESPUÉS de elegir el destino. Todo está simulado: no hay
 * geolocalización, ni cámara AR, ni servidor. Si aceptas, la ruta parte de "Tu ubicación"; si
 * no, eliges un punto de encuentro o un lugar como partida. La respuesta (S.geo) se recuerda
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
    ICONOS_LUGAR=D.ICONOS_LUGAR, ROLES=D.ROLES, USUARIOS=D.USUARIOS;
var $=function(s){return document.querySelector(s)};

function ic(n){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONOS[n]+'</svg>'}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function piso(f){return f===0?'PB':'Piso '+f}
function sub(p){return esc((p.x?p.x+' · ':'')+p.b+' · '+piso(p.f))}
// Búsqueda sin mayúsculas ni tildes ("Cafetería" se encuentra con "cafeteria").
function norm(s){return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}

/*
 * Lugares: copia editable de D.LUGARES. El personal los cambia en "Gestionar" y se guardan en
 * localStorage (si el navegador lo bloquea, los cambios duran hasta cerrar la página).
 */
var CLAVE='pn_lugares';
var LUGARES=cargar();
function cargar(){
  try{var g=JSON.parse(localStorage.getItem(CLAVE));if(Array.isArray(g))return g}catch(e){}
  return JSON.parse(JSON.stringify(D.LUGARES));
}
function guardar(){try{localStorage.setItem(CLAVE,JSON.stringify(LUGARES))}catch(e){}}
function byId(id){return LUGARES.filter(function(p){return p.id===+id})[0]}

/*
 * Estado único de la app.
 *   screen   pantalla visible          group    grupo de la búsqueda actual
 *   user     {n,rol} con sesión, o null (visitante)   loginRol  rol que se intenta iniciar
 *   from     pantalla desde la que se eligió el destino (a ella vuelve "Volver")
 *   query    texto del buscador        place    destino elegido (objeto de LUGARES)
 *   geo      respuesta al permiso simulado: null (sin preguntar) | 'ok' | 'no'
 *   origin   partida: {t:'aqui'} | {t:'punto',k} | {t:'lugar',id}      pback  pantalla a la que vuelve partida
 *   qp       buscador de partida       modo     'plano' (mapa 2D) | 'ar' (guía AR simulada)
 *   steps    pasos de la ruta (buildSteps)   step  índice del paso actual   recalc  true mientras "recalcula"
 *   recents  ids de destinos alcanzados, el último primero (máx. 6)
 *   gtab     lista que se gestiona ('lugares' | 'eventos')   ed  formulario de edición (o null)
 *   _focus   pide enfocar el buscador en el próximo render (se apaga solo)
 */
var S={screen:'splash',group:'lugares',user:null,loginRol:'',err:'',from:'home',query:'',place:null,geo:null,origin:null,pback:'home',
  qp:'',modo:'plano',step:0,steps:[],recalc:false,recents:[],gtab:'lugares',ed:null};

function esPersonal(){return !!S.user&&S.user.rol==='personal'}

// La guía AR solo existe en teléfono y tableta (puntero táctil); en escritorio (ratón) solo hay Mapa 2D.
var ESCRITORIO=window.matchMedia('(hover:hover) and (pointer:fine)');
function modo(){return ESCRITORIO.matches?'plano':S.modo}
function selModo(){return ESCRITORIO.matches?'':seg('modo',S.modo,[['plano','Mapa 2D'],['ar','Guía AR']])}

/*
 * Pasos de la ruta, calculados con los metros del destino (p.m).
 * Desde un lugar: |m destino − m origen| (mínimo 15 m) + 30 m si es otro edificio; el resto de
 * partidas usan p.m con ajuste: entrada sur +15 m, "Tu ubicación" −20 m.
 * Reparto: 60 % del recorrido recto (mínimo 10 m), 12 m de escaleras si cambia el piso, 40 %
 * hasta el giro final, y un último paso de llegada con 0 m.
 */
function buildSteps(){
  var p=S.place, o=S.origin||{t:'aqui'}, tm=p.m, adj=0, f0=0, org;
  if(o.t==='lugar'){org=byId(o.id);tm=Math.max(15,Math.abs(p.m-org.m)+(org.b!==p.b?30:0));f0=org.f}
  else if(o.t==='punto'&&o.k==='sur')adj=15;
  else if(o.t==='aqui')adj=-20;
  var walk=Math.round(tm*0.6)+adj;
  var st=[{i:'arrow-up',t:'Sigue recto',m:Math.max(10,walk)}];
  if(p.f!==f0) st.push({i:'stairs',t:(p.f>f0?'Sube':'Baja')+' por las escaleras al '+piso(p.f).toLowerCase(),m:12});
  st.push({i:p.turn==='derecha'?'turn-r':'turn-l',t:'Gira a la '+p.turn,m:Math.round(tm*0.4)});
  st.push({i:'pin',t:'Tu destino está adelante',m:0});
  S.steps=st;
}
function total(){return S.steps.reduce(function(a,s){return a+s.m},0)}
function remaining(){return S.steps.slice(S.step).reduce(function(a,s){return a+s.m},0)}
function nombreOrigen(){
  var o=S.origin||{t:'aqui'};
  if(o.t==='lugar')return byId(o.id).n;
  if(o.t==='punto')return PUNTOS.filter(function(x){return x[0]===o.k})[0][2];
  return 'Tu ubicación';
}

/* ---------- Piezas de HTML que se repiten entre pantallas ---------- */

function header(title,back){return '<header class="hd"><button class="ib" data-a="'+back+'" aria-label="Volver">'+ic('chev-l')+'</button><h2>'+title+'</h2></header>'}
function titleHeader(title){return '<header class="hd"><h2 style="padding-left:12px">'+title+'</h2></header>'}
function item(p){return '<button class="li" data-a="pick" data-v="'+p.id+'"><span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small></span>'+ic('chev-r')+'</button>'}
// Tarjeta del destino elegido (evento, permiso, partida, ruta y llegada).
function destCard(p){return '<div class="dest"><span class="tl">'+ic(p.k)+'</span><div><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small></div></div>'}
function pinLogo(w,h,dot){return '<svg width="'+w+'" height="'+h+'" viewBox="-14 -26 28 28" aria-hidden="true"><path d="'+PIN+'" fill="#FF7A3D"/><circle cy="-19" r="4.6" fill="'+dot+'"/></svg>'}
function results(){
  var q=norm(S.query).split(/\s+/).filter(Boolean);
  var r=LUGARES.filter(function(p){var h=norm(p.n+' '+(p.x||'')+' '+p.b+' '+piso(p.f));return p.g===S.group&&q.every(function(w){return h.indexOf(w)>-1})});
  return r.length?r.map(item).join(''):'<p class="none">No hay resultados para esa búsqueda.</p>';
}
function tabsBar(cur){
  var T=[['home','home','Inicio'],['mapa','map','Mapa'],['recientes','clock','Recientes']];
  if(esPersonal())T.push(['gestionar','briefcase','Gestionar']);
  return '<nav class="tabs" aria-label="Secciones">'+T.map(function(t){return '<button class="tab" data-a="tab" data-v="'+t[0]+'" '+(cur===t[0]?'aria-current="page"':'')+'>'+ic(t[1])+t[2]+'</button>'}).join('')+'</nav>';
}
function seg(accion,actual,opciones){
  return '<div class="seg" role="radiogroup">'+opciones.map(function(o){return '<button role="radio" aria-checked="'+(actual===o[0])+'" data-a="'+accion+'" data-v="'+o[0]+'">'+o[1]+'</button>'}).join('')+'</div>';
}
// Lista de partidas: puntos de encuentro y lugares (todos menos el destino) que coinciden con S.qp.
function listaPartida(){
  var q=norm(S.qp).split(/\s+/).filter(Boolean);
  function ok(t){var h=norm(t);return q.every(function(w){return h.indexOf(w)>-1})}
  var pts=PUNTOS.filter(function(x){return ok(x[2])});
  var lug=LUGARES.filter(function(p){return p.g==='lugares'&&p.id!==S.place.id&&ok(p.n+' '+p.b)});
  function fila(v,i,n,s){return '<button class="li" data-a="partida" data-v="'+v+'"><span class="tl">'+ic(i)+'</span><span class="tx"><b>'+esc(n)+'</b><small>'+s+'</small></span>'+ic('chev-r')+'</button>'}
  var h='';
  if(pts.length)h+='<h3 class="sec">Puntos de encuentro</h3>'+pts.map(function(x){return fila('punto:'+x[0],x[1],x[2],x[3])}).join('');
  if(lug.length)h+='<h3 class="sec">Lugares</h3>'+lug.map(function(p){return fila('lugar:'+p.id,p.k,p.n,sub(p))}).join('');
  return h||'<p class="none">No hay resultados para esa búsqueda.</p>';
}
// Plano de ejemplo (siempre el mismo dibujo). plain=true: solo el plano de la pestaña Mapa;
// plain=false: además la ruta animada, el punto de partida, el pin de destino y el piso.
function mapSVG(plain){
  var f=S.place?S.place.f:0;
  return '<svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid slice" aria-label="'+(plain?'Plano del edificio':'Mapa de la ruta')+'" role="img">'+
   '<rect width="300" height="180" fill="#E6EBEE"/>'+
   '<rect x="16" y="16" width="70" height="50" rx="4" fill="#D6DDE2"/><rect x="100" y="16" width="70" height="50" rx="4" fill="#D6DDE2"/><rect x="214" y="16" width="70" height="50" rx="4" '+(plain?'fill="#D6DDE2"':'fill="#FFE2D3" stroke="#FF7A3D" stroke-width="1.5"')+'/>'+
   '<rect x="16" y="114" width="70" height="50" rx="4" fill="#D6DDE2"/><rect x="100" y="114" width="70" height="50" rx="4" fill="#D6DDE2"/><rect x="214" y="114" width="70" height="50" rx="4" fill="#D6DDE2"/>'+
   '<rect x="8" y="76" width="284" height="28" fill="#FAFBFC"/>'+
   (plain?'':'<path class="route" d="M40 90H249V50" fill="none" stroke="#14B8A6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 6"/>'+
   '<circle cx="40" cy="90" r="11" fill="#14B8A6" opacity=".25"/><circle cx="40" cy="90" r="6.5" fill="#14B8A6" stroke="#fff" stroke-width="2.6"/>'+
   '<g transform="translate(249 56)"><path d="'+PIN+'" fill="#FF7A3D" stroke="#fff" stroke-width="1.6"/><circle cy="-19" r="4" fill="#fff"/></g>')+'</svg>'+
   (plain?'':'<span class="chipf">'+piso(f)+'</span>');
}
function campo(id,etq,valor,extra){return '<label class="fld"><span>'+etq+'</span><input name="'+id+'" value="'+esc(valor)+'" autocomplete="off" '+(extra||'')+'></label>'}

/* ---------- Pantallas: cada una devuelve su HTML a partir de S ---------- */

var PANTALLAS={
  splash:function(){
    return '<section class="screen splash">'+pinLogo(74,92,'#0A2033')+'<h1>Pathnode</h1><p>Te guía dentro de cualquier edificio</p><div class="foot"><button class="btn btn-or" data-a="start">Comenzar '+ic('arrow-r')+'</button></div></section>';
  },
  entrada:function(){
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1></div><h2 class="ask">¿Cómo entras?</h2>'+
      '<div class="cards">'+Object.keys(ROLES).map(function(k){var r=ROLES[k];return '<button class="card" data-a="rol" data-v="'+k+'"><span class="ct" style="background:'+r[3]+'">'+ic(r[2])+'</span><span class="tx"><b>'+r[0]+'</b><small>'+r[1]+'</small></span>'+ic('chev-r')+'</button>'}).join('')+'</div></div></section>';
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
    var quien=S.user?esc(S.user.n)+' · '+ROLES[S.user.rol][0]:'Visitante';
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1></div>'+
      '<div class="who"><span>'+quien+'</span><button class="link" data-a="sesion">'+(S.user?'Cerrar sesión':'Iniciar sesión')+'</button></div>'+
      '<h2 class="ask">¿Qué deseas encontrar?</h2>'+
      '<button class="search" data-a="open" data-v="lugares" data-focus="1">'+ic('search')+'Buscar lugar, profesor o evento</button>'+
      '<div class="cards">'+Object.keys(GRUPOS).map(function(k){var g=GRUPOS[k],bloq=k==='profesores'&&!S.user;
        return '<button class="card" data-a="'+(bloq?'bloqueado':'open')+'" data-v="'+k+'"><span class="ct" style="background:'+g[3]+'">'+ic(g[2])+'</span><span class="tx"><b>'+g[0]+'</b><small>'+(bloq?'Solo con sesión':g[1])+'</small></span>'+ic(bloq?'lock':'chev-r')+'</button>'}).join('')+'</div>'+
      '<h3 class="sec">Destinos frecuentes</h3><div class="freq">'+FRECUENTES.filter(function(f){return byId(f[0])}).map(function(f){var q=byId(f[0]);return '<button class="fq" data-a="pick" data-v="'+q.id+'"><span class="th" style="background:'+f[2]+'">'+ic(f[1])+'</span><span class="l">'+esc(q.n)+'</span></button>'}).join('')+'</div></div>'+tabsBar('home')+'</section>';
  },
  mapa:function(){
    return '<section class="screen">'+titleHeader('Mapa')+'<div class="plan">'+mapSVG(true)+'</div><p class="note">Plano de ejemplo del edificio. Busca un lugar para ver tu ruta sobre el plano.</p><div class="foot"><button class="btn btn-or" data-a="open" data-v="lugares" data-focus="1">Buscar un lugar</button></div>'+tabsBar('mapa')+'</section>';
  },
  recientes:function(){
    var r=S.recents.filter(byId);
    return '<section class="screen">'+titleHeader('Recientes')+'<div class="list">'+(r.length?r.map(function(id){return item(byId(id))}).join(''):'<p class="none">Aún no has llegado a ningún lugar. Tus destinos recientes aparecerán aquí.</p>')+'</div>'+tabsBar('recientes')+'</section>';
  },
  search:function(){
    var G=GRUPOS[S.group];
    return '<section class="screen">'+header(G[0],'home')+'<label class="search">'+ic('search')+'<input id="q" type="text" autocomplete="off" placeholder="'+G[4]+'" value="'+esc(S.query)+'" aria-label="'+G[4]+'"></label><div class="list" id="list">'+results()+'</div></section>';
  },
  evento:function(){
    var p=S.place;
    return '<section class="screen">'+header('Evento','from')+destCard(p)+
      '<p class="note">Sede: <b>'+esc(p.b)+'</b>, '+piso(p.f).toLowerCase()+'.</p>'+
      '<div class="foot"><button class="btn btn-or" data-a="ir">Ir a la sede '+ic('arrow-r')+'</button></div></section>';
  },
  permiso:function(){
    return '<section class="screen">'+header('Tu ubicación','pback')+destCard(S.place)+
      '<div class="perm"><span class="checkc">'+ic('pin')+'</span><h2>¿Usamos tu ubicación?</h2><p>Así trazamos la ruta desde donde estás. Es una simulación: no se usa tu ubicación real.</p></div>'+
      '<div class="foot"><button class="btn btn-or" data-a="permitir">Permitir ubicación</button><button class="btn btn-soft" data-a="rechazar">Elegir punto de partida</button></div></section>';
  },
  partida:function(){
    return '<section class="screen">'+header('Punto de partida','pback')+destCard(S.place)+
      '<label class="search" style="margin-top:12px">'+ic('search')+'<input id="qp" type="text" autocomplete="off" placeholder="Buscar punto de encuentro o lugar" value="'+esc(S.qp)+'" aria-label="Buscar punto de partida"></label>'+
      '<div class="list" id="listp">'+listaPartida()+'</div></section>';
  },
  route:function(){
    return '<section class="screen rt">'+header('Ruta a tu destino','rback')+destCard(S.place)+
      '<div class="from"><span>Desde</span><b>'+esc(nombreOrigen())+'</b><button class="link" data-a="cambiar">Cambiar inicio</button></div>'+
      '<div class="stats"><div style="display:flex;gap:10px;align-items:center">'+ic('clock')+'<div><b>'+Math.max(1,Math.ceil(total()/30))+' min</b><small>Tiempo estimado</small></div></div><div style="display:flex;gap:10px;align-items:center">'+ic('route')+'<div><b>'+total()+' m</b><small>Distancia total</small></div></div></div>'+
      '<div class="map">'+mapSVG()+'</div>'+selModo()+
      '<div class="foot"><button class="btn btn-or" data-a="go">Iniciar navegación '+ic('arrow-r')+'</button></div></section>';
  },
  nav:function(){
    var p=S.place, s=S.steps[S.step], last=S.step===S.steps.length-1;
    var banner='<div class="banner"><button class="ib" data-a="route" aria-label="Terminar navegación">'+ic('x')+'</button><div class="t"><b>'+esc(p.n)+'</b><span>'+piso(p.f)+' · '+esc(p.b)+'</span></div><div class="d"><b>'+remaining()+' m</b><span>restantes</span></div></div>'+selModo();
    if(S.recalc)return '<section class="screen nav">'+banner+'<div class="big" role="status"><div class="circle">'+ic('route')+'</div><h2>Recalculando ruta…</h2><p>Buscando el mejor camino</p></div></section>';
    var ar=modo()==='ar';
    var cuerpo=ar
      ?'<div class="big" role="status" aria-live="polite"><div class="circle">'+ic(s.i)+'</div><h2>'+s.t+'</h2><p>'+(s.m?'durante '+s.m+' m':'Ya casi llegas')+'</p><small>Simulación de guía AR</small></div>'
      :'<div class="map">'+mapSVG()+'</div><div class="inst" role="status" aria-live="polite">'+ic(s.i)+'<div><b>'+s.t+'</b><small>'+(s.m?'durante '+s.m+' m':'Ya casi llegas')+'</small></div></div>';
    return '<section class="screen nav'+(ar?'':' np')+'">'+banner+cuerpo+
      '<div class="dots" aria-hidden="true">'+S.steps.map(function(_,i){return '<i class="'+(i<=S.step?'on':'')+'"></i>'}).join('')+'</div>'+
      '<div class="foot">'+(last?'<button class="btn btn-teal" data-a="arrive">Sí, llegué '+ic('check')+'</button><button class="btn btn-soft" data-a="again">Todavía no</button>'
        :'<button class="btn btn-teal" data-a="next">Siguiente indicación '+ic('arrow-r')+'</button>')+'</div></section>';
  },
  done:function(){
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>¡Llegaste!</h1>'+destCard(S.place)+
      '<div class="foot"><button class="btn btn-teal" data-a="open" data-v="lugares" data-focus="1">Buscar otro lugar</button><button class="btn btn-soft" data-a="home">Volver al inicio</button></div></section>';
  },
  gestionar:function(){
    var ev=S.gtab==='eventos';
    var l=LUGARES.filter(function(p){return p.g===S.gtab});
    return '<section class="screen">'+titleHeader('Gestionar')+seg('gtab',S.gtab,[['lugares','Lugares'],['eventos','Eventos']])+
      '<div class="list">'+(l.length?l.map(function(p){
        return '<div class="li"><span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+esc(p.n)+'</b><small>'+sub(p)+'</small></span>'+
          '<button class="ib" data-a="edit" data-v="'+p.id+'" aria-label="Editar '+esc(p.n)+'">'+ic('edit')+'</button>'+
          '<button class="ib" data-a="del" data-v="'+p.id+'" aria-label="Borrar '+esc(p.n)+'">'+ic('trash')+'</button></div>'}).join(''):'<p class="none">No hay '+S.gtab+'. Agrega el primero.</p>')+
      '<button class="btn btn-or" data-a="nuevo">'+ic('plus')+(ev?' Agregar evento':' Agregar lugar')+'</button>'+
      '<button class="link" data-a="restaurar">Restaurar datos de ejemplo</button></div>'+tabsBar('gestionar')+'</section>';
  },
  editar:function(){
    var e=S.ed, ev=e.g==='eventos';
    return '<section class="screen">'+header((e.id?'Editar ':'Agregar ')+(ev?'evento':'lugar'),'gestionar')+'<form class="form" data-f="editar">'+
      campo('n',ev?'Nombre del evento':'Nombre',e.n,'required')+
      campo('x',ev?'Fecha y hora':'Detalle (opcional)',e.x||'',ev?'placeholder="Hoy · 3:00 pm"':'')+
      campo('b','Edificio',e.b,'required')+
      '<div class="two">'+campo('f','Piso (0 = PB)',e.f,'type="number" min="0" max="20" required')+campo('m','Metros desde la entrada',e.m,'type="number" min="10" max="500" required')+'</div>'+
      '<label class="fld"><span>Giro final</span><select name="turn"><option value="derecha"'+(e.turn==='derecha'?' selected':'')+'>Derecha</option><option value="izquierda"'+(e.turn==='izquierda'?' selected':'')+'>Izquierda</option></select></label>'+
      (ev?'':'<label class="fld"><span>Icono</span><select name="k">'+ICONOS_LUGAR.map(function(i){return '<option value="'+i[0]+'"'+(e.k===i[0]?' selected':'')+'>'+i[1]+'</option>'}).join('')+'</select></label>')+
      (e.err?'<p class="err" role="alert">'+e.err+'</p>':'')+
      '<div class="foot" style="padding:0;margin-top:auto"><button class="btn btn-or" type="submit">Guardar</button></div></form></section>';
  }
};

// Profundidad en el flujo: más profunda entra por la derecha (.fwd), menos profunda por la izquierda (.rev).
var PROFUNDIDAD={splash:0,entrada:1,login:2,home:3,mapa:3,recientes:3,gestionar:3,editar:4,search:4,evento:5,permiso:5,partida:6,route:7,nav:8,done:9};

function render(){
  var vista=PANTALLAS[S.screen];
  $('#app').innerHTML=vista?vista():'';
  if(S.screen==='search'&&S._focus){var q=$('#q');if(q)q.focus();S._focus=false}
}
function to(scr){
  var d=PROFUNDIDAD[scr]-PROFUNDIDAD[S.screen];
  S.screen=scr;render();
  var el=$('#app .screen');
  if(el&&d)el.classList.add(d>0?'fwd':'rev');
}

/* ---------- Flujo del destino: permiso (simulado) → partida → ruta ---------- */

function ruta(){buildSteps();to('route')}
// Destino ya elegido: pide el permiso solo la primera vez; luego recuerda la respuesta.
function afterPick(){
  if(S.geo==='ok'){S.origin={t:'aqui'};ruta()}
  else if(S.geo==='no')abrirPartida();
  else{S.pback=S.place.g==='eventos'?'evento':S.from;to('permiso')}
}
function abrirPartida(){S.pback=S.screen;S.qp='';to('partida')}

/* ---------- Eventos: un solo listener, una acción por data-a ---------- */

// t = el botón pulsado (t.dataset.v es su valor, t.dataset.focus pide enfocar el buscador).
var ACCIONES={
  start:function(){to('entrada')},
  home:function(){to('home')},
  tab:function(t){to(t.dataset.v)},
  rol:function(t){
    if(t.dataset.v==='visitante'){S.user=null;to('home')}
    else{S.loginRol=t.dataset.v;S.err='';to('login')}
  },
  sesion:function(){S.user=null;to('entrada')},
  bloqueado:function(){S.loginRol='estudiante';S.err='';to('entrada')},
  open:function(t){S.group=t.dataset.v;S.query='';S._focus=t.dataset.focus==='1';to('search')},
  from:function(){to(S.from)},
  pback:function(){to(S.pback)},
  entrada:function(){to('entrada')},
  // Desde la ruta vuelve a la pantalla anterior al destino (la partida se cambia con "Cambiar inicio";
  // si volviera a partida, su "Volver" regresaría a la ruta y quedaría un bucle).
  rback:function(){to(S.place.g==='eventos'?'evento':S.from)},
  pick:function(t){
    S.from=S.screen;S.place=byId(t.dataset.v);S.origin=null;
    if(S.place.g==='eventos')to('evento');else afterPick();
  },
  ir:function(){afterPick()},
  permitir:function(){S.geo='ok';S.origin={t:'aqui'};ruta()},
  rechazar:function(){S.geo='no';abrirPartida()},
  partida:function(t){
    var v=t.dataset.v.split(':');
    S.origin=v[0]==='lugar'?{t:'lugar',id:+v[1]}:{t:'punto',k:v[1]};
    ruta();
  },
  cambiar:function(){abrirPartida()},
  modo:function(t){S.modo=t.dataset.v;render()},
  route:function(){to('route')},
  go:function(){S.step=0;S.recalc=false;to('nav')},
  next:function(){S.step++;render()},
  // "Todavía no": recalcula desde la ubicación actual (simulada) y retoma la navegación.
  again:function(){
    S.origin={t:'aqui'};buildSteps();S.step=0;S.recalc=true;render();
    setTimeout(function(){if(S.recalc){S.recalc=false;if(S.screen==='nav')render()}},1200);
  },
  // Al llegar, el destino pasa al inicio de "Recientes" sin duplicarse.
  arrive:function(){S.recents=[S.place.id].concat(S.recents.filter(function(x){return x!==S.place.id})).slice(0,6);to('done')},
  gtab:function(t){S.gtab=t.dataset.v;render()},
  nuevo:function(){S.ed={id:0,g:S.gtab,n:'',x:'',b:'',f:0,m:40,turn:'derecha',k:S.gtab==='eventos'?'calendar':'users',err:''};to('editar')},
  edit:function(t){var p=byId(t.dataset.v);S.ed=JSON.parse(JSON.stringify(p));S.ed.id=p.id;S.ed.err='';to('editar')},
  gestionar:function(){to('gestionar')},
  del:function(t){
    var p=byId(t.dataset.v);
    if(!confirm('¿Borrar "'+p.n+'"?'))return;
    LUGARES=LUGARES.filter(function(x){return x.id!==p.id});
    S.recents=S.recents.filter(function(x){return x!==p.id});
    guardar();render();
  },
  restaurar:function(){
    if(!confirm('¿Restaurar los lugares y eventos de ejemplo? Se pierden tus cambios.'))return;
    LUGARES=JSON.parse(JSON.stringify(D.LUGARES));S.recents=[];guardar();render();
  }
};

var FORMULARIOS={
  // Inicio de sesión simulado: coincide con USUARIOS (datos.js) y con el rol elegido.
  login:function(f){
    var u=f.u.value.trim().toLowerCase(), p=f.p.value;
    var cuenta=USUARIOS.filter(function(x){return x.u===u&&x.p===p&&x.rol===S.loginRol})[0];
    if(!cuenta){S.err='Usuario o contraseña incorrectos.';render();return}
    S.user={n:cuenta.n,rol:cuenta.rol};S.err='';to('home');
  },
  editar:function(f){
    var e=S.ed;
    e.n=f.n.value.trim();e.x=f.x.value.trim();e.b=f.b.value.trim();e.f=Math.round(+f.f.value);e.m=Math.round(+f.m.value);
    e.turn=f.turn.value;if(f.k)e.k=f.k.value;
    if(!e.n||!e.b||!(e.f>=0)||!(e.m>=10)){e.err='Revisa los campos: nombre, edificio, piso (0 o más) y metros (10 o más).';render();return}
    var d={id:e.id,g:e.g,n:e.n,b:e.b,f:e.f,m:e.m,turn:e.turn,k:e.k};
    if(e.x)d.x=e.x;
    if(e.id)LUGARES=LUGARES.map(function(p){return p.id===e.id?d:p});
    else{d.id=LUGARES.reduce(function(a,p){return Math.max(a,p.id)},0)+1;LUGARES.push(d)}
    guardar();S.ed=null;to('gestionar');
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
$('#app').addEventListener('input',function(e){
  if(e.target.id==='q'){S.query=e.target.value;$('#list').innerHTML=results()}
  if(e.target.id==='qp'){S.qp=e.target.value;$('#listp').innerHTML=listaPartida()}
});
// Si el dispositivo cambia de táctil a ratón (o al revés), repinta para mostrar u ocultar la guía AR.
if(ESCRITORIO.addEventListener)ESCRITORIO.addEventListener('change',render);
render();
})();
