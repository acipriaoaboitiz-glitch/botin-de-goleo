/* Mercado del día con pujas secretas, cláusulas a rivales y clasificación. */
import { Clock, Lock } from 'lucide-react';
import { useState } from 'react';
import { average, countdown, money, type FantasyState, type MarketPlayer } from '../../lib/fantasy';
import { rpc } from '../../lib/server';
import type { League } from '../../lib/session';
import { invalidate, useNow } from '../../lib/useRemote';
import { ErrorNote, inputClass, InviteCard, useAction } from '../Account';
import { Avatar, Button, CountUp, ICON, Item, Stagger } from '../ui';
import { Confirm, PlayerRow, PlayerSheet } from './PlayerSheet';

interface Props {
  data: FantasyState;
  leagueId: string;
  token: string;
  me: string;
}

export function Market({ data, leagueId, token, me }: Props) {
  const now = useNow(1000);
  const [open, setOpen] = useState<MarketPlayer>();
  const left = new Date(data.closesAt).getTime() - now;
  const bids = data.market.reduce((a, p) => a + (p.myBid ?? 0), 0);

  return (
    <div className="mt-4 space-y-3">
      <div className="card flex items-center justify-between gap-3 p-4">
        <span className="flex items-center gap-2 text-sm text-muted"><Clock {...ICON} size={18} /> El mercado cierra en</span>
        <span className="display text-3xl text-volt">{countdown(left)}</span>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Lock {...ICON} size={14} /> Pujas secretas: al cerrar, cada jugador va para la más alta.
      </p>
      {bids > data.balance && (
        <p className="rounded-2xl border border-crimson bg-crimson/15 p-3 text-xs font-bold text-crimson">
          Tus pujas suman {money(bids)} y tienes {money(data.balance)}: si ganas varias puedes quedarte en negativo.
        </p>
      )}
      {!data.market.length && <p className="card p-5 text-center text-sm text-muted">Hoy ya no queda nadie en el mercado.</p>}
      <ul className="space-y-2">
        {data.market.map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            onClick={() => setOpen(p)}
            detail={`media ${average(p).toLocaleString('es-ES')} · ${p.points} pts · ${p.goals} g`}
            right={<span className="text-right"><span className="display block text-xl text-volt">{money(p.price)}</span><span className="block max-w-20 truncate text-[10px] text-muted">{p.sellerName ? `de ${p.sellerName}` : 'Libre'}</span></span>}
          >
            <Bid player={p} mine={p.seller === me} balance={data.balance} leagueId={leagueId} token={token} />
          </PlayerRow>
        ))}
      </ul>
      <PlayerSheet player={open} onClose={() => setOpen(undefined)} />
    </div>
  );
}

