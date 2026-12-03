/*
 * El dibujo de los lanzamientos: estadio de noche, césped y líneas en perspectiva, portería con
 * red que se hunde y balón que gira. Los futbolistas están en `figure.ts`.
 */
import { BALL_R, GOAL, project, type Cam, type V3 } from '../../logic/shot3d';

type Ctx = CanvasRenderingContext2D;

/** Una línea del campo, troceada para que lo que queda detrás de la cámara no estorbe */
function ground(ctx: Ctx, cam: Cam, w: number, points: V3[], width = 0.12, color = 'rgb(255 255 255 / 0.82)') {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 1.2));
    for (let s = 0; s < steps; s++) {
      const p = project(cam, w, { x: a.x + ((b.x - a.x) * s) / steps, y: 0, z: a.z + ((b.z - a.z) * s) / steps });
      const q = project(cam, w, { x: a.x + ((b.x - a.x) * (s + 1)) / steps, y: 0, z: a.z + ((b.z - a.z) * (s + 1)) / steps });
      if (p.depth < 1 || q.depth < 1) continue;
      ctx.lineWidth = Math.max(0.8, width * 0.55 * ((p.k + q.k) / 2));
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
  }
}

function quad(ctx: Ctx, cam: Cam, w: number, points: V3[], fill: string | CanvasGradient) {
  const screen = points.map((p) => project(cam, w, p));
  ctx.fillStyle = fill;
  ctx.beginPath();
  screen.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
}

