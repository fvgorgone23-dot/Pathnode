/*
 * Lógica de Pathnode: estado, pantallas y eventos. Los datos (lugares, iconos, orígenes)
 * viven en datos.js, que se carga antes y publica `window.PN_DATOS`.
 *
 * Flujo de pantallas (S.screen):
 *   splash → home ⇄ search → origin → route → nav → done
 *                ↘ mapa / recientes (pestañas de la barra inferior)
 *
 * Cómo funciona: una sola función render() vuelve a pintar #app con el HTML de la pantalla
 * actual (PANTALLAS[S.screen]). Los botones llevan data-a (acción) y data-v (valor) y un único
 * listener de clic en #app los despacha (ACCIONES). No hay framework ni dependencias.
 */
(function(){
'use strict';
var D=window.PN_DATOS, ICONOS=D.ICONOS, PIN=D.PIN, LUGARES=D.LUGARES, GRUPOS=D.GRUPOS, FRECUENTES=D.FRECUENTES, ORIGENES=D.ORIGENES;
var $=function(s){return document.querySelector(s)};

function ic(n){return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ICONOS[n]+'</svg>'}
function byId(id){return LUGARES.filter(function(p){return p.id===+id})[0]}
function piso(f){return f===0?'PB':'Piso '+f}
function sub(p){return (p.x?p.x+' · ':'')+p.b+' · '+piso(p.f)}
// Búsqueda sin mayúsculas ni tildes ("Cafetería" se encuentra con "cafeteria").
function norm(s){return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}

/*
 * Estado único de la app.
 *   screen   pantalla visible          group    grupo de la búsqueda actual
 *   from     pantalla a la que vuelve "Volver" desde origin (la que abrió el destino)
 *   query    texto del buscador        place    destino elegido (objeto de LUGARES)
 *   origin   clave de ORIGENES         step     índice del paso actual en steps
 *   steps    pasos de la ruta (buildSteps)   recents  ids de destinos alcanzados, el último primero (máx. 6)
 *   _focus   pide enfocar el buscador en el próximo render (se apaga solo)
 */
var S={screen:'splash',group:'lugares',from:'home',query:'',place:null,origin:'norte',step:0,steps:[],recents:[]};

/*
 * Pasos de la ruta, calculados con las distancias del destino (p.m = metros totales aprox.).
 * Ajuste por origen: la entrada sur suma 15 m y "estoy en este punto" resta 20 m.
 * Reparto: 60 % del recorrido recto (mínimo 10 m), 12 m de escaleras si el piso no es la
 * planta baja, 40 % hasta el giro final, y un último paso de llegada con 0 m.
 */
function buildSteps(){
  var p=S.place, walk=Math.round(p.m*0.6)+(S.origin==='sur'?15:0)-(S.origin==='aqui'?20:0);
  var st=[{i:'arrow-up',t:'Sigue recto',m:Math.max(10,walk)}];
  if(p.f>0) st.push({i:'stairs',t:'Sube por las escaleras al '+piso(p.f).toLowerCase(),m:12});
  st.push({i:p.turn==='derecha'?'turn-r':'turn-l',t:'Gira a la '+p.turn,m:Math.round(p.m*0.4)});
  st.push({i:'pin',t:'Tu destino está adelante',m:0});
  S.steps=st;
}
function total(){return S.steps.reduce(function(a,s){return a+s.m},0)}
function remaining(){return S.steps.slice(S.step).reduce(function(a,s){return a+s.m},0)}

/* ---------- Piezas de HTML que se repiten entre pantallas ---------- */

function header(title,back){return '<header class="hd"><button class="ib" data-a="'+back+'" aria-label="Volver">'+ic('chev-l')+'</button><h2>'+title+'</h2></header>'}
function titleHeader(title){return '<header class="hd"><h2 style="padding-left:12px">'+title+'</h2></header>'}
function item(p){return '<button class="li" data-a="pick" data-v="'+p.id+'"><span class="tl">'+ic(p.k)+'</span><span class="tx"><b>'+p.n+'</b><small>'+sub(p)+'</small></span>'+ic('chev-r')+'</button>'}
// Tarjeta del destino elegido (origen, ruta y llegada).
function destCard(p){return '<div class="dest"><span class="tl">'+ic(p.k)+'</span><div><b>'+p.n+'</b><small>'+sub(p)+'</small></div></div>'}
function pinLogo(w,h,dot){return '<svg width="'+w+'" height="'+h+'" viewBox="-14 -26 28 28" aria-hidden="true"><path d="'+PIN+'" fill="#FF7A3D"/><circle cy="-19" r="4.6" fill="'+dot+'"/></svg>'}
function results(){
  var q=norm(S.query).split(/\s+/).filter(Boolean);
  var r=LUGARES.filter(function(p){var h=norm(p.n+' '+sub(p));return p.g===S.group&&q.every(function(w){return h.indexOf(w)>-1})});
  return r.length?r.map(item).join(''):'<p class="none">No hay resultados para esa búsqueda.</p>';
}
function tabsBar(cur){
  var T=[['home','home','Inicio'],['mapa','map','Mapa'],['recientes','clock','Recientes']];
  return '<nav class="tabs" aria-label="Secciones">'+T.map(function(t){return '<button class="tab" data-a="tab" data-v="'+t[0]+'" '+(cur===t[0]?'aria-current="page"':'')+'>'+ic(t[1])+t[2]+'</button>'}).join('')+'</nav>';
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

/* ---------- Pantallas: cada una devuelve su HTML a partir de S ---------- */

var PANTALLAS={
  splash:function(){
    return '<section class="screen splash">'+pinLogo(74,92,'#0A2033')+'<h1>Pathnode</h1><p>Te guía dentro de cualquier edificio</p><div class="foot"><button class="btn btn-or" data-a="start">Comenzar '+ic('arrow-r')+'</button></div></section>';
  },
  home:function(){
    return '<section class="screen"><div class="body"><div class="brand">'+pinLogo(26,30,'#F6F8F9')+'<h1>Pathnode</h1></div>'+
      '<h2 class="ask">¿Qué deseas encontrar?</h2>'+
      '<button class="search" data-a="open" data-v="lugares" data-focus="1">'+ic('search')+'Buscar lugar, profesor o evento</button>'+
      '<div class="cards">'+Object.keys(GRUPOS).map(function(k){var g=GRUPOS[k];return '<button class="card" data-a="open" data-v="'+k+'"><span class="ct" style="background:'+g[3]+'">'+ic(g[2])+'</span><span class="tx"><b>'+g[0]+'</b><small>'+g[1]+'</small></span>'+ic('chev-r')+'</button>'}).join('')+'</div>'+
      '<h3 class="sec">Destinos frecuentes</h3><div class="freq">'+FRECUENTES.map(function(f){var q=byId(f[0]);return '<button class="fq" data-a="pick" data-v="'+q.id+'"><span class="th" style="background:'+f[2]+'">'+ic(f[1])+'</span><span class="l">'+q.n+'</span></button>'}).join('')+'</div></div>'+tabsBar('home')+'</section>';
  },
  mapa:function(){
    return '<section class="screen">'+titleHeader('Mapa')+'<div class="plan">'+mapSVG(true)+'</div><p class="note">Plano de ejemplo del edificio. Busca un lugar para ver tu ruta sobre el plano.</p><div class="foot"><button class="btn btn-or" data-a="open" data-v="lugares" data-focus="1">Buscar un lugar</button></div>'+tabsBar('mapa')+'</section>';
  },
  recientes:function(){
    return '<section class="screen">'+titleHeader('Recientes')+'<div class="list">'+(S.recents.length?S.recents.map(function(id){return item(byId(id))}).join(''):'<p class="none">Aún no has llegado a ningún lugar. Tus destinos recientes aparecerán aquí.</p>')+'</div>'+tabsBar('recientes')+'</section>';
  },
  search:function(){
    var G=GRUPOS[S.group];
    return '<section class="screen">'+header(G[0],'home')+'<label class="search">'+ic('search')+'<input id="q" type="text" autocomplete="off" placeholder="'+G[4]+'" value="'+S.query.replace(/"/g,'&quot;')+'" aria-label="'+G[4]+'"></label><div class="list" id="list">'+results()+'</div></section>';
  },
  origin:function(){
    return '<section class="screen">'+header('Confirmar origen','back')+destCard(S.place)+
      '<p style="margin:16px 16px 4px;font-weight:700">Selecciona tu punto de inicio</p><div class="opts" role="radiogroup">'+
      ORIGENES.map(function(o){return '<button class="opt" role="radio" aria-checked="'+(S.origin===o[0])+'" data-a="origin" data-v="'+o[0]+'">'+ic(o[1])+o[2]+'<span class="rd"></span></button>'}).join('')+
      '</div><div class="foot"><button class="btn btn-or" data-a="route">Confirmar inicio</button></div></section>';
  },
  route:function(){
    return '<section class="screen">'+header('Ruta a tu destino','origin')+destCard(S.place)+
      '<div class="stats"><div style="display:flex;gap:10px;align-items:center">'+ic('clock')+'<div><b>'+Math.max(1,Math.ceil(total()/30))+' min</b><small>Tiempo estimado</small></div></div><div style="display:flex;gap:10px;align-items:center">'+ic('route')+'<div><b>'+total()+' m</b><small>Distancia total</small></div></div></div>'+
      '<div class="map">'+mapSVG()+'</div><div class="foot"><button class="btn btn-or" data-a="go">Iniciar navegación '+ic('arrow-r')+'</button></div></section>';
  },
  nav:function(){
    var p=S.place, s=S.steps[S.step], last=S.step===S.steps.length-1;
    return '<section class="screen nav"><div class="banner"><button class="ib" data-a="route" aria-label="Terminar navegación">'+ic('x')+'</button><div class="t"><b>'+p.n+'</b><span>'+piso(p.f)+' · '+p.b+'</span></div><div class="d"><b>'+remaining()+' m</b><span>restantes</span></div></div>'+
      '<div class="big" role="status" aria-live="polite"><div class="circle">'+ic(s.i)+'</div><h2>'+s.t+'</h2><p>'+(s.m?'durante '+s.m+' m':'Ya casi llegas')+'</p></div>'+
      '<div class="dots" aria-hidden="true">'+S.steps.map(function(_,i){return '<i class="'+(i<=S.step?'on':'')+'"></i>'}).join('')+'</div>'+
      '<div class="foot"><button class="btn btn-teal" data-a="'+(last?'arrive':'next')+'">'+(last?'Llegué al destino':'Siguiente indicación')+' '+ic(last?'check':'arrow-r')+'</button></div></section>';
  },
  done:function(){
    return '<section class="screen done"><div class="checkc">'+ic('check')+'</div><h1>¡Llegaste!</h1>'+destCard(S.place)+
      '<div class="foot"><button class="btn btn-teal" data-a="open" data-v="lugares" data-focus="1">Buscar otro lugar</button><button class="btn btn-soft" data-a="home">Volver al inicio</button></div></section>';
  }
};

function render(){
  var vista=PANTALLAS[S.screen];
  $('#app').innerHTML=vista?vista():'';
  if(S.screen==='search'&&S._focus){var q=$('#q');if(q)q.focus();S._focus=false}
}
function to(scr){S.screen=scr;render()}

/* ---------- Eventos: un solo listener, una acción por data-a ---------- */

// t = el botón pulsado (t.dataset.v es su valor, t.dataset.focus pide enfocar el buscador).
var ACCIONES={
  start:function(){to('home')},
  home:function(){to('home')},
  tab:function(t){to(t.dataset.v)},
  open:function(t){S.group=t.dataset.v;S.query='';S._focus=t.dataset.focus==='1';to('search')},
  back:function(){to(S.from)},
  pick:function(t){S.from=S.screen;S.place=byId(t.dataset.v);S.origin='norte';to('origin')},
  // En la pantalla origin elige un punto de inicio (y devuelve el foco al botón para teclado);
  // desde la ruta (botón volver) regresa a la pantalla origin.
  origin:function(t){
    var v=t.dataset.v;
    if(S.screen==='origin'&&v){S.origin=v;render();var b=$('.opt[data-v="'+v+'"]');if(b)b.focus()}
    else to('origin');
  },
  route:function(){buildSteps();to('route')},
  go:function(){S.step=0;to('nav')},
  next:function(){S.step++;render()},
  // Al llegar, el destino pasa al inicio de "Recientes" sin duplicarse.
  arrive:function(){S.recents=[S.place.id].concat(S.recents.filter(function(x){return x!==S.place.id})).slice(0,6);to('done')}
};

$('#app').addEventListener('click',function(e){
  var t=e.target.closest('[data-a]'); if(!t) return;
  var f=ACCIONES[t.dataset.a]; if(f) f(t);
});
$('#app').addEventListener('input',function(e){
  if(e.target.id==='q'){S.query=e.target.value;$('#list').innerHTML=results()}
});
render();
})();
