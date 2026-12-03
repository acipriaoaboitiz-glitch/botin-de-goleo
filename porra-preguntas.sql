-- La porra: preguntas extra de cada jornada, datos para los duelos y las rachas.
-- Todo es nuevo. La clasificación de siempre (botin_porra) no se toca.

create table if not exists botin.porra_answers (
  user_id uuid not null references botin.users(id) on delete cascade,
  competition text not null,
  round integer not null,
  question text not null check (question in ('goles', 'partido', 'cero', 'casa')),
  answer text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, competition, round, question)
);
create index if not exists porra_answers_round on botin.porra_answers (competition, round);
alter table botin.porra_answers enable row level security;

-- El grueso de cada jornada: los partidos a menos de cuatro días del de en medio.
-- Así un aplazado que se juega semanas después no deja las preguntas sin resolver.
create or replace function botin.porra_windows(p_competition text)
returns table (round integer, n integer, keys text[], first timestamptz, closed boolean, resolved boolean,
               goals integer, home_wins integer, any_zero boolean, top text[])
language sql stable set search_path to ''
as $function$
  with mid as (
    select m.round, percentile_disc(0.5) within group (order by m.kickoff) as at
    from botin.matches m where m.competition = p_competition group by m.round
  ),
  w as (
    select m.round, m.key, m.kickoff, m.state, m.completed, m.home_score, m.away_score
    from botin.matches m join mid on mid.round = m.round
    where m.competition = p_competition and m.kickoff between mid.at - interval '4 days' and mid.at + interval '4 days'
  ),
  g as (
    select w.round, count(*)::integer as n, array_agg(w.key order by w.kickoff, w.key) as keys, min(w.kickoff) as first,
           now() >= min(w.kickoff) - interval '1 hour' or bool_or(w.completed or w.state = 'in') as closed,
           bool_and(w.completed and w.home_score is not null) as resolved,
           coalesce(sum(w.home_score + w.away_score), 0)::integer as goals,
           (count(*) filter (where w.home_score > w.away_score))::integer as home_wins,
           coalesce(bool_or(w.completed and w.home_score = 0 and w.away_score = 0), false) as any_zero,
           max(w.home_score + w.away_score) as most
    from w group by w.round having count(*) >= 5
  )
  select g.round, g.n, g.keys, g.first, g.closed, g.resolved, g.goals, g.home_wins, g.any_zero,
         array(select w.key from w where w.round = g.round and w.home_score + w.away_score = g.most)
  from g
$function$;

-- Lo que ha dado cada respuesta de las jornadas ya terminadas
create or replace function botin.porra_extra_scores(p_competition text)
returns table (user_id uuid, round integer, question text, points integer)
language sql stable set search_path to ''
as $function$
  select a.user_id, a.round, a.question,
         case a.question
           when 'goles' then case when a.answer = case when w.goals > floor(w.n * 2.6) then 'mas' else 'menos' end then 5 else 0 end
           when 'partido' then case when a.answer = any (w.top) then 10 else 0 end
           when 'cero' then case when a.answer = case when w.any_zero then 'si' else 'no' end then 4 else 0 end
           when 'casa' then case when a.answer = case when w.home_wins <= floor(w.n * 0.35) then 'pocas'
                                                      when w.home_wins >= greatest(floor(w.n * 0.6), floor(w.n * 0.35) + 2) then 'muchas'
                                                      else 'medias' end then 6 else 0 end
         end
  from botin.porra_answers a
  join botin.porra_windows(p_competition) w on w.round = a.round and w.resolved
  where a.competition = p_competition
$function$;

