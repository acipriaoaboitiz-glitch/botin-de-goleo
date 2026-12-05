/* La cabecera del móvil, solo en Directo y en el Menú: la marca, las monedas, los avisos y tu
   perfil. Se encoge al bajar. */
import { t } from '../../i18n';
import { InstallButton } from '../InstallCard';
import { Avatar, BellButton, CoinsChip, useWho } from './parts';

export function MobileHeader({ compact, onHome, onProfile, onAlerts }: {
  compact: boolean;
  onHome: () => void;
  onProfile: () => void;
  onAlerts: () => void;
}) {
  const { level } = useWho();
  return (
    <header className="relative z-30 shrink-0 bg-night px-2 pb-1.5 pt-[calc(env(safe-area-inset-top)+0.375rem)] lg:hidden">
      <div className={`edge relative flex items-center gap-1.5 rounded-[22px] px-2 transition-[padding] duration-200 ${compact ? 'py-0.5' : 'py-1.5'}`}>
        <button type="button" data-nav onClick={onHome} aria-label="Botín de Goleo" className="press flex min-w-0 flex-1 items-center gap-2 text-left">
          <img src="./icon.svg" alt="" className={`shrink-0 rounded-xl transition-[width,height] ${compact ? 'size-8' : 'size-10'}`} />
          <span aria-hidden className={`display whitespace-nowrap uppercase italic leading-[0.95] max-[374px]:hidden ${compact ? 'text-sm' : 'text-lg'}`}>Botín<br /><span className="text-volt">de Goleo</span></span>
        </button>
        <CoinsChip onClick={onProfile} />
        <InstallButton />
        <BellButton onClick={onAlerts} />
        <button type="button" data-nav onClick={onProfile} aria-label={t('Tu perfil')} className="press relative shrink-0">
          <Avatar />
          <span aria-hidden className="display absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-gold px-1 text-[10px] leading-[13px] text-night">{level}</span>
        </button>
      </div>
    </header>
  );
}
