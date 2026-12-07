/* Pruebas sin red del contrato de servicio.js: `node herramientas/prueba_servicio.js`.
 * La seguridad real la impone Supabase; aquí comprobamos que la web no oculte los errores del servidor.
 */
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const registros={lugares_pathnode:[{id:1,nombre:'Biblioteca',categoria:'servicio',lat:8.297,lng:-62.711,piso:0,descripcion:'',foto:''}],
  caminos_pathnode:[{id:2,nombre:'Puerta',puntos:[{lat:8.297,lng:-62.711,f:0},{lat:8.2971,lng:-62.711,f:0}]}],
  eventos_pathnode:[{id:3,nombre:'Charla',tipo:'charla',lugar_id:1,fecha:'2026-12-04',hora:'09:30:00',descripcion:'',autor:'autor'}]};
let rechazar=false,grabado=null;
const cliente={from(tabla){return {
  select(){return Promise.resolve({data:registros[tabla],error:null})},
  upsert(fila){grabado={tabla,fila};return {select(){return {single(){return Promise.resolve({data:rechazar?null:{id:fila.id},error:rechazar?new Error('Permiso denegado'):null})}}}}}
}},auth:{onAuthStateChange(){}},storage:{}};
let tick,temporizadorCancelado=false;
const eventosVentana={},eventosDocumento={},documento={hidden:false,addEventListener(n,f){eventosDocumento[n]=f},removeEventListener(n){delete eventosDocumento[n]}};
const contexto={window:{supabase:{createClient(){return cliente}},addEventListener(n,f){eventosVentana[n]=f},removeEventListener(n){delete eventosVentana[n]}},
  document:documento,navigator:{onLine:true},location:{origin:'http://localhost',pathname:'/'},setTimeout,fetch,
  setInterval(f,ms){assert.equal(ms,10000);tick=f;return 1},clearInterval(){temporizadorCancelado=true}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','servicio.js'),'utf8'),contexto);
(async()=>{
  const s=contexto.window.PN_SERVICIO,d=await s.publicados();
  assert.equal(d.lugares[0].n,'Biblioteca');assert.equal(d.caminos[0].pts.length,2);assert.equal(d.eventos[0].h,'09:30');
  await s.guardarEvento(d.eventos[0],'autor');assert.equal(grabado.tabla,'eventos_pathnode');assert.equal(grabado.fila.lugar_id,1);
  rechazar=true;
  await assert.rejects(s.guardarCamino(d.caminos[0]),/Permiso denegado/);
  let llamadas=0,terminar;
  const detener=s.vigilarPublicados(()=>{llamadas++;return new Promise(resolve=>{terminar=resolve})});
  tick();tick();assert.equal(llamadas,1,'no solapa consultas');
  terminar();await new Promise(resolve=>setTimeout(resolve,0));assert.equal(llamadas,2,'repite si llegó una solicitud mientras consultaba');
  terminar();await new Promise(resolve=>setTimeout(resolve,0));
  documento.hidden=true;tick();assert.equal(llamadas,2,'no consulta en una pestaña oculta');
  documento.hidden=false;contexto.navigator.onLine=false;tick();assert.equal(llamadas,2,'no consulta sin conexión');
  contexto.navigator.onLine=true;eventosVentana.online();assert.equal(llamadas,3,'consulta al recuperar la conexión');
  terminar();await new Promise(resolve=>setTimeout(resolve,0));
  eventosDocumento.visibilitychange();assert.equal(llamadas,4,'consulta al volver a la pestaña');
  terminar();await new Promise(resolve=>setTimeout(resolve,0));detener();assert.equal(temporizadorCancelado,true);
  console.log('Servicio: lectura, permisos y actualización automática comprobados.');
})().catch(e=>{console.error(e);process.exitCode=1});
