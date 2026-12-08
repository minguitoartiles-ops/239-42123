-- =====================================================================
-- Auditoría de seguridad del 8/12/2026 («como un atacante»): límites contra el abuso
-- de una cuenta de cliente. Nada de esto cambia el uso normal de la app.
--
-- 1 · Registro de entreno y de nutrición: el cliente solo apunta semanas cercanas
--     (de 4 semanas atrás a 1 adelante). Antes aceptaba cualquier «AAAA-Wnn», así que
--     un cliente malintencionado podía crear miles de filas de hasta 256 KB y llenar
--     la base de datos (el plan gratuito tiene 500 MB).
-- 2 · Subida de fotos y notas de voz: el cliente, como mucho 40 archivos y 60 MB al día
--     (antes 150 archivos de hasta 5 MB = 750 MB al día; el almacenamiento gratuito es 1 GB).
--     El equipo sigue con 150 al día.
-- 3 · «Descargar mis datos»: como mucho 10 anotaciones por hora y persona (antes sin
--     límite: se podía llenar el registro de acciones a base de llamadas).
-- =====================================================================

-- 1 · semanas cercanas en el registro del cliente
create or replace function privado.semana_cercana()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if (select auth.uid()) is null or privado.es_equipo() then
    return new;                                    -- servidor y equipo, sin cambios
  end if;
  if new.semana !~ '^[0-9]{4}-W[0-9]{2}$' then
    return new;                                    -- el formato lo rechaza la propia tabla
  end if;
  if new.semana < privado.semana_de(current_date - 28) or new.semana > privado.semana_de(current_date + 7) then
    raise exception 'Solo se puede apuntar en las semanas cercanas' using errcode = '22023';
  end if;
  return new;
end $$;

drop trigger if exists semana_cercana on public.registro_entreno;
create trigger semana_cercana before insert on public.registro_entreno
  for each row execute function privado.semana_cercana();
drop trigger if exists semana_cercana on public.registro_nutricion;
create trigger semana_cercana before insert on public.registro_nutricion
  for each row execute function privado.semana_cercana();

-- 2 · subidas al día: el cliente, 40 archivos y 60 MB; el equipo, 150 archivos
create or replace function privado.puede_subir()
returns boolean
language sql
stable security definer
set search_path to ''
as $$
  select case when privado.es_equipo() then count(*) < 150
              else count(*) < 40 and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 60 * 1024 * 1024 end
    from storage.objects o
   where o.owner_id = (select auth.uid())::text
     and o.bucket_id in ('fotos', 'audios', 'perfiles')
     and o.created_at > now() - interval '1 day'
$$;

-- 3 · descargas apuntadas: como mucho 10 por hora y persona
create or replace function public.apuntar_descarga(p_que text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if (select count(*) from privado.registro r
       where r.quien = (select auth.uid()) and r.accion like 'descarga\_%'
         and r.fecha > now() - interval '1 hour') >= 10 then
    raise exception 'Demasiadas descargas seguidas. Espera un rato.' using errcode = '54000';
  end if;
  if p_que = 'mis_datos' and (select privado.mi_cliente_limitado()) is not null then
    perform privado.apuntar_accion('descarga_mis_datos', (select privado.mi_cliente_limitado()));
  elsif p_que = 'copia_completa' and privado.es_equipo() then
    perform privado.apuntar_accion('descarga_copia_completa', null);
  else
    raise exception 'Descarga no válida' using errcode = '42501';
  end if;
end $$;
