/* Cuadrícula 3x3: un jugador de ese país que juegue en ese club. */
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button, ICON } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { countryName } from '../../i18n/countries';
import { teamById } from '../../data/teams';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate } from '../../lib/fx';
import { spring } from '../../lib/core';
import { fame, type GamePlayer } from '../../data/pools';
import { useArt } from '../../lib/fantasy';
import { fits, makeGrid } from '../../logic/arcade';
import { rich, t } from '../../i18n';

const TRIES = 12;

export function Grid({ go }: ScreenProps) {
  return (
    <GameShell title={t('Cuadrícula')} kicker={t('Club y selección')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [grid, setGrid] = useState(() => makeGrid(data.all));
  const [filled, setFilled] = useState<Record<string, GamePlayer>>({});
  const [cell, setCell] = useState<string>();
  const [tries, setTries] = useState(TRIES);
  const [message, setMessage] = useState('');
  const [solution, setSolution] = useState(false);
  const [, offerBest] = useBest('grid');
  const { award } = useRewards();
  const art = useArt();

  if (!grid) return <p className="card p-5 text-center text-sm text-muted">{t('No se pudo montar un tablero con las plantillas actuales.')}</p>;

  const count = Object.keys(filled).length;
  const over = count === 9 || tries === 0 || solution;
  const [nation, team] = cell?.split('|') ?? [];

  const pick = (p: GamePlayer) => {
    if (!cell || over) return;
    if (Object.values(filled).some((x) => x.id === p.id)) return setMessage(t('{name} ya está en el tablero.', { name: p.name }));
    setTries(tries - 1);
    if (!fits(p, nation, team)) {
      play('wrong');
      return setMessage(p.nation !== nation
        ? t('{name} no vale: no es de {country}.', { name: p.name, country: countryName(countryEs(nation)) })
        : p.legend
          ? t('{name} no vale: no ha jugado en {team}.', { name: p.name, team: teamById(team).name })
          : t('{name} no vale: no juega en {team}.', { name: p.name, team: teamById(team).name }));
    }
    setFilled({ ...filled, [cell]: p });
    setCell(undefined);
    setMessage('');
    award(15);
    celebrate(count === 8 ? 'goal' : 'correct', count === 8);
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
  const example = (n: string, club: string) => data.all.filter((p) => fits(p, n, club)).sort((a, b) => fame(b) - fame(a))[0];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{t('{n} de {total}', { n: count, total: 9 })}</span>
        <span className={tries <= 3 ? 'text-crimson' : 'text-muted'}>{t('Te quedan {n} intentos', { n: tries })}</span>
      </div>
      <div className="grid grid-cols-[64px_repeat(3,minmax(0,1fr))] gap-1.5">
        <span />
        {grid.teams.map((club) => (
          <div key={club} className="flex flex-col items-center justify-end gap-1 py-1">
            <TeamCrest team={club} size={38} />
            <span className="max-w-full truncate text-[10px] font-bold text-muted">{teamById(club).name}</span>
          </div>
        ))}
        {grid.nations.map((n) => (
          <Fragment key={n}>
            <div className="flex flex-col items-center justify-center gap-1">
              <Flag nation={countryEs(n)} size={38} />
              <span className="max-w-full truncate text-[10px] font-bold text-muted">{countryName(countryEs(n))}</span>
            </div>
            {grid.teams.map((club) => {
              const key = `${n}|${club}`;
              const player = filled[key];
              const shown = player ?? (over ? example(n, club) : undefined);
              return (
                <motion.button
                  key={key}
                  type="button"
                  disabled={over || !!player}
                  onClick={() => { setCell(key); setMessage(''); }}
                  aria-label={shown ? shown.name : t('{country} en {team}', { country: countryName(countryEs(n)), team: teamById(club).name })}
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
          <p className="text-sm">{rich('Jugador de {country} que juegue en {team}:', { country: <b>{countryName(countryEs(nation))}</b>, team: <b>{teamById(team).name}</b> })}</p>
          <PlayerSearch players={data.all} onPick={pick} />
        </>
      )}
      {!over && !cell && <p className="text-center text-sm text-muted">{t('Toca una casilla.')}</p>}
      {over ? (
        <ResultCard
          title={count === 9 ? t('¡Tablero completo!') : t('Has hecho {n} de {total}', { n: count, total: 9 })}
          good={count >= 5}
          stars={count === 9 ? 3 : count >= 6 ? 2 : count >= 3 ? 1 : 0}
          coins={count * 15}
          share={`${t('Cuadrícula 3x3')}: ${count}/9\n${grid.nations.map((n) => grid.teams.map((c) => (filled[`${n}|${c}`] ? '🟩' : '⬛')).join('')).join('\n')}`}
          again={again}
          againLabel={t('Tablero nuevo')}
        />
      ) : (
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={() => setSolution(true)}>{t('Rendirme')}</Button>
          <Button variant="ghost" className="flex-1" onClick={again}>{t('Tablero nuevo')}</Button>
        </div>
      )}
      <p className="text-center text-[11px] text-faint">
        {data.mode !== 'leyendas' && t('Cuentan las plantillas actuales y el país con el que figura cada jugador.')}
        {(data.mode === 'leyendas' || data.mode === 'todo') && ` ${t('Las leyendas cuentan con cualquiera de sus clubes.')}`}
      </p>
    </div>
  );
}
