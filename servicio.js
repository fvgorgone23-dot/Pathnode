/*
 * Acceso web a Supabase. La clave publicable identifica el proyecto, no concede permisos por sí sola: la base aplica
 * seguridad por filas y nunca se incluye aquí la clave secreta. La app conserva los borradores fuera de este módulo.
 * Las consultas de perfil se hacen fuera de onAuthStateChange: esperar otra llamada a Supabase dentro del callback
 * puede bloquear el cliente (documentado por Supabase, 2026-12-04).
 */
(function(){
'use strict';
var URL_BASE='https://frwlsnmycbcuqwurpumi.supabase.co';
var CLAVE_PUBLICA='sb_publishable_nDMvzhWax5u0uu06FIdMUA_CX28C3yv';
var cliente=window.supabase&&window.supabase.createClient(URL_BASE,CLAVE_PUBLICA,{auth:{flowType:'pkce'}});
function disponible(){return !!cliente}
function exigir(){if(!cliente)throw new Error('No se pudo cargar el servicio. Comprueba tu conexión.');return cliente}
function resultado(r){if(r.error)throw r.error;return r.data}
function lugar(x){return {id:x.id,n:x.nombre,c:x.categoria,lat:x.lat,lng:x.lng,f:x.piso,d:x.descripcion||'',foto:x.foto||''}}
function camino(x){return {id:x.id,n:x.nombre,pts:x.puntos}}
function evento(x){return {id:x.id,n:x.nombre,t:x.tipo,l:x.lugar_id,fecha:x.fecha,h:x.hora.slice(0,5),d:x.descripcion||'',by:x.autor}}
async function publicados(){
  var c=exigir(),r=await Promise.all([c.from('lugares_pathnode').select('*'),c.from('caminos_pathnode').select('*'),c.from('eventos_pathnode').select('*')]);
  return {lugares:resultado(r[0]).map(lugar),caminos:resultado(r[1]).map(camino),eventos:resultado(r[2]).map(evento)};
}
// La consulta periódica no requiere activar Realtime en el proyecto de Supabase. Al volver a la pestaña o recuperar
// conexión se consulta de inmediato; mientras está oculta se evita consumir cuota. Las llamadas no se solapan.
function vigilarPublicados(actualizar){
  var ocupado=false,pendiente=false;
  async function intentar(){
    if(document.hidden||navigator.onLine===false)return;
    if(ocupado){pendiente=true;return}
    ocupado=true;
    try{await actualizar()}catch(e){/* La siguiente consulta conserva y vuelve a intentar los datos locales. */}
    finally{ocupado=false;if(pendiente){pendiente=false;intentar()}}
  }
  var intervalo=setInterval(intentar,10000);
  window.addEventListener('online',intentar);
  document.addEventListener('visibilitychange',intentar);
  return function(){clearInterval(intervalo);window.removeEventListener('online',intentar);document.removeEventListener('visibilitychange',intentar)};
}
async function perfil(usuario){
  var p=resultado(await exigir().from('perfiles_pathnode').select('rol,editar_lugares,editar_caminos').eq('usuario_id',usuario.id).maybeSingle());
  return p||null;
}
async function entrar(){resultado(await exigir().auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}}))}
async function salir(){resultado(await exigir().auth.signOut({scope:'local'}))}
function escuchar(fn){exigir().auth.onAuthStateChange(function(tipo,sesion){setTimeout(function(){fn(tipo,sesion)},0)})}
async function guardarLugar(x){
  var c=exigir(),foto=x.foto||'';
  if(/^data:image\//.test(foto)){
    var blob=await (await fetch(foto)).blob(),ruta=x.id+'/'+Date.now()+'.jpg';
    resultado(await c.storage.from('lugares').upload(ruta,blob,{contentType:'image/jpeg',upsert:false}));
    foto=c.storage.from('lugares').getPublicUrl(ruta).data.publicUrl;
  }
  resultado(await c.from('lugares_pathnode').upsert({id:x.id,nombre:x.n,categoria:x.c,lat:x.lat,lng:x.lng,piso:x.f,descripcion:x.d||'',foto:foto}).select('id').single());
}
async function guardarCamino(x){resultado(await exigir().from('caminos_pathnode').upsert({id:x.id,nombre:x.n,puntos:x.pts}).select('id').single())}
// Las tablas nuevas se consultan aparte durante la transición: un servidor aún sin migrar no debe impedir leer lugares.
// El número de versión evita sobrescribir cambios de otra persona sin detectarlos.
async function leerRed(){
  var r=resultado(await exigir().rpc('red_publica_pathnode'));
  if(!r||!Array.isArray(r.puntos)||!Array.isArray(r.conexiones)||!Array.isArray(r.enlaces))throw new Error('La red recibida está incompleta');
  return r;
}
async function crearElementoRed(tabla,datos){
  if(['puntos_red_pathnode','conexiones_red_pathnode','enlaces_osm_pathnode','accesos_lugares_pathnode'].indexOf(tabla)<0)throw new Error('Tabla de red inválida');
  return resultado(await exigir().from(tabla).insert(datos).select('*').single());
}
async function buscarElementoRed(tabla,id){
  if(['puntos_red_pathnode','conexiones_red_pathnode','enlaces_osm_pathnode','accesos_lugares_pathnode'].indexOf(tabla)<0)throw new Error('Tabla de red inválida');
  return resultado(await exigir().from(tabla).select('*').eq('id',id).maybeSingle());
}
async function cambiarElementoRed(tabla,id,version,datos){
  if(['puntos_red_pathnode','conexiones_red_pathnode','enlaces_osm_pathnode','accesos_lugares_pathnode'].indexOf(tabla)<0)throw new Error('Tabla de red inválida');
  var fila=resultado(await exigir().from(tabla).update(datos).eq('id',id).eq('version',version).select('*').maybeSingle());
  if(!fila)throw new Error('El registro cambió o ya no existe. Actualiza la lista y revisa tus cambios.');
  return fila;
}
async function borrarElementoRed(tabla,id,version){
  if(['puntos_red_pathnode','conexiones_red_pathnode','enlaces_osm_pathnode','accesos_lugares_pathnode'].indexOf(tabla)<0)throw new Error('Tabla de red inválida');
  var fila=resultado(await exigir().from(tabla).delete().eq('id',id).eq('version',version).select('id').maybeSingle());
  if(!fila)throw new Error('El registro cambió o ya no existe. Actualiza la lista antes de eliminarlo.');
  return fila;
}
async function guardarEvento(x,autor){resultado(await exigir().from('eventos_pathnode').upsert({id:x.id,autor:autor,nombre:x.n,tipo:x.t,lugar_id:x.l,fecha:x.fecha,hora:x.h,descripcion:x.d||''}).select('id').single())}
async function usuarios(){return resultado(await exigir().rpc('usuarios_pathnode'))}
async function guardarPerfil(p){resultado(await exigir().from('perfiles_pathnode').upsert(p).select('usuario_id').single())}
async function borrar(tabla,id){resultado(await exigir().from(tabla).delete().eq('id',id).select('id').single())}
window.PN_SERVICIO={disponible:disponible,publicados:publicados,vigilarPublicados:vigilarPublicados,perfil:perfil,entrar:entrar,salir:salir,escuchar:escuchar,
  guardarLugar:guardarLugar,guardarCamino:guardarCamino,guardarEvento:guardarEvento,usuarios:usuarios,guardarPerfil:guardarPerfil,borrar:borrar,
  leerRed:leerRed,crearElementoRed:crearElementoRed,buscarElementoRed:buscarElementoRed,cambiarElementoRed:cambiarElementoRed,borrarElementoRed:borrarElementoRed};
})();
