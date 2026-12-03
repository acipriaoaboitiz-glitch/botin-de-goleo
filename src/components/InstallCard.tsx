/* Tener la app en la pantalla de inicio: botón en la barra de arriba, guía paso a paso y tarjeta de invitación. */
import { motion } from 'framer-motion';
import { Download, EllipsisVertical, Plus, Share, SquarePlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { useInstall } from '../lib/install';
import { Button, ICON, Sheet } from './ui';

/** Un paso de la guía, con el botón que hay que buscar dibujado tal cual. */
function Step({ n, children, icon }: { n: number; children: ReactNode; icon: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3">
      <span className="display grid size-8 shrink-0 place-items-center rounded-full bg-volt text-lg text-night">{n}</span>
      <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{children}</span>
      <span className="grid h-11 min-w-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-black/40 px-2 text-[#3b9bff]">{icon}</span>
    </li>
  );
}

/** La guía: lo que hay que tocar en cada móvil. */
export function InstallSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ready, apple, android, appleBrowser, install } = useInstall();
  return (
    <Sheet open={open} onClose={onClose} title={t('Instalar la app')}>
      <div className="mb-4 flex items-center gap-3">
        <img src="./icon.svg" alt="" className="size-16 shrink-0 rounded-2xl shadow-[0_8px_24px_rgb(0_245_140/0.25)]" />
        <p className="text-sm text-muted">{t('Tenla en tu pantalla de inicio: se abre a pantalla completa, sin barras del navegador, como cualquier app.')}</p>
      </div>
      {ready ? (
        <Button className="!min-h-14 w-full" onClick={() => void install().then(onClose)}><Download {...ICON} size={20} /> {t('Instalar ahora')}</Button>
      ) : apple ? (
        <ol className="space-y-2">
          <Step n={1} icon={<Share {...ICON} size={22} />}>
            {appleBrowser === 'chrome' ? t('Toca Compartir, arriba a la derecha junto a la dirección.') : t('Toca Compartir, en la barra de abajo de Safari.')}
          </Step>
          <Step n={2} icon={<SquarePlus {...ICON} size={22} />}>{t('Baja y elige «Añadir a pantalla de inicio».')}</Step>
          <Step n={3} icon={<span className="text-sm font-bold">{t('Añadir')}</span>}>{t('Toca «Añadir», arriba a la derecha. ¡Listo!')}</Step>
        </ol>
      ) : android ? (
        <ol className="space-y-2">
          <Step n={1} icon={<EllipsisVertical {...ICON} size={22} />}>{t('Toca el menú del navegador (los tres puntos de arriba).')}</Step>
          <Step n={2} icon={<Plus {...ICON} size={22} />}>{t('Elige «Instalar aplicación» o «Añadir a pantalla de inicio».')}</Step>
          <Step n={3} icon={<Download {...ICON} size={20} />}>{t('Confirma con «Instalar». Aparecerá con tus apps.')}</Step>
        </ol>
      ) : (
        <ol className="space-y-2">
          <Step n={1} icon={<Download {...ICON} size={20} />}>{t('En Chrome o Edge, toca el icono de instalar a la derecha de la barra de direcciones.')}</Step>
          <Step n={2} icon={<Plus {...ICON} size={22} />}>{t('En el móvil, abre esta misma página y vuelve a pulsar este botón.')}</Step>
        </ol>
      )}
    </Sheet>
  );
}

/** El botón de la barra de arriba. Desaparece cuando ya se usa como app. */
export function InstallButton({ className = '' }: { className?: string }) {
  const { installed } = useInstall();
  const [open, setOpen] = useState(false);
  if (installed) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t('Instalar la app')} className={`relative grid size-11 shrink-0 place-items-center rounded-full border border-volt/50 bg-volt/15 text-volt shadow-[0_0_16px_rgb(0_245_140/0.3)] ${className}`}>
        <Download {...ICON} size={20} />
        <motion.span aria-hidden className="absolute inset-0 rounded-full border border-volt" animate={{ scale: [1, 1.35], opacity: [0.7, 0] }} transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 2 }} />
      </button>
      <InstallSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** La invitación grande, dentro de algunas pantallas. */
export function InstallCard() {
  const { installed } = useInstall();
  const [open, setOpen] = useState(false);
  if (installed) return null;
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="card flex items-center gap-3 !border-volt/40 p-3">
      <img src="./icon.svg" alt="" className="size-12 shrink-0 rounded-2xl shadow-lg" />
      <span className="min-w-0 flex-1">
        <b className="display block text-lg uppercase">{t('Instalar la app')}</b>
        <span className="block text-[11px] text-muted">{t('Tenla en tu pantalla de inicio, a pantalla completa.')}</span>
      </span>
      <Button className="shrink-0 !px-3" onClick={() => setOpen(true)}><Download {...ICON} size={16} /> {t('Instalar')}</Button>
      <InstallSheet open={open} onClose={() => setOpen(false)} />
    </motion.section>
  );
}
