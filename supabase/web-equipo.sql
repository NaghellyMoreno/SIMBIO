-- Aplicar después de ma1-privado.sql a la base compartida.
-- El equipo se administra desde SQL Editor con los UUID de Supabase Auth.
begin;

do $$
begin
  if to_regprocedure('public.ma1_snapshot(text,text)') is null
    or has_table_privilege('anon', 'public.lotes', 'SELECT')
    or has_table_privilege('anon', 'public.lecturas', 'SELECT')
    or has_table_privilege('anon', 'public.eventos', 'SELECT')
    or has_table_privilege('anon', 'public.ultima_lectura', 'SELECT') then
    raise exception 'Aplica ma1-privado.sql antes de habilitar el acceso web del equipo';
  end if;
end;
$$;

create schema if not exists web_privado;
revoke all on schema web_privado from public, anon, authenticated;

create table if not exists web_privado.equipo (
  usuario uuid primary key references auth.users(id) on delete cascade
);
alter table web_privado.equipo enable row level security;
revoke all on web_privado.equipo from public, anon, authenticated;

create or replace function public.web_puede_leer()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from web_privado.equipo where usuario = (select auth.uid())
  );
$$;
revoke all on function public.web_puede_leer() from public, anon, authenticated;
grant execute on function public.web_puede_leer() to authenticated;

-- El rol autenticado solo puede leer. Las políticas se añaden a cada tabla
-- que consulta el adaptador REST; ultima_lectura aplica RLS del invocador.
revoke all on public.lotes, public.lecturas, public.eventos, public.ultima_lectura
  from public, anon, authenticated;
grant select on public.lotes, public.lecturas, public.eventos, public.ultima_lectura
  to authenticated;
alter table public.lotes enable row level security;
alter table public.lecturas enable row level security;
alter table public.eventos enable row level security;
alter view public.ultima_lectura set (security_invoker = true);

-- PostgreSQL combina las políticas permisivas con OR. El límite restrictivo
-- mantiene la lista del equipo obligatoria aunque existan políticas previas.

drop policy if exists web_equipo_lotes on public.lotes;
create policy web_equipo_lotes on public.lotes
  for select to authenticated using (true);
drop policy if exists web_equipo_lotes_limite on public.lotes;
create policy web_equipo_lotes_limite on public.lotes
  as restrictive for select to authenticated using ((select public.web_puede_leer()));

drop policy if exists web_equipo_lecturas on public.lecturas;
create policy web_equipo_lecturas on public.lecturas
  for select to authenticated using (true);
drop policy if exists web_equipo_lecturas_limite on public.lecturas;
create policy web_equipo_lecturas_limite on public.lecturas
  as restrictive for select to authenticated using ((select public.web_puede_leer()));

drop policy if exists web_equipo_eventos on public.eventos;
create policy web_equipo_eventos on public.eventos
  for select to authenticated using (true);
drop policy if exists web_equipo_eventos_limite on public.eventos;
create policy web_equipo_eventos_limite on public.eventos
  as restrictive for select to authenticated using ((select public.web_puede_leer()));

commit;
