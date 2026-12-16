/*
 * Repetidos y SBC: las cartas que te salen otra vez se guardan aparte (o se venden solas, si lo eliges),
 * se venden cuando quieras o se entregan en un SBC a cambio de un sobre, como en el Ultimate Team.
 */
import { motion } from 'framer-motion';
import { Check, Coins, Copy, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { toast } from '../lib/fx';
import { useStored } from '../lib/storage';
import { KEEP_KEY, sellDupes, submitSbc, useWallet } from '../lib/wallet';
import { fmtCoins } from '../logic/arcade';
import { PACKS, spare } from '../logic/packs';
import { autofill, checks, completes, SBCS, squadAvg, type Sbc, type SbcCard } from '../logic/sbc';
import { DraftCard } from './DraftCard';
import { IconCoin } from './draftIcons';
import { PackArt } from './PackArt';
import { Button, EmptyState, ICON, Sheet } from './ui';

type Rate = (p: GamePlayer) => number;
const special = (p: GamePlayer) => isTopCard(p) || !!p.idol;
const valueOf = (p: GamePlayer, rating: Rate) => spare(rating(p), isTopCard(p));

/** Tus repetidas: cuántas, cuánto valen y el interruptor de guardarlas o venderlas solas */
export function DupesTab({ pool, rating }: { pool: GamePlayer[]; rating: Rate }) {
  const { dupes = {}, signedIn } = useWallet();
  const [keep, setKeep] = useStored<boolean>(KEEP_KEY, true);
  const [busy, setBusy] = useState(false);
  const byId = useMemo(() => new Map(pool.map((p) => [p.id, p])), [pool]);
  const list = Object.entries(dupes)
    .flatMap(([id, n]) => (byId.has(id) && n > 0 ? [{ p: byId.get(id)!, n }] : []))
    .sort((a, b) => rating(b.p) - rating(a.p));
  const copies = list.reduce((total, d) => total + d.n, 0);
  const worth = list.reduce((total, d) => total + d.n * valueOf(d.p, rating), 0);

  const sell = async (items: { p: GamePlayer; n: number }[]) => {
    if (busy || !items.length) return;
    setBusy(true);
    const ids = items.flatMap(({ p, n }) => Array<string>(n).fill(p.id));
    const value = items.reduce((total, d) => total + d.n * valueOf(d.p, rating), 0);
    try {
      await sellDupes(ids, value);
      toast(t('Vendidas'), t('+{n} monedas', { n: fmtCoins(value) }), 'gold');
    } catch (e) {
      toast(t('No se ha podido vender'), (e as Error).message, 'gold');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="relative overflow-hidden rounded-[1.4rem] border-2 border-[#38bdf8]/70 p-4 shadow-[0_6px_0_#0c3a63,0_20px_36px_-20px_#38bdf8]" style={{ background: 'radial-gradient(90% 80% at 80% 10%, #38bdf855, transparent 65%), linear-gradient(180deg, #18233d, #0a0f1c 85%)' }}>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl border-2 border-[#38bdf8] bg-[#0c3a63] text-[#7dd3fc]"><Copy {...ICON} size={24} /></span>
          <span className="min-w-0 flex-1">
            <span className="display block text-2xl uppercase leading-none">{t('Repetidos')}</span>
            <span className="text-sm text-muted">{t('{n} cartas · valen {v} monedas', { n: copies, v: fmtCoins(worth) })}</span>
          </span>
        </div>
        <button type="button" role="switch" aria-checked={keep} onClick={() => setKeep(!keep)} className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-black/30 px-3 py-2.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t('Guardar las repetidas al abrir sobres')}</span>
            <span className="block text-xs text-muted">{keep ? t('Se guardan aquí para venderlas o usarlas en los SBC.') : t('Se venden solas en cuanto salen.')}</span>
          </span>
          <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${keep ? 'bg-volt' : 'bg-white/15'}`}>
            <motion.span layout className={`absolute top-1 size-5 rounded-full bg-white shadow ${keep ? 'right-1' : 'left-1'}`} />
          </span>
        </button>
        {copies > 0 && (
          <Button onClick={() => sell(list)} disabled={busy || !signedIn} className="mt-3 w-full !bg-gradient-to-b !from-[#ffe08a] !to-[#f5a623] !text-[#3a2300]">
            <Coins {...ICON} size={18} /> {t('Vender todas · {v}', { v: fmtCoins(worth) })}
          </Button>
        )}
      </div>

      {list.length ? (
        <ul className="grid grid-cols-3 gap-3 pc:grid-cols-6">
          {list.map(({ p, n }) => (
            <li key={p.id} className="flex flex-col items-center gap-1.5">
              <span className="relative block w-full">
                <DraftCard player={p} rating={rating(p)} />
                <span className="display absolute -right-1 -top-1 grid h-7 min-w-7 place-items-center rounded-full border-2 border-white bg-[#0ea5e9] px-1.5 text-sm leading-none shadow-[0_2px_0_#0c3a63]">×{n}</span>
              </span>
              <button type="button" disabled={busy || !signedIn} onClick={() => sell([{ p, n: 1 }])} className="flex w-full items-center justify-center gap-1 rounded-xl border border-gold/40 bg-gold/10 py-1.5 text-xs font-extrabold text-gold transition-colors hover:bg-gold/20 disabled:opacity-50">
                <IconCoin className="size-4" />+{fmtCoins(valueOf(p, rating))}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState art="campo" title={t('Sin repetidas')} text={t('Cuando te salga una carta que ya tienes, la verás aquí.')} />
      )}
    </div>
  );
}

/** Los SBC: cada reto con sus requisitos, su premio y cuántas veces lo puedes hacer hoy */
export function SbcTab({ pool, rating }: { pool: GamePlayer[]; rating: Rate }) {
  const { sbc: done = {} } = useWallet();
  const [open, setOpen] = useState<Sbc>();
  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <p className="text-center text-xs text-muted">{t('Entrega cartas que cumplan los requisitos y gana sobres. Las cartas se gastan: primero se usan las repetidas.')}</p>
      <ul className="grid gap-3 pc:grid-cols-2">
        {SBCS.map((sbc, i) => {
          const left = Math.max(0, sbc.perDay - (done[sbc.id] ?? 0));
          const pack = PACKS.find((p) => p.id === sbc.reward)!;
          return (
            <motion.li key={sbc.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <button
                type="button"
                onClick={() => left && setOpen(sbc)}
                disabled={!left}
                className="relative flex w-full items-center gap-3 overflow-hidden rounded-[1.4rem] border-2 p-3 text-left shadow-[0_5px_0_#05080f] transition-transform active:translate-y-1 disabled:opacity-55"
                style={{ borderColor: `${sbc.color}aa`, background: `radial-gradient(90% 90% at 0% 0%, ${sbc.color}38, transparent 60%), linear-gradient(180deg, #18233d, #0a0f1c 85%)` }}
              >
                <span className="min-w-0 flex-1">
                  <span className="display block text-xl uppercase leading-tight">{t(sbc.name)}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {requirements(sbc).map((r) => <span key={r} className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-bold text-ink/85">{r}</span>)}
                  </span>
                  <span className="mt-2 block text-[11px] font-extrabold uppercase tracking-widest" style={{ color: left ? sbc.color : undefined }}>
                    {left ? t('Hoy te quedan {n}', { n: left }) : t('Hecho hoy · vuelve mañana')}
                  </span>
                </span>
                <span className="w-16 shrink-0 pc:w-[4.5rem]">
                  <PackArt foil={pack.foil} name={t(pack.name)} shine={false} />
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>
      <SbcBuilder sbc={open} pool={pool} rating={rating} onClose={() => setOpen(undefined)} />
    </div>
  );
}

const requirements = (sbc: Sbc) => [
  t('{n} cartas', { n: sbc.size }),
  ...(sbc.avg ? [t('Media {n}+', { n: sbc.avg })] : []),
  ...(sbc.sameLeague ? [t('{n} de la misma liga', { n: sbc.sameLeague })] : []),
  ...(sbc.sameNation ? [t('{n} del mismo país', { n: sbc.sameNation })] : []),
  ...(sbc.specials ? [t('{n} leyenda o ídolo', { n: sbc.specials })] : []),
];

function SbcBuilder({ sbc, pool, rating, onClose }: { sbc?: Sbc; pool: GamePlayer[]; rating: Rate; onClose: () => void }) {
  const { cards, dupes = {} } = useWallet();
  const [team] = useStored<{ shape: string; at: Record<string, string> }>('mi-equipo', { shape: '4-3-3', at: {} });
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const owned = useMemo(() => new Set(cards), [cards]);
  const mine = useMemo(() => pool.filter((p) => owned.has(p.id)), [pool, owned]);
  const byId = useMemo(() => new Map(mine.map((p) => [p.id, p])), [mine]);
  const spareIds = useMemo(() => new Set(Object.keys(dupes).filter((id) => dupes[id] > 0)), [dupes]);
  const inTeam = useMemo(() => new Set(Object.values(team.at ?? {})), [team]);
  const asCard = (p: GamePlayer): SbcCard => ({ id: p.id, rating: rating(p), league: groupOf(p), nation: p.nation ?? undefined, special: special(p) });
  const picked = chosen.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const squad = picked.map(asCard);
  // Para elegir: primero las repetidas y luego de menos a más media
  const options = [...mine].sort((a, b) => Number(spareIds.has(b.id)) - Number(spareIds.has(a.id)) || rating(a) - rating(b));
  if (!sbc) return <Sheet open={false} onClose={onClose} title=""><span /></Sheet>;
  const ok = completes(sbc, squad);
  const spent = picked.filter((p) => !spareIds.has(p.id)).length;

  const close = () => {
    setChosen([]);
    onClose();
  };
  const toggle = (id: string) => setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < sbc.size ? [...list, id] : list));
  const fill = () => {
    const pick = autofill(sbc, mine.map(asCard), spareIds, inTeam);
    if (!pick) return toast(t('No llegas todavía'), t('No tienes cartas suficientes para este SBC sin tocar tu equipo.'), 'gold');
    setChosen(pick.map((c) => c.id));
  };
  const send = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      await submitSbc(sbc.id, chosen);
      const pack = PACKS.find((p) => p.id === sbc.reward)!;
      toast(t('¡SBC completado!'), t('Tienes un {pack} en Mis sobres.', { pack: t(pack.name) }), 'gold');
      close();
    } catch (e) {
      toast(t('No se ha podido entregar'), (e as Error).message, 'gold');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={!!sbc} onClose={close} title={t(sbc.name)}>
      {/* La plantilla: los huecos que pide y las cartas puestas */}
      <ul className="grid grid-cols-6 gap-1.5 pc:grid-cols-11">
        {Array.from({ length: sbc.size }, (_, i) => {
          const p = picked[i];
          return (
            <li key={i}>
              {p ? (
                <button type="button" onClick={() => toggle(p.id)} aria-label={`${t('Quitar')} ${p.name}`} className="relative block w-full">
                  <DraftCard player={p} rating={rating(p)} />
                  {spareIds.has(p.id) && <span className="absolute inset-x-0 -bottom-1 mx-auto w-fit rounded-full bg-[#0ea5e9] px-1.5 text-[8px] font-extrabold uppercase">{t('Rep.')}</span>}
                </button>
              ) : (
                <span className="grid aspect-[0.74] w-full place-items-center rounded-xl border-2 border-dashed border-white/25 bg-white/[0.03] text-xs font-bold text-faint">{i + 1}</span>
              )}
            </li>
          );
        })}
      </ul>

      {/* Los requisitos, en verde los que ya se cumplen */}
      <ul className="mt-3 grid grid-cols-2 gap-1.5">
        {checks(sbc, squad).map((c) => (
          <li key={c.label} className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${c.ok ? 'border-volt/50 bg-volt/10 text-volt' : 'border-white/10 bg-white/[0.04] text-muted'}`}>
            {c.ok ? <Check {...ICON} size={14} /> : <X {...ICON} size={14} />}
            <span className="min-w-0 flex-1 truncate">{t(c.label)}</span>
            <span className="tabular-nums">{c.value}</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={fill}><Wand2 {...ICON} size={17} /> {t('Rellenar solo')}</Button>
        <Button variant="ghost" onClick={() => setChosen([])} disabled={!chosen.length}><Trash2 {...ICON} size={17} /> {t('Vaciar')}</Button>
      </div>
      {spent > 0 && <p className="mt-2 text-center text-xs text-gold">{t('Se gastarán {n} cartas de tu colección (no repetidas).', { n: spent })}</p>}
      <Button onClick={send} disabled={!ok || busy} className="mt-2 w-full">
        <Sparkles {...ICON} size={18} /> {t('Entregar plantilla')} {squad.length ? `· ${t('Media')} ${squadAvg(squad)}` : ''}
      </Button>

      {/* Tus cartas para elegir a mano */}
      <h3 className="mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Tus cartas')}</h3>
      {options.length ? (
        <ul className="grid grid-cols-5 gap-1.5 pc:grid-cols-8">
          {options.map((p) => {
            const on = chosen.includes(p.id);
            return (
              <li key={p.id} className="relative">
                <button type="button" onClick={() => toggle(p.id)} aria-pressed={on} aria-label={`${p.name}, ${rating(p)}`} className={`block w-full rounded-lg transition ${on ? 'opacity-35' : ''}`}>
                  <DraftCard player={p} rating={rating(p)} />
                </button>
                {spareIds.has(p.id) && <span className="pointer-events-none absolute inset-x-0 -bottom-1 mx-auto w-fit rounded-full bg-[#0ea5e9] px-1.5 text-[8px] font-extrabold uppercase">{t('Rep.')} ×{dupes[p.id]}</span>}
                {!spareIds.has(p.id) && inTeam.has(p.id) && <span className="pointer-events-none absolute inset-x-0 -bottom-1 mx-auto w-fit rounded-full bg-[#3b9cff] px-1.5 text-[8px] font-extrabold uppercase">{t('En tu equipo')}</span>}
                {on && <span className="pointer-events-none absolute inset-0 grid place-items-center text-volt"><Check {...ICON} size={26} strokeWidth={3} /></span>}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted">{t('Todavía no tienes cartas. Abre sobres para conseguirlas.')}</p>
      )}
    </Sheet>
  );
}
