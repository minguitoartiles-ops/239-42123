-- =====================================================================
-- Límites contra el abuso de una cuenta de cliente (auditoría del 8/12/2026) · supabase test db
-- =====================================================================
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'domingo@prueba.local'),
  ('00000000-0000-0000-0000-0000000000a1', 'ana@prueba.local');
insert into public.equipo (user_id, nombre, rol) values
  ('00000000-0000-0000-0000-0000000000d1', 'Domingo', 'entrenador');
insert into public.clientes (id, user_id, nombre, acceso_hasta) values
  ('00000000-0000-0000-0000-0000000000ca', '00000000-0000-0000-0000-0000000000a1', 'Ana', current_date + 30);

-- ---------- Ana (cliente) ----------
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
set local role authenticated;
select lives_ok($$ insert into public.registro_entreno (cliente_id, semana, datos)
  values ('00000000-0000-0000-0000-0000000000ca', to_char(current_date, 'IYYY-"W"IW'), '{}') $$,
  'Apunta el entreno de esta semana');
select lives_ok($$ insert into public.registro_nutricion (cliente_id, semana, datos)
  values ('00000000-0000-0000-0000-0000000000ca', to_char(current_date - 21, 'IYYY-"W"IW'), '{}') $$,
  'Y el de hace tres semanas (un móvil que estuvo sin conexión)');
select throws_ok($$ insert into public.registro_entreno (cliente_id, semana, datos)
  values ('00000000-0000-0000-0000-0000000000ca', '2031-W07', '{}') $$,
  '22023', null, 'No puede llenar la base de datos con semanas lejanas (futuro)');
select throws_ok($$ insert into public.registro_nutricion (cliente_id, semana, datos)
  values ('00000000-0000-0000-0000-0000000000ca', '2001-W07', '{}') $$,
  '22023', null, 'Ni con semanas lejanas (pasado)');
select ok(privado.puede_subir(), 'Puede subir fotos y notas de voz');
reset role;

-- 40 subidas en el día: no puede más (el equipo sí)
insert into storage.objects (bucket_id, name, owner_id, metadata)
  select 'audios', '00000000-0000-0000-0000-0000000000ca/a' || g || '.m4a', '00000000-0000-0000-0000-0000000000a1', '{"size": 1000}'
    from generate_series(1, 40) g;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
set local role authenticated;
select ok(not privado.puede_subir(), 'Con 40 subidas en el día, el cliente ya no puede subir más');
select lives_ok($$ select public.apuntar_descarga('mis_datos') from generate_series(1, 10) $$,
  'Puede apuntar varias descargas de sus datos');
select throws_ok($$ select public.apuntar_descarga('mis_datos') $$,
  '54000', null, 'Pero no llenar el registro de acciones a base de descargas');
reset role;

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000d1", "role": "authenticated"}';
set local role authenticated;
select ok(privado.puede_subir(), 'El equipo mantiene su límite de 150 al día');
reset role;

select * from finish();
rollback;
