/*
 * El menú del fantasy: tres puertas grandes (equipo, mercado y clasificación) con lo
 * que hay dentro de cada una, y el marcador del mánager arriba.
 */
import { motion } from 'framer-motion';
import { ArrowLeftRight, ChevronRight, Clapperboard, House, Shirt, Trophy, type LucideIcon } from 'lucide-react';
import { useContext, type CSSProperties, type ReactNode } from 'react';
import { countdown, money, type FantasyState } from '../../lib/fantasy';
import { spring } from '../../lib/core';
import { lineupAlerts } from '../../logic/play';
import { m, t } from '../../i18n';
import { CountUp, ICON } from '../ui';
import { FutMini } from './FutMini';
import { Stage } from './SquadPitch';
import { StarsContext } from './stars';

export type Section = 'equipo' | 'mercado' | 'clasificacion';

const cut = (px: number) => ({ '--cut': `${px}px` }) as CSSProperties;

function Tile({ onClick, label, className, delay, children }: {
  onClick: () => void;
  label: string;
  className: string;
  delay: number;
  children: ReactNode;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay }} className={className}>
      <button type="button" onClick={onClick} aria-label={label} className="relative block size-full rounded-2xl text-left">
        <span className="chamfer absolute inset-0 block bg-[linear-gradient(150deg,#00f58c,rgb(255_255_255/0.14)_30%,rgb(255_255_255/0.08)_70%,rgb(0_245_140/0.55))] p-px">
          <span className="chamfer relative block size-full overflow-hidden bg-[linear-gradient(160deg,#17233f,#0b1222_55%,#070b15)]" style={cut(13)}>
            {children}
          </span>
        </span>
      </button>
    </motion.div>
  );
}

/** El título de una puerta, abajo a la izquierda, con su línea de estado. */
function Title({ name, small, children }: { name: string; small?: boolean; children?: ReactNode }) {
  return (
    <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-3 pb-2.5 pt-6">
      <span className="min-w-0">
        <b className={`display block truncate pr-1.5 uppercase italic leading-none ${small ? 'text-xl pc:text-2xl' : 'text-2xl'}`}>{name}</b>
        {children}
      </span>
      <ChevronRight {...ICON} size={20} className={`shrink-0 text-volt ${small ? 'hidden pc:block' : ''}`} />
    </span>
  );
}

function Figure({ label, children, tone = '' }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0 px-1 py-2 text-center">
      <dt className="truncate text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
      <dd className={`display whitespace-nowrap text-2xl leading-none ${tone}`}>{children}</dd>
    </div>
  );
}

