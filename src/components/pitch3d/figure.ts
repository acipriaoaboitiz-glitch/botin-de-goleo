/*
 * Los futbolistas: cuerpos con volumen sobre el esqueleto de `poses.ts`. Cada miembro es una sola
 * silueta que se ensancha en el músculo y se estrecha en la articulación, la ropa va encima y la luz
 * entra siempre por arriba a la izquierda. No retratan a nadie: todos tienen la misma cara.
 */
import { project, type Cam, type Screen, type V3 } from '../../logic/shot3d';
import { isLight, mix } from './colors';
import type { Skeleton } from './poses';

type Ctx = CanvasRenderingContext2D;

export interface Look {
  shirt: string;
  sleeve: string;
  shorts: string;
  socks: string;
  /** El dibujo real de la camiseta, si ya ha llegado */
  pattern?: HTMLImageElement;
  name?: string;
  number?: number | null;
  keeper?: boolean;
  /** De espaldas a la cámara */
  back?: boolean;
  skin: string;
  hair: string;
  /** Peinado, de 0 a 2: para que la barrera no sea un calco */
  style?: number;
}

const EDGE = 'rgb(6 9 14 / 0.6)';

const between = (a: V3, b: V3, k: number): V3 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
const add = (a: V3, x: number, y: number, z: number): V3 => ({ x: a.x + x, y: a.y + y, z: a.z + z });
const unit = (a: V3, b: V3): V3 => {
  const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
  return { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d };
};
const along = (a: V3, dir: V3, d: number): V3 => add(a, dir.x * d, dir.y * d, dir.z * d);

/** Un punto en la pantalla con el grosor que tiene ahí el cuerpo, en píxeles */
interface Knot {
  x: number;
  y: number;
  r: number;
}

/** Una curva suave que pasa cerca de todos los puntos */
function flow(path: Path2D, points: { x: number; y: number }[]) {
  for (let i = 1; i < points.length - 1; i++) {
    const next = points[i + 1];
    path.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + next.x) / 2, (points[i].y + next.y) / 2);
  }
  const last = points[points.length - 1];
  path.lineTo(last.x, last.y);
}

/** Hacia dónde va un miembro en cada punto y sus dos orillas */
function shores(knots: Knot[]) {
  const heading = knots.map((_, i) => {
    const a = knots[Math.max(0, i - 1)];
    const b = knots[Math.min(knots.length - 1, i + 1)];
    return Math.atan2(b.y - a.y, b.x - a.x);
  });
  const side = (sign: number) => knots.map((p, i) => ({ x: p.x - Math.sin(heading[i]) * p.r * sign, y: p.y + Math.cos(heading[i]) * p.r * sign }));
  return { heading, left: side(1), right: side(-1) };
}

/** La manga: sale del cuello, rodea el hombro y vuelve por la axila */
function raglan(knots: Knot[], collar: { x: number; y: number }, armpit: { x: number; y: number }, middle: { x: number; y: number }): Path2D {
  const { left, right } = shores(knots);
  const far = (p: { x: number; y: number }) => Math.hypot(p.x - middle.x, p.y - middle.y);
  const [outer, inner] = far(left[1]) > far(right[1]) ? [left, right] : [right, left];
  const path = new Path2D();
  path.moveTo(collar.x, collar.y);
  flow(path, [collar, ...outer]);
  const end = inner.length - 1;
  path.lineTo(inner[end].x, inner[end].y);
  flow(path, [inner[end], ...inner.slice(1, end).reverse(), armpit]);
  path.closePath();
  return path;
}

/** La silueta de un miembro: un tubo que cambia de grosor, con los extremos redondos o cortados (la ropa) */
function tube(knots: Knot[], cut = false): Path2D {
  const shore = shores(knots);
  const { heading, left } = shore;
  const right = shore.right.reverse();
  const path = new Path2D();
  path.moveTo(left[0].x, left[0].y);
  flow(path, left);
  const end = knots[knots.length - 1];
  if (cut) path.lineTo(right[0].x, right[0].y);
  else path.arc(end.x, end.y, end.r, heading[knots.length - 1] + Math.PI / 2, heading[knots.length - 1] - Math.PI / 2, true);
  flow(path, right);
  path.arc(knots[0].x, knots[0].y, knots[0].r, heading[0] - Math.PI / 2, heading[0] + Math.PI / 2, true);
  path.closePath();
  return path;
}

