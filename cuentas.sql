-- Cuentas con correo y contraseña. BORRADOR SIN APLICAR: no se ha ejecutado en ninguna base de datos.
--
-- Idea: Supabase Auth comprueba quién eres y, a cambio, el juego entrega la misma clase de llave
-- que usa todo lo demás. Las funciones actuales no cambian, salvo `botin.uid` (al final se
-- explica cómo volver atrás).

-- Qué cuenta de correo corresponde a cada jugador
alter table botin.users add column auth_id uuid unique references auth.users (id) on delete set null;

-- Una llave por dispositivo. La de siempre (en botin.users) sigue valiendo
create table botin.sessions (
  token_hash bytea primary key,
  user_id    uuid not null references botin.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index sessions_by_user on botin.sessions (user_id, created_at desc);
alter table botin.sessions enable row level security;

-- CAMBIA UNA FUNCIÓN QUE YA EXISTE: la que reconoce la llave en todas las llamadas
create or replace function botin.uid(p_token text)
returns uuid language plpgsql stable set search_path to '' as $$
declare
  v uuid;
  v_hash bytea := sha256(convert_to(p_token, 'utf8'));
begin
  select id into v from botin.users where token_hash = v_hash;
  if v is null then
    select user_id into v from botin.sessions where token_hash = v_hash;
  end if;
  if v is null then raise exception 'Sesión no válida'; end if;
  return v;
end $$;

-- Entrar con la cuenta de correo (hace falta haber iniciado sesión en Supabase Auth).
-- Con `p_token`, la cuenta que ya había en ese móvil se queda enlazada, con sus ligas.
create function public.botin_account(p_name text, p_token text default null)
returns json language plpgsql security definer set search_path to '' as $$
declare
  v_auth uuid := auth.uid();
  v_new text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_id uuid;
  v_name text;
begin
  if v_auth is null then raise exception 'Inicia sesión primero'; end if;
  perform pg_advisory_xact_lock(hashtextextended('botin-account:' || v_auth::text, 0));
  select id, name into v_id, v_name from botin.users where auth_id = v_auth;

  if v_id is null and p_token is not null then
    -- Una llave que no vale no impide entrar: simplemente no hay nada que enlazar
    update botin.users set auth_id = v_auth
    where auth_id is null and (
      token_hash = sha256(convert_to(p_token, 'utf8'))
      or id = (select user_id from botin.sessions where token_hash = sha256(convert_to(p_token, 'utf8')))
    )
    returning id, name into v_id, v_name;
  end if;

  if v_id is null then
    v_name := left(btrim(coalesce(p_name, '')), 18);
    if v_name = '' then raise exception 'Escribe un nombre'; end if;
    if (select count(*) from botin.users) >= 500 then raise exception 'No se admiten más usuarios'; end if;
    insert into botin.users (token_hash, name, auth_id)
    values (sha256(convert_to(v_new, 'utf8')), v_name, v_auth)
    returning id into v_id;
  else
    insert into botin.sessions (token_hash, user_id) values (sha256(convert_to(v_new, 'utf8')), v_id);
    -- Como mucho diez dispositivos por cuenta
    delete from botin.sessions
    where user_id = v_id
      and token_hash not in (select token_hash from botin.sessions where user_id = v_id order by created_at desc limit 10);
  end if;

  return json_build_object('id', v_id, 'name', v_name, 'token', v_new);
end $$;

-- Cerrar sesión en este dispositivo
create function public.botin_logout(p_token text)
returns void language sql security definer set search_path to '' as $$
  delete from botin.sessions where token_hash = sha256(convert_to(p_token, 'utf8'));
$$;

revoke all on function public.botin_account(text, text), public.botin_logout(text) from public, anon;
grant execute on function public.botin_account(text, text) to authenticated, service_role;
grant execute on function public.botin_logout(text) to anon, authenticated, service_role;

/* ------------------------------------------------------------------ Para deshacerlo

create or replace function botin.uid(p_token text)
returns uuid language plpgsql stable set search_path to '' as $$
declare v uuid;
begin
  select id into v from botin.users where token_hash = sha256(convert_to(p_token, 'utf8'));
  if v is null then raise exception 'Sesión no válida'; end if;
  return v;
end $$;
drop function public.botin_account(text, text), public.botin_logout(text);
drop table botin.sessions;
alter table botin.users drop column auth_id;
*/
