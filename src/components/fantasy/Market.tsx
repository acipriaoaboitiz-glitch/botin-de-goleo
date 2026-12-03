/* Mercado del día con pujas secretas, clausulazos a rivales y clasificación. */
import { Clock, Lock, Shield } from 'lucide-react';
import { useState } from 'react';
import { filterMarket, type MarketSort } from '../../logic/play';
import { countdown, money, useExtras, type FantasyState, type MarketPlayer } from '../../lib/fantasy';
import { rpc } from '../../lib/server';
import type { League } from '../../lib/session';
import { invalidate, useNow } from '../../lib/useRemote';
import { ErrorNote, inputClass, InviteCard, useAction } from '../Account';
import { Podium } from '../Podium';
import { Avatar, Button, CountUp, ICON, Item, Segmented, Stagger } from '../ui';
import { Confirm, PlayerRow, PlayerSheet, StatusBadge } from './PlayerSheet';
import { FutMini } from './FutMini';
import { m, rich, t } from '../../i18n';

interface Props {
  data: FantasyState;
  leagueId: string;
  token: string;
  me: string;
}

/** Mercado: los libres del día y los clausulazos a rivales. */
export function Market(props: Props) {
  const [view, setView] = useState<'libres' | 'clausulas'>('libres');
  return (
    <div className="mt-4 space-y-3">
      <Segmented
        label={t('Mercado')}
        value={view}
        onChange={setView}
        options={[{ id: 'libres', label: t('Libres de hoy') }, { id: 'clausulas', label: t('Clausulazos') }]}
      />
      {view === 'libres' ? <Daily {...props} /> : <Rivals {...props} />}
    </div>
  );
}

