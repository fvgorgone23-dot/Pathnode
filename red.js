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
  // El usuario indicó que los pasillos se repiten en los pisos: solo se infiere, no se publica como verificado.
  if(opciones&&opciones.pisosRepetidos){
    var base=(datos.puntos||[]).filter(function(p){return p.piso===0&&nodos['punto:'+p.id]});
    base.forEach(function(p){for(var f=1;f<=5;f++)nodo('punto:repetido:'+p.id+':'+f,[p.lat,p.lng],f,p.tipo==='puerta'?'paso':p.tipo)});
    (datos.conexiones||[]).forEach(function(c){
      var a='punto:'+c.desde,b='punto:'+c.hasta;
      if(c.estado!=='verificada'||!nodos[a]||!nodos[b]||nodos[a].piso!==0||nodos[b].piso!==0||!['pasillo','puerta'].includes(c.tipo))return;
      for(var f=1;f<=5;f++)unir('punto:repetido:'+c.desde+':'+f,'punto:repetido:'+c.hasta+':'+f,'pasillo_inferido');
    });
    base.filter(function(p){return p.tipo==='escalera'&&ady['punto:'+p.id].some(function(a){return a.tipo==='pasillo'||a.tipo==='puerta'})}).forEach(function(p){
      for(var f=0;f<5;f++)unir(f?'punto:repetido:'+p.id+':'+f:'punto:'+p.id,'punto:repetido:'+p.id+':'+(f+1),'escalera_inferida',3.5);
    });
  }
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
    // campus.js conserva posibles huecos de hasta 15 m; solo se ofrecen los de hasta 2 m como último recurso.
    (campus.puentes||[]).forEach(function(p){
      var a='osm:'+p[0],b='osm:'+p[1];
      if(nodos[a]&&nodos[b]&&distancia(nodos[a].pos,nodos[b].pos)<=2)unir(a,b,'puente_osm_aproximado');
    });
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
// Proyectar sobre un tramo evita rodear todo un segmento largo de OSM para alcanzar su centro.
function proyeccion(pos,a,b){
  var escala=Math.cos(pos[0]*Math.PI/180)*111320/110574,dx=(b[1]-a[1])*escala,dy=b[0]-a[0],l=dx*dx+dy*dy;
  var t=l?Math.max(0,Math.min(1,((pos[1]-a[1])*escala*dx+(pos[0]-a[0])*dy)/l)):0;
  return {pos:[a[0]+dy*t,a[1]+(b[1]-a[1])*t],t:t};
}
// Los accesos elegidos por cercanía son aproximados: sus líneas no acreditan que no exista una pared.
// Dentro de edificios se usa el tramo más próximo del mismo piso, sin saltar a otro pasillo.
// Fuera se considera el tramo más próximo de cada componente conectado: un trozo aislado no debe ocultar la red útil.
function rutaUbicaciones(g,origen,pisoOrigen,destino,pisoDestino,edificios,dentro,opciones){
  var copia={nodos:Object.assign({},g.nodos),ady:{}},enlaces=[];
  Object.keys(g.ady).forEach(function(id){copia.ady[id]=g.ady[id].slice()});
  function unir(a,b,tipo,costo){
    copia.ady[a].push({hasta:b,tipo:tipo,costo:costo});copia.ady[b].push({hasta:a,tipo:tipo,costo:costo});
  }
  var componentes={},grupo=0;
  Object.keys(g.nodos).forEach(function(id){
    if(componentes[id]!==undefined)return;
    var pila=[id];componentes[id]=grupo;
    while(pila.length){var u=pila.pop();g.ady[u].forEach(function(e){
      if(componentes[e.hasta]===undefined){componentes[e.hasta]=grupo;pila.push(e.hasta)}
    })}
    grupo++;
  });
  function candidatos(pos,piso,acceso,soloExterior){
    // Los datos de lugares y de la red se descargan por separado: no usar una revisión con coordenadas antiguas.
    var punto=acceso&&g.nodos['punto:'+acceso.punto];
    if(acceso&&acceso.estado==='verificada'&&punto&&g.ady[punto.id].length&&
      acceso.lat_lugar===pos[0]&&acceso.lng_lugar===pos[1]&&acceso.piso_lugar===piso&&
      acceso.lat_punto===punto.pos[0]&&acceso.lng_punto===punto.pos[1]&&acceso.piso_punto===punto.piso&&piso===punto.piso)
      return [{id:punto.id,distancia:distancia(pos,punto.pos),interior:true,verificado:true,grupo:componentes[punto.id]}];
    var zonas=soloExterior?[]:edificios.filter(function(e){return dentro(pos,e.p)}),mejores={};
    // Al seleccionar un piso superior, el GPS puede caer fuera del contorno por error: se usa el edificio de la red más cercana.
    if(!soloExterior&&!zonas.length&&piso>0){
      var edificioCercano=null,distanciaCercana=30;
      Object.keys(g.nodos).forEach(function(id){var n=g.nodos[id];
        if(id.indexOf('punto:')!==0||n.piso!==piso||!g.ady[id].length)return;
        var d=distancia(pos,n.pos);if(d>=distanciaCercana)return;
        var e=edificios.find(function(x){return dentro(n.pos,x.p)});
        if(e){edificioCercano=e;distanciaCercana=d}
      });
      if(edificioCercano)zonas=[edificioCercano];
    }
    var interior=zonas.length>0;
      Object.keys(g.nodos).forEach(function(a){
        var na=g.nodos[a],esInterior=a.indexOf('punto:')===0;
        if(na.piso!==piso||esInterior!==interior||(!interior&&a.indexOf('osm:')!==0&&a.indexOf('enlace:')!==0))return;
        // Un descansillo puede tener como único tramo una escalera: si la ubicación coincide, no necesita proyección.
        if(interior&&g.ady[a].length&&zonas.some(function(e){return dentro(na.pos,e.p)})&&distancia(pos,na.pos)<=0.01){
          var previo=mejores.interior;
          if(!previo||previo.distancia>0)mejores.interior={id:a,distancia:0,interior:true,grupo:componentes[a]};
        }
        g.ady[a].forEach(function(ar){
          var b=ar.hasta,nb=g.nodos[b];
          if(a>=b||!nb||nb.piso!==piso||(ar.tipo==='escalera'||ar.tipo==='escalera_inferida')||ar.tipo.indexOf('enlace_osm')===0)return;
          if(interior!==(b.indexOf('punto:')===0))return;
          if(!interior&&b.indexOf('osm:')!==0&&b.indexOf('enlace:')!==0)return;
          var q=proyeccion(pos,na.pos,nb.pos),d=distancia(pos,q.pos);
          // Las puertas suelen estar sobre el borde OSM o unos metros fuera de él.
          // Un pasillo verificado puede cruzar contornos OSM de edificios contiguos (Módulo AR, 2026-12-09).
          if(interior&&!zonas.some(function(e){return dentro(q.pos,e.p)&&
            (dentro(na.pos,e.p)||dentro(nb.pos,e.p)||na.tipo==='puerta'||nb.tipo==='puerta')}))return;
          var clave=interior?'interior':String(componentes[a]),mejor=mejores[clave];
          if(d<=30&&(!mejor||d<mejor.distancia))mejores[clave]={a:a,b:b,q:q.pos,t:q.t,distancia:d,tipo:ar.tipo,costo:ar.costo,interior:interior,grupo:componentes[a]};
        });
      });
    return Object.keys(mejores).map(function(k){return mejores[k]});
  }
  opciones=opciones||{};
  var origenes=candidatos(origen,pisoOrigen,opciones.accesoOrigen),destinos=candidatos(destino,opciones.destinoExterior?0:pisoDestino,opciones.destinoExterior?null:opciones.accesoDestino,opciones.destinoExterior);
  var inicio=null,fin=null,costoAccesos=Infinity;
  origenes.forEach(function(a){destinos.forEach(function(b){
    if(a.grupo===b.grupo&&a.distancia+b.distancia<costoAccesos){inicio=a;fin=b;costoAccesos=a.distancia+b.distancia}
  })});
  if(!inicio||!fin)return null;
  function anclar(c,piso,id){
    if(c.id)return c;
    var nodo='ancla:'+id;copia.nodos[nodo]={id:nodo,pos:c.q,piso:piso,tipo:'ancla',interior:c.interior};copia.ady[nodo]=[];
    unir(nodo,c.a,c.tipo,c.costo*c.t);unir(nodo,c.b,c.tipo,c.costo*(1-c.t));
    enlaces.forEach(function(x){if(x.a===c.a&&x.b===c.b)unir(nodo,x.id,c.tipo,c.costo*Math.abs(x.t-c.t))});
    enlaces.push({a:c.a,b:c.b,t:c.t,id:nodo});c.id=nodo;return c;
  }
  inicio=anclar(inicio,pisoOrigen,'origen');fin=anclar(fin,opciones.destinoExterior?0:pisoDestino,'destino');
  var elegido=ruta(copia,inicio.id,fin.id);if(!elegido)return null;
  // En pisos superiores se elige la escalera alcanzable mas cercana que permita continuar al destino.
  if(opciones.escaleraCercana&&pisoOrigen>0){
    var primero=elegido.tramos.findIndex(function(t){return t==='escalera'||t==='escalera_inferida'});
    if(primero>=0){
      var sentido=Math.sign(elegido.nodos[primero+1].piso-elegido.nodos[primero].piso),mismoPiso={nodos:copia.nodos,ady:{}},mejor=null;
      Object.keys(copia.ady).forEach(function(id){mismoPiso.ady[id]=copia.ady[id].filter(function(e){return copia.nodos[id].piso===pisoOrigen&&copia.nodos[e.hasta].piso===pisoOrigen})});
      Object.keys(copia.nodos).forEach(function(id){
        var n=copia.nodos[id];if(n.piso!==pisoOrigen||n.tipo!=='escalera')return;
        var hasta=ruta(mismoPiso,inicio.id,id);if(!hasta||mejor&&hasta.total>=mejor.distancia)return;
        copia.ady[id].forEach(function(e){
          if(!['escalera','escalera_inferida'].includes(e.tipo)||Math.sign(copia.nodos[e.hasta].piso-pisoOrigen)!==sentido)return;
          var sinRetroceso={nodos:copia.nodos,ady:Object.assign({},copia.ady)};
          sinRetroceso.ady[e.hasta]=copia.ady[e.hasta].filter(function(v){return v.hasta!==id});
          var resto=ruta(sinRetroceso,e.hasta,fin.id);if(!resto)return;
          mejor={distancia:hasta.total,nodos:hasta.nodos.concat(resto.nodos),tramos:hasta.tramos.concat([e.tipo],resto.tramos)};
        });
      });
      if(mejor)elegido=mejor;
    }
  }
  var nodos=elegido.nodos.slice(),tramos=elegido.tramos.slice();
  // La geometría hasta la ubicación se muestra separada y su distancia se incluye; no se declara verificada.
  if(inicio.distancia>0.01){nodos.unshift({id:'acceso:origen',pos:origen,piso:pisoOrigen,tipo:'acceso',interior:inicio.interior});tramos.unshift(inicio.verificado?'acceso_verificado':'acceso_aproximado')}
  // Un destino sin acceso interior termina en OSM: dibujar la recta cruzaría paredes sin verificar.
  if(fin.distancia>0.01&&!opciones.destinoExterior){nodos.push({id:'acceso:destino',pos:destino,piso:pisoDestino,tipo:'acceso',interior:fin.interior});tramos.push(fin.verificado?'acceso_verificado':'acceso_aproximado')}
  if(nodos.length===1){nodos.push(Object.assign({},nodos[0]));tramos.push('mismo_punto')}
  var pts=nodos.map(function(n){return n.pos}),pisos=nodos.map(function(n){return n.piso}),acum=[0],esc=[],puerta=[],interior=[];
  nodos.forEach(function(n,i){
    puerta.push(n.tipo==='puerta');interior.push(n.id.indexOf('punto:')===0||!!n.interior);
    if(i){var tramo=tramos[i-1];esc.push(tramo==='escalera'||tramo==='escalera_inferida'||tramo==='steps');acum.push(acum[i-1]+distancia(pts[i-1],pts[i])+Math.abs(pisos[i]-pisos[i-1])*3.5)}
  });
  return {pts:pts,acum:acum,total:acum[acum.length-1],esc:esc,pisos:pisos,puerta:puerta,interior:interior,
    aproximados:tramos.map(function(t){return t==='enlace_osm_aproximado'||t==='puente_osm_aproximado'||t==='acceso_aproximado'||t==='pasillo_inferido'||t==='escalera_inferida'}),tramos:tramos,
    distanciaOrigen:inicio.distancia,distanciaDestino:fin.distancia,accesoOrigenVerificado:!!inicio.verificado,
    accesoDestinoVerificado:!!fin.verificado,destinoIncompleto:!!opciones.destinoExterior,pisoFin:pisos[pisos.length-1],recta:false};
}
// La primera etapa no depende de que exista ya una conexión completa al destino final.
function rutaHastaEscalera(g,origen,piso,pisoLlegada,edificios,dentro){
  if(piso===pisoLlegada)return null;
  var mejor=null,sentido=Math.sign(pisoLlegada-piso);
  Object.keys(g.nodos).forEach(function(id){
    var n=g.nodos[id];if(n.piso!==piso||!g.ady[id].some(function(e){return ['escalera','escalera_inferida'].includes(e.tipo)}))return;
    var camino=rutaUbicaciones(g,origen,piso,n.pos,piso,edificios,dentro,{});
    if(!camino||camino.tramos.some(function(t){return t==='escalera'||t==='escalera_inferida'})||mejor&&camino.total>=mejor.distancia)return;
    var distanciaHastaEscalera=camino.total,cola=[{id:id,pasos:[]}],vistos={};vistos[id]=true;
    while(cola.length){
      var actual=cola.shift(),nivel=g.nodos[actual.id].piso;
      if(nivel===pisoLlegada){
        var r=camino;
        actual.pasos.forEach(function(p){
          var nodo=g.nodos[p.id],tramo=p.tipo,previo=r.pts[r.pts.length-1];
          r.pts.push(nodo.pos);r.pisos.push(nodo.piso);r.puerta.push(false);r.interior.push(true);r.esc.push(true);r.tramos.push(tramo);
          r.aproximados.push(tramo==='escalera_inferida');
          r.acum.push(r.acum[r.acum.length-1]+distancia(previo,nodo.pos)+Math.abs(r.pisos[r.pisos.length-1]-r.pisos[r.pisos.length-2])*3.5);
        });
        r.total=r.acum[r.acum.length-1];r.pisoFin=pisoLlegada;r.etapaEscalera=true;
        mejor={distancia:distanciaHastaEscalera,ruta:r};
        return;
      }
      g.ady[actual.id].forEach(function(e){var siguiente=g.nodos[e.hasta];
        if(!['escalera','escalera_inferida'].includes(e.tipo)||vistos[e.hasta]||Math.sign(siguiente.piso-nivel)!==sentido||sentido*(pisoLlegada-siguiente.piso)<0)return;
        vistos[e.hasta]=true;cola.push({id:e.hasta,pasos:actual.pasos.concat([{id:e.hasta,tipo:e.tipo}])});
      });
    }
  });
  return mejor&&mejor.ruta;
}
// Cuando falta la red interior, se muestra solo el tramo exterior, sin inventar una puerta o escalera.
function rutaExterior(g,origen,destino){
  var exterior={nodos:{},ady:{}};
  Object.keys(g.nodos).forEach(function(id){
    if(id.indexOf('osm:')!==0&&id.indexOf('enlace:')!==0)return;
    exterior.nodos[id]=g.nodos[id];
    exterior.ady[id]=g.ady[id].filter(function(e){return e.hasta.indexOf('osm:')===0||e.hasta.indexOf('enlace:')===0});
  });
  var r=rutaUbicaciones(exterior,origen,0,destino,0,[],function(){return false});
  if(!r)return null;
  // El tramo exterior no acredita cómo cruzar el contorno de un edificio.
  if(r.tramos[0]==='acceso_aproximado'){
    r.pts.shift();r.pisos.shift();r.puerta.shift();r.interior.shift();r.esc.shift();r.tramos.shift();r.aproximados.shift();
  }
  if(r.tramos[r.tramos.length-1]==='acceso_aproximado'){
    r.pts.pop();r.pisos.pop();r.puerta.pop();r.interior.pop();r.esc.pop();r.tramos.pop();r.aproximados.pop();
  }
  if(r.pts.length<2)return null;
  r.acum=[0];for(var i=1;i<r.pts.length;i++)r.acum.push(r.acum[i-1]+distancia(r.pts[i-1],r.pts[i]));
  r.total=r.acum[r.acum.length-1];return r;
}
var api={crear:crear,ruta:ruta,rutaEntre:rutaEntre,rutaUbicaciones:rutaUbicaciones,rutaHastaEscalera:rutaHastaEscalera,rutaExterior:rutaExterior,versionMapa:versionMapa};
raiz.PN_RED=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
