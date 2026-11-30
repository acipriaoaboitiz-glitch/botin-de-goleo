import { motion } from 'framer-motion';
import { CircleHelp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LeagueBar, ProfileGate } from '../components/Account';
import { Market, Standings } from '../components/fantasy/Market';
import { SquadIntro } from '../components/fantasy/SquadIntro';
import { StarsContext } from '../components/fantasy/stars';
import { clubStars } from '../logic/stars';
import { Team } from '../components/fantasy/Team';
import { Button, CountUp, EmptyState, ICON, PageHeader, Segmented, Sheet, SkeletonPitch } from '../components/ui';
import { LALIGA } from '../data/competitions';
import { currentRound } from '../data/fixtures';
import { competitionName, roundShort, roundsOf, useServerFixtures, WORLD, type Calendar } from '../lib/competition';
import { countdown, money, roundStart, useFantasy, usePlayerList } from '../lib/fantasy';
import { useIntroQueue } from '../lib/intro';
import { usePorraData } from '../lib/porra';
import { useSession, type League } from '../lib/session';
import { useNow } from '../lib/useRemote';
import { t } from '../i18n';

type Tab = 'equipo' | 'mercado' | 'clasificacion';

export function Fantasy() {
  const [rules, setRules] = useState(false);
  const { league: chosen, leagues } = useSession();
  const league = chosen ?? leagues[0];
  return (
    <>
      <PageHeader
        title="Fantasy"
        kicker={league ? competitionName(league.competition ?? LALIGA.code) : t('Jugadores y puntos reales')}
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
  const { me, league: chosen, leagues } = useSession();
  const league = chosen ?? leagues[0];
  const competition = league?.competition ?? LALIGA.code;

  return (
    <>
      <LeagueBar />
      {!league ? (
        me.data && (
          <div className="mt-4">
            <EmptyState art="campo" title={t('Necesitas una liga')} text={t('El fantasy se juega entre amigos. Pulsa «+ Liga» para crear la tuya o unirte con un código. Recibirás un equipo al azar (11 titulares y 4 suplentes) y 100 M€.')} />
          </div>
        )
      ) : competition === LALIGA.code ? (
        <Spain key={league.id} league={league} />
      ) : (
        <Abroad key={league.id} league={league} competition={competition} />
      )}
    </>
  );
}

function Spain({ league }: { league: League }) {
  const { calendar, fixtures } = usePorraData();
  return (
    <Squad
      league={league}
      competition={LALIGA.code}
      calendar={{ status: calendar.status, fixtures, retry: calendar.status === 'error' ? calendar.retry : () => {} }}
    />
  );
}

function Abroad({ league, competition }: { league: League; competition: string }) {
  return <Squad league={league} competition={competition} calendar={useServerFixtures(competition)} />;
}

function Squad({ league, competition, calendar }: { league: League; competition: string; calendar: Calendar }) {
  const { fixtures } = calendar;
  const { session } = useSession();
  const [tab, setTab] = useState<Tab>('equipo');
  const intro = useIntroQueue();
  const [replay, setReplay] = useState(false);
  const now = useNow(1000);

  const round = fixtures.length ? currentRound(fixtures, new Date(now)) : 0;
  const nextRound = roundsOf(fixtures).find((r) => r > round) ?? round + 1;
  const live = fixtures.some((f) => f.live);
  const { data, error, reload } = useFantasy(league.id, round, live);
  const everyone = usePlayerList(competition);
  const stars = useMemo(() => clubStars(everyone.data ?? []), [everyone.data]);

  const whole = competition === WORLD;
  const start = data?.startsAt ? new Date(data.startsAt).getTime() : roundStart(fixtures, round, whole);
  const playing = !!start && start <= now;
  const nextStart = playing ? roundStart(fixtures, nextRound, whole) : start;
  const mine = data?.standings.find((s) => s.id === session!.id);

  return (
    <StarsContext.Provider value={stars}>
      {!data || calendar.status !== 'ready' ? (
        <div className="mt-4">
          {error || calendar.status === 'error'
            ? <EmptyState art="red" title={t('Sin datos')} text={t(error ?? 'No se pudo descargar el calendario.')} action={<Button onClick={() => { reload(); if (calendar.status === 'error') calendar.retry(); }}>{t('Reintentar')}</Button>} />
            : <SkeletonPitch />}
        </div>
      ) : (
        <>
          <div className="card mt-3 grid grid-cols-3 gap-2 p-3 text-center pc:grid-cols-5" style={{ backgroundImage: 'linear-gradient(135deg, rgb(0 245 140 / 0.16), transparent 55%, rgb(245 183 59 / 0.14))' }}>
            <div className="order-4">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Puesto')}</p>
              <p className="display text-2xl">{mine ? `${data.standings.indexOf(mine) + 1}º / ${data.standings.length}` : '–'}</p>
            </div>
            <div className="order-5 col-span-2 pc:col-span-1">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Valor de plantilla')}</p>
              <p className="display text-2xl text-gold">{money(data.squad.reduce((a, p) => a + p.value, 0))}</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Saldo')}</p>
              <p className={`display text-2xl ${data.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(data.balance)}</p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Puntos')}</p>
              <p className="display text-2xl text-gold"><CountUp value={mine?.total ?? 0} /></p>
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{nextStart ? t('Cierre {round}', { round: roundShort(competition, playing ? nextRound : round) }) : t('Temporada')}</p>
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

          {data.squad.length > 0 && (intro.pending(league.id) || replay) && (
            <SquadIntro
              data={data}
              competition={competition}
              league={league.name}
              initial={intro.pending(league.id)}
              onClose={() => {
                intro.done(league.id);
                setReplay(false);
                setTab('equipo');
              }}
            />
          )}

          <div className={`mx-auto max-w-xl ${tab === 'clasificacion' ? 'pc:max-w-3xl' : 'grande:max-w-none'}`}>
            {tab === 'equipo' && <Team data={data} competition={competition} fixtures={fixtures} round={round} nextRound={nextRound} playing={playing} leagueId={league.id} token={session!.token} />}
            {tab === 'equipo' && data.squad.length > 0 && (
              <button type="button" onClick={() => setReplay(true)} className="mx-auto mt-2 block min-h-11 px-4 text-xs font-bold text-muted underline underline-offset-4">
                {t('Ver la presentación de mi plantilla')}
              </button>
            )}
            {tab === 'mercado' && <Market data={data} leagueId={league.id} token={session!.token} me={session!.id} />}
            {tab === 'clasificacion' && <Standings data={data} league={league} round={roundShort(competition, round)} me={session!.id} />}
          </div>
        </>
      )}
    </StarsContext.Provider>
  );
}

export function FantasyRules({ open, onClose }: { open: boolean; onClose: () => void }) {
  const points: [string, string][] = [
    [t('Jugar al menos 1 minuto'), '+1'], [t('Llegar a 60 minutos (se suma al anterior)'), '+2'],
    [t('Gol de portero'), '+6'], [t('Gol de defensa'), '+5'], [t('Gol de centrocampista'), '+4'], [t('Gol de delantero'), '+3'],
    [t('Gol de penalti (cualquier puesto)'), '+3'], [t('Asistencia'), '+3'], [t('Pase clave que no acaba en gol'), '+1'],
    [t('Cada 2 tiros a puerta'), '+1'], [t('Cada 2 regates completados'), '+1'],
    [t('Portería a cero con 60 minutos (POR)'), '+4'], [t('Portería a cero con 60 minutos (DEF)'), '+3'], [t('Portería a cero con 60 minutos (MED)'), '+1'],
    [t('Cada 2 paradas'), '+1'], [t('Penalti parado'), '+5'], [t('Cada 5 recuperaciones o intercepciones'), '+1'], [t('Cada 3 despejes (POR y DEF)'), '+1'],
    [t('Cada 2 goles encajados (POR y DEF)'), '−1'], [t('Cada 8 pérdidas (MED y DEL) o 10 (DEF)'), '−1'],
    [t('Penalti fallado'), '−2'], [t('Penalti cometido'), '−2'], [t('Tarjeta amarilla'), '−1'], [t('Doble amarilla o roja'), '−3'],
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
        <p><b className="text-ink">{t('Para empezar:')}</b> {t('15 jugadores al azar, con el once ya puesto, y 100 M€ en las ligas nuevas.')}</p>
        <p><b className="text-ink">{t('Competición:')}</b> {t('se elige al crear la liga: una de las siete o la Superliga Mundial, que las mezcla. Fuera de LaLiga la jornada es la semana, de lunes a domingo.')}</p>
        <p><b className="text-ink">{t('Capitán:')}</b> {t('puntúa doble.')}</p>
        <p><b className="text-ink">{t('Cierre:')}</b> {t('al empezar el primer partido de la jornada el once se congela. Si ese momento te pilla con saldo negativo, puntúas 0.')}</p>
        <p><b className="text-ink">{t('Mercado')}:</b> {t('cada día salen jugadores libres; las pujas se resuelven a medianoche (hora de Madrid). En Mercado → Clausulazos fichas a los de tus rivales pagando su cláusula.')}</p>
        <p><b className="text-ink">{t('De dónde salen los datos:')}</b> {t('de ESPN. Las pérdidas son pases fallados más balones perdidos. No hay dato de penalti provocado y en algunas ligas faltan regates o intercepciones. En directo se actualiza cada minuto; regates, pases, despejes y pérdidas, cada cinco.')}</p>
        <p><b className="text-ink">{t('Lo que no es oficial:')}</b> {t('el valor de los jugadores y el extra por rendimiento los calcula la app. De disponibilidad solo se sabe la sanción: no hay datos de lesiones ni dudas.')}</p>
      </div>
    </Sheet>
  );
}
