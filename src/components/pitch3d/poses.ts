/* Las posturas de los futbolistas: dónde queda cada articulación, en metros. */
import type { V3 } from '../../logic/shot3d';

const NAMES = ['pelvis', 'neck', 'head', 'lShoulder', 'rShoulder', 'lElbow', 'rElbow', 'lHand', 'rHand', 'lHip', 'rHip', 'lKnee', 'rKnee', 'lFoot', 'rFoot'] as const;
type Name = (typeof NAMES)[number];
export type Skeleton = Record<Name, V3>;
/** Cada articulación respecto a los pies: [a lo ancho, altura, hacia la cámara en negativo] */
type Pose = Record<Name, [number, number, number]>;

/** Los dos lados iguales: se escribe el izquierdo */
function even(centre: { pelvis: Pose['pelvis']; neck: Pose['neck']; head: Pose['head'] }, side: Record<'Shoulder' | 'Elbow' | 'Hand' | 'Hip' | 'Knee' | 'Foot', [number, number, number]>): Pose {
  const out = { ...centre } as Pose;
  for (const [part, [x, y, z]] of Object.entries(side)) {
    out[`l${part}` as Name] = [-x, y, z];
    out[`r${part}` as Name] = [x, y, z];
  }
  return out;
}

const STAND = even({ pelvis: [0, 0.96, 0], neck: [0, 1.52, 0], head: [0, 1.72, 0] }, {
  Shoulder: [0.22, 1.44, 0], Elbow: [0.31, 1.16, 0.02], Hand: [0.33, 0.89, -0.03], Hip: [0.1, 0.93, 0], Knee: [0.145, 0.5, 0], Foot: [0.175, 0.05, 0],
});
const READY = even({ pelvis: [0, 0.8, 0], neck: [0, 1.32, -0.12], head: [0, 1.52, -0.15] }, {
  Shoulder: [0.22, 1.25, -0.1], Elbow: [0.43, 1.03, -0.14], Hand: [0.53, 0.99, -0.36], Hip: [0.12, 0.78, 0], Knee: [0.28, 0.46, -0.14], Foot: [0.34, 0.05, 0],
});
/** Estirado con los brazos por encima de la cabeza: la base de la palomita */
const STRETCH = even({ pelvis: [0, 0.96, 0], neck: [0, 1.52, 0], head: [0, 1.72, 0] }, {
  Shoulder: [0.2, 1.47, 0], Elbow: [0.24, 1.79, -0.04], Hand: [0.13, 2.12, -0.08], Hip: [0.11, 0.93, 0], Knee: [0.15, 0.52, 0.05], Foot: [0.22, 0.12, 0.12],
});
const WALL_STAND = even({ pelvis: [0, 0.96, 0], neck: [0, 1.52, 0], head: [0, 1.72, 0] }, {
  Shoulder: [0.22, 1.44, 0], Elbow: [0.28, 1.17, -0.05], Hand: [0.05, 0.93, -0.18], Hip: [0.1, 0.93, 0], Knee: [0.13, 0.5, 0], Foot: [0.155, 0.05, 0],
});
const KICK_BACK: Pose = {
  ...STAND, pelvis: [0, 0.93, 0], neck: [-0.08, 1.47, 0.1], head: [-0.09, 1.67, 0.12],
  lShoulder: [-0.31, 1.4, 0.1], rShoulder: [0.13, 1.4, 0.1], lElbow: [-0.62, 1.32, 0.1], lHand: [-0.86, 1.4, 0.1], rElbow: [0.34, 1.16, -0.1], rHand: [0.38, 0.92, -0.14],
  lKnee: [-0.14, 0.5, 0.12], lFoot: [-0.16, 0.05, 0.16], rKnee: [0.2, 0.56, -0.28], rFoot: [0.3, 0.5, -0.66],
};
const KICK_THROUGH: Pose = {
  ...STAND, pelvis: [0, 0.97, 0.12], neck: [-0.1, 1.51, 0.05], head: [-0.11, 1.71, 0.05],
  lShoulder: [-0.32, 1.44, 0.05], rShoulder: [0.11, 1.45, 0.05], lElbow: [-0.6, 1.22, -0.05], lHand: [-0.7, 1, -0.1], rElbow: [0.4, 1.3, 0.2], rHand: [0.55, 1.2, 0.35],
  lKnee: [-0.14, 0.52, 0.12], lFoot: [-0.16, 0.07, 0.08], rKnee: [-0.02, 0.72, 0.5], rFoot: [-0.16, 0.72, 0.9],
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (k: number) => k * k * (3 - 2 * k);

function blend(a: Pose, b: Pose, k: number): Pose {
  return Object.fromEntries(NAMES.map((n) => [n, a[n].map((v, i) => v + (b[n][i] - v) * k)])) as Pose;
}

const place = (pose: Pose, at: V3): Skeleton =>
  Object.fromEntries(NAMES.map((n) => [n, { x: at.x + pose[n][0], y: at.y + pose[n][1], z: at.z + pose[n][2] }])) as Skeleton;

/** Quien lanza: respira, toma carrerilla (`run` de 0 a 1) y acompaña el golpeo */
export function kicker(from: V3, to: V3, run: number, after: number, clock: number): Skeleton {
  if (run <= 0) return place(blend(STAND, READY, 0.07 + 0.04 * Math.sin(clock * 2.2)), from);
  const at = { x: from.x + (to.x - from.x) * smooth(clamp(run)), y: 0, z: from.z + (to.z - from.z) * smooth(clamp(run)) };
  if (run < 0.62) {
    // La carrera: piernas y brazos alternos
    const step = Math.sin((run / 0.62) * Math.PI * 3);
    const pose = blend(STAND, STAND, 0);
    pose.lKnee = [-0.13, 0.5 + Math.max(0, step) * 0.16, -0.18 * step];
    pose.lFoot = [-0.14, 0.05 + Math.max(0, step) * 0.28, -0.34 * step];
    pose.rKnee = [0.13, 0.5 + Math.max(0, -step) * 0.16, 0.18 * step];
    pose.rFoot = [0.14, 0.05 + Math.max(0, -step) * 0.28, 0.34 * step];
    // Cada brazo va con la pierna contraria, doblado por el codo
    pose.lElbow = [-0.29, 1.19, 0.17 * step];
    pose.lHand = [-0.27, 1.13 + 0.08 * step, 0.12 + 0.3 * step];
    pose.rElbow = [0.29, 1.19, -0.17 * step];
    pose.rHand = [0.27, 1.13 - 0.08 * step, 0.12 - 0.3 * step];
    return place(pose, at);
  }
  const swing = clamp((run - 0.62) / 0.38);
  const pose = swing < 0.5 ? blend(STAND, KICK_BACK, smooth(swing * 2)) : blend(KICK_BACK, KICK_THROUGH, smooth((swing - 0.5) * 2));
  return place(after > 0 ? blend(KICK_THROUGH, STAND, smooth(clamp((after - 0.45) / 0.6))) : pose, at);
}

/** Quien está en la barrera: quieto, saltando (`jump` en metros) o encogido por el susto */
export function waller(at: V3, jump: number, clock: number): Skeleton {
  const bend = jump > 0 ? Math.min(1, jump * 3) : 0.04 + 0.02 * Math.sin(clock * 2 + at.x * 5);
  const pose = blend(WALL_STAND, { ...WALL_STAND, lKnee: [-0.16, 0.56, -0.14], rKnee: [0.16, 0.56, -0.14], lFoot: [-0.14, 0.22, 0.1], rFoot: [0.14, 0.22, 0.1] }, jump > 0 ? bend : 0);
  return place(pose, { x: at.x, y: jump, z: at.z });
}

/**
 * El portero: en guardia en `x`, y al volar (`dive` de 0 a 1) se estira y gira el cuerpo entero
 * para que las manos lleguen a `target`.
 */
export function keeper(x: number, z: number, target: { x: number; y: number } | undefined, dive: number, clock: number): Skeleton {
  const sway = target && dive > 0 ? 0 : Math.sin(clock * 2.4) * 0.16;
  const bob = target && dive > 0 ? 0 : Math.abs(Math.sin(clock * 4.8)) * 0.05;
  const standing = place(READY, { x: x + sway, y: bob, z });
  if (!target || dive <= 0) return standing;
  const k = 1 - (1 - clamp(dive)) ** 2;
  const dx = target.x - x;
  // Inclinación desde la vertical, según hacia dónde estén las manos
  const angle = Math.max(-1.65, Math.min(1.65, Math.atan2(dx, Math.max(-0.25, target.y - 0.75))));
  const reach = 1.12;
  const pelvis = {
    x: x + (target.x - Math.sin(angle) * reach - x) * k,
    y: Math.max(0.28, 0.8 + (Math.max(0.28, target.y - Math.cos(angle) * reach) - 0.8) * k),
  };
  const turn = angle * k;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const pose = blend(READY, STRETCH, Math.min(1, k * 1.5));
  const [, py] = pose.pelvis;
  return Object.fromEntries(NAMES.map((n) => {
    const [px, y, pz] = pose[n];
    const up = y - py;
    return [n, { x: pelvis.x + px * cos + up * sin, y: Math.max(0.05, pelvis.y - px * sin + up * cos), z: z + pz }];
  })) as Skeleton;
}
