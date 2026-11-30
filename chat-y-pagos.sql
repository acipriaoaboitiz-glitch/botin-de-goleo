-- Lista de pagos de liga. BORRADOR SIN APLICAR.
--
-- El chat que iba junto a esto ya está aplicado (2026-11-30, migración `botin_chat_de_liga`).
-- Pendiente de decidir cómo se marcan los pagos antes de ejecutar nada de aquí.
-- Solo añade cosas nuevas: dos tablas y tres funciones.

/* ------------------------------------------------------------------ Tablas */

-- La cuota de una liga. Es solo un dato para la lista: la app no cobra ni mueve dinero.
create table botin.fees (
  league_id    uuid primary key references botin.leagues (id) on delete cascade,
  amount_cents integer not null check (amount_cents between 1 and 100000),  -- hasta 1.000 €
  concept      text not null default '' check (char_length(concept) <= 80),
  updated_at   timestamptz not null default now()
);

-- Una fila significa «el creador lo ha marcado como pagado»
create table botin.payments (
  league_id uuid not null,
  user_id   uuid not null,
  paid_at   timestamptz not null default now(),
  primary key (league_id, user_id),
  foreign key (league_id, user_id) references botin.members (league_id, user_id) on delete cascade
);

alter table botin.fees enable row level security;
alter table botin.payments enable row level security;

/* ------------------------------------------------------------------ Pagos */

-- Todos los miembros ven la cuota y quién ha pagado
create function public.botin_payments(p_token text, p_league uuid)
returns json language plpgsql stable security definer set search_path to '' as $$
declare
  v uuid := botin.member(p_token, p_league);
begin
  return (
    select json_build_object(
      'owner', l.owner = v,
      'fee', (select json_build_object('amount', f.amount_cents, 'concept', f.concept) from botin.fees f where f.league_id = l.id),
      'members', (
        select json_agg(json_build_object('user', u.id, 'name', u.name, 'leader', u.id = l.owner, 'paidAt', p.paid_at)
                        order by p.paid_at nulls first, u.name)
        from botin.members m
        join botin.users u on u.id = m.user_id
        left join botin.payments p on p.league_id = m.league_id and p.user_id = m.user_id
        where m.league_id = l.id
      )
    )
    from botin.leagues l
    where l.id = p_league
  );
end $$;

-- Poner o cambiar la cuota (solo el creador). Sin cantidad, se quita la cuota y la lista se vacía
create function public.botin_set_fee(p_token text, p_league uuid, p_amount_cents integer, p_concept text)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v uuid := botin.member(p_token, p_league);
begin
  if not exists (select 1 from botin.leagues where id = p_league and owner = v) then
    raise exception 'Solo el creador de la liga puede hacerlo';
  end if;
  if p_amount_cents is null then
    delete from botin.payments where league_id = p_league;
    delete from botin.fees where league_id = p_league;
    return;
  end if;
  if p_amount_cents not between 1 and 100000 then
    raise exception 'La cuota debe estar entre 0,01 € y 1.000 €';
  end if;
  insert into botin.fees (league_id, amount_cents, concept)
  values (p_league, p_amount_cents, left(btrim(coalesce(p_concept, '')), 80))
  on conflict (league_id) do update
    set amount_cents = excluded.amount_cents, concept = excluded.concept, updated_at = now();
end $$;

-- Marcar o desmarcar un pago (solo el creador)
create function public.botin_mark_paid(p_token text, p_league uuid, p_user uuid, p_paid boolean)
returns void language plpgsql security definer set search_path to '' as $$
declare
  v uuid := botin.member(p_token, p_league);
begin
  if not exists (select 1 from botin.leagues where id = p_league and owner = v) then
    raise exception 'Solo el creador de la liga puede hacerlo';
  end if;
  if not exists (select 1 from botin.fees where league_id = p_league) then
    raise exception 'Primero pon la cuota de la liga';
  end if;
  if not exists (select 1 from botin.members where league_id = p_league and user_id = p_user) then
    raise exception 'Esa persona no está en la liga';
  end if;
  if p_paid then
    insert into botin.payments (league_id, user_id) values (p_league, p_user) on conflict do nothing;
  else
    delete from botin.payments where league_id = p_league and user_id = p_user;
  end if;
end $$;

/* ------------------------------------------------------------------ Permisos (como el resto de funciones) */

revoke all on function
  public.botin_payments(text, uuid),
  public.botin_set_fee(text, uuid, integer, text),
  public.botin_mark_paid(text, uuid, uuid, boolean)
from public;

grant execute on function
  public.botin_payments(text, uuid),
  public.botin_set_fee(text, uuid, integer, text),
  public.botin_mark_paid(text, uuid, uuid, boolean)
to anon, authenticated, service_role;

/* ------------------------------------------------------------------ Para deshacerlo

drop function public.botin_payments(text, uuid), public.botin_set_fee(text, uuid, integer, text),
  public.botin_mark_paid(text, uuid, uuid, boolean);
drop table botin.payments, botin.fees;   -- se pierden las marcas de pago
*/
