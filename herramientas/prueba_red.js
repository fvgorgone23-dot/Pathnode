/* Prueba el cálculo con conexiones verificadas y con una versión conocida de OSM. */
'use strict';
const assert=require('node:assert/strict');
const RED=require('../red.js');
global.window=global;
require('../campus.js');
const GEO=require('../geo.js');
const campus={nodos:[[8.297,-62.711],[8.297,-62.710]],vias:[['footway',[0,1]]]};
const puntos=[
  {id:'puerta',lat:8.29701,lng:-62.7109,piso:0,tipo:'puerta'},
  {id:'cruce',lat:8.29702,lng:-62.7109,piso:0,tipo:'paso'},
  {id:'callejon',lat:8.29703,lng:-62.7109,piso:0,tipo:'paso'},
  {id:'escalera',lat:8.29702,lng:-62.7109,piso:1,tipo:'escalera'},
  {id:'destino',lat:8.29704,lng:-62.7109,piso:1,tipo:'paso'},
  {id:'pared',lat:8.297041,lng:-62.7109,piso:1,tipo:'paso'}
];
const conexion=(desde,hasta,tipo,estado='verificada')=>({desde,hasta,tipo,estado});
const conexiones=[conexion('puerta','cruce','pasillo'),conexion('cruce','callejon','pasillo'),
  conexion('cruce','escalera','escalera'),conexion('escalera','destino','pasillo'),
  conexion('destino','pared','pasillo','pendiente')];
const enlaces=[{punto:'puerta',mapa_version:'v1',lat_a:8.297,lng_a:-62.711,
  lat_b:8.297,lng_b:-62.710,estado:'verificada'}];
const datos={puntos,conexiones,enlaces};
const grafo=RED.crear(campus,datos,'v1');
const ruta=RED.ruta(grafo,'osm:0','punto:destino');
assert.ok(ruta);
assert.ok(ruta.tramos.includes('enlace_osm')&&ruta.tramos.includes('escalera'));
assert.ok(!ruta.nodos.some(n=>n.id==='punto:callejon'));
assert.equal(RED.ruta(grafo,'punto:destino','punto:pared'),null);
assert.equal(RED.ruta(RED.crear(campus,datos,'v2'),'osm:0','punto:destino'),null);
const sinEscalera={puntos,conexiones:conexiones.filter(c=>c.tipo!=='escalera'),enlaces};
assert.equal(RED.ruta(RED.crear(campus,sinEscalera,'v1'),'osm:0','punto:destino'),null);
const automatico=RED.crear(campus,{puntos,conexiones,enlaces:[]},'v1',{enlacesAutomaticos:true});
const rutaAutomatica=RED.ruta(automatico,'punto:destino','osm:0');
assert.ok(rutaAutomatica&&rutaAutomatica.tramos.includes('enlace_osm_aproximado'),'detecta una puerta sobre OSM sin guardar un enlace');
assert.ok(rutaAutomatica.tramos.includes('escalera'),'el cambio de piso sigue necesitando una conexión revisada');
assert.equal(RED.ruta(RED.crear(campus,sinEscalera,'v1',{enlacesAutomaticos:true}),'osm:0','punto:destino'),null);
const deshabilitado={...enlaces[0],estado:'deshabilitada'};
assert.equal(RED.ruta(RED.crear(campus,{puntos,conexiones,enlaces:[deshabilitado]},'v1',{enlacesAutomaticos:true}),'osm:0','punto:destino'),null,
  'una conexión deshabilitada no se reconstruye automáticamente');
const puertaLejana={...puntos[0],lat:8.2971};
assert.equal(RED.ruta(RED.crear(campus,{puntos:[puertaLejana],conexiones:[],enlaces:[]},'v1',{enlacesAutomaticos:true}),'osm:0','punto:puerta'),null,
  'no se enlaza una puerta alejada de OSM');