interface Piece {
  path: Path2D;
  color: string;
  /** Grosor de referencia para la sombra */
  r: number;
}

/**
 * Pinta varias piezas como una sola cosa: primero todos los bordes y luego los rellenos, que tapan
 * las costuras interiores. Cada una queda en sombra por su lado derecho.
 */
function solid(ctx: Ctx, pieces: Piece[], edge: number) {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge * 2;
  if (edge) for (const p of pieces) ctx.stroke(p.path);
  for (const { path, color, r } of pieces) {
    ctx.save();
    ctx.fillStyle = mix(color, 0, 0.34);
    ctx.fill(path);
    ctx.clip(path);
    for (const [shift, alpha] of [[0.32, 0.6], [0.58, 1]] as const) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(-r * shift, -r * shift * 0.45);
      ctx.fillStyle = color;
      ctx.fill(path);
      ctx.restore();
    }
    ctx.restore();
  }
}

/** El brillo de los focos, por dentro de una pieza */
function shine(ctx: Ctx, piece: Piece, knots: Knot[], alpha: number) {
  ctx.save();
  ctx.clip(piece.path);
  ctx.strokeStyle = `rgb(255 255 255 / ${alpha})`;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = piece.r * 0.45;
  ctx.beginPath();
  knots.forEach((p, i) => (i ? ctx.lineTo(p.x - p.r * 0.45, p.y - p.r * 0.1) : ctx.moveTo(p.x - p.r * 0.45, p.y - p.r * 0.1)));
  ctx.stroke();
  ctx.restore();
}

