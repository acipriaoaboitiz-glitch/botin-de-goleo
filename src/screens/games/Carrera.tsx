/* Tu carrera: creas un futbolista, eliges camino y ves hasta dónde llega. */
import { motion } from 'framer-motion';
import { Shirt, Trophy as Cup } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../../App';
import { Flag, TeamCrest } from '../../components/club';
import { HelpButton, ResultCard } from '../../components/gamekit';
import { Button, CountUp, ICON, PageHeader, Segmented, SkeletonCard } from '../../components/ui';
import { COMPETITIONS, competitionByCode, LALIGA } from '../../data/competitions';
import { countryEs } from '../../data/countries';
import { loadSquads, OTHER_LEAGUES } from '../../data/pools';
import { TEAMS, teamById } from '../../data/teams';
import { useBest, useRewards } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { spring } from '../../lib/core';
import { celebrate } from '../../lib/fx';
import { money } from '../../lib/fantasy';
import { useStored } from '../../lib/storage';
import {
  advance, decide, legacy, marketValue, MOMENTS, newCareer, offers, retired, totals,
  type Career, type Club, type Moment, type Offer, type Pace, type Position, type Trophy,
} from '../../logic/career';
import { countryName } from '../../i18n/countries';
import { m, t } from '../../i18n';

/* ---------------------------------------------------------------- Clubes */

const LEVEL: Record<string, number> = { 'eng.1': 76, 'esp.1': 74, 'ita.1': 73, 'ger.1': 73, 'fra.1': 70, 'tur.1': 66, 'ksa.1': 67 };
/** Los grandes de siempre suben de nivel */
const BIG: [RegExp, number][] = [
  [/^(real madrid|barcelona|man city|manchester city|liverpool|arsenal|bayern munich|psg|internazionale)$/i, 14],
  [/^(atl[eé]tico|chelsea|man united|manchester united|juventus|ac milan|napoli|dortmund|leverkusen|tottenham)$/i, 10],
  [/^(athletic|betis|villarreal|newcastle|aston villa|as roma|lazio|atalanta|rb leipzig|marseille|as monaco|lille|lyon|galatasaray|fenerbahce|fenerbahçe|al hilal|al nassr)$/i, 6],
];

function levelOf(id: string, league: string): number {
  const name = teamById(id).name;
  const big = BIG.find(([re]) => re.test(name))?.[1] ?? 0;
  // Una pequeña diferencia fija entre los demás
  const spread = ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 11) - 7;
  return Math.min(92, LEVEL[league] + (big || spread));
}

function useClubList(): Club[] | undefined {
  const [clubs, setClubs] = useState<Club[]>();
  useEffect(() => {
    let alive = true;
    void Promise.all(OTHER_LEAGUES.map((code) => loadSquads(code).then((r) => ({ code, ids: [...new Set(r.players.map((p) => p.team))] }))))
      .then((leagues) => {
        if (!alive) return;
        const all = [{ code: LALIGA.code, ids: TEAMS.map((x) => x.id) }, ...leagues];
        setClubs(all.flatMap(({ code, ids }) => ids.map((id) => ({ id, league: code, level: levelOf(id, code) }))));
      });
    return () => {
      alive = false;
    };
  }, []);
  return clubs;
}

/* ---------------------------------------------------------------- Textos */

const NATIONS = ['Spain', 'Argentina', 'Brazil', 'France', 'England', 'Germany', 'Italy', 'Portugal', 'Netherlands', 'Belgium', 'Croatia', 'Uruguay', 'Colombia', 'Mexico', 'Morocco', 'Japan'];
const SPOTS: { id: Position; label: string; at: string }[] = [
  { id: 'DEL', label: m('Delantero'), at: 'top-[10%]' },
  { id: 'MED', label: m('Centrocampista'), at: 'top-[34%]' },
  { id: 'DEF', label: m('Defensa'), at: 'top-[58%]' },
  { id: 'POR', label: m('Portero'), at: 'top-[80%]' },
];
const CUPS: Record<Trophy, { icon: string; name: string }> = {
  liga: { icon: '🏆', name: m('Ligas') },
  copa: { icon: '🥇', name: m('Copas') },
  champions: { icon: '⭐', name: 'Champions' },
  mundial: { icon: '🌍', name: m('Mundiales') },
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
};

