/* Ejecuta la migración real en PostgreSQL local (PGlite), sin acceder a Supabase. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const sql=nombre=>fs.readFileSync(path.join(__dirname,nombre),'utf8');
(async()=>{
  const db=new PGlite();
  await db.exec(`create role anon; create role authenticated;
    create function public.permiso_pathnode(text) returns boolean language sql stable as
    $$ select coalesce(current_setting('pathnode.prueba_permiso',true),'no')='si' $$;
    grant execute on function public.permiso_pathnode(text) to authenticated;
    create table public.caminos_pathnode (id bigint primary key,nombre text,puntos jsonb);`);
  await db.exec(sql('red_puntos.sql'));
  await db.exec(`insert into public.caminos_pathnode values (1,'Ejemplo',
    '[{"lat":8.297,"lng":-62.711,"f":0,"t":"puerta"},{"lat":8.2971,"lng":-62.711,"f":0},{"lat":8.2971,"lng":-62.711,"f":1}]');`);
  await db.exec(sql('convertir_caminos.sql'));
  await db.exec(sql('convertir_caminos.sql'));
  let r=await db.query('select public.red_publica_pathnode() as red');
  assert.equal(r.rows[0].red.puntos.length,3);
  assert.equal(r.rows[0].red.conexiones.length,2);
  assert.ok(r.rows[0].red.conexiones.every(c=>c.estado==='pendiente'));
  await db.exec('set role anon');
  r=await db.query('select public.red_publica_pathnode() as red');assert.equal(r.rows[0].red.puntos.length,3);
  await assert.rejects(db.exec("insert into public.puntos_red_pathnode(lat,lng,piso) values (8.297,-62.711,0)"));
  await db.exec('reset role; set role authenticated');
  await assert.rejects(db.exec("insert into public.puntos_red_pathnode(lat,lng,piso) values (8.297,-62.711,0)"));
  await db.exec("select set_config('pathnode.prueba_permiso','si',false)");
  await db.exec("insert into public.puntos_red_pathnode(lat,lng,piso) values (8.297,-62.711,0)");
  await db.exec('reset role');
  await db.exec("update public.conexiones_red_pathnode set tipo='escalera' where origen_camino=1 and origen_posicion=0");
  await assert.rejects(db.exec("update public.conexiones_red_pathnode set estado='verificada' where origen_camino=1 and origen_posicion=0"),/escalera/);
  await db.exec("update public.conexiones_red_pathnode set tipo='pasillo' where origen_camino=1 and origen_posicion=0");
  await assert.rejects(db.exec('delete from public.puntos_red_pathnode where origen_camino=1 and origen_posicion=0'),/foreign key/i);
  await db.exec("update public.conexiones_red_pathnode set estado='verificada' where origen_camino=1 and origen_posicion=0");
  await db.exec('update public.puntos_red_pathnode set lat=lat+0.00001 where origen_camino=1 and origen_posicion=0');
  r=await db.query('select estado from public.conexiones_red_pathnode where origen_camino=1 and origen_posicion=0');
  assert.equal(r.rows[0].estado,'pendiente','mover el punto invalida la revisión');
  await assert.rejects(db.exec(sql('convertir_caminos.sql')),/cambiaron/);
  await db.close();
  console.log('PostgreSQL: migración repetible, lectura pública, permisos y revisiones comprobados.');
})().catch(e=>{console.error(e);process.exitCode=1});