export function drawPlayer(ctx: Ctx, cam: Cam, w: number, s: Skeleton, look: Look) {
  const P = (v: V3) => project(cam, w, v);
  const knot = (v: V3, radius: number): Knot => {
    const p = P(v);
    return { x: p.x, y: p.y, r: radius * p.k };
  };
  const unitPx: Screen = P(s.pelvis);
  const edge = Math.max(0.45, unitPx.k * 0.0075);
  const trim = look.sleeve.toLowerCase() !== look.shirt.toLowerCase() ? look.sleeve : look.shorts.toLowerCase() !== look.shirt.toLowerCase() ? look.shorts : isLight(look.shirt) ? '#1f2937' : '#f8fafc';
  /** Tubo entre articulaciones: [tramo, grosor], donde el tramo 0–1 es el primer hueso y 1–2 el segundo */
  const limb = (a: V3, b: V3, c: V3, profile: [number, number][]) => profile.map(([t, r]) => knot(t <= 1 ? between(a, b, t) : between(b, c, t - 1), r));
  const piece = (knots: Knot[], color: string, cut = false): Piece => ({ path: tube(knots, cut), color, r: Math.max(...knots.map((k) => k.r)) });
  const skinPiece = (knots: Knot[], gloss = 0.14) => {
    const p = piece(knots, look.skin);
    solid(ctx, [p], edge);
    shine(ctx, p, knots, gloss);
  };
  const band = (a: Knot, b: Knot, color: string, thick: number) => {
    const angle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
    ctx.strokeStyle = color;
    ctx.lineCap = 'butt';
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(b.x - Math.cos(angle) * b.r, b.y - Math.sin(angle) * b.r);
    ctx.lineTo(b.x + Math.cos(angle) * b.r, b.y + Math.sin(angle) * b.r);
    ctx.stroke();
  };

  /* ---- Piernas, la de atrás primero ---- */
  const legs = [[s.lHip, s.lKnee, s.lFoot, -1], [s.rHip, s.rKnee, s.rFoot, 1]] as const;
  const farFirst = [...legs].sort((a, b) => P(b[1]).depth - P(a[1]).depth);
  const ahead = look.back ? 1 : -1;
  for (const [hip, knee, foot, side] of farFirst) {
    skinPiece(limb(hip, knee, foot, [[0, 0.062], [0.4, 0.088], [0.72, 0.074], [1, 0.063], [1.14, 0.064], [1.34, 0.079], [1.66, 0.056], [1.93, 0.043], [2, 0.045]]));
    // La media, hasta la rodilla
    const sock = limb(hip, knee, foot, [[1.1, 0.071], [1.34, 0.084], [1.66, 0.061], [1.93, 0.048], [2, 0.05]]);
    const stocking = piece(sock, look.socks, true);
    solid(ctx, [stocking], edge);
    shine(ctx, stocking, sock, 0.16);
    band(sock[1], sock[0], trim, Math.max(1, sock[0].r * 0.42));
    // La bota: talón, empeine y puntera, con la suela clara
    const heel = add(foot, 0, -0.012, -ahead * 0.035);
    const toe = add(foot, side * 0.05, -0.032, ahead * 0.14);
    const boot = [knot(heel, 0.05), knot(add(foot, 0, -0.018, 0), 0.059), knot(between(foot, toe, 0.6), 0.051), knot(toe, 0.036)];
    solid(ctx, [piece(boot, look.keeper ? '#00d47a' : '#1b2233')], edge);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = look.keeper ? '#f8fafc' : '#00f58c';
    ctx.lineWidth = Math.max(0.6, boot[1].r * 0.2);
    ctx.beginPath();
    ctx.moveTo(boot[1].x, boot[1].y + boot[1].r * 0.15);
    ctx.lineTo(boot[2].x, boot[2].y + boot[2].r * 0.1);
    ctx.stroke();
    ctx.strokeStyle = '#d7dde8';
    ctx.lineWidth = Math.max(0.6, boot[1].r * 0.24);
    ctx.beginPath();
    boot.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + p.r * 0.82) : ctx.moveTo(p.x, p.y + p.r * 0.82)));
    ctx.stroke();
  }

  /* ---- Pantalón ---- */
  const hips = unit(s.lHip, s.rHip);
  const up = unit(s.pelvis, s.neck);
  const waistAt = (side: number, rise: number) => P(along(along(s.pelvis, hips, side), up, rise));
  const seat = new Path2D();
  const rim = [waistAt(-0.152, 0.085), waistAt(0.152, 0.085), waistAt(0.182, -0.07), waistAt(0.1, -0.16), waistAt(0, -0.13), waistAt(-0.1, -0.16), waistAt(-0.182, -0.07)];
  rim.forEach((p, i) => (i ? seat.lineTo(p.x, p.y) : seat.moveTo(p.x, p.y)));
  seat.closePath();
  const trunks = legs.map(([hip, knee, foot]) => limb(hip, knee, foot, [[0, 0.084], [0.3, 0.104], [0.74, 0.093]]));
  const shorts: Piece[] = [{ path: seat, color: look.shorts, r: unitPx.k * 0.12 }, ...trunks.map((k) => piece(k, look.shorts, true))];
  solid(ctx, shorts, edge);
  trunks.forEach((k, i) => {
    shine(ctx, shorts[i + 1], k, 0.12);
    band(k[1], k[2], 'rgb(0 0 0 / 0.28)', Math.max(0.8, k[2].r * 0.16));
  });
  // La entrepierna
  ctx.strokeStyle = 'rgb(0 0 0 / 0.3)';
  ctx.lineWidth = Math.max(0.7, unitPx.k * 0.008);
  ctx.beginPath();
  ctx.moveTo(waistAt(0, 0.01).x, waistAt(0, 0.01).y);
  ctx.lineTo(rim[4].x, rim[4].y);
  ctx.stroke();

  /* ---- Tronco: hombros y pecho anchos y de ahí casi recto, con el dibujo de la camiseta ---- */
  const shoulders = unit(s.lShoulder, s.rShoulder);
  const chest = (t: number, half: number) => {
    const k = Math.min(1, Math.max(0, (t - 0.15) / 0.85));
    const axis = unit({ x: 0, y: 0, z: 0 }, between(shoulders, hips, k));
    return P(along(between(s.neck, s.pelvis, t), axis, half));
  };
  const profile: [number, number][] = [[-0.05, 0.085], [0.015, 0.18], [0.1, 0.252], [0.24, 0.236], [0.4, 0.204], [0.62, 0.178], [0.84, 0.166], [1, 0.163]];
  const right = profile.map(([t, half]) => chest(t, half));
  const left = profile.map(([t, half]) => chest(t, -half)).reverse();
  const torso = new Path2D();
  torso.moveTo(right[0].x, right[0].y);
  flow(torso, right);
  const hem = chest(1.03, 0);
  torso.quadraticCurveTo(hem.x, hem.y, left[0].x, left[0].y);
  flow(torso, left);
  const nape = chest(look.back ? -0.02 : 0.06, 0);
  torso.quadraticCurveTo(nape.x, nape.y, right[0].x, right[0].y);
  torso.closePath();

  const neck = P(s.neck);
  const pelvis = P(s.pelvis);
  const tall = Math.hypot(neck.x - pelvis.x, neck.y - pelvis.y) || 1;
  const wide = neck.k * 0.46;
  const lean = Math.atan2(neck.x - pelvis.x, -(neck.y - pelvis.y));
  /* La manga (en el portero, medio brazo) se funde con la camiseta: comparten el borde de fuera */
  const arms = [[s.lShoulder, s.lElbow, s.lHand, -1], [s.rShoulder, s.rElbow, s.rHand, 1]] as const;
  const reaching = [...arms].sort((a, b) => P(b[2]).depth - P(a[2]).depth).map(([shoulder, elbow, hand, side]) => {
    const joint = between(shoulder, s.neck, 0.08);
    const cloth = limb(joint, elbow, hand, look.keeper ? [[0, 0.076], [0.3, 0.077], [0.7, 0.062]] : [[0, 0.077], [0.24, 0.083], [0.58, 0.068]]);
    const arm = unit(shoulder, elbow);
    const spine = unit(s.pelvis, s.neck);
    const raised = arm.x * spine.x + arm.y * spine.y + arm.z * spine.z > 0.15;
    const path = raised ? tube(cloth, true) : raglan(cloth, chest(0.005, side * 0.11), chest(0.32, side * 0.165), chest(0.55, 0));
    const sleeve: Piece = { path, color: look.sleeve, r: cloth[1].r };
    return { elbow, hand, side, joint, cloth, sleeve };
  });

  /* ---- Cuello: por detrás de la camiseta, que le tapa el arranque ---- */
  const throat = [knot(between(s.neck, s.head, 0.12), 0.073), knot(between(s.neck, s.head, 0.38), 0.067), knot(between(s.neck, s.head, 0.7), 0.066)];
  skinPiece(throat, 0.08);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge * 2;
  for (const arm of reaching) ctx.stroke(arm.sleeve.path);
  ctx.stroke(torso);
  ctx.fillStyle = look.shirt;
  ctx.fill(torso);
  ctx.save();
  ctx.clip(torso);
  ctx.translate((neck.x + pelvis.x) / 2, (neck.y + pelvis.y) / 2);
  ctx.rotate(lean);
  if (look.pattern?.complete && look.pattern.naturalWidth) ctx.drawImage(look.pattern, -wide * 0.58, -tall * 0.62, wide * 1.16, tall * 1.28);
  // El volumen del pecho: luz a la izquierda, sombra a la derecha y bajo la cintura
  const round = ctx.createLinearGradient(-wide * 0.55, 0, wide * 0.55, 0);
  round.addColorStop(0, 'rgb(0 0 0 / 0.16)');
  round.addColorStop(0.24, 'rgb(255 255 255 / 0.17)');
  round.addColorStop(0.55, 'rgb(0 0 0 / 0)');
  round.addColorStop(1, 'rgb(0 0 0 / 0.46)');
  ctx.fillStyle = round;
  ctx.fillRect(-wide, -tall, wide * 2, tall * 2);
  const drop = ctx.createLinearGradient(0, -tall * 0.5, 0, tall * 0.55);
  drop.addColorStop(0, 'rgb(255 255 255 / 0.07)');
  drop.addColorStop(0.62, 'rgb(0 0 0 / 0)');
  drop.addColorStop(1, 'rgb(0 0 0 / 0.3)');
  ctx.fillStyle = drop;
  ctx.fillRect(-wide, -tall, wide * 2, tall * 2);
  // Arrugas en la cintura y la columna (o la línea del pecho)
  ctx.strokeStyle = 'rgb(0 0 0 / 0.12)';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.7, tall * 0.018);
  ctx.beginPath();
  ctx.moveTo(-wide * 0.36, tall * 0.25);
  ctx.quadraticCurveTo(-wide * 0.16, tall * 0.34, wide * 0.02, tall * 0.31);
  ctx.moveTo(wide * 0.36, tall * 0.31);
  ctx.quadraticCurveTo(wide * 0.2, tall * 0.38, wide * 0.05, tall * 0.39);
  if (look.back) {
    ctx.moveTo(0, tall * 0.31);
    ctx.lineTo(0, tall * 0.46);
  } else {
    ctx.moveTo(-wide * 0.3, -tall * 0.17);
    ctx.quadraticCurveTo(-wide * 0.14, -tall * 0.1, -wide * 0.02, -tall * 0.15);
    ctx.quadraticCurveTo(wide * 0.14, -tall * 0.1, wide * 0.3, -tall * 0.17);
  }
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = isLight(look.shirt) ? '#0b0f19' : '#ffffff';
  ctx.strokeStyle = isLight(look.shirt) ? '#ffffff' : '#0b0f19';
  ctx.lineWidth = Math.max(1, tall * 0.03);
  const write = (text: string, y: number, size: number, max: number) => {
    ctx.font = `800 ${size}px 'Barlow Condensed', sans-serif`;
    ctx.strokeText(text, 0, y, max);
    ctx.fillText(text, 0, y, max);
  };
  if (look.back) {
    if (look.name) write(look.name, -tall * 0.23, tall * 0.14, wide * 0.56);
    if (look.number) write(String(look.number), tall * 0.05, tall * 0.4, wide * 0.6);
  } else if (look.number) write(String(look.number), -tall * 0.01, tall * 0.22, wide * 0.45);
  ctx.restore();

  // El cuello de la camiseta
  const collar = [chest(-0.045, -0.076), chest(look.back ? -0.035 : 0.012, 0), chest(-0.045, 0.076)];
  ctx.strokeStyle = trim;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, neck.k * 0.022);
  ctx.beginPath();
  ctx.moveTo(collar[0].x, collar[0].y);
  ctx.quadraticCurveTo(collar[1].x, collar[1].y + (collar[1].y - (collar[0].y + collar[2].y) / 2), collar[2].x, collar[2].y);
  ctx.stroke();

  /* ---- Brazos, con la mano o el guante ---- */
  for (const { elbow, hand, side, joint, cloth, sleeve } of reaching) {
    const bare = limb(joint, elbow, hand, [[0.46, 0.063], [0.72, 0.058], [1, 0.047], [1.24, 0.058], [1.62, 0.045], [2, 0.033]]);
    const dir = unit(elbow, hand);
    // El pulgar mira hacia dentro
    const thumb = add(along(hand, dir, 0.055), -side * 0.044, 0.012, 0);
    if (look.keeper) {
      const forearm = piece(bare, look.sleeve);
      solid(ctx, [forearm], edge);
      shine(ctx, forearm, bare, 0.16);
      const palm = [knot(along(hand, dir, -0.015), 0.038), knot(along(hand, dir, 0.06), 0.07), knot(along(hand, dir, 0.14), 0.052)];
      const grip = [knot(along(hand, dir, 0.025), 0.03), knot(thumb, 0.025)];
      solid(ctx, [piece(grip, '#eef2f7'), piece(palm, '#f4f7fb')], edge);
      band(palm[1], palm[0], '#00d47a', Math.max(1, palm[0].r * 0.55));
      ctx.strokeStyle = 'rgb(20 30 50 / 0.35)';
      ctx.lineWidth = Math.max(0.5, palm[1].r * 0.09);
      const across = Math.atan2(palm[2].y - palm[1].y, palm[2].x - palm[1].x);
      for (const off of [-0.34, 0.06, 0.44]) {
        const ox = -Math.sin(across) * palm[2].r * off * 1.4;
        const oy = Math.cos(across) * palm[2].r * off * 1.4;
        ctx.beginPath();
        ctx.moveTo(palm[1].x + ox, palm[1].y + oy);
        ctx.lineTo(palm[2].x + ox + Math.cos(across) * palm[2].r * 0.8, palm[2].y + oy + Math.sin(across) * palm[2].r * 0.8);
        ctx.stroke();
      }
    } else {
      skinPiece(bare);
      const fingers = [knot(hand, 0.033), knot(along(hand, dir, 0.047), 0.043), knot(along(hand, dir, 0.102), 0.025)];
      const grip = [knot(along(hand, dir, 0.02), 0.022), knot(thumb, 0.015)];
      solid(ctx, [piece(grip, look.skin), piece(fingers, look.skin)], edge);
    }
    solid(ctx, [sleeve], 0);
    shine(ctx, sleeve, cloth, 0.14);
    band(cloth[1], cloth[2], look.keeper ? 'rgb(0 0 0 / 0.14)' : trim, Math.max(1, cloth[2].r * (look.keeper ? 0.14 : 0.3)));
  }

  drawHead(ctx, P(between(s.neck, s.head, 0.93)), lean, look, edge);
}

