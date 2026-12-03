/* Trayectoria: por los clubes en los que jugó, adivina la leyenda. */
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import type { GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';

const TRIES = 3;

export function Trayectoria({ go }: ScreenProps) {
  return (
    <GameShell title={t('Trayectoria')} kicker={t('Los clubes de una leyenda')} go={go} only="leyendas">
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const draw = (pool: GamePlayer[], not?: string) => {
  const options = fresh(pool.filter((p) => p.id !== not), 15);
  return options[Math.floor(Math.random() * options.length)];
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const pool = data.all.filter((p) => (p.legend?.clubs.length ?? 0) >= 2);
  const [target, setTarget] = useState(() => draw(pool));
  const [wrong, setWrong] = useState<string[]>([]);
  const [won, setWon] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [streak, setStreak] = useState(0);
  const [, offerBest] = useBest('trayectoria');
  const { award } = useRewards();
  const art = useArt();
  useEffect(() => markSeen([target?.id]), [target?.id]);

  if (!target) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const over = won || gaveUp || wrong.length >= TRIES;
  const coins = won ? 60 - wrong.length * 15 : 0;
  const guess = (p: { id: string; name: string }) => {
    if (over) return;
    if (p.id === target.id) {
      setWon(true);
      setStreak(streak + 1);
      offerBest(streak + 1);
      award(60 - wrong.length * 15);
      celebrate('goal', true);
    } else {
      fail();
      setWrong([...wrong, p.name]);
      if (wrong.length + 1 >= TRIES) setStreak(0);
    }
  };
  const next = () => {
    setTarget(draw(pool, target.id));
    setWrong([]);
    setWon(false);
    setGaveUp(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-muted">{t('Fallos que te quedan: {n}', { n: TRIES - wrong.length })}</span>
        <span className="text-gold">{t('Racha')}: {streak}</span>
      </div>
      <ol className="grid grid-cols-3 gap-2">
        {target.legend!.clubs.map((club, i) => (
          <motion.li key={`${target.id}-${club}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...spring, delay: i * 0.08 }} className="card flex min-w-0 flex-col items-center gap-1 p-2">
            <b className="display text-3xl text-volt">{i + 1}</b>
            <span className="line-clamp-2 w-full text-balance text-center text-[11px] font-bold leading-tight">{teamById(club).name}</span>
          </motion.li>
        ))}
      </ol>
      {/* Con cada fallo, una pista más */}
      {wrong.length > 0 && target.nation && !over && (
        <p className="flex items-center justify-center gap-2 text-sm font-bold">
          <Flag nation={countryEs(target.nation)} size={30} /> {countryName(countryEs(target.nation))}
          {wrong.length > 1 && <span className="text-muted">· {t(target.position)}</span>}
        </p>
      )}
      {wrong.length > 0 && <p className="text-center text-xs text-crimson">{wrong.join(' · ')}</p>}
      {over ? (
        <ResultCard
          title={target.name}
          good={won}
          stars={won ? 3 - wrong.length : 0}
          coins={coins}
          share={`${t('Trayectoria')}: ${won ? `${wrong.length + 1}/${TRIES}` : `X/${TRIES}`} · ${t('racha {n}', { n: streak })}`}
          again={next}
        >
          <span className="mx-auto block w-fit"><PlayerPortrait player={art(target)} size={110} bare /></span>
        </ResultCard>
      ) : (
        <>
          <PlayerSearch players={pool} onPick={guess} placeholder={t('¿Quién crees que es?')} hideClub />
          <Button variant="ghost" className="w-full" onClick={() => { setGaveUp(true); setStreak(0); }}>{t('Rendirme')}</Button>
        </>
      )}
      <p className="text-center text-[11px] text-faint">{t('Clubes ordenados de más a menos partidos, según la Wikipedia.')}</p>
    </div>
  );
}
