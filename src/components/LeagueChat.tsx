/* Chat de cada liga. Se refresca solo mientras está abierto; los avisos se montan con datos que ya hay. */
import { motion } from 'framer-motion';
import { MessageCircle, SendHorizontal, Trash2 } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { LALIGA } from '../data/competitions';
import { currentRound, kickoffOf } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { useOfficial } from '../data/live/useLeague';
import { teamById } from '../data/teams';
import { locale, rich, t } from '../i18n';
import { spring } from '../lib/core';
import { money, useFantasy } from '../lib/fantasy';
import { usePorra } from '../lib/porra';
import { rpc } from '../lib/server';
import { useSession, type League } from '../lib/session';
import { invalidate, useRemote } from '../lib/useRemote';
import { goalTime, timeline } from '../logic/chat';
import { exactFeed } from '../logic/play';
import { ErrorNote, inputClass, useAction } from './Account';
import { Avatar, ICON, Sheet, SkeletonRows } from './ui';

interface Message {
  id: number;
  user: string;
  name: string;
  body: string;
  at: string;
  leader: boolean;
  canDelete: boolean;
}

interface Notice {
  key: string;
  at: number;
  icon: string;
  text: ReactNode;
}

export function LeagueChatButton({ league }: { league: League }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t('Chat de la liga')}
        className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-volt/40 bg-volt/10 px-4 text-sm font-bold text-volt"
      >
        <MessageCircle {...ICON} size={18} /> Chat
      </motion.button>
      <Sheet open={open} onClose={() => setOpen(false)} title={league.name}>
        {open && <Chat league={league} />}
      </Sheet>
    </>
  );
}

/** Plenos de la jornada y, en las ligas de LaLiga, goles de hoy y cláusulas pagadas. */
function useNotices(league: League): Notice[] {
  const { fixtures, live } = useOfficial();
  const round = fixtures.length ? currentRound(fixtures, new Date()) : 0;
  const playing = fixtures.some((f) => f.live);
  const porra = usePorra(league.id, round, playing);
  // El directo que se sigue aquí es el de LaLiga: en otras ligas sus goles no vienen a cuento
  const spain = (league.competition ?? LALIGA.code) === LALIGA.code;
  const fantasy = useFantasy(spain ? league.id : undefined, round, playing);
  const versus = (home: string, away: string) => `${teamById(home).name} - ${teamById(away).name}`;
  const today = new Date().toDateString();

  const goals: Notice[] = Object.values(spain ? live.matches : {})
    .filter((m) => new Date(m.kickoff).toDateString() === today)
    .flatMap((m) =>
      m.events
        .filter((e) => e.kind === 'gol' || e.kind === 'penalti' || e.kind === 'propia')
        .map((e) => ({
          key: `gol:${m.id}:${e.minute}:${e.player}`,
          at: goalTime(m.kickoff, e.minute),
          icon: '⚽',
          text: rich(e.kind === 'propia' ? 'Gol en propia de {player}: {match} ({minute})' : '¡Gol de {player}! {match} ({minute})', {
            player: <b className="text-ink">{e.player}</b>,
            match: versus(m.home, m.away),
            minute: e.minute,
          }),
        })),
    );

  const names = new Map((porra.data?.ranking ?? []).map((r) => [r.id, r.name]));
  const finished = fixtures.filter((f) => f.round === round && !!f.score && !f.live);
  const exact: Notice[] = exactFeed(finished.map((f) => ({ key: matchKey(f), score: f.score! })), porra.data?.predictions ?? []).map((x) => {
    const match = finished.find((f) => matchKey(f) === x.match)!;
    return {
      key: `pleno:${x.match}:${x.user}`,
      // El pleno se sabe al acabar el partido
      at: kickoffOf(match).getTime() + 115 * 60_000,
      icon: '🔥',
      text: rich('{who} ha clavado el {score} del {match} (+{points} pts)', {
        who: <b className="text-gold">{names.get(x.user) ?? '?'}</b>,
        score: <b className="display text-base">{x.home}-{x.away}</b>,
        match: versus(match.home, match.away),
        points: <b>{x.points}</b>,
      }),
    };
  });

  const clauses: Notice[] = (fantasy.data?.news ?? [])
    .filter((n) => n.reason === 'clausula')
    .map((n) => ({
      key: `clausula:${n.at}:${n.player}`,
      at: Date.parse(n.at),
      icon: '💸',
      text: rich('{who} ha pagado la cláusula de {player} por {amount}', {
        who: <b className="text-ink">{n.who}</b>,
        player: <b className="text-ink">{n.player}</b>,
        amount: <b className="text-gold">{money(n.amount)}</b>,
      }),
    }));

  return [...goals, ...exact, ...clauses];
}

