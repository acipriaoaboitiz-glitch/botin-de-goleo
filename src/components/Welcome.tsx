/* La entrada: el logo y tres caminos (entrar, crear cuenta o seguir como invitado). */
import { motion } from 'framer-motion';
import { ChevronLeft, Eye, EyeOff, LogIn, MailCheck, UserPlus, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LANGS, t } from '../i18n';
import { askReset, enterWith, newPassword, returned, signIn, signOut, signUp } from '../lib/auth';
import { spring } from '../lib/core';
import { hasServer } from '../lib/server';
import { useSession, type Session } from '../lib/session';
import { useSettings } from '../lib/settings';
import { useStored } from '../lib/storage';
import { MIN_PASSWORD, validEmail } from '../logic/authReturn';
import { ErrorNote, inputClass, useAction } from './Account';
import { Flag } from './club';
import { Button, ICON, Sheet } from './ui';

type Mode = 'login' | 'signup' | 'forgot' | 'sent' | 'password';

/** Se muestra antes de nada a quien no tiene cuenta ni ha elegido entrar como invitado. */
export function Welcome() {
  const { session } = useSession();
  const [guest, setGuest] = useStored('invitado', false);
  const [settings, set] = useSettings();
  const [mode, setMode] = useState<Mode | undefined>(returned?.kind === 'recovery' ? 'password' : undefined);
  const [finished, setFinished] = useState(false);
  const arriving = returned?.kind === 'in' && !finished;
  const { run, error } = useAction();
  const { adopt } = useSession();

  // Desde el enlace de confirmación se entra solo
  useEffect(() => {
    if (returned?.kind !== 'in') return;
    const { token } = returned;
    void run(async () => adopt(await enterWith(token, session?.token))).finally(() => setFinished(true));
  }, []);

  const recovering = mode === 'password' && !finished;
  const needed = hasServer && (recovering || (!session && !guest));
  if (!needed) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={t('Entrar en Botín de Goleo')} className="no-scrollbar fixed inset-0 z-[60] overflow-y-auto bg-night" style={{ backgroundImage: 'radial-gradient(60% 45% at 50% 12%, color-mix(in srgb, var(--tint) 26%, transparent), transparent)' }}>
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col items-center justify-center gap-4 px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1.5rem)]">
        <div role="group" aria-label={t('Idioma')} className="flex flex-wrap justify-center gap-1">
          {LANGS.map((l) => (
            <button key={l.id} type="button" lang={l.id} aria-label={l.label} aria-pressed={settings.lang === l.id} onClick={() => set({ lang: l.id })} className={`grid size-11 place-items-center rounded-full border ${settings.lang === l.id ? 'border-volt bg-volt/15' : 'border-transparent opacity-60'}`}>
              <Flag nation={l.flag} size={24} />
            </button>
          ))}
        </div>

        <motion.img
          src="./icon.svg"
          alt=""
          className="size-32 rounded-[2rem] drop-shadow-[0_0_45px_rgb(0_245_140/0.45)]"
          initial={{ scale: 0.4, opacity: 0, rotate: -25 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 180, damping: 14 }}
        />
        <h1 className="display text-center text-5xl uppercase leading-none">Botín <span className="text-volt">de Goleo</span></h1>

        {arriving ? (
          <p className="text-sm text-muted">{t('Entrando en tu cuenta…')}</p>
        ) : mode ? (
          <motion.div key={mode} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="card w-full p-4">
            {!recovering && (
              <button type="button" onClick={() => setMode(undefined)} className="mb-2 flex items-center gap-1 text-xs font-bold text-muted">
                <ChevronLeft {...ICON} size={16} /> {t('Volver')}
              </button>
            )}
            <AuthForm mode={mode} setMode={setMode} onDone={() => setFinished(true)} />
          </motion.div>
        ) : (
          <>
            <p className="text-center text-sm text-muted">{t('Directo, porra, fantasy y minijuegos de siete ligas.')}</p>
            <div className="w-full space-y-2">
              <Button className="w-full !py-3" onClick={() => setMode('login')}><LogIn {...ICON} size={18} /> {t('Iniciar sesión')}</Button>
              <Button variant="ghost" className="w-full !py-3" onClick={() => setMode('signup')}><UserPlus {...ICON} size={18} /> {t('Crear cuenta')}</Button>
              <button type="button" onClick={() => setGuest(true)} className="flex w-full items-center justify-center gap-2 py-2 text-sm font-bold text-muted underline underline-offset-4">
                <UserRound {...ICON} size={16} /> {t('Entrar como invitado')}
              </button>
            </div>
          </>
        )}
        <ErrorNote>{returned?.kind === 'error' ? t(returned.message) : error}</ErrorNote>
      </div>
    </div>
  );
}

const Title = ({ children }: { children: ReactNode }) => <h2 className="display mb-3 text-2xl uppercase">{children}</h2>;

