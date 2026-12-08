/* Dos sesiones aisladas con un servicio simulado: sincronización y recuperación sin conexión. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const archivos=['datos.js','campus.js','lugares.js','caminos.js','geo.js','red.js','mapa.js','servicio.js','app.js'];
let publicada={puntos:[],conexiones:[],enlaces:[]},sinRed=false;
function sesion(cache){
  const d=new JSDOM('<!doctype html><div class="stage"><div id="app"></div></div>',{url:'http://localhost/',runScripts:'outside-only',pretendToBeVisual:true});
  const w=d.window;w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});w.scrollTo=()=>{};
  if(cache)w.localStorage.setItem('pn_red_cache',JSON.stringify(cache));
  archivos.forEach(function(archivo){
    let codigo=fs.readFileSync(path.join(__dirname,'..',archivo),'utf8');
    if(archivo==='app.js')codigo=codigo.replace(/\}\)\(\);\s*$/,'window.__prueba={actualizarRed:actualizarRed,datos:function(){return RED_DATOS},estado:function(){return RED_ESTADO}};})();');
    w.eval(codigo+'\n//# sourceURL='+archivo);
  });
  w.PN_SERVICIO.leerRed=async()=>{if(sinRed)throw new Error('sin conexión');return JSON.parse(JSON.stringify(publicada))};
  return d;
}
(async()=>{
  const a=sesion(),b=sesion();
  await Promise.all([a.window.__prueba.actualizarRed(),b.window.__prueba.actualizarRed()]);
  publicada={puntos:[{id:'p1',lat:8.297,lng:-62.711,piso:0,tipo:'paso'}],conexiones:[],enlaces:[]};
  await a.window.__prueba.actualizarRed();
  assert.equal(b.window.__prueba.datos().puntos.length,0,'la segunda sesión todavía no consultó');
  await b.window.__prueba.actualizarRed();
  assert.equal(b.window.__prueba.datos().puntos[0].id,'p1','la segunda sesión ve lo publicado al consultar');
  const cache=JSON.parse(b.window.localStorage.getItem('pn_red_cache'));
  sinRed=true;
  await assert.rejects(b.window.__prueba.actualizarRed(),/sin conexión/);
  assert.equal(b.window.__prueba.datos().puntos[0].id,'p1','conserva la última red si falla la consulta');
  const reiniciada=sesion(cache);
  assert.equal(reiniciada.window.__prueba.estado(),'copia local');
  assert.equal(reiniciada.window.__prueba.datos().puntos[0].id,'p1','recupera la copia al reabrir');
  sinRed=false;publicada={puntos:[],conexiones:[],enlaces:[]};
  await reiniciada.window.__prueba.actualizarRed();
  assert.equal(reiniciada.window.__prueba.datos().puntos.length,0,'actualiza la copia al recuperar la conexión');
  a.window.close();b.window.close();reiniciada.window.close();
  console.log('Sincronización: dos sesiones, copia local y reconexión comprobadas con servicio simulado.');
})().catch(e=>{console.error(e);process.exitCode=1});