/** La cabeza: cráneo y mandíbula cuadrada, orejas y pelo corto; de frente, además, la cara */
function drawHead(ctx: Ctx, at: Screen, lean: number, look: Look, edge: number) {
  const a = at.k * 0.088;
  const b = at.k * 0.117;
  const style = look.style ?? 0;
  const dark = mix(look.skin, 0, 0.3);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(lean);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge * 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * a * 0.98, b * 0.06, a * 0.2, b * 0.18, side * 0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = side < 0 ? look.skin : dark;
    ctx.fill();
  }
  const skull = new Path2D();
  skull.moveTo(-a, -b * 0.12);
  skull.bezierCurveTo(-a * 1.04, -b * 0.72, -a * 0.62, -b, 0, -b);
  skull.bezierCurveTo(a * 0.62, -b, a * 1.04, -b * 0.72, a, -b * 0.12);
  skull.bezierCurveTo(a * 1, b * 0.3, a * 0.95, b * 0.5, a * 0.84, b * 0.7);
  skull.quadraticCurveTo(a * 0.68, b * 0.92, a * 0.34, b * 1.01);
  skull.quadraticCurveTo(0, b * 1.06, -a * 0.34, b * 1.01);
  skull.quadraticCurveTo(-a * 0.68, b * 0.92, -a * 0.84, b * 0.7);
  skull.bezierCurveTo(-a * 0.95, b * 0.5, -a * 1, b * 0.3, -a, -b * 0.12);
  skull.closePath();
  ctx.stroke(skull);
  ctx.fillStyle = look.skin;
  ctx.fill(skull);
  ctx.save();
  ctx.clip(skull);
  const light = ctx.createRadialGradient(-a * 0.42, -b * 0.28, a * 0.15, 0, 0, b * 1.22);
  light.addColorStop(0, 'rgb(255 232 214 / 0.3)');
  light.addColorStop(0.55, 'rgb(0 0 0 / 0)');
  light.addColorStop(1, 'rgb(40 12 0 / 0.42)');
  ctx.fillStyle = light;
  ctx.fillRect(-a * 1.2, -b * 1.2, a * 2.4, b * 2.4);

  if (!look.back && a > 3) {
    ctx.lineCap = 'round';
    // La barba de días: mandíbula, mentón y bigote
    ctx.fillStyle = mix(look.hair, 40, 0.2);
    ctx.globalAlpha = style === 1 ? 0.62 : 0.3;
    const beard = new Path2D();
    beard.moveTo(-a * 1.02, b * 0.16);
    beard.quadraticCurveTo(-a * 0.72, b * 0.52, -a * 0.34, b * 0.47);
    beard.quadraticCurveTo(0, b * 0.39, a * 0.34, b * 0.47);
    beard.quadraticCurveTo(a * 0.72, b * 0.52, a * 1.02, b * 0.16);
    beard.lineTo(a * 1.1, b * 1.2);
    beard.lineTo(-a * 1.1, b * 1.2);
    beard.closePath();
    ctx.fill(beard);
    ctx.globalAlpha = 1;
    // Cejas rectas y marcadas, y los ojos bajo ellas
    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgb(60 28 12 / 0.2)';
      ctx.beginPath();
      ctx.ellipse(side * a * 0.42, -b * 0.07, a * 0.27, b * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mix(look.hair, 0, 0.2);
      ctx.lineWidth = Math.max(0.9, b * 0.095);
      ctx.beginPath();
      ctx.moveTo(side * a * 0.16, -b * 0.13);
      ctx.lineTo(side * a * 0.4, -b * 0.17);
      ctx.lineTo(side * a * 0.68, -b * 0.15);
      ctx.stroke();
      ctx.fillStyle = '#d9cfc6';
      ctx.beginPath();
      ctx.ellipse(side * a * 0.41, -b * 0.045, a * 0.14, b * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d120d';
      ctx.beginPath();
      ctx.arc(side * a * 0.4, -b * 0.045, Math.max(0.6, b * 0.036), 0, Math.PI * 2);
      ctx.fill();
    }
    // La nariz, ancha, y la boca seria
    ctx.strokeStyle = 'rgb(72 34 18 / 0.55)';
    ctx.lineWidth = Math.max(0.6, a * 0.075);
    ctx.beginPath();
    ctx.moveTo(a * 0.07, -b * 0.06);
    ctx.lineTo(a * 0.15, b * 0.24);
    ctx.quadraticCurveTo(a * 0.2, b * 0.33, a * 0.03, b * 0.32);
    ctx.moveTo(-a * 0.03, b * 0.32);
    ctx.quadraticCurveTo(-a * 0.2, b * 0.33, -a * 0.17, b * 0.25);
    ctx.stroke();
    ctx.strokeStyle = 'rgb(55 24 16 / 0.7)';
    ctx.lineWidth = Math.max(0.6, b * 0.036);
    ctx.beginPath();
    ctx.moveTo(-a * 0.32, b * 0.57);
    ctx.lineTo(a * 0.32, b * 0.57);
    ctx.stroke();
  }
  ctx.restore();

  // El pelo, corto: arriba con algo de cuerpo y rapado en los lados y la nuca
  const lift = [1.07, 1.02, 1.14][style % 3];
  const fade = new Path2D();
  fade.moveTo(-a, -b * 0.2);
  if (look.back) {
    fade.quadraticCurveTo(-a * 0.96, b * 0.24, -a * 0.5, b * 0.36);
    fade.quadraticCurveTo(0, b * 0.42, a * 0.5, b * 0.36);
    fade.quadraticCurveTo(a * 0.96, b * 0.24, a, -b * 0.2);
    fade.quadraticCurveTo(0, -b * 0.4, -a, -b * 0.2);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = look.hair;
    ctx.fill(fade);
    ctx.globalAlpha = 1;
  }
  const hair = new Path2D();
  const sides = look.back ? -0.1 : -0.14;
  hair.moveTo(-a * 1.02, b * sides);
  hair.bezierCurveTo(-a * 1.12, -b * 0.82, -a * 0.68, -b * lift, 0, -b * lift);
  hair.bezierCurveTo(a * 0.68, -b * lift, a * 1.12, -b * 0.82, a * 1.02, b * sides);
  if (look.back) {
    hair.quadraticCurveTo(a * 0.62, b * 0.1, 0, b * 0.12);
    hair.quadraticCurveTo(-a * 0.62, b * 0.1, -a * 1.02, b * sides);
  } else {
    // Por delante, la patilla corta y el nacimiento del pelo, recto
    const brow = [-0.62, -0.7, -0.56][style % 3];
    hair.lineTo(a * 0.9, -b * 0.16);
    hair.quadraticCurveTo(a * 0.86, -b * 0.52, a * 0.62, -b * 0.6);
    hair.quadraticCurveTo(a * 0.2, -b * (style === 2 ? 0.76 : 0.56), 0, b * brow);
    hair.quadraticCurveTo(-a * 0.34, -b * 0.62, -a * 0.62, -b * 0.6);
    hair.quadraticCurveTo(-a * 0.86, -b * 0.52, -a * 0.9, -b * 0.16);
  }
  hair.closePath();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge * 1.4;
  ctx.stroke(hair);
  ctx.fillStyle = style === 1 ? mix(look.hair, 120, 0.22) : look.hair;
  ctx.fill(hair);
  ctx.save();
  ctx.clip(hair);
  ctx.strokeStyle = 'rgb(255 214 180 / 0.2)';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.6, a * 0.09);
  ctx.beginPath();
  for (const [x, y] of [[-0.62, -0.66], [-0.32, -0.82], [0.02, -0.88]]) {
    ctx.moveTo(a * x, b * y);
    ctx.quadraticCurveTo(a * (x + 0.16), b * (y - 0.12), a * (x + 0.36), b * (y - 0.08));
  }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
