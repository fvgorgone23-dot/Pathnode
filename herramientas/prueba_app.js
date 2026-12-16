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
  if(archivo==='app.js')codigo=codigo.replace(/\}\)\(\);\s*$/, 'window.__prueba={S:S,GPS:GPS,ACCIONES:ACCIONES,FORMULARIOS:FORMULARIOS,render:render,recargarLugares:recargarLugares,cfgMapa:cfgMapa,buildSteps:buildSteps,actualizarPublicos:actualizarPublicos,actualizarGuia:actualizarGuia,encenderCam:encenderCam,apagarCam:apagarCam,camara:CAM,arSVG:arSVG,simTick:simTick,setRuta:function(r){RUTA=r},quitarOrigenConfirmado:function(){ORIGEN_CONFIRMADO=null},vistaNav:PANTALLAS.nav,estado:function(){return ESTADO_RUTA},ruta:function(){return RUTA},cargarRed:function(d){RED_DATOS=d;RED_GRAFO=null},setPiso:function(p){PISO_MANUAL=p},vencer:function(){ultRuta=Date.now()-6000}};})();');
  w.eval(codigo+'\n//# sourceURL='+archivo);
}
assert.ok(w.document.querySelector('#app .screen'),'la aplicación muestra la pantalla inicial');
assert.match(w.__prueba.arSVG({i:'arrow-up'},false,true,true),/translate\(45 57\) scale\(\.7\)/,'la flecha de brujula conserva el giro al reducirse');
const visitante=w.document.querySelector('[data-a="visitante"]');
assert.ok(visitante,'existe la entrada de visitante');
visitante.click();
assert.ok(w.document.body.textContent.includes('Lugares'),'la visita muestra el inicio');
w.__prueba.S.group='lugares';w.__prueba.S.screen='lista';w.__prueba.render();
let bibliotecaFila=w.document.querySelector('[data-a="pick"][data-v="1796226367203"]');
let fotoLista=bibliotecaFila.querySelector('img.foto-lista');
assert.ok(fotoLista&&fotoLista.getAttribute('src').includes('biblioteca'),'la lista muestra la foto del lugar');
assert.equal(fotoLista.getAttribute('alt'),'','la foto decorativa no repite el nombre del botón');
fotoLista.dispatchEvent(new w.Event('error'));
assert.equal(fotoLista.hidden,true,'si falla la imagen queda visible el icono de respaldo');
assert.ok(bibliotecaFila.querySelector('.miniatura svg'));
const fotoGuardada=w.PN_LUGARES[0].foto;w.PN_LUGARES[0].foto='';w.__prueba.recargarLugares();w.__prueba.render();
bibliotecaFila=w.document.querySelector('[data-a="pick"][data-v="1796226367203"]');
assert.ok(!bibliotecaFila.querySelector('img')&&bibliotecaFila.querySelector('svg'),'un lugar sin foto conserva su icono');
w.PN_LUGARES[0].foto=fotoGuardada;w.__prueba.recargarLugares();
w.__prueba.S.user={rol:'administrador'};
w.__prueba.S.screen='gestlugares';w.__prueba.render();
assert.ok(w.document.body.textContent.includes('Puntos y conexiones'));
assert.equal(w.document.body.textContent.includes('Caminos interiores'),false,'la administración ofrece solo la red actual');
w.__prueba.S.screen='gestred';w.__prueba.render();
assert.ok(w.document.body.textContent.includes('Puntos y conexiones'));
const pedidos=[],detenidos=[];let seguimiento;
Object.defineProperty(w.navigator,'geolocation',{value:{getCurrentPosition(ok,error){pedidos.push({ok,error})},
  watchPosition(ok){seguimiento=ok;return 73},clearWatch(id){detenidos.push(id)}}});
