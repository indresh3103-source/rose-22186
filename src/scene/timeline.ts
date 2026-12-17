export const CYCLE = 78;

export type PhaseInfo = {
  index: number;
  label: string;
  start: number;
  end: number;
  progress: number;
};

export const PHASES: { label: string; start: number; end: number }[] = [
  { label: 'FORMATION', start: 0, end: 10 },
  { label: 'BLOOM', start: 10, end: 23 },
  { label: 'ORBIT', start: 23, end: 32 },
  { label: 'CLOSE-UP', start: 32, end: 38 },
  { label: 'TRANSLATION', start: 38, end: 47 },
  { label: 'REVEAL', start: 47, end: 57 },
  { label: 'DISPERSION', start: 57, end: 69 },
  { label: 'REFORM', start: 69, end: 78 },
];

type Key = [number, number];

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function smooth(t: number) {
  return t * t * (3 - 2 * t);
}

export function sampleKeys(t: number, keys: Key[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const k = smooth(clamp01((t - t0) / Math.max(0.0001, t1 - t0)));
      return v0 + (v1 - v0) * k;
    }
  }
  return keys[keys.length - 1][1];
}

export type TimelineValues = {
  formation: number;
  bloom: number;
  scatter: number;
  opacity: number;
  final: number;
  messages: number;
  phase: PhaseInfo;
};

const FORMATION_KEYS: Key[] = [
  [0, 0],
  [1.6, 0.02],
  [4, 0.18],
  [8, 0.62],
  [12, 0.94],
  [15, 1],
];

const BLOOM_KEYS: Key[] = [
  [0, 0.035],
  [8, 0.035],
  [11, 0.1],
  [15, 0.32],
  [20, 0.62],
  [26, 0.92],
  [31, 1],
  [72, 1],
  [76, 0.45],
];

const SCATTER_KEYS: Key[] = [
  [0, 0],
  [55, 0],
  [59, 0.35],
  [62, 0.92],
  [65, 1],
  [68.5, 0.15],
  [71, 0],
];

const OPACITY_KEYS: Key[] = [
  [0, 0],
  [1.2, 0.35],
  [3.4, 0.9],
  [5, 1],
  [72, 1],
  [75, 0.28],
  [77.4, 0],
  [78, 0],
];

export function timelineAt(t: number): TimelineValues {
  const formation = sampleKeys(t, FORMATION_KEYS);
  const bloom = sampleKeys(t, BLOOM_KEYS);
  const scatter = sampleKeys(t, SCATTER_KEYS);
  const opacity = sampleKeys(t, OPACITY_KEYS);
  const final = smooth(clamp01((t - 47.5) / 3)) * (1 - smooth(clamp01((t - 55.5) / 2.5)));
  const messages = smooth(clamp01((t - 35.5) / 1.5)) * (1 - smooth(clamp01((t - 46.1) / 1.3)));

  let index = 0;
  for (let i = 0; i < PHASES.length; i++) {
    if (t >= PHASES[i].start && t < PHASES[i].end) {
      index = i;
      break;
    }
    if (t >= PHASES[PHASES.length - 1].end) index = PHASES.length - 1;
  }
  const p = PHASES[index];
  const phase: PhaseInfo = {
    index,
    label: p.label,
    start: p.start,
    end: p.end,
    progress: clamp01((t - p.start) / (p.end - p.start)),
  };

  return { formation, bloom, scatter, opacity, final, messages, phase };
}

export type CameraKey = {
  t: number;
  r: number;
  theta: number;
  phi: number;
  ty: number;
  fov: number;
};

export const CAMERA_KEYS: CameraKey[] = [
  { t: 0, r: 11.4, theta: -0.25, phi: 0.1, ty: 0.05, fov: 35 },
  { t: 6, r: 10.6, theta: -0.1, phi: 0.16, ty: 0.15, fov: 35 },
  { t: 13, r: 9.0, theta: 0.15, phi: 0.24, ty: 0.3, fov: 35 },
  { t: 20, r: 8.0, theta: 0.6, phi: 0.32, ty: 0.4, fov: 35 },
  { t: 27, r: 6.6, theta: 1.05, phi: 0.36, ty: 0.45, fov: 36 },
  { t: 32, r: 4.4, theta: 1.4, phi: 0.3, ty: 0.5, fov: 38 },
  { t: 36, r: 2.2, theta: 1.75, phi: 0.16, ty: 0.55, fov: 41 },
  { t: 40, r: 1.25, theta: 2.05, phi: 0.06, ty: 0.6, fov: 44 },
  { t: 44, r: 2.6, theta: 2.35, phi: 0.06, ty: 0.55, fov: 41 },
  { t: 49, r: 5.5, theta: 2.7, phi: 0.14, ty: 0.4, fov: 37 },
  { t: 55, r: 11.8, theta: 3.1, phi: 0.06, ty: -0.1, fov: 35 },
  { t: 61, r: 12.4, theta: 3.5, phi: -0.16, ty: -0.15, fov: 35 },
  { t: 67, r: 10.6, theta: 4.0, phi: 0.1, ty: 0.05, fov: 35 },
  { t: 72, r: 10.2, theta: 4.55, phi: 0.14, ty: 0.15, fov: 35 },
  { t: 78, r: 11.4, theta: 6.033, phi: 0.1, ty: 0.05, fov: 35 },
];

export function cameraAt(t: number): CameraKey {
  let a = CAMERA_KEYS[0];
  let b = CAMERA_KEYS[1];
  if (t <= a.t) return { ...a };
  if (t >= CAMERA_KEYS[CAMERA_KEYS.length - 1].t) {
    return { ...CAMERA_KEYS[CAMERA_KEYS.length - 1] };
  }
  for (let i = 0; i < CAMERA_KEYS.length - 1; i++) {
    if (t >= CAMERA_KEYS[i].t && t <= CAMERA_KEYS[i + 1].t) {
      a = CAMERA_KEYS[i];
      b = CAMERA_KEYS[i + 1];
      break;
    }
  }
  const k = smooth(clamp01((t - a.t) / Math.max(0.0001, b.t - a.t)));
  return {
    t,
    r: a.r + (b.r - a.r) * k,
    theta: a.theta + (b.theta - a.theta) * k,
    phi: a.phi + (b.phi - a.phi) * k,
    ty: a.ty + (b.ty - a.ty) * k,
    fov: a.fov + (b.fov - a.fov) * k,
  };
}
