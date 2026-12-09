/*
 * Mapa 2D real del campus (RF-07) con Leaflet (cargado desde cdnjs en index.html) sobre teselas de OpenStreetMap o
 * satélite de Esri, más el contorno y los edificios de campus.js. Publica window.PN_MAPA; app.js decide QUÉ se dibuja.
 *
 * Trampas:
 *   - app.js repinta #app entero con innerHTML en cada cambio. Un mapa Leaflet creado dentro se destruiría y recargaría
 *     las teselas en cada repintado. Por eso hay UN solo mapa en un <div> propio (DIV) que colocar() mueve al hueco
 *     `.lhueco` de la pantalla actual; luego invalidateSize() porque el hueco nuevo puede medir distinto.
 *   - El encuadre (fitBounds) solo se rehace cuando cambia cfg.clave: si no, cada repintado de la guía devolvería el zoom
 *     al inicial y la persona no podría acercarse.
 *   - Sin internet (o si cdnjs falla) no existe window.L: disponible() es falso y app.js muestra un aviso en su lugar.
 *   - Atribución obligatoria: © colaboradores de OpenStreetMap (teselas y datos del campus) y Esri (satélite).
 */
(function(){
'use strict';
var L=window.L, C=window.PN_CAMPUS, G=window.PN_GEO;
var DIV=null, M=null, capa=null, yoCapa=null, cfg={}, claveAnt=null, base=null;

function disponible(){return !!(window.L&&C)}

function crear(){
  DIV=document.createElement('div');DIV.className='lmap';
  // El mapa no debe recibir el foco de Tab entre los controles de la página: Leaflet lo hace enfocable por sí mismo.
  M=L.map(DIV,{zoomControl:true,attributionControl:true,maxZoom:20,minZoom:15,tap:true});
  var calles=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:19,
    attribution:'© colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
  var sat=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:20,maxNativeZoom:19,
    attribution:'Imágenes © Esri, Maxar, Earthstar Geographics · campus © colaboradores de OpenStreetMap'});
  base={'Mapa':calles,'Satélite':sat};
  calles.addTo(M);
  L.control.layers(base,null,{position:'topright'}).addTo(M);
  // Contorno del campus y edificios: dan contexto también sobre el satélite, donde las calles no se ven.
  L.polygon(C.limite,{color:'#0F766E',weight:2,fill:false,dashArray:'6 6',interactive:false}).addTo(M);
  C.edificios.forEach(function(e){
    var p=L.polygon(e.p,{color:'#475569',weight:1,fillColor:'#CBD5E1',fillOpacity:.35,interactive:!!e.n});
    if(e.n)p.bindTooltip(e.n,{sticky:true});
    p.addTo(M);
  });
  capa=L.layerGroup().addTo(M);
  yoCapa=L.layerGroup().addTo(M);
  M.on('click',function(e){if(cfg.alTocar)cfg.alTocar([e.latlng.lat,e.latlng.lng])});
  M.setView(G.CENTRO,17);
}

function icono(clase,html,tam){return L.divIcon({className:'lpin '+clase,html:html||'',iconSize:[tam,tam],iconAnchor:[tam/2,tam/2]})}
// Pin con punta abajo (destino y marca del formulario): el ancla es la punta.
function pinIcono(clase){return L.divIcon({className:'lpin '+clase,html:'<span></span>',iconSize:[30,40],iconAnchor:[15,40],tooltipAnchor:[0,-34]})}

/*
 * cfg:
 *   clave      cambia → se rehace el encuadre       encuadre  'campus' | 'ruta' | 'marca' | 'lugares'
 *   lugares    [{id,n,lat,lng,html}] marcadores tocables (html: icono)     alLugar(id)
 *   ruta       {pts} línea de la ruta                origen, destino  [lat,lng]
 *   marca      [lat,lng] marcador arrastrable (formulario de lugar)          alMarca([lat,lng])
 *   alTocar([lat,lng])  toque en el mapa vacío
 *   caminos, cadena  caminos guardados y puntos en edición; alCamino(id), alPunto(punto)
 *   puntosRed  puntos individuales; alPuntoRed(id) abre su edición
 *   conexionesRed  enlaces entre puntos, diferenciados según su estado de revisión
 *   accesoPrevio   línea de revisión entre un lugar y el punto seleccionado
 *   alSegmentoOsm(a,b) selecciona un tramo de la red base para revisar su enlace a una puerta
 *   yo         {lat,lng,acc} posición GPS (también se actualiza sola con moverYo)
 */