w.__prueba.ACCIONES.nuevopunto();
assert.ok(w.document.querySelector('[data-f="puntored"]'),'el formulario permite crear un punto');
assert.ok(w.document.querySelector('[data-redform="piso"]'),'el formulario solicita confirmar el piso');
assert.equal(pedidos.length,1,'la pantalla solicita la ubicación sin guardar un punto');
pedidos.shift().ok({coords:{latitude:8.297,longitude:-62.711,accuracy:9}});
assert.equal(w.__prueba.cfgMapa('punto').yo.lat,8.297,'el mapa muestra la ubicación actual');
assert.equal(w.__prueba.cfgMapa('punto').marca,null,'el GPS automático no selecciona una posición para guardar');
assert.match(w.document.querySelector('#punto-gps-estado').textContent,/±9 m/);
w.__prueba.ACCIONES.puntogps();pedidos.shift().ok({coords:{latitude:8.29701,longitude:-62.71101,accuracy:6}});
assert.deepEqual(Array.from(w.__prueba.cfgMapa('punto').marca),[8.29701,-62.71101],'el botón selecciona la ubicación actual');
w.__prueba.cfgMapa('punto').alTocar([8.29702,-62.71102]);
seguimiento({coords:{latitude:8.29703,longitude:-62.71103,accuracy:7}});
assert.deepEqual(Array.from(w.__prueba.cfgMapa('punto').marca),[8.29702,-62.71102],'el seguimiento no sobrescribe la marca elegida');
assert.equal(w.__prueba.cfgMapa('punto').yo.lat,8.29703,'el punto azul sigue la nueva posición');
w.__prueba.S.screen='gestred';w.__prueba.render();assert.ok(detenidos.includes(73),'el GPS se detiene al salir del formulario');
w.__prueba.ACCIONES.nuevopunto();const lecturaAnterior=pedidos.shift();
w.__prueba.ACCIONES.puntogps();const lecturaSolicitada=pedidos.shift();
lecturaSolicitada.ok({coords:{latitude:8.29704,longitude:-62.71104,accuracy:5}});
lecturaAnterior.ok({coords:{latitude:8.29705,longitude:-62.71105,accuracy:9}});
assert.deepEqual(Array.from(w.__prueba.cfgMapa('punto').marca),[8.29704,-62.71104],'una lectura anterior no desplaza el punto seleccionado');
w.__prueba.ACCIONES.puntogps();pedidos.shift().error({code:1});
assert.match(w.document.querySelector('#punto-gps-estado').textContent,/permiso|mapa/i,'explica cómo continuar si falla la ubicación');
w.__prueba.S.origin={t:'mapa',ll:[8.296344,-62.7119404]};
w.__prueba.S.place={id:42,n:'Destino',lat:8.2967848,lng:-62.711615,f:2};
w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'parcial','la red exterior sigue disponible sin puntos interiores');
assert.match(w.__prueba.S.steps.at(-1).d,/Falta una conexión/,'el acceso final permanece sin verificar');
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
w.__prueba.S.screen='gestred';w.__prueba.render();
assert.match(w.document.body.textContent,/Estado por edificio/);
w.__prueba.ACCIONES.modoconectar();
w.__prueba.cfgMapa('red').alPuntoRed('inicio');w.__prueba.cfgMapa('red').alPuntoRed('salida');
assert.deepEqual(Array.from(w.__prueba.cfgMapa('red').seleccionRed),['inicio','salida'],'seleccionar puntos prepara una vista del tramo');
assert.ok(w.document.querySelector('[data-a="guardarconexionmapa"]'),'se ofrece guardar la conexión seleccionada');
w.__prueba.ACCIONES.modoconectar();
w.__prueba.S.screen='nav';w.__prueba.S.origin={t:'aqui'};w.__prueba.S.place={id:43,n:'Destino',lat:8.29699,lng:-62.7109,f:0};
w.__prueba.GPS.pos={lat:8.29699,lng:-62.711,acc:8};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
assert.ok(!w.__prueba.ruta().interior.some(Boolean),'una lectura fuera del edificio empieza con un tramo exterior');
w.__prueba.GPS.pos={lat:8.29701,lng:-62.711,acc:8};w.__prueba.GPS.ult=Date.now();w.__prueba.vencer();w.__prueba.actualizarGuia();
assert.ok(w.__prueba.ruta().interior.some(Boolean),'al corregirse el GPS dentro del edificio se incorporan los puntos interiores');
assert.ok(w.document.querySelector('[data-piso-nav]'),'la guía permite elegir manualmente el piso');
const otroEdificio={p:[[8.297,-62.71088],[8.297,-62.71080],[8.29705,-62.71080],[8.29705,-62.71088]]};
campusPrueba.edificios.push(otroEdificio);
w.__prueba.S.place={id:46,n:'Otro edificio',lat:8.29702,lng:-62.71084,f:0};w.__prueba.buildSteps();
assert.equal(w.__prueba.estado(),'parcial');
assert.ok(w.__prueba.ruta().destinoIncompleto&&w.__prueba.ruta().interior.some(Boolean),'conserva la salida interior cuando falta la entrada del destino');
assert.ok(w.__prueba.ruta().tramos.includes('enlace_osm'),'la ruta parcial sale por el enlace verificado');
assert.match(w.__prueba.vistaNav(),/falta la conexión al destino/i);
w.__prueba.S.step=w.__prueba.S.steps.length-1;
assert.doesNotMatch(w.__prueba.vistaNav(),/Ya llegué/,'no confirma llegada cuando falta el acceso final');
campusPrueba.edificios.pop();w.__prueba.S.place={id:43,n:'Destino',lat:8.29699,lng:-62.7109,f:0};w.__prueba.buildSteps();
w.__prueba.S.pos=0;w.__prueba.GPS.pos={lat:8.29699,lng:-62.7109,acc:50};w.__prueba.GPS.ult=Date.now();
w.__prueba.actualizarGuia();assert.equal(w.__prueba.S.pos,0,'una posición imprecisa no avanza la guía');
assert.match(w.document.querySelector('#aviso-gps').textContent,/pausado/);
w.__prueba.GPS.pos={lat:0,lng:0,acc:50};w.__prueba.actualizarGuia();
assert.equal(w.__prueba.S.screen,'nav','una lectura imprecisa fuera del campus no interrumpe la guía');
const enlaceLugar={lugar:43,punto:'salida',estado:'verificada',lat_lugar:8.29699,lng_lugar:-62.7109,piso_lugar:0,
  lat_punto:nodos[1].lat,lng_punto:nodos[1].lng,piso_punto:0};
