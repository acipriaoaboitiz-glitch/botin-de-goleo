/*
 * La sala privada del TikTakToe: quien la crea recibe un código de cuatro cifras y juega con la ✕;
 * quien lo escribe entra y juega con la ◯. El tablero lo lleva el que la crea, y el otro le manda
 * sus jugadas.
 */
import { motion } from 'framer-motion';
import { DoorOpen, LogOut, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { useGamePlayers } from '../lib/arcade';
import { spring } from '../lib/core';
import { hasRooms, openRoom, type Room } from '../lib/rooms';
import { makeGrid } from '../logic/arcade';
import { claim, isOver, newDuel, pass, roomCode, type Duel } from '../logic/tictactoe';
import { DuelView } from './tictactoe';
import { Button, ICON } from './ui';

type Data = ReturnType<typeof useGamePlayers>;

/** Sin noticias durante este tiempo, se da por ido */
const GONE = 12_000;
const myId = () => Math.random().toString(36).slice(2, 10);

interface Message {
  id: string;
  to?: string;
  cell?: number;
  player?: GamePlayer;
}
interface State {
  host: string;
  guest?: string;
  /** Con qué jugadores se juega, para que los dos busquen en la misma lista */
  mode: string;
  duel: Duel<GamePlayer>;
}

export function TicTacRoom({ data }: { data: Data }) {
  const [seat, setSeat] = useState<{ role: 'host' | 'guest'; code: string }>();
  const [typed, setTyped] = useState('');
  if (!hasRooms) return <p className="card p-5 text-center text-sm text-muted">{t('Las salas necesitan conexión con el servidor.')}</p>;
  const leave = () => setSeat(undefined);

  if (seat?.role === 'host') return <Host key={seat.code} data={data} code={seat.code} onTaken={() => setSeat({ role: 'host', code: roomCode() })} onLeave={leave} />;
  if (seat) return <Guest data={data} code={seat.code} onLeave={leave} />;

  return (
    <div className="space-y-3">
      <motion.button type="button" onClick={() => setSeat({ role: 'host', code: roomCode() })} whileTap={{ scale: 0.97 }} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="card flex w-full items-center gap-3 !border-volt/50 p-4 text-left">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-volt text-night"><Plus size={26} strokeWidth={2.5} aria-hidden /></span>
        <span>
          <span className="display block text-2xl uppercase italic leading-none">{t('Crear sala')}</span>
          <span className="mt-1 block text-xs text-muted">{t('Te damos un código de 4 cifras para tu amigo.')}</span>
        </span>
      </motion.button>
      <form
        className="card space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.length === 4) setSeat({ role: 'guest', code: typed });
        }}
      >
        <label className="block">
          <span className="display block text-2xl uppercase italic leading-none">{t('Unirse a una sala')}</span>
          <span className="mt-1 block text-xs text-muted">{t('Escribe el código de 4 cifras.')}</span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0000"
            className="display mt-3 w-full rounded-2xl border border-white/20 bg-black/40 py-3 text-center text-4xl tracking-[0.4em] tabular-nums text-ink outline-none focus:border-volt"
          />
        </label>
        <Button type="submit" disabled={typed.length !== 4} className="w-full"><DoorOpen {...ICON} size={18} />{t('Entrar')}</Button>
      </form>
    </div>
  );
}

