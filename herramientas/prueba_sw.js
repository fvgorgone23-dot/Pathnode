/* Contrato del servicio sin conexión, sin acceder a servidores ni modificar cachés del navegador. */
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const eventos={},agregados=[],buscados=[],opcionesRed=[];
const cache={async addAll(rutas){agregados.push(...rutas)},async add(url){agregados.push(url)}};
const self={location:{origin:'http://localhost:8765'},clients:{claim:async()=>{}},skipWaiting:async()=>{},
  addEventListener(nombre,fn){eventos[nombre]=fn}};
const caches={open:async()=>cache,keys:async()=>[],delete:async()=>true,
  match:async(req)=>{buscados.push(typeof req==='string'?req:req.url);return 'copia'}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'),{self,caches,URL,Promise,fetch:async(req,opciones)=>{opcionesRed.push(opciones);throw Error('sin red')}});
(async()=>{
  let promesa;eventos.install({waitUntil(p){promesa=p}});await promesa;
  assert.ok(agregados.includes('./red.js')&&agregados.includes('./app.js'));
  assert.ok(agregados.some(x=>x.includes('leaflet.min.js')));
  let respuesta;eventos.fetch({request:{method:'GET',mode:'navigate',url:'http://localhost:8765/'},respondWith(p){respuesta=p}});
  assert.equal(await respuesta,'copia');assert.ok(buscados.includes('./index.html'));
  assert.equal(opcionesRed[0].cache,'no-cache','la navegacion comprueba si hay una version nueva');
  respuesta=null;eventos.fetch({request:{method:'GET',url:'https://a.tile.openstreetmap.org/1/1/1.png'},respondWith(p){respuesta=p}});
  assert.equal(respuesta,null,'las teselas no se interceptan');
  eventos.fetch({request:{method:'GET',url:'https://ejemplo.supabase.co/rest/v1/puntos'},respondWith(p){respuesta=p}});
  assert.equal(respuesta,null,'las consultas privadas no se interceptan');
  console.log('Servicio sin conexión: copia local y exclusión de teselas y API comprobadas.');
})().catch(e=>{console.error(e);process.exitCode=1});
