/* Draft estilo FUT: eliges formación, tocas una posición y abres un sobre con cinco cartas. */
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Hud, ResultCard } from '../../components/gamekit';
import { FutCard, type Tier } from '../../components/FutCard';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { DraftIntro } from '../../components/DraftIntro';
import { Button, Segmented, Sheet } from '../../components/ui';
import { FORMATIONS, type FormationName, type Slot } from '../../data/formations';
import { isLegend, type GamePlayer } from '../../data/pools';
import { t } from '../../i18n';
import { castFrom, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useCardWidth } from '../../lib/cardWidth';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, confetti, vibrate } from '../../lib/fx';
import { play } from '../../lib/audio';
import { draftRating, packFor, teamStrength } from '../../logic/modes';

export function Draft({ go }: ScreenProps) {
  return (
    <GameShell title={t('Draft')} kicker={t('Monta tu once con sobres')} go={go} only="todo">
      {(data) => <Play data={data} go={go} />}
    </GameShell>
  );
}

const REROLLS = 2;
const PACK = 5;

const tierOf = (rating: number): Tier => (rating >= 90 ? 'gold' : rating >= 80 ? 'silver' : rating >= 70 ? 'bronze' : 'plain');

/** El reverso de una carta sin abrir; dorado y latiendo cuando lo que viene es una leyenda. */
function Back({ width, hot }: { width: number; hot?: boolean }) {
  return (
    <motion.div
      className="relative grid place-items-center overflow-hidden rounded-[20px] border"
      animate={hot ? { scale: [1, 1.08, 1], boxShadow: ['0 0 0 0 rgb(245 183 59 / 0.9)', '0 0 40px 10px rgb(245 183 59 / 0.9)', '0 0 0 0 rgb(245 183 59 / 0)'] } : { scale: 1 }}
      transition={hot ? { duration: 0.7, repeat: Infinity } : undefined}
      style={{
        width,
        height: width * 1.38,
        borderColor: hot ? '#f5b73b' : 'rgb(255 255 255 / 0.2)',
        background: hot ? 'linear-gradient(160deg, #6b4a0e, #1a1206 55%, #6b4a0e)' : 'linear-gradient(160deg, #1b2a4a, #0b1020 55%, #1b2a4a)',
      }}
    >
      <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #ffffff22 0 6px, transparent 6px 14px)' }} />
      <img src="./icon.svg" alt="" className="relative rounded-2xl opacity-90" style={{ width: width * 0.55 }} />
      <span aria-hidden className="shine absolute inset-0" />
    </motion.div>
  );
}

/** Rayos dorados que giran detrás de una leyenda recién destapada. */
function Burst() {
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-0 size-[180%] -translate-x-1/2 -translate-y-1/2">
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{ background: 'conic-gradient(from 0deg, transparent 0 8deg, rgb(245 183 59 / 0.55) 12deg, transparent 20deg 40deg, rgb(255 241 204 / 0.5) 44deg, transparent 52deg 80deg, rgb(245 183 59 / 0.55) 84deg, transparent 92deg 120deg, rgb(255 241 204 / 0.5) 124deg, transparent 132deg 160deg, rgb(245 183 59 / 0.55) 164deg, transparent 172deg 200deg, rgb(255 241 204 / 0.5) 204deg, transparent 212deg 240deg, rgb(245 183 59 / 0.55) 244deg, transparent 252deg 280deg, rgb(255 241 204 / 0.5) 284deg, transparent 292deg 320deg, rgb(245 183 59 / 0.55) 324deg, transparent 332deg 360deg)', maskImage: 'radial-gradient(circle, black 15%, transparent 62%)' }}
        initial={{ opacity: 0, scale: 0.3, rotate: 0 }}
        animate={{ opacity: [0, 1, 0.7], scale: 1, rotate: 180 }}
        transition={{ duration: 6, ease: 'easeOut' }}
      />
      <motion.span className="absolute inset-[30%] rounded-full bg-gold blur-2xl" initial={{ opacity: 0.9, scale: 0.4 }} animate={{ opacity: 0.18, scale: 1.2 }} transition={{ duration: 1.6 }} />
    </span>
  );
}

