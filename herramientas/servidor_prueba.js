/* Servidor local de revisión visual: desactiva Supabase y prepara datos de prueba sin modificar la base. */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const raiz=path.resolve(__dirname,'..'),puerto=Number(process.argv[2]||8765);
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png'};
http.createServer((req,res)=>{
  const ruta=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const archivo=path.resolve(raiz,'.'+(ruta==='/'?'/index.html':ruta));
  if(!archivo.startsWith(raiz+path.sep)){res.writeHead(403).end();return}
  fs.readFile(archivo,(error,contenido)=>{
    if(error){res.writeHead(404).end();return}
    if(path.basename(archivo)==='index.html')contenido=Buffer.from(contenido.toString('utf8').replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js[^>]+><\/script>/,''));
    if(path.basename(archivo)==='app.js')contenido=Buffer.from(contenido.toString('utf8').replace(/\}\)\(\);\s*$/,
      `window.__revisionLocal=function(){
        S.user={rol:'administrador'};S.recordada=true;S.screen='gestred';
        RED_DATOS={puntos:[{id:'prueba-1',lat:8.29678,lng:-62.71161,piso:0,tipo:'puerta'},
          {id:'prueba-2',lat:8.29682,lng:-62.71161,piso:0,tipo:'paso'},
          {id:'prueba-3',lat:8.29682,lng:-62.71161,piso:1,tipo:'escalera'}],conexiones:[],enlaces:[],accesos:[]};
        RED_ESTADO='datos de prueba';RED_GRAFO=null;render();
      };
      window.__revisionGuia=function(){
        S.user=null;S.geo='no';S.cam='no';S.screen='nav';S.origin={t:'aqui'};S.place=lugById(1796226367203);
        GPS.pos={lat:8.296344,lng:-62.7119404,acc:8};GPS.ult=Date.now();RED_GRAFO=null;buildSteps();render();
      };})();`));
    res.writeHead(200,{'Content-Type':tipos[path.extname(archivo)]||'application/octet-stream','Cache-Control':'no-store'});res.end(contenido);
  });
}).listen(puerto,'127.0.0.1',()=>console.log('Revisión local sin Supabase: http://127.0.0.1:'+puerto));
