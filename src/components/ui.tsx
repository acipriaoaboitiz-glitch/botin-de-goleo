import { AnimatePresence, animate, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Minus, Plus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Team } from '../data/teams';
import { itemVariants, listVariants, spring } from '../lib/core';
import { t } from '../i18n';

export const ICON = { strokeWidth: 1.75 } as const;

/* ---------------------------------------------------------------- Listas y tarjetas */

export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={listVariants} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}

export function Item({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={itemVariants} className={className}>
      {children}
    </motion.div>
  );
}

export function PressCard({
  children, onClick, className = '', label,
}: { children: ReactNode; onClick: () => void; className?: string; label?: string }) {
  return (
    <motion.button
      type="button"
      variants={itemVariants}
      transition={spring}
      onClick={onClick}
      aria-label={label}
      className={`card shine block w-full text-left ${className}`}
    >
      {children}
    </motion.button>
  );
}

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'volt' | 'ghost' | 'danger';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
};

const VARIANTS = {
  volt: 'bg-[linear-gradient(180deg,#3dffad,#00e383)] text-night border-transparent shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_8px_30px_-10px_rgb(0_245_140/0.6)]',
  ghost: 'bg-white/[0.05] text-ink border-white/[0.1]',
  danger: 'bg-crimson/15 text-crimson border-crimson/30',
};