function Banner({ code, text, good, onLeave }: { code: string; text: string; good: boolean; onLeave: () => void }) {
  return (
    <div className="card mb-3 flex items-center gap-3 !p-3">
      <span className="text-center">
        <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Sala')}</span>
        <span className="display block select-all text-4xl leading-none tracking-widest tabular-nums text-gold">{code}</span>
      </span>
      <span role="status" className={`min-w-0 flex-1 text-xs font-bold ${good ? 'text-volt' : 'animate-pulse text-gold motion-reduce:animate-none'}`}>{text}</span>
      <button type="button" onClick={onLeave} aria-label={t('Salir de la sala')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
        <LogOut {...ICON} size={18} />
      </button>
    </div>
  );
}

function Host({ data, code, onTaken, onLeave }: { data: Data; code: string; onTaken: () => void; onLeave: () => void }) {
  const [me] = useState(myId);
  const [duel, setDuel] = useState(() => {
    const grid = makeGrid(data.all);
    return grid && newDuel<GamePlayer>(grid);
  });
  const [online, setOnline] = useState(false);
  const [here, setHere] = useState(false);
  /** Lo que mira quien escucha la sala, siempre al día */
  const live = useRef<{ duel: typeof duel; guest?: string; seen: number }>({ duel, seen: 0 });
  const room = useRef<Room>(undefined);

  const publish = () => {
    const s = live.current;
    if (s.duel) room.current?.send('state', { host: me, guest: s.guest, mode: data.mode, duel: s.duel } satisfies State);
  };
  const apply = (next: Duel<GamePlayer> | undefined) => {
    if (next) {
      live.current.duel = next;
      setDuel(next);
    }
    publish();
  };
  const again = () => {
    const grid = makeGrid(data.all);
    if (grid && live.current.duel) apply(newDuel(grid, live.current.duel));
  };

  useEffect(() => {
    const joined = openRoom(`ttt-${code}`, (event, raw) => {
      const msg = raw as Message;
      const s = live.current;
      if (event === 'claim') {
        if (msg.id !== me) joined.send('taken', { id: me, to: msg.id });
        return;
      }
      if (event === 'taken') {
        if (msg.to === me) onTaken();
        return;
      }
      if (event === 'hello') {
        if (s.guest && s.guest !== msg.id && Date.now() - s.seen < GONE) {
          joined.send('full', { id: me, to: msg.id });
          return;
        }
        s.guest = msg.id;
        s.seen = Date.now();
        setHere(true);
        publish();
        return;
      }
      if (!s.duel || msg.id !== s.guest) return;
      s.seen = Date.now();
      if (event === 'move' && msg.player) apply(claim(s.duel, 'O', msg.cell!, msg.player));
      else if (event === 'pass') apply(pass(s.duel, 'O'));
      else if (event === 'again' && isOver(s.duel)) again();
      else if (event === 'bye') {
        s.guest = undefined;
        setHere(false);
      }
    }, (ok) => {
      setOnline(ok);
      // Por si ya hubiera una sala con ese código
      if (ok) joined.send('claim', { id: me });
    });
    room.current = joined;
    const timer = setInterval(() => {
      const s = live.current;
      if (s.guest) setHere(Date.now() - s.seen < GONE);
    }, 2000);
    return () => {
      clearInterval(timer);
      joined.send('bye', { id: me });
      joined.close();
    };
  }, []);

  if (!duel) return <p className="card p-5 text-center text-sm text-muted">{t('No se pudo montar un tablero con las plantillas actuales.')}</p>;
  return (
    <>
      <Banner code={code} good={online && here} onLeave={onLeave} text={!online ? t('Conectando…') : here ? t('Tu rival está dentro.') : t('Dale este código a tu amigo. Esperando…')} />
      <DuelView players={data.all} duel={duel} me="X" names={{ X: t('Tú'), O: t('Rival') }} locked={!here} onClaim={(cell, p) => apply(claim(live.current.duel!, 'X', cell, p))} onPass={() => apply(pass(live.current.duel!, 'X'))} onAgain={again} />
    </>
  );
}

type Trouble = 'missing' | 'full' | 'lost' | 'closed';

function Guest({ data, code, onLeave }: { data: Data; code: string; onLeave: () => void }) {
  const [me] = useState(myId);
  const [state, setState] = useState<State>();
  const [trouble, setTrouble] = useState<Trouble>();
  const room = useRef<Room>(undefined);
  // Se busca en la misma lista de jugadores que quien creó la sala
  const search = useGamePlayers(state?.mode ?? data.mode);

  useEffect(() => {
    const since = Date.now();
    let seen = 0;
    let host: string | undefined;
    const joined = openRoom(`ttt-${code}`, (event, raw) => {
      if (event === 'state') {
        const next = raw as State;
        if (next.guest !== me) return;
        host = next.host;
        seen = Date.now();
        setState(next);
        setTrouble(undefined);
      } else if (event === 'full' && (raw as Message).to === me) setTrouble('full');
      else if (event === 'bye' && (raw as Message).id === host) {
        seen = 0;
        setTrouble('closed');
      }
    }, (ok) => {
      if (ok) joined.send('hello', { id: me });
    });
    room.current = joined;
    // Cada poco se saluda: así el anfitrión sabe que sigues y repite el tablero por si se perdió algo
    const timer = setInterval(() => {
      joined.send('hello', { id: me });
      if (!host) {
        if (Date.now() - since > 8000) setTrouble((now) => now ?? 'missing');
      } else if (seen && Date.now() - seen > GONE) setTrouble('lost');
    }, 3000);
    return () => {
      clearInterval(timer);
      joined.send('bye', { id: me });
      joined.close();
    };
  }, []);

  const say = (event: string, extra: object = {}) => room.current?.send(event, { id: me, ...extra });
  const text = trouble === 'missing' ? t('No hay ninguna sala con ese código.')
    : trouble === 'full' ? t('La sala ya está llena.')
    : trouble === 'lost' ? t('Se ha perdido la conexión con la sala.')
    : trouble === 'closed' ? t('Quien creó la sala se ha ido.')
    : state ? t('Estás dentro de la sala.') : t('Conectando…');

  return (
    <>
      <Banner code={code} good={!!state && !trouble} text={text} onLeave={onLeave} />
      {state && <DuelView players={search.all} duel={state.duel} me="O" names={{ X: t('Rival'), O: t('Tú') }} locked={!!trouble} onClaim={(cell, player) => say('move', { cell, player })} onPass={() => say('pass')} onAgain={() => say('again')} />}
    </>
  );
}