function Bid({ player, mine, balance, leagueId, token }: { player: MarketPlayer; mine: boolean; balance: number; leagueId: string; token: string }) {
  const { busy, error, run } = useAction();
  const [value, setValue] = useState(String((player.myBid ?? player.price) / 1e6));
  const amount = Math.round(Number(value.replace(',', '.')) * 1e6);
  const send = (p_amount: number) =>
    run(async () => {
      await rpc('botin_bid', { p_token: token, p_league: leagueId, p_player: player.id, p_amount });
      invalidate();
    });

  if (mine) return <p className="mt-2 text-center text-xs font-bold text-gold">Lo tienes en venta</p>;

  return (
    <div className="mt-2 border-t border-white/[0.06] pt-2">
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void send(amount); }}>
        <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" aria-label={`Puja por ${player.name} en millones`} className={`${inputClass} display text-lg`} />
        <span className="text-xs text-muted">M€</span>
        <Button type="submit" disabled={busy || !(amount >= player.price) || amount > balance || amount === player.myBid}>
          {player.myBid ? 'Cambiar' : 'Pujar'}
        </Button>
        {player.myBid !== null && <Button variant="ghost" disabled={busy} onClick={() => void send(0)}>Retirar</Button>}
      </form>
      {player.myBid !== null && <p className="mt-1 text-xs font-bold text-volt">Tu puja: {money(player.myBid)}</p>}
      {amount > balance && <p className="mt-1 text-xs text-crimson">Es más de lo que tienes.</p>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

export function Rivals({ data, leagueId, token }: Props) {
  const { busy, error, run } = useAction();
  const [chosen, setChosen] = useState<string>();
  const [open, setOpen] = useState<string>();
  const rival = data.rivals.find((r) => r.id === chosen) ?? data.rivals[0];

  if (!rival) return <p className="card mt-4 p-5 text-center text-sm text-muted">Aún no hay rivales en esta liga. Comparte el código para que se unan.</p>;

  return (
    <div className="mt-4 space-y-3">
      <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label="Rival">
        {data.rivals.map((r) => (
          <button key={r.id} type="button" aria-pressed={r.id === rival.id} onClick={() => setChosen(r.id)} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm font-bold ${r.id === rival.id ? 'border-volt bg-volt/15' : 'border-white/[0.1] text-muted'}`}>
            <Avatar name={r.name} size={28} /> {r.name}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">Paga su cláusula y el jugador es tuyo al instante. Tu saldo: <b className="text-ink">{money(data.balance)}</b></p>
      <ErrorNote>{error}</ErrorNote>
      <ul className="space-y-2">
        {rival.players.map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            onClick={() => setOpen(p.id)}
            right={
              <Confirm
                variant={p.clause <= data.balance ? 'volt' : 'ghost'}
                className="!px-3"
                disabled={busy || p.clause > data.balance}
                confirm="¿Pagar?"
                onConfirm={() => void run(async () => {
                  await rpc('botin_pay_clause', { p_token: token, p_league: leagueId, p_player: p.id });
                  invalidate();
                })}
              >
                <span className="display text-lg">{money(p.clause)}</span>
              </Confirm>
            }
          />
        ))}
      </ul>
      <PlayerSheet player={rival.players.find((p) => p.id === open)} onClose={() => setOpen(undefined)} />
    </div>
  );
}

const NEWS = { puja: 'ha ganado la puja por', clausula: 'ha pagado la cláusula de', 'venta-mercado': 'ha vendido al mercado a' } as const;

export function Standings({ data, league, round, me }: { data: FantasyState; league: League; round: number; me: string }) {
  return (
    <div className="mt-4 space-y-3">
      <InviteCard league={league} />
      <Stagger className="space-y-2">
        {data.standings.map((s, i) => (
          <Item key={s.id} className={`card flex items-center gap-3 p-3 ${s.id === me ? '!border-volt/40' : ''}`}>
            <span className={`display w-6 text-center text-2xl ${i === 0 && s.total > 0 ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
            <Avatar name={s.name} color={i === 0 && s.total > 0 ? '#F5B73B' : '#00F58C'} />
            <div className="min-w-0 flex-1">
              <p className="display truncate text-xl">{s.name}{s.id === me && <span className="text-sm text-muted"> · tú</span>}</p>
              <p className="text-[11px] text-muted">Jornada {round}: <b className="text-ink">{s.round_points}</b>{s.in_red && <b className="text-crimson"> · en números rojos</b>}</p>
            </div>
            <p className="display text-3xl"><CountUp value={s.total} /></p>
          </Item>
        ))}
      </Stagger>
      {data.news.length > 0 && (
        <section>
          <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-muted">Últimos movimientos</h3>
          <ul className="space-y-1.5">
            {data.news.map((n) => (
              <li key={`${n.at}-${n.player}-${n.who}`} className="rounded-2xl bg-white/[0.04] p-2.5 text-xs text-muted">
                <b className="text-ink">{n.who}</b> {NEWS[n.reason]} <b className="text-ink">{n.player}</b> por <b className="text-gold">{money(n.amount)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
