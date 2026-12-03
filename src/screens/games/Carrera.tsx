/* Tu carrera: creas un futbolista, eliges camino y ves hasta dónde llega. */
import { motion } from 'framer-motion';
import { Shirt, Trophy as Cup } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../../App';
import { actionOf, KeyMatch, OvrChart, SeasonReel, tierOfOvr } from '../../components/career';
import { HelpButton, ResultCard } from '../../components/gamekit';
import { GameHero } from '../../components/arcade';
import { Button, CountUp, ICON, Segmented } from '../../components/ui';
import { REAL_ART } from '../../config';
import { realTrophy, TrophyArt } from '../../data/careerTrophies';
import { CLUBS, clubById, COUNTRY_CODES, countryLabel, flagOf, MAIN_COUNT } from '../../data/careerWorld';
import { useBest, useRewards } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { normalize, spring } from '../../lib/core';

import { money } from '../../lib/fantasy';
import { useStored } from '../../lib/storage';
import {
  advance, decide, keyTrophy, legacy, marketValue, MOMENTS, newCareer, offers, playKeyMatch, retired, totals,
  type Career, type Club, type Moment, type Offer, type Pace, type Position, type Trophy,
} from '../../logic/career';
import { currentLang, m, t } from '../../i18n';

/* ---------------------------------------------------------------- Textos */

const SPOTS: { id: Position; label: string; x: number; y: number }[] = [
  { id: 'EI', label: m('Extremo izquierdo'), x: 16, y: 14 }, { id: 'DC', label: m('Delantero centro'), x: 50, y: 8 }, { id: 'ED', label: m('Extremo derecho'), x: 84, y: 14 },
  { id: 'MCO', label: m('Mediapunta'), x: 50, y: 26 }, { id: 'MI', label: m('Interior izquierdo'), x: 16, y: 38 }, { id: 'MC', label: m('Mediocentro'), x: 50, y: 43 },
  { id: 'MD', label: m('Interior derecho'), x: 84, y: 38 }, { id: 'MCD', label: m('Pivote'), x: 50, y: 59 }, { id: 'LI', label: m('Lateral izquierdo'), x: 16, y: 69 },
  { id: 'DFC', label: m('Defensa central'), x: 50, y: 75 }, { id: 'LD', label: m('Lateral derecho'), x: 84, y: 69 }, { id: 'POR', label: m('Portero'), x: 50, y: 91 },
];
const CUPS: Record<Trophy, { icon: string; name: string }> = {
  liga: { icon: '🏆', name: m('Ligas') },
  copa: { icon: '🥇', name: m('Copas') },
  europa: { icon: '🥈', name: m('Copas internacionales') },
  champions: { icon: '⭐', name: m('Copas de campeones') },
  continente: { icon: '🏅', name: m('Torneos continentales') },
  mundial: { icon: '🌍', name: m('Mundiales') },
  bota: { icon: '👟', name: m('Botas de Oro') },
  balon: { icon: '🟡', name: m('Balones de Oro') },
};
const OFFER: Record<Offer['kind'], { title: string; action: string }> = {
  cantera: { title: m('Tres canteras te quieren'), action: m('Empezar en') },
  cesion: { title: m('Toca salir cedido para jugar'), action: m('Cedido a') },
  fichaje: { title: m('Mercado de fichajes'), action: m('Fichar por') },
  seguir: { title: m('Mercado de fichajes'), action: m('Seguir en') },
};
const MOMENT: Record<Moment['id'], { text: string; risky: string; safe: string; good: string; bad: string }> = {
  lesion: { text: m('Te lesionas antes de la final.'), risky: m('Jugar infiltrado'), safe: m('Recuperarme bien'), good: m('Partidazo: sales a hombros.'), bad: m('Recaes y pierdes ritmo.') },
  penalti: { text: m('Penalti en el último minuto.'), risky: m('Tirarlo a lo Panenka'), safe: m('Que lo tire otro'), good: m('¡Golazo! Ya eres ídolo.'), bad: m('La atrapa el portero. Meses duros.') },
  agente: { text: m('Un agente promete llevarte a lo más alto.'), risky: m('Firmar con él'), safe: m('Seguir con los míos'), good: m('Te abre puertas y creces.'), bad: m('Todo era humo.') },
  capitan: { text: m('El vestuario te propone como capitán.'), risky: m('Aceptar el brazalete'), safe: m('Aún no'), good: m('El liderazgo te hace mejor.'), bad: m('La presión te pesa.') },
  concentracion: { text: m('Puedes hacer una pretemporada extra por tu cuenta.'), risky: m('Ir a por todas'), safe: m('Entrenar como siempre'), good: m('Vuelves como un avión.'), bad: m('Te pasas de carga.') },
  posicion: { text: m('El míster quiere probarte en otra posición.'), risky: m('Reinventarme'), safe: m('Me quedo en la mía'), good: m('Has nacido para ese sitio.'), bad: m('No te encuentras en el campo.') },
  prensa: { text: m('La prensa pide que hables de tu futuro.'), risky: m('Soltarlo todo'), safe: m('Silencio'), good: m('La afición te adora.'), bad: m('Se lía una buena.') },
  dieta: { text: m('Te proponen cambiar tu alimentación y descanso.'), risky: m('Cambiar hábitos'), safe: m('Seguir igual'), good: m('Te notas más fino.'), bad: m('Te cuesta adaptarte.') },
};

