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
assert.deepEqual(trazada.pts.at(-1),[8.297045,-62.7109],'el recorrido muestra el destino real');
assert.equal(trazada.tramos.at(-1),'acceso_aproximado');
const trazadaAproximada=RED.rutaUbicaciones(automatico,[8.297,-62.711],0,[8.297045,-62.7109],1,edificio,interior);
assert.ok(trazadaAproximada&&trazadaAproximada.aproximados.some(Boolean),'se marca el tramo automático para informar y distinguirlo en el mapa');
const salida=RED.rutaUbicaciones(grafo,[8.297045,-62.7109],1,[8.297,-62.711],0,edificio,interior);
assert.ok(salida&&salida.pisos.includes(1)&&salida.esc.includes(true),'desde el interior usa la escalera y sale a OSM');
assert.deepEqual(salida.pts[0],[8.297045,-62.7109],'la salida muestra la posición de origen');
assert.equal(salida.tramos[0],'acceso_aproximado');
assert.ok(GEO.pasos(trazada,{f:1}).some(p=>/escalera|sube/i.test(p.t)), 'la guía conserva la indicación de la escalera');
assert.ok(trazada.aproximados.at(-1),'la ruta no presenta como verificado el acceso al destino');
assert.equal(RED.rutaUbicaciones(grafo,[8.297,-62.711],0,[8.29704,-62.7109],2,edificio,interior),null,
  'no cambia de piso cuando falta cobertura');
const mismo=RED.rutaUbicaciones(grafo,[8.297,-62.711],0,[8.297,-62.711],0,edificio,interior);
assert.ok(mismo&&mismo.total<0.1,'una partida coincidente no inventa un rodeo');
const exterior=RED.rutaExterior(RED.crear(campus,{puntos:[],conexiones:[],enlaces:[]},'v1'),[8.297,-62.711],[8.29704,-62.710]);
assert.ok(exterior&&exterior.pts.length>=2,'sin puntos interiores se conserva el tramo de OSM');
assert.deepEqual(exterior.pisos,[0,0],'no se inventa un cambio de piso');
assert.notDeepEqual(exterior.pts[exterior.pts.length-1],[8.29704,-62.710],'el acceso al destino no se dibuja como verificado');
// El pasillo real cruza el limite entre edificios OSM: el extremo opuesto queda en el modulo vecino.
const pasilloCampus={puntos:[
  {id:'ar',lat:8.2962149,lng:-62.7113852,piso:0,tipo:'paso'},
  {id:'vecino',lat:8.2963326,lng:-62.7112676,piso:0,tipo:'paso'},
  {id:'intermedio',lat:8.2964056,lng:-62.7112944,piso:0,tipo:'paso'},
  {id:'salida',lat:8.2964631,lng:-62.7113825,piso:0,tipo:'puerta'},
  {id:'entrada',lat:8.2966199,lng:-62.711522,piso:0,tipo:'puerta'},
  {id:'biblioteca1',lat:8.2966181,lng:-62.7115421,piso:0,tipo:'paso'},
  {id:'biblioteca2',lat:8.2967451,lng:-62.7115855,piso:0,tipo:'paso'},
  {id:'biblioteca3',lat:8.2969086,lng:-62.7116843,piso:0,tipo:'paso'}],
  conexiones:[conexion('ar','vecino','pasillo'),conexion('vecino','intermedio','pasillo'),conexion('intermedio','salida','pasillo'),
    conexion('entrada','biblioteca1','pasillo'),conexion('biblioteca1','biblioteca2','pasillo'),conexion('biblioteca2','biblioteca3','pasillo')],
  enlaces:[{punto:'salida',estado:'verificada',mapa_version:RED.versionMapa(PN_CAMPUS),lat_a:8.2965599,lng_a:-62.7114719,lat_b:8.2965278,lng_b:-62.7114366},
    {punto:'entrada',estado:'verificada',mapa_version:RED.versionMapa(PN_CAMPUS),lat_a:8.2965917,lng_a:-62.7115041,lat_b:8.2965599,lng_b:-62.7114719}]};
