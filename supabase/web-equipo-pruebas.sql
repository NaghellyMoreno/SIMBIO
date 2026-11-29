-- Ejecutar con el rol administrador después de las migraciones en una base de pruebas.
begin;

insert into auth.users (id)
values ('00000000-0000-4000-8000-000000000101'),
       ('00000000-0000-4000-8000-000000000102');
insert into web_privado.equipo (usuario)
values ('00000000-0000-4000-8000-000000000101');

insert into public.lotes (id, uid_rfid)
values ('MM-20261129-999101', 'WEB-EQUIPO-QA');
insert into public.lecturas (lote_id, t_lote_s, ph)
values ('MM-20261129-999101', 5, 5.5);
insert into public.eventos (uid_evento, lote_id, tipo)
values ('WEB-EQUIPO-QA-1', 'MM-20261129-999101', 'alarma');

do $$
begin
  if has_table_privilege('anon', 'public.lotes', 'SELECT')
    or has_table_privilege('anon', 'public.lecturas', 'SELECT')
    or has_table_privilege('anon', 'public.eventos', 'SELECT')
    or has_table_privilege('anon', 'public.ultima_lectura', 'SELECT')
    or has_function_privilege('anon', 'public.web_puede_leer()', 'EXECUTE')
    or has_schema_privilege('authenticated', 'web_privado', 'USAGE')
    or has_function_privilege('authenticated', 'public.ma1_snapshot(text,text)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.ma1_snapshot(text,text)', 'EXECUTE') then
    raise exception 'Los permisos de clientes o del servidor son incorrectos';
  end if;
end;
$$;

-- Una política permisiva adicional no debe saltarse el límite del equipo.
create policy web_equipo_qa_permisiva on public.lotes
  for select to authenticated using (true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000102', true);
do $$
begin
  if public.web_puede_leer()
    or exists (select 1 from public.lotes)
    or exists (select 1 from public.lecturas)
    or exists (select 1 from public.eventos)
    or exists (select 1 from public.ultima_lectura) then
    raise exception 'Un usuario ajeno al equipo puede leer datos';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000101', true);
do $$
begin
  if not public.web_puede_leer()
    or not exists (select 1 from public.lotes where id = 'MM-20261129-999101')
    or not exists (select 1 from public.lecturas where lote_id = 'MM-20261129-999101')
    or not exists (select 1 from public.ultima_lectura where lote_id = 'MM-20261129-999101')
    or not exists (select 1 from public.eventos where uid_evento = 'WEB-EQUIPO-QA-1') then
    raise exception 'El usuario autorizado no puede consultar el panel y su historial';
  end if;
  if has_table_privilege(current_user, 'public.lotes', 'INSERT, UPDATE, DELETE')
    or has_table_privilege(current_user, 'public.lecturas', 'INSERT, UPDATE, DELETE')
    or has_table_privilege(current_user, 'public.eventos', 'INSERT, UPDATE, DELETE') then
    raise exception 'El usuario web obtuvo permisos de escritura';
  end if;
end;
$$;

reset role;
delete from web_privado.equipo where usuario = '00000000-0000-4000-8000-000000000101';

set local role authenticated;
do $$
begin
  if public.web_puede_leer() or exists (select 1 from public.ultima_lectura) then
    raise exception 'El usuario revocado conserva acceso';
  end if;
end;
$$;

rollback;
