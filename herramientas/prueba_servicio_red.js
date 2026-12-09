/* Pruebas del cliente de la red sin enviar datos a Supabase. */
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
let respuesta={id:'p',version:2},filtros=[],consultas=[];
const cliente={from(tabla){
  const consulta={select(){return consulta},order(){return consulta},range(inicio,fin){
    consultas.push({tabla,inicio,fin});return Promise.resolve({data:[],error:null});
  },insert(datos){consulta.datos=datos;return consulta},update(datos){consulta.datos=datos;return consulta},delete(){return consulta},
  eq(campo,valor){filtros.push([campo,valor]);return consulta},
  single(){return Promise.resolve({data:respuesta,error:null})},
  maybeSingle(){return Promise.resolve({data:respuesta,error:null})}};
  return consulta;
},rpc(nombre){assert.equal(nombre,'red_publica_pathnode');consultas.push(nombre);return Promise.resolve({data:{puntos:[],conexiones:[],enlaces:[]},error:null})},auth:{},storage:{}};
const contexto={window:{supabase:{createClient(){return cliente}}},navigator:{},document:{},location:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','servicio.js'),'utf8'),contexto);
(async()=>{
  const servicio=contexto.window.PN_SERVICIO;
  const red=await servicio.leerRed();assert.equal(red.puntos.length,0);assert.equal(consultas.length,1);
  await servicio.crearElementoRed('puntos_red_pathnode',{lat:8.297});
  await servicio.crearElementoRed('accesos_lugares_pathnode',{lugar:1,punto:'p',estado:'pendiente'});
  await servicio.cambiarElementoRed('puntos_red_pathnode','p',1,{piso:1});
  assert.deepEqual(filtros,[['id','p'],['version',1]]);
  filtros=[];await servicio.borrarElementoRed('puntos_red_pathnode','p',2);
  assert.deepEqual(filtros,[['id','p'],['version',2]],'la eliminación comprueba la versión');
  respuesta=null;
  await assert.rejects(servicio.cambiarElementoRed('puntos_red_pathnode','p',1,{}),/cambió/);
  await assert.rejects(servicio.borrarElementoRed('puntos_red_pathnode','p',1),/cambió/);
  await assert.rejects(servicio.crearElementoRed('perfiles_pathnode',{}),/inválida/);
  console.log('Servicio de red: lectura, creación y detección de conflictos comprobadas.');
})().catch(e=>{console.error(e);process.exitCode=1});