assert.equal(RED.versionMapa(campus),RED.versionMapa(JSON.parse(JSON.stringify(campus))));
assert.notEqual(RED.versionMapa(campus),RED.versionMapa({nodos:campus.nodos,vias:[]}));
const puerta2={id:'puerta2',lat:8.29701,lng:-62.7108,piso:0,tipo:'puerta'};
const dosPuertas=RED.crear(campus,{puntos:[puntos[0],puerta2],conexiones:[],enlaces:[enlaces[0],{...enlaces[0],punto:'puerta2'}]},'v1');
const entrePuertas=RED.ruta(dosPuertas,'punto:puerta','punto:puerta2');
assert.ok(entrePuertas.total<20,'dos puertas en el mismo segmento no deben rodear sus extremos');
const alternativa=RED.rutaEntre(grafo,[{id:'punto:pared',distancia:0},{id:'punto:cruce',distancia:4}],
  [{id:'punto:destino',distancia:1}]);
assert.ok(alternativa&&alternativa.nodos[0].id==='punto:cruce','evita el candidato más cercano desconectado');
assert.equal(RED.rutaEntre(grafo,[{id:'punto:pared',distancia:0}],[{id:'punto:destino',distancia:0}]),null);
assert.ok(alternativa.tramos.includes('escalera'));
const compartido=RED.rutaEntre(grafo,[{id:'punto:cruce',distancia:0},{id:'punto:puerta',distancia:2}],
  [{id:'punto:cruce',distancia:0}]);
assert.ok(compartido&&compartido.nodos.length>1,'un candidato compartido no oculta un tramo conectado');
const interior=pos=>pos[0]>8.297005;
const edificio=[{p:[]}];
const trazada=RED.rutaUbicaciones(grafo,[8.297,-62.711],0,[8.297045,-62.7109],1,edificio,interior);
assert.ok(trazada&&trazada.pisos.includes(1)&&trazada.esc.includes(true));
assert.deepEqual(trazada.pts[0],campus.nodos[0],'se usa el punto exterior más cercano desde el que existe una ruta');
assert.deepEqual(trazada.pts.at(-1),[puntos[4].lat,puntos[4].lng],'no se termina en la puerta cuando existe un punto más próximo al destino');
const trazadaAproximada=RED.rutaUbicaciones(automatico,[8.297,-62.711],0,[8.297045,-62.7109],1,edificio,interior);
assert.ok(trazadaAproximada&&trazadaAproximada.aproximados.some(Boolean),'se marca el tramo automático para informar y distinguirlo en el mapa');
const salida=RED.rutaUbicaciones(grafo,[8.297045,-62.7109],1,[8.297,-62.711],0,edificio,interior);
assert.ok(salida&&salida.pisos.includes(1)&&salida.esc.includes(true),'desde el interior usa la escalera y sale a OSM');
assert.deepEqual(salida.pts[0],[puntos[4].lat,puntos[4].lng],'la salida parte del punto interior más cercano que permite llegar');
assert.ok(GEO.pasos(trazada,{f:1}).some(p=>/escalera|sube/i.test(p.t)), 'la guía conserva la indicación de la escalera');
assert.notDeepEqual(trazada.pts[trazada.pts.length-1],[8.297045,-62.7109],
  'el tramo desde la red hasta el destino no debe inventarse');
assert.equal(RED.rutaUbicaciones(grafo,[8.297,-62.711],0,[8.29704,-62.7109],2,edificio,interior),null,
  'no cambia de piso cuando falta cobertura');
assert.equal(RED.rutaUbicaciones(grafo,[8.297,-62.711],0,[8.297,-62.711],0,edificio,interior),null,
  'no inventa un rodeo si la partida y el destino coinciden');
const exterior=RED.rutaExterior(RED.crear(campus,{puntos:[],conexiones:[],enlaces:[]},'v1'),[8.297,-62.711],[8.29704,-62.710]);
assert.ok(exterior&&exterior.pts.length>=2,'sin puntos interiores se conserva el tramo de OSM');
assert.deepEqual(exterior.pisos,[0,0],'no se inventa un cambio de piso');
assert.notDeepEqual(exterior.pts[exterior.pts.length-1],[8.29704,-62.710],'el acceso al destino no se dibuja como verificado');
console.log('Red: rutas completas, conexiones pendientes, pisos y versión de OSM comprobados.');