w.__prueba.cargarRed({puntos:nodos,conexiones:[{desde:'inicio',hasta:'salida',tipo:'pasillo',estado:'verificada'}],
  enlaces:[{punto:'salida',mapa_version:w.PN_RED.versionMapa(campusPrueba),lat_a:8.29699,lng_a:-62.711,lat_b:8.29699,lng_b:-62.7109,estado:'verificada'}],accesos:[enlaceLugar]});
w.__prueba.GPS.pos={lat:8.29701,lng:-62.711,acc:8};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
assert.ok(w.__prueba.ruta().accesoDestinoVerificado,'la guía usa el acceso revisado del lugar seleccionado');
assert.doesNotMatch(w.__prueba.S.steps.at(-1).d,/aproximado/);
w.__prueba.S.pos=0;w.__prueba.setPiso(3);w.__prueba.actualizarGuia();
assert.equal(w.__prueba.S.pos,0,'no avanza proyectando la posición sobre un piso distinto');
assert.match(w.document.querySelector('#aviso-piso').textContent,/piso seleccionado/);
w.__prueba.setPiso(null);
const redRepetidaApp={puntos:[...nodos,{id:'escalera-repetida',lat:8.29702,lng:-62.711,piso:0,tipo:'escalera'}],
  conexiones:[{desde:'inicio',hasta:'salida',tipo:'pasillo',estado:'verificada'},
    {desde:'inicio',hasta:'escalera-repetida',tipo:'pasillo',estado:'verificada'}],
  enlaces:[{punto:'salida',mapa_version:w.PN_RED.versionMapa(campusPrueba),lat_a:8.29699,lng_a:-62.711,lat_b:8.29699,lng_b:-62.7109,estado:'verificada'}]};
