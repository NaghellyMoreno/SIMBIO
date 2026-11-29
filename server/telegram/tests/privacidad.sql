-- Ejecutar tras esquema.sql y ma1-privado.sql en una base local de prueba.
-- En la base compartida, web-equipo-pruebas.sql verifica el filtro RLS.
begin;

do $$
declare
  resultado jsonb;
begin
  if has_table_privilege('anon', 'public.lotes', 'SELECT')
     or (to_regprocedure('public.web_puede_leer()') is null
         and has_table_privilege('authenticated', 'public.ultima_lectura', 'SELECT'))
     or has_function_privilege('authenticated', 'public.ma1_snapshot(text,text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.ma1_snapshot(text,text)', 'EXECUTE') then
    raise exception 'Acceso directo inesperado';
  end if;
  if not has_function_privilege('service_role', 'public.ma1_snapshot(text,text)', 'EXECUTE') then
    raise exception 'Falta acceso al servidor';
  end if;

  resultado := public.ma1_crear_sesion('1001', 'prueba-a', now() + interval '5 minutes', 'sesion-a');
  if resultado->>'estado' is distinct from 'sin_registro' then raise exception 'Sesión inicial: %', resultado; end if;
  resultado := public.ma1_crear_sesion('1001', 'prueba-a', now() + interval '5 minutes', 'sesion-duplicada');
  if resultado->>'error' is distinct from 'prueba_invalida' then raise exception 'Prueba repetida: %', resultado; end if;
  if public.ma1_recibir_contacto('1001', '+573000000001', 1, now()) then
    raise exception 'Contacto aceptado sin consentimiento';
  end if;
  perform public.ma1_registro('sesion-a', true);
  if not public.ma1_recibir_contacto('1001', '+573000000001', 10, statement_timestamp()) then
    raise exception 'Contacto propio no aceptado';
  end if;
  if public.ma1_recibir_contacto('1001', '+573000000002', 10, statement_timestamp()) then
    raise exception 'Contacto duplicado aceptado';
  end if;
  resultado := public.ma1_snapshot('sesion-a', null);
  if resultado->>'error' is distinct from 'acceso_denegado' then raise exception 'Acceso pendiente: %', resultado; end if;

  insert into ma1_privado.productores (usuario, telefono, estado) values ('1002', '+573000000002', 'aprobado');
  update ma1_privado.productores set estado = 'aprobado' where usuario = '1001';
  perform public.ma1_crear_sesion('1002', 'prueba-b', now() + interval '5 minutes', 'sesion-b');
  insert into public.lotes (id, uid_rfid, observaciones) values ('MA1-PRUEBA-A', 'oculto', 'oculto'), ('MA1-PRUEBA-B', 'oculto', 'oculto');
  insert into ma1_privado.asignaciones values ('1001', 'MA1-PRUEBA-A'), ('1002', 'MA1-PRUEBA-B');
  insert into public.lecturas (lote_id, t_lote_s, ph) values ('MA1-PRUEBA-B', 100, 2), ('MA1-PRUEBA-B', 90, 4);
  resultado := public.ma1_snapshot('sesion-a', null);
  if resultado#>>'{loteActivo,id}' is distinct from 'MA1-PRUEBA-A'
     or resultado#>>'{loteActivo,uid_rfid}' is not null
     or resultado#>>'{loteActivo,observaciones}' is not null
     or resultado->'lectura' is distinct from 'null'::jsonb then raise exception 'Aislamiento A: %', resultado; end if;
  resultado := public.ma1_snapshot('sesion-b', null);
  if resultado#>>'{lectura,ph}' is distinct from '2' then raise exception 'Última lectura B: %', resultado; end if;
  resultado := public.ma1_snapshot('sesion-a', 'MA1-PRUEBA-B');
  if resultado->>'error' is distinct from 'lote_no_disponible' then raise exception 'ID ajeno: %', resultado; end if;

  update public.lotes set estado = 'cerrado' where id = 'MA1-PRUEBA-A';
  resultado := public.ma1_snapshot('sesion-a', null);
  if resultado#>>'{ultimoCerrado,id}' is distinct from 'MA1-PRUEBA-A'
    or resultado->'loteActivo' is distinct from 'null'::jsonb then raise exception 'Cierre: %', resultado; end if;
  delete from ma1_privado.asignaciones where usuario = '1001';
  resultado := public.ma1_snapshot('sesion-a', null);
  if resultado->'ultimoCerrado' is distinct from 'null'::jsonb then raise exception 'Asignación revocada: %', resultado; end if;
  update ma1_privado.productores set estado = 'suspendido' where usuario = '1001';
  resultado := public.ma1_snapshot('sesion-a', null);
  if resultado->>'error' is distinct from 'acceso_denegado' then raise exception 'Suspensión: %', resultado; end if;
  update ma1_privado.sesiones set vence = now() where digest = 'sesion-b';
  resultado := public.ma1_snapshot('sesion-b', null);
  if resultado->>'error' is distinct from 'sesion_invalida' then raise exception 'Vencimiento: %', resultado; end if;
end;
$$;

rollback;
