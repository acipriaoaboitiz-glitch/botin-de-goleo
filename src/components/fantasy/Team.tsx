/* Mi equipo: el campo de la jornada que se juega y el once para la siguiente. */
import { captainPick, lineupAlerts, type Alert } from '../../logic/play';
import { Crown, Wand2 } from 'lucide-react';
import { useState } from 'react';
import type { Fixture } from '../../data/fixtures';
import { FORMATIONS, FORMATION_NAMES, type Slot } from '../../data/formations';
import {
  autoLineup, average, fitFormation, money, nextRival, placeLineup, useArt, usePlayerList,
  type FantasyState, type SavedLineup, type SquadPlayer,
} from '../../lib/fantasy';
import { roundShort } from '../../lib/competition';
import { rpc } from '../../lib/server';
import { invalidate } from '../../lib/useRemote';
import { ErrorNote, inputClass, useAction } from '../Account';
import { TacticalPitch, type PitchNode } from '../TacticalPitch';
import { Button, CountUp, ICON, Segmented, Sheet } from '../ui';
import { Confirm, PlayerRow, PlayerSheet } from './PlayerSheet';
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

/** Jornada en juego: alineación congelada y puntos al momento. */
function Matchday({ data, competition, fixtures, round, lineup }: Props & { lineup: SavedLineup }) {
  const art = useArt();
  const [open, setOpen] = useState<string>();
  const everyone = usePlayerList(competition);
  // Quien se haya vendido con la jornada ya empezada sigue en el once congelado
  const byId = new Map([...(everyone.data ?? []), ...data.squad].map((p) => [p.id, p]));
  const placed = placeLineup(lineup.formation, lineup.players, (id) => byId.get(id)?.position);
  const points = (id: string) => {
    const mine = data.lines.filter((l) => l.player === id);
    return mine.length ? mine.reduce((a, l) => a + l.points, 0) : undefined;
  };

  const nodes: Record<string, PitchNode | undefined> = {};
  for (const [slot, id] of Object.entries(placed)) {
    const p = byId.get(id)!;
    nodes[slot] = {
      name: p.name,
      player: art(p),
      captain: lineup.captain === id,
      score: points(id),
      scoreKind: 'points',
      rival: nextRival(fixtures, p.team, round),
      out: p.suspended,
    };
  }
  const total = data.lines.reduce((a, l) => a + l.points, 0);
  const live = data.lines.some((l) => l.live);

  return (
    <>
      <div className="card flex items-center justify-between p-4">
        <p className="text-sm text-muted">{t('Puntos: {round}', { round: roundShort(competition, round) })}{live ? ` · ${t('en directo')}` : ''}</p>
        <p className={`display text-5xl ${live ? 'text-volt' : ''}`}><CountUp value={total} /></p>
      </div>
      {data.inRed && <p className="rounded-2xl border border-crimson bg-crimson/15 p-3 text-center text-sm font-bold text-crimson">{t('Empezaste la jornada en números rojos: puntúas 0.')}</p>}
      <TacticalPitch formation={lineup.formation} nodes={nodes} onSlot={(s) => setOpen(placed[s.id])} />
      <p className="text-center text-xs text-muted">{t('Alineación congelada. El número son sus puntos (el capitán ya cuenta doble).')}</p>
      <PlayerSheet player={open ? byId.get(open) : undefined} onClose={() => setOpen(undefined)} />
    </>
  );
}

function Editor({ data, fixtures, editRound, leagueId, token }: Props & { editRound: number }) {
  const art = useArt();
  const { error, run } = useAction();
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
        await rpc('botin_save_lineup', {
          p_token: token, p_league: leagueId, p_formation: next.formation, p_players: next.players, p_captain: next.captain,
        });
        invalidate();
      } catch (e) {
        setDraft(undefined);
        throw e;
      }
    });
  };
  /** Mete a un jugador, sacando a otro si hace falta. */
  const field = (id: string, out?: string) => {
    const kept = Object.values(placed).filter((x) => x !== out && x !== id);
    save({ ...lineup, players: [...kept, id], captain: lineup.captain === out ? null : lineup.captain });
    setSelected(undefined);
    setSlot(undefined);
  };
  const bencherFor = (role: string) => bench.filter((p) => p.position === role);

  const nodes: Record<string, PitchNode | undefined> = {};
  for (const [slotId, id] of Object.entries(placed)) {
    const p = byId.get(id)!;
    nodes[slotId] = {
      name: p.name,
      player: art(p),
      captain: lineup.captain === id,
      score: average(p),
      scoreKind: 'average',
      rival: nextRival(fixtures, p.team, editRound),
      out: p.suspended,
    };
  }

  const player = selected ? byId.get(selected) : undefined;
  const eleven = data.squad.filter((p) => starters.has(p.id));
  const alerts = lineupAlerts(eleven, lineup.captain, data.balance);
  const best = captainPick(eleven);
  const crown = (id: string) => save({ ...lineup, players: Object.values(placed), captain: id });
  const warn: Record<Alert['kind'], (a: Alert) => string> = {
    red: () => t('Saldo en negativo: vende antes del cierre'),
    missing: (a) => t('Te faltan {n} titulares', { n: (a as { count: number }).count }),
    captain: () => t('Sin capitán: no doblas puntos'),
    out: (a) => t('{n} titulares no pueden jugar', { n: (a as { count: number }).count }),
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
      <div className="rounded-[1.4rem] border-2 border-volt/60 p-1 shadow-[0_0_34px_-10px_#00f58c]">
        <p className="flex items-center justify-between px-2 py-1 text-[11px] font-extrabold uppercase tracking-widest text-volt">
          <span>{t('Titulares · puntúan')}</span>
          <span className="display text-lg">{starters.size}/11</span>
        </p>
        <TacticalPitch formation={lineup.formation} nodes={nodes} onSlot={(s) => (placed[s.id] ? setSelected(placed[s.id]) : setSlot(s))} />
      </div>
      <p className="text-center text-xs text-muted">{t('El número es su media de puntos; el escudo, su próximo rival.')}</p>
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

      <div className="rounded-[1.4rem] border border-dashed border-white/20 bg-black/40 p-2">
      <h3 className="px-1 pb-2 text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Banquillo · reservas (no puntúan)')} ({bench.length})</h3>
      <ul className="space-y-2 opacity-80">
        {[...bench].sort((a, b) => 'POR DEF MED DEL'.indexOf(a.position) - 'POR DEF MED DEL'.indexOf(b.position) || b.value - a.value).map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            onClick={() => setSelected(p.id)}
            right={<span className="text-right"><span className="display block text-xl">{money(p.value)}</span>{p.ask !== null && <span className="text-[10px] font-bold text-gold">{t('En venta')}</span>}</span>}
          />
        ))}
      </ul>
      </div>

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
