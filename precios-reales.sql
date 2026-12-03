-- Precios reales de LaLiga Fantasy. `npm run sincronizar` los lee y los manda como `prices`;
-- quien tiene precio real lo usa, y el resto (otras ligas) sigue con el calculado.
alter table botin.players add column if not exists market_value bigint;

do $cambio$
declare
  formula_antes text := $q$value = greatest(1000000, round((1.5 + greatest(a.points, 0) * 0.18
              + greatest(a.points::numeric / nullif(a.played, 0), 0) * 1.6)::numeric, 1) * 1000000)::bigint$q$;
  formula_ahora text := $q$value = coalesce(p.market_value, greatest(1000000, round((1.5 + greatest(a.points, 0) * 0.18
              + greatest(a.points::numeric / nullif(a.played, 0), 0) * 1.6)::numeric, 1) * 1000000)::bigint)$q$;
  final_antes text := $q$  insert into botin.meta values ('sync', now())$q$;
  final_ahora text := $q$  -- Precios reales de LaLiga Fantasy
  update botin.players p set market_value = (x->>'value')::bigint, value = (x->>'value')::bigint
  from jsonb_array_elements(coalesce(payload->'prices', '[]')) x
  where p.id = x->>'id' and (x->>'value')::bigint > 0;

  insert into botin.meta values ('sync', now())$q$;
  def text := pg_get_functiondef('botin.sync_apply'::regproc);
begin
  if position(formula_antes in def) = 0 or position(final_antes in def) = 0 then
    raise exception 'La función ya no tiene las líneas esperadas';
  end if;
  execute replace(replace(def, formula_antes, formula_ahora), final_antes, final_ahora);
end $cambio$;
