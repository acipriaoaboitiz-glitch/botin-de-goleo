/* Mi equipo: el campo de la jornada que se juega y el once para la siguiente. */
import { captainPick, lineupAlerts, type Alert } from '../../logic/play';
import { Crown, Wand2 } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Fixture } from '../../data/fixtures';
import { FORMATIONS, FORMATION_NAMES, type Slot } from '../../data/formations';
import {
  autoLineup, fitFormation, money, nextRival, placeLineup, usePlayerList,
  type FantasyState, type FPlayer, type SavedLineup, type SquadPlayer,
} from '../../lib/fantasy';
import { play } from '../../lib/audio';
import { toast, vibrate } from '../../lib/fx';
import { moveLineup, type DropTarget } from '../../logic/lineup';
import { roundShort } from '../../lib/competition';
import { rpc } from '../../lib/server';
import { invalidate } from '../../lib/useRemote';
import { ErrorNote, inputClass, useAction } from '../Account';
import { TeamCrest } from '../club';
import { Flash } from '../TacticalPitch';
import { Button, Confirm, CountUp, ICON, Segmented, Sheet } from '../ui';
import { LiveLines, ShieldControl } from './Extras';
import { PlayerRow, PlayerSheet } from './PlayerSheet';
import { millions } from './FutMini';
import { SquadPitch } from './SquadPitch';
import { t } from '../../i18n';

interface Props {
  data: FantasyState;
  competition: string;
  fixtures: Fixture[];
  /** Jornada actual, la que viene y si la actual ya ha empezado */
  round: number;
  nextRound: number;
  playing: boolean;
  leagueId: string;
  token: string;
}

export function Team(props: Props) {
  const { data, competition, round, nextRound, playing } = props;
  // Con la jornada en marcha se ve cómo va; la alineación que se toca es la siguiente
  const [view, setView] = useState<'jornada' | 'once'>(playing && data.lockedLineup ? 'jornada' : 'once');
  const editRound = playing ? nextRound : round;

  return (
    <div className="mt-4 space-y-3">
      {playing && data.lockedLineup && (
        <Segmented
          label={t('Alineación')}
          value={view}
          onChange={setView}
          options={[{ id: 'jornada', label: t('{round} en juego', { round: roundShort(competition, round) }) }, { id: 'once', label: t('Once para {round}', { round: roundShort(competition, editRound) }) }]}
        />
      )}
      {playing && !data.lockedLineup && (
        <p className="text-center text-xs text-gold">{t('La jornada en juego empezó sin once tuyo: puntúas desde la siguiente.')}</p>
      )}
      {playing && data.lockedLineup && view === 'jornada'
        ? <Matchday {...props} lineup={data.lockedLineup} />
        : <Editor {...props} editRound={editRound} />}
    </div>
  );
}

/** La casilla del rival: contra quién juega. */
function rivalCell(fixtures: Fixture[], team: string, round: number) {
  const rival = nextRival(fixtures, team, round);
  return { value: rival ? <TeamCrest team={rival} size={11} /> : '–', label: 'vs', labelFirst: true };
}

/** Jornada en juego: alineación congelada y puntos al momento. */
function Matchday({ data, competition, fixtures, round, lineup }: Props & { lineup: SavedLineup }) {
  const [open, setOpen] = useState<string>();
  const everyone = usePlayerList(competition);
  // Quien se haya vendido con la jornada ya empezada sigue en el once congelado
  const byId = new Map([...(everyone.data ?? []), ...data.squad].map((p) => [p.id, p]));
  const placed = placeLineup(lineup.formation, lineup.players, (id) => byId.get(id)?.position);
  const points = (id: string) => {
    const mine = data.lines.filter((l) => l.player === id);
    return mine.length ? mine.reduce((a, l) => a + l.points, 0) : undefined;
  };

  const total = data.lines.reduce((a, l) => a + l.points, 0);
  const live = data.lines.some((l) => l.live);

  return (
    <>
      <div className="card flex items-center justify-between p-4">
        <p className="text-sm text-muted">{t('Puntos: {round}', { round: roundShort(competition, round) })}{live ? ` · ${t('en directo')}` : ''}</p>
        <p className={`display text-5xl ${live ? 'text-volt' : ''}`}><CountUp value={total} /></p>
      </div>
      {data.inRed && <p className="rounded-2xl border border-crimson bg-crimson/15 p-3 text-center text-sm font-bold text-crimson">{t('Empezaste la jornada en números rojos: puntúas 0.')}</p>}
      <SquadPitch
        formation={lineup.formation}
        placed={placed}
        players={byId}
        captain={lineup.captain}
        total={{ label: t('Puntos'), value: total }}
        onPlayer={setOpen}
        info={(p) => ({
          score: points(p.id) ?? '–',
          side: rivalCell(fixtures, p.team, round),
          over: <Flash score={points(p.id)} pill />,
        })}
      />
      <p className="text-center text-xs text-muted">{t('Alineación congelada. El número son sus puntos (el capitán ya cuenta doble).')}</p>
      <LiveLines data={data} starters={lineup.players} players={byId} onPlayer={setOpen} />
      <PlayerSheet player={open ? byId.get(open) : undefined} onClose={() => setOpen(undefined)} />
    </>
  );
}

