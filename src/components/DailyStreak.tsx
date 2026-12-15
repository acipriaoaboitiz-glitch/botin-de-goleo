/*
 * La racha diaria: al entrar cada día sale el premio que toca. Las monedas van al saldo y los sobres
 * se quedan guardados para abrirlos en el Draft. Todo en este dispositivo.
 */
import { motion } from 'framer-motion';
import { Check, Flame, Gift } from 'lucide-react';
import { useState } from 'react';
import type { Route } from '../App';
import { t } from '../i18n';
import { today } from '../lib/arcade';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { celebrate, vibrate } from '../lib/fx';
import { hasServer } from '../lib/server';
import { earn } from '../lib/wallet';
import { useSession } from '../lib/session';
import { readStored, useStored, writeStored } from '../lib/storage';
import { PACKS } from '../logic/packs';
import { enter, NO_ENTRY, prizeOf, slotOf, WEEK, type Prize } from '../logic/streak';
import { Button, ICON, Sheet } from './ui';
import { IconCoin } from './draftIcons';
import { fmtCoins, paid } from '../logic/arcade';

/** Los sobres ganados con la racha y aún sin abrir, por su código */
export const useStreakPacks = () => useStored<string[]>('racha-sobres', NONE);
const NONE: string[] = [];

const nameOf = (prize: Prize) => ('coins' in prize ? t('{n} monedas', { n: fmtCoins(paid(prize.coins)) }) : t(PACKS.find((p) => p.id === prize.pack)!.name));

/** Solo en las pantallas principales: a mitad de una partida no interrumpe */
const CALM: Route[] = ['liga', 'porra', 'fantasy', 'juegos', 'club', 'draft'];

export function DailyStreak({ route, go }: { route: Route; go: (r: Route) => void }) {
  const { session } = useSession();
  const [guest] = useStored('invitado', false);
  const [entry] = useStored('racha-entrada', NO_ENTRY);
  const [later, setLater] = useState(false);
  /** Lo que se acaba de recoger: el panel sigue abierto para verlo */
  const [got, setGot] = useState<number>();

  const pending = enter(entry, today());
  // Antes de la entrada (iniciar sesión o invitado) no sale
  const inside = !hasServer || !!session || guest;
  const open = inside && !later && (got !== undefined || (!!pending && CALM.includes(route)));
  const streak = got ?? pending?.streak ?? entry.streak;
  const prize = prizeOf(streak);

  const claim = () => {
    // Se vuelve a mirar al tocar: nunca se cobra dos veces
    const next = enter(readStored('racha-entrada', NO_ENTRY), today());
    if (!next) return;
    const won = prizeOf(next.streak);
    writeStored('racha-entrada', next);
    if ('coins' in won) {
      // Solo monedas, que van al servidor: la racha de jugar no se toca
      void earn(paid(won.coins));
    } else writeStored('racha-sobres', [...readStored('racha-sobres', NONE), won.pack]);
    setGot(next.streak);
    play('sparkle');
    vibrate([40, 60, 90]);
    celebrate();
  };

  const close = () => {
    setGot(undefined);
    setLater(true);
  };

  return (
    <Sheet open={open} onClose={close} title={t('Racha diaria')}>
      <div className="space-y-3 text-center">
        <motion.p key={streak} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="display flex items-center justify-center gap-2 text-4xl uppercase italic text-gold">
          <Flame {...ICON} size={34} fill="currentColor" />{t('Día {n} de racha', { n: streak })}
        </motion.p>
        <p className="text-xs text-muted">{t('Entra cada día y llévate un premio. Si te saltas uno, vuelves a empezar.')}</p>
        <ol className="grid grid-cols-4 gap-2">
          {WEEK.map((p, i) => {
            const now = i === slotOf(streak);
            const done = i < slotOf(streak) || (now && got !== undefined);
            return (
              <li key={i} className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2 ${i === WEEK.length - 1 ? 'col-span-2' : ''} ${now ? 'border-gold bg-gold/15 shadow-[0_0_18px_rgb(245_183_59/0.5)]' : 'border-white/10 bg-white/[0.04]'}`}>
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{t('Día {n}', { n: i + 1 })}</span>
                {done ? <Check {...ICON} size={20} className="text-volt" /> : 'coins' in p ? <IconCoin className="size-[24px] shrink-0" /> : <Gift {...ICON} size={20} className="text-gold" />}
                <span className="text-[10px] font-bold leading-tight">{nameOf(p)}</span>
              </li>
            );
          })}
        </ol>
        {got === undefined ? (
          <Button className="w-full !py-3 uppercase" onClick={claim}><Gift {...ICON} size={18} />{t('Recoger premio')}</Button>
        ) : (
          <>
            <p role="status" className="display text-2xl uppercase italic text-volt">{nameOf(prize)}</p>
            <p className="text-xs text-muted">{t('Mañana te espera: {prize}', { prize: nameOf(prizeOf(streak + 1)) })}</p>
            {'pack' in prize ? (
              <Button className="w-full uppercase" onClick={() => { close(); writeStored('draft-pestana', 'play'); go('draft'); }}>{t('Abrir en el Draft')}</Button>
            ) : (
              <Button className="w-full uppercase" onClick={close}>{t('Seguir')}</Button>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
