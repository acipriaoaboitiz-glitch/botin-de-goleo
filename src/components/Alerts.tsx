/*
 * Avisos mientras la app está abierta: saque inicial, goles y porra a punto de
 * cerrar. Sin servidor de notificaciones no se puede avisar con la app cerrada.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { matchKey } from '../data/live/espn';
import { useLiveFootballData } from '../data/live/useLiveFootballData';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { dismiss, useToasts, vibrate } from '../lib/fx';
import { notify } from '../lib/notices';
import { closesAt, usePorraData } from '../lib/porra';
import { useSession } from '../lib/session';
import { useSettings } from '../lib/settings';
import { useNow } from '../lib/useRemote';

export function Alerts() {
  const [settings] = useSettings();
  const live = useLiveFootballData();
  const { fixtures } = usePorraData();
  const { session } = useSession();
  const now = useNow(60_000);
  const seenGoal = useRef<Record<string, number>>({});
  const states = useRef<Record<string, string>>({});
  const warned = useRef(new Set<string>());

  useEffect(() => {
    for (const [key, at] of Object.entries(live.goalAt)) {
      if (seenGoal.current[key] === at) continue;
      seenGoal.current[key] = at;
      const m = live.matches[key];
      if (!settings.goalAlerts || !m?.score) continue;
      notify(t('¡Gol!'), `${teamById(m.home).name} ${m.score[0]}-${m.score[1]} ${teamById(m.away).name}`, 'gold');
      play('goal');
      vibrate([60, 80, 120]);
    }
    for (const m of Object.values(live.matches)) {
      const key = matchKey(m);
      if (states.current[key] === 'pre' && m.state === 'in') play('whistle');
      states.current[key] = m.state;
    }
  }, [live, settings.goalAlerts]);

  useEffect(() => {
    if (!settings.closeAlerts || !session) return;
    const soon = fixtures.filter((f) => {
      const left = closesAt(f) - Date.now();
      return !f.score && !f.live && left > 0 && left <= 3_600_000 && !warned.current.has(f.id);
    });
    if (!soon.length) return;
    soon.forEach((f) => warned.current.add(f.id));
    const [first] = soon;
    const minutes = Math.ceil((closesAt(first) - Date.now()) / 60_000);
    notify(
      t('La porra cierra en {n} min', { n: minutes }),
      `${teamById(first.home).name} - ${teamById(first.away).name}${soon.length > 1 ? ` (+${soon.length - 1})` : ''}`,
    );
    vibrate(40);
  }, [fixtures, now, session, settings.closeAlerts]);

  return null;
}

export function Toasts() {
  const toasts = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4.25rem)] z-[80] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((item) => (
          <motion.button
            key={item.id}
            type="button"
            layout
            initial={{ y: -20, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -12, opacity: 0, scale: 0.95 }}
            transition={spring}
            onClick={() => dismiss(item.id)}
            className={`pointer-events-auto w-full max-w-sm rounded-2xl border bg-raised/95 px-4 py-2.5 text-left shadow-2xl backdrop-blur-xl ${item.tone === 'gold' ? 'border-gold/60' : 'border-volt/50'}`}
          >
            <span className={`display block text-xl uppercase ${item.tone === 'gold' ? 'text-gold' : 'text-volt'}`}>{item.title}</span>
            <span className="block text-sm font-bold">{item.text}</span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
