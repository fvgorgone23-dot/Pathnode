/* Arranque y navegación en un DOM local, sin conexión ni escritura en Supabase. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const dom=new JSDOM('<!doctype html><html><body><div class="stage"><div id="app"></div></div></body></html>',
  {url:'http://localhost/',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window;
w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
w.scrollTo=()=>{};
for(const archivo of ['datos.js','campus.js','lugares.js','caminos.js','geo.js','red.js','mapa.js','servicio.js','app.js']){
  let codigo=fs.readFileSync(path.join(__dirname,'..',archivo),'utf8');
  // La exposición solo existe en este DOM de prueba; no modifica el código distribuido.
  if(archivo==='app.js')codigo=codigo.replace(/\}\)\(\);\s*$/, 'window.__prueba={S:S,GPS:GPS,ACCIONES:ACCIONES,render:render,buildSteps:buildSteps,actualizarGuia:actualizarGuia,vistaNav:PANTALLAS.nav,estado:function(){return ESTADO_RUTA},ruta:function(){return RUTA},cargarRed:function(d){RED_DATOS=d;RED_GRAFO=null},vencer:function(){ultRuta=Date.now()-6000}};})();');
  w.eval(codigo+'\n//# sourceURL='+archivo);
}
assert.ok(w.document.querySelector('#app .screen'),'la aplicación muestra la pantalla inicial');
const visitante=w.document.querySelector('[data-a="visitante"]');
assert.ok(visitante,'existe la entrada de visitante');
visitante.click();
assert.ok(w.document.body.textContent.includes('Lugares'),'la visita muestra el inicio');
w.__prueba.S.user={rol:'administrador'};
w.__prueba.S.screen='gestlugares';w.__prueba.render();
assert.ok(w.document.body.textContent.includes('Puntos y conexiones'));
assert.equal(w.document.body.textContent.includes('Caminos interiores'),false,'la administración ofrece solo la red actual');
w.__prueba.S.screen='gestred';w.__prueba.render();
assert.ok(w.document.body.textContent.includes('Puntos y conexiones'));
w.__prueba.ACCIONES.nuevopunto();
assert.ok(w.document.querySelector('[data-f="puntored"]'),'el formulario permite crear un punto');
assert.ok(w.document.querySelector('[data-redform="piso"]'),'el formulario solicita confirmar el piso');
w.__prueba.S.origin={t:'mapa',ll:[8.296344,-62.7119404]};
w.__prueba.S.place={id:42,n:'Destino',lat:8.2967848,lng:-62.711615,f:2};
w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'parcial','la red exterior sigue disponible sin puntos interiores');
assert.match(w.__prueba.S.steps.at(-1).d,/no está verificada/,'el acceso final permanece sin verificar');
w.__prueba.S.origin={t:'aqui'};
w.__prueba.GPS.pos={lat:8.296344,lng:-62.7119404,acc:8};w.__prueba.GPS.ult=Date.now()-21000;
w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'esperando','una posición GPS antigua no debe iniciar una ruta equivocada');
w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'parcial','una posición GPS reciente permite calcular');
w.__prueba.S.origin={t:'mapa',ll:[0,0]};
w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'sin ruta');
assert.match(w.__prueba.vistaNav(),/No encontramos una red conectada/,'no se muestra una ruta recta como si fuera segura');
const campusPrueba={nodos:[[8.29699,-62.711],[8.29699,-62.7109]],vias:[['footway',[0,1]]],
  edificios:[{p:[[8.297,-62.7111],[8.297,-62.7109],[8.2971,-62.7109],[8.2971,-62.7111]]}]};
w.PN_CAMPUS=campusPrueba;
const nodos=[{id:'inicio',lat:8.29701,lng:-62.711,piso:0,tipo:'paso'},
  {id:'salida',lat:8.297001,lng:-62.711,piso:0,tipo:'puerta'}];
w.__prueba.cargarRed({puntos:nodos,conexiones:[{desde:'inicio',hasta:'salida',tipo:'pasillo',estado:'verificada'}],
  enlaces:[{punto:'salida',mapa_version:w.PN_RED.versionMapa(campusPrueba),lat_a:8.29699,lng_a:-62.711,lat_b:8.29699,lng_b:-62.7109,estado:'verificada'}]});
w.__prueba.S.screen='nav';w.__prueba.S.origin={t:'aqui'};w.__prueba.S.place={id:43,n:'Destino',lat:8.29699,lng:-62.7109,f:0};
w.__prueba.GPS.pos={lat:8.29699,lng:-62.711,acc:8};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
assert.ok(!w.__prueba.ruta().interior.some(Boolean),'una lectura fuera del edificio empieza con un tramo exterior');
w.__prueba.GPS.pos={lat:8.29701,lng:-62.711,acc:8};w.__prueba.GPS.ult=Date.now();w.__prueba.vencer();w.__prueba.actualizarGuia();
assert.ok(w.__prueba.ruta().interior.some(Boolean),'al corregirse el GPS dentro del edificio se incorporan los puntos interiores');
dom.window.close();
console.log('Interfaz: arranque, visita y formulario del personal comprobados sin red.');