/** Escudo del club; si no carga, sus iniciales sobre su color. */
function Badge({ id, size }: { id: string; size: number }) {
  const club = clubById(id);
  const [failed, setFailed] = useState('');
  if (!club || !REAL_ART || failed === id) {
    return <span className="display grid shrink-0 place-items-center rounded-full uppercase" style={{ width: size, height: size, background: club?.color ?? '#334155', fontSize: size * 0.34 }}>{club?.name.slice(0, 2)}</span>;
  }
  return <img src={club.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(id)} className="shrink-0 object-contain" style={{ width: size, height: size }} />;
}

const Pennant = ({ code, size = 24 }: { code: string; size?: number }) => (
  <img src={flagOf(code)} alt="" referrerPolicy="no-referrer" className="shrink-0 rounded-sm object-cover" style={{ width: size, height: size * 0.66 }} />
);

/* ---------------------------------------------------------------- Pantalla */

export function Carrera({ go }: ScreenProps) {
  // Clave nueva: las partidas del formato anterior no valen
  const [career, setCareer] = useStored<Career | null>('carrera2', null);
  return (
    <>
      <GameHero title={t('Tu carrera')} kicker={t('De la cantera a la leyenda')} onBack={() => go('juegos')} wide><HelpButton /></GameHero>
      <div className="game mx-auto max-w-3xl">
        {!career ? <Create onStart={setCareer} /> : <Play career={career} clubs={CLUBS} onChange={setCareer} />}
      </div>
    </>
  );
}

