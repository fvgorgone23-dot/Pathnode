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
  if(archivo==='app.js')codigo=codigo.replace(/\}\)\(\);\s*$/, 'window.__prueba={S:S,ACCIONES:ACCIONES,render:render,buildSteps:buildSteps,vistaNav:PANTALLAS.nav,estado:function(){return ESTADO_RUTA}};})();');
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
w.__prueba.S.origin={t:'mapa',ll:[0,0]};
w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'sin ruta');
assert.match(w.__prueba.vistaNav(),/No encontramos una red conectada/,'no se muestra una ruta recta como si fuera segura');
dom.window.close();
console.log('Interfaz: arranque, visita y formulario del personal comprobados sin red.');