function PasswordInput({ value, onChange, label, fresh }: { value: string; onChange: (v: string) => void; label: string; fresh?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative flex">
      <input
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        autoComplete={fresh ? 'new-password' : 'current-password'}
        maxLength={72}
        className={`${inputClass} w-full !pr-12`}
      />
      <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? t('Ocultar contraseña') : t('Ver contraseña')} className="absolute right-0 top-0 grid size-11 place-items-center text-muted">
        {shown ? <EyeOff {...ICON} size={18} /> : <Eye {...ICON} size={18} />}
      </button>
    </span>
  );
}

/** Los formularios, iguales en la entrada y en el menú. */
function AuthForm({ mode, setMode, onDone }: { mode: Mode; setMode: (m: Mode) => void; onDone: () => void }) {
  const { session, adopt } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(session?.name ?? '');
  const { busy, error, run, setError } = useAction();
  // La cuenta que ya hubiera en este móvil se enlaza, con sus ligas
  const link = session?.email ? undefined : session?.token;
  const done = (next: Session) => {
    adopt(next);
    onDone();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode !== 'password' && !validEmail(email)) return setError(t('Ese correo no vale'));
    if ((mode === 'signup' || mode === 'password') && password.length < MIN_PASSWORD) return setError(t('La contraseña necesita al menos {n} caracteres', { n: MIN_PASSWORD }));
    if (mode === 'signup' && !name.trim()) return setError(t('Escribe un nombre'));
    void run(async () => {
      if (mode === 'login') done(await signIn(email, password, link));
      else if (mode === 'forgot') {
        await askReset(email);
        setMode('sent');
      } else if (mode === 'password' && returned?.kind === 'recovery') done(await newPassword(returned.token, password, link));
      else if (mode === 'signup') {
        const result = await signUp(email, password, name, link);
        if (result === 'confirm') setMode('sent');
        else done(result);
      }
    });
  };

  if (mode === 'sent') {
    return (
      <div className="space-y-2 text-center">
        <MailCheck {...ICON} size={40} className="mx-auto text-volt" />
        <p className="text-sm">{t('Si el correo es correcto, te llegará un enlace. Ábrelo en este mismo dispositivo.')}</p>
        <p className="text-xs text-muted">{t('Mira también en la carpeta de spam.')}</p>
      </div>
    );
  }

  const titles = { login: t('Iniciar sesión'), signup: t('Crear cuenta'), forgot: t('Recuperar contraseña'), password: t('Contraseña nueva') };
  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <Title>{titles[mode]}</Title>
      {mode === 'signup' && (
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={18} placeholder={t('Tu nombre de mánager')} aria-label={t('Tu nombre de mánager')} autoComplete="nickname" className={`${inputClass} w-full`} />
      )}
      {mode !== 'password' && (
        <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('Correo')} aria-label={t('Correo')} autoComplete="email" className={`${inputClass} w-full`} />
      )}
      {mode !== 'forgot' && (
        <PasswordInput value={password} onChange={setPassword} fresh={mode !== 'login'} label={mode === 'password' ? t('Contraseña nueva') : t('Contraseña')} />
      )}
      <Button type="submit" disabled={busy} className="w-full">
        {mode === 'login' ? t('Entrar') : mode === 'signup' ? t('Crear cuenta') : mode === 'forgot' ? t('Enviar enlace') : t('Guardar contraseña')}
      </Button>
      {mode === 'login' && (
        <button type="button" onClick={() => setMode('forgot')} className="block w-full py-1 text-xs font-bold text-muted underline underline-offset-4">
          {t('¿Has olvidado la contraseña?')}
        </button>
      )}
      <ErrorNote>{error}</ErrorNote>
    </form>
  );
}

/** En el menú: tu cuenta de correo, o cómo ponerla. */
export function AccountCard() {
  const { session, leave } = useSession();
  const [mode, setMode] = useState<Mode>();
  const { busy, error, run } = useAction();
  if (!hasServer) return null;

  return (
    <div className="card p-4">
      {session?.email ? (
        <>
          <p className="truncate text-sm">{t('Conectado como {email}', { email: session.email })}</p>
          <Button
            variant="ghost"
            disabled={busy}
            className="mt-2"
            onClick={() => void run(async () => {
              await signOut(session.token);
              leave();
            })}
          >
            {t('Cerrar sesión')}
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            {session ? t('Tu cuenta solo está en este dispositivo. Ponle un correo para no perderla: tus ligas se quedan.') : t('Estás como invitado. Con una cuenta no pierdes nada al cambiar de móvil.')}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button onClick={() => setMode('signup')}>{t('Crear cuenta')}</Button>
            <Button variant="ghost" onClick={() => setMode('login')}>{t('Iniciar sesión')}</Button>
          </div>
        </>
      )}
      <ErrorNote>{error}</ErrorNote>
      <Sheet open={!!mode} onClose={() => setMode(undefined)} title={t('Tu cuenta')}>
        {mode && <AuthForm mode={mode} setMode={setMode} onDone={() => setMode(undefined)} />}
      </Sheet>
    </div>
  );
}
