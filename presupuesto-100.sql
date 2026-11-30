-- Cada participante empieza con 100 M en las ligas nuevas. Quien se une a una liga
-- que ya existe recibe lo mismo que sus rivales.
-- APLICADO el 2026-11-30 (migración `botin_presupuesto_100`).
do $cambio$
declare
  antes text := $q$values (p_league, p_user, 50000000, 'presupuesto');$q$;
  ahora text := $q$values (p_league, p_user, coalesce((select g.amount from botin.ledger g where g.league_id = p_league and g.reason = 'presupuesto' limit 1), 100000000), 'presupuesto');$q$;
  def text := pg_get_functiondef('botin.welcome'::regproc);
begin
  if position(antes in def) = 0 then
    raise exception 'La función ya no tiene la línea esperada';
  end if;
  execute replace(def, antes, ahora);
end $cambio$;

-- Para volver atrás: el mismo bloque cambiando `antes` por `ahora`.