/** Lo que no se mueve: cielo, focos, gradas, vallas, césped y líneas. Se pinta una vez. */
export function drawStadium(ctx: Ctx, cam: Cam, w: number, h: number, goalZ: number, colors: string[]) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  sky.addColorStop(0, '#02040a');
  sky.addColorStop(1, '#14244a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const back = goalZ + 7;
  const base = project(cam, w, { x: 0, y: 0, z: back }).y;
  // Las gradas: filas de público, cada vez más pequeñas hacia arriba
  const crowd = [...colors, ...colors, '#e2e8f0', '#64748b', '#334155', '#1e293b', '#94a3b8'];
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const top = base - w * 0.3;
  ctx.fillStyle = '#0a1022';
  ctx.fillRect(0, top, w, base - top);
  const rows = 15;
  for (let row = 0; row < rows; row++) {
    const y = top + ((base - top) * (row + 0.5)) / rows;
    const size = w * (0.0052 + row * 0.00022);
    ctx.fillStyle = 'rgb(255 255 255 / 0.04)';
    ctx.fillRect(0, y + size, w, 1);
    for (let x = random() * size; x < w; x += size * 2.15) {
      ctx.globalAlpha = 0.3 + random() * 0.55;
      ctx.fillStyle = crowd[Math.floor(random() * crowd.length)];
      ctx.beginPath();
      ctx.arc(x, y + (random() - 0.5) * size, size * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - size * 0.9, y + size * 0.5, size * 1.8, size);
    }
  }
  ctx.globalAlpha = 1;
  // La cubierta y los focos
  ctx.fillStyle = '#060b18';
  ctx.fillRect(0, top - w * 0.025, w, w * 0.03);
  for (const x of [0.12, 0.5, 0.88]) {
    const cy = Math.max(w * 0.035, top - w * 0.075);
    const glow = ctx.createRadialGradient(w * x, cy, 0, w * x, cy, w * 0.2);
    glow.addColorStop(0, 'rgb(235 244 255 / 0.95)');
    glow.addColorStop(0.1, 'rgb(190 214 255 / 0.45)');
    glow.addColorStop(1, 'rgb(190 214 255 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, base);
    ctx.fillStyle = '#fff';
    for (let i = -3; i <= 3; i++) ctx.fillRect(w * x + i * w * 0.012 - w * 0.004, cy - w * 0.004, w * 0.008, w * 0.008);
  }

  // El césped: base y franjas cortadas
  const grass = ctx.createLinearGradient(0, base, 0, h);
  grass.addColorStop(0, '#0d4a29');
  grass.addColorStop(1, '#1f8a4c');
  ctx.fillStyle = grass;
  ctx.fillRect(0, base, w, h - base);
  const near = cam.z + 1.2;
  for (let z = Math.floor(near / 3) * 3; z < back; z += 3) {
    if (Math.round(z / 3) % 2) continue;
    const from = Math.max(near, z);
    const to = Math.min(back, z + 3);
    if (to > from) quad(ctx, cam, w, [{ x: -30, y: 0, z: from }, { x: 30, y: 0, z: from }, { x: 30, y: 0, z: to }, { x: -30, y: 0, z: to }], 'rgb(255 255 255 / 0.055)');
  }
  // Líneas: fondo, área grande, área pequeña, punto y media luna
  const line = (...p: [number, number][]) => ground(ctx, cam, w, p.map(([x, z]) => ({ x, y: 0, z })));
  line([-30, goalZ], [30, goalZ]);
  line([-20.15, goalZ], [-20.15, goalZ - 16.5], [20.15, goalZ - 16.5], [20.15, goalZ]);
  line([-9.16, goalZ], [-9.16, goalZ - 5.5], [9.16, goalZ - 5.5], [9.16, goalZ]);
  const spot = goalZ - 11;
  const arc = Array.from({ length: 21 }, (_, i) => {
    const a = (-0.92 + (1.84 * i) / 20);
    return [Math.sin(a) * 9.15, spot - Math.cos(a) * 9.15] as [number, number];
  });
  line(...arc);
  const dot = project(cam, w, { x: 0, y: 0, z: spot });
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(dot.x, dot.y, dot.k * 0.13, dot.k * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Las vallas
  const wall = goalZ + 5;
  quad(ctx, cam, w, [{ x: -30, y: 0, z: wall }, { x: 30, y: 0, z: wall }, { x: 30, y: 0.95, z: wall }, { x: -30, y: 0.95, z: wall }], '#070d1c');
  quad(ctx, cam, w, [{ x: -30, y: 0.95, z: wall }, { x: 30, y: 0.95, z: wall }, { x: 30, y: 1.02, z: wall }, { x: -30, y: 1.02, z: wall }], '#00f58c');
  for (let x = -14; x <= 14; x += 7) {
    const p = project(cam, w, { x, y: 0.47, z: wall });
    ctx.fillStyle = x % 14 ? '#f5b73b' : '#f8fafc';
    ctx.font = `800 ${p.k * 0.5}px 'Barlow Condensed', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOTÍN DE GOLEO', p.x, p.y, p.k * 5.6);
  }
}

/** El balón en la red, para hundirla */
export interface Bulge {
  x: number;
  y: number;
  /** Segundos desde que llegó */
  age: number;
}

export function drawNet(ctx: Ctx, cam: Cam, w: number, goalZ: number, bulge?: Bulge) {
  const sag = bulge ? Math.exp(-bulge.age * 2.6) * Math.cos(bulge.age * 13) * 0.75 : 0;
  const push = (x: number, y: number) => (bulge ? sag * Math.exp(-((x - bulge.x) ** 2 + (y - bulge.y) ** 2) / 0.55) : 0);
  const backZ = goalZ + GOAL.depth;
  const backTop = GOAL.height * 0.82;
  const strand = (points: V3[]) => {
    ctx.beginPath();
    points.forEach((p, i) => {
      const s = project(cam, w, p);
      if (i) ctx.lineTo(s.x, s.y);
      else ctx.moveTo(s.x, s.y);
    });
    ctx.stroke();
  };
  // Oscurece lo de detrás para que la red se lea
  quad(ctx, cam, w, [{ x: -GOAL.half, y: 0, z: backZ }, { x: GOAL.half, y: 0, z: backZ }, { x: GOAL.half, y: backTop, z: backZ }, { x: -GOAL.half, y: backTop, z: backZ }], 'rgb(0 6 14 / 0.28)');
  ctx.strokeStyle = 'rgb(235 245 255 / 0.34)';
  ctx.lineWidth = Math.max(0.6, w * 0.0018);
  const cols = 32;
  const lines = 12;
  const at = (i: number, j: number): V3 => {
    const x = -GOAL.half + (2 * GOAL.half * i) / cols;
    const y = (backTop * j) / lines;
    return { x, y, z: backZ + push(x, y) };
  };
  for (let i = 0; i <= cols; i++) strand(Array.from({ length: lines + 1 }, (_, j) => at(i, j)));
  for (let j = 0; j <= lines; j++) strand(Array.from({ length: cols + 1 }, (_, i) => at(i, j)));
  // Techo y costados
  for (let i = 0; i <= cols; i += 2) {
    const x = -GOAL.half + (2 * GOAL.half * i) / cols;
    strand([{ x, y: GOAL.height, z: goalZ }, at(i, lines)]);
  }
  strand([{ x: -GOAL.half, y: (GOAL.height + backTop) / 2, z: goalZ + GOAL.depth / 2 }, { x: GOAL.half, y: (GOAL.height + backTop) / 2, z: goalZ + GOAL.depth / 2 }]);
  for (const x of [-GOAL.half, GOAL.half]) {
    for (let j = 0; j <= 7; j++) strand([{ x, y: (GOAL.height * j) / 7, z: goalZ }, { x, y: (backTop * j) / 7, z: backZ }]);
    for (let d = 1; d <= 4; d++) strand([{ x, y: 0, z: goalZ + (GOAL.depth * d) / 4 }, { x, y: GOAL.height - ((GOAL.height - backTop) * d) / 4, z: goalZ + (GOAL.depth * d) / 4 }]);
  }
}

/** Los palos, redondos y con su brillo */
export function drawPosts(ctx: Ctx, cam: Cam, w: number, goalZ: number) {
  const corners = [{ x: -GOAL.half, y: 0 }, { x: -GOAL.half, y: GOAL.height }, { x: GOAL.half, y: GOAL.height }, { x: GOAL.half, y: 0 }].map((p) => project(cam, w, { ...p, z: goalZ }));
  const thick = Math.max(3, corners[0].k * 0.13);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, width, dy] of [['rgb(0 0 0 / 0.45)', thick * 1.5, 0], ['#dbe4f0', thick, 0], ['#ffffff', thick * 0.45, -thick * 0.18]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + dy) : ctx.moveTo(p.x, p.y + dy)));
    ctx.stroke();
  }
}

export function drawShadow(ctx: Ctx, cam: Cam, w: number, at: V3, radius: number, alpha: number) {
  const p = project(cam, w, { x: at.x, y: 0, z: at.z });
  if (p.depth < 1) return;
  ctx.fillStyle = `rgb(0 0 0 / ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.k * radius, p.k * radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Los doce centros de los pentágonos de un balón */
const PHI = (1 + Math.sqrt(5)) / 2;
const SPOTS = [[0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI], [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0], [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1]]
  .map(([x, y, z]) => { const n = Math.hypot(x, y, z); return [x / n, y / n, z / n]; });

export function drawBall(ctx: Ctx, cam: Cam, w: number, at: V3, spin: number, twist: number, alpha = 1) {
  const p = project(cam, w, at);
  if (p.depth < 1) return;
  // Un poco mayor que el de verdad: en el móvil hay que verlo
  const r = p.k * BALL_R * 1.4;
  ctx.save();
  ctx.globalAlpha = alpha;
  const body = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.65, '#e5eaf2');
  body.addColorStop(1, '#8c97aa');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  const [ca, sa, cb, sb] = [Math.cos(spin), Math.sin(spin), Math.cos(twist), Math.sin(twist)];
  ctx.fillStyle = '#10141d';
  for (const [x, y, z] of SPOTS) {
    // Gira hacia delante y, con comba, también de lado
    const y1 = y * ca - z * sa;
    const z1 = y * sa + z * ca;
    const x2 = x * cb + z1 * sb;
    const z2 = -x * sb + z1 * cb;
    if (z2 > 0.12) continue;
    const face = -z2;
    ctx.beginPath();
    const angle = Math.atan2(-y1, x2);
    ctx.ellipse(p.x + x2 * r * 0.92, p.y - y1 * r * 0.92, r * 0.3 * Math.max(0.2, face), r * 0.3, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = `rgb(5 7 11 / ${0.55 * alpha})`;
  ctx.lineWidth = Math.max(0.7, r * 0.07);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
}
