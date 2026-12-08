-- Conversión repetible de los caminos publicados. Ejecutar después de red_puntos.sql y conservar los originales.
-- Cada posición conserva su identidad incluso si coincide con otra: la cercanía no demuestra conexión.
-- Las conexiones heredadas quedan pendientes hasta que una persona compruebe el recorrido.
begin;

-- Repetir una conversión no debe ocultar que alguien editó o eliminó el camino original después de la primera copia.
do $$
begin
  if exists (
    select 1 from public.puntos_red_pathnode p
    left join public.caminos_pathnode c on c.id = p.origen_camino
    where p.origen_camino is not null and (
      c.id is null or p.origen_posicion >= jsonb_array_length(c.puntos)
      or (p.lat, p.lng, p.piso, p.tipo) is distinct from (
        (c.puntos -> p.origen_posicion ->> 'lat')::double precision,
        (c.puntos -> p.origen_posicion ->> 'lng')::double precision,
        (c.puntos -> p.origen_posicion ->> 'f')::integer,
        case when c.puntos -> p.origen_posicion ->> 't' = 'puerta' then 'puerta' else 'paso' end
      )
    )
  ) then raise exception 'Un camino convertido o sus puntos cambiaron; revisa la conversión antes de repetirla'; end if;
end;
$$;

insert into public.puntos_red_pathnode (lat, lng, piso, tipo, origen_camino, origen_posicion)
select (p.valor ->> 'lat')::double precision, (p.valor ->> 'lng')::double precision,
       (p.valor ->> 'f')::integer, case when p.valor ->> 't' = 'puerta' then 'puerta' else 'paso' end,
       c.id, (p.orden - 1)::integer
from public.caminos_pathnode c
cross join lateral jsonb_array_elements(c.puntos) with ordinality as p(valor, orden)
on conflict (origen_camino, origen_posicion) do nothing;

insert into public.conexiones_red_pathnode (desde, hasta, tipo, estado, origen_camino, origen_posicion)
select a.id, b.id, case when a.piso <> b.piso then 'escalera' else 'pasillo' end,
       'pendiente', a.origen_camino, a.origen_posicion
from public.puntos_red_pathnode a
join public.puntos_red_pathnode b on b.origen_camino = a.origen_camino
  and b.origen_posicion = a.origen_posicion + 1
where a.origen_camino is not null
on conflict (origen_camino, origen_posicion) do nothing;

commit;
