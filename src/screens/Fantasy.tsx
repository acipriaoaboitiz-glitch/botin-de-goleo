import { motion } from 'framer-motion';
import { CircleHelp } from 'lucide-react';
import { useState } from 'react';
import { LeagueBar, ProfileGate } from '../components/Account';
import { Market, Standings } from '../components/fantasy/Market';
import { Team } from '../components/fantasy/Team';
import { Button, CountUp, EmptyState, ICON, PageHeader, Segmented, Sheet, SkeletonPitch } from '../components/ui';
import { currentRound } from '../data/fixtures';
import { countdown, money, roundStart, useFantasy } from '../lib/fantasy';
import { usePorraData } from '../lib/porra';
import { useSession } from '../lib/session';
import { useNow } from '../lib/useRemote';
import { t } from '../i18n';

type Tab = 'equipo' | 'mercado' | 'clasificacion';

export function Fantasy() {
  const [rules, setRules] = useState(false);
  return (
    <>
      <PageHeader
        title="Fantasy"
        kicker={t('Jugadores y puntos reales')}
        right={
          <motion.button type="button" onClick={() => setRules(true)} aria-label={t('Reglas del fantasy')} className="grid size-11 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05]">
            <CircleHelp {...ICON} size={22} />
          </motion.button>
        }
      />
      <ProfileGate>
        <Manager />
      </ProfileGate>
      <FantasyRules open={rules} onClose={() => setRules(false)} />
    </>
  );
}

function Manager() {
  const { calendar, fixtures } = usePorraData();
  const { session, me, league: chosen, leagues } = useSession();
  const league = chosen ?? leagues[0];
  const [tab, setTab] = useState<Tab>('equipo');
  const now = useNow(1000);

  const round = fixtures.length ? currentRound(fixtures, new Date(now)) : 0;
  const live = fixtures.some((f) => f.live);
  const { data, error, reload } = useFantasy(league?.id, round, live);

  const start = data?.startsAt ? new Date(data.startsAt).getTime() : roundStart(fixtures, round);
  const playing = !!start && start <= now;
  const nextStart = playing ? roundStart(fixtures, round + 1) : start;
  const mine = data?.standings.find((s) => s.id === session!.id);

  return (
    <>
      <LeagueBar />
      {!league ? (
        me.data && (
          <div className="mt-4">
            <EmptyState art="campo" title={t('Necesitas una liga')} text={t('El fantasy se juega entre amigos. Pulsa «+ Liga» para crear la tuya o unirte con un código. Recibirás un equipo al azar (11 titulares y 4 suplentes) y 50 M€.')} />
          </div>
        )
      ) : !data || calendar.status !== 'ready' ? (
        <div className="mt-4">
          {error || calendar.status === 'error'
            ? <EmptyState art="red" title={t('Sin datos')} text={t(error ?? 'No se pudo descargar el calendario.')} action={<Button onClick={() => { reload(); if (calendar.status === 'error') calendar.retry(); }}>{t('Reintentar')}</Button>} />
            : <SkeletonPitch />}
        </div>
      ) : (
        <>
          <div className="card mt-3 grid grid-cols-3 gap-2 p-3 text-center">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Saldo')}</p>
              <p className={`display text-2xl ${data.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(data.balance)}</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Puntos')}</p>
              <p className="display text-2xl text-gold"><CountUp value={mine?.total ?? 0} /></p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{nextStart ? t('Cierre J{n}', { n: playing ? round + 1 : round }) : t('Temporada')}</p>
              <p className="display whitespace-nowrap text-xl">{nextStart ? countdown(nextStart - now) : t('Fin')}</p>
            </div>
          </div>
          {data.balance < 0 && (
            <p role="alert" className="mt-2 rounded-2xl border border-crimson bg-crimson/20 p-3 text-center text-sm font-extrabold text-crimson">
              {t('Saldo en negativo. Si la jornada empieza así, puntúas 0: vende antes del cierre.')}
            </p>
          )}

          <div className="mt-3">
            <Segmented<Tab>
              label={t('Vista')}
              value={tab}
              onChange={setTab}
              options={[{ id: 'equipo', label: t('Mi Equipo') }, { id: 'mercado', label: t('Mercado') }, { id: 'clasificacion', label: t('Clasificación') }]}
            />
          </div>

          <div className="mx-auto max-w-xl" key={league.id}>
            {tab === 'equipo' && <Team data={data} fixtures={fixtures} round={round} playing={playing} leagueId={league.id} token={session!.token} />}
            {tab === 'mercado' && <Market data={data} leagueId={league.id} token={session!.token} me={session!.id} />}
            {tab === 'clasificacion' && <Standings data={data} league={league} round={round} me={session!.id} />}
          </div>
        </>
      )}
    </>
  );
}

export function FantasyRules({ open, onClose }: { open: boolean; onClose: () => void }) {
  const points: [string, string][] = [
    [t('Jugar hasta 60 minutos'), '+1'], [t('Jugar más de 60 (en vez del +1)'), '+2'], [t('Gol de portero o defensa'), '+6'], [t('Gol de centrocampista'), '+5'],
    [t('Gol de delantero'), '+4'], [t('Asistencia'), '+3'], [t('Portería a cero (POR y DEF)'), '+4'], [t('Portería a cero (MED)'), '+1'],
    [t('Penalti parado'), '+5'], [t('Penalti fallado'), '−2'], [t('Tarjeta amarilla'), '−1'], [t('Doble amarilla o roja'), '−3'],
    [t('Gol en propia'), '−2'], [t('Extra por rendimiento'), t('+1 a +4')],
  ];
  return (
    <Sheet open={open} onClose={onClose} title={t('Reglas del fantasy')}>
      <ul className="space-y-1">
        {points.map(([label, value]) => (
          <li key={label} className="flex justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2 text-sm">
            <span>{label}</span><span className={`display text-lg ${value.startsWith('−') ? 'text-crimson' : 'text-volt'}`}>{value}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-2 text-sm text-muted">
        <p><b className="text-ink">{t('Para empezar:')}</b> {t('15 jugadores al azar, con el once ya puesto, y 50 M€ en las ligas nuevas.')}</p>
        <p><b className="text-ink">{t('Capitán:')}</b> {t('puntúa doble.')}</p>
        <p><b className="text-ink">{t('Cierre:')}</b> {t('al empezar el primer partido de la jornada el once se congela. Si ese momento te pilla con saldo negativo, puntúas 0.')}</p>
        <p><b className="text-ink">{t('Mercado')}:</b> {t('cada día salen jugadores libres; las pujas se resuelven a medianoche (hora de Madrid). En Mercado → Clausulazos fichas a los de tus rivales pagando su cláusula.')}</p>
        <p><b className="text-ink">{t('Lo que no es oficial:')}</b> {t('el valor de los jugadores y el extra por rendimiento los calcula la app. De disponibilidad solo se sabe la sanción: no hay datos de lesiones ni dudas.')}</p>
      </div>
    </Sheet>
  );
}