create or replace function botin.porra_extras_for(p_viewer uuid, p_league uuid, p_round integer, p_competition text)
returns json language sql stable set search_path to ''
as $function$
  with w as (select * from botin.porra_windows(p_competition)),
  this as (select * from w where w.round = p_round),
  people as (
    select m.user_id as id from botin.members m where m.league_id = p_league
    union
    select u.id from botin.users u where p_league is null
  ),
  scores as (select s.* from botin.porra_extra_scores(p_competition) s join people on people.id = s.user_id),
  picks as (
    select p.user_id, m.round, m.key, m.kickoff,
           botin.porra_points(p.home, p.away, m.home_score, m.away_score, j.match_key is not null) as pts,
           botin.porra_points(p.home, p.away, m.home_score, m.away_score, false) >= 3 as hit
    from botin.predictions p
    join people on people.id = p.user_id
    join botin.matches m on m.key = p.match_key and m.competition = p_competition
    left join botin.jokers j on j.user_id = p.user_id and j.match_key = p.match_key
    where m.completed and m.home_score is not null
  ),
  history as (
    select x.round, w.first, x.user_id, sum(x.pts) as points
    from (select p.round, p.user_id, p.pts from picks p
          union all
          select s.round, s.user_id, s.points from scores s) x
    join w on w.round = x.round and w.resolved
    where p_league is not null
    group by x.round, w.first, x.user_id
  ),
  -- La mejor racha de aciertos de la historia de cada uno
  islands as (
    select user_id, hit,
           row_number() over (partition by user_id order by kickoff, key)
           - row_number() over (partition by user_id, hit order by kickoff, key) as island
    from picks
  ),
  best as (
    select user_id, max(size) as best from (select user_id, count(*) as size from islands where hit group by user_id, island) s group by user_id
  ),
  -- Jornadas seguidas, contando desde la última terminada, sin dejarse ningún partido
  filled as (
    select people.id as user_id, w.first,
           (select count(*) from botin.predictions p where p.user_id = people.id and p.match_key = any (w.keys)) = w.n as complete
    from people join w on w.resolved
  ),
  full_runs as (
    select user_id, count(*) filter (where holes = 0) as full_rounds from (
      select user_id, sum(case when complete then 0 else 1 end) over (partition by user_id order by first desc) as holes from filled
    ) s group by user_id
  )
  select json_build_object(
    'questions', (select json_build_object(
        'matches', t.keys, 'closes', t.first - interval '1 hour', 'closed', t.closed, 'resolved', t.resolved,
        'line', floor(t.n * 2.6) + 0.5, 'low', floor(t.n * 0.35), 'high', greatest(floor(t.n * 0.6), floor(t.n * 0.35) + 2)) from this t),
    'mine', coalesce((select json_object_agg(a.question, a.answer) from botin.porra_answers a
                      where a.user_id = p_viewer and a.competition = p_competition and a.round = p_round), '{}'::json),
    'others', coalesce((select json_agg(json_build_object('user', a.user_id, 'question', a.question, 'answer', a.answer))
                        from botin.porra_answers a join people on people.id = a.user_id, this t
                        where p_league is not null and t.closed and a.competition = p_competition and a.round = p_round), '[]'::json),
    'results', (select json_build_object(
        'goles', case when t.goals > floor(t.n * 2.6) then 'mas' else 'menos' end,
        'partido', t.top,
        'cero', case when t.any_zero then 'si' else 'no' end,
        'casa', case when t.home_wins <= floor(t.n * 0.35) then 'pocas' when t.home_wins >= greatest(floor(t.n * 0.6), floor(t.n * 0.35) + 2) then 'muchas' else 'medias' end)
      from this t where t.resolved),
    'points', coalesce((select json_agg(json_build_object('user', user_id, 'total', total, 'round', in_round))
                        from (select user_id, sum(points) as total, coalesce(sum(points) filter (where round = p_round), 0) as in_round
                              from scores group by user_id) s), '[]'::json),
    'members', coalesce((select json_agg(json_build_object('id', m.user_id, 'joined', m.joined_at)) from botin.members m where m.league_id = p_league), '[]'::json),
    'history', coalesce((select json_agg(json_build_object('round', round, 'first', first, 'user', user_id, 'points', points)) from history), '[]'::json),
    'streaks', coalesce((select json_agg(json_build_object('user', people.id, 'best', coalesce(best.best, 0), 'full', coalesce(f.full_rounds, 0)))
                         from people left join best on best.user_id = people.id left join full_runs f on f.user_id = people.id
                         where p_league is not null or people.id = p_viewer), '[]'::json)
  )
$function$;

create or replace function public.botin_porra_extras(p_token text, p_league uuid, p_round integer, p_competition text default 'esp.1')
returns json language plpgsql security definer set search_path to ''
as $function$
declare v uuid;
begin
  v := case when p_league is null then botin.uid(p_token) else botin.member(p_token, p_league) end;
  return botin.porra_extras_for(v, p_league, p_round, p_competition);
end $function$;

create or replace function public.botin_porra_answer(p_token text, p_competition text, p_round integer, p_question text, p_answer text)
returns void language plpgsql security definer set search_path to ''
as $function$
declare
  v uuid := botin.uid(p_token);
  t record;
begin
  select * into t from botin.porra_windows(p_competition) w where w.round = p_round;
  if not found then raise exception 'Esta jornada no tiene preguntas'; end if;
  if t.closed then raise exception 'Las preguntas de esta jornada ya están cerradas'; end if;
  if not coalesce(case p_question
       when 'goles' then p_answer in ('mas', 'menos')
       when 'partido' then p_answer = any (t.keys)
       when 'cero' then p_answer in ('si', 'no')
       when 'casa' then p_answer in ('pocas', 'medias', 'muchas')
     end, false) then
    raise exception 'Respuesta no válida';
  end if;
  insert into botin.porra_answers (user_id, competition, round, question, answer) values (v, p_competition, p_round, p_question, p_answer)
  on conflict (user_id, competition, round, question) do update set answer = excluded.answer, updated_at = now();
end $function$;

do $permisos$
declare f text;
begin
  foreach f in array array['public.botin_porra_extras(text, uuid, integer, text)', 'public.botin_porra_answer(text, text, integer, text, text)'] loop
    execute 'revoke all on function ' || f || ' from public';
    execute 'grant execute on function ' || f || ' to anon, authenticated, service_role';
  end loop;
end $permisos$;
