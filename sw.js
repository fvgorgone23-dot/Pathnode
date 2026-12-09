/* Copia de la aplicación para volver a abrirla después de una visita con conexión.
 * Los datos públicos siguen en localStorage; nunca se guardan peticiones de Supabase ni teselas de mapas.
 */
'use strict';
const CACHE='pathnode-app-20261209-12';
const ARCHIVOS=['./','./index.html','./styles.css','./logo.svg','./datos.js','./campus.js','./lugares.js',
  './caminos.js','./geo.js','./red.js','./mapa.js','./servicio.js','./app.js'];
const EXTERNOS=['https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0'];
self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(async function(c){
    await c.addAll(ARCHIVOS);
    await Promise.allSettled(EXTERNOS.map(function(url){return c.add(url)}));
    await self.skipWaiting();
  }));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.filter(function(k){return k.indexOf('pathnode-app-')===0&&k!==CACHE}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}));
});
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var u=new URL(e.request.url),local=u.origin===self.location.origin,externo=EXTERNOS.indexOf(u.href)>=0;
  if(!local&&!externo)return;
  if(local&&e.request.mode==='navigate'){
    e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(function(){return caches.match('./index.html')}));return;
  }
  if(local){e.respondWith(fetch(e.request,{cache:'no-cache'}).catch(function(){return caches.match(e.request,{ignoreSearch:true})}));return}
  e.respondWith(caches.match(e.request).then(function(c){return c||fetch(e.request)}));
});
