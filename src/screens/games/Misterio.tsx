/* ¿Quién es el jugador? La foto se aclara y salen pistas con cada fallo. */
import { motion } from 'framer-motion';
import { Check, Lock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { ICON, Segmented } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { countryName } from '../../i18n/countries';
import { photoOf, primeOf, shotOf } from '../../data/live/portraits';
import { useCutPhoto } from '../../lib/cutout';
import { headCrop } from '../../logic/crop';
import { competitionByCode } from '../../data/competitions';
import { famous, groupOf, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate } from '../../lib/fx';
import { shuffle, spring, type Rng } from '../../lib/core';
import { useRound } from '../../lib/round';
import { useArt } from '../../lib/fantasy';
import { useStored } from '../../lib/storage';
import { fmtCoins, mysteryCoins, MYSTERY_TRIES, paid, PIXELS } from '../../logic/arcade';
import { t } from '../../i18n';

export function Misterio({ go }: ScreenProps) {
  return (
    <GameShell title={t('¿Quién es?')} kicker={t('Jugador misterioso')} go={go}>
      {(data) => <Pick data={data} />}
    </GameShell>
  );
}

function Pick({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [kind, setKind] = useState<'diario' | 'libre'>('diario');
  return (
    <div className="space-y-3">
      <Segmented<'diario' | 'libre'> label={t('Partida')} value={kind} onChange={setKind} options={[{ id: 'diario', label: t('Reto del día') }, { id: 'libre', label: t('Libre') }]} />
      <Play key={kind} data={data} daily={kind === 'diario'} />
    </div>
  );
}

function Play({ data, daily }: { data: ReturnType<typeof useGamePlayers>; daily: boolean }) {
  // Solo conocidos, con cara y país
  const pool = famous(data.faces.filter((p) => p.nation && p.played > 0), 420);
  // El reto del día sale igual para todos; en libre, además, sin repetir
  const draw = (rng: Rng, not: string[]) => shuffle((daily ? pool : fresh(pool)).map((p) => p.id).sort(), rng).find((id) => !not.includes(id)) ?? '';
  const round = useRound(`misterio-${data.mode}`, daily, draw, (id) => data.all.some((p) => p.id === id));
  const target = data.all.find((p) => p.id === round.target);
  const guesses = round.guesses.flatMap((id) => data.all.find((p) => p.id === id) ?? []);
  useEffect(() => {
    if (!daily) markSeen([round.target]);
  }, [round.target, daily]);
  const [run, setRun] = useStored<number>('run-misterio', 0);
  const [, offerBest] = useBest('misterio');
  const { award } = useRewards();
  const art = useArt();

  if (!target) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const won = guesses.some((g) => g.id === target.id);
  const over = won || guesses.length >= MYSTERY_TRIES;
  const step = Math.min(guesses.length, MYSTERY_TRIES - 1);

  const guess = (p: GamePlayer) => {
    if (over || guesses.some((g) => g.id === p.id)) return;
    const next = [...guesses, p];
    round.guess(p.id);
    if (p.id === target.id) {
      award(mysteryCoins(next.length));
      setRun(run + 1);
      offerBest(run + 1);
      celebrate('correct', true);
    } else {
      play(next.length >= MYSTERY_TRIES ? 'wrong' : 'card');
      if (next.length >= MYSTERY_TRIES) setRun(0);
    }
  };
  const again = () => {
    play('card');
    round.next();
  };

  const clues = [
    { label: t('Liga'), value: <span className="display text-xl">{target.legend ? t('Leyenda') : competitionByCode(groupOf(target)).name}</span> },
    { label: t('Nacionalidad'), value: <span className="flex items-center justify-center gap-1.5"><Flag nation={countryEs(target.nation!)} size={26} /><b className="text-xs">{countryName(countryEs(target.nation!))}</b></span> },
    { label: t('Posición'), value: <span className="display text-2xl">{t(target.position)}</span> },
    {
      label: t('Club'),
      // De una leyenda, los tres clubes en los que más jugó
      value: target.legend
        ? <b className="text-balance text-xs leading-tight">{target.legend.clubs.slice(0, 3).map((id) => teamById(id).name).join(' · ')}</b>
        : <span className="flex items-center justify-center gap-1.5"><TeamCrest team={target.team} size={28} /><b className="truncate text-xs">{teamById(target.team).name}</b></span>,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="card flex flex-col items-center p-4">
        {over ? (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="flex flex-col items-center">
            <PlayerPortrait player={art(target)} size={200} />
            <p className="display mt-1 text-3xl uppercase">{target.name}</p>
          </motion.div>
        ) : (
          <>
            <Pixelated url={photoOf(target.id) ?? ''} id={target.id} cells={PIXELS[step]} dark={step === 0} onError={round.skip} />
            <p className="mt-2 text-xs font-bold text-muted">{t('Intento {n} de {total}', { n: guesses.length + 1, total: MYSTERY_TRIES })}</p>
          </>
        )}
      </div>

      {over && (
        <ResultCard
          title={won ? t('¡Es él! +{n} monedas', { n: fmtCoins(paid(mysteryCoins(guesses.length))) }) : t('Se te escapó')}
          good={won}
          stars={won ? (guesses.length <= 2 ? 3 : guesses.length <= 4 ? 2 : 1) : 0}
          share={`${t('¿Quién es?')} ${daily ? new Date().toLocaleDateString() : ''}: ${won ? guesses.length : 'X'}/${MYSTERY_TRIES}\n${guesses.map((g) => (g.id === target.id ? '🟩' : '🟥')).join('')}`}
          again={daily ? undefined : again}
          againLabel={t('Otro jugador')}
        />
      )}

      <ul className="grid grid-cols-2 gap-2">
        {clues.map((c, i) => {
          const open = over || guesses.length >= i;
          return (
            <li key={c.label} className="card flex min-h-[68px] flex-col items-center justify-center gap-1 p-2 text-center">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{c.label}</span>
              {open ? c.value : <Lock {...ICON} size={18} className="text-faint" />}
            </li>
          );
        })}
      </ul>

      {!over && <PlayerSearch players={data.all} onPick={guess} placeholder={t('¿Quién crees que es?')} />}

      <ul className="space-y-1.5">
        {guesses.map((g) => (
          <li key={g.id} className="flex items-center gap-2 rounded-2xl bg-white/[0.04] p-2">
            <PlayerPortrait player={art(g)} size={40} bare />
            <span className="display min-w-0 flex-1 truncate text-lg">{g.name}</span>
            {g.id === target.id ? (
              <Check {...ICON} className="text-volt" />
            ) : (
              <span className="flex gap-1 text-[10px] font-extrabold">
                {[[t('País'), g.nation === target.nation], [t('Puesto'), g.position === target.position], [t('Club'), g.team === target.team]].map(([label, ok]) => (
                  <span key={String(label)} className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.5 ${ok ? 'bg-volt text-night' : 'bg-white/[0.06] text-muted'}`}>
                    {ok ? <Check size={10} /> : <X size={10} />}{label}
                  </span>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * La cabeza del jugador con pocos cuadros. Se dibuja en un lienzo pequeño y se
 * amplía sin suavizar; nunca se leen sus píxeles.
 */
function Pixelated({ url, id, cells, dark, onError }: { url: string; id: string; cells: number; dark: boolean; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement>();
  const sportsdb = url.includes('thesportsdb');
  const src = useCutPhoto(url || undefined, onError);

  useEffect(() => {
    setImage(undefined);
    // Mientras se le quita el fondo no hay nada que pintar
    if (url && !src) return;
    const next = new Image();
    next.referrerPolicy = 'no-referrer';
    next.onload = () => setImage(next);
    next.onerror = onError;
    next.src = sportsdb ? `${url}/medium` : (src ?? '');
    return () => {
      next.onload = null;
      next.onerror = null;
    };
  }, [url, src]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context || !image) return;
    context.clearRect(0, 0, cells, cells);
    // La cabeza apuntada solo vale para la foto en la que se midió
    const shot = [shotOf(id), primeOf(id)].find((s) => s?.src === url);
    if (shot) {
      const box = headCrop(shot);
      const h = image.height;
      context.drawImage(image, box.x * h, box.y * h, box.side * h, box.side * h, 0, 0, cells, cells);
      return;
    }
    // Los recortes llegan de cintura para arriba: se encuadra la cabeza
    const side = sportsdb ? image.width * 0.625 : Math.min(image.width, image.height);
    context.drawImage(image, (image.width - side) / 2, 0, side, side, 0, 0, cells, cells);
  }, [image, cells, sportsdb, id, url]);

  return (
    <canvas
      ref={canvas}
      width={cells}
      height={cells}
      role="img"
      aria-label={t('Foto pixelada del jugador misterioso')}
      className="size-52 [image-rendering:pixelated] [mask-image:linear-gradient(to_bottom,black_75%,transparent_100%)]"
      style={{ filter: dark ? 'brightness(0) invert(0.35)' : undefined }}
    />
  );
}
