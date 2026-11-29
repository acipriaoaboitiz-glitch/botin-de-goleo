/* Alta de perfil y gestión de ligas privadas. Lo usan la porra y el fantasy. */
import { motion } from 'framer-motion';
import { Check, Copy, Plus, UserRound } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { hasServer } from '../lib/server';
import { invitedCode, inviteLink, useSession, type League } from '../lib/session';
import { Button, EmptyState, ICON, Sheet, SkeletonRows } from './ui';

export const inputClass =
  'min-h-11 min-w-0 flex-1 rounded-2xl border border-white/[0.1] bg-black/30 px-4 text-sm placeholder:text-faint';

/** Envía algo al servidor y enseña el motivo si no deja. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run, setError };
}

export const ErrorNote = ({ children }: { children: ReactNode }) =>
  children ? <p role="alert" className="mt-2 text-sm font-bold text-crimson">{children}</p> : null;

/** Un campo de texto con su botón. */
function OneField({
  placeholder, button, maxLength, initial = '', upper, onSend,
}: { placeholder: string; button: string; maxLength: number; initial?: string; upper?: boolean; onSend: (v: string) => Promise<unknown> }) {
  const [value, setValue] = useState(initial);
  const { busy, error, run } = useAction();
  return (
    <>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => onSend(value.trim()));
        }}
      >
        <input
          value={value}
          onChange={(e) => setValue(upper ? e.target.value.toUpperCase() : e.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          className={`${inputClass} ${upper ? 'display text-xl tracking-[0.3em]' : ''}`}
        />
        <Button type="submit" disabled={busy || !value.trim()}>{button}</Button>
      </form>
      <ErrorNote>{error}</ErrorNote>
    </>
  );
}

/** Muestra el contenido solo con perfil creado; si no, el alta. */
export function ProfileGate({ children }: { children: ReactNode }) {
  const { session, register } = useSession();

  if (!hasServer) {
    return <EmptyState art="red" title="Sin servidor" text="Faltan los datos del servidor en el archivo .env de la app." />;
  }
  if (session) return <>{children}</>;

  return (
    <div className="card mx-auto max-w-md p-5">
      <span className="grid size-12 place-items-center rounded-2xl bg-volt text-night"><UserRound {...ICON} /></span>
      <h2 className="display mt-4 text-3xl uppercase">Elige tu nombre</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Con él jugarás la porra y el fantasy. Sin correo ni contraseña.</p>
      <OneField placeholder="Tu nombre de mánager" button="Entrar" maxLength={18} onSend={register} />
      <p className="mt-3 text-xs text-faint">
        La llave de tu cuenta se guarda solo en este dispositivo: si borras los datos del navegador, la pierdes.
      </p>
    </div>
  );
}

/** Fichas para cambiar de liga, y el botón de crear o unirse. */
export function LeagueBar({ withGlobal }: { withGlobal?: boolean }) {
  const { me, leagues, leagueId, setLeagueId, createLeague, joinLeague } = useSession();
  const [open, setOpen] = useState(false);
  const code = invitedCode();

  // Con el enlace de invitación se abre sola la ventana para unirse
  const alreadyIn = leagues.some((l) => l.code === code);
  useEffect(() => {
    if (code && me.data && !alreadyIn) setOpen(true);
  }, [code, !!me.data, alreadyIn]);

  // Sin guardar nada: una liga recién creada tarda un instante en llegar en la lista
  const selected = leagues.some((l) => l.id === leagueId) ? leagueId : withGlobal ? null : (leagues[0]?.id ?? null);

  if (me.loading) return <SkeletonRows rows={1} avatar="size-0" />;

  const chips: { id: string | null; name: string }[] = [...(withGlobal ? [{ id: null, name: 'Global' }] : []), ...leagues];
  const forms = (
    <>
      <h3 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-muted">Unirme con un código</h3>
      <OneField placeholder="CÓDIGO" button="Unirme" maxLength={6} upper initial={code ?? ''} onSend={async (v) => {
        await joinLeague(v);
        setOpen(false);
      }} />
      <h3 className="mb-2 mt-5 text-xs font-extrabold uppercase tracking-widest text-muted">Crear una liga nueva</h3>
      <OneField placeholder="Nombre de la liga" button="Crear" maxLength={30} onSend={async (v) => {
        await createLeague(v);
        setOpen(false);
      }} />
    </>
  );

  return (
    <>
      {me.error && <ErrorNote>{me.error}</ErrorNote>}
      <div className="no-scrollbar flex gap-2 overflow-x-auto py-1" role="group" aria-label="Liga">
        {chips.map((c) => {
          const on = c.id === selected;
          return (
            <motion.button
              key={c.id ?? 'global'}
              type="button"
              whileTap={{ scale: 0.95 }}
              aria-pressed={on}
              onClick={() => setLeagueId(c.id)}
              className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold ${on ? 'border-volt bg-volt/15 text-volt' : 'border-white/[0.1] bg-surface/80 text-muted'}`}
            >
              {c.name}
            </motion.button>
          );
        })}
        <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => setOpen(true)} className="flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-dashed border-white/25 px-4 text-sm font-bold">
          <Plus {...ICON} size={16} /> Liga
        </motion.button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Ligas privadas">{forms}</Sheet>
    </>
  );
}

/** Código de invitación y botón para copiar el enlace. */
export function InviteCard({ league }: { league: League }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const link = inviteLink(league.code);
  const local = /^(localhost|127\.|\[::1\])/.test(window.location.hostname);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setManual(true);
    }
  };

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs text-muted">{league.name} · {league.members} {league.members === 1 ? 'miembro' : 'miembros'}</p>
          <p className="display text-3xl tracking-[0.25em] text-volt">{league.code}</p>
        </div>
        <Button variant="ghost" onClick={copy} className="shrink-0">
          {copied ? <Check {...ICON} size={16} /> : <Copy {...ICON} size={16} />} {copied ? 'Copiado' : 'Copiar enlace'}
        </Button>
      </div>
      {manual && <input readOnly value={link} aria-label="Enlace de invitación" onFocus={(e) => e.target.select()} className={`${inputClass} mt-2 w-full`} />}
      {local && (
        <p className="mt-2 text-[11px] text-gold">
          La app aún no está publicada: el enlace solo se abre en este ordenador. Tus amigos podrán entrar cuando la publiquemos.
        </p>
      )}
    </div>
  );
}
