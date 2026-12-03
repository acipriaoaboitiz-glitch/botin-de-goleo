/* Lo que va encima del campo: el letrero del resultado y quién está jugando. */
import { motion } from 'framer-motion';
import type { FPlayer } from '../../lib/fantasy';
import { useArt } from '../../lib/fantasy';
import { PlayerPortrait } from '../club';

export function Verdict({ text, tone }: { text: string; tone: 'good' | 'gold' | 'bad' }) {
  const look = {
    good: 'border-volt text-volt shadow-[0_0_30px_rgb(0_245_140/0.6)]',
    gold: 'border-gold text-gold shadow-[0_0_30px_rgb(245_183_59/0.65)]',
    bad: 'border-crimson text-crimson shadow-[0_0_30px_rgb(255_46_76/0.55)]',
  }[tone];
  return (
    <motion.div role="status" initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }} className="pointer-events-none absolute inset-x-0 top-[62%] z-10 flex justify-center px-3">
      <span className={`display rounded-xl border-2 bg-night/90 px-5 py-1 text-center text-[clamp(1.6rem,8vw,2.4rem)] uppercase italic ${look}`}>{text}</span>
    </motion.div>
  );
}

/** El rótulo de la tele: la foto, el nombre y la media */
export function Nameplate({ player, rating, tag }: { player: FPlayer; rating: number; tag: string }) {
  const art = useArt();
  return (
    <motion.div key={player.id} initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="pointer-events-none absolute bottom-2 right-2 flex max-w-[62%] items-center gap-2 rounded-xl border border-white/15 bg-[#05070b]/85 py-1 pl-1 pr-2.5">
      <span className="shrink-0 overflow-hidden rounded-lg"><PlayerPortrait player={art(player)} size={36} quiet /></span>
      <span className="min-w-0">
        <span className="block text-[9px] font-black uppercase leading-tight tracking-wider text-gold">{tag} · {rating}</span>
        <span className="display block truncate pr-1 text-sm uppercase italic leading-tight">{player.name}</span>
      </span>
    </motion.div>
  );
}
