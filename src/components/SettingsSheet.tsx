/* Ajustes: sonido, vibración, idioma, avisos y reglas. Todo se guarda en el móvil. */
import { CircleHelp, Volume2, VolumeX } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { LANGS, t } from '../i18n';
import { play, syncAudio, unlockAudio } from '../lib/audio';
import { canVibrate, vibrate } from '../lib/fx';
import { useSettings, type Settings } from '../lib/settings';
import { FantasyRules } from '../screens/Fantasy';
import { PorraRules } from '../screens/Porra';
import { Flag } from './club';
import { ICON, Sheet } from './ui';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [settings, set] = useSettings();
  const [rules, setRules] = useState<'porra' | 'fantasy'>();

  const change = (next: Partial<Settings>) => {
    unlockAudio();
    set(next);
    syncAudio();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title={t('Ajustes')}>
        <button
          type="button"
          onClick={() => change({ muted: !settings.muted })}
          aria-pressed={settings.muted}
          className={`gloss flex w-full items-center justify-center gap-2 rounded-2xl border py-3 text-sm font-extrabold ${settings.muted ? 'border-crimson/50 bg-crimson/15 text-crimson' : 'border-volt/40 bg-volt/10 text-volt'}`}
        >
          {settings.muted ? <VolumeX {...ICON} size={20} /> : <Volume2 {...ICON} size={20} />}
          {settings.muted ? t('Sonido apagado · tocar para activar') : t('Silenciar todo')}
        </button>

        <Title>{t('Audio')}</Title>
        <Slider label={t('Volumen general')} value={settings.volume} onChange={(volume) => change({ volume })} />
        <Slider label={t('Efectos de sonido')} value={settings.sfx} onChange={(sfx) => change({ sfx })} onDone={() => play('correct')} />
        <Slider label={t('Música de fondo')} value={settings.music} onChange={(music) => change({ music })} />
        <Toggle
          label={t('Vibración')}
          hint={canVibrate() ? undefined : t('No disponible en este móvil')}
          disabled={!canVibrate()}
          on={settings.haptics && canVibrate()}
          onChange={(haptics) => {
            change({ haptics });
            if (haptics) vibrate(40);
          }}
        />

        <Title>{t('Idioma')}</Title>
        <div className="grid grid-cols-3 gap-2">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              lang={l.id}
              onClick={() => change({ lang: l.id })}
              aria-pressed={settings.lang === l.id}
              className={`gloss flex flex-col items-center gap-1 rounded-2xl border py-2.5 ${settings.lang === l.id ? 'border-volt bg-volt/10' : 'border-white/[0.1] bg-white/[0.04]'}`}
            >
              <Flag nation={l.flag} size={30} />
              <span className="text-xs font-bold">{l.label}</span>
              <span className="text-[10px] font-extrabold uppercase text-muted">{l.id}</span>
            </button>
          ))}
        </div>

        <Title>{t('Juego')}</Title>
        <Toggle label={t('Aviso antes de que cierre la porra')} on={settings.closeAlerts} onChange={(closeAlerts) => change({ closeAlerts })} />
        <Toggle label={t('Avisos de goles en directo')} on={settings.goalAlerts} onChange={(goalAlerts) => change({ goalAlerts })} />
        <Toggle label={t('Ahorro de batería')} hint={t('Sin confeti ni animaciones de fondo')} on={settings.saver} onChange={(saver) => change({ saver })} />
        <p className="px-1 text-[11px] text-faint">{t('Los avisos solo llegan mientras tienes la app abierta.')}</p>

        <Title>{t('Reglas')}</Title>
        <div className="grid grid-cols-2 gap-2">
          {(['porra', 'fantasy'] as const).map((r) => (
            <button key={r} type="button" onClick={() => setRules(r)} className="gloss flex items-center justify-center gap-2 rounded-2xl border border-white/[0.1] bg-white/[0.04] py-3 text-sm font-bold">
              <CircleHelp {...ICON} size={18} /> {r === 'porra' ? t('La Porra') : 'Fantasy'}
            </button>
          ))}
        </div>
      </Sheet>
      <PorraRules open={rules === 'porra'} onClose={() => setRules(undefined)} />
      <FantasyRules open={rules === 'fantasy'} onClose={() => setRules(undefined)} />
    </>
  );
}

const Title = ({ children }: { children: ReactNode }) => (
  <h3 className="mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-volt">{children}</h3>
);

function Slider({ label, value, onChange, onDone }: { label: string; value: number; onChange: (v: number) => void; onDone?: () => void }) {
  return (
    <label className="mb-1 block rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-1">
      <span className="flex items-center justify-between text-sm font-bold">
        {label}
        <output className="display text-lg text-volt">{value}%</output>
      </span>
      <input
        type="range" min={0} max={100} step={5} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onDone}
        className="block h-11 w-full accent-[#00f58c]"
      />
    </label>
  );
}

function Toggle({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="mb-1 flex min-h-13 w-full items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left disabled:opacity-50"
    >
      <span>
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-[11px] text-muted">{hint}</span>}
      </span>
      <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-volt' : 'bg-white/15'}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-[left] ${on ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  );
}
