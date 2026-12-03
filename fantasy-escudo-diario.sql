-- Fantasy: escudo contra cláusulas, premio diario, banquillo automático e historial de precios.
-- Todo son cosas nuevas; las dos funciones que ya existían se cambian por líneas concretas
-- y la migración falla si ya no son como se esperan.

-- ---------------------------------------------------------------- Tablas nuevas
create table if not exists botin.shields (
  id bigint generated always as identity primary key,
  league_id uuid not null references botin.leagues(id) on delete cascade,
  user_id uuid not null references botin.users(id) on delete cascade,
  player_id text not null references botin.players(id) on delete cascade,
  until timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists shields_league on botin.shields (league_id, until);
alter table botin.shields enable row level security;

create table if not exists botin.price_history (
  player_id text not null references botin.players(id) on delete cascade,
  day date not null,
  value bigint not null,
  primary key (player_id, day)
);
create index if not exists price_history_day on botin.price_history (day);
alter table botin.price_history enable row level security;

-- Copia de las cláusulas antes de que lleguen los precios reales, por si hay que volver atrás
create table if not exists botin.clause_backup as
  select o.id as ownership_id, o.clause, now() as saved_at from botin.ownership o where o.to_at is null;
alter table botin.clause_backup enable row level security;

-- El banquillo automático solo cuenta para lo que se cierre a partir de ahora: la clasificación pasada no se toca
insert into botin.meta values ('autosubs', now()) on conflict (key) do nothing;

-- ---------------------------------------------------------------- Escudo
create or replace function public.botin_shield(p_token text, p_league uuid, p_player text)
returns void language plpgsql security definer set search_path to ''
as $function$
declare v uuid := botin.member(p_token, p_league);
begin
  perform pg_advisory_xact_lock(hashtextextended(p_league::text, 0));
  if not exists (select 1 from botin.ownership where league_id = p_league and player_id = p_player and user_id = v and to_at is null) then
    raise exception 'Ese jugador no es tuyo';
  end if;
  if exists (select 1 from botin.shields where league_id = p_league and user_id = v and until > now()) then
    raise exception 'Ya tienes un escudo puesto';
  end if;
  -- Entre un escudo y otro al mismo jugador pasa un día entero sin protección
  if exists (select 1 from botin.shields where league_id = p_league and player_id = p_player and until > now() - interval '24 hours') then
    raise exception 'Ese jugador ha estado protegido hace poco';
  end if;
  insert into botin.shields (league_id, user_id, player_id, until) values (p_league, v, p_player, now() + interval '24 hours');
end $function$;

do $cambio$
declare
  antes text := $q$  if o.id is null or o.user_id = v then raise exception 'Ese jugador no es de un rival'; end if;$q$;
  nuevo text := $q$  if exists (select 1 from botin.shields s where s.league_id = p_league and s.player_id = p_player and s.user_id = o.user_id and s.until > now()) then
    raise exception 'Ese jugador tiene el escudo puesto';
  end if;$q$;
  def text := pg_get_functiondef('public.botin_pay_clause'::regproc);
begin
  if position('botin.shields' in def) > 0 then return; end if;
  if position(antes in def) = 0 then raise exception 'botin_pay_clause ya no tiene la línea esperada'; end if;
  execute replace(def, antes, antes || E'\n' || nuevo);
end $cambio$;

-- ---------------------------------------------------------------- Premio diario
create or replace function botin.daily_streak(p_league uuid, p_user uuid)
returns integer language sql stable set search_path to ''
as $function$
  -- Días seguidos cobrados hasta ayer
  with days as (
    select distinct (g.at at time zone 'Europe/Madrid')::date as d from botin.ledger g
    where g.league_id = p_league and g.user_id = p_user and g.reason = 'diaria'
  ), past as (
    select d, row_number() over (order by d desc) as n from days where d < (now() at time zone 'Europe/Madrid')::date
  )
  select count(*)::int from past where d = (now() at time zone 'Europe/Madrid')::date - n::int
$function$;

create or replace function botin.daily_amount(p_streak integer)
returns bigint language sql immutable set search_path to ''
as $function$ select 500000::bigint + 100000 * least(greatest(p_streak, 1) - 1, 5) $function$;

create or replace function public.botin_daily(p_token text, p_league uuid)
returns json language plpgsql security definer set search_path to ''
as $function$
declare
  v uuid := botin.member(p_token, p_league);
  v_streak int;
  v_amount bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('botin-daily' || p_league::text || v::text, 0));
  if exists (select 1 from botin.ledger g where g.league_id = p_league and g.user_id = v and g.reason = 'diaria'
             and (g.at at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date) then
    raise exception 'Ya has cobrado el premio de hoy';
  end if;
  v_streak := botin.daily_streak(p_league, v) + 1;
  v_amount := botin.daily_amount(v_streak);
  insert into botin.ledger (league_id, user_id, amount, reason) values (p_league, v, v_amount, 'diaria');
  return json_build_object('amount', v_amount, 'streak', v_streak);
end $function$;

-- ---------------------------------------------------------------- Lo nuevo de una liga
create or replace function public.botin_extras(p_token text, p_league uuid)
returns json language plpgsql stable security definer set search_path to ''
as $function$
declare
  v uuid := botin.member(p_token, p_league);
  v_claimed boolean;
  v_streak int;
begin
  v_claimed := exists (select 1 from botin.ledger g where g.league_id = p_league and g.user_id = v and g.reason = 'diaria'
                       and (g.at at time zone 'Europe/Madrid')::date = (now() at time zone 'Europe/Madrid')::date);
  v_streak := botin.daily_streak(p_league, v);
  return json_build_object(
    'shields', coalesce((
      select json_agg(json_build_object('player', s.player_id, 'owner', s.user_id, 'until', s.until))
      from botin.shields s
      join botin.ownership o on o.league_id = s.league_id and o.player_id = s.player_id and o.user_id = s.user_id and o.to_at is null
      where s.league_id = p_league and s.until > now()), '[]'::json),
    -- Los míos que todavía no se pueden volver a proteger
    'resting', coalesce((
      select json_agg(distinct s.player_id) from botin.shields s
      where s.league_id = p_league and s.user_id = v and s.until > now() - interval '24 hours' and s.until <= now()), '[]'::json),
    'daily', json_build_object('claimed', v_claimed, 'streak', v_streak + v_claimed::int, 'amount', botin.daily_amount(v_streak + 1))
  );
end $function$;

-- ---------------------------------------------------------------- Historial de precios
create or replace function public.botin_price_history(p_player text)
returns json language sql stable security definer set search_path to ''
as $function$
  select coalesce(json_agg(json_build_object('day', x.day, 'value', x.value) order by x.day), '[]'::json)
  from (select h.day, h.value from botin.price_history h where h.player_id = p_player order by h.day desc limit 90) x
$function$;

do $cambio$
declare
  precios text := $q$  where p.id = x->>'id' and (x->>'value')::bigint > 0;$q$;
  final text := $q$  insert into botin.meta values ('sync', now())$q$;
  clausulas text := $q$
  -- Si el precio real sube por encima, la cláusula sube con él (nunca baja)
  update botin.ownership o set clause = p.value * 3 / 2
  from botin.players p
  where o.player_id = p.id and o.to_at is null and o.clause < p.value * 3 / 2
    and p.id in (select x->>'id' from jsonb_array_elements(coalesce(payload->'prices', '[]')) x);$q$;
  historial text := $q$  -- Un precio por jugador y día, para la gráfica
  insert into botin.price_history as h (player_id, day, value)
  select p.id, (now() at time zone 'Europe/Madrid')::date, p.value from botin.players p
  where p.active and (
    not exists (select 1 from botin.price_history where day = (now() at time zone 'Europe/Madrid')::date)
    or p.id = any(v_ids)
    or p.id in (select x->>'id' from jsonb_array_elements(coalesce(payload->'prices', '[]')) x))
  on conflict (player_id, day) do update set value = excluded.value where h.value <> excluded.value;

$q$;
  def text := pg_get_functiondef('botin.sync_apply'::regproc);
begin
  if position('botin.price_history' in def) > 0 then return; end if;
  if position(precios in def) = 0 or position(final in def) = 0 then
    raise exception 'sync_apply ya no tiene las líneas esperadas';
  end if;
  execute replace(replace(def, precios, precios || clausulas), final, historial || final);
end $cambio$;

insert into botin.price_history (player_id, day, value)
select p.id, (now() at time zone 'Europe/Madrid')::date, p.value from botin.players p where p.active
on conflict do nothing;

-- ---------------------------------------------------------------- Puntos, con banquillo automático
-- Si un titular no juega ni un minuto, entra el suplente de su puesto que más haya puntuado
-- esa jornada (y si era el capitán, el que entra puntúa doble).
create or replace function botin.fantasy_lines(p_league uuid)
returns table(user_id uuid, round integer, match_key text, player_id text, points integer, captain boolean, live boolean)
language sql stable set search_path to ''
as $function$
  with closed as materialized (
    select mb.user_id, k.round, k.key, k.lock_at, lu.players, lu.captain, m.state, m.home, m.away,
           m.completed and coalesce(m.stats_final, false) as final,
           botin.balance(p_league, mb.user_id, k.starts_at) < 0 as in_red
    from botin.members mb
    join botin.leagues lg on lg.id = mb.league_id
    join botin.locks k on k.competition = lg.competition and k.lock_at <= now() and k.lock_at >= mb.joined_at
    join botin.matches m on m.key = k.key and m.state <> 'pre'
    cross join lateral (
      select l.players, l.captain from botin.lineups l
      where l.league_id = p_league and l.user_id = mb.user_id and l.saved_at < k.lock_at
      order by l.saved_at desc limit 1
    ) lu
    where mb.league_id = p_league
  ),
  owned as (
    select c.user_id, c.key, o.player_id from closed c
    join botin.ownership o on o.league_id = p_league and o.user_id = c.user_id
      and o.from_at <= c.lock_at and (o.to_at is null or o.to_at > c.lock_at)
  ),
  starters as (
    select c.user_id, c.round, c.key, pm.player_id,
           case when c.in_red then 0 else pm.points * case when c.captain = pm.player_id then 2 else 1 end end as points,
           coalesce(c.captain = pm.player_id, false) as captain,
           c.state = 'in' as live
    from closed c
    join botin.player_match pm on pm.match_key = c.key and pm.player_id = any(c.players)
    where exists (select 1 from owned o where o.user_id = c.user_id and o.key = c.key and o.player_id = pm.player_id)
  ),
  since as (select meta.at from botin.meta where meta.key = 'autosubs'),
  missing as (
    select c.user_id, c.round, p.position as role, coalesce(c.captain = p.id, false) as captain,
           row_number() over (partition by c.user_id, c.round, p.position order by coalesce(c.captain = p.id, false) desc, c.lock_at, p.id) as n
    from closed c
    cross join since s
    cross join lateral unnest(c.players) as x(id)
    join botin.players p on p.id = x.id and p.team in (c.home, c.away)
    where c.final and not c.in_red and c.lock_at >= s.at
      and exists (select 1 from owned o where o.user_id = c.user_id and o.key = c.key and o.player_id = p.id)
      and not exists (select 1 from botin.player_match pm where pm.match_key = c.key and pm.player_id = p.id and pm.minutes > 0)
  ),
  bench as (
    select c.user_id, c.round, c.key, pm.player_id, p.position as role, pm.points,
           row_number() over (partition by c.user_id, c.round, p.position order by pm.points desc, pm.player_id) as n
    from closed c
    cross join since s
    join botin.player_match pm on pm.match_key = c.key and pm.minutes > 0 and pm.points > 0 and not pm.player_id = any(c.players)
    join botin.players p on p.id = pm.player_id
    where c.final and not c.in_red and c.lock_at >= s.at
      and exists (select 1 from owned o where o.user_id = c.user_id and o.key = c.key and o.player_id = pm.player_id)
  )
  select s.user_id, s.round, s.key, s.player_id, s.points, s.captain, s.live from starters s
  union all
  select m.user_id, m.round, b.key, b.player_id, b.points * case when m.captain then 2 else 1 end, m.captain, false
  from missing m
  join bench b on b.user_id = m.user_id and b.round = m.round and b.role = m.role and b.n = m.n
$function$;

-- ---------------------------------------------------------------- Permisos: como las demás funciones del juego
do $permisos$
declare f text;
begin
  foreach f in array array['public.botin_shield(text, uuid, text)', 'public.botin_daily(text, uuid)', 'public.botin_extras(text, uuid)', 'public.botin_price_history(text)'] loop
    execute 'revoke all on function ' || f || ' from public';
    execute 'grant execute on function ' || f || ' to anon, authenticated, service_role';
  end loop;
end $permisos$;