function Play({ data, go }: { data: ReturnType<typeof useGamePlayers>; go: ScreenProps['go'] }) {
  const pool = useMemo(() => castFrom(data), [data.all, data.faces]);
  const rarity = useRarity(data.all);
  // Las leyendas son iconos: siempre por encima de 92
  const rating = (p: GamePlayer) => (isLegend(p.id) ? 92 + Math.round(7 * (1 - (rarity.get(p.id) ?? 0.5))) : draftRating(rarity.get(p.id) ?? 0.5));
  const [spotlight, setSpotlight] = useState<string>();
  const [formation, setFormation] = useState<FormationName>('4-3-3');
  const [started, setStarted] = useState(false);
  const [picks, setPicks] = useState<Record<string, GamePlayer>>({});
  const [rival, setRival] = useState<Record<string, GamePlayer>>({});
  const [target, setTarget] = useState<Slot>();
  const [pack, setPack] = useState<GamePlayer[]>([]);
  const [revealed, setRevealed] = useState(0);
  const [rerolls, setRerolls] = useState(REROLLS);
  const [view, setView] = useState<'mine' | 'rival'>('mine');
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const art = useArt();
  const width = useCardWidth(3, 124, 8);

  const slots = FORMATIONS[formation];
  const done = started && slots.every((s) => picks[s.id]);
  const used = new Set([...Object.values(picks), ...Object.values(rival)].map((p) => p.id));

  // Las cartas se dan la vuelta de una en una
  useEffect(() => {
    if (!pack.length || revealed >= pack.length) return;
    const card = pack[revealed];
    // Antes de destapar una leyenda se hace un silencio
    const timer = setTimeout(() => {
      setRevealed((n) => n + 1);
      if (isLegend(card.id)) {
        // Una leyenda: estallido dorado, confeti, sonido y vibración
        setSpotlight(card.id);
        play('goal');
        vibrate([60, 50, 60, 50, 140]);
        confetti(['#f5b73b', '#fff1cc', '#ffffff']);
        setTimeout(() => setSpotlight((id) => (id === card.id ? undefined : id)), 3200);
      } else {
        play(rating(card) >= 90 ? 'goal' : 'card');
        if (rating(card) >= 90) vibrate([30, 40, 60]);
      }
    }, isLegend(card.id) ? 1500 : revealed === 0 ? 450 : 420);
    return () => clearTimeout(timer);
  }, [pack, revealed]);

  if (pool.length < 60) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  /** El once del rival: el mejor de un sobre de tres para cada puesto. */
  const rivalXI = (shape: FormationName) => {
    const taken = new Set<string>();
    const lineup: Record<string, GamePlayer> = {};
    for (const slot of FORMATIONS[shape]) {
      const best = [...packFor(pool, slot.role, taken, 3)].sort((a, b) => rating(b) - rating(a))[0];
      if (best) {
        taken.add(best.id);
        lineup[slot.id] = best;
      }
    }
    return lineup;
  };

  const begin = () => {
    setRival(rivalXI(formation));
    setPicks({});
    setRerolls(REROLLS);
    setStarted(true);
    setView('mine');
  };
  /** Cinco cartas de ese puesto, de peor a mejor para que lo mejor salga al final; a veces cuela una leyenda. */
  const dealPack = (role: string, skip: Set<string>) => {
    const cards = packFor(pool, role, skip, PACK);
    if (Math.random() < 0.25) {
      const icon = packFor(pool.filter((p) => isLegend(p.id)), role, skip, 1)[0];
      if (icon && !cards.some((c) => c.id === icon.id)) cards[Math.floor(Math.random() * cards.length)] = icon;
    }
    // La leyenda se deja siempre para el final: es el golpe de efecto
    return shuffle(cards).sort((a, b) => Number(isLegend(a.id)) - Number(isLegend(b.id)) || rating(a) - rating(b));
  };
  const deal = (slot: Slot, skip: Set<string> = used) => {
    setTarget(slot);
    setPack(dealPack(slot.role, skip));
    setRevealed(0);
    setSpotlight(undefined);
  };
  const choose = (p: GamePlayer) => {
    if (!target || revealed < pack.length) return;
    const next = { ...picks, [target.id]: p };
    setPicks(next);
    setTarget(undefined);
    setPack([]);
    celebrate(rating(p) >= 90 ? 'goal' : 'correct', rating(p) >= 90);
    if (slots.every((s) => next[s.id])) {
      const mine = teamStrength(slots.map((s) => rating(next[s.id])));
      const theirs = teamStrength(slots.map((s) => rating(rival[s.id])).filter(Boolean));
      offerBest(mine);
      award(mine > theirs ? 40 + (mine - theirs) * 10 : 10);
      if (mine > theirs) setTimeout(() => celebrate('goal', true), 600);
    }
  };
  const reroll = () => {
    if (!target || !rerolls || revealed < pack.length) return;
    setRerolls(rerolls - 1);
    deal(target, new Set([...used, ...pack.map((p) => p.id)]));
  };
  const again = () => {
    setStarted(false);
    setPicks({});
    setTarget(undefined);
    setPack([]);
  };

  const mine = teamStrength(slots.filter((s) => picks[s.id]).map((s) => rating(picks[s.id])));
  const theirs = teamStrength(slots.map((s) => rival[s.id]).filter(Boolean).map(rating));
  const won = done && mine > theirs;

  const nodesOf = (lineup: Record<string, GamePlayer>) => {
    const nodes: Record<string, PitchNode> = {};
    for (const s of slots) {
      const p = lineup[s.id];
      if (p) nodes[s.id] = { name: p.name, player: art(p), score: rating(p), scoreKind: 'rating' };
    }
    return nodes;
  };

  if (!started) {
    return <DraftIntro value={formation} onChange={setFormation} onConfirm={begin} onExit={() => go('juegos')} />;
  }

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Tu nivel'), value: mine, tone: 'volt' }, { label: t('Jugadores'), value: Object.keys(picks).length, of: slots.length, tone: 'muted' }, { label: t('Rival'), value: done ? theirs : '?', tone: 'crimson' }]} />

      {done && (
        <Segmented<'mine' | 'rival'> label={t('Once')} value={view} onChange={setView} options={[{ id: 'mine', label: t('Tu once') }, { id: 'rival', label: t('Once del rival') }]} />
      )}
      <TacticalPitch
        key={view}
        formation={formation}
        nodes={nodesOf(view === 'mine' ? picks : rival)}
        onSlot={done ? undefined : (slot) => !picks[slot.id] && deal(slot)}
        active={target?.id}
        pulse={!done && !target}
      />
      {!done && <p className="text-center text-sm font-bold text-volt">{t('Toca una posición vacía para abrir un sobre.')}</p>}

      {done && (
        <ResultCard
          title={won ? t('¡Tu once gana!') : mine === theirs ? t('Tablas') : t('Gana el rival')}
          good={won}
          stars={won ? (mine - theirs >= 3 ? 3 : 2) : mine === theirs ? 1 : 0}
          coins={won ? 40 + (mine - theirs) * 10 : 10}
          share={`${t('Draft')} ${formation}: ${mine} - ${theirs}`}
          again={again}
          againLabel={t('Nuevo draft')}
        >
          <p className="mt-1 text-sm text-muted">{t('Tu nivel {mine} · rival {theirs}', { mine, theirs })}</p>
        </ResultCard>
      )}

      <Sheet open={!!target} onClose={() => { setTarget(undefined); setPack([]); }} title={t('Elige un {role}', { role: target ? t(target.role) : '' })}>
        <div className="relative">
          <AnimatePresence>
            {revealed < pack.length && (
              <motion.p exit={{ opacity: 0 }} className="mb-2 animate-pulse text-center text-xs font-extrabold uppercase tracking-widest text-gold motion-reduce:animate-none">{t('Abriendo el sobre…')}</motion.p>
            )}
          </AnimatePresence>
          {/* Cartel de leyenda sobre el sobre */}
          <AnimatePresence>
            {spotlight && (
              <motion.p
                key="leyenda"
                initial={{ opacity: 0, y: -18, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10 }}
                transition={spring}
                className="display pointer-events-none absolute inset-x-0 -top-1 z-20 text-center text-5xl uppercase text-gold drop-shadow-[0_0_24px_rgb(245_183_59/0.9)]"
              >
                ★ {t('¡Leyenda!')} ★
              </motion.p>
            )}
          </AnimatePresence>
          <ul className="grid grid-cols-3 justify-items-center gap-2">
            {pack.map((p, i) => {
              const r = rating(p);
              const open = revealed > i;
              const icon = isLegend(p.id);
              return (
                <li key={p.id} className="relative">
                  {open && icon && <Burst />}
                  {open && !icon && r >= 90 && (
                    <motion.span aria-hidden className="pointer-events-none absolute -inset-3 rounded-[28px] bg-gold blur-xl" initial={{ opacity: 0.9 }} animate={{ opacity: 0.12 }} transition={{ duration: 1.4 }} />
                  )}
                  {open ? (
                    <motion.button
                      type="button"
                      onClick={() => choose(p)}
                      initial={icon ? { rotateY: 540, scale: 0.4, y: 30 } : { rotateY: 90, scale: 0.85 }}
                      animate={icon ? { rotateY: 0, scale: [0.4, 1.28, 1], y: 0 } : { rotateY: 0, scale: 1 }}
                      transition={icon ? { duration: 1.1, ease: 'easeOut' } : spring}
                      whileTap={{ scale: 0.95 }}
                      disabled={revealed < pack.length}
                      aria-label={`${p.name}, ${r}`}
                      className="relative block disabled:cursor-wait"
                    >
                      <FutCard player={art(p)} width={width} value={r} label={t('media')} position={t(p.position)} nation={p.nation} tier={tierOf(r)} />
                    </motion.button>
                  ) : (
                    <Back width={width} hot={i === revealed && icon} />
                  )}
                </li>
              );
            })}
          </ul>
          <Button variant="ghost" disabled={!rerolls || revealed < pack.length} onClick={reroll} className="mx-auto mt-4">
            <RefreshCw size={16} /> {t('Otro sobre')} ({rerolls})
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
