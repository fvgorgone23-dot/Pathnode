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
  // El acceso y sus coordenadas verificadas deben viajar juntos en la copia y retirarse al reconectar.
  const punto1={id:'p1',lat:8.297,lng:-62.711,piso:0,tipo:'paso'};
  const punto2={id:'p2',lat:8.29702,lng:-62.711,piso:0,tipo:'paso'};
  publicada={puntos:[punto1,punto2],conexiones:[{desde:'p1',hasta:'p2',tipo:'pasillo',estado:'verificada'}],enlaces:[],
    accesos:[{lugar:1,punto:'p2',estado:'verificada',lat_lugar:8.29703,lng_lugar:-62.711,piso_lugar:0,
      lat_punto:punto2.lat,lng_punto:punto2.lng,piso_punto:0}]};
  await b.window.__prueba.actualizarRed();
  const copiaConAcceso=JSON.parse(b.window.localStorage.getItem('pn_red_cache'));
  sinRed=true;
  const sinConexion=sesion(copiaConAcceso);
  function recorrido(w){
    const datos=w.__prueba.datos(),grafo=w.PN_RED.crear({nodos:[],vias:[]},datos,'v');
    return w.PN_RED.rutaUbicaciones(grafo,[8.297,-62.711],0,[8.29703,-62.711],0,[{p:[]}],()=>true,
      {accesoDestino:datos.accesos[0]});
  }
  assert.ok(recorrido(sinConexion.window).accesoDestinoVerificado,'el acceso revisado se recupera sin conexión');
  await assert.rejects(sinConexion.window.__prueba.actualizarRed(),/sin conexión/);
  sinRed=false;publicada.accesos[0].estado='pendiente';
  await sinConexion.window.__prueba.actualizarRed();
  assert.equal(recorrido(sinConexion.window).accesoDestinoVerificado,false,'la revisión retirada deja de usarse al reconectar');
  sinConexion.window.close();
  a.window.close();b.window.close();reiniciada.window.close();
  console.log('Sincronización: dos sesiones, copia local y reconexión comprobadas con servicio simulado.');
})().catch(e=>{console.error(e);process.exitCode=1});