/* ---------------------------------------------------------------- Pantalla */

export function Carrera({ go }: ScreenProps) {
  const [career, setCareer] = useStored<Career | null>('carrera', null);
  const clubs = useClubList();
  return (
    <>
      <PageHeader title={t('Tu carrera')} kicker={t('De la cantera a la leyenda')} onBack={() => go('juegos')} right={<HelpButton />} />
      <div className="mx-auto max-w-3xl">
        {!clubs ? <SkeletonCard /> : !career ? <Create onStart={setCareer} /> : <Play career={career} clubs={clubs} onChange={setCareer} />}
      </div>
    </>
  );
}

function Create({ onStart }: { onStart: (c: Career) => void }) {
  const [name, setName] = useState('');
  const [number, setNumber] = useState(10);
  const [foot, setFoot] = useState<Career['foot']>('derecha');
  const [nation, setNation] = useState('Spain');
  const [position, setPosition] = useState<Position>('DEL');
  const [pace, setPace] = useState<Pace>('normal');
  const field = 'w-full rounded-2xl border border-white/10 bg-black/40 px-4 font-bold';
  return (
    <div className="space-y-3">
      <Segmented<Pace> label={t('Ritmo')} value={pace} onChange={setPace} options={[{ id: 'intensa', label: t('Intensa') }, { id: 'normal', label: t('Normal') }, { id: 'expres', label: t('Exprés') }]} />
      <p className="text-center text-xs text-muted">{t(pace === 'intensa' ? 'Decides cada temporada.' : pace === 'normal' ? 'Decides cada dos temporadas.' : 'Decides cada cuatro temporadas.')}</p>
      <div className="grid gap-3 grande:grid-cols-3">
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
          <div className="grid grid-cols-2 gap-1.5">
            {NATIONS.map((n) => (
              <button key={n} type="button" aria-pressed={nation === n} onClick={() => setNation(n)} className={`flex min-w-0 items-center gap-2 rounded-xl border px-2 text-xs font-bold ${nation === n ? 'border-volt bg-volt/15' : 'border-white/[0.07]'}`}>
                <Flag nation={countryEs(n)} size={24} />
                <span className="truncate">{countryName(countryEs(n))}</span>
              </button>
            ))}
          </div>
        </section>
        <section className="card relative min-h-80 overflow-hidden !bg-[#0a1d13]" style={{ backgroundImage: 'repeating-linear-gradient(#0d2417 0 40px, #0a1d13 40px 80px)' }}>
          <span aria-hidden className="absolute inset-3 rounded border border-white/15" />
          {SPOTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={position === s.id} onClick={() => setPosition(s.id)} className={`absolute left-1/2 w-40 -translate-x-1/2 rounded-full border text-sm font-extrabold ${s.at} ${position === s.id ? 'border-volt bg-volt text-night' : 'border-white/25 bg-night/70'}`}>
              {t(s.label)}
            </button>
          ))}
        </section>
      </div>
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
  });
  const [stage, setStage] = useStored<ReturnType<typeof draw> | null>('carrera-etapa', null);
  const [news, setNews] = useState('');
  const over = retired(career);
  const [, offerBest] = useBest('carrera');
  const { award } = useRewards();
  const x = totals(career);
  const score = legacy(career);
  const current = !over && stage?.age === career.age ? stage : undefined;

  useEffect(() => {
    if (!over && stage?.age !== career.age) setStage(draw(career));
  }, [career.age, over, stage?.age]);

  const choose = (offer: Offer) => {
    const next = advance(career, offer, Math.random);
    const won = next.seasons.slice(career.seasons.length).flatMap((s) => s.trophies);
    setStage(null);
    setNews(won.length ? `${t('¡Has ganado!')} ${won.map((w) => CUPS[w].icon).join(' ')}` : '');
    if (won.length) celebrate('goal', won.includes('champions') || won.includes('mundial') || won.includes('balon'));
    else play('card');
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
  const reset = () => {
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
      <section className="card p-4" style={{ backgroundImage: 'linear-gradient(135deg, rgb(245 183 59 / 0.2), transparent 60%)' }}>
        <div className="flex items-center gap-3">
          <div className="text-center">
            <p className="display text-5xl text-gold"><CountUp value={career.ovr} /></p>
            <p className="text-[10px] font-extrabold text-muted">{t('MEDIA')}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="display truncate text-3xl uppercase">{career.name} <span className="text-muted">{career.number}</span></p>
            <p className="flex items-center gap-2 text-xs text-muted">
              <Flag nation={countryEs(career.nation)} size={22} /> {t(SPOTS.find((s) => s.id === career.position)!.label)} · {t('{n} años', { n: career.age })}
            </p>
            <p className="text-xs font-bold text-volt">{money(marketValue(career.ovr, career.age))}</p>
          </div>
          {career.club && <TeamCrest team={career.club} size={52} />}
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {stat(t('Partidos'), x.games)}
          {stat(t('Goles'), x.goals)}
          {stat(t('Asist.'), x.assists)}
          {stat(t('Selección'), career.caps)}
        </div>
        <div className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-1.5">
          {!x.trophies.length && <span className="flex items-center gap-1 text-xs text-faint"><Cup {...ICON} size={14} /> {t('Vitrina vacía')}</span>}
          {(Object.keys(CUPS) as Trophy[]).map((key) => {
            const n = x.trophies.filter((w) => w === key).length;
            return n ? <span key={key} className="rounded-full bg-black/35 px-2.5 py-1 text-xs font-extrabold">{CUPS[key].icon} {n} {t(CUPS[key].name)}</span> : null;
          })}
        </div>
      </section>

      {news && <p role="status" className="rounded-2xl border border-gold/40 bg-gold/10 p-3 text-center text-sm font-extrabold text-gold">{news}</p>}

      {over ? (
        <ResultCard
          title={score >= 1500 ? t('Leyenda mundial') : score >= 900 ? t('Estrella') : score >= 450 ? t('Gran profesional') : t('Futbolista de club')}
          good={score >= 450}
          stars={score >= 1500 ? 3 : score >= 900 ? 2 : score >= 450 ? 1 : 0}
          share={`${t('Tu carrera')}: ${career.name} · ${x.goals} ⚽ ${x.assists} 🅰️ · ${x.trophies.map((w) => CUPS[w].icon).join('') || '—'} · ${score}`}
          again={reset}
          againLabel={t('Nueva carrera')}
        >
          <p className="display text-5xl text-gold"><CountUp value={score} /></p>
          <p className="text-xs text-muted">{t('Puntos de leyenda · media máxima {n} · {c} clubes', { n: x.peak, c: x.clubs })}</p>
        </ResultCard>
      ) : current?.moment ? (
        <motion.section initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="card !border-gold/50 p-4 text-center">
          <p className="display text-2xl uppercase">{t(MOMENT[current.moment.id].text)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button onClick={() => answer(true)}>{t(MOMENT[current.moment.id].risky)}</Button>
            <Button variant="ghost" onClick={() => answer(false)}>{t(MOMENT[current.moment.id].safe)}</Button>
          </div>
        </motion.section>
      ) : current ? (
        <section>
          <h3 className="mb-2 text-center text-xs font-extrabold uppercase tracking-widest text-volt">{t(OFFER[current.offers[0].kind].title)}</h3>
          <div className="grid grid-cols-3 gap-2">
            {current.offers.map((o) => (
              <motion.button key={`${o.kind}-${o.club.id}`} type="button" whileTap={{ scale: 0.95 }} onClick={() => choose(o)} className="card shine flex min-w-0 flex-col items-center gap-1.5 p-3 text-center" style={{ backgroundImage: `linear-gradient(170deg, ${teamById(o.club.id).colors[0]}55, transparent 70%)` }}>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t(OFFER[o.kind].action)}</span>
                <TeamCrest team={o.club.id} size={54} />
                <span className="display w-full truncate text-lg uppercase">{teamById(o.club.id).name}</span>
                <span className="w-full truncate text-[10px] text-muted">{competitionByCode(COMPETITIONS.some((c) => c.code === o.club.league) ? o.club.league : LALIGA.code).name}</span>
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
                  <TeamCrest team={s.club} size={22} />
                  <span className="truncate font-bold">{teamById(s.club).name}</span>
                  <span className="shrink-0">{s.trophies.map((w) => CUPS[w].icon).join('')}</span>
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