function Editor({ data, fixtures, editRound, leagueId, token }: Props & { editRound: number }) {
  const { error, run } = useAction();
  // Los cambios se guardan de uno en uno, para que el último sea el que quede
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const [draft, setDraft] = useState<SavedLineup>();
  const [selected, setSelected] = useState<string>();
  const [slot, setSlot] = useState<Slot>();

  const byId = new Map(data.squad.map((p) => [p.id, p]));
  const position = (id: string) => byId.get(id)?.position;
  const saved = draft ?? data.lineup ?? { formation: '4-3-3', players: [], captain: null };
  // Los vendidos desaparecen del once
  const players = saved.players.filter((id) => byId.has(id));
  const lineup: SavedLineup = { ...saved, players, captain: saved.captain && players.includes(saved.captain) ? saved.captain : null };
  const placed = placeLineup(lineup.formation, lineup.players, position);
  const starters = new Set(Object.values(placed));
  const bench = data.squad.filter((p) => !starters.has(p.id));

  const save = (next: SavedLineup) => {
    setDraft(next);
    void run(async () => {
      try {
        const sent = queue.current.then(() => rpc('botin_save_lineup', {
          p_token: token, p_league: leagueId, p_formation: next.formation, p_players: next.players, p_captain: next.captain,
        }));
        queue.current = sent.catch(() => {});
        await sent;
        invalidate();
      } catch (e) {
        setDraft(undefined);
        throw e;
      }
    });
  };
  /** Guarda el once nuevo; si el capitán sale, se queda sin capitán. */
  const put = (next: string[]) =>
    save({ ...lineup, players: next, captain: lineup.captain && next.includes(lineup.captain) ? lineup.captain : null });
  /** Mete a un jugador en el hueco de otro, en el elegido o en el primero libre. */
  const field = (id: string, out?: string) => {
    const to = out
      ? Object.keys(placed).find((s) => placed[s] === out)
      : slot?.id ?? FORMATIONS[lineup.formation].find((s) => s.role === position(id) && !placed[s.id])?.id;
    const next = to && moveLineup(lineup.formation, placed, position, id, { slot: to });
    if (Array.isArray(next)) put(next);
    setSelected(undefined);
    setSlot(undefined);
  };
  /** Lo que pasa al soltar una carta que se arrastra. */
  const drop = (id: string, target: DropTarget) => {
    const next = moveLineup(lineup.formation, placed, position, id, target);
    if (next === 'role') toast(t('No se puede'), t('Solo puedes cambiar jugadores del mismo puesto'), 'gold');
    if (!Array.isArray(next)) return;
    play('card');
    vibrate(30);
    put(next);
  };
  const bencherFor = (role: string) => bench.filter((p) => p.position === role);

  const sorted = [...bench].sort((a, b) => 'POR DEF MED DEL'.indexOf(a.position) - 'POR DEF MED DEL'.indexOf(b.position) || b.value - a.value);
  const info = (p: FPlayer, starter: boolean) => {
    const mine = byId.get(p.id)!;
    // En el campo, el rival; en el banquillo, el precio
    return {
      side: starter
        ? rivalCell(fixtures, p.team, editRound)
        : mine.ask !== null ? { value: <span className="text-gold">{millions(mine.ask)}</span>, label: t('En venta') } : undefined,
    };
  };

  const player = selected ? byId.get(selected) : undefined;
  const eleven = data.squad.filter((p) => starters.has(p.id));
  const alerts = lineupAlerts(eleven, lineup.captain, data.balance);
  const best = captainPick(eleven);
  const crown = (id: string) => save({ ...lineup, players: Object.values(placed), captain: id });
  const warn: Record<Alert['kind'], (a: Alert) => string> = {
    red: () => t('Saldo en negativo: vende antes del cierre'),
    missing: (a) => t('Te faltan {n} titulares', { n: (a as { count: number }).count }),
    captain: () => t('Sin capitán: no doblas puntos'),
    out: (a) => {
      const n = (a as { count: number }).count;
      return n === 1 ? t('1 titular no puede jugar') : t('{n} titulares no pueden jugar', { n });
    },
    weakCaptain: () => t('Tienes un capitán mejor: {name}', { name: best?.name ?? '' }),
  };

  return (
    <div className="space-y-3 grande:grid grande:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] grande:items-start grande:gap-6 grande:space-y-0">
      <div className="space-y-3">
      <Segmented
        label={t('Formación')}
        value={lineup.formation}
        onChange={(f) => save(fitFormation(f, { ...lineup, players: Object.values(placed) }, position))}
        options={FORMATION_NAMES.map((f) => ({ id: f, label: f }))}
      />
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className={starters.size === 11 && lineup.captain ? 'text-volt' : 'text-gold'}>
          {starters.size < 11 ? t('{n} de 11 titulares', { n: starters.size }) : !lineup.captain ? t('Elige capitán: toca un titular') : t('Once listo')}
        </span>
        <Button variant="ghost" onClick={() => save(autoLineup(lineup.formation, data.squad))}>
          <Wand2 {...ICON} size={16} /> {t('Once automático')}
        </Button>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <SquadPitch
        formation={lineup.formation}
        placed={placed}
        players={byId}
        captain={lineup.captain}
        total={{ label: t('Puntos del once'), value: eleven.reduce((a, p) => a + p.points, 0) }}
        bench={sorted}
        info={info}
        onPlayer={setSelected}
        onEmpty={setSlot}
        onMove={drop}
      />
      <p className="text-center text-xs font-bold text-volt">{t('Arrastra una carta para cambiarla o tócala para ver su ficha.')}</p>
      <p className="text-center text-xs text-muted">{t('La carta de la estrella de cada club lleva una estrella.')}</p>
      </div>
      <div className="space-y-3">
      <section className="card p-3">
        <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Antes del cierre')}</h3>
        {!alerts.length && <p className="mt-1 text-sm font-bold text-volt">✓ {t('Todo listo para la jornada')}</p>}
        <ul className="mt-1 space-y-1.5">
          {alerts.map((a) => (
            <li key={a.kind} className="flex items-center justify-between gap-2 rounded-xl bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold">
              <span className="min-w-0">{warn[a.kind](a)}</span>
              {(a.kind === 'captain' || a.kind === 'weakCaptain') && best && (
                <Button variant="ghost" className="shrink-0 !px-3" onClick={() => crown(best.id)}><Crown {...ICON} size={14} /> {t('Poner')}</Button>
              )}
              {(a.kind === 'missing' || a.kind === 'out') && (
                <Button variant="ghost" className="shrink-0 !px-3" onClick={() => save(autoLineup(lineup.formation, data.squad))}><Wand2 {...ICON} size={14} /> {t('Arreglar')}</Button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <Sheet open={!!slot} onClose={() => setSlot(undefined)} title={t('Elegir {role}', { role: slot ? t(slot.role) : '' })}>
        {slot && (
          <ul className="space-y-2">
            {!bencherFor(slot.role).length && <li className="p-4 text-center text-sm text-muted">{t('No tienes más jugadores de ese puesto. Fíchalos en el mercado.')}</li>}
            {bencherFor(slot.role).map((p) => (
              <PlayerRow key={p.id} player={p} onClick={() => field(p.id)} right={<Button onClick={() => field(p.id)}>{t('Alinear')}</Button>} />
            ))}
          </ul>
        )}
      </Sheet>

      <PlayerSheet
        player={player}
        onClose={() => setSelected(undefined)}
        actions={player && (
          <Actions
            key={player.id}
            player={player}
            starter={starters.has(player.id)}
            captain={lineup.captain === player.id}
            swaps={starters.has(player.id) ? bencherFor(player.position) : data.squad.filter((p) => starters.has(p.id) && p.position === player.position)}
            hasRoom={FORMATIONS[lineup.formation].some((s) => s.role === player.position && !placed[s.id])}
            onCaptain={() => save({ ...lineup, players: Object.values(placed), captain: player.id })}
            onBench={() => {
              save({ ...lineup, players: Object.values(placed).filter((x) => x !== player.id), captain: lineup.captain === player.id ? null : lineup.captain });
              setSelected(undefined);
            }}
            onField={(out) => field(player.id, out)}
            onSwapIn={(id) => field(id, player.id)}
            balance={data.balance}
            leagueId={leagueId}
            token={token}
            onSold={() => setSelected(undefined)}
          />
        )}
      />
      </div>
    </div>
  );
}

function Actions({
  player, starter, captain, swaps, hasRoom, onCaptain, onBench, onField, onSwapIn, balance, leagueId, token, onSold,
}: {
  player: SquadPlayer;
  starter: boolean;
  captain: boolean;
  swaps: SquadPlayer[];
  hasRoom: boolean;
  onCaptain: () => void;
  onBench: () => void;
  onField: (out?: string) => void;
  onSwapIn: (id: string) => void;
  balance: number;
  leagueId: string;
  token: string;
  onSold: () => void;
}) {
  const { busy, error, run } = useAction();
  const [ask, setAsk] = useState(String((player.ask ?? player.value) / 1e6));
  const [invest, setInvest] = useState('1');
  const call = (name: string, args: Record<string, unknown>) =>
    run(async () => {
      await rpc(name, { p_token: token, p_league: leagueId, p_player: player.id, ...args });
      invalidate();
    });
  const millions = (v: string) => Math.round(Number(v.replace(',', '.')) * 1e6);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {starter ? (
          <>
            <Button className="flex-1" disabled={captain} onClick={onCaptain}><Crown {...ICON} size={16} /> {captain ? t('Es tu capitán') : t('Hacer capitán (x2)')}</Button>
            <Button variant="ghost" className="flex-1" onClick={onBench}>{t('Al banquillo')}</Button>
          </>
        ) : hasRoom ? (
          <Button className="flex-1" onClick={() => onField()}>{t('Alinear')}</Button>
        ) : null}
      </div>
      {swaps.length > 0 && (starter || !hasRoom) && (
        <div className="flex flex-wrap gap-2">
          {swaps.map((p) => (
            <Button key={p.id} variant="ghost" onClick={() => (starter ? onSwapIn(p.id) : onField(p.id))}>
              {starter ? t('Entra') : t('Por')} {p.name}
            </Button>
          ))}
        </div>
      )}

      <ShieldControl player={player} leagueId={leagueId} token={token} />

      <div className="space-y-2 rounded-2xl bg-white/[0.04] p-3">
        <p className="text-xs text-muted">{t('Cláusula')}: <b className="display text-lg text-gold">{money(player.clause)}</b> · {t('Tu saldo')}: {money(balance)}</p>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void call('botin_raise_clause', { p_invest: millions(invest) }); }}>
          <input value={invest} onChange={(e) => setInvest(e.target.value)} inputMode="decimal" aria-label={t('Millones a invertir en la cláusula')} className={inputClass} />
          <Button type="submit" variant="ghost" disabled={busy || !(millions(invest) > 0) || millions(invest) > balance}>{t('Blindar')}</Button>
        </form>
        <p className="text-[11px] text-faint">{t('Cada millón que inviertes sube la cláusula dos.')}</p>
      </div>

      <div className="space-y-2 rounded-2xl bg-white/[0.04] p-3">
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void call('botin_set_sale', { p_ask: millions(ask) }); }}>
          <input value={ask} onChange={(e) => setAsk(e.target.value)} inputMode="decimal" aria-label={t('Precio de venta en millones')} className={inputClass} />
          <Button type="submit" variant="ghost" disabled={busy || !(millions(ask) > 0)}>{player.ask === null ? t('Poner en venta') : t('Cambiar precio')}</Button>
        </form>
        {player.ask !== null && (
          <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void call('botin_set_sale', { p_ask: null })}>{t('Quitar de la venta')} ({money(player.ask)})</Button>
        )}
        <Confirm
          variant="danger"
          className="w-full"
          disabled={busy}
          confirm={t('Toca otra vez para vender por {price}', { price: money(player.value) })}
          onConfirm={() => void call('botin_sell_now', {}).then((ok) => ok && onSold())}
        >
          {t('Vender ya al mercado')} ({money(player.value)})
        </Confirm>
      </div>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
