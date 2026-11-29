/* Cuadrícula 3x3: un jugador de ese país que juegue en ese club. */
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { Button, ICON } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { teamById } from '../../data/teams';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { fits, makeGrid } from '../../logic/arcade';

const TRIES = 12;

export function Grid({ go }: ScreenProps) {
  return (
    <GameShell title="Cuadrícula" kicker="Club y selección" go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [grid, setGrid] = useState(() => makeGrid(data.all));
  const [filled, setFilled] = useState<Record<string, FPlayer>>({});
  const [cell, setCell] = useState<string>();
  const [tries, setTries] = useState(TRIES);
  const [message, setMessage] = useState('');
  const [solution, setSolution] = useState(false);
  const [, offerBest] = useBest('grid');
  const { award } = useRewards();
  const art = useArt();

  if (!grid) return <p className="card p-5 text-center text-sm text-muted">No se pudo montar un tablero con las plantillas actuales.</p>;

  const count = Object.keys(filled).length;
  const over = count === 9 || tries === 0 || solution;
  const [nation, team] = cell?.split('|') ?? [];

  const pick = (p: FPlayer) => {
    if (!cell || over) return;
    if (Object.values(filled).some((x) => x.id === p.id)) return setMessage(`${p.name} ya está en el tablero.`);
    setTries(tries - 1);
    if (!fits(p, nation, team)) {
      return setMessage(`${p.name} no vale: ${p.nation !== nation ? `no es de ${countryEs(nation)}` : `no juega en ${teamById(team).name}`}.`);
    }
    setFilled({ ...filled, [cell]: p });
    setCell(undefined);
    setMessage('');
    award(15);
    offerBest(count + 1);
  };
  const again = () => {
    setGrid(makeGrid(data.all));
    setFilled({});
    setCell(undefined);
    setTries(TRIES);
    setMessage('');
    setSolution(false);
  };
  /** Un ejemplo para cada casilla que quedó vacía. */
  const example = (n: string, t: string) => [...data.all].filter((p) => fits(p, n, t)).sort((a, b) => b.value - a.value)[0];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{count} de 9</span>
        <span className={tries <= 3 ? 'text-crimson' : 'text-muted'}>Te quedan {tries} intentos</span>
      </div>
      <div className="grid grid-cols-[64px_repeat(3,minmax(0,1fr))] gap-1.5">
        <span />
        {grid.teams.map((t) => (
          <div key={t} className="flex flex-col items-center justify-end gap-1 py-1">
            <TeamCrest team={t} size={38} />
            <span className="max-w-full truncate text-[10px] font-bold text-muted">{teamById(t).name}</span>
          </div>
        ))}
        {grid.nations.map((n) => (
          <Fragment key={n}>
            <div className="flex flex-col items-center justify-center gap-1">
              <Flag nation={countryEs(n)} size={38} />
              <span className="max-w-full truncate text-[10px] font-bold text-muted">{countryEs(n)}</span>
            </div>
            {grid.teams.map((t) => {
              const key = `${n}|${t}`;
              const player = filled[key];
              const shown = player ?? (over ? example(n, t) : undefined);
              return (
                <motion.button
                  key={key}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={over || !!player}
                  onClick={() => { setCell(key); setMessage(''); }}
                  aria-label={shown ? shown.name : `${countryEs(n)} en ${teamById(t).name}`}
                  aria-pressed={cell === key}
                  className={`card grid aspect-[4/5] place-items-center !rounded-2xl p-1 disabled:!cursor-default ${cell === key ? '!border-volt bg-volt/10' : ''} ${player ? '!border-volt/50' : ''}`}
                >
                  {shown ? (
                    <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: player ? 1 : 0.55 }} transition={spring} className="flex w-full min-w-0 flex-col items-center">
                      <PlayerPortrait player={art(shown)} size={58} bare />
                      <span className="display w-full truncate text-center text-[12px] uppercase">{shown.name}</span>
                    </motion.span>
                  ) : (
                    <Plus {...ICON} className="text-faint" />
                  )}
                </motion.button>
              );
            })}
          </Fragment>
        ))}
      </div>

      {message && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
      {!over && cell && (
        <>
          <p className="text-sm">Jugador de <b>{countryEs(nation)}</b> que juegue en <b>{teamById(team).name}</b>:</p>
          <PlayerSearch players={data.all} onPick={pick} />
        </>
      )}
      {!over && !cell && <p className="text-center text-sm text-muted">Toca una casilla.</p>}
      {over && <p className="display text-center text-3xl uppercase">{count === 9 ? '¡Tablero completo!' : `Has hecho ${count} de 9`}</p>}
      <div className="flex gap-2">
        {!over && <Button variant="ghost" className="flex-1" onClick={() => setSolution(true)}>Rendirme</Button>}
        <Button variant={over ? 'volt' : 'ghost'} className="flex-1" onClick={again}>Tablero nuevo</Button>
      </div>
      <p className="text-center text-[11px] text-faint">Cuentan las plantillas actuales y el país con el que figura cada jugador.</p>
    </div>
  );
}
