/* La quinta pestaña: tu perfil, tus ligas, la clasificación general y tu colección. */
import { motion } from 'framer-motion';
import { BookOpen, Camera, ChevronRight, Flame, GalleryVerticalEnd, Palette, Settings as Gear, Shirt } from 'lucide-react';
import { useState } from 'react';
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
  <h2 className="mb-2 mt-6 text-[11px] font-extrabold uppercase tracking-widest text-volt">{children}</h2>
);

export function Club({ go, openSettings }: ScreenProps) {
  const [rules, setRules] = useState<'porra' | 'fantasy'>();
  const [credits, setCredits] = useState(false);
  const [kits, setKits] = useState(false);
  return (
    <>
      <PageHeader title={t('Menú')} kicker={t('Tu club')} />
      <div className="mb-3 empty:hidden"><InstallCard /></div>
      <Profile />

      <Title>{t('Tu cuenta')}</Title>
      <AccountCard />

      <Title>{t('Tus ligas privadas')}</Title>
      <ProfileGate>
        <Leagues go={go} />
      </ProfileGate>

      <Title>{t('Clasificación general de la porra')}</Title>
      <Ranking />

      <Title>{t('Más')}</Title>
      <div className="space-y-2">
        <Row icon={GalleryVerticalEnd} label={t('Tu colección de cartas')} onClick={() => { writeStored('draft-pestana', 'cards'); go('draft'); }} />
        <Row icon={Palette} label={t('Equipaciones: elige tu camiseta')} onClick={() => setKits(true)} />
        <Row icon={BookOpen} label={t('Reglas de la porra')} onClick={() => setRules('porra')} />
        <Row icon={Shirt} label={t('Reglas del fantasy')} onClick={() => setRules('fantasy')} />
        <Row icon={Gear} label={t('Ajustes, sonido e idioma')} onClick={() => openSettings?.()} />
        <Row icon={Camera} label={t('Créditos de fotos y sonidos')} onClick={() => setCredits(true)} />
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

function Row({ icon: Icon, label, onClick }: { icon: typeof Gear; label: string; onClick: () => void }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onClick} className="card flex min-h-14 w-full items-center gap-3 px-4 text-left">
      <Icon {...ICON} className="shrink-0 text-volt" />
      <span className="min-w-0 flex-1 font-bold">{label}</span>
      <ChevronRight {...ICON} size={18} className="text-muted" />
    </motion.button>
  );
}

function Profile() {
  const { session } = useSession();
  const { coins, earned, streak } = useRewards();
  const name = session?.name ?? t('Invitado');
  const [kit] = useMyKit();
  return (
    <div className="card p-4" style={{ backgroundImage: 'linear-gradient(160deg, rgb(245 183 59 / 0.2), transparent 55%)' }}>
      <div className="flex items-center gap-3">
        <span className="display grid size-16 shrink-0 place-items-center rounded-full border-2 border-gold/60 bg-night text-4xl uppercase text-gold">
          {kit.kind === 'none' ? name.charAt(0) : <KitArt kit={kit} size={50} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="display block truncate text-3xl">{name}</span>
          <span className="text-xs font-bold text-muted">{t('Nivel {n}', { n: levelOf(earned) })}</span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-gold" style={{ width: `${earned % 100}%` }} />
          </span>
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-center">
        <span className="rounded-2xl bg-black/30 p-2">
          <span className="display flex items-center justify-center gap-1 text-2xl text-gold"><IconCoin className="size-[22px] shrink-0" />{fmtCoins(coins)}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Monedas')}</span>
        </span>
        <span className="rounded-2xl bg-black/30 p-2">
          <span className="display flex items-center justify-center gap-1 text-2xl text-gold"><Flame {...ICON} size={18} />{streak}</span>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Días seguidos')}</span>
        </span>
      </div>
    </div>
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