export function Hub({ data, me, closing, left, onOpen, onReplay }: {
  data: FantasyState;
  me: string;
  /** «Cierre J14» o el nombre que toque */
  closing: string;
  /** Milisegundos hasta ese cierre; sin ellos, la temporada ha terminado */
  left?: number;
  onOpen: (section: Section) => void;
  onReplay: () => void;
}) {
  const stars = useContext(StarsContext);

  const rank = data.standings.findIndex((s) => s.id === me);
  const mine = data.standings[rank];

  const chosen = new Set(data.lineup?.players ?? []);
  const eleven = data.squad.filter((p) => chosen.has(p.id));
  const captain = data.lineup?.captain ?? null;
  const alerts = lineupAlerts(eleven, captain, data.balance);
  const out = eleven.filter((p) => p.suspended || !p.active).length;
  const status = eleven.length < 11 ? t('{n} de 11 titulares', { n: eleven.length })
    : !captain ? t('Sin capitán: no doblas puntos')
    : out === 1 ? t('1 titular no puede jugar')
    : out ? t('{n} titulares no pueden jugar', { n: out })
    : t('Once listo');

  // En el escaparate: el capitán en medio y, a los lados, las estrellas de club o los de más puntos
  const best = [...(eleven.length >= 3 ? eleven : data.squad)].sort((a, b) =>
    Number(b.id === captain) - Number(a.id === captain) || Number(stars.has(b.id)) - Number(stars.has(a.id)) || b.points - a.points || b.value - a.value);
  const show = [best[1], best[0], best[2]];

  // Las tres mejores cartas libres de hoy, en abanico
  const free = [...data.market].sort((a, b) => b.points - a.points || b.price - a.price).slice(0, 3);
  const podium = data.standings.slice(0, 3);

  return (
    <div className="mt-3 space-y-2.5">
      <dl className="card grid grid-cols-3 divide-x divide-white/10">
        <Figure label={t('Puntos')} tone="text-volt"><CountUp value={mine?.total ?? 0} /></Figure>
        <Figure label={t('Puesto')}>{mine ? `${rank + 1}º / ${data.standings.length}` : '–'}</Figure>
        <Figure label={t('Saldo')} tone={data.balance < 0 ? 'text-crimson' : 'text-gold'}>{money(data.balance)}</Figure>
      </dl>

      <div className="grid grid-cols-2 gap-2.5 grande:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Tile onClick={() => onOpen('equipo')} label={t('Mi Equipo')} delay={0.04} className="col-span-2 h-72 grande:col-span-1 grande:row-span-2 grande:h-full grande:min-h-[26rem]">
          <Stage />
          <span className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-3 pt-2.5 text-[10px] font-extrabold uppercase tracking-widest">
            <span className="text-muted">{left === undefined ? t('Temporada') : closing}</span>
            <span className="display whitespace-nowrap text-lg normal-case tracking-normal text-volt">{left === undefined ? t('Fin') : countdown(left)}</span>
          </span>
          <span aria-hidden className="absolute inset-x-0 top-11 flex items-start justify-center grande:top-[18%]">
            {show.map((p, i) => p && (
              <span key={p.id} className={`block shrink-0 ${i === 1 ? 'z-10 w-[33%] max-w-44' : `mt-5 w-[27%] max-w-36 ${i === 0 ? '-mr-1 -rotate-6' : '-ml-1 rotate-6'}`}`}>
                <FutMini player={p} captain={p.id === captain} />
              </span>
            ))}
          </span>
          <Title name={t('Mi Equipo')}>
            <span className={`block truncate text-xs font-bold ${alerts.length ? 'text-gold' : 'text-volt'}`}>{status}</span>
          </Title>
        </Tile>

        <Tile onClick={() => onOpen('mercado')} label={t('Mercado')} delay={0.1} className="h-44 grande:h-52">
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(115deg,transparent_46%,rgb(0_245_140/0.12)_47%_62%,transparent_63%)]" />
          <span className="absolute left-3 top-2.5 z-10 [text-shadow:0_1px_6px_#000]">
            <b className="display block text-4xl leading-none text-volt">{data.market.length}</b>
            <span className="block text-[9px] font-extrabold uppercase tracking-widest text-muted">{t('Libres de hoy')}</span>
          </span>
          <span aria-hidden className="absolute inset-x-0 bottom-11 flex items-end justify-end pr-2">
            {free.map((p, i) => (
              <motion.span
                key={p.id}
                className="-ml-6 block w-[34%] max-w-24 origin-bottom drop-shadow-[0_8px_10px_rgb(0_0_0/0.7)]"
                initial={{ opacity: 0, y: 30, rotate: 0 }}
                animate={{ opacity: 1, y: i === 1 ? -8 : 0, rotate: (i - 1) * 11 }}
                transition={{ ...spring, delay: 0.2 + i * 0.1 }}
                style={{ zIndex: i === 1 ? 2 : 1 }}
              >
                <FutMini player={p} />
              </motion.span>
            ))}
          </span>
          <Title name={t('Mercado')} small>
            <span className="display block truncate text-sm text-muted">{countdown(new Date(data.closesAt).getTime() - Date.now())}</span>
          </Title>
        </Tile>

        <Tile onClick={() => onOpen('clasificacion')} label={t('Clasificación')} delay={0.16} className="h-44 grande:h-52">
          <span aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_78%_30%,rgb(255_255_255/0.14),transparent_55%)]" />
          <Trophy aria-hidden size={64} strokeWidth={1} className="absolute right-2 top-2 text-gold/40" />
          <span className="absolute left-3 top-2">
            <b className="display block text-4xl italic leading-none">{mine ? `${rank + 1}º` : '–'}</b>
          </span>
          {/* El podio: el primero en el centro y más alto */}
          <span className="absolute inset-x-2 bottom-10 flex items-end justify-center gap-1">
            {[podium[1], podium[0], podium[2]].map((s, i) => s && (
              <span key={s.id} className="flex min-w-0 flex-1 flex-col items-center">
                <span className={`w-full truncate text-center text-[10px] font-bold ${s.id === me ? 'text-volt' : 'text-muted'}`}>{s.name}</span>
                <motion.span
                  className="display grid w-full place-items-start justify-center rounded-t-lg pt-0.5 text-lg italic leading-none text-night"
                  style={{ background: ['linear-gradient(180deg,#e2e8f0,#64748b)', 'linear-gradient(180deg,#ffe08a,#b9831c)', 'linear-gradient(180deg,#e6b185,#8a5730)'][i] }}
                  initial={{ height: 0 }}
                  animate={{ height: [34, 52, 24][i] }}
                  transition={{ ...spring, delay: 0.25 + [1, 2, 0][i] * 0.14 }}
                >
                  {s.total}
                </motion.span>
              </span>
            ))}
          </span>
          <Title name={t('Clasificación')} small />
        </Tile>
      </div>

      <dl className="card flex items-center justify-between gap-3 px-3 py-2">
        <dt className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Valor de plantilla')}</dt>
        <dd className="display text-2xl">{money(data.squad.reduce((a, p) => a + p.value, 0))}</dd>
      </dl>
      {data.squad.length > 0 && (
        <button type="button" onClick={onReplay} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3 text-xs font-bold text-muted">
          <Clapperboard {...ICON} size={16} /> {t('Ver la presentación de mi plantilla')}
        </button>
      )}
    </div>
  );
}