export function Button({ children, onClick, variant = 'volt', disabled, type = 'button', className = '' }: ButtonProps) {
  return (
    <motion.button
      type={type}
      transition={spring}
      onClick={onClick}
      disabled={disabled}
      className={`shine flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-5 text-sm font-bold disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    >
      {children}
    </motion.button>
  );
}

/** Acción que se confirma con un segundo toque. */
export function Confirm({
  children, confirm, onConfirm, variant = 'ghost', disabled, className,
}: { children: ReactNode; confirm: string; onConfirm: () => void; variant?: 'volt' | 'ghost' | 'danger'; disabled?: boolean; className?: string }) {
  const [asked, setAsked] = useState(false);
  return (
    <Button
      variant={variant}
      disabled={disabled}
      className={className}
      onClick={() => {
        if (!asked) {
          setAsked(true);
          setTimeout(() => setAsked(false), 4000);
        } else {
          setAsked(false);
          onConfirm();
        }
      }}
    >
      {asked ? confirm : children}
    </Button>
  );
}

/* ---------------------------------------------------------------- Selector con indicador deslizante */

export function Segmented<T extends string>({
  options, value, onChange, label,
}: { options: { id: T; label: ReactNode }[]; value: T; onChange: (id: T) => void; label: string }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.08] bg-surface/80 p-1"
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <motion.button
            key={o.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.id)}
            className={`relative min-h-11 flex-1 whitespace-nowrap rounded-xl px-1.5 text-[13px] font-bold min-[375px]:px-3 ${active ? 'text-night' : 'text-muted'}`}
          >
            {active && <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-xl bg-volt" />}
            <span className="relative">{o.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------------- Hoja deslizante */

export function Sheet({
  open, onClose, title, children,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [open]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center pc:items-center pc:p-8">
          <motion.div
            className="absolute inset-0 bg-black/60"
            initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            animate={{ opacity: 1, backdropFilter: 'blur(14px)' }}
            exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
            onClick={onClose}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={spring}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            dragListener={false}
            dragControls={drag}
            onDragEnd={(_, info) => (info.offset.y > 90 || info.velocity.y > 600) && close.current()}
            className="card relative flex max-h-[90%] w-full flex-col rounded-b-none rounded-t-3xl pb-[env(safe-area-inset-bottom)] outline-none pc:max-w-2xl pc:rounded-3xl"
          >
            {/* Tirador: se arrastra hacia abajo para cerrar */}
            <div onPointerDown={(e) => drag.start(e)} className="flex h-5 shrink-0 cursor-grab touch-none items-center justify-center">
              <span aria-hidden className="h-1.5 w-11 rounded-full bg-white/25" />
            </div>
            <div onPointerDown={(e) => drag.start(e)} className="flex touch-none items-center justify-between gap-3 border-b border-white/[0.06] px-5 pb-3">
              <h2 className="display text-2xl">{title}</h2>
              <motion.button
                type="button"
                onClick={onClose}
                aria-label={t('Cerrar')}
                className="grid size-10 place-items-center rounded-full bg-white/[0.06]"
              >
                <X {...ICON} size={18} />
              </motion.button>
            </div>
            <div className="no-scrollbar min-h-0 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.getElementById('app-frame') ?? document.body,
  );
}

/* ---------------------------------------------------------------- Números, insignias, estados */

export function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) {
      setShown(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration: 0.6,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        from.current = v;
        setShown(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduce]);
  return <span className={className}>{shown}</span>;
}

export function Crest({ team, size = 40 }: { team: Pick<Team, 'colors' | 'code'>; size?: number }) {
  const [a, b] = team.colors;
  const clip = useId();
  const tiny = size < 20;
  return (
    <svg width={size} height={size * 1.12} viewBox="0 0 50 56" aria-hidden className="shrink-0 drop-shadow-[0_6px_8px_rgb(0_0_0/0.55)]">
      <clipPath id={clip}>
        <path d="M25 2 47 9v19c0 13-9 21.5-22 26C12 49.500 3 41 3 28V9z" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="50" height="56" fill={a} />
        <path d="M17 0h16v56H17z" fill={b} />
        {/* En pequeño, sin la franja de las siglas: oscura, parecería que el escudo está cortado */}
        {!tiny && <rect y="33" width="50" height="23" fill="#05070b" opacity="0.78" />}
      </g>
      <path d="M25 2 47 9v19c0 13-9 21.5-22 26C12 49.500 3 41 3 28V9z" fill="none" stroke="#fff" strokeOpacity={tiny ? 0.7 : 0.25} strokeWidth={tiny ? 3 : 1.5} />
      {!tiny && (
        <text x="25" y="45" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif">
          {team.code}
        </text>
      )}
    </svg>
  );
}

export const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export function Avatar({ name, size = 36, color = '#00F58C' }: { name: string; size?: number; color?: string }) {
  return (
    <span
      aria-hidden
      className="display grid shrink-0 place-items-center rounded-full border"
      style={{ width: size, height: size, fontSize: size * 0.42, color, borderColor: `${color}55`, background: `${color}14` }}
    >
      {initials(name)}
    </span>
  );
}

export function LiveBadge({ minute }: { minute: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson/15 px-2.5 py-1 text-[11px] font-extrabold text-crimson">
      <span className="relative flex size-2">
        <span className="absolute inset-0 animate-ping rounded-full bg-crimson opacity-70 motion-reduce:hidden" />
        <span className="relative size-2 rounded-full bg-crimson" />
      </span>
      {t('EN VIVO')}{minute ? ` · ${t(minute)}` : ''}
    </span>
  );
}

export function StatBar({ parts, label }: { parts: { value: number; color: string; name: string }[]; label: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div
      role="img"
      aria-label={`${label}: ${parts.map((p) => `${p.name} ${total ? Math.round((p.value / total) * 100) : 0}%`).join(', ')}`}
      className="flex h-1 w-full gap-px bg-white/[0.06]"
    >
      {total > 0 &&
        parts.map((p) => (
          <motion.span
            key={p.name}
            initial={{ width: 0 }}
            animate={{ width: `${(p.value / total) * 100}%` }}
            transition={spring}
            style={{ background: p.color }}
          />
        ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card p-4" aria-hidden>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex flex-col items-center gap-2">
          <div className="skeleton h-11 w-10" />
          <div className="skeleton h-3 w-16" />
        </div>
        <div className="skeleton h-12 w-32" />
        <div className="flex flex-col items-center gap-2">
          <div className="skeleton h-11 w-10" />
          <div className="skeleton h-3 w-16" />
        </div>
      </div>
      <div className="skeleton mt-4 h-1 w-full" />
    </div>
  );
}

/** Esqueleto de una lista de filas (tabla, goleadores, mercado). */
export function SkeletonRows({ rows = 6, avatar = 'size-11' }: { rows?: number; avatar?: string }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card flex items-center gap-3 p-3">
          <div className="skeleton h-5 w-5" />
          <div className={`skeleton !rounded-full ${avatar}`} />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-2/3" />
            <div className="skeleton h-2.5 w-1/3" />
          </div>
          <div className="skeleton h-7 w-9" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonPitch() {
  return (
    <div className="card mx-auto grid aspect-[10/14] w-full max-w-md grid-rows-4 p-4" aria-hidden>
      {[3, 3, 4, 1].map((n, row) => (
        <div key={row} className="flex items-center justify-around">
          {Array.from({ length: n }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="skeleton size-11 !rounded-full" />
              <div className="skeleton h-3 w-14" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Ball({ className = 'size-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`shrink-0 ${className}`} role="img" aria-label={t('Gol')}>
      <circle cx="10" cy="10" r="9" fill="#f8fafc" />
      <path d="m10 5.500 4 3-1.500 4.800h-5L6 8.500ZM10 1v4.500M14 8.500 18.500 7M12.500 13.300 15 17M7.500 13.300 5 17M6 8.500 1.500 7" fill="#05070b" stroke="#05070b" strokeWidth="1.100" />
    </svg>
  );
}

const ART = {
  porra: <path d="M30 22h60v36c0 17-13 28-30 28S30 75 30 58zM30 32H14c0 18 8 24 18 24M90 32h16c0 18-8 24-18 24M48 98h24M60 86v12" />,
  campo: <path d="M10 20h100v80H10zM60 20v80M60 48a12 12 0 1 0 .1 0M10 40h18v40H10M110 40H92v40h18" />,
  red: <path d="M14 94V30h92v64M14 46h92M14 62h92M14 78h92M34 30v64M54 30v64M74 30v64M94 30v64M60 108a8 8 0 1 0 .1 0" />,
};

export function EmptyState({
  art, title, text, action,
}: { art: keyof typeof ART; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-9 text-center">
      <svg width="120" height="120" viewBox="0 0 120 120" fill="none" stroke="#00F58C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" aria-hidden>
        {ART[art]}
      </svg>
      <h3 className="display mt-3 text-2xl">{title}</h3>
      <p className="mt-2 max-w-xs text-sm text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Stepper({ value, onChange, label }: { value: number | undefined; onChange: (v: number) => void; label: string }) {
  const btn = 'grid size-10 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.05] disabled:opacity-30';
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <motion.button type="button" className={btn} aria-label={t('Restar gol a {name}', { name: label })} disabled={!value} onClick={() => onChange(Math.max(0, (value ?? 0) - 1))}>
        <Minus {...ICON} size={16} />
      </motion.button>
      <output className="display w-8 text-center text-4xl">{value ?? '–'}</output>
      <motion.button type="button" className={btn} aria-label={t('Sumar gol a {name}', { name: label })} onClick={() => onChange(value === undefined ? 0 : Math.min(15, value + 1))}>
        <Plus {...ICON} size={16} />
      </motion.button>
    </div>
  );
}

export function PageHeader({
  title, kicker, onBack, right,
}: { title: string; kicker: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="mb-3 flex items-end justify-between gap-3 pc:mb-5">
      <div className="flex min-w-0 items-center gap-3">
        {onBack && (
          <motion.button type="button" onClick={onBack} aria-label={t('Volver')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05]">
            <ArrowLeft {...ICON} size={20} />
          </motion.button>
        )}
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-volt">
            <span aria-hidden className="h-[3px] w-4 rounded-full bg-current shadow-[0_0_10px_currentColor]" />
            {kicker}
          </p>
          <h1 className="display mt-0.5 text-[1.95rem] uppercase pc:text-[2.35rem]">{title}</h1>
        </div>
      </div>
      {right}
    </header>
  );
}
