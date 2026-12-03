import { motion } from 'framer-motion';
import { Dice5, RotateCcw, Swords, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Route } from '../../App';
import { Flag, PlayerPortrait } from '../../components/club';
import { HelpButton, ResultCard } from '../../components/gamekit';
import { loadLegends, type GamePlayer } from '../../data/pools';
import { useRewards } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate, fail } from '../../lib/fx';
import { countryName } from '../../i18n/countries';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { GameHero } from '../../components/arcade';
import { Button, CountUp, ICON, Item, Segmented, Stagger } from '../../components/ui';
import { FORMATION_NAMES, type FormationName } from '../../data/formations';
import type { LegendPlayer, LegendSquad } from '../../data/worldcups';
import { normalize, spring } from '../../lib/core';
import { useStored } from '../../lib/storage';
import { canPick, openSlot, rollSquad, simulateRun, teamRating, type Lineup, type Pick, type RunMatch } from '../../logic/game';
import { t } from '../../i18n';

const REROLLS = 3;

export function Siete({ go }: { go: (r: Route) => void }) {
  const [formation, setFormation] = useState<FormationName>('4-3-3');
  const [lineup, setLineup] = useState<Lineup<Pick>>({});
  const [squad, setSquad] = useState<LegendSquad>();
  const [rerolls, setRerolls] = useState(REROLLS);
  const [run, setRun] = useState<RunMatch[]>();
  const [shown, setShown] = useState(0);
  const [, setBest] = useStored<number>('best-siete', 0);
  // Las caras de quienes además están entre las leyendas de la app
  const [faces, setFaces] = useState(new Map<string, GamePlayer>());
  useEffect(() => {
    let alive = true;
    void loadLegends().then((r) => alive && setFaces(new Map(r.players.map((p) => [normalize(p.name), p]))));
    return () => {
      alive = false;
    };
  }, []);

  const picks = Object.values(lineup).filter((p): p is Pick => !!p);
  const complete = picks.length === 11;
  const rating = teamRating(picks);
  const wins = run?.slice(0, shown).filter((m) => m.won).length ?? 0;
  const finished = !!run && shown === run.length;

  useEffect(() => {
    if (!run || shown >= run.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), 800);
    return () => clearTimeout(timer);
  }, [run, shown]);

  // Cada partido suena según cómo ha ido
  useEffect(() => {
    const last = run?.[shown - 1];
    if (last && shown < run!.length) play(last.won ? 'correct' : 'miss');
  }, [run, shown]);

  const { award } = useRewards();
  useEffect(() => {
    if (!finished) return;
    setBest((b) => Math.max(b, wins));
    award(wins * 10);
    if (wins >= 5) celebrate('goal', wins === 7);
    else fail();
    // Solo una vez por tanda de partidos
  }, [finished]);

  const roll = () => {
    play('card');
    setSquad(rollSquad(formation, lineup, squad?.id));
  };

  const reroll = () => {
    setRerolls((n) => n - 1);
    roll();
  };

  const pick = (player: LegendPlayer) => {
    const slot = openSlot(formation, lineup, player.role);
    if (!slot || !squad) return;
    celebrate('correct');
    setLineup((l) => ({ ...l, [slot.id]: { ...player, squadId: squad.id } }));
    setSquad(undefined);
  };

  const reset = () => {
    setLineup({});
    setSquad(undefined);
    setRerolls(REROLLS);
    setRun(undefined);
    setShown(0);
  };

  const nodes: Record<string, PitchNode | undefined> = {};
  for (const [slot, p] of Object.entries(lineup)) if (p) nodes[slot] = { name: p.name, score: p.rating };

  return (
    <>
      <GameHero title={t('Siete de Siete')} kicker={t('Once: {n}/11 · Media {rating}', { n: picks.length, rating: rating || '–' })} onBack={() => go('juegos')} wide>
        <HelpButton />
      </GameHero>

      {picks.length === 0 && !squad && (
        <div className="mb-4">
          <Segmented
            label={t('Formación')}
            value={formation}
            onChange={setFormation}
            options={FORMATION_NAMES.map((f) => ({ id: f, label: f }))}
          />
        </div>
      )}

      <div className="grid gap-4 pc:grid-cols-2">
        <TacticalPitch formation={formation} nodes={nodes} />

        <div>
          {!complete && !squad && (
            <div className="card flex flex-col items-center p-8 text-center">
              <motion.span
                key={picks.length}
                initial={{ rotate: -180, scale: 0.5 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={spring}
                className="text-volt"
              >
                <Dice5 {...ICON} size={72} />
              </motion.span>
              <p className="my-4 text-sm text-muted">{t('El dado elige una selección de un Mundial. Fichas a uno y vuelves a tirar.')}</p>
              <Button onClick={roll}>{t('Tirar el dado')}</Button>
            </div>
          )}

          {!complete && squad && (
            <div className="card p-4">
              <div className="flex items-center gap-3">
                <Flag nation={squad.nation} size={52} />
                <div className="flex-1">
                  <p className="display text-3xl uppercase">{countryName(squad.nation)} {squad.year}</p>
                  <p className="text-xs text-muted">{t('Elige un jugador')}</p>
                </div>
                <Button variant="ghost" disabled={rerolls === 0} onClick={reroll} className="!px-3">
                  <RotateCcw {...ICON} size={16} /> {rerolls}
                  <span className="sr-only">{t('cambios de dado')}</span>
                </Button>
              </div>
              <Stagger key={squad.id} className="mt-3 space-y-1.5">
                {squad.players.map((p) => {
                  const ok = canPick(formation, lineup, p);
                  return (
                    <Item key={p.name}>
                      <motion.button
                        type="button"
                        disabled={!ok}
                        onClick={() => pick(p)}
                        className="shine flex min-h-11 w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 text-left disabled:opacity-30"
                      >
                        <span className="w-9 text-[11px] font-extrabold text-muted">{t(p.role)}</span>
                        {faces.has(normalize(p.name)) && <PlayerPortrait player={faces.get(normalize(p.name))!} size={40} bare />}
                        <span className="flex-1 truncate text-sm font-bold">{p.name}</span>
                        <span className="display text-xl text-volt">{p.rating}</span>
                      </motion.button>
                    </Item>
                  );
                })}
              </Stagger>
            </div>
          )}

          {complete && !run && (
            <div className="card flex flex-col items-center p-8 text-center">
              <p className="display text-7xl text-volt"><CountUp value={rating} /></p>
              <p className="text-sm text-muted">{t('Media de tu once')}</p>
              <Button className="mt-5" onClick={() => setRun(simulateRun(rating))}>
                <Swords {...ICON} size={18} /> {t('Jugar los 7 partidos')}
              </Button>
              <Button variant="ghost" className="mt-2" onClick={reset}>{t('Empezar otra vez')}</Button>
            </div>
          )}

          {run && (
            <div className="space-y-2">
              <div className="card p-4 text-center">
                <p className={`display text-6xl ${finished && wins === 7 ? 'text-gold' : ''}`}>
                  <CountUp value={wins} /> {t('de 7')}
                </p>
                {finished && (
                  <p className="mt-1 flex items-center justify-center gap-2 text-sm text-muted">
                    {wins === 7 && <Trophy {...ICON} size={18} className="text-gold" />}
                    {wins === 7 ? t('Pleno. Equipo de leyenda.') : wins >= 5 ? t('Muy cerca del pleno.') : t('Toca volver a tirar el dado.')}
                  </p>
                )}
              </div>
              {run.slice(0, shown).map((m, i) => (
                <motion.div
                  key={m.rival.id}
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={spring}
                  className="card flex items-center gap-3 p-3"
                >
                  <span className="display w-5 text-xl text-faint">{i + 1}</span>
                  <Flag nation={m.rival.nation} size={32} />
                  <span className="flex-1 truncate text-sm font-bold">{countryName(m.rival.nation)} {m.rival.year}</span>
                  {m.penalties && <span className="text-[10px] font-bold text-muted">{t('PEN.')}</span>}
                  <span className={`display text-2xl ${m.won ? 'text-volt' : 'text-crimson'}`}>
                    {m.score[0]}-{m.score[1]}
                  </span>
                </motion.div>
              ))}
              {finished && (
                <ResultCard
                  title={`${wins} ${t('de 7')}`}
                  good={wins >= 5}
                  stars={wins === 7 ? 3 : wins >= 5 ? 2 : wins >= 3 ? 1 : 0}
                  share={`${t('Siete de Siete')}: ${wins}/7\n${run.map((x) => (x.won ? '🟩' : '🟥')).join('')}`}
                  again={reset}
                  againLabel={t('Nueva partida')}
                />
              )}
            </div>
          )}
          <p className="mt-3 text-center text-xs text-muted">{t('Selecciones y jugadores reales; las notas son inventadas para el juego.')}</p>
        </div>
      </div>
    </>
  );
}