const redCampus=RED.crear(PN_CAMPUS,pasilloCampus,RED.versionMapa(PN_CAMPUS));
for(const inicio of [[8.29624,-62.7114],[8.2963,-62.7114],[8.29627,-62.71148]]){
  const recorrido=RED.rutaUbicaciones(redCampus,inicio,0,[8.2967848,-62.711615],0,PN_CAMPUS.edificios,GEO.dentro,{});
  assert.ok(recorrido,'conecta el modulo AR con biblioteca desde una posicion dentro del edificio');
  assert.equal(recorrido.tramos[0],'acceso_aproximado');
  assert.ok(recorrido.tramos.includes('pasillo')&&recorrido.tramos.filter(t=>t==='enlace_osm').length===2);
  assert.ok(recorrido.interior[1]&&recorrido.interior.at(-2),'incluye la red interior de ambos edificios');
}
const repetidos={...pasilloCampus,puntos:[...pasilloCampus.puntos,{id:'escalera-ar',lat:8.2963578,lng:-62.7112265,piso:0,tipo:'escalera'}],
  conexiones:[...pasilloCampus.conexiones,conexion('vecino','escalera-ar','pasillo')]};
const redRepetida=RED.crear(PN_CAMPUS,repetidos,RED.versionMapa(PN_CAMPUS),{pisosRepetidos:true});
for(const nivel of [1,3]){
  const recorrido=RED.rutaUbicaciones(redRepetida,[8.29624,-62.7114],nivel,[8.2967848,-62.711615],0,PN_CAMPUS.edificios,GEO.dentro,{});
  assert.ok(recorrido,'desde un piso superior alcanza la escalera y la biblioteca');
  assert.ok(recorrido.tramos.includes('pasillo_inferido')&&recorrido.tramos.includes('escalera_inferida'));
  assert.ok(recorrido.aproximados[recorrido.tramos.indexOf('escalera_inferida')]);
  assert.ok(recorrido.tramos.includes('enlace_osm')&&recorrido.pisos.at(-1)===0);
}
const etapaIndependiente=RED.rutaHastaEscalera(redRepetida,[8.29624,-62.7114],3,0,PN_CAMPUS.edificios,GEO.dentro);
assert.ok(etapaIndependiente&&etapaIndependiente.etapaEscalera,'ofrece la escalera sin exigir una ruta al destino');
assert.equal(etapaIndependiente.pisos.at(-1),0);
assert.equal(etapaIndependiente.tramos.filter(t=>t==='escalera_inferida').length,3);
assert.equal(RED.rutaHastaEscalera(redCampus,[8.29624,-62.7114],1,0,PN_CAMPUS.edificios,GEO.dentro),null,
  'no inventa escaleras cuando no estan conectadas');
const subirRepetido=RED.rutaUbicaciones(redRepetida,[8.29624,-62.7114],0,[8.29624,-62.7114],2,PN_CAMPUS.edificios,GEO.dentro,{});
assert.ok(subirRepetido&&subirRepetido.tramos.includes('escalera_inferida'),'permite subir desde planta baja');
const sinVerificar={...repetidos,conexiones:repetidos.conexiones.map(c=>c.hasta==='escalera-ar'?{...c,estado:'pendiente'}:c)};
const redSinEscalera=RED.crear(PN_CAMPUS,sinVerificar,RED.versionMapa(PN_CAMPUS),{pisosRepetidos:true});
assert.equal(RED.rutaUbicaciones(redSinEscalera,[8.29624,-62.7114],1,[8.2967848,-62.711615],0,PN_CAMPUS.edificios,GEO.dentro,{}),null,
  'no conecta una escalera sin pasillo verificado');
// La eleccion de escalera prioriza el camino hasta ella, aunque otra quede mas cerca del destino.
const alternativas={puntos:[{id:'cerca',lat:0.00005,lng:0.0002,piso:0,tipo:'escalera'},
  {id:'paso',lat:0.00005,lng:0.0005,piso:0,tipo:'paso'},
  {id:'lejos',lat:0.00005,lng:0.0008,piso:0,tipo:'escalera'}],
  conexiones:[conexion('cerca','paso','pasillo'),conexion('paso','lejos','pasillo')],enlaces:[]};
