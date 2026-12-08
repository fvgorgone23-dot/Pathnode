-- Modelo aditivo para la red de puntos. Revisar y ejecutar como migración independiente en Supabase.
-- La red anterior se conserva; la proximidad nunca acredita que una conexión sea transitable.
begin;

create table public.puntos_red_pathnode (
  id uuid primary key default gen_random_uuid(),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  piso integer not null check (piso between 0 and 5),
  tipo text not null default 'paso' check (tipo in ('paso', 'puerta', 'escalera')),
  origen_camino bigint,
  origen_posicion integer check (origen_posicion >= 0),
  version integer not null default 1,
  actualizado timestamptz not null default now(),
  check (power((lat - 8.29713) * 110574, 2) + power((lng + 62.71165) * 110154, 2) <= 700 * 700),
  check ((origen_camino is null) = (origen_posicion is null)),
  unique (origen_camino, origen_posicion)
);

create table public.conexiones_red_pathnode (
  id uuid primary key default gen_random_uuid(),
  desde uuid not null references public.puntos_red_pathnode(id) on delete restrict,
  hasta uuid not null references public.puntos_red_pathnode(id) on delete restrict,
  tipo text not null check (tipo in ('pasillo', 'escalera', 'puerta')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'verificada', 'deshabilitada')),
  origen_camino bigint,
  origen_posicion integer check (origen_posicion >= 0),
  version integer not null default 1,
  actualizado timestamptz not null default now(),
  check (desde <> hasta),
  check ((origen_camino is null) = (origen_posicion is null)),
  unique (origen_camino, origen_posicion)
);

-- El segmento se identifica por sus extremos y por la versión del mapa, no por índices del arreglo generado.
-- Una nueva versión del mapa obliga a revisar el enlace antes de volver a utilizarlo.
create table public.enlaces_osm_pathnode (
  id uuid primary key default gen_random_uuid(),
  punto uuid not null references public.puntos_red_pathnode(id) on delete restrict,
  mapa_version text not null check (length(trim(mapa_version)) > 0),
  lat_a double precision not null check (lat_a between -90 and 90),
  lng_a double precision not null check (lng_a between -180 and 180),
  lat_b double precision not null check (lat_b between -90 and 90),
  lng_b double precision not null check (lng_b between -180 and 180),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'verificada', 'deshabilitada')),
  version integer not null default 1,
  actualizado timestamptz not null default now(),
  check (lat_a <> lat_b or lng_a <> lng_b)
);

create function public.validar_enlace_osm_pathnode() returns trigger
language plpgsql set search_path = '' as $$
declare nivel integer; clase text;
begin
  select piso, tipo into nivel, clase from public.puntos_red_pathnode where id = new.punto;
  if nivel is null then raise exception 'El punto del enlace debe existir'; end if;
  if new.estado = 'verificada' and (nivel <> 0 or clase <> 'puerta') then
    raise exception 'Un enlace verificado a OSM requiere una puerta de planta baja';
  end if;
  if tg_op = 'UPDATE' then
    new.version := old.version + 1;
    new.actualizado := now();
    if (new.punto, new.mapa_version, new.lat_a, new.lng_a, new.lat_b, new.lng_b)
       is distinct from (old.punto, old.mapa_version, old.lat_a, old.lng_a, old.lat_b, old.lng_b) then
      new.estado := 'pendiente';
    end if;
  end if;
  return new;
end;
$$;
create trigger validar_enlace_osm before insert or update on public.enlaces_osm_pathnode
for each row execute function public.validar_enlace_osm_pathnode();

-- Las reglas también se aplican a llamadas directas a la API, no solo a los formularios.
create function public.validar_conexion_red_pathnode() returns trigger
language plpgsql set search_path = '' as $$
declare a integer; b integer;
begin
  select piso into a from public.puntos_red_pathnode where id = new.desde;
  select piso into b from public.puntos_red_pathnode where id = new.hasta;
  if a is null or b is null then raise exception 'Los puntos de la conexión deben existir'; end if;
  if new.estado = 'verificada' and (new.tipo = 'escalera') = (a = b) then
    raise exception 'Una escalera debe conectar pisos distintos; las demás conexiones, el mismo piso';
  end if;
  return new;
end;
$$;
create trigger validar_conexion_red before insert or update on public.conexiones_red_pathnode
for each row execute function public.validar_conexion_red_pathnode();

-- Cambiar coordenadas, piso o tipo invalida la revisión física de los tramos afectados.
create function public.cambiar_punto_red_pathnode() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.actualizado := now();
  if (new.lat, new.lng, new.piso, new.tipo) is distinct from (old.lat, old.lng, old.piso, old.tipo) then
    update public.conexiones_red_pathnode set estado = 'pendiente', version = version + 1, actualizado = now()
    where desde = old.id or hasta = old.id;
    update public.enlaces_osm_pathnode set estado = 'pendiente' where punto = old.id;
  end if;
  return new;
end;
$$;
create trigger cambiar_punto_red before update on public.puntos_red_pathnode
for each row execute function public.cambiar_punto_red_pathnode();

create function public.cambiar_conexion_red_pathnode() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.actualizado := now();
  if (new.desde, new.hasta, new.tipo) is distinct from (old.desde, old.hasta, old.tipo) then
    new.estado := 'pendiente';
  end if;
  return new;
end;
$$;
create trigger cambiar_conexion_red before update on public.conexiones_red_pathnode
for each row execute function public.cambiar_conexion_red_pathnode();

alter table public.puntos_red_pathnode enable row level security;
alter table public.conexiones_red_pathnode enable row level security;
alter table public.enlaces_osm_pathnode enable row level security;
revoke all on public.puntos_red_pathnode, public.conexiones_red_pathnode, public.enlaces_osm_pathnode from anon, authenticated;
grant select on public.puntos_red_pathnode, public.conexiones_red_pathnode, public.enlaces_osm_pathnode to anon, authenticated;
grant insert, update, delete on public.puntos_red_pathnode, public.conexiones_red_pathnode, public.enlaces_osm_pathnode to authenticated;
create policy puntos_red_lectura on public.puntos_red_pathnode for select to anon, authenticated using (true);
create policy puntos_red_edicion on public.puntos_red_pathnode for all to authenticated
  using (public.permiso_pathnode('caminos')) with check (public.permiso_pathnode('caminos'));
create policy conexiones_red_lectura on public.conexiones_red_pathnode for select to anon, authenticated using (true);
create policy conexiones_red_edicion on public.conexiones_red_pathnode for all to authenticated
  using (public.permiso_pathnode('caminos')) with check (public.permiso_pathnode('caminos'));
create policy enlaces_osm_lectura on public.enlaces_osm_pathnode for select to anon, authenticated using (true);
create policy enlaces_osm_edicion on public.enlaces_osm_pathnode for all to authenticated
  using (public.permiso_pathnode('caminos')) with check (public.permiso_pathnode('caminos'));

-- Una sola consulta lee las tres tablas en la misma instantánea de PostgreSQL, incluso durante ediciones simultáneas.
create function public.red_publica_pathnode() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'puntos', coalesce((select jsonb_agg(p order by p.id) from public.puntos_red_pathnode p), '[]'::jsonb),
    'conexiones', coalesce((select jsonb_agg(c order by c.id) from public.conexiones_red_pathnode c), '[]'::jsonb),
    'enlaces', coalesce((select jsonb_agg(e order by e.id) from public.enlaces_osm_pathnode e), '[]'::jsonb)
  );
$$;
revoke all on function public.red_publica_pathnode() from public;
grant execute on function public.red_publica_pathnode() to anon, authenticated;
commit;
