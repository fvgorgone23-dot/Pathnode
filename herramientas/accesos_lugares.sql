-- Enlaces revisables entre destinos publicados y puntos de la red. Ejecutar después de red_puntos.sql.
-- La asociación no mueve el destino: acredita el tramo entre sus coordenadas y el punto elegido.
begin;

create table public.accesos_lugares_pathnode (
  id uuid primary key default gen_random_uuid(),
  lugar bigint not null unique references public.lugares_pathnode(id) on delete cascade,
  punto uuid not null references public.puntos_red_pathnode(id) on delete restrict,
  estado text not null default 'pendiente' check (estado in ('pendiente','verificada','deshabilitada')),
  lat_lugar double precision, lng_lugar double precision, piso_lugar integer,
  lat_punto double precision, lng_punto double precision, piso_punto integer,
  version integer not null default 1,
  actualizado timestamptz not null default now()
);

create function public.validar_acceso_lugar_pathnode() returns trigger
language plpgsql set search_path = '' as $$
declare lugar_reg public.lugares_pathnode%rowtype; punto_reg public.puntos_red_pathnode%rowtype;
begin
  select * into lugar_reg from public.lugares_pathnode where id=new.lugar;
  select * into punto_reg from public.puntos_red_pathnode where id=new.punto;
  if lugar_reg.id is null or punto_reg.id is null then raise exception 'El lugar y el punto deben existir'; end if;
  if new.estado='verificada' and lugar_reg.piso<>punto_reg.piso then
    raise exception 'El acceso debe conectar puntos del mismo piso';
  end if;
  if tg_op='UPDATE' then
    new.version:=old.version+1;
    new.actualizado:=now();
    if (new.lugar,new.punto) is distinct from (old.lugar,old.punto) then new.estado:='pendiente'; end if;
  end if;
  if new.estado='verificada' then
    new.lat_lugar:=lugar_reg.lat;new.lng_lugar:=lugar_reg.lng;new.piso_lugar:=lugar_reg.piso;
    new.lat_punto:=punto_reg.lat;new.lng_punto:=punto_reg.lng;new.piso_punto:=punto_reg.piso;
  else
    new.lat_lugar:=null;new.lng_lugar:=null;new.piso_lugar:=null;
    new.lat_punto:=null;new.lng_punto:=null;new.piso_punto:=null;
  end if;
  return new;
end;
$$;
create trigger validar_acceso_lugar before insert or update on public.accesos_lugares_pathnode
for each row execute function public.validar_acceso_lugar_pathnode();

-- Cualquier movimiento deja de acreditar el trayecto revisado, aun si el nombre no cambió.
create function public.invalidar_acceso_lugar_pathnode() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.lat,new.lng,new.piso) is distinct from (old.lat,old.lng,old.piso) then
    update public.accesos_lugares_pathnode set estado='pendiente' where lugar=old.id;
  end if;
  return new;
end;
$$;
create trigger invalidar_acceso_lugar after update on public.lugares_pathnode
for each row execute function public.invalidar_acceso_lugar_pathnode();

create function public.invalidar_acceso_punto_pathnode() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.lat,new.lng,new.piso,new.tipo) is distinct from (old.lat,old.lng,old.piso,old.tipo) then
    update public.accesos_lugares_pathnode set estado='pendiente' where punto=old.id;
  end if;
  return new;
end;
$$;
create trigger invalidar_acceso_punto after update on public.puntos_red_pathnode
for each row execute function public.invalidar_acceso_punto_pathnode();

alter table public.accesos_lugares_pathnode enable row level security;
revoke all on public.accesos_lugares_pathnode from anon, authenticated;
grant select on public.accesos_lugares_pathnode to anon, authenticated;
grant insert, update, delete on public.accesos_lugares_pathnode to authenticated;
create policy accesos_lugares_lectura on public.accesos_lugares_pathnode for select to anon, authenticated using (true);
create policy accesos_lugares_edicion on public.accesos_lugares_pathnode for all to authenticated
  using (public.permiso_pathnode('caminos')) with check (public.permiso_pathnode('caminos'));

create or replace function public.red_publica_pathnode() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'puntos', coalesce((select jsonb_agg(p order by p.id) from public.puntos_red_pathnode p), '[]'::jsonb),
    'conexiones', coalesce((select jsonb_agg(c order by c.id) from public.conexiones_red_pathnode c), '[]'::jsonb),
    'enlaces', coalesce((select jsonb_agg(e order by e.id) from public.enlaces_osm_pathnode e), '[]'::jsonb),
    'accesos', coalesce((select jsonb_agg(a order by a.id) from public.accesos_lugares_pathnode a), '[]'::jsonb)
  );
$$;
commit;