const redAlternativas=RED.crear({nodos:[],vias:[]},alternativas,'v',{pisosRepetidos:true});
const masCercana=RED.rutaUbicaciones(redAlternativas,[0.00005,0.00021],1,[0.00005,0.00079],0,
  [{p:'interior'}],()=>true,{escaleraCercana:true});
assert.ok(masCercana);
const tramoVertical=masCercana.tramos.indexOf('escalera_inferida');
assert.deepEqual(masCercana.pts[tramoVertical],[0.00005,0.0002],'elige la escalera mas cercana al origen');
// Dos edificios unidos por OSM, con escaleras y accesos medidos en ambos extremos.
const campusDos={nodos:[[0,0],[0,0.001]],vias:[['footway',[0,1]]]};
const ps=[{id:'a',lat:0.00002,lng:0.0001,piso:0,tipo:'puerta'},
 {id:'a1',lat:0.00004,lng:0.0001,piso:0,tipo:'paso'},
 {id:'a2',lat:0.00004,lng:0.0001,piso:1,tipo:'escalera'},
 {id:'a3',lat:0.00006,lng:0.0001,piso:1,tipo:'paso'},
 {id:'b',lat:0.00002,lng:0.0009,piso:0,tipo:'puerta'},
 {id:'b1',lat:0.00005,lng:0.0009,piso:0,tipo:'paso'}];
const ds={puntos:ps,conexiones:[conexion('a','a1','pasillo'),conexion('a1','a2','escalera'),conexion('a2','a3','pasillo'),conexion('b','b1','pasillo')],
 enlaces:['a','b'].map(punto=>({punto,mapa_version:'v',lat_a:0,lng_a:0,lat_b:0,lng_b:0.001,estado:'verificada'}))};
const edificiosDos=[{p:'a'},{p:'b'}],enEdificio=(p,e)=>p[0]>0.00001&&(e==='a'?p[1]<0.0003:p[1]>0.0007);
const gd=RED.crear(campusDos,ds,'v');
const completa=RED.rutaUbicaciones(gd,[0.000055,0.0001],1,[0.000045,0.0009],0,edificiosDos,enEdificio);
assert.ok(completa,'conecta dos edificios por la red exterior');
assert.equal(completa.puerta.filter(Boolean).length,2);assert.ok(completa.esc.some(Boolean));
assert.equal(completa.tramos.filter(t=>t==='enlace_osm').length,2);
assert.ok(completa.total>80&&completa.total<130,'recorre OSM entre las puertas sin rodear los extremos');
const pasosCompletos=GEO.pasos(completa,{f:0});
assert.ok(pasosCompletos.some(p=>/sal del edificio/i.test(p.t)));assert.ok(pasosCompletos.some(p=>/entra al edificio/i.test(p.t)));
const sinPuerta=RED.crear(campusDos,{...ds,enlaces:ds.enlaces.slice(0,1)},'v');
assert.equal(RED.rutaUbicaciones(sinPuerta,[0.000055,0.0001],1,[0.000045,0.0009],0,edificiosDos,enEdificio),null,'no cruza a otro edificio sin enlace');
const parcial=RED.rutaUbicaciones(sinPuerta,[0.000055,0.0001],1,[0.000045,0.0009],0,edificiosDos,enEdificio,{destinoExterior:true});
assert.ok(parcial&&parcial.destinoIncompleto,'conserva la red disponible cuando falta la entrada al destino');
assert.ok(parcial.interior.some(Boolean)&&parcial.esc.some(Boolean)&&parcial.tramos.includes('enlace_osm'),
  'sale del edificio de origen por sus conexiones y continúa por OSM');
assert.notDeepEqual(parcial.pts.at(-1),[0.000045,0.0009],'no inventa una entrada al destino');
const origenSinSalida=RED.crear(campusDos,{...ds,enlaces:ds.enlaces.slice(1)},'v');
assert.equal(RED.rutaUbicaciones(origenSinSalida,[0.000055,0.0001],1,[0.000045,0.0009],0,edificiosDos,enEdificio,{destinoExterior:true}),null,
  'no inventa una salida si la red interior no está conectada a OSM');
