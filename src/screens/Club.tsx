/* La quinta pestaña: tu perfil, tus ligas, la clasificación general y tu colección. */
import { motion } from 'framer-motion';
import { BookOpen, Camera, ChevronRight, Flame, GalleryVerticalEnd, Palette, Settings as Gear, Shirt } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { ScreenProps } from '../App';
import { InviteCard, LeagueBar, ProfileGate } from '../components/Account';
import { KitArt, KitsSheet, useMyKit } from '../components/kits';
import { AccountCard } from '../components/Welcome';
import prime from '../data/legends-prime.json';
import { SOUND_CREDITS } from '../data/sounds';
import { Button, ICON, PageHeader, Sheet, SkeletonRows } from '../components/ui';
import { InstallCard } from '../components/InstallCard';
import { currentRound } from '../data/fixtures';
import { useOfficial } from '../data/live/useLeague';
import { t } from '../i18n';
import { useRewards } from '../lib/arcade';
import { competitionName } from '../lib/competition';
import { money } from '../lib/fantasy';
import { usePorra } from '../lib/porra';
import { useSession } from '../lib/session';
import { writeStored } from '../lib/storage';
import { fmtCoins, levelOf } from '../logic/arcade';
import { FantasyRules } from './Fantasy';
import { PorraRules } from './Porra';
import { IconCoin } from '../components/draftIcons';

const Title = ({ children }: { children: string }) => (
  <h2 className="mb-2.5 mt-7 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/80">
    <span className="h-3 w-[3px] rounded-full bg-volt shadow-[0_0_8px_rgb(0_245_140/0.7)]" />
    {children}
    <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
  </h2>
);

export function Club({ go, openSettings }: ScreenProps) {
  const [rules, setRules] = useState<'porra' | 'fantasy'>();
  const [credits, setCredits] = useState(false);
  const [kits, setKits] = useState(false);
  return (
    <>
      <PageHeader title={t('Menú')} kicker={t('Tu club')} />
      <div className="mb-3 empty:hidden"><InstallCard /></div>
      <div className="flex flex-col pc:grid pc:grid-cols-2 pc:items-start pc:gap-x-6">
        <div className="contents pc:block">
          <Profile />
          <Title>{t('Tu cuenta')}</Title>
          <AccountCard />
          <div className="order-last pc:order-none">
          <Title>{t('Más')}</Title>
          <div className="card divide-y divide-white/[0.06] overflow-hidden">
            <Row icon={GalleryVerticalEnd} tint="#f5b73b" label={t('Tu colección de cartas')} onClick={() => { writeStored('draft-pestana', 'cards'); go('draft'); }} />
            <Row icon={Palette} tint="#a855ff" label={t('Equipaciones: elige tu camiseta')} onClick={() => setKits(true)} />
            <Row icon={BookOpen} tint="#00f58c" label={t('Reglas de la porra')} onClick={() => setRules('porra')} />
            <Row icon={Shirt} tint="#3fa9f5" label={t('Reglas del fantasy')} onClick={() => setRules('fantasy')} />
            <Row icon={Gear} tint="#94a3b8" label={t('Ajustes, sonido e idioma')} onClick={() => openSettings?.()} />
            <Row icon={Camera} tint="#ff5a7a" label={t('Créditos de fotos y sonidos')} onClick={() => setCredits(true)} />
          </div>
          </div>
        </div>
        <div className="contents pc:block [&>h2:first-child]:pc:mt-0">
          <Title>{t('Tus ligas privadas')}</Title>
          <ProfileGate>
            <Leagues go={go} />
          </ProfileGate>
          <Title>{t('Clasificación general de la porra')}</Title>
          <Ranking />
        </div>
      </div>
      <PorraRules open={rules === 'porra'} onClose={() => setRules(undefined)} />
      <FantasyRules open={rules === 'fantasy'} onClose={() => setRules(undefined)} />
      <Credits open={credits} onClose={() => setCredits(false)} />
      <KitsSheet open={kits} onClose={() => setKits(false)} />
    </>
  );
}

