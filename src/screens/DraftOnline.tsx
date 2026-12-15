/*
 * Partidos online con Mi equipo (el que montas con las cartas de tus sobres): se publica en el servidor
 * con un código, y con él te retan tus amigos; también puedes buscar un rival de tu nivel entre los
 * equipos de los demás. Cada victoria da 3 puntos en la clasificación y monedas. Si hay empate, penaltis.
 */
import { Copy, Search, Share2, Shield, Swords, Trophy, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScreenProps } from '../App';
import { ErrorNote, inputClass, ProfileGate, useAction } from '../components/Account';
import { GameShell } from '../components/arcade';
import { DraftBoard } from '../components/DraftBoard';
import { DraftTournament, type Played, type Rival, type Starter } from '../components/DraftTournament';
import { shapeName } from '../components/DraftIntro';
import { Button, ICON } from '../components/ui';
import { DRAFT_SHAPES, type DraftShape } from '../data/formations';
import type { GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { castFrom, useRewards, type useGamePlayers } from '../lib/arcade';
import { useCollection } from '../lib/collection';
import { boardOf, challengeInLink, challengeLink, publishTeam, randomOpponent, reportGame, teamByCode, type Board, type OnlineRecord, type Opponent, type PublishedTeam } from '../lib/draftOnline';
import { toast } from '../lib/fx';
import { useIdols } from '../lib/idols';
import { useSession } from '../lib/session';
import { useStored } from '../lib/storage';
import { ratingsFor } from '../logic/ratings';
import { BENCH_KEYS, chemistryOf, levelOfSquad, RESERVE_KEYS, resolve, type MyTeam } from '../logic/squad';
import { fmtCoins, paid } from '../logic/arcade';

/** Monedas por partido online */
const WIN_COINS = 40;
const LOSS_COINS = 10;

export function DraftOnline({ go }: ScreenProps) {
  return (
    <GameShell title={t('Partidos online')} kicker={t('Tu equipo contra el de los demás')} go={go} back="draft" only="todo">
      {(data) => <ProfileGate><Lobby data={data} go={go} /></ProfileGate>}
    </GameShell>
  );
}

const starter = (card: GamePlayer, rating: number): Starter => ({ id: card.id, position: card.position, rating, card });

/** El equipo de otro, listo para jugarle */
function rivalOf(o: Opponent): Rival {
  const xi = o.team.xi.map((c) => starter(c.card, c.rating));
  const star = [...xi].sort((a, b) => b.rating - a.rating)[0];
  return { name: o.name, level: o.rating, chemistry: o.chemistry, star: star.card, starRating: star.rating, xi };
}

function Lobby({ data, go }: { data: ReturnType<typeof useGamePlayers>; go: ScreenProps['go'] }) {
  const { session } = useSession();
  const token = session!.token;
  const cast = useIdols(data);
  const pool = useMemo(() => castFrom(cast), [cast]);
  const ratings = useMemo(() => ratingsFor(cast.all, (team) => teamById(team).name), [cast]);
  const rating = (p: GamePlayer) => ratings.get(p.id) ?? 62;
  const [collection] = useCollection();
  const [saved] = useStored<MyTeam>('mi-equipo', { shape: '4-3-3', at: {} });
  const { award } = useRewards();

  const cards = useMemo(() => {
    const mine = new Set(collection.cards);
    return new Map(pool.filter((p) => mine.has(p.id)).map((p) => [p.id, p]));
  }, [pool, collection.cards]);
  const shape: DraftShape = DRAFT_SHAPES[saved.shape] ? saved.shape : '4-3-3';
  const slots = DRAFT_SHAPES[shape];
  const now = resolve({ shape, at: saved.at }, cards);
  const xi = Object.fromEntries(slots.flatMap((s) => (now[s.id] ? [[s.id, now[s.id]]] : [])));
  const subs = [...BENCH_KEYS, ...RESERVE_KEYS].flatMap((key) => (now[key] ? [now[key]] : []));
  const chemistry = chemistryOf(xi, slots).total;
  const level = levelOfSquad(xi, slots, undefined, subs, rating);
  const complete = Object.keys(xi).length === slots.length;
  const squad = slots.flatMap((s) => (xi[s.id] ? [starter(xi[s.id], rating(xi[s.id]))] : []));

  const [record, setRecord] = useState<OnlineRecord>();
  const [board, setBoard] = useState<Board>();
  const [rival, setRival] = useState<Opponent>();
  const [match, setMatch] = useState<Played>();
  /** El partido al día, también justo después de la tanda (el estado aún no ha cambiado) */
  const last = useRef<Played>(undefined);
  const kickOff = (m: Played) => {
    last.current = m;
    setMatch(m);
  };
  const [code, setCode] = useState(() => challengeInLink() ?? '');
  const finding = useAction();
  const publishing = useAction();
  const ready = cast.ready && pool.length >= 60;
  const teamKey = JSON.stringify([shape, Object.entries(xi).map(([k, p]) => [k, p.id])]);

  const refresh = () => void boardOf(token).then(setBoard).catch(() => undefined);
  // Cada cambio en Mi equipo se publica: tus amigos juegan contra el que tengas ahora
  useEffect(() => {
    if (!ready || !complete) return;
    const team: PublishedTeam = { shape, xi: slots.map((s) => ({ slot: s.id, rating: rating(xi[s.id]), card: xi[s.id] })) };
    void publishing.run(async () => {
      setRecord(await publishTeam(token, team, level, chemistry));
      refresh();
    });
  }, [ready, complete, teamKey, level, chemistry]);

  // Un enlace de reto: en cuanto está publicado tu equipo, sale el rival
  useEffect(() => {
    const linked = challengeInLink();
    if (!record || !linked || rival) return;
    void find(() => teamByCode(token, linked));
  }, [record]);

  const find = (get: () => Promise<Opponent | null>) => finding.run(async () => {
    const found = await get();
    if (!found) throw new Error(t('No hay ningún equipo con ese código'));
    setMatch(undefined);
    setRival(found);
  });

  const share = async () => {
    if (!record) return;
    const link = challengeLink(record.code);
    const text = t('¡Te reto en Botín de Goleo! Juega contra mi equipo con el código {code}', { code: record.code });
    try {
      if (navigator.share) await navigator.share({ title: t('Partidos online'), text, url: link });
      else {
        await navigator.clipboard.writeText(`${text}\n${link}`);
        toast(t('Enlace copiado'), t('Mándaselo a quien quieras retar'));
      }
    } catch {
      /* cancelado */
    }
  };

  const onResult = (_round: unknown, won: boolean) => {
    award(won ? WIN_COINS : LOSS_COINS, 'online');
    const played = last.current;
    if (!rival || !played) return;
    const shootout = played.score.penalties ? played.story.shootout : undefined;
    void reportGame(token, rival.code, played.score.mine, played.score.theirs, won, shootout)
      .then((r) => {
        setRecord(r);
        refresh();
        if (!r.counted) toast(t('Partido sin puntos'), t('Contra el mismo rival solo puntúan los tres primeros del día'));
      })
      .catch(() => undefined);
  };

  if (!ready) return <p className="card p-5 text-center text-sm text-muted">{t('Cargando…')}</p>;

  if (!complete) {
    return (
      <div className="card p-5 text-center">
        <Shield {...ICON} size={36} className="mx-auto text-gold" />
        <h2 className="display mt-2 text-2xl uppercase italic">{t('Completa tu once')}</h2>
        <p className="mt-1 text-sm text-muted">{t('Para jugar online necesitas los once titulares en Mi equipo, con las cartas de tus sobres.')}</p>
        <Button className="mt-4 w-full" onClick={() => go('draft/equipo')}>{t('Ir a Mi equipo')}</Button>
      </div>
    );
  }

  if (rival) {
    return (
      <div className="space-y-3">
        <DraftTournament
          key={rival.code}
          mine={level}
          chemistry={chemistry}
          shape={shape}
          squad={squad}
          rivals={[rivalOf(rival)]}
          wins={0}
          out={false}
          cups={0}
          pending={undefined}
          friendly={{ title: t('Contra {name}', { name: rival.name }), coins: (won) => (won ? WIN_COINS : LOSS_COINS), againLabel: t('Otro partido') }}
          onKickOff={kickOff}
          onResult={onResult}
          onAgain={() => { setRival(undefined); setMatch(undefined); }}
        />
        {!match && <Button variant="ghost" className="w-full" onClick={() => setRival(undefined)}>{t('Cambiar de rival')}</Button>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <section className="card p-4">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold">{t('Tu equipo')} · {shapeName(shape)}</p>
        <div className="mt-2"><DraftBoard compact rating={level} chemistry={chemistry} filled={Object.keys(now).length} total={slots.length + BENCH_KEYS.length + RESERVE_KEYS.length} /></div>
        {record && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label={t('Puntos')} value={record.points} gold />
            <Stat label={t('Victorias')} value={record.wins} />
            <Stat label={t('Derrotas')} value={record.losses} />
          </div>
        )}
        <Button variant="ghost" className="mt-3 w-full" onClick={() => go('draft/equipo')}>{t('Cambiar mi equipo')}</Button>
        <ErrorNote>{publishing.error}</ErrorNote>
      </section>

      <section className="card p-4">
        <h2 className="display flex items-center gap-2 text-2xl uppercase italic"><Search {...ICON} size={22} className="text-volt" />{t('Rival de tu nivel')}</h2>
        <p className="mt-1 text-sm text-muted">{t('Juega contra el equipo de otra persona con una media parecida a la tuya. Ganar da 3 puntos y {n} monedas.', { n: fmtCoins(paid(WIN_COINS)) })}</p>
        <Button className="mt-3 w-full" disabled={!record || finding.busy} onClick={() => void find(() => randomOpponent(token))}><Swords {...ICON} size={18} />{t('Buscar rival')}</Button>
      </section>

      <section className="card p-4">
        <h2 className="display flex items-center gap-2 text-2xl uppercase italic"><Users {...ICON} size={22} className="text-gold" />{t('Reta a tus amigos')}</h2>
        <p className="mt-1 text-sm text-muted">{t('Pásales tu código: jugarán contra tu equipo. Con el suyo, juegas tú contra el de ellos.')}</p>
        {record && (
          <div className="mt-3 flex items-center gap-2">
            <span className="display flex-1 rounded-2xl border border-gold/50 bg-gold/10 py-2 text-center text-3xl tracking-[0.3em] text-gold">{record.code}</span>
            <Button variant="ghost" aria-label={t('Copiar')} onClick={() => void navigator.clipboard?.writeText(record.code).then(() => toast(t('Código copiado'), record.code))}><Copy {...ICON} size={18} /></Button>
            <Button aria-label={t('Compartir')} onClick={() => void share()}><Share2 {...ICON} size={18} /></Button>
          </div>
        )}
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) void find(() => teamByCode(token, code.trim())); }}>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={5} placeholder={t('Código de tu amigo')} aria-label={t('Código de tu amigo')} autoComplete="off" className={`${inputClass} display text-xl tracking-[0.3em]`} />
          <Button type="submit" disabled={!record || finding.busy || code.trim().length < 5}>{t('Jugar')}</Button>
        </form>
        <ErrorNote>{finding.error}</ErrorNote>
      </section>

      {board && board.against.length > 0 && (
        <section className="card p-4">
          <h2 className="display flex items-center gap-2 text-2xl uppercase italic"><Shield {...ICON} size={22} className="text-volt" />{t('Han jugado contra ti')}</h2>
          <ul className="mt-2 space-y-1.5">
            {board.against.map((g) => (
              <li key={g.played_at} className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.04] px-3 py-2 text-sm">
                <span className="truncate font-bold">{g.name}</span>
                <span className={`display shrink-0 text-lg tabular-nums ${g.won ? 'text-volt' : 'text-crimson'}`}>{g.mine}-{g.theirs}{g.shootout ? ` (${g.shootout.split('-').reverse().join('-')})` : ''} · {g.won ? t('Ganó tu equipo') : t('Perdió tu equipo')}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {board && board.top.length > 0 && (
        <section className="card p-4">
          <h2 className="display flex items-center gap-2 text-2xl uppercase italic"><Trophy {...ICON} size={22} className="text-gold" />{t('Clasificación')}</h2>
          {board.rank > 0 && <p className="mt-1 text-sm text-muted">{t('Vas en el puesto {n}', { n: board.rank })}</p>}
          <ol className="mt-2 space-y-1">
            {board.top.map((row, i) => (
              <li key={`${row.name}-${i}`} className={`flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm ${row.me ? 'border border-volt/60 bg-volt/10' : 'bg-white/[0.03]'}`}>
                <span className="display w-6 text-lg text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-bold">{row.name}</span>
                <span className="text-xs text-muted">{row.wins}-{row.losses}</span>
                <span className="display w-10 text-right text-lg text-gold">{row.points}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, gold }: { label: string; value: number; gold?: boolean }) {
  return (
    <div className="rounded-xl bg-white/[0.05] py-1.5">
      <p className={`display text-2xl leading-none ${gold ? 'text-gold' : ''}`}>{value}</p>
      <p className="mt-0.5 text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
    </div>
  );
}