const mismoTramo=RED.rutaUbicaciones(gd,[0.00005,0.0001],1,[0.000055,0.0001],1,edificiosDos,enEdificio);
assert.ok(mismoTramo&&mismoTramo.total<2,'dos posiciones en el mismo pasillo no obligan a un rodeo');
const acceso=(punto,pos,piso)=>({punto:punto.id,estado:'verificada',lat_lugar:pos[0],lng_lugar:pos[1],piso_lugar:piso,
  lat_punto:punto.lat,lng_punto:punto.lng,piso_punto:punto.piso});
const posA=[0.000055,0.0001],posB=[0.000045,0.0009];
const accesoA=acceso(ps[3],posA,1),accesoB=acceso(ps[5],posB,0);
const conAccesos=RED.rutaUbicaciones(gd,posA,1,posB,0,edificiosDos,enEdificio,{accesoOrigen:accesoA,accesoDestino:accesoB});
assert.ok(conAccesos&&conAccesos.accesoOrigenVerificado&&conAccesos.accesoDestinoVerificado);
assert.equal(conAccesos.tramos[0],'acceso_verificado');assert.equal(conAccesos.tramos.at(-1),'acceso_verificado');
assert.equal(conAccesos.aproximados[0],false,'un acceso revisado no se representa como aproximación');
const desactualizado=RED.rutaUbicaciones(gd,posA,1,posB,0,edificiosDos,enEdificio,{accesoDestino:{...accesoB,lat_lugar:0}});
assert.ok(desactualizado&&!desactualizado.accesoDestinoVerificado,'una coordenada de lugar distinta invalida la revisión en caché');
const puntoDesactualizado=RED.rutaUbicaciones(gd,posA,1,posB,0,edificiosDos,enEdificio,{accesoDestino:{...accesoB,lng_punto:0}});
assert.ok(puntoDesactualizado&&!puntoDesactualizado.accesoDestinoVerificado,'una coordenada de punto distinta invalida la revisión en caché');
const pendiente=RED.rutaUbicaciones(gd,posA,1,posB,0,edificiosDos,enEdificio,{accesoDestino:{...accesoB,estado:'pendiente'}});
assert.ok(pendiente&&!pendiente.accesoDestinoVerificado,'un acceso pendiente no se usa como revisado');
const puertaEnBorde={nodos:[[0,0],[0,0.001]],vias:[['footway',[0,1]]]};
const bordeDatos={puntos:[{id:'puerta',lat:0.000009,lng:0.0005,piso:0,tipo:'puerta'},
  {id:'pasillo',lat:0.00004,lng:0.0005,piso:0,tipo:'paso'}],
  conexiones:[conexion('puerta','pasillo','pasillo')],
  enlaces:[{punto:'puerta',mapa_version:'v',lat_a:0,lng_a:0,lat_b:0,lng_b:0.001,estado:'verificada'}]};
const borde=RED.crear(puertaEnBorde,bordeDatos,'v');
assert.ok(RED.rutaUbicaciones(borde,[0,0.0004],0,[0.00003,0.0005],0,[{p:'a'}],p=>p[0]>0.00001),
  'una puerta marcada fuera del contorno conecta el pasillo interior con OSM');
const exteriorConEscalones=RED.crear({nodos:[[0,0],[0,0.001]],vias:[['steps',[0,1]]]},
  {puntos:[],conexiones:[],enlaces:[]},'v');
assert.ok(RED.rutaUbicaciones(exteriorConEscalones,[0,0.0002],0,[0,0.0008],0,[],()=>false),
  'un tramo exterior de escalones también admite extremos sobre el camino');
// La salida más conveniente depende de todo el recorrido, no solo de la distancia interior a la puerta.
const campusPuertas={nodos:[[0,0],[0,0.001]],vias:[['footway',[0,1]]]};
const puertas=[{id:'izquierda',lat:0.00002,lng:0.00015,piso:0,tipo:'puerta'},
  {id:'centro',lat:0.00005,lng:0.00048,piso:0,tipo:'paso'},
  {id:'derecha',lat:0.00002,lng:0.00085,piso:0,tipo:'puerta'}];