w.__prueba.cargarRed(redRepetidaApp);w.__prueba.setPiso(null);w.__prueba.S.pos=0;w.__prueba.S.step=0;
campusPrueba.edificios.push(otroEdificio);
w.__prueba.S.place={id:46,n:'Otro edificio',lat:8.29702,lng:-62.71084,f:0};
w.__prueba.GPS.pos={lat:8.29701,lng:-62.711,acc:5};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();w.__prueba.render();
assert.equal(w.__prueba.estado(),'parcial','la ruta en planta baja se muestra antes de cambiar el piso');
const selectorPisoReal=w.document.querySelector('[data-piso-nav]');selectorPisoReal.value='1';
selectorPisoReal.dispatchEvent(new w.Event('change',{bubbles:true}));
assert.ok(w.__prueba.ruta()&&w.__prueba.ruta().etapaEscalera,'cambiar a piso 1 ofrece una escalera aunque el destino no este conectado');
w.__prueba.GPS.pos={lat:8.29699,lng:-62.711,acc:10};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
assert.ok(w.__prueba.ruta()&&w.__prueba.ruta().etapaEscalera,'un GPS cercano fuera del contorno encuentra la red del piso');
w.__prueba.GPS.pos={lat:8.29701,lng:-62.711,acc:5};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();

assert.ok(w.__prueba.ruta().tramos.includes('escalera_inferida'));
assert.doesNotMatch(w.__prueba.vistaNav(),/Ya llegué/);
w.__prueba.GPS.pos={lat:8.29702,lng:-62.711,acc:5};w.__prueba.actualizarGuia();
assert.match(w.__prueba.vistaNav(),/Baja hasta la planta baja/);
w.__prueba.ACCIONES.confirmarpiso();
assert.equal(w.__prueba.estado(),'parcial','al confirmar informa que falta el acceso al destino');
campusPrueba.edificios.pop();w.__prueba.quitarOrigenConfirmado();w.__prueba.setPiso(1);
w.__prueba.S.place={id:43,n:'Destino',lat:8.29699,lng:-62.7109,f:0};w.__prueba.S.pos=0;w.__prueba.S.step=0;

w.__prueba.GPS.pos={lat:8.29701,lng:-62.711,acc:5};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
assert.ok(w.__prueba.ruta()&&w.__prueba.ruta().tramos.includes('escalera_inferida'),'el selector de piso usa la red repetida');
const rutaAntes=w.__prueba.ruta(), indiceCambio=rutaAntes.tramos.indexOf('escalera_inferida');
const mapaEscalera=w.__prueba.cfgMapa('ruta');
assert.equal(mapaEscalera.ruta.pts.length,indiceCambio+1,'el mapa solo muestra hasta la escalera');
assert.deepEqual(Array.from(mapaEscalera.destino),Array.from(rutaAntes.pts[indiceCambio]));
assert.notDeepEqual(Array.from(mapaEscalera.destino),[w.__prueba.S.place.lat,w.__prueba.S.place.lng]);

w.__prueba.GPS.pos={lat:8.29702,lng:-62.711,acc:5};w.__prueba.actualizarGuia();
assert.match(w.__prueba.vistaNav(),/Baja hasta la planta baja/);
w.__prueba.ACCIONES.confirmarpiso();assert.equal(w.__prueba.ruta().pisos[0],0);
assert.notEqual(w.__prueba.ruta(),rutaAntes,'confirmar calcula otra ruta desde el piso alcanzado');
assert.deepEqual(Array.from(w.__prueba.cfgMapa('ruta').destino),[w.__prueba.S.place.lat,w.__prueba.S.place.lng]);
w.__prueba.quitarOrigenConfirmado();w.__prueba.setPiso(null);
const escalera=[{id:'abajo',lat:8.29702,lng:-62.711,piso:0,tipo:'paso'},
  {id:'pie',lat:8.29704,lng:-62.711,piso:0,tipo:'escalera'},
  {id:'alto',lat:8.29704,lng:-62.711,piso:1,tipo:'escalera'},
  {id:'arriba',lat:8.29706,lng:-62.711,piso:1,tipo:'paso'}];
