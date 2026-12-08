/*
 * Red explícita para navegación: las conexiones interiores solo entran al grafo después de su revisión.
 * Los enlaces a OSM llevan la versión y los extremos del segmento; al cambiar el mapa se descartan hasta revisarlos.
 * Los extremos cercanos y enlaces automáticos son aproximaciones y no son conexiones verificadas.
 */
(function(raiz){
'use strict';
function distancia(a,b){
  var rad=Math.PI/180, lat=(a[0]+b[0])*rad/2;
  return Math.hypot((a[0]-b[0])*110574,(a[1]-b[1])*111320*Math.cos(lat));
}
function mismo(a,b){return a[0]===b[0]&&a[1]===b[1]}
// La huella cambia si cambia la geometría o la topología del mapa distribuido con la aplicación.
function versionMapa(campus){
  var s=JSON.stringify([campus.nodos,campus.vias]),h=2166136261;
  for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return 'osm-'+(h>>>0).toString(16).padStart(8,'0');
}
function crear(campus,datos,version,opciones){
  var nodos={},ady={}, segmentos=[], proyecciones=[];
  function nodo(id,pos,piso,tipo){nodos[id]={id:id,pos:pos,piso:piso,tipo:tipo};ady[id]=[]}
  function unir(a,b,tipo,costo){
    if(!nodos[a]||!nodos[b]||a===b)return;
    var d=costo==null?distancia(nodos[a].pos,nodos[b].pos):costo;
    ady[a].push({hasta:b,costo:d,tipo:tipo});ady[b].push({hasta:a,costo:d,tipo:tipo});
  }
  (campus.nodos||[]).forEach(function(p,i){nodo('osm:'+i,p,0,'osm')});
  (campus.vias||[]).forEach(function(v){
    for(var i=1;i<v[1].length;i++){
      var a=v[1][i-1],b=v[1][i];
      if(!nodos['osm:'+a]||!nodos['osm:'+b])continue;
      segmentos.push({a:a,b:b,tipo:v[0]});unir('osm:'+a,'osm:'+b,v[0]);
    }
  });
  (datos.puntos||[]).forEach(function(p){
    if(p&&p.id!=null&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Number.isInteger(p.piso))
      nodo('punto:'+p.id,[p.lat,p.lng],p.piso,p.tipo);
  });
  (datos.conexiones||[]).forEach(function(c){
    var a='punto:'+c.desde,b='punto:'+c.hasta,pa=nodos[a],pb=nodos[b];
    if(c.estado!=='verificada'||!pa||!pb||['pasillo','puerta','escalera'].indexOf(c.tipo)<0)return;
    if((c.tipo==='escalera')===(pa.piso===pb.piso))return;
    unir(a,b,c.tipo,distancia(pa.pos,pb.pos)+Math.abs(pa.piso-pb.piso)*3.5);
  });
  function proyectar(p,s){
    var a=campus.nodos[s.a],b=campus.nodos[s.b];
    var escala=Math.cos(p.pos[0]*Math.PI/180)*111320/110574,dx=(b[1]-a[1])*escala,dy=b[0]-a[0];
    if(!dx&&!dy)return null;
    var t=Math.max(0,Math.min(1,(((p.pos[1]-a[1])*escala)*dx+(p.pos[0]-a[0])*dy)/(dx*dx+dy*dy)));
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }
  function agregarEnlace(p,s,id,tipo){
    var q=proyectar(p,s);if(!q)return;
    nodo(id,q,0,'osm');unir(id,'osm:'+s.a,s.tipo);unir(id,'osm:'+s.b,s.tipo);unir(p.id,id,tipo);
    proyecciones.forEach(function(x){if(x.segmento===s)unir(id,x.id,s.tipo)});
    proyecciones.push({segmento:s,id:id});
  }
  function coincide(e,s){
    var a=[e.lat_a,e.lng_a],b=[e.lat_b,e.lng_b],u=campus.nodos[s.a],v=campus.nodos[s.b];
    return (mismo(a,u)&&mismo(b,v))||(mismo(a,v)&&mismo(b,u));
  }
  (datos.enlaces||[]).forEach(function(e,i){
    var p=nodos['punto:'+e.punto];
    if(e.estado!=='verificada'||e.mapa_version!==version||!p||p.tipo!=='puerta'||p.piso!==0)return;
    var s=segmentos.find(function(x){return coincide(e,x)});
    if(s)agregarEnlace(p,s,'enlace:'+i,'enlace_osm');
  });
  if(opciones&&opciones.enlacesAutomaticos){
    // Dos metros es un umbral conservador para puertas marcadas sobre el mapa, no una medida de paso libre.
    // No se guarda ni verifica nada: una pared o un error del mapa pueden invalidar esta aproximación.
    var numero=0;
    Object.keys(nodos).filter(function(id){return id.indexOf('punto:')===0}).forEach(function(id){
      var p=nodos[id];if(p.tipo!=='puerta'||p.piso!==0)return;
      segmentos.forEach(function(s){
        if(!['footway','path','steps','service','residential','track'].includes(s.tipo))return;
        if((datos.enlaces||[]).some(function(e){return 'punto:'+e.punto===id&&e.estado==='deshabilitada'&&coincide(e,s)}))return;
        var q=proyectar(p,s);if(q&&distancia(p.pos,q)<=2)agregarEnlace(p,s,'enlace:auto:'+(numero++),'enlace_osm_aproximado');
      });
    });
  }
  return {nodos:nodos,ady:ady};
}
function ruta(g,origen,destino){
  if(!g.nodos[origen]||!g.nodos[destino])return null;
  var dist={},prev={},vistos={},ids=Object.keys(g.nodos);
  ids.forEach(function(id){dist[id]=Infinity});dist[origen]=0;
  for(;;){
    var u=null;ids.forEach(function(id){if(!vistos[id]&&dist[id]<Infinity&&(u===null||dist[id]<dist[u]))u=id});
    if(u===null)return null;
    if(u===destino)break;
    vistos[u]=true;
    g.ady[u].forEach(function(e){var d=dist[u]+e.costo;if(d<dist[e.hasta]){dist[e.hasta]=d;prev[e.hasta]={desde:u,tipo:e.tipo}}});
  }
  var camino=[destino],tipos=[],actual=destino;
  while(actual!==origen){var paso=prev[actual];tipos.unshift(paso.tipo);actual=paso.desde;camino.unshift(actual)}
  return {nodos:camino.map(function(id){return g.nodos[id]}),tramos:tipos,total:dist[destino]};
}
// Los extremos son candidatos, no conexiones verificadas. Sus distancias solo sirven para escoger
// el mejor trayecto completo; el resultado contiene exclusivamente geometría de la red.
function rutaEntre(g,origenes,destinos){
  var mejores={},cola=[],finales={};
  // Se conservan las dos mejores raíces distintas: si una coincide con el destino, la otra permite
  // hallar un recorrido real sin que un único punto cercano a ambos extremos oculte el camino.
  function insertar(nodo,raiz,costo,anterior,tipo){
    var lista=mejores[nodo]||(mejores[nodo]=[]),existente=lista.find(function(x){return x.raiz===raiz});
    if(existente&&existente.costo<=costo)return;
    if(existente)lista.splice(lista.indexOf(existente),1);
    var estado={nodo:nodo,raiz:raiz,costo:costo,anterior:anterior,tipo:tipo};
    lista.push(estado);lista.sort(function(a,b){return a.costo-b.costo});
    if(lista.length>2)lista.pop();
    if(lista.indexOf(estado)>=0)cola.push(estado);
  }
  origenes.forEach(function(c){if(g.nodos[c.id]&&Number.isFinite(c.distancia)&&c.distancia>=0)insertar(c.id,c.id,c.distancia,null,null)});
  destinos.forEach(function(c){if(g.nodos[c.id]&&Number.isFinite(c.distancia)&&c.distancia>=0)finales[c.id]=Math.min(finales[c.id]===undefined?Infinity:finales[c.id],c.distancia)});
  var fin=null,mejor=Infinity;
  while(cola.length){
    cola.sort(function(a,b){return b.costo-a.costo});
    var u=cola.pop();if(mejores[u.nodo].indexOf(u)<0)continue;
    if(u.costo>mejor)break;
    if(u.nodo!==u.raiz&&finales[u.nodo]!==undefined&&u.costo+finales[u.nodo]<mejor){fin=u;mejor=u.costo+finales[u.nodo]}
    g.ady[u.nodo].forEach(function(e){insertar(e.hasta,u.raiz,u.costo+e.costo,u,e.tipo)});
  }
  if(fin===null)return null;
  var camino=[],tipos=[],actual=fin;
  while(actual){camino.unshift(g.nodos[actual.nodo]);if(actual.anterior)tipos.unshift(actual.tipo);else break;actual=actual.anterior}
  return {nodos:camino,tramos:tipos,costo:mejor,distanciaOrigen:actual.costo,distanciaDestino:finales[fin.nodo]};
}
// Los enlaces de proximidad se usan para elegir extremos de la red, pero no se dibujan como tramos transitables.
function rutaUbicaciones(g,origen,pisoOrigen,destino,pisoDestino,edificios,dentro){
  // Una partida y un destino coincidentes no justifican inventar un rodeo entre dos candidatos cercanos.
  if(pisoOrigen===pisoDestino&&distancia(origen,destino)<1)return null;
  function candidatos(pos,f,permitirExterior){
    var zonas=edificios.filter(function(e){return dentro(pos,e.p)});
    var cercanos=Object.keys(g.nodos).map(function(id){var n=g.nodos[id];return {id:id,n:n,distancia:distancia(pos,n.pos)}})
      .filter(function(c){
        if(c.n.piso!==f||c.distancia>30||!g.ady[c.id].length)return false;
        return true;
      });
    var interiores=cercanos.filter(function(c){return c.id.indexOf('punto:')===0&&zonas.some(function(e){return dentro(c.n.pos,e.p)})});
    if(zonas.length&&(interiores.length||!permitirExterior))return interiores;
    return cercanos.filter(function(c){return c.id.indexOf('osm:')===0||c.id.indexOf('enlace:')===0});
  }
  var inicios=candidatos(origen,pisoOrigen,true),finales=candidatos(destino,pisoDestino,false),elegido=null;
  // Antes se minimizaba la longitud del tramo dibujado y se podían saltar 30 m en cada extremo.
  // Se prueba primero el destino y la partida más cercanos que tengan un recorrido completo entre sí.
  inicios.sort(function(a,b){return a.distancia-b.distancia});finales.sort(function(a,b){return a.distancia-b.distancia});
  var componentes={},grupo=0;
  Object.keys(g.nodos).forEach(function(id){
    if(componentes[id]!==undefined)return;
    var pila=[id];componentes[id]=grupo;
    while(pila.length){g.ady[pila.pop()].forEach(function(e){if(componentes[e.hasta]===undefined){componentes[e.hasta]=grupo;pila.push(e.hasta)}})}
    grupo++;
  });
  for(var j=0;j<finales.length&&!elegido;j++){
    for(var k=0;k<inicios.length&&!elegido;k++){
      if(inicios[k].id!==finales[j].id&&componentes[inicios[k].id]===componentes[finales[j].id])
        elegido=rutaEntre(g,[inicios[k]],[finales[j]]);
    }
  }
  if(!elegido||elegido.nodos.length<2)return null;
  var pts=elegido.nodos.map(function(n){return n.pos}),pisos=elegido.nodos.map(function(n){return n.piso}),acum=[0],esc=[],puerta=[],interior=[];
  elegido.nodos.forEach(function(n,i){
    puerta.push(n.tipo==='puerta');interior.push(n.id.indexOf('punto:')===0);
    if(i){var tramo=elegido.tramos[i-1];esc.push(tramo==='escalera'||tramo==='steps');acum.push(acum[i-1]+distancia(pts[i-1],pts[i])+Math.abs(pisos[i]-pisos[i-1])*3.5)}
  });
  return {pts:pts,acum:acum,total:acum[acum.length-1],esc:esc,pisos:pisos,puerta:puerta,interior:interior,
    aproximados:elegido.tramos.map(function(t){return t==='enlace_osm_aproximado'}),distanciaOrigen:elegido.distanciaOrigen,
    distanciaDestino:elegido.distanciaDestino,pisoFin:pisos[pisos.length-1],recta:false};
}
// Cuando falta la red interior, se muestra solo el tramo exterior, sin inventar una puerta o escalera.
function rutaExterior(g,origen,destino){
  var exterior={nodos:{},ady:{}};
  Object.keys(g.nodos).forEach(function(id){
    if(id.indexOf('osm:')!==0&&id.indexOf('enlace:')!==0)return;
    exterior.nodos[id]=g.nodos[id];
    exterior.ady[id]=g.ady[id].filter(function(e){return e.hasta.indexOf('osm:')===0||e.hasta.indexOf('enlace:')===0});
  });
  return rutaUbicaciones(exterior,origen,0,destino,0,[],function(){return false});
}
var api={crear:crear,ruta:ruta,rutaEntre:rutaEntre,rutaUbicaciones:rutaUbicaciones,rutaExterior:rutaExterior,versionMapa:versionMapa};
raiz.PN_RED=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