function Chat({ league }: { league: League }) {
  const { session } = useSession();
  const auth = { p_token: session!.token, p_league: league.id };
  const chat = useRemote(`chat:${session!.id}:${league.id}`, () => rpc<Message[]>('botin_chat', auth), 5000);
  const entries = timeline(chat.data ?? [], useNotices(league));
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<number>();
  const { busy, error, run } = useAction();
  const list = useRef<HTMLUListElement>(null);
  /** Solo se baja solo si ya se estaba abajo: no se interrumpe a quien lee hacia atrás */
  const stuck = useRef(true);
  const last = entries.at(-1);
  const newest = last && (last.type === 'message' ? `m${last.message.id}` : last.notice.key);

  useLayoutEffect(() => {
    const box = list.current;
    if (box && stuck.current) box.scrollTop = box.scrollHeight;
  }, [newest, entries.length]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    if (await run(() => rpc('botin_chat_send', { ...auth, p_body: body }))) {
      setText('');
      stuck.current = true;
      invalidate();
    }
  };
  const remove = (id: number) => {
    if (asked !== id) return setAsked(id);
    setAsked(undefined);
    void run(async () => {
      await rpc('botin_chat_delete', { ...auth, p_id: id });
      invalidate();
    });
  };
  const time = (at: number) =>
    new Date(at).toLocaleString(locale(), new Date(at).toDateString() === new Date().toDateString()
      ? { hour: '2-digit', minute: '2-digit' }
      : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="flex flex-col gap-2">
      <ul
        ref={list}
        role="log"
        aria-label={t('Chat de la liga')}
        onScroll={(e) => {
          const box = e.currentTarget;
          stuck.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        }}
        className="no-scrollbar h-[min(52dvh,28rem)] space-y-2 overflow-y-auto overscroll-contain rounded-2xl bg-black/30 p-2"
      >
        {chat.loading && <li><SkeletonRows rows={4} avatar="size-8" /></li>}
        {chat.error && <li className="p-3 text-center text-sm text-gold">{t(chat.error)}</li>}
        {chat.data && !entries.length && <li className="p-6 text-center text-sm text-muted">{t('Todavía no hay mensajes. Rompe el hielo.')}</li>}
        {entries.map((entry) => {
          if (entry.type === 'notice') {
            return (
              <li key={entry.notice.key} className="mx-auto flex w-fit max-w-[92%] items-start gap-1.5 rounded-xl border border-gold/25 bg-gold/10 px-3 py-1.5 text-xs text-muted">
                <span aria-hidden>{entry.notice.icon}</span>
                <span>{entry.notice.text} <span className="text-faint">· {time(entry.at)}</span></span>
              </li>
            );
          }
          const m = entry.message;
          const mine = m.user === session!.id;
          return (
            <motion.li key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
              <Avatar name={m.name} size={30} color={m.leader ? '#F5B73B' : '#00F58C'} />
              <div className={`min-w-0 max-w-[78%] rounded-2xl border px-3 py-1.5 ${mine ? 'border-volt/30 bg-volt/10' : 'border-white/[0.08] bg-white/[0.05]'}`}>
                <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-bold">
                  <span className={m.leader ? 'text-gold' : 'text-muted'}>{m.name}</span>
                  {m.leader && <span className="rounded-full bg-gold px-1.5 text-[9px] font-extrabold text-night">👑 {t('LÍDER')}</span>}
                  <span className="font-normal text-faint">{time(entry.at)}</span>
                </p>
                <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
              </div>
              {m.canDelete && (
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  aria-label={asked === m.id ? t('Toca otra vez para borrar') : t('Borrar mensaje')}
                  className={`grid min-h-8 min-w-8 shrink-0 place-items-center rounded-full ${asked === m.id ? 'bg-crimson text-white' : 'text-faint hover:text-crimson'}`}
                >
                  <Trash2 {...ICON} size={14} />
                </button>
              )}
            </motion.li>
          );
        })}
      </ul>

      <form onSubmit={send} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          placeholder={t('Escribe un mensaje')}
          aria-label={t('Escribe un mensaje')}
          autoComplete="off"
          enterKeyHint="send"
          className={inputClass}
        />
        <button type="submit" disabled={busy || !text.trim()} aria-label={t('Enviar')} className="grid size-11 shrink-0 place-items-center rounded-full bg-volt text-night disabled:opacity-40">
          <SendHorizontal {...ICON} size={18} />
        </button>
      </form>
      {text.length > 250 && <p className="text-right text-[11px] text-muted">{text.length}/300</p>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
