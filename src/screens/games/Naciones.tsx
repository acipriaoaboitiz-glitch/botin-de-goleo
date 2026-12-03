import { AnimatePresence, motion } from 'framer-motion';
import { Flag, SkipForward, Timer } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from '../../App';
import { Flag as NationFlag } from '../../components/club';
import { HelpButton, ResultCard } from '../../components/gamekit';
import { countryName } from '../../i18n/countries';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { GameHero } from '../../components/arcade';
import { Button, ICON, Segmented } from '../../components/ui';
import { useClubs } from '../../data/live/store';
import { NATION_PLAYERS, withLeaguePlayers, type NationPlayer } from '../../data/nations';
import { useRewards } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { celebrate, fail } from '../../lib/fx';
import { useStored } from '../../lib/storage';
import { FORMATION_11, nationOrder, nationPlayable, openSlot, tryGuess, type Lineup } from '../../logic/game';
import { m, t } from '../../i18n';

type Pool = 'top' | 'mundo';
type Clock = '0' | '90' | '60';
type Mode = 'diario' | 'libre';
type Status = 'setup' | 'playing' | 'won' | 'lost';

const REASON = {
  desconocido: m('No está en nuestra lista. Prueba con el apellido o con otro jugador.'),
  'otro-pais': m('Ese jugador es de otro país.'),
  'sin-hueco': m('Ya no te queda hueco en su posición.'),
};

