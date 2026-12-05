/*
 * El fondo de hilos: un manojo que sube en diagonal y se va deshilachando. Se dibuja una sola vez y
 * lo único que se mueve son las dos capas enteras, muy despacio (así no gasta batería); con el
 * ahorro de datos o menos movimiento, quieto. El color de los hilos se cambia en index.css.
 */
const COUNT = 48;
const STEPS = 48;

const smooth = (from: number, to: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** El camino de un hilo: `u` va de 0 (el primero en soltarse) a 1 (el último) */
function thread(u: number) {
  const onset = 0.1 + u * 0.34;
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const s = i / STEPS;
    const apart = smooth(onset, onset + 0.5, s);
    const x = -250 + 1500 * s;
    const y = 520 + 120 * Math.sin(2 * Math.PI * (1.05 * s + 0.12))
      + apart * (u * 430 - 190 + 70 * Math.sin(2 * Math.PI * (1.4 * s + u * 0.9)));
    return `${i ? 'L' : 'M'}${x.toFixed(0)} ${y.toFixed(1)}`;
  }).join('');
}

const THREADS = Array.from({ length: COUNT }, (_, i) => {
  const u = i / (COUNT - 1);
  return { u, d: thread(u) };
});
/** Los hilos que llevan sombra ancha, la que les da cuerpo */
const SOFT = [0, 13, 31, 47];

function Layer({ half }: { half: 0 | 1 }) {
  const mine = (i: number) => (i < COUNT / 2 ? 0 : 1) === half;
  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" className={`absolute -inset-[8%] size-[116%] threads-drift-${half}`}>
      <g transform="rotate(-27 500 500)" fill="none" style={{ stroke: 'var(--thread)' }}>
        {SOFT.filter(mine).flatMap((i) => [70, 34, 13].map((width) => (
          <path key={`${i}-${width}`} d={THREADS[i].d} strokeWidth={width} strokeLinecap="round" style={{ opacity: 'var(--thread-soft)' }} />
        )))}
        {THREADS.map(({ u, d }, i) => mine(i) && (
          <path key={i} d={d} strokeWidth="1.3" style={{ opacity: `calc(var(--thread-line) * ${(1 - u * 0.7).toFixed(2)})` }} />
        ))}
      </g>
    </svg>
  );
}

export function Threads() {
  return (
    <div aria-hidden className="threads pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Layer half={0} />
      <Layer half={1} />
    </div>
  );
}