const TABS: { id: 'menu' | Section; label: string; icon: LucideIcon }[] = [
  { id: 'menu', label: m('Inicio'), icon: House },
  { id: 'equipo', label: m('Equipo'), icon: Shirt },
  { id: 'mercado', label: m('Mercado'), icon: ArrowLeftRight },
  { id: 'clasificacion', label: m('Liga'), icon: Trophy },
];

/** La barra de la app del fantasy: se queda arriba, con tu saldo siempre a la vista. */
export function FantasyTabs({ value, onChange, balance }: { value: 'menu' | Section; onChange: (tab: 'menu' | Section) => void; balance: number }) {
  return (
    <nav aria-label={t('Secciones del fantasy')} className="sticky -top-4 z-30 -mx-4 mt-2 border-b border-white/[0.08] bg-night/[0.97] px-3 pb-2 pt-2 pc:backdrop-blur-xl pc:-top-7 pc:mx-0 pc:rounded-2xl pc:border">
      <div className="flex items-stretch gap-1">
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = id === value;
          return (
            <motion.button key={id} type="button" aria-current={on ? 'page' : undefined} onClick={() => onChange(id)} whileTap={{ scale: 0.9 }} className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-extrabold ${on ? 'text-night' : 'text-muted'}`}>
              {on && <motion.span layoutId="fantasy-tab" transition={spring} className="absolute inset-0 rounded-xl bg-volt shadow-[0_0_18px_-4px_rgb(0_245_140/0.8)]" />}
              <Icon {...ICON} size={19} className="relative" />
              <span className="relative truncate">{t(label)}</span>
            </motion.button>
          );
        })}
        <p className="flex shrink-0 flex-col justify-center rounded-xl border border-white/10 bg-white/[0.04] px-2.5 text-right leading-none">
          <span className="text-[8px] font-extrabold uppercase tracking-widest text-muted">{t('Saldo')}</span>
          <b className={`display text-lg ${balance < 0 ? 'text-crimson' : 'text-gold'}`}>{money(balance)}</b>
        </p>
      </div>
    </nav>
  );
}
