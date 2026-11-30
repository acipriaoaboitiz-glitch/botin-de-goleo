/* Alta de perfil y gestión de ligas privadas. Lo usan la porra y el fantasy. */
import { motion } from 'framer-motion';
import { Check, Copy, Globe2, Plus, Trash2, UserRound } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { COMPETITIONS, competitionByCode, LALIGA } from '../data/competitions';
import { competitionName, WORLD } from '../lib/competition';
import { hasServer } from '../lib/server';
import { invitedCode, inviteLink, useSession, type League } from '../lib/session';
import { Flag } from './club';
import { LeagueChatButton } from './LeagueChat';
import { Button, EmptyState, ICON, Sheet, SkeletonRows } from './ui';
import { t } from '../i18n';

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
      setError(t((e as Error).message));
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
    return <EmptyState art="red" title={t('Sin servidor')} text={t('Faltan los datos del servidor en el archivo .env de la app.')} />;
  }
  if (session) return <>{children}</>;

  return (
    <div className="card mx-auto max-w-md p-5">
      <span className="grid size-12 place-items-center rounded-2xl bg-volt text-night"><UserRound {...ICON} /></span>
      <h2 className="display mt-4 text-3xl uppercase">{t('Elige tu nombre')}</h2>
      <p className="mb-4 mt-1 text-sm text-muted">{t('Con él jugarás la porra y el fantasy. Sin correo ni contraseña.')}</p>
      <OneField placeholder={t('Tu nombre de mánager')} button={t('Entrar')} maxLength={18} onSend={register} />
      <p className="mt-3 text-xs text-faint">
        {t('La llave de tu cuenta se guarda solo en este dispositivo: si borras los datos del navegador, la pierdes.')}
      </p>
    </div>
  );
}

/** Bandera del país de la liga, o el globo de la Superliga. */
const CompetitionIcon = ({ code }: { code: string }) => (
  <span aria-hidden className="shrink-0">
    {code === WORLD ? <Globe2 size={18} className="text-gold" /> : <Flag nation={competitionByCode(code).nation} size={18} />}
  </span>
);

