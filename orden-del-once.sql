-- El once se guarda en el orden en que llega, para que cada jugador se quede en el
-- hueco del campo donde se ha soltado. APLICADO el 2026-11-30 (migración `botin_orden_del_once`).
-- Solo cambia la línea que quita repetidos; lo demás de la función queda igual.
do $cambio$
declare
  antes text := 'v_clean := array(select distinct x from unnest(p_players) x where x is not null);';
  ahora text := 'v_clean := array(select x from unnest(p_players) with ordinality as t(x, n) where x is not null group by x order by min(n));';
  def text := pg_get_functiondef('public.botin_save_lineup(text,uuid,text,text[],text)'::regprocedure);
begin
  if position(antes in def) = 0 then
    raise exception 'La función ya no tiene la línea esperada';
  end if;
  execute replace(def, antes, ahora);
end $cambio$;

-- Para volver atrás: el mismo bloque cambiando `antes` por `ahora`.