w.__prueba.cargarRed({puntos:escalera,conexiones:[{desde:'abajo',hasta:'pie',tipo:'pasillo',estado:'verificada'},
  {desde:'pie',hasta:'alto',tipo:'escalera',estado:'verificada'},
  {desde:'alto',hasta:'arriba',tipo:'pasillo',estado:'verificada'}],enlaces:[]});
w.__prueba.S.place={id:44,n:'Piso superior',lat:8.29706,lng:-62.711,f:1};
w.__prueba.GPS.pos={lat:8.29702,lng:-62.711,acc:5};w.__prueba.GPS.ult=Date.now();w.__prueba.buildSteps();
const tramoEscalera=w.__prueba.ruta().esc.findIndex(Boolean);
assert.ok(tramoEscalera>=0,'la ruta de prueba incluye el cambio de piso');
w.__prueba.S.pos=0;w.__prueba.GPS.pos={lat:8.29706,lng:-62.711,acc:5};w.__prueba.actualizarGuia();
assert.ok(w.__prueba.S.pos<=w.__prueba.ruta().acum[tramoEscalera],
  'sin información de piso no se avanza automáticamente más allá de la escalera');
assert.match(w.__prueba.vistaNav(),/Sube hasta el piso 1/);
assert.match(w.__prueba.vistaNav(),/Ya estoy en el piso/);
const detenido=w.__prueba.S.pos;w.__prueba.actualizarGuia();
assert.equal(w.__prueba.S.pos,detenido);
w.__prueba.ACCIONES.confirmarpiso();
assert.equal(w.__prueba.ruta().pisos[0],1);
assert.doesNotMatch(w.__prueba.vistaNav(),/Ya estoy en el piso/);
assert.match(w.__prueba.vistaNav(),/>P1</);
w.__prueba.setPiso(null);w.__prueba.S.origin={t:'mapa',ll:[8.29702,-62.711]};
w.__prueba.buildSteps();w.__prueba.S.pos=0;w.__prueba.S.step=0;w.__prueba.S.hold=0;w.__prueba.S.screen='nav';
for(let i=0;i<20&&!w.__prueba.vistaNav().includes('Ya estoy en el piso');i++)w.__prueba.simTick();
assert.match(w.__prueba.vistaNav(),/Ya estoy en el piso/,'la simulacion espera confirmacion');
const pausaSimulada=w.__prueba.S.pos;w.__prueba.simTick();assert.equal(w.__prueba.S.pos,pausaSimulada);
w.__prueba.ACCIONES.confirmarpiso();assert.equal(w.__prueba.ruta().pisos[0],1);
const varias={pts:[[8.297,-62.711],[8.29701,-62.711],[8.29701,-62.711],[8.29701,-62.711],[8.29702,-62.711],[8.29702,-62.711],[8.29703,-62.711]],
  pisos:[0,0,1,2,2,1,1],acum:[0,2,5.5,9,11,14.5,16.5],total:16.5,
  esc:[false,true,true,false,true,false],tramos:['pasillo','escalera_inferida','escalera_inferida','pasillo','escalera_inferida','pasillo'],
  puerta:[false,false,false,false,false,false,false],interior:[true,true,true,true,true,true,true],aproximados:[false,false,false,false,false,false],pisoFin:1};