export function Naciones({ go }: { go: (r: Route) => void }) {
  const [pool, setPool] = useState<Pool>('top');
  const [clock, setClock] = useState<Clock>('0');
  const [mode, setMode] = useState<Mode>('diario');
  const [status, setStatus] = useState<Status>('setup');
  const [queue, setQueue] = useState<string[]>([]);
  const [lineup, setLineup] = useState<Lineup<NationPlayer>>({});
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [left, setLeft] = useState(0);
  const [, setBest] = useStored<number>('best-naciones', 0);
  const input = useRef<HTMLInputElement>(null);
  const clubs = useClubs().data;
  // Además de las leyendas, valen los jugadores que hoy juegan en La Liga
  const players = useMemo(() => withLeaguePlayers(Object.values(clubs ?? {}).flatMap((c) => c.squad)), [clubs]);

  const placed = Object.values(lineup).filter(Boolean).length;
  const nation = queue[0];
  const timed = clock !== '0';

  useEffect(() => {
    if (status !== 'playing' || !timed) return;
    if (left <= 0) {
      setStatus('lost');
      setMessage(t('Se acabó el tiempo.'));
      return;
    }
    const timer = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [status, left, timed]);

  const { award } = useRewards();
  useEffect(() => {
    if (status !== 'won' && status !== 'lost') return;
    setBest((b) => Math.max(b, placed));
    if (placed) award(placed * 5);
    if (status === 'won') celebrate('goal', true);
    else fail();
    // Solo al terminar la partida
  }, [status]);

  const start = () => {
    const today = new Date().toLocaleDateString('sv-SE');
    setQueue(nationOrder(mode === 'diario' ? `${today}-${pool}` : null, pool === 'top'));
    setLineup({});
    setQuery('');
    setMessage('');
    setLeft(Number(clock));
    setStatus('playing');
  };

  const submit = () => {
    const result = tryGuess(query, nation, lineup, players);
    if (!result.ok) {
      fail();
      setMessage(t(REASON[result.reason]));
      return;
    }
    const next = { ...lineup, [result.slot.id]: result.player };
    const rest = queue.slice(1);
    if (rest.length) celebrate('correct');
    setLineup(next);
    setQueue(rest);
    setQuery('');
    setMessage(t('Dentro: {name}', { name: result.player.name }));
    if (!rest.length) setStatus('won');
    else if (!rest.some((n) => nationPlayable(n, next))) {
      setStatus('lost');
      setMessage(t('No queda ningún país que encaje en los huecos libres.'));
    }
    input.current?.focus();
  };

  const skip = () => {
    setQueue((q) => [...q.slice(1), q[0]]);
    setQuery('');
    setMessage('');
  };

  const nodes: Record<string, PitchNode | undefined> = {};
  for (const [slot, p] of Object.entries(lineup)) if (p) nodes[slot] = { name: p.name };

  const example = (country: string) =>
    NATION_PLAYERS.find((p) => p.nation === country && openSlot(FORMATION_11, lineup, p.role))?.name ?? t('sin hueco');

  return (
    <>
      <GameHero title={t('Once Naciones')} kicker={status === 'setup' ? t('11 países, 11 jugadores') : t('{n}/11 en el campo', { n: placed })} onBack={() => go('juegos')} wide>
        {status === 'playing' && timed ? (
          <p role="timer" className={`display flex items-center gap-1.5 text-3xl ${left <= 10 ? 'text-crimson' : 'text-volt'}`}>
            <Timer {...ICON} size={22} /> {left}
          </p>
        ) : <HelpButton />}
      </GameHero>

      {status === 'setup' ? (
        <div className="card mx-auto max-w-md space-y-4 p-5">
          <p className="text-sm text-muted">
            {/* Que «4-3-3» no se parta entre dos líneas */}
            {t('Saldrán 11 países uno a uno. Escribe un jugador de cada uno hasta completar un 4-3-3.').replace('4-3-3', '4-⁠3-⁠3')}
          </p>
          <Segmented<Mode> label={t('Partida')} value={mode} onChange={setMode} options={[{ id: 'diario', label: t('Reto del día') }, { id: 'libre', label: t('Libre') }]} />
          <Segmented<Pool> label={t('Países')} value={pool} onChange={setPool} options={[{ id: 'top', label: t('Potencias') }, { id: 'mundo', label: t('Todo el mundo') }]} />
          <Segmented<Clock> label={t('Reloj')} value={clock} onChange={setClock} options={[{ id: '0', label: t('Sin reloj') }, { id: '90', label: '90 s' }, { id: '60', label: '60 s' }]} />
          <Button className="w-full" onClick={start}>{t('Empezar')}</Button>
        </div>
      ) : (
        <div className="grid gap-4 pc:grid-cols-2">
          <div className="order-2 pc:order-1">
            <TacticalPitch formation={FORMATION_11} nodes={nodes} />
          </div>
          <div className="order-1 space-y-3 pc:order-2">
            {status === 'playing' && (
              <div className="card p-5 text-center">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Un jugador de')}</p>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={nation}
                    initial={{ opacity: 0, y: 16, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -12, transition: { duration: 0.1 } }}
                    transition={spring}
                    className="flex flex-col items-center gap-2 py-2"
                  >
                    <NationFlag nation={nation} size={86} />
                    <p className="display text-5xl uppercase text-volt">{countryName(nation)}</p>
                  </motion.div>
                </AnimatePresence>
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submit();
                  }}
                >
                  <input
                    ref={input}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('Nombre o apellido')}
                    aria-label={t('Jugador de {country}', { country: countryName(nation) })}
                    autoComplete="off"
                    autoFocus
                    className="min-h-11 min-w-0 flex-1 rounded-2xl border border-white/[0.1] bg-black/40 px-4"
                  />
                  <Button type="submit" disabled={query.trim().length < 3}>{t('Fichar')}</Button>
                </form>
                <div className="mt-2 flex gap-2">
                  <Button variant="ghost" className="flex-1" disabled={queue.length < 2} onClick={skip}>
                    <SkipForward {...ICON} size={16} /> {t('Luego')}
                  </Button>
                  <Button variant="danger" className="flex-1" onClick={() => { setStatus('lost'); setMessage(t('Bandera blanca.')); }}>
                    <Flag {...ICON} size={16} /> {t('Rendirse')}
                  </Button>
                </div>
              </div>
            )}

            <p aria-live="polite" className="min-h-5 text-center text-sm font-bold text-muted">{message}</p>

            {status === 'won' && (
              <ResultCard
                title={t('Once completo')}
                good
                stars={3}
                share={`${t('Once Naciones')}: 11/11\n${'🟩'.repeat(11)}`}
                again={() => setStatus('setup')}
                againLabel={t('Otra partida')}
              />
            )}

            {status === 'lost' && (
              <ResultCard
                title={t('{n} de {total}', { n: placed, total: 11 })}
                good={false}
                stars={placed >= 8 ? 2 : placed >= 4 ? 1 : 0}
                share={`${t('Once Naciones')}: ${placed}/11\n${'🟩'.repeat(placed)}${'⬛'.repeat(11 - placed)}`}
                again={() => setStatus('setup')}
                againLabel={t('Otra partida')}
              >
                <div className="relative mt-3 text-left">
                  <p className="text-xs text-muted">{t('Podías haber puesto')}:</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {queue.map((n) => (
                      <li key={n} className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-2 text-muted"><NationFlag nation={n} size={22} />{countryName(n)}</span>
                        <span className="text-right font-bold">{example(n)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </ResultCard>
            )}
          </div>
        </div>
      )}
    </>
  );
}
