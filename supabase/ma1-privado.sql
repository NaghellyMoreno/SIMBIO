-- Solo para el proyecto Supabase dedicado a MA-1. Aplicar después del esquema
-- base en ese proyecto. El proyecto académico conserva sus políticas actuales.
begin;

revoke all on public.lotes, public.lecturas, public.eventos, public.ultima_lectura
  from public, anon, authenticated;
revoke all on sequence public.lecturas_id_seq, public.eventos_id_seq
  from public, anon, authenticated;
drop policy if exists lotes_leer on public.lotes;
drop policy if exists lotes_insertar on public.lotes;
drop policy if exists lotes_actualizar on public.lotes;
drop policy if exists lecturas_leer on public.lecturas;
drop policy if exists lecturas_insertar on public.lecturas;
drop policy if exists eventos_leer on public.eventos;
drop policy if exists eventos_insertar on public.eventos;
grant select, insert, update on public.lotes to service_role;
grant select, insert on public.lecturas, public.eventos to service_role;
grant usage on sequence public.lecturas_id_seq, public.eventos_id_seq to service_role;

create schema if not exists ma1_privado;
revoke all on schema ma1_privado from public, anon, authenticated;

create table if not exists ma1_privado.productores (
  usuario text primary key check (usuario ~ '^[1-9][0-9]{0,15}$'),
  telefono text not null check (telefono ~ '^\+?[0-9]{5,15}$'),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'suspendido'))
);
create table if not exists ma1_privado.asignaciones (
  usuario text not null references ma1_privado.productores on delete cascade,
  lote_id text not null references public.lotes on delete cascade,
  primary key (usuario, lote_id)
);
create table if not exists ma1_privado.sesiones (
  digest text primary key,
  usuario text not null,
  vence timestamptz not null
);
create table if not exists ma1_privado.pruebas (
  firma text primary key,
  vence timestamptz not null
);
create table if not exists ma1_privado.solicitudes (
  usuario text primary key,
  creada timestamptz not null,
  vence timestamptz not null
);
create table if not exists ma1_privado.contactos_procesados (
  update_id bigint primary key
);
create table if not exists ma1_privado.limites (
  clave text primary key,
  ventana timestamptz not null,
  intentos integer not null
);

create or replace function public.ma1_limitar(p_clave text, p_maximo integer)
returns boolean language sql security definer set search_path = '' as $$
  insert into ma1_privado.limites as l (clave, ventana, intentos)
  values (p_clave, statement_timestamp(), 1)
  on conflict (clave) do update set
    intentos = case when l.ventana <= statement_timestamp() - interval '1 minute'
      then 1 else l.intentos + 1 end,
    ventana = case when l.ventana <= statement_timestamp() - interval '1 minute'
      then statement_timestamp() else l.ventana end
  returning intentos <= p_maximo;
$$;

