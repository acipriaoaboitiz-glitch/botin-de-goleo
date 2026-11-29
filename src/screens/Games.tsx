import { Dice5, Globe2, Network, type LucideIcon } from 'lucide-react';
import type { Route } from '../App';
import { ICON, PageHeader, PressCard, Stagger } from '../components/ui';
import { useStored } from '../lib/storage';

export function Games({ go }: { go: (r: Route) => void }) {
  const [best7] = useStored<number>('best-siete', 0);
  const [best11] = useStored<number>('best-naciones', 0);
  const [champion] = useStored<string>('last-champion', '');

  const games: { to: Route; icon: LucideIcon; title: string; text: string; record: string; span: string }[] = [
    {
      to: 'juegos/siete', icon: Dice5, title: 'Siete de Siete', span: 'md:col-span-2 md:row-span-2',
      text: 'Tira el dado, saca una selección histórica, ficha a un crack y gana los 7 partidos.',
      record: best7 ? `Récord: ${best7} de 7` : 'Sin récord todavía',
    },
    {
      to: 'juegos/naciones', icon: Globe2, title: 'Once Naciones', span: '',
      text: 'Un once con jugadores de 11 países distintos.',
      record: best11 ? `Récord: ${best11} de 11` : 'Sin récord todavía',
    },
    {
      to: 'juegos/copa', icon: Network, title: 'Camino a la Copa', span: '',
      text: 'Decide cada cruce hasta coronar al campeón.',
      record: champion ? `Último campeón: ${champion}` : 'Sin campeón todavía',
    },
  ];

  return (
    <>
      <PageHeader title="Minijuegos" kicker="Para el descanso" />
      <Stagger className="grid gap-3 md:grid-cols-3">
        {games.map((g) => (
          <PressCard key={g.to} onClick={() => go(g.to)} className={`flex flex-col justify-between gap-8 p-5 ${g.span}`}>
            <span className="grid size-14 place-items-center rounded-2xl border border-volt/30 bg-volt/10 text-volt">
              <g.icon {...ICON} size={28} />
            </span>
            <span>
              <span className="display block text-4xl uppercase">{g.title}</span>
              <span className="mt-1 block text-sm text-muted">{g.text}</span>
              <span className="mt-3 block text-xs font-bold text-gold">{g.record}</span>
            </span>
          </PressCard>
        ))}
      </Stagger>
    </>
  );
}
