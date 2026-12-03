/* La quinta pestaña: tu perfil, tus ligas, la clasificación general y tu colección. */
import { motion } from 'framer-motion';
import { BookOpen, Camera, ChevronRight, Coins, Flame, Gift, Palette, Settings as Gear, Shirt } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../App';
import { InviteCard, LeagueBar, ProfileGate } from '../components/Account';
import { ChampionPack, usePrizes } from '../components/ChampionPack';
import { FutCard } from '../components/FutCard';
import { KitArt, KitsSheet, useMyKit } from '../components/kits';
import { LegendSheet } from '../components/LegendSheet';
import { AccountCard } from '../components/Welcome';
import prime from '../data/legends-prime.json';
import { useCardWidth } from '../lib/cardWidth';
import { Button, ICON, PageHeader, Sheet, SkeletonRows } from '../components/ui';
import { InstallCard } from '../components/InstallCard';
import { currentRound } from '../data/fixtures';
import { useOfficial } from '../data/live/useLeague';
import { loadLegends, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { useRewards } from '../lib/arcade';
import { play } from '../lib/audio';
import { useCollection } from '../lib/collection';
import { competitionName } from '../lib/competition';
import { shuffle } from '../lib/core';
import { money } from '../lib/fantasy';
import { confetti, vibrate } from '../lib/fx';
import { usePorra } from '../lib/porra';
import { useSession } from '../lib/session';
import { levelOf, PACK_PRICE } from '../logic/arcade';
import { FantasyRules } from './Fantasy';
import { PorraRules } from './Porra';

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

      <Title>{t('Colección de leyendas')}</Title>
      <Album />

      <Title>{t('Más')}</Title>
      <div className="space-y-2">
        <Row icon={Palette} label={t('Equipaciones: elige tu camiseta')} onClick={() => setKits(true)} />
        <Row icon={BookOpen} label={t('Reglas de la porra')} onClick={() => setRules('porra')} />
        <Row icon={Shirt} label={t('Reglas del fantasy')} onClick={() => setRules('fantasy')} />
        <Row icon={Gear} label={t('Ajustes, sonido e idioma')} onClick={() => openSettings?.()} />
        <Row icon={Camera} label={t('Autores de las fotos')} onClick={() => setCredits(true)} />
      </div>
      <PorraRules open={rules === 'porra'} onClose={() => setRules(undefined)} />
      <FantasyRules open={rules === 'fantasy'} onClose={() => setRules(undefined)} />
      <Credits open={credits} onClose={() => setCredits(false)} />
      <KitsSheet open={kits} onClose={() => setKits(false)} />
    </>
  );
}

/** Las fotos de época son libres a cambio de citar a quien las hizo. */
function Credits({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Autores de las fotos')}>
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
          <span className="display flex items-center justify-center gap-1 text-2xl text-gold"><Coins {...ICON} size={18} />{coins}</span>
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

function Album() {
  const { coins } = useRewards();
  const [collection, setCollection] = useCollection();
  const [legends, setLegends] = useState<GamePlayer[]>();
  const [shown, setShown] = useState<GamePlayer>();
  const [fresh, setFresh] = useState<GamePlayer>();
  const [prizes] = usePrizes();
  const [prizeOpen, setPrizeOpen] = useState(false);
  const width = useCardWidth(3, 120, 8);

  useEffect(() => {
    let alive = true;
    void loadLegends().then((r) => alive && setLegends(r.players));
    return () => {
      alive = false;
    };
  }, []);

  if (!legends) return <SkeletonRows rows={3} />;
  const owned = legends.filter((p) => collection.cards.includes(p.id));
  const left = legends.filter((p) => !collection.cards.includes(p.id));

  const open = () => {
    const card = shuffle(left)[0];
    if (!card || coins < PACK_PRICE) return;
    setCollection((c) => ({ spent: c.spent + PACK_PRICE, cards: [...c.cards, card.id] }));
    setFresh(card);
    play('card');
    vibrate([40, 60, 90]);
    confetti(['#f5b73b', '#fff1cc', '#f8fafc']);
  };

  return (
    <>
      {prizes > 0 && (
        <Button onClick={() => setPrizeOpen(true)} className="mb-3 w-full !bg-gold !text-night">
          <Gift {...ICON} size={18} /> {t('Sobres de campeón sin abrir: {n}', { n: prizes })}
        </Button>
      )}
      <ChampionPack open={prizeOpen} onClose={() => setPrizeOpen(false)} />
      <div className="card flex items-center justify-between gap-3 p-4">
        <span className="min-w-0">
          <span className="display block text-3xl">{owned.length}<span className="text-muted">/{legends.length}</span></span>
          <span className="text-xs text-muted">{t('Cada sobre cuesta {n} monedas. Gánalas en los minijuegos.', { n: PACK_PRICE })}</span>
        </span>
        <Button onClick={open} disabled={!left.length || coins < PACK_PRICE} className="shrink-0">
          <Gift {...ICON} size={18} /> {t('Abrir sobre')}
        </Button>
      </div>
      {!!owned.length && (
        <div className="mt-3 grid grid-cols-3 justify-items-center gap-2 pc:grid-cols-6">
          {owned.map((p) => (
            <motion.button key={p.id} type="button" whileTap={{ scale: 0.96 }} onClick={() => setShown(p)} className="min-w-0">
              <FutCard player={p} width={width} />
            </motion.button>
          ))}
        </div>
      )}
      <LegendSheet player={shown} onClose={() => setShown(undefined)} />
      <Sheet open={!!fresh} onClose={() => setFresh(undefined)} title={t('Carta nueva')}>
        {fresh && (
          <motion.div initial={{ rotateY: 180, scale: 0.7 }} animate={{ rotateY: 0, scale: 1 }} transition={{ duration: 0.6 }} className="flex justify-center py-4">
            <FutCard player={fresh} width={220} nation={fresh.nation} />
          </motion.div>
        )}
      </Sheet>
    </>
  );
}