create or replace function public.ma1_crear_sesion(
  p_usuario text, p_prueba text, p_vence_prueba timestamptz, p_digest text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  vence_sesion timestamptz := statement_timestamp() + interval '15 minutes';
  estado_usuario text;
begin
  if not public.ma1_limitar('sesion:' || p_usuario, 8) then
    return jsonb_build_object('error', 'limite');
  end if;
  if p_vence_prueba <= statement_timestamp() then
    return jsonb_build_object('error', 'prueba_invalida');
  end if;
  insert into ma1_privado.pruebas (firma, vence) values (p_prueba, p_vence_prueba)
    on conflict do nothing;
  if not found then
    return jsonb_build_object('error', 'prueba_invalida');
  end if;
  insert into ma1_privado.sesiones (digest, usuario, vence) values (p_digest, p_usuario, vence_sesion);
  select estado into estado_usuario from ma1_privado.productores where usuario = p_usuario;
  return jsonb_build_object('estado', coalesce(estado_usuario, 'sin_registro'), 'expiresAt', vence_sesion);
end;
$$;

create or replace function public.ma1_registro(p_digest text, p_solicitar boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  id_usuario text;
  estado_usuario text;
  vence_solicitud timestamptz;
begin
  select usuario into id_usuario from ma1_privado.sesiones
    where digest = p_digest and vence > statement_timestamp();
  if not found then
    return jsonb_build_object('error', 'sesion_invalida');
  end if;
  if p_solicitar then
    perform pg_advisory_xact_lock(hashtextextended('ma1:contacto:' || id_usuario, 0));
  end if;
  select estado into estado_usuario from ma1_privado.productores where usuario = id_usuario;
  if p_solicitar and estado_usuario = 'suspendido' then
    return jsonb_build_object('error', 'acceso_denegado');
  end if;
  if p_solicitar and estado_usuario is null then
    if not public.ma1_limitar('registro:' || id_usuario, 5) then
      return jsonb_build_object('error', 'limite');
    end if;
    insert into ma1_privado.solicitudes (usuario, creada, vence)
      values (id_usuario, statement_timestamp(), statement_timestamp() + interval '5 minutes')
      on conflict (usuario) do update set creada = excluded.creada, vence = excluded.vence
      returning vence into vence_solicitud;
    return jsonb_build_object('estado', 'sin_registro', 'expiresAt', vence_solicitud);
  end if;
  return jsonb_build_object('estado', coalesce(estado_usuario, 'sin_registro'));
end;
$$;

create or replace function public.ma1_recibir_contacto(
  p_usuario text, p_telefono text, p_update bigint, p_fecha timestamptz
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('ma1:contacto:' || p_usuario, 0));
  if not exists (
    select 1 from ma1_privado.solicitudes
      where usuario = p_usuario and vence >= statement_timestamp()
        and p_fecha between date_trunc('second', creada) and least(vence, statement_timestamp())
  ) then return false;
  end if;
  insert into ma1_privado.contactos_procesados (update_id) values (p_update)
    on conflict do nothing;
  if not found then return false;
  end if;
  insert into ma1_privado.productores (usuario, telefono) values (p_usuario, p_telefono)
    on conflict (usuario) do nothing;
  delete from ma1_privado.solicitudes where usuario = p_usuario;
  return true;
end;
$$;

create or replace function public.ma1_snapshot(p_digest text, p_lote text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with sesion as (
    select s.usuario, p.estado
    from ma1_privado.sesiones s
    left join ma1_privado.productores p using (usuario)
    where s.digest = p_digest and s.vence > statement_timestamp()
  ),
  lotes as (
    select l.id, l.proceso, l.inicio, l.inicio_estimado, l.fin, l.estado, l.creado_en
    from sesion s
    join ma1_privado.asignaciones a on a.usuario = s.usuario
    join public.lotes l on l.id = a.lote_id
    where s.estado = 'aprobado' and (p_lote is null or l.id = p_lote)
  ),
  activo as (
    select * from lotes where estado = 'activo'
    order by inicio desc nulls last, creado_en desc, id asc limit 1
  ),
  cerrado as (
    select * from lotes where estado = 'cerrado' and not exists (select 1 from activo)
    order by fin desc nulls last, creado_en desc, id asc limit 1
  ),
  lectura as (
    select r.lote_id, r.t_lote_s, r.ts, r.recibido_en, r.ts_estimada, r.ph, r.temp_liquido,
      r.temp_ambiente, r.humedad_ambiente, r.nivel_cm, r.volumen_l, r.gas_indice,
      r.bomba_aire, r.calentador, r.valvula_melaza, r.aire_min_acum, r.dosis_acum,
      r.setpoint, r.alarmas, r.semaforo
    from public.lecturas r join activo a on a.id = r.lote_id
    order by r.t_lote_s desc limit 1
  )
  select case
    when not exists (select 1 from sesion) then jsonb_build_object('error', 'sesion_invalida')
    when not exists (select 1 from sesion where estado = 'aprobado') then jsonb_build_object('error', 'acceso_denegado')
    when p_lote is not null and not exists (select 1 from activo) then jsonb_build_object('error', 'lote_no_disponible')
    else jsonb_build_object(
      'loteActivo', (select to_jsonb(a) from activo a),
      'ultimoCerrado', (select to_jsonb(c) from cerrado c),
      'lectura', (select to_jsonb(r) from lectura r)
    )
  end;
$$;

revoke all on function public.ma1_limitar(text, integer),
  public.ma1_crear_sesion(text, text, timestamptz, text), public.ma1_registro(text, boolean),
  public.ma1_recibir_contacto(text, text, bigint, timestamptz), public.ma1_snapshot(text, text)
  from public, anon, authenticated;
grant execute on function public.ma1_limitar(text, integer),
  public.ma1_crear_sesion(text, text, timestamptz, text), public.ma1_registro(text, boolean),
  public.ma1_recibir_contacto(text, text, bigint, timestamptz), public.ma1_snapshot(text, text)
  to service_role;

commit;