w.__prueba.setRuta(varias);w.__prueba.setPiso(0);w.__prueba.S.place={id:47,n:'Destino',f:1,lat:8.29703,lng:-62.711};
w.__prueba.S.steps=w.PN_GEO.pasos(varias,w.__prueba.S.place);w.__prueba.S.pos=0;w.__prueba.S.step=0;w.__prueba.S.hold=0;
for(let i=0;i<20&&!w.__prueba.vistaNav().includes('Ya estoy en el piso');i++)w.__prueba.simTick();
assert.match(w.__prueba.vistaNav(),/Sube hasta el piso 2/);w.__prueba.ACCIONES.confirmarpiso();
for(let i=0;i<20&&!w.__prueba.vistaNav().includes('Ya estoy en el piso');i++)w.__prueba.simTick();
assert.match(w.__prueba.vistaNav(),/Baja hasta el piso 1/);w.__prueba.ACCIONES.confirmarpiso();
assert.equal(w.__prueba.ruta().pisos[0],1);
w.__prueba.S.origin={t:'aqui'};w.__prueba.quitarOrigenConfirmado();
w.__prueba.S.place={id:46,n:'Planta baja',lat:8.29702,lng:-62.711,f:0};
w.__prueba.GPS.pos={lat:8.29706,lng:-62.711,acc:5};w.__prueba.GPS.ult=Date.now();
w.__prueba.buildSteps();w.__prueba.S.pos=0;w.__prueba.S.step=0;
w.__prueba.GPS.pos={lat:8.29702,lng:-62.711,acc:5};w.__prueba.actualizarGuia();
assert.match(w.__prueba.vistaNav(),/Baja hasta la planta baja/);
w.__prueba.ACCIONES.confirmarpiso();assert.equal(w.__prueba.ruta().pisos[0],0);
w.__prueba.setPiso(null);
const campusHueco={nodos:[[8.297,-62.711],[8.297,-62.7106],[8.297,-62.71059],[8.297,-62.71019]],
  vias:[['footway',[0,1]],['footway',[2,3]]],puentes:[[1,2]],edificios:[]};