function Create({ onStart }: { onStart: (c: Career) => void }) {
  const [name, setName] = useState('');
  const [number, setNumber] = useState(10);
  const [foot, setFoot] = useState<Career['foot']>('derecha');
  const [nation, setNation] = useState('ES');
  const [position, setPosition] = useState<Position>('DC');
  const [query, setQuery] = useState('');
  const [more, setMore] = useState(false);
  const lang = currentLang();
  const q = normalize(query);
  const countries = COUNTRY_CODES.filter((code, i) => (q ? normalize(countryLabel(code, lang)).includes(q) : more || i < MAIN_COUNT || code === nation));
  const [pace, setPace] = useState<Pace>('normal');
  const field = 'w-full rounded-2xl border border-white/10 bg-black/40 px-4 font-bold';
  return (
    <div className="space-y-3">
      <Segmented<Pace> label={t('Ritmo')} value={pace} onChange={setPace} options={[{ id: 'intensa', label: t('Intensa') }, { id: 'normal', label: t('Normal') }, { id: 'expres', label: t('Exprés') }]} />
      <p className="text-center text-xs text-muted">{t(pace === 'intensa' ? 'Decides cada temporada.' : pace === 'normal' ? 'Decides cada dos temporadas.' : 'Decides cada tres temporadas.')}</p>
      <div className="grid gap-3 grande:grid-cols-[minmax(0,0.9fr)_minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="card flex flex-col items-center gap-3 p-4">
          <span className="relative grid size-32 place-items-center">
            <Shirt size={128} strokeWidth={0.7} className="absolute text-volt" />
            <span className="relative mt-2 text-center">
              <span className="display block max-w-20 truncate text-sm uppercase">{name || t('Apellido')}</span>
              <b className="display text-4xl">{number}</b>
            </span>
          </span>
          <input value={name} maxLength={14} onChange={(e) => setName(e.target.value)} placeholder={t('Apellido')} aria-label={t('Apellido')} className={field} />
          <input type="number" min={1} max={99} value={number} onChange={(e) => setNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} aria-label={t('Dorsal')} className={field} />
          <Segmented<Career['foot']> label={t('Pierna buena')} value={foot} onChange={setFoot} options={[{ id: 'izquierda', label: t('Zurdo') }, { id: 'derecha', label: t('Diestro') }]} />
        </section>
        <section className="card p-3">
          <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Nacionalidad')}</h3>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Buscar país')} aria-label={t('Buscar país')} className={`${field} mb-2`} />
          <div className="grid max-h-80 grid-cols-2 gap-1.5 overflow-y-auto overscroll-contain">
            {countries.map((code) => (
              <button key={code} type="button" aria-pressed={nation === code} onClick={() => setNation(code)} className={`flex min-w-0 items-center gap-2 rounded-xl border px-2 text-xs font-bold ${nation === code ? 'border-volt bg-volt/15' : 'border-white/[0.07]'}`}>
                <Pennant code={code} />
                <span className="truncate">{countryLabel(code, lang)}</span>
              </button>
            ))}
          </div>
          {!more && !q && <button type="button" onClick={() => setMore(true)} className="mt-1 w-full text-xs font-bold text-volt">{t('Ver más países')}</button>}
        </section>
        <section className="card relative min-h-96 overflow-hidden !bg-[#0a1d13]" style={{ backgroundImage: 'repeating-linear-gradient(#0d2417 0 40px, #0a1d13 40px 80px)' }}>
          <span aria-hidden className="absolute inset-3 rounded border border-white/15" />
          {SPOTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={position === s.id} aria-label={t(s.label)} title={t(s.label)} onClick={() => setPosition(s.id)} style={{ left: `${s.x}%`, top: `${s.y}%` }} className={`absolute w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border text-sm font-extrabold ${position === s.id ? 'border-volt bg-volt text-night' : 'border-white/25 bg-night/70'}`}>
              {s.id}
            </button>
          ))}
        </section>
      </div>
      <p className="text-center text-xs text-muted">{t(SPOTS.find((s) => s.id === position)!.label)} · {countryLabel(nation, lang)}</p>
      <Button className="w-full" disabled={name.trim().length < 2} onClick={() => onStart(newCareer({ name: name.trim(), number, foot, nation, position, pace }))}>{t('Empezar carrera')}</Button>
    </div>
  );
}

