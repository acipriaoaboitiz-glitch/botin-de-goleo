/* La invitación a tenerla como app. No sale si ya lo es o si el navegador no sabe instalarla. */
import { motion } from 'framer-motion';
import { Download, Share } from 'lucide-react';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { useInstall } from '../lib/install';
import { Button, ICON } from './ui';

export function InstallCard() {
  const { installed, ready, apple, install } = useInstall();
  if (installed || (!ready && !apple)) return null;
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="card flex items-center gap-3 !border-volt/40 p-3">
      <img src="./icon.svg" alt="" className="size-12 shrink-0 rounded-2xl shadow-lg" />
      <span className="min-w-0 flex-1">
        <b className="display block text-lg uppercase">{t('Instalar la app')}</b>
        <span className="block text-[11px] text-muted">
          {ready ? t('Tenla en tu pantalla de inicio, a pantalla completa.') : t('En iPhone: pulsa Compartir y «Añadir a pantalla de inicio».')}
        </span>
      </span>
      {ready ? (
        <Button className="shrink-0 !px-3" onClick={() => void install()}><Download {...ICON} size={16} /> {t('Instalar')}</Button>
      ) : (
        <Share {...ICON} size={22} className="shrink-0 text-volt" />
      )}
    </motion.section>
  );
}