const datosPuertas={puntos:puertas,conexiones:[conexion('izquierda','centro','pasillo'),conexion('centro','derecha','pasillo')],
  enlaces:['izquierda','derecha'].map(punto=>({punto,mapa_version:'v',lat_a:0,lng_a:0,lat_b:0,lng_b:0.001,estado:'verificada'}))};
const redPuertas=RED.crear(campusPuertas,datosPuertas,'v');
const edificioPuertas=[{p:'edificio'}],dentroPuertas=pos=>pos[0]>0.00001;
const puertaDerecha=RED.rutaUbicaciones(redPuertas,[0.00005,0.00048],0,[0,0.00095],0,edificioPuertas,dentroPuertas);
const puertaIzquierda=RED.rutaUbicaciones(redPuertas,[0.00005,0.00048],0,[0,0.00005],0,edificioPuertas,dentroPuertas);
assert.ok(puertaDerecha&&puertaIzquierda);
assert.ok(puertaDerecha.pts.some(p=>p[0]===puertas[2].lat&&p[1]===puertas[2].lng));
assert.ok(!puertaDerecha.pts.some(p=>p[0]===puertas[0].lat&&p[1]===puertas[0].lng));
assert.ok(puertaIzquierda.pts.some(p=>p[0]===puertas[0].lat&&p[1]===puertas[0].lng));
const regresoDerecha=RED.rutaUbicaciones(redPuertas,[0,0.00095],0,[0.00005,0.00048],0,edificioPuertas,dentroPuertas);
assert.ok(regresoDerecha&&regresoDerecha.pts.some(p=>p[0]===puertas[2].lat&&p[1]===puertas[2].lng),
  'desde el exterior elige la entrada que minimiza el recorrido completo');
// El mayor componente OSM no necesariamente es el que contiene a ambas personas.
const campusIslas={nodos:[[0,0],[0,0.001],[0,0.002],[0.0002,0.0001],[0.0002,0.0003]],
  vias:[['footway',[0,1,2]],['footway',[3,4]]]};
const islas=RED.crear(campusIslas,{puntos:[],conexiones:[],enlaces:[]},'v');
const isla=RED.rutaUbicaciones(islas,[0.0002,0.00012],0,[0.0002,0.00028],0,[],()=>false);
assert.ok(isla&&isla.total<20,'usa el componente pequeño cuando ambos extremos están sobre él');
assert.ok(!isla.aproximados.some(Boolean),'no inventa accesos hacia el componente más grande');
const alterna=RED.rutaUbicaciones(islas,[0.0002,0.00012],0,[0,0.0018],0,[],()=>false);
assert.ok(alterna,'si el tramo más cercano está aislado, encuentra otro que sí llega al destino');
assert.equal(alterna.tramos[0],'acceso_aproximado','el acceso a la alternativa se advierte al usuario');
assert.ok(alterna.distanciaOrigen>20&&alterna.distanciaOrigen<30);
// Dos trozos exteriores pueden estar conectados únicamente por un edificio atravesable.
const campusPuente={nodos:[[0,0],[0,0.0004],[0,0.0007],[0,0.0011]],vias:[['footway',[0,1]],['footway',[2,3]]]};
const puenteDatos={puntos:[{id:'oeste',lat:0.00001,lng:0.0004,piso:0,tipo:'puerta'},
  {id:'este',lat:0.00001,lng:0.0007,piso:0,tipo:'puerta'}],
  conexiones:[conexion('oeste','este','pasillo')],enlaces:[
    {punto:'oeste',mapa_version:'v',lat_a:0,lng_a:0,lat_b:0,lng_b:0.0004,estado:'verificada'},
    {punto:'este',mapa_version:'v',lat_a:0,lng_a:0.0007,lat_b:0,lng_b:0.0011,estado:'verificada'}]};