function Daily({ data, leagueId, token, me }: Props) {
  const now = useNow(1000);
  const [open, setOpen] = useState<MarketPlayer>();
  const [position, setPosition] = useState('todos');
  const [sort, setSort] = useState<MarketSort>('media');
  const [affordable, setAffordable] = useState(false);
  const list = filterMarket(data.market, { position, sort, upTo: affordable ? data.balance : undefined });
  const left = new Date(data.closesAt).getTime() - now;
  const bids = data.market.reduce((a, p) => a + (p.myBid ?? 0), 0);

  return (
    <>
      <div className="card flex items-center justify-between gap-3 p-4">
        <span className="flex items-center gap-2 text-sm text-muted"><Clock {...ICON} size={18} /> {t('El mercado cierra en')}</span>
        <span className="display text-3xl text-volt">{countdown(left)}</span>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <Lock {...ICON} size={14} /> {t('Pujas secretas: al cerrar, cada jugador va para la más alta.')}
      </p>
      {bids > data.balance && (
        <p className="rounded-2xl border border-crimson bg-crimson/15 p-3 text-xs font-bold text-crimson">
          {t('Tus pujas suman {bids} y tienes {balance}: si ganas varias puedes quedarte en negativo.', { bids: money(bids), balance: money(data.balance) })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="group" aria-label={t('Posición')}>
          {['todos', 'POR', 'DEF', 'MED', 'DEL'].map((id) => (
            <button key={id} type="button" aria-pressed={position === id} onClick={() => setPosition(id)} className={`rounded-full border px-3 text-xs font-extrabold ${position === id ? 'border-volt bg-volt text-night' : 'border-white/10 text-muted'}`}>
              {id === 'todos' ? t('Todas') : t(id)}
            </button>
          ))}
        </div>
        <select aria-label={t('Ordenar')} value={sort} onChange={(e) => setSort(e.target.value as MarketSort)} className="min-w-40 flex-1 rounded-2xl border border-white/10 bg-surface px-3 text-sm font-bold">
          <option value="media">{t('Mejor media')}</option>
          <option value="puntos">{t('Más puntos')}</option>
          <option value="barato">{t('Más baratos')}</option>
          <option value="caro">{t('Más caros')}</option>
        </select>
        <button type="button" aria-pressed={affordable} onClick={() => setAffordable(!affordable)} className={`rounded-full border px-3 text-xs font-extrabold ${affordable ? 'border-gold bg-gold text-night' : 'border-gold/40 text-gold'}`}>
          {t('Puedo pagarlo')}
        </button>
      </div>
      {!data.market.length && <p className="card p-5 text-center text-sm text-muted">{t('Hoy ya no queda nadie en el mercado.')}</p>}
      {data.market.length > 0 && !list.length && <p className="card p-5 text-center text-sm text-muted">{t('Nadie encaja con ese filtro.')}</p>}
      <Stagger className="grid gap-3 grande:grid-cols-2">
        {list.map((p) => (
          <Item key={p.id} className="card p-3">
            <div className="flex gap-3">
              <button type="button" onClick={() => setOpen(p)} aria-label={t('Ficha de {name}', { name: p.name })} className="shrink-0">
                <span className="block w-[7.5rem]"><FutMini player={p} /></span>
              </button>
              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <p className="display truncate text-xl">{p.name}</p>
                  <p className="text-[11px] text-muted">
                    <b className="text-ink">{t(p.position)}</b> · {p.sellerName ? t('de {name}', { name: p.sellerName }) : t('Libre')}
                  </p>
                  {(p.suspended || !p.active) && <StatusBadge player={p} />}
                </div>
                <p className="display text-3xl text-volt">{money(p.price)}</p>
                <dl className="grid grid-cols-3 gap-1 text-center">
                  {[[t('Puntos'), p.points], [t('Goles'), p.goals], [t('Asist.'), p.assists]].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-white/[0.05] py-1">
                      <dt className="text-[8px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
                      <dd className="display text-lg">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
            <Bid player={p} mine={p.seller === me} balance={data.balance} leagueId={leagueId} token={token} />
          </Item>
        ))}
      </Stagger>
      <PlayerSheet player={open} onClose={() => setOpen(undefined)} />
    </>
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

  if (mine) return <p className="mt-2 text-center text-xs font-bold text-gold">{t('Lo tienes en venta')}</p>;

  return (
    <div className="mt-2 border-t border-white/[0.06] pt-2">
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void send(amount); }}>
        <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" aria-label={t('Puja por {name} en millones', { name: player.name })} className={`${inputClass} display text-lg`} />
        <span className="text-xs text-muted">M€</span>
        <Button type="submit" disabled={busy || !(amount >= player.price) || amount > balance || amount === player.myBid}>
          {player.myBid ? t('Cambiar') : t('Pujar')}
        </Button>
        {player.myBid !== null && <Button variant="ghost" disabled={busy} onClick={() => void send(0)}>{t('Retirar')}</Button>}
      </form>
      {player.myBid !== null && <p className="mt-1 text-xs font-bold text-volt">{t('Tu puja')}: {money(player.myBid)}</p>}
      {amount > balance && <p className="mt-1 text-xs text-crimson">{t('Es más de lo que tienes.')}</p>}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

function Rivals({ data, leagueId, token }: Props) {
  const { busy, error, run } = useAction();
  const extras = useExtras(leagueId);
  const shielded = new Set(extras.data?.shields.map((s) => s.player));
  const [chosen, setChosen] = useState<string>();
  const [open, setOpen] = useState<string>();
  const rival = data.rivals.find((r) => r.id === chosen) ?? data.rivals[0];

  if (!rival) return <p className="card p-5 text-center text-sm text-muted">{t('Aún no hay rivales en esta liga. Comparte el código (está en Clasificación) para que se unan.')}</p>;

  return (
    <div className="space-y-3">
      <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label={t('Rival')}>
        {data.rivals.map((r) => (
          <button key={r.id} type="button" aria-pressed={r.id === rival.id} onClick={() => setChosen(r.id)} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm font-bold ${r.id === rival.id ? 'border-volt bg-volt/15' : 'border-white/[0.1] text-muted'}`}>
            <Avatar name={r.name} size={28} /> {r.name}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">{t('Paga su cláusula y el jugador es tuyo al instante.')} {t('Tu saldo')}: <b className="text-ink">{money(data.balance)}</b></p>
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
                disabled={busy || p.clause > data.balance || shielded.has(p.id)}
                confirm={t('¿Pagar?')}
                onConfirm={() => void run(async () => {
                  await rpc('botin_pay_clause', { p_token: token, p_league: leagueId, p_player: p.id });
                  invalidate();
                })}
              >
                {shielded.has(p.id) && <Shield {...ICON} size={14} aria-label={t('Escudo puesto')} />}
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

const NEWS = {
  puja: m('{who} ha ganado la puja por {player} por {amount}'),
  clausula: m('{who} ha pagado la cláusula de {player} por {amount}'),
  'venta-mercado': m('{who} ha vendido al mercado a {player} por {amount}'),
} as const;

export function Standings({ data, league, round, me }: { data: FantasyState; league: League; round: string; me: string }) {
  return (
    <div className="mt-4 space-y-3">
      <InviteCard league={league} />
      {(data.standings[0]?.total ?? 0) > 0 && <Podium me={me} entries={data.standings.map((s) => ({ id: s.id, name: s.name, points: s.total }))} />}
      <Stagger className="space-y-2">
        {data.standings.map((s, i) => (
          <Item key={s.id} className={`card flex items-center gap-3 p-3 ${s.id === me ? '!border-volt/40' : ''}`}>
            <span className={`display w-6 text-center text-2xl ${i === 0 && s.total > 0 ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
            <Avatar name={s.name} color={i === 0 && s.total > 0 ? '#F5B73B' : '#00F58C'} />
            <div className="min-w-0 flex-1">
              <p className="display truncate text-xl">{s.name}{s.id === me && <span className="text-sm text-muted"> · {t('tú')}</span>}</p>
              <p className="text-[11px] text-muted">{round}: <b className="text-ink">{s.round_points}</b> · {t('plantilla')} <b className="text-gold">{money(s.squad_value ?? 0)}</b>{s.in_red && <b className="text-crimson"> · {t('en números rojos')}</b>}</p>
            </div>
            <p className="display text-3xl"><CountUp value={s.total} /></p>
          </Item>
        ))}
      </Stagger>
      {data.news.length > 0 && (
        <section>
          <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Últimos movimientos')}</h3>
          <ul className="space-y-1.5">
            {data.news.map((n) => (
              <li key={`${n.at}-${n.player}-${n.who}`} className="rounded-2xl bg-white/[0.04] p-2.5 text-xs text-muted">
                {rich(NEWS[n.reason], {
                  who: <b className="text-ink">{n.who}</b>,
                  player: <b className="text-ink">{n.player}</b>,
                  amount: <b className="text-gold">{money(n.amount)}</b>,
                })}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