function colocar(hueco,c){
  if(!disponible()||!hueco)return false;
  if(!M)crear();
  cfg=c||{};
  hueco.appendChild(DIV);
  M.invalidateSize(false);
  capa.clearLayers();
  var lim=[];
  (cfg.lugares||[]).forEach(function(p){
    var m=L.marker([p.lat,p.lng],{icon:icono('lugar',p.html,30),title:p.n,keyboard:true}).addTo(capa);
    m.bindTooltip(p.n,{direction:'top',offset:[0,-14]});
    if(cfg.alLugar)m.on('click',function(){cfg.alLugar(p.id)});
    lim.push([p.lat,p.lng]);
  });
  (cfg.caminos||[]).forEach(function(c){
    var puntos=c.pts.map(function(q){return [q.lat,q.lng]});
    L.polyline(puntos,{color:'#7C3AED',weight:4,dashArray:'6 5',interactive:!!cfg.alCamino}).addTo(capa)
      .on('click',function(e){if(cfg.alCamino){L.DomEvent.stopPropagation(e);cfg.alCamino(c.id)}});
    c.pts.forEach(function(q){
      var marca=L.circleMarker([q.lat,q.lng],{radius:6,color:'#6D28D9',fillOpacity:.9,interactive:!!cfg.alPunto}).addTo(capa);
      marca.bindTooltip('Piso '+q.f+(q.t==='puerta'?' · puerta':''));
      if(cfg.alPunto)marca.on('click',function(e){L.DomEvent.stopPropagation(e);cfg.alPunto(q)});
      lim.push([q.lat,q.lng]);
    });
  });
  (cfg.conexionesRed||[]).forEach(function(c){
    var a=(cfg.puntosRed||[]).find(function(p){return p.id===c.desde}),b=(cfg.puntosRed||[]).find(function(p){return p.id===c.hasta});
    if(!a||!b)return;
    L.polyline([[a.lat,a.lng],[b.lat,b.lng]],{color:c.estado==='verificada'?'#0F766E':'#B45309',weight:4,
      dashArray:c.estado==='verificada'?null:'5 5',interactive:false}).addTo(capa);
  });
  (cfg.puntosRed||[]).forEach(function(p){
    var marca=L.circleMarker([p.lat,p.lng],{radius:7,color:(cfg.seleccionRed||[]).indexOf(p.id)>=0?'#EA580C':p.tipo==='puerta'?'#0F766E':'#6D28D9',fillOpacity:.9,interactive:!!cfg.alPuntoRed}).addTo(capa);
    marca.bindTooltip('Piso '+p.piso+' · '+p.tipo);
    if(cfg.alPuntoRed)marca.on('click',function(e){L.DomEvent.stopPropagation(e);cfg.alPuntoRed(p.id)});
    lim.push([p.lat,p.lng]);
  });
  if(cfg.seleccionRed&&cfg.seleccionRed.length===2){
    var seleccion=cfg.seleccionRed.map(function(id){return (cfg.puntosRed||[]).find(function(p){return p.id===id})});
    if(seleccion.every(Boolean))L.polyline(seleccion.map(function(p){return [p.lat,p.lng]}),{color:'#EA580C',weight:5,dashArray:'4 4',interactive:false}).addTo(capa);
  }
  if(cfg.accesoPrevio){
    L.polyline(cfg.accesoPrevio,{color:'#EA580C',weight:5,dashArray:'4 4',interactive:false}).addTo(capa);
    L.circleMarker(cfg.accesoPrevio[0],{radius:7,color:'#EA580C',fillOpacity:.9,interactive:false}).addTo(capa).bindTooltip('Lugar seleccionado');
  }
  if(cfg.alSegmentoOsm)C.vias.forEach(function(v){
    for(var j=1;j<v[1].length;j++){
      (function(a,b){if(!C.nodos[a]||!C.nodos[b])return;
        L.polyline([C.nodos[a],C.nodos[b]],{color:'#0369A1',weight:8,opacity:.8}).addTo(capa)
          .on('click',function(e){L.DomEvent.stopPropagation(e);cfg.alSegmentoOsm(C.nodos[a],C.nodos[b])});
      })(v[1][j-1],v[1][j]);
    }
  });
  if(cfg.segmentoSeleccionado&&cfg.marca){
    var segmento=cfg.segmentoSeleccionado,a=segmento.a,b=segmento.b,p=cfg.marca;
    var escala=Math.cos(p[0]*Math.PI/180)*111320/110574,dx=(b[1]-a[1])*escala,dy=b[0]-a[0],l=dx*dx+dy*dy;
    var t=l?Math.max(0,Math.min(1,((p[1]-a[1])*escala*dx+(p[0]-a[0])*dy)/l)):0;
    var q=[a[0]+dy*t,a[1]+(b[1]-a[1])*t];
    L.polyline([a,b],{color:'#EA580C',weight:8,interactive:false}).addTo(capa);
    L.polyline([p,q],{color:'#EA580C',weight:5,dashArray:'5 5',interactive:false}).addTo(capa);
  }
  if(cfg.cadena&&cfg.cadena.length){
    var cadena=cfg.cadena.map(function(q){return [q.lat,q.lng]});
    L.polyline(cadena,{color:'#EA580C',weight:5,interactive:false}).addTo(capa);
    cfg.cadena.forEach(function(q,i){L.circleMarker([q.lat,q.lng],{radius:5,color:'#EA580C',fillOpacity:1,interactive:false}).addTo(capa).bindTooltip('Punto '+(i+1)+' · piso '+q.f)});
    lim=lim.concat(cadena);
  }
  if(cfg.ruta){
    L.polyline(cfg.ruta.pts,{color:'#FFFFFF',weight:9,opacity:.9,interactive:false}).addTo(capa);
    cfg.ruta.pts.slice(1).forEach(function(p,i){L.polyline([cfg.ruta.pts[i],p],{
      color:cfg.ruta.aproximados&&cfg.ruta.aproximados[i]?'#B45309':'#006B60',weight:5,
      dashArray:cfg.ruta.aproximados&&cfg.ruta.aproximados[i]?'5 5':null,interactive:false}).addTo(capa)});
  }
  if(cfg.origen)L.marker(cfg.origen,{icon:icono('origen','',18),interactive:false}).addTo(capa);
  if(cfg.destino)L.marker(cfg.destino,{icon:pinIcono('destino'),interactive:false}).addTo(capa);
  if(cfg.marca){
    var mk=L.marker(cfg.marca,{icon:pinIcono('marca'),draggable:true,autoPan:true}).addTo(capa);
    mk.on('dragend',function(){var q=mk.getLatLng();if(cfg.alMarca)cfg.alMarca([q.lat,q.lng])});
  }
  moverYo(cfg.yo);
  if(cfg.clave!==claveAnt){
    claveAnt=cfg.clave;
    if(cfg.encuadre==='ruta'&&cfg.ruta)M.fitBounds(L.latLngBounds(cfg.ruta.pts),cfg.margen?
      {paddingTopLeft:[30,cfg.margen[0]],paddingBottomRight:[30,cfg.margen[1]],maxZoom:19}:{padding:[30,30],maxZoom:19});
    else if(cfg.encuadre==='marca'&&cfg.marca)M.setView(cfg.marca,19);
    else if(cfg.encuadre==='yo'&&cfg.yo)M.setView([cfg.yo.lat,cfg.yo.lng],19);
    else if(cfg.encuadre==='lugares'&&lim.length>1)M.fitBounds(L.latLngBounds(lim),{padding:[30,30],maxZoom:18});
    else if((cfg.encuadre==='caminos'||cfg.encuadre==='cadena')&&lim.length)M.fitBounds(L.latLngBounds(lim),{padding:[30,30],maxZoom:19});
    else M.fitBounds(L.latLngBounds(C.limite),{padding:[8,8]});
  }
  return true;
}
// Punto azul con círculo de precisión y, si yo.rumbo existe (brújula, o sentido de la ruta simulada), un cono hacia donde
// se mira. Se llama en cada lectura del GPS sin repintar la pantalla; girarYo solo rota el cono (brújula, muchas veces por s).
// Con cfg.seguir (la guía) el mapa sigue al punto cuando se acerca al borde o a lo que tapa la pantalla completa
// (cfg.margen); si la persona arrastra el mapa, la deja explorar 10 s (libreHasta) antes de volver a seguirla.
var yoMarca=null, libreHasta=0;
function moverYo(yo){
  if(!M)return;
  yoCapa.clearLayers();yoMarca=null;
  if(!yo)return;
  if(cfg.seguir&&Date.now()>libreHasta){
    var pt=M.latLngToContainerPoint([yo.lat,yo.lng]), sz=M.getSize(), mg=cfg.margen||[30,30];
    if(pt.x<40||pt.x>sz.x-40||pt.y<mg[0]+20||pt.y>sz.y-mg[1]-20)M.panTo([yo.lat,yo.lng],{animate:true,duration:.4});
  }
  if(yo.acc)L.circle([yo.lat,yo.lng],{radius:yo.acc,color:'#2563EB',weight:1,fillOpacity:.12,interactive:false}).addTo(yoCapa);
  yoMarca=L.marker([yo.lat,yo.lng],{icon:icono('yo','<i class="cono"></i><b class="punto"></b>',20),interactive:false,zIndexOffset:1000}).addTo(yoCapa);
  girarYo(yo.rumbo);
}
function girarYo(r){
  var el=yoMarca&&yoMarca.getElement&&yoMarca.getElement();if(!el)return;
  var c=el.querySelector('.cono');if(!c)return;
  if(r==null){c.style.display='none';return}
  c.style.display='';c.style.transform='translate(-50%,-50%) rotate('+Math.round(r)+'deg)';
}
function centrar(p,z){if(M)M.setView(p,z||M.getZoom())}
// Saca el mapa de la página (al ir a una pantalla sin mapa) sin destruirlo: así no se recargan las teselas al volver.
function quitar(){if(DIV&&DIV.parentNode)DIV.parentNode.removeChild(DIV)}

window.PN_MAPA={disponible:disponible,colocar:colocar,moverYo:moverYo,girarYo:girarYo,centrar:centrar,quitar:quitar};
})();