/** Las fotos de época y las grabaciones son libres a cambio de citar a quien las hizo. */
function Credits({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Créditos de fotos y sonidos')}>
      <p className="text-xs text-muted">{t('Sonidos libres, algunos recortados y con el volumen ajustado; el recorte del chut mantiene su licencia.')}</p>
      <ul className="mb-4 mt-2 divide-y divide-white/[0.06]">
        {SOUND_CREDITS.map((sound) => (
          <li key={sound.page} className="flex items-center gap-2 py-2">
            <a href={sound.page} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold">{sound.title}</span>
              <span className="block truncate text-[11px] text-muted">{sound.author}</span>
            </a>
            <a href={sound.terms} target="_blank" rel="noreferrer" className="shrink-0 text-[11px] text-muted underline">{sound.license}</a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">{t('Fotos de leyendas de Wikimedia Commons, recortadas para las cartas. Pulsa una para ver la original.')}</p>
      <ul className="mt-3 divide-y divide-white/[0.06]">
        {Object.values(prime).map((photo) => (
          <li key={photo.page}>
            <a href={photo.page} target="_blank" rel="noreferrer" className="block py-2">
              <span className="block truncate text-[13px] font-bold">{decodeURIComponent(photo.page.split('File:')[1] ?? '').replace(/_/g, ' ')}</span>
              <span className="block truncate text-[11px] text-muted">{photo.author} · {photo.license}</span>
            </a>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Row({ icon: Icon, label, onClick, tint }: { icon: typeof Gear; label: string; onClick: () => void; tint: string }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={onClick} className="flex min-h-[3.6rem] w-full items-center gap-3 px-3.5 text-left transition-colors hover:bg-white/[0.04]">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: `linear-gradient(145deg, ${tint}40, ${tint}14)`, boxShadow: `inset 0 0 0 1px ${tint}55` }}>
        <Icon {...ICON} size={18} style={{ color: tint }} />
      </span>
      <span className="min-w-0 flex-1 text-[15px] font-bold">{label}</span>
      <ChevronRight {...ICON} size={18} className="text-faint" />
    </motion.button>
  );
}

function Profile() {
  const { session } = useSession();
  const { coins, earned, streak } = useRewards();
  const name = session?.name ?? t('Invitado');
  const [kit] = useMyKit();
  const level = levelOf(earned);
  const progress = earned % 100;
  return (
    <div className="card relative overflow-hidden p-4 pc:p-5">
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-gold/20 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-24 -left-10 size-48 rounded-full bg-volt/10 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <span className="relative grid size-[76px] shrink-0 place-items-center rounded-full p-[3px]" style={{ background: `conic-gradient(#f5b73b ${progress * 3.6}deg, rgb(255 255 255 / 0.08) 0)` }}>
          <span className="display grid size-full place-items-center rounded-full bg-[radial-gradient(circle_at_50%_30%,#1f2638,#0a0e18)] text-4xl uppercase text-gold">
            {kit.kind === 'none' ? name.charAt(0) : <KitArt kit={kit} size={48} />}
          </span>
          <span className="display absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-gold px-2 text-[13px] leading-[18px] text-night shadow-[0_2px_8px_rgb(0_0_0/0.5)]">{level}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold/90">{t('Nivel {n}', { n: level })}</span>
          <span className="display block truncate text-[2rem] leading-none">{name}</span>
          <span className="mt-2 flex items-center gap-2">
            <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <span className="block h-full rounded-full bg-gradient-to-r from-[#f5b73b] to-[#ffe08a]" style={{ width: `${progress}%` }} />
            </span>
            <span className="shrink-0 text-[11px] font-bold tabular-nums text-muted">{progress}/100</span>
          </span>
        </span>
      </div>
      <div className="relative mt-4 grid grid-cols-2 gap-2">
        <Stat value={<><IconCoin className="size-[22px] shrink-0" />{fmtCoins(coins)}</>} label={t('Monedas')} />
        <Stat value={<><Flame {...ICON} size={19} className="text-[#ff8a3d]" />{streak}</>} label={t('Días seguidos')} />
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <span className="flex flex-col items-center rounded-2xl border border-white/[0.06] bg-black/30 px-2 py-2.5">
      <span className="display flex items-center justify-center gap-1.5 text-2xl text-white">{value}</span>
      <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</span>
    </span>
  );
}

function Leagues({ go }: Pick<ScreenProps, 'go'>) {
  const { league, leagues } = useSession();
  const current = league ?? leagues[0];
  return (
    <div className="space-y-2">
      <LeagueBar />
      {current ? (
        <>
          <p className="text-xs text-muted">
            {competitionName(current.competition ?? 'esp.1')} · {t('Presupuesto')}: <b className="text-volt">{money(current.balance)}</b>
          </p>
          <InviteCard league={current} />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="ghost" onClick={() => go('porra')}>{t('La Porra')}</Button>
            <Button onClick={() => go('fantasy')}>{t('Fantasy')}</Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-muted">{t('Todavía no estás en ninguna liga. Crea una o únete con un código.')}</p>
      )}
    </div>
  );
}

function Ranking() {
  const { session } = useSession();
  const { fixtures } = useOfficial();
  const round = fixtures.length ? currentRound(fixtures, new Date()) : 0;
  const porra = usePorra(null, round, false);
  if (!session) return <p className="text-sm text-muted">{t('Elige un nombre para ver la clasificación.')}</p>;
  if (!porra.data) {
    return porra.error ? <p className="text-sm text-muted">{t('No se pudo descargar la clasificación.')}</p> : <SkeletonRows rows={4} />;
  }
  const rows = porra.data.ranking;
  const mine = rows.findIndex((r) => r.id === session.id);
  // Los diez primeros y, si no estás entre ellos, tú
  const shown = [...rows.slice(0, 10).map((r, i) => [i, r] as const), ...(mine >= 10 ? [[mine, rows[mine]] as const] : [])];
  return (
    <ol className="card divide-y divide-white/[0.06]">
      {shown.map(([i, r]) => (
        <li key={r.id} className={`flex items-center gap-3 px-4 py-2.5 ${r.id === session.id ? 'bg-volt/10' : ''}`}>
          <span className={`display w-6 text-center text-xl ${i === 0 ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
          <span className="min-w-0 flex-1 truncate font-bold">{r.name}</span>
          <span className="display text-2xl">{r.total}</span>
        </li>
      ))}
      {!rows.length && <li className="px-4 py-3 text-sm text-muted">{t('Aún no hay puntos.')}</li>}
    </ol>
  );
}
