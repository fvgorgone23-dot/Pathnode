-- Base de PathNode para Supabase/PostgreSQL. No ejecutar hasta configurar el proyecto y revisar sus permisos.
-- Las cuentas se identifican mediante auth.uid(), no por datos enviados por el navegador. Los dominios ayudan a
-- restringir el acceso, pero no demuestran el rol académico: un administrador asigna cada permiso expresamente.
-- El primer administrador se registra desde la consola segura con su UUID de auth.users, nunca desde la aplicación.

begin;

create table public.perfiles_pathnode (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  rol text not null check (rol in ('estudiante', 'personal', 'administrador')),
  editar_lugares boolean not null default false,
  editar_caminos boolean not null default false
);

create table public.lugares_pathnode (
  id bigint primary key,
  nombre text not null check (length(trim(nombre)) between 1 and 200),
  categoria text not null check (categoria in ('salon','oficina','lab','servicio','entrada','seguridad','info','otro')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  piso integer not null default 0 check (piso between 0 and 5),
  descripcion text not null default '',
  foto text not null default '',
  actualizado timestamptz not null default now()
);

-- La validación se ejecuta en la base: las comprobaciones del navegador se pueden omitir.
create function public.puntos_pathnode_validos(puntos jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  punto jsonb;
  latitud numeric;
  longitud numeric;
  piso numeric;
begin
  if jsonb_typeof(puntos) is distinct from 'array' then return false; end if;
  if jsonb_array_length(puntos) < 2 or jsonb_array_length(puntos) > 1000 then return false; end if;
  for punto in select value from jsonb_array_elements(puntos) loop
    if jsonb_typeof(punto) is distinct from 'object'
      or jsonb_typeof(punto -> 'lat') is distinct from 'number'
      or jsonb_typeof(punto -> 'lng') is distinct from 'number'
      or jsonb_typeof(punto -> 'f') is distinct from 'number' then return false; end if;
    latitud := (punto ->> 'lat')::numeric;
    longitud := (punto ->> 'lng')::numeric;
    piso := (punto ->> 'f')::numeric;
    if latitud not between -90 and 90 or longitud not between -180 and 180
      or piso not between 0 and 5 or piso <> trunc(piso)
      or (punto ? 't' and punto ->> 't' is distinct from 'puerta') then return false; end if;
    -- El radio coincide con GEO.enCampus; usar una caja sería demasiado permisivo en las esquinas.
    if power((latitud - 8.29713) * 110574, 2)
      + power((longitud + 62.71165) * 110154, 2) > 700 * 700 then return false; end if;
  end loop;
  return true;
exception when numeric_value_out_of_range then
  return false;
end;
$$;

create table public.caminos_pathnode (
  id bigint primary key,
  nombre text not null check (length(trim(nombre)) between 1 and 200),
  puntos jsonb not null check (public.puntos_pathnode_validos(puntos)),
  actualizado timestamptz not null default now()
);

create table public.eventos_pathnode (
  id bigint primary key,
  autor uuid not null references auth.users(id),
  nombre text not null check (length(trim(nombre)) between 1 and 200),
  tipo text not null,
  lugar_id bigint not null references public.lugares_pathnode(id) on delete restrict,
  fecha date not null,
  hora time not null,
  descripcion text not null default '',
  actualizado timestamptz not null default now()
);

-- La función consulta los permisos en el servidor y evita depender del estado local o de metadatos editables.
create function public.permiso_pathnode(capacidad text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case capacidad
      when 'administrar' then p.rol = 'administrador'
      when 'lugares' then p.rol = 'administrador' or p.editar_lugares
      when 'caminos' then p.rol = 'administrador' or p.editar_caminos
      when 'eventos' then p.rol in ('personal', 'administrador')
      else false end
    from public.perfiles_pathnode p
    join auth.users u on u.id = p.usuario_id
    join auth.sessions s on s.user_id = u.id and s.id::text = auth.jwt() ->> 'session_id'
    where p.usuario_id = auth.uid()
      and (s.not_after is null or s.not_after > now())
      and u.email_confirmed_at is not null
      and lower(split_part(u.email, '@', 2)) in ('est.ucab.edu.ve', 'ucab.edu.ve')
      and u.raw_app_meta_data ->> 'provider' = 'google'
  ), false);
$$;

-- Solo el administrador ve las cuentas institucionales que ya iniciaron sesión para poder asignarles un rol.
create function public.usuarios_pathnode()
returns table(usuario_id uuid, email text, nombre text, rol text, editar_lugares boolean, editar_caminos boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.permiso_pathnode('administrar') then raise exception 'Permiso denegado'; end if;
  return query select u.id, u.email::text, coalesce(u.raw_user_meta_data ->> 'full_name',u.email)::text,
    p.rol, coalesce(p.editar_lugares,false), coalesce(p.editar_caminos,false)
    from auth.users u left join public.perfiles_pathnode p on p.usuario_id=u.id
    where u.email_confirmed_at is not null
      and lower(split_part(u.email,'@',2)) in ('est.ucab.edu.ve','ucab.edu.ve')
      and u.raw_app_meta_data ->> 'provider' = 'google'
    order by u.email;
end;
$$;

alter table public.perfiles_pathnode enable row level security;
alter table public.lugares_pathnode enable row level security;
alter table public.caminos_pathnode enable row level security;
alter table public.eventos_pathnode enable row level security;

revoke all on public.perfiles_pathnode, public.lugares_pathnode, public.caminos_pathnode, public.eventos_pathnode from anon, authenticated;
grant select on public.lugares_pathnode, public.caminos_pathnode, public.eventos_pathnode to anon, authenticated;
grant select, insert, update, delete on public.perfiles_pathnode to authenticated;
grant insert, update, delete on public.lugares_pathnode, public.caminos_pathnode, public.eventos_pathnode to authenticated;
revoke all on function public.permiso_pathnode(text) from public;
grant execute on function public.permiso_pathnode(text) to authenticated;
revoke all on function public.usuarios_pathnode() from public;
grant execute on function public.usuarios_pathnode() to authenticated;

create policy perfiles_lectura on public.perfiles_pathnode for select to authenticated
  using (usuario_id = auth.uid() or public.permiso_pathnode('administrar'));
create policy perfiles_administrar on public.perfiles_pathnode for all to authenticated
  using (public.permiso_pathnode('administrar')) with check (public.permiso_pathnode('administrar'));

create policy lugares_lectura on public.lugares_pathnode for select to anon, authenticated using (true);
create policy lugares_edicion on public.lugares_pathnode for all to authenticated
  using (public.permiso_pathnode('lugares')) with check (public.permiso_pathnode('lugares'));
create policy caminos_lectura on public.caminos_pathnode for select to anon, authenticated using (true);
create policy caminos_edicion on public.caminos_pathnode for all to authenticated
  using (public.permiso_pathnode('caminos')) with check (public.permiso_pathnode('caminos'));
create policy eventos_lectura on public.eventos_pathnode for select to anon, authenticated using (true);
create policy eventos_crear on public.eventos_pathnode for insert to authenticated
  with check (autor = auth.uid() and public.permiso_pathnode('eventos'));
create policy eventos_cambiar on public.eventos_pathnode for update to authenticated
  using ((autor = auth.uid() and public.permiso_pathnode('eventos')) or public.permiso_pathnode('administrar'))
  with check ((autor = auth.uid() and public.permiso_pathnode('eventos')) or public.permiso_pathnode('administrar'));
create policy eventos_eliminar on public.eventos_pathnode for delete to authenticated
  using ((autor = auth.uid() and public.permiso_pathnode('eventos')) or public.permiso_pathnode('administrar'));

-- El depósito público «lugares» expone las fotos de los destinos; modificar archivos exige permiso de lugares.
create policy fotos_insertar_pathnode on storage.objects for insert to authenticated
  with check (bucket_id = 'lugares' and public.permiso_pathnode('lugares'));
create policy fotos_actualizar_pathnode on storage.objects for update to authenticated
  using (bucket_id = 'lugares' and public.permiso_pathnode('lugares'))
  with check (bucket_id = 'lugares' and public.permiso_pathnode('lugares'));
create policy fotos_eliminar_pathnode on storage.objects for delete to authenticated
  using (bucket_id = 'lugares' and public.permiso_pathnode('lugares'));

commit;