w.PN_CAMPUS=campusHueco;w.__prueba.cargarRed({puntos:[],conexiones:[],enlaces:[]});
w.__prueba.S.origin={t:'mapa',ll:[8.297,-62.71099]};
w.__prueba.S.place={id:45,n:'Destino',lat:8.297,lng:-62.7102,f:1};w.__prueba.buildSteps();
assert.ok(w.__prueba.ruta()&&w.__prueba.ruta().soloExterior,'ofrece el exterior si falta el piso del destino');
assert.ok(w.__prueba.ruta().aproximados.some(Boolean),'el puente aproximado se conserva en el recorrido exterior');
assert.doesNotMatch(w.__prueba.vistaNav(),/tramos punteados no están verificados/i,'el mapa conserva los tramos aproximados sin mostrar ese aviso');
w.PN_CAMPUS=campusPrueba;
(async()=>{
  let solicitudCamara=null,detuvoCamara=false;
  const streamCamara={getTracks:()=>[{stop(){detuvoCamara=true}}]};
  Object.defineProperty(w.navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async (opciones)=>{solicitudCamara=opciones;return streamCamara}}});
  await new Promise((resolve,reject)=>w.__prueba.encenderCam(resolve,reject));
  assert.equal(solicitudCamara.video.facingMode.ideal,'environment');
  assert.equal(solicitudCamara.video.aspectRatio.ideal,16/9,'solicita la proporcion nativa sin exigir un formato');
  assert.equal(solicitudCamara.video.resizeMode.ideal,'none','prefiere no recortar digitalmente');
  assert.equal(solicitudCamara.audio,false);
  assert.equal(w.__prueba.camara.video.srcObject,streamCamara);
  assert.ok(w.__prueba.camara.video.hasAttribute('playsinline'));
  w.__prueba.apagarCam();assert.ok(detuvoCamara,'al cerrar la guia detiene la camara');
  w.navigator.mediaDevices.getUserMedia=async()=>{throw Object.assign(new Error('denegado'),{name:'NotAllowedError'})};
  assert.equal(await new Promise(resolve=>w.__prueba.encenderCam(()=>resolve('ok'),resolve)),'negada');
  w.navigator.mediaDevices.getUserMedia=async()=>{throw Object.assign(new Error('sin camara'),{name:'NotFoundError'})};
  assert.equal(await new Promise(resolve=>w.__prueba.encenderCam(()=>resolve('ok'),resolve)),'error');
  delete w.navigator.mediaDevices;
  let guardada=null;
  const red={puntos:[...nodos,{id:'otro',lat:8.29702,lng:-62.711,piso:1,tipo:'escalera'}],conexiones:[],enlaces:[],accesos:[]};
  w.__prueba.cargarRed(red);w.PN_SERVICIO.crearElementoRed=async(tabla,datos)=>{guardada={tabla,datos};
    (tabla==='conexiones_red_pathnode'?red.conexiones:tabla==='enlaces_osm_pathnode'?red.enlaces:red.accesos).push({...datos,id:'nueva',version:1})};
  w.PN_SERVICIO.leerRed=async()=>red;
  w.__prueba.S.screen='gestred';w.__prueba.render();w.__prueba.ACCIONES.modoconectar();
  w.__prueba.cfgMapa('red').alPuntoRed('inicio');w.__prueba.cfgMapa('red').alPuntoRed('otro');
  await w.__prueba.ACCIONES.guardarconexionmapa();
  assert.equal(guardada.tabla,'conexiones_red_pathnode');
  assert.equal(guardada.datos.tipo,'escalera','un cambio de piso se guarda como escalera');
  assert.equal(guardada.datos.estado,'pendiente','seleccionar puntos no verifica el paso físico');
  assert.deepEqual(Array.from(w.__prueba.cfgMapa('red').seleccionRed),['otro'],'se puede continuar la cadena desde el último punto');
  w.__prueba.ACCIONES.editarpunto({dataset:{v:'salida'}});w.__prueba.ACCIONES.vincularosm();
  w.__prueba.cfgMapa('enlaceosm').alSegmentoOsm(campusPrueba.nodos[0],campusPrueba.nodos[1]);
  assert.ok(w.document.querySelector('[data-a="guardarenlaceosm"]'),'se presenta el enlace antes de guardarlo');
  assert.ok(w.__prueba.cfgMapa('enlaceosm').segmentoSeleccionado,'el mapa recibe el tramo seleccionado');
  await w.__prueba.ACCIONES.guardarenlaceosm();
  assert.equal(guardada.tabla,'enlaces_osm_pathnode');assert.equal(guardada.datos.estado,'pendiente');
  const cuerpo=w.document.querySelector('.screen .body');cuerpo.scrollTop=150;
  let lugar=w.document.querySelector('[data-acceso="lugar"]');lugar.value='1796226367203';lugar.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(w.document.querySelector('.screen .body').scrollTop,150,'seleccionar un acceso conserva la posición en la lista');
  let punto=w.document.querySelector('[data-acceso="punto"]');punto.value='inicio';punto.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.ok(w.__prueba.cfgMapa('red').accesoPrevio,'el mapa muestra el acceso antes de guardarlo');
  await w.__prueba.FORMULARIOS.accesolugar();
  assert.equal(guardada.tabla,'accesos_lugares_pathnode');assert.equal(guardada.datos.estado,'pendiente');
  assert.equal(guardada.datos.lugar,1796226367203);assert.equal(guardada.datos.punto,'inicio');
  const biblioteca=w.PN_LUGARES[0];let lugaresActuales=w.PN_LUGARES.map(x=>({...x}));
  w.PN_SERVICIO.publicados=async()=>({lugares:lugaresActuales,caminos:[],eventos:[]});
  w.__prueba.S.screen='nav';w.__prueba.S.origin={t:'aqui'};
  w.__prueba.S.place={id:biblioteca.id,g:'lugares',n:biblioteca.n,lat:biblioteca.lat,lng:biblioteca.lng,f:biblioteca.f};
  lugaresActuales=lugaresActuales.map(x=>x.id===biblioteca.id?{...x,lat:x.lat+0.00002}:x);
  await w.__prueba.actualizarPublicos();
  assert.equal(w.__prueba.S.place.lat,biblioteca.lat+0.00002,'la navegación actualiza las coordenadas del destino publicado');
  lugaresActuales=lugaresActuales.filter(x=>x.id!==biblioteca.id);
  await w.__prueba.actualizarPublicos();
  assert.equal(w.__prueba.estado(),'sin ruta','un destino eliminado no conserva una ruta antigua');
  assert.match(w.__prueba.vistaNav(),/destino ya no está disponible/i);
  dom.window.close();
  console.log('Interfaz: navegación, selección de piso y creación de conexiones comprobadas sin red.');
})().catch(e=>{dom.window.close();console.error(e);process.exitCode=1});