function Play({ career, clubs, onChange }: { career: Career; clubs: Club[]; onChange: (c: Career | null) => void }) {
  // Las ofertas y el momento se sortean una vez por etapa
  const draw = (c: Career) => ({
    age: c.age,
    offers: offers(c, clubs, Math.random),
    moment: c.seasons.length && Math.random() < 0.4 ? MOMENTS[Math.floor(Math.random() * MOMENTS.length)] : undefined,
    // Casi una de cada dos etapas trae una jugada decisiva
    final: c.seasons.length && Math.random() < 0.45 && clubs.some((x) => x.id === c.club) ? keyTrophy(c, clubs.find((x) => x.id === c.club)!, Math.random) : undefined as Trophy | undefined,
  });
  const [stage, setStage] = useStored<ReturnType<typeof draw> | null>('carrera2-etapa', null);
  const [news, setNews] = useState('');
  // Las temporadas que se están enseñando; ya están guardadas
  const [reel, setReel] = useState<number>();
  const over = retired(career);
  const [, offerBest] = useBest('carrera');
  const { award } = useRewards();
  const x = totals(career);
  const score = legacy(career);
  const current = !over && stage?.age === career.age ? stage : undefined;

  useEffect(() => {
    if (!over && stage?.age !== career.age) setStage(draw(career));
  }, [career.age, over, stage?.age]);

  /** El nombre real del torneo: por la liga y el país del club, o por tu selección. */
  const cupName = (key: Trophy, club = career.club) => realTrophy(key, club, career.nation).name ?? t(CUPS[key].name);
  const art = (key: Trophy, club: string, size: number) => <TrophyArt trophy={realTrophy(key, club, career.nation)} fallback={CUPS[key].icon} size={size} />;
  // La vitrina junta las que son la misma competición
  const cabinet = new Map<string, { key: Trophy; club: string; n: number }>();
  for (const s of career.seasons) {
    for (const key of s.trophies) {
      const id = realTrophy(key, s.club, career.nation).key;
      cabinet.set(id, { key, club: s.club, n: (cabinet.get(id)?.n ?? 0) + 1 });
    }
  }

  const choose = (offer: Offer) => {
    const next = advance(career, offer, Math.random);
    const won = next.seasons.slice(career.seasons.length).flatMap((s) => s.trophies);
    const mine = next.seasons.at(-1)!.club;
    setStage(null);
    setNews(won.length ? `${t('¡Has ganado!')} ${won.map((w) => `${CUPS[w].icon} ${cupName(w, mine)}`).join(' · ')}` : '');
    setReel(career.seasons.length);
    onChange(next);
    if (retired(next)) {
      offerBest(legacy(next));
      award(Math.min(150, Math.round(legacy(next) / 10)));
    }
  };
  const answer = (risky: boolean) => {
    const moment = current!.moment!;
    const result = decide(career, moment, risky, Math.random);
    setStage({ ...current!, moment: undefined });
    setNews(result.good === undefined ? '' : t(result.good ? MOMENT[moment.id].good : MOMENT[moment.id].bad));
    play(result.good === false ? 'wrong' : 'correct');
    onChange(result.career);
  };
  const finishKey = (won: boolean) => {
    const trophy = current!.final!;
    setStage({ ...current!, final: undefined });
    setNews(won ? `${t('¡Has ganado!')} ${CUPS[trophy].icon} ${cupName(trophy)}` : '');
    onChange(playKeyMatch(career, trophy, won));
  };
  const reset = () => {
    setReel(undefined);
    setStage(null);
    setNews('');
    onChange(null);
  };

  const stat = (label: string, value: number) => (
    <div className="rounded-xl bg-black/30 py-1.5">
      <p className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
      <p className="display text-2xl"><CountUp value={value} /></p>
    </div>
  );

  return (
    <div className="space-y-3">
      {reel !== undefined && career.seasons.length > reel && (
        <SeasonReel
          seasons={career.seasons.slice(reel)}
          after={career.ovr}
          badge={(id) => <Badge id={id} size={56} />}
          clubName={(id) => clubById(id)?.name ?? ''}
          cupName={(trophy, club) => (
            <span className="flex items-center justify-center gap-2">
              {art(trophy, club, 64)}
              <span className="min-w-0">{cupName(trophy, club)}</span>
            </span>
          )}
          onClose={() => setReel(undefined)}
        />
      )}
      <motion.section key={tierOfOvr(career.ovr).name} initial={{ scale: 0.96 }} animate={{ scale: 1 }} transition={spring} className="card p-4" style={{ borderColor: tierOfOvr(career.ovr).color, backgroundImage: `linear-gradient(135deg, ${tierOfOvr(career.ovr).color}38, transparent 60%)` }}>
        <div className="flex items-center gap-3">
          <div className="text-center">
            <p className="display text-5xl" style={{ color: tierOfOvr(career.ovr).color }}><CountUp value={career.ovr} /></p>
            <p className="text-[10px] font-extrabold uppercase text-muted">{t(tierOfOvr(career.ovr).name)}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="display truncate text-3xl uppercase">{career.name} <span className="text-muted">{career.number}</span></p>
            <p className="flex items-center gap-2 text-xs text-muted">
              <Pennant code={career.nation} size={22} /> {career.position} · {t('{n} años', { n: career.age })}
            </p>
            <p className="text-xs font-bold text-volt">{money(marketValue(career.ovr, career.age))}</p>
          </div>
          {career.club && <Badge id={career.club} size={52} />}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {stat(t('Partidos'), x.games)}
          {stat(t('Goles'), x.goals)}
          {stat(t('Asist.'), x.assists)}
          {stat(t('Selección'), career.caps)}
        </div>
        <p className="mt-1.5 text-center text-[11px] text-muted">{t('Con la selección: {n} goles en {m} partidos', { n: career.intl, m: career.caps })}</p>
        <div className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-1.5">
          {!x.trophies.length && <span className="flex items-center gap-1 text-xs text-faint"><Cup {...ICON} size={14} /> {t('Vitrina vacía')}</span>}
          {[...cabinet].map(([id, { key, club, n }]) => (
            <motion.span key={id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="flex w-[4.6rem] flex-col items-center gap-0.5 rounded-xl bg-black/35 p-1.5 text-center">
              {art(key, club, 44)}
              <b className="display text-base text-gold">×{n}</b>
              <span className="w-full text-[9px] font-bold leading-tight [overflow-wrap:anywhere]">{cupName(key, club)}</span>
            </motion.span>
          ))}
        </div>
        {career.seasons.length > 0 && <div className="mt-2"><OvrChart seasons={career.seasons} now={career.ovr} /></div>}
      </motion.section>

      {news && <p role="status" className="rounded-2xl border border-gold/40 bg-gold/10 p-3 text-center text-sm font-extrabold text-gold">{news}</p>}

      {over ? (
        <ResultCard
          title={score >= 2000 ? t('Leyenda mundial') : score >= 1200 ? t('Estrella') : score >= 600 ? t('Gran profesional') : t('Futbolista de club')}
          good={score >= 600}
          stars={score >= 2000 ? 3 : score >= 1200 ? 2 : score >= 600 ? 1 : 0}
          share={`${t('Tu carrera')}: ${career.name} · ${x.goals} ⚽ ${x.assists} 🅰️ · ${x.trophies.map((w) => CUPS[w].icon).join('') || '—'} · ${score}`}
          again={reset}
          againLabel={t('Nueva carrera')}
        >
          <p className="display text-5xl text-gold"><CountUp value={score} /></p>
          <p className="text-xs text-muted">{t('Puntos de leyenda · media máxima {n} · {c} clubes', { n: x.peak, c: x.clubs })}</p>
        </ResultCard>
      ) : reel !== undefined ? null : current?.final ? (
        <KeyMatch key={`${career.age}-${current.final}`} action={actionOf(career.position)} title={`${t('Final')} · ${cupName(current.final)}`} onDone={finishKey} />
      ) : current?.moment ? (
        <motion.section initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="card !border-gold/50 p-4 text-center">
          <p className="display text-2xl uppercase">{t(MOMENT[current.moment.id].text)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => answer(true)} className="rounded-2xl border border-volt/50 bg-volt/10 p-3">
              <b className="block text-sm">{t(MOMENT[current.moment.id].risky)}</b>
              <span className="mt-1 block text-xs font-extrabold text-volt">+{current.moment.win} · {Math.round(current.moment.odds * 100)}%</span>
              <span className="block text-xs font-extrabold text-crimson">{current.moment.lose} · {Math.round((1 - current.moment.odds) * 100)}%</span>
            </button>
            <button type="button" onClick={() => answer(false)} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
              <b className="block text-sm">{t(MOMENT[current.moment.id].safe)}</b>
              <span className="mt-1 block text-xs text-muted">{t('Sin cambios')}</span>
            </button>
          </div>
        </motion.section>
      ) : current ? (
        <section>
          <h3 className="mb-2 text-center text-xs font-extrabold uppercase tracking-widest text-volt">{t(OFFER[current.offers[0].kind].title)}</h3>
          <div className="grid grid-cols-3 gap-2">
            {current.offers.map((o) => (
              <motion.button key={`${o.kind}-${o.club.id}`} type="button" whileTap={{ scale: 0.95 }} onClick={() => choose(o)} className="card shine flex min-w-0 flex-col items-center gap-1.5 p-3 text-center" style={{ backgroundImage: `linear-gradient(170deg, ${clubById(o.club.id)?.color}55, transparent 70%)` }}>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t(OFFER[o.kind].action)}</span>
                <Badge id={o.club.id} size={54} />
                <span className="display w-full truncate text-lg uppercase">{clubById(o.club.id)?.name}</span>
                <span className="w-full truncate text-[10px] text-muted"><span className="inline-flex items-center gap-1"><Pennant code={o.club.country} size={14} /> {clubById(o.club.id)?.leagueName}</span></span>
              </motion.button>
            ))}
          </div>
        </section>
      ) : null}

      {career.seasons.length > 0 && (
        <section className="card p-3">
          <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.5rem_2.5rem_2.5rem_2.5rem] items-center gap-x-1 gap-y-1.5 text-xs">
            {[t('Edad'), t('Club'), t('MEDIA'), t('PJ'), t('GLS'), t('AST')].map((h) => <span key={h} className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{h}</span>)}
            {[...career.seasons].reverse().map((s) => (
              <div key={s.age} className="contents">
                <b className="display text-lg">{s.age}</b>
                <span className="flex min-w-0 items-center gap-1.5">
                  <Badge id={s.club} size={22} />
                  <span className="truncate font-bold">{clubById(s.club)?.name}</span>
                  <span className="flex shrink-0 items-center">{s.trophies.map((w) => <span key={w}>{art(w, s.club, 18)}</span>)}</span>
                </span>
                <b className="text-gold">{s.ovr}</b>
                <span>{s.games}</span>
                <span>{s.goals}</span>
                <span>{s.assists}</span>
              </div>
            ))}
          </div>
        </section>
      )}
      {!over && <button type="button" onClick={reset} className="mx-auto block text-xs text-muted underline">{t('Abandonar esta carrera')}</button>}
    </div>
  );
}