const puente=RED.crear(campusPuente,puenteDatos,'v');
for(const [a,b] of [[[0,0.00005],[0,0.00105]],[[0,0.00105],[0,0.00005]]]){
  const trayecto=RED.rutaUbicaciones(puente,a,0,b,0,[],()=>false);
  assert.ok(trayecto,'la ruta atraviesa el edificio entre tramos exteriores distintos');
  assert.equal(trayecto.puerta.filter(Boolean).length,2,'el recorrido cruza ambas puertas');
  assert.equal(trayecto.tramos.filter(t=>t==='enlace_osm').length,2);
  const indicaciones=GEO.pasos(trayecto,{f:0});
  assert.ok(indicaciones.some(p=>/entra al edificio/i.test(p.t)));
  assert.ok(indicaciones.some(p=>/sal del edificio/i.test(p.t)));
}
const puenteIncompleto=RED.crear(campusPuente,{...puenteDatos,enlaces:puenteDatos.enlaces.slice(0,1)},'v');
assert.equal(RED.rutaUbicaciones(puenteIncompleto,[0,0.00005],0,[0,0.00105],0,[],()=>false),null,
  'sin enlace revisado no se inventa el acceso a la otra red exterior');
const descansos=[{id:'abajo',lat:0.00005,lng:0.0005,piso:0,tipo:'escalera'},
  {id:'arriba',lat:0.00005,lng:0.0005,piso:1,tipo:'escalera'}];
const soloEscalera=RED.crear({nodos:[],vias:[]},{puntos:descansos,
  conexiones:[conexion('abajo','arriba','escalera')],enlaces:[]},'v');
const vertical=RED.rutaUbicaciones(soloEscalera,[0.00005,0.0005],0,[0.00005,0.0005],1,[{p:[]}],()=>true);
assert.ok(vertical&&vertical.esc[0],'una ubicación exacta puede partir y llegar a descansillos unidos solo por escalera');
assert.ok(GEO.pasos(vertical,{f:1}).some(p=>/sube/i.test(p.t)));
assert.equal(RED.rutaUbicaciones(soloEscalera,[0.00006,0.0005],0,[0.00005,0.0005],1,[{p:[]}],()=>true),null,
  'no inventa un acceso al descansillo solo por cercanía');
const campusHueco={nodos:[[0,0],[0,0.0004],[0,0.00041],[0,0.00081]],
  vias:[['footway',[0,1]],['footway',[2,3]]],puentes:[[1,2]]};
const sinHueco=RED.crear(campusHueco,{puntos:[],conexiones:[],enlaces:[]},'v');
const conHueco=RED.crear(campusHueco,{puntos:[],conexiones:[],enlaces:[]},'v',{enlacesAutomaticos:true});
assert.equal(RED.ruta(sinHueco,'osm:0','osm:3'),null,'la red revisada no incorpora huecos automáticos');
assert.ok(RED.ruta(conHueco,'osm:0','osm:3').tramos.includes('puente_osm_aproximado'));
const rutaHueco=RED.rutaUbicaciones(conHueco,[0,0.00001],0,[0,0.0008],0,[],()=>false);
assert.ok(rutaHueco&&rutaHueco.tramos.includes('puente_osm_aproximado'));
assert.equal(rutaHueco.aproximados[rutaHueco.tramos.indexOf('puente_osm_aproximado')],true,
  'el hueco automático se dibuja como aproximado');
const soloExteriorHueco=RED.rutaExterior(conHueco,[0,0.00001],[0,0.0008]);
assert.ok(soloExteriorHueco&&soloExteriorHueco.aproximados.some(Boolean),'el recorrido exterior conserva el aviso del hueco');
const huecoLargo={...campusHueco,nodos:[[0,0],[0,0.0004],[0,0.00043],[0,0.00081]]};
assert.equal(RED.ruta(RED.crear(huecoLargo,{puntos:[],conexiones:[],enlaces:[]},'v',{enlacesAutomaticos:true}),
  'osm:0','osm:3'),null,'no se conecta automáticamente un hueco mayor de dos metros');
console.log('Red: rutas entre edificios, accesos aproximados, escaleras y enlaces comprobados.');