/** Fichas para cambiar de liga, y el botón de crear o unirse. */
export function LeagueBar({ withGlobal }: { withGlobal?: boolean }) {
  const { me, leagues, leagueId, setLeagueId, createLeague, joinLeague } = useSession();
  const [open, setOpen] = useState(false);
  const [competition, setCompetition] = useState(LALIGA.code);
  const code = invitedCode();

  // Con el enlace de invitación se abre sola la ventana para unirse
  const alreadyIn = leagues.some((l) => l.code === code);
  useEffect(() => {
    if (code && me.data && !alreadyIn) setOpen(true);
  }, [code, !!me.data, alreadyIn]);

  // Sin guardar nada: una liga recién creada tarda un instante en llegar en la lista
  const selected = leagues.some((l) => l.id === leagueId) ? leagueId : withGlobal ? null : (leagues[0]?.id ?? null);

  if (me.loading) return <SkeletonRows rows={1} avatar="size-0" />;

  const current = leagues.find((l) => l.id === selected);

  const chips: { id: string | null; name: string; competition?: string }[] = [...(withGlobal ? [{ id: null, name: t('Global') }] : []), ...leagues];
  const forms = (
    <>
      <h3 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-muted">{t('Unirme con un código')}</h3>
      <OneField placeholder={t('CÓDIGO')} button={t('Unirme')} maxLength={6} upper initial={code ?? ''} onSend={async (v) => {
        await joinLeague(v);
        setOpen(false);
      }} />
      <h3 className="mb-2 mt-5 text-xs font-extrabold uppercase tracking-widest text-muted">{t('Crear una liga nueva')}</h3>
      <p className="mb-2 text-xs text-muted">{t('Jugadores del fantasy')}</p>
      <div className="mb-3 grid grid-cols-2 gap-2" role="group" aria-label={t('Competición')}>
        {COMPETITIONS.map(({ code: c }, i) => (
          <motion.button
            key={c}
            type="button"
            aria-pressed={c === competition}
            onClick={() => setCompetition(c)}
            whileTap={{ scale: 0.94 }}
            className={`flex min-h-11 items-center gap-2 rounded-2xl border px-3 text-left text-[13px] font-bold ${c === competition ? 'border-volt bg-volt/15 text-ink' : 'border-white/[0.1] text-muted'} ${i === COMPETITIONS.length - 1 && i % 2 === 0 ? 'col-span-2 justify-center' : ''}`}
          >
            <CompetitionIcon code={c} />
            <span className="truncate">{competitionName(c)}</span>
          </motion.button>
        ))}
      </div>
      <OneField placeholder={t('Nombre de la liga')} button={t('Crear')} maxLength={30} onSend={async (v) => {
        await createLeague(v, competition);
        setOpen(false);
      }} />
    </>
  );

  return (
    <>
      {me.error && <ErrorNote>{t(me.error)}</ErrorNote>}
      <div className="flex items-center gap-2">
      <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto py-1" role="group" aria-label={t('Liga')}>
        {chips.map((c) => {
          const on = c.id === selected;
          return (
            <motion.button
              key={c.id ?? 'global'}
              type="button"
              aria-pressed={on}
              onClick={() => setLeagueId(c.id)}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-bold ${on ? 'border-volt bg-volt/15 text-volt' : 'border-white/[0.1] bg-surface/80 text-muted'}`}
            >
              {c.competition && c.competition !== LALIGA.code && <CompetitionIcon code={c.competition} />}
              {c.name}
            </motion.button>
          );
        })}
        <motion.button type="button" onClick={() => setOpen(true)} className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-dashed border-white/25 px-4 text-sm font-bold">
          <Plus {...ICON} size={16} /> {t('Liga')}
        </motion.button>
      </div>
      {current && <LeagueChatButton key={current.id} league={current} />}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Ligas privadas')}>{forms}</Sheet>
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
          <p className="truncate text-xs text-muted">{league.name} · {league.members} {league.members === 1 ? t('miembro') : t('miembros')}</p>
          <p className="display text-3xl tracking-[0.25em] text-volt">{league.code}</p>
        </div>
        <Button variant="ghost" onClick={copy} className="shrink-0">
          {copied ? <Check {...ICON} size={16} /> : <Copy {...ICON} size={16} />} {copied ? t('Copiado') : t('Copiar enlace')}
        </Button>
      </div>
      {manual && <input readOnly value={link} aria-label={t('Enlace de invitación')} onFocus={(e) => e.target.select()} className={`${inputClass} mt-2 w-full`} />}
      {league.owner && <DeleteLeague league={league} />}
      {local && (
        <p className="mt-2 text-[11px] text-gold">
          {t('La app aún no está publicada: el enlace solo se abre en este ordenador. Tus amigos podrán entrar cuando la publiquemos.')}
        </p>
      )}
    </div>
  );
}

/** Borrar la liga entera. Solo lo ve quien la creó, y pide escribir su nombre. */
function DeleteLeague({ league }: { league: League }) {
  const { deleteLeague } = useSession();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const { busy, error, run } = useAction();
  const sure = typed.trim() === league.name.trim();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTyped('');
          setOpen(true);
        }}
        className="mt-2 flex items-center gap-1.5 text-xs font-bold text-crimson underline-offset-4 hover:underline"
      >
        <Trash2 {...ICON} size={14} /> {t('Borrar liga')}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Borrar liga')}>
        <p className="rounded-2xl border border-crimson/50 bg-crimson/10 p-3 text-sm">
          {t('Vas a borrar «{league}» para todos sus miembros. Se pierden plantillas, saldo, mercado y chat. Los pronósticos de la porra se conservan. No se puede deshacer.', { league: league.name })}
        </p>
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (sure) void run(() => deleteLeague(league.id));
          }}
        >
          <label className="block text-xs font-bold text-muted">
            {t('Escribe el nombre de la liga para confirmar')}
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={league.name} autoComplete="off" className={`${inputClass} mt-1 w-full text-ink`} />
          </label>
          <Button type="submit" variant="danger" disabled={!sure || busy} className="w-full">{t('Borrar para siempre')}</Button>
        </form>
        <ErrorNote>{error}</ErrorNote>
      </Sheet>
    </>
  );
}
