/* Impostor: cinco comparten club o país; hay que cazar al que no. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { photoOf } from '../../data/live/portraits';
import { famous } from '../../data/pools';
import { teamById } from '../../data/teams';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { makeImpostor } from '../../logic/quiz';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';

export function Impostor({ go }: ScreenProps) {
  return (
    <GameShell title={t('El impostor')} kicker={t('Uno no encaja')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const deal = (data: ReturnType<typeof useGamePlayers>) => {
  const pool = famous(castFrom(data), 600);
  const round = makeImpostor(fresh(pool, 200)) ?? makeImpostor(pool);
  markSeen(round?.players.map((p) => p.id) ?? []);
  return round;
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [round, setRound] = useState(() => deal(data));
  const [picked, setPicked] = useState<string>();
  const [streak, setStreak] = useState(0);
  const [, offerBest] = useBest('impostor');
  const { award } = useRewards();
  const art = useArt();

  if (!round) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const { category } = round;
  const right = picked === round.impostor;
  const name = category.kind === 'club' ? teamById(category.value).name : countryName(countryEs(category.value));

  const choose = (id: string) => {
    setPicked(id);
    if (id === round.impostor) {
      setStreak(streak + 1);
      offerBest(streak + 1);
      award(15);
      celebrate('correct', (streak + 1) % 5 === 0);
    } else {
      fail();
    }
  };
  const next = () => {
    // Al fallar la racha vuelve a cero
    if (!right) setStreak(0);
    setRound(deal(data));
    setPicked(undefined);
  };

  return (
    <div className="space-y-3">
      <div className="card flex items-center gap-3 p-4">
        {category.kind === 'club' ? <TeamCrest team={category.value} size={44} /> : <Flag nation={countryEs(category.value)} size={44} />}
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-extrabold uppercase tracking-widest text-muted">
            {category.kind === 'club' ? t('Cinco han jugado aquí') : t('Cinco son de aquí')}
          </span>
          <b className="display block truncate text-2xl uppercase">{name}</b>
        </span>
        <b className="display text-2xl text-gold">{streak}</b>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {round.players.map((p, i) => {
          const tone = !picked ? 'border-white/10' : p.id === round.impostor ? 'border-crimson bg-crimson/20' : p.id === picked ? 'border-gold bg-gold/10' : 'border-volt/40 bg-volt/10';
          return (
            <motion.button
              key={p.id}
              type="button"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: i * 0.05 }}
              disabled={!!picked}
              onClick={() => choose(p.id)}
              className={`card flex min-h-32 min-w-0 flex-col items-center justify-end gap-1 !rounded-2xl p-2 ${tone}`}
            >
              {/* La camiseta delata la respuesta: con clubes la foto sale después de elegir, y sin foto no se dibuja */}
              {photoOf(p.id) && (picked || category.kind === 'nation') ? (
                <PlayerPortrait player={art(p)} size={80} bare />
              ) : (
                <span className="display grid size-20 place-items-center rounded-full bg-white/[0.07] text-3xl text-muted">{p.name.slice(0, 1)}</span>
              )}
              <span className="w-full text-center text-[11px] font-extrabold leading-tight [overflow-wrap:anywhere]">{p.name}</span>
            </motion.button>
          );
        })}
      </div>
      {picked && right ? (
        <>
          <p className="display text-center text-3xl uppercase text-volt">{t('¡Cazado!')}</p>
          <Button className="w-full" onClick={next}>{t('Siguiente')}</Button>
        </>
      ) : picked ? (
        <ResultCard
          title={t('Fallo')}
          good={false}
          stars={streak >= 10 ? 3 : streak >= 5 ? 2 : streak ? 1 : 0}
          coins={streak * 15}
          share={`${t('El impostor')}: ${t('racha {n}', { n: streak })}`}
          again={next}
        />
      ) : (
        <p className="text-center text-sm text-muted">{t('Toca al impostor.')}</p>
      )}
      <p className="text-center text-[11px] text-faint">{t('Cuentan las plantillas actuales y el país con el que figura cada jugador.')}</p>
    </div>
  );
}
