/* Las misiones del día del draft: la tarjeta con las tres metas y la tira que acompaña mientras se monta el equipo. */
import { Check, Coins, Link2, Star, Target } from 'lucide-react';
import { useState } from 'react';
import { countryEs } from '../data/countries';
import { t } from '../i18n';
import { countryName } from '../i18n/countries';
import { today } from '../lib/arcade';
import { useStored } from '../lib/storage';
import { ALL_BONUS, dailyMissions, doneOn, meets, NO_MISSIONS, valueOf, type Mission, type MissionLog, type Side } from '../logic/missions';
import { Flag } from './club';
import { ICON, Sheet } from './ui';

export const MISSIONS_KEY = 'draft-misiones';

export function useMissions() {
  const day = today();
  const [log] = useStored<MissionLog>(MISSIONS_KEY, NO_MISSIONS);
  return { missions: dailyMissions(day), done: doneOn(log, day) };
}

const text = (m: Mission) =>
  m.id === 'nation' ? t('{n} jugadores de {country} en el once', { n: m.target, country: countryName(countryEs(m.nation!)) })
    : m.id === 'chemistry' ? t('Química de {n} o más', { n: m.target })
    : t('Valoración de {n} o más', { n: m.target });

function Badge({ mission, size }: { mission: Mission; size: number }) {
  if (mission.id === 'nation') return <Flag nation={countryEs(mission.nation!)} size={size} />;
  const Icon = mission.id === 'chemistry' ? Link2 : Star;
  return <Icon {...ICON} size={size * 0.8} className={mission.id === 'chemistry' ? 'text-volt' : 'text-gold'} />;
}

/** La valoración es una media: sube y baja con cada carta, así que no se da por cumplida hasta el final */
const sure = (m: Mission, side: Side) => m.id !== 'rating' && meets(m, side);

const going = (m: Mission, side: Side) =>
  sure(m, side) ? t('¡La cumples!')
    : m.id === 'rating' ? t('Ahora mismo: {n}', { n: valueOf(m, side) })
    : t('Llevas {n} de {total}', { n: valueOf(m, side), total: m.target });

/** Las tres metas de hoy. Con `side`, además, cómo va el draft que se está montando */
export function DraftMissions({ side, className = '' }: { side?: Side; className?: string }) {
  const { missions, done } = useMissions();
  const claimed = missions.filter((m) => done.includes(m.id)).length;
  const bonus = done.includes('all');
  return (
    <section className={`card !p-3 text-left ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-gold"><Target {...ICON} size={15} />{t('Misiones de hoy')}</h2>
        <span className="display text-lg leading-none text-muted">{claimed}/{missions.length}</span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {missions.map((m) => {
          const got = done.includes(m.id);
          return (
            <li key={m.id} className={`flex items-center gap-2.5 rounded-xl border p-2 ${got ? 'border-volt/50 bg-volt/10' : 'border-white/[0.08] bg-white/[0.04]'}`}>
              <span className="grid w-8 shrink-0 place-items-center"><Badge mission={m} size={28} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold leading-snug">{text(m)}</span>
                {side && !got && <span className={`block text-[11px] font-bold tabular-nums ${meets(m, side) ? 'text-volt' : 'text-muted'}`}>{going(m, side)}</span>}
              </span>
              {got
                ? <span className="display flex shrink-0 items-center gap-1 text-base uppercase text-volt"><Check {...ICON} size={16} />{t('Cobrada')}</span>
                : <span className="display flex shrink-0 items-center gap-1 text-lg text-gold"><Coins {...ICON} size={15} />+{m.coins}</span>}
            </li>
          );
        })}
      </ul>
      <p className={`mt-2 flex items-center justify-between gap-2 text-[12px] font-bold ${bonus ? 'text-volt' : 'text-ink'}`}>
        <span>{t('Las tres en el mismo draft: premio extra')}</span>
        <span className={`display flex shrink-0 items-center gap-1 text-lg ${bonus ? 'text-volt' : 'text-gold'}`}>{bonus ? <Check {...ICON} size={16} /> : <Coins {...ICON} size={15} />}+{ALL_BONUS}</span>
      </p>
      <p className="mt-1 text-[11px] leading-snug text-muted">{t('Se cobran solas al finalizar el draft. Cada día hay otras nuevas.')}</p>
    </section>
  );
}

/** Una franja fina sobre el campo: cómo van las tres mientras se abren sobres. Al tocarla se ven enteras */
export function MissionStrip({ side }: { side: Side }) {
  const { missions, done } = useMissions();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t('Misiones de hoy')} className="relative mx-auto flex min-h-7 w-full max-w-3xl shrink-0 items-center justify-center gap-1.5 px-2 py-0.5 lg:px-4">
        <Target {...ICON} size={16} className="shrink-0 text-gold" />
        {missions.map((m) => {
          const got = done.includes(m.id);
          const ready = got || meets(m, side);
          return (
            <span key={m.id} className={`flex min-w-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-extrabold uppercase tabular-nums ${got ? 'border-volt bg-volt text-night' : ready ? 'border-volt text-volt' : 'border-white/15 bg-white/[0.05] text-ink'}`}>
              {m.id === 'nation' ? <Flag nation={countryEs(m.nation!)} size={18} /> : <span className="truncate">{m.id === 'chemistry' ? t('Química') : t('Media')}</span>}
              {/* Cumplida, un visto; si no, por dónde va */}
              <span className="shrink-0">{got || sure(m, side) ? <Check {...ICON} size={13} /> : `${valueOf(m, side)}/${m.target}`}</span>
            </span>
          );
        })}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Misiones de hoy')}>
        <DraftMissions side={side} />
      </Sheet>
    </>
  );
}
