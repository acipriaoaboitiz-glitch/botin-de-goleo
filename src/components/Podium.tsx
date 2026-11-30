/* Los tres primeros de una clasificación, en su cajón. */
import { motion } from 'framer-motion';
import { Crown } from 'lucide-react';
import { spring } from '../lib/core';
import { t } from '../i18n';
import { Avatar } from './ui';

export interface PodiumEntry {
  id: string;
  name: string;
  points: number;
}

const STEP = [
  { color: '#F5B73B', height: 'h-24' },
  { color: '#CBD5E1', height: 'h-16' },
  { color: '#D08A52', height: 'h-12' },
];

export function Podium({ entries, me }: { entries: PodiumEntry[]; me: string }) {
  const top = entries.slice(0, 3);
  if (top.length < 2) return null;
  // En el cajón: segundo, primero y tercero
  const order = [1, 0, 2].filter((i) => top[i]);
  return (
    <ol className="card mt-4 flex items-end justify-center gap-2 px-3 pt-5">
      {order.map((i) => (
        <li key={top[i].id} value={i + 1} className="flex min-w-0 max-w-36 flex-1 flex-col items-center gap-1">
          {i === 0 && <Crown size={20} className="fill-gold text-gold" aria-hidden />}
          <Avatar name={top[i].name} size={i === 0 ? 56 : 44} color={STEP[i].color} />
          <span className={`w-full truncate text-center text-xs font-bold ${top[i].id === me ? 'text-volt' : ''}`}>
            {top[i].name}{top[i].id === me && ` · ${t('tú')}`}
          </span>
          <motion.span
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ ...spring, delay: 0.1 * (2 - i) }}
            style={{ transformOrigin: 'bottom', background: `linear-gradient(${STEP[i].color}55, ${STEP[i].color}12)`, borderColor: STEP[i].color }}
            className={`flex w-full flex-col items-center justify-start rounded-t-xl border-t-2 pt-1.5 ${STEP[i].height}`}
          >
            <b className="display text-3xl">{top[i].points}</b>
            <span className="display text-sm" style={{ color: STEP[i].color }}>{i + 1}º</span>
          </motion.span>
        </li>
      ))}
    </ol>
  );
}
