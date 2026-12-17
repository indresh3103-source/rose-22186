import * as THREE from 'three';
import { PHRASES, PHRASE_COUNT } from '../data/phrases';
import { ATLAS_COLS, ATLAS_ROWS } from './textAtlas';

const HEAD_Y = 1.35;
const HEAD_PARTICLES = 16986;
const STEM_PARTICLES = 2300;
const LEAF_PARTICLES = 2400;
const SEPAL_PARTICLES = 500;

const UP = new THREE.Vector3(0, 1, 0);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

type PetalLayer = {
  count: number;
  r0: number;
  length: number;
  width: number;
  tilt: number;
  curl: number;
  cup: number;
  lift: number;
  droop: number;
  ruffle: number;
  twist: number;
  y: number;
};

const LAYERS: PetalLayer[] = [
  { count: 3, r0: 0.035, length: 1.25, width: 0.58, tilt: 0.05, curl: 0.08, cup: -0.60, lift: 0.30, droop: 0.02, ruffle: 0.02, twist: 0.08, y: 0.05 },
  { count: 4, r0: 0.07, length: 1.42, width: 0.72, tilt: 0.12, curl: 0.12, cup: -0.54, lift: 0.26, droop: 0.05, ruffle: 0.03, twist: -0.07, y: 0.02 },
  { count: 5, r0: 0.105, length: 1.55, width: 0.84, tilt: 0.25, curl: 0.16, cup: -0.44, lift: 0.22, droop: 0.08, ruffle: 0.045, twist: 0.07, y: 0.0 },
  { count: 6, r0: 0.14, length: 1.64, width: 0.94, tilt: 0.44, curl: 0.20, cup: -0.30, lift: 0.20, droop: 0.14, ruffle: 0.06, twist: -0.06, y: -0.02 },
  { count: 7, r0: 0.175, length: 1.70, width: 1.02, tilt: 0.64, curl: 0.23, cup: -0.14, lift: 0.18, droop: 0.20, ruffle: 0.08, twist: 0.055, y: -0.04 },
  { count: 8, r0: 0.21, length: 1.76, width: 1.10, tilt: 0.83, curl: 0.26, cup: 0.03, lift: 0.16, droop: 0.28, ruffle: 0.10, twist: -0.045, y: -0.06 },
  { count: 8, r0: 0.24, length: 1.82, width: 1.16, tilt: 1.00, curl: 0.28, cup: 0.16, lift: 0.14, droop: 0.38, ruffle: 0.12, twist: 0.035, y: -0.08 },
  { count: 7, r0: 0.27, length: 1.86, width: 1.22, tilt: 1.16, curl: 0.30, cup: 0.26, lift: 0.12, droop: 0.52, ruffle: 0.14, twist: -0.03, y: -0.10 },
];

const PETAL_PALETTES: string[][] = [
  ['#4a0718', '#6b0c24', '#8a1130'],
  ['#6b0a22', '#921433', '#b81d43'],
  ['#8f1234', '#b51f46', '#d62e5a'],
  ['#b22046', '#d63662', '#ee557f'],
  ['#cf3a65', '#e75a82', '#f986a6'],
  ['#e3567e', '#f386a4', '#ffb4c9'],
  ['#ec8ba5', '#fbb8ca', '#ffdbe6'],
  ['#e39aae', '#f5bfce', '#ffe1ea'],
];

const DEEP = new THREE.Color('#6f0d29');
const PALE = new THREE.Color('#fff0f4');

function petalPaletteColor(layer: number, rng: () => number): THREE.Color {
  const pal = PETAL_PALETTES[Math.min(layer, PETAL_PALETTES.length - 1)];
  const a = new THREE.Color(pal[Math.floor(rng() * pal.length)]);
  const b = new THREE.Color(pal[Math.floor(rng() * pal.length)]);
  a.lerp(b, rng() * 0.65);
  if (rng() < 0.08) a.lerp(DEEP, 0.55);
  if (rng() < 0.05) a.lerp(PALE, 0.35);
  return a;
}

type Petal = {
  layer: number;
  index: number;
  angle: number;
  params: PetalLayer;
  closed: PetalLayer;
  phase: number;
};

function buildPetals(): Petal[] {
  const petals: Petal[] = [];
  const rng = mulberry32(0x51f15e);
  LAYERS.forEach((params, layer) => {
    const closed: PetalLayer = {
      ...params,
      tilt: params.tilt * 0.14 + 0.03,
      length: params.length * 0.9,
      width: params.width * 0.66,
      r0: params.r0 * 0.7,
      droop: params.droop * 0.2,
      cup: params.cup - 0.22,
      lift: params.lift * 0.7,
      curl: params.curl * 0.2,
      ruffle: params.ruffle * 0.4,
    };
    for (let i = 0; i < params.count; i++) {
      const angle =
        (i / params.count) * Math.PI * 2 +
        layer * 0.72 +
        (rng() - 0.5) * 0.22;
      petals.push({
        layer,
        index: i,
        angle,
        params,
        closed,
        phase: rng() * Math.PI * 2,
      });
    }
  });
  return petals;
}

/** Broad, rounded petal silhouette: wide shoulder, soft pointed tip. */
function petalWidthFactor(v: number): number {
  const vv = Math.max(0, Math.min(1, v));
  const shoulder = Math.pow(Math.max(0, Math.sin(Math.PI * (0.07 + 0.84 * vv))), 0.58);
  const tip = Math.sqrt(Math.max(0, 1 - Math.pow(vv, 7)));
  return shoulder * tip;
}

function petalPoint(
  params: PetalLayer,
  u: number,
  v: number,
  angle: number,
  phase: number,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  const vv = Math.max(0, Math.min(1, v));
  const width = params.width * petalWidthFactor(vv);

  const spineR =
    params.r0 +
    params.length * (Math.sin(params.tilt) * vv + params.curl * vv * vv * vv);
  const spineY =
    params.y +
    params.length * (Math.cos(params.tilt) * vv - params.droop * vv * vv);

  const cup = params.cup * u * u * width * 0.95;
  const ruffle =
    params.ruffle *
    Math.sin(u * Math.PI * 3 + phase) *
    Math.pow(vv, 2.1) *
    width;
  const tangential = u * width;

  const tw = params.twist * vv;
  const ct = Math.cos(tw);
  const st = Math.sin(tw);
  const radialOffset = spineR + (cup + ruffle) * ct - tangential * st;
  const tangentialOffset = tangential * ct + (cup + ruffle) * st;

  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  // petal edges lift into a spoon / cup, giving the bloom its volume
  const edgeLift = params.lift * u * u * width * (0.3 + 0.7 * vv);

  target.set(
    ca * radialOffset - sa * tangentialOffset,
    spineY + edgeLift,
    sa * radialOffset + ca * tangentialOffset,
  );
  return target;
}

/** Oval leaf blade with a pointed tip. */
function leafWidthFactor(v: number): number {
  const vv = Math.max(0, Math.min(1, v));
  const body = Math.pow(Math.max(0, Math.sin(Math.PI * (0.04 + 0.94 * vv))), 0.62);
  const tip = Math.sqrt(Math.max(0, 1 - Math.pow(vv, 10)));
  const serration = 1 + 0.035 * Math.sin(vv * 58);
  return body * tip * serration;
}

function leafPointLocal(
  u: number,
  v: number,
  length: number,
  width: number,
  droop: number,
  arch: number,
): THREE.Vector3 {
  const vv = Math.max(0, Math.min(1, v));
  const w = width * leafWidthFactor(vv);
  const fold = 0.22 * u * u * w;
  return new THREE.Vector3(
    length * vv,
    arch * Math.sin(Math.PI * vv) - droop * vv * vv + fold,
    u * w,
  );
}

type SurfaceSample = {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  tangent: THREE.Vector3;
};

function sampleSurface(
  fn: (u: number, v: number, out: THREE.Vector3) => THREE.Vector3,
  u: number,
  v: number,
  hint: THREE.Vector3,
  out: SurfaceSample,
): SurfaceSample {
  const eps = 0.0025;
  const uu = Math.max(-0.999, Math.min(0.999, u));
  const vv = Math.max(0.001, Math.min(0.999, v));
  const p = fn(uu, vv, new THREE.Vector3());
  const pu = fn(uu + eps, vv, new THREE.Vector3());
  const pv = fn(uu, vv + eps, new THREE.Vector3());
  const du = pu.sub(p);
  const dv = pv.sub(p);
  out.position.copy(p);
  out.tangent.copy(du).normalize();
  out.normal.crossVectors(dv, du).normalize();
  if (out.normal.dot(hint) < 0) out.normal.negate();
  if (out.normal.lengthSq() < 0.2) out.normal.copy(hint).normalize();
  return out;
}

function petalArea(params: PetalLayer, angle: number, phase: number) {
  let area = 0;
  const n = 6;
  const p0 = new THREE.Vector3();
  const pu = new THREE.Vector3();
  const pv = new THREE.Vector3();
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const u = -1 + (2 * i) / n;
      const v = j / n;
      petalPoint(params, u, v, angle, phase, p0);
      petalPoint(params, u + 0.02, v, angle, phase, pu);
      petalPoint(params, u, v + 0.02, angle, phase, pv);
      du.copy(pu).sub(p0);
      dv.copy(pv).sub(p0);
      area += du.cross(dv).length();
    }
  }
  return area;
}

function stemCurve() {
  return new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 1.33, 0),
      new THREE.Vector3(0.025, 0.95, 0.012),
      new THREE.Vector3(0.095, 0.38, 0.03),
      new THREE.Vector3(0.12, -0.22, 0.02),
      new THREE.Vector3(0.055, -0.86, -0.008),
      new THREE.Vector3(-0.07, -1.58, -0.022),
      new THREE.Vector3(-0.155, -2.3, 0.008),
      new THREE.Vector3(-0.2, -2.98, 0.03),
    ],
    false,
    'catmullrom',
    0.5,
  );
}

type LeafSpec = {
  t: number;
  az: number;
  length: number;
  width: number;
  droop: number;
  arch: number;
  tilt: number;
  twist: number;
  count: number;
  hueShift: number;
};

const LEAVES: LeafSpec[] = [
  { t: 0.6, az: 0.38, length: 1.32, width: 0.56, droop: 0.26, arch: 0.12, tilt: 0.15, twist: 0.18, count: 1030, hueShift: 0 },
  { t: 0.41, az: Math.PI + 0.3, length: 1.16, width: 0.5, droop: 0.22, arch: 0.1, tilt: 0.19, twist: -0.16, count: 830, hueShift: 0.06 },
  { t: 0.74, az: Math.PI * 0.46, length: 0.86, width: 0.36, droop: 0.18, arch: 0.08, tilt: 0.13, twist: 0.22, count: 540, hueShift: -0.04 },
];

const LEAF_PALETTE = ['#0a2f23', '#124a35', '#1b6549', '#288a63', '#43b589', '#7fe0ba'];
const LEAF_VEIN_PALETTE = ['#59cfa4', '#8af0c9', '#b9ffe0'];

type LeafFrame = {
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  side: THREE.Vector3;
  normal: THREE.Vector3;
  spec: LeafSpec;
};

function makeLeafFrame(spec: LeafSpec, curve: THREE.CatmullRomCurve3): LeafFrame {
  const origin = curve.getPointAt(spec.t);
  const dir = new THREE.Vector3(Math.cos(spec.az), 0, Math.sin(spec.az));
  const side = new THREE.Vector3(-Math.sin(spec.az), 0, Math.cos(spec.az));
  const normal = new THREE.Vector3().crossVectors(dir, side).normalize();
  origin.addScaledVector(dir, 0.1);
  return { origin, dir, side, normal, spec };
}

function leafWorldPoint(
  frame: LeafFrame,
  u: number,
  v: number,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  const local = leafPointLocal(u, v, frame.spec.length, frame.spec.width, frame.spec.droop, frame.spec.arch);
  const twist = frame.spec.twist * v;
  const ct = Math.cos(twist);
  const st = Math.sin(twist);
  const ly = local.y * ct - local.z * st;
  const lz = local.y * st + local.z * ct;
  const tilt = frame.spec.tilt;
  const x = local.x * Math.cos(tilt) + ly * Math.sin(tilt);
  const y = -local.x * Math.sin(tilt) + ly * Math.cos(tilt);
  const z = lz;
  return target
    .copy(frame.origin)
    .addScaledVector(frame.dir, x)
    .addScaledVector(UP, y)
    .addScaledVector(frame.side, z);
}

export type RoseBuild = {
  geometry: THREE.InstancedBufferGeometry;
  glowGeometry: THREE.BufferGeometry;
  count: number;
  stats: { head: number; stem: number; leaves: number; sepals: number };
};

export function buildRose(): RoseBuild {
  const rng = mulberry32(0x9e3779b9);
  const petals = buildPetals();
  const curve = stemCurve();

  // ---------- attribute containers ----------
  const posO: number[] = [];
  const posC: number[] = [];
  const nrmO: number[] = [];
  const nrmC: number[] = [];
  const tanO: number[] = [];
  const tanC: number[] = [];
  const colors: number[] = [];
  const phraseIds: number[] = [];
  const seeds: number[] = [];
  const scales: number[] = [];
  const scatter: number[] = [];
  const delays: number[] = [];

  const pushParticle = (
    o: SurfaceSample,
    c: SurfaceSample,
    color: THREE.Color,
    scale: number,
    offsetAlongNormal: number,
  ) => {
    const so = o.position.clone().addScaledVector(o.normal, offsetAlongNormal);
    const sc = c.position.clone().addScaledVector(c.normal, offsetAlongNormal);
    posO.push(so.x, so.y, so.z);
    posC.push(sc.x, sc.y, sc.z);
    nrmO.push(o.normal.x, o.normal.y, o.normal.z);
    nrmC.push(c.normal.x, c.normal.y, c.normal.z);
    tanO.push(o.tangent.x, o.tangent.y, o.tangent.z);
    tanC.push(c.tangent.x, c.tangent.y, c.tangent.z);
    colors.push(color.r, color.g, color.b);
    phraseIds.push(Math.floor(rng() * PHRASES.length));
    seeds.push(rng());
    scales.push(scale);
    const th = rng() * Math.PI * 2;
    const yy = rng() * 2 - 1;
    const rr = Math.sqrt(Math.max(0, 1 - yy * yy));
    const radius = 4.5 + Math.pow(rng(), 0.7) * 15.5;
    scatter.push(
      Math.cos(th) * rr * radius,
      yy * radius * 0.72 + 1.1,
      Math.sin(th) * rr * radius,
    );
    delays.push(rng() * 0.34);
  };

  // ---------- petals ----------
  const petalAreas = petals.map((p) => petalArea(p.params, p.angle, p.phase));
  const totalArea = petalAreas.reduce((a, b) => a + b, 0);
  const rawCounts = petalAreas.map((a) => Math.max(70, Math.round((a / totalArea) * HEAD_PARTICLES)));
  let assigned = rawCounts.reduce((a, b) => a + b, 0);
  let guard = 0;
  while (assigned !== HEAD_PARTICLES && guard++ < 10000) {
    const idx = assigned < HEAD_PARTICLES
      ? rawCounts.indexOf(Math.max(...rawCounts))
      : rawCounts.indexOf(Math.min(...rawCounts.filter((c) => c > 70)));
    if (idx < 0) break;
    rawCounts[idx] += assigned < HEAD_PARTICLES ? 1 : -1;
    assigned += assigned < HEAD_PARTICLES ? 1 : -1;
  }

  const petalSampleO: SurfaceSample = {
    position: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
  };
  const petalSampleC: SurfaceSample = {
    position: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
  };

  let headCount = 0;
  petals.forEach((petal, petalIndex) => {
    const count = rawCounts[petalIndex];
    const angle = petal.angle;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const hint = new THREE.Vector3(ca, 0.55, sa).normalize();
    const hintC = new THREE.Vector3(ca, 0.8, sa).normalize();
    const openFn = (u: number, v: number, out: THREE.Vector3) =>
      petalPoint(petal.params, u, v, angle, petal.phase, out);
    const closedFn = (u: number, v: number, out: THREE.Vector3) =>
      petalPoint(petal.closed, u, v, angle, petal.phase, out);

    for (let i = 0; i < count; i++) {
      let u = 0;
      let v = 0;
      let tries = 0;
      do {
        u = (rng() * 2 - 1) * 0.94;
        v = 0.025 + rng() * 0.95;
        const w = petalWidthFactor(v);
        tries++;
        if (rng() < w * 0.95 + 0.05) break;
      } while (tries < 30);
      sampleSurface(openFn, u, v, hint, petalSampleO);
      sampleSurface(closedFn, u, v, hintC, petalSampleC);

      const rotate = (rng() - 0.5) * 0.2;
      petalSampleO.tangent.applyAxisAngle(petalSampleO.normal, rotate);
      petalSampleC.tangent.applyAxisAngle(petalSampleC.normal, rotate);

      const color = petalPaletteColor(petal.layer, rng);
      const scale =
        (0.1 + petal.layer * 0.012) *
        (0.8 + rng() * 0.45) *
        (Math.abs(u) > 0.8 ? 0.88 : 1);
      pushParticle(petalSampleO, petalSampleC, color, scale, 0.002 + rng() * 0.007);
      headCount++;
    }
  });

  // ---------- stem ----------
  const stemTmp = new THREE.Vector3();
  const stemTangent = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const stemSampleO: SurfaceSample = {
    position: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
  };
  const stemColors = ['#0d3a2a', '#15523a', '#1f6d4d', '#2e8f66', '#54b98d'];
  for (let i = 0; i < STEM_PARTICLES; i++) {
    const t = 0.01 + ((i + rng()) / STEM_PARTICLES) * 0.975;
    curve.getPointAt(t, stemTmp);
    curve.getTangentAt(t, stemTangent).normalize();
    const theta = rng() * Math.PI * 2;
    radial.set(Math.cos(theta), 0, Math.sin(theta));
    radial.addScaledVector(stemTangent, -radial.dot(stemTangent)).normalize();
    const radius =
      (0.072 + (1 - t) * 0.038 + Math.sin(t * 26) * 0.004) *
      (1 + (rng() - 0.5) * 0.08);
    stemSampleO.position.copy(stemTmp).addScaledVector(radial, radius);
    stemSampleO.normal.copy(radial);
    const circumferential = new THREE.Vector3().crossVectors(stemTangent, radial).normalize();
    const vertical = new THREE.Vector3().crossVectors(radial, circumferential).normalize();
    stemSampleO.tangent.copy(circumferential);
    if (rng() < 0.5) {
      stemSampleO.tangent.lerp(vertical, 0.22).normalize();
    } else {
      stemSampleO.tangent.lerp(vertical, -0.22).normalize();
    }
    const color = new THREE.Color(stemColors[Math.floor(rng() * stemColors.length)]);
    if (rng() < 0.12) color.lerp(new THREE.Color('#8ff0c8'), 0.3);
    const scale = 0.062 + rng() * 0.03;
    // stem does not unfold; use the same surface for both states
    pushParticle(stemSampleO, stemSampleO, color, scale, 0.001 + rng() * 0.004);
  }

  // ---------- leaves ----------
  let leafCount = 0;
  const leafFrames = LEAVES.map((spec) => makeLeafFrame(spec, curve));
  leafFrames.forEach((frame) => {
    const hint = new THREE.Vector3().copy(UP).addScaledVector(frame.dir, 0.25).normalize();
    const sample: SurfaceSample = {
      position: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
    };
    const fn = (u: number, v: number, out: THREE.Vector3) => leafWorldPoint(frame, u, v, out);

    // petiole
    const petioleCount = 40;
    const attach = curve.getPointAt(frame.spec.t);
    const base = frame.origin.clone();
    for (let i = 0; i < petioleCount; i++) {
      const s = rng();
      const p = attach.clone().lerp(base, s);
      p.y += Math.sin(s * Math.PI) * 0.04;
      const dir = new THREE.Vector3().subVectors(base, attach).normalize();
      const n = new THREE.Vector3(Math.cos(frame.spec.az + Math.PI / 2), 0, Math.sin(frame.spec.az + Math.PI / 2));
      const p2 = p.clone().addScaledVector(n, (rng() - 0.5) * 0.03);
      sample.position.copy(p2);
      sample.normal.copy(n);
      sample.tangent.copy(dir);
      const color = new THREE.Color('#2f8c65');
      pushParticle(sample, sample, color, 0.046 + rng() * 0.022, 0.001);
      leafCount++;
    }

    const bladeCount = frame.spec.count - petioleCount;
    for (let i = 0; i < bladeCount; i++) {
      let u = 0;
      let v = 0;
      let vein = 0;
      const roll = rng();
      if (roll < 0.1) {
        // midrib
        u = (rng() - 0.5) * 0.06;
        v = 0.05 + rng() * 0.9;
        vein = 1;
      } else if (roll < 0.24) {
        // lateral veins
        const k = Math.floor(rng() * 6);
        const side = rng() < 0.5 ? -1 : 1;
        const s = rng();
        v = 0.16 + k * 0.115 + s * 0.09;
        u = side * s * 0.82;
        vein = 2;
      } else {
        do {
          u = (rng() * 2 - 1) * 0.93;
          v = 0.02 + rng() * 0.95;
          const w = leafWidthFactor(v);
          if (rng() < w * 0.95 + 0.05) break;
        } while (true);
      }
      sampleSurface(fn, u, v, hint, sample);
      const rotate = (rng() - 0.5) * 0.32;
      sample.tangent.applyAxisAngle(sample.normal, rotate);

      let color: THREE.Color;
      if (vein === 1) {
        color = new THREE.Color(LEAF_VEIN_PALETTE[Math.floor(rng() * LEAF_VEIN_PALETTE.length)]);
      } else if (vein === 2) {
        color = new THREE.Color(LEAF_VEIN_PALETTE[Math.floor(rng() * 2)]);
        color.lerp(new THREE.Color('#4fbc92'), 0.25);
      } else {
        color = new THREE.Color(LEAF_PALETTE[Math.floor(rng() * LEAF_PALETTE.length)]);
        const grad = smoothstep(0.15, 0.95, v);
        color.lerp(new THREE.Color('#4ec79a'), grad * 0.24);
        if (rng() < 0.08) color.lerp(new THREE.Color('#b9ffe3'), 0.3);
      }
      const scale = (vein ? 0.112 : 0.096) * (0.8 + rng() * 0.5);
      pushParticle(sample, sample, color, scale, 0.001 + rng() * 0.004);
      leafCount++;
    }
  });

  // ---------- sepals ----------
  let sepalCount = 0;
  const sepalRng = mulberry32(0xabcdef);
  for (let s = 0; s < 5; s++) {
    const az = (s / 5) * Math.PI * 2 + 0.35;
    const origin = new THREE.Vector3(Math.cos(az) * 0.08, HEAD_Y - 0.02, Math.sin(az) * 0.08);
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
    const side = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az));
    const fn = (u: number, v: number, out: THREE.Vector3) => {
      const local = leafPointLocal(u, v, 0.62, 0.15, 0.18, 0.06);
      const tilt = 0.95;
      const x = local.x * Math.cos(tilt) + local.y * Math.sin(tilt);
      const y = -local.x * Math.sin(tilt) + local.y * Math.cos(tilt);
      return out
        .copy(origin)
        .addScaledVector(dir, x)
        .addScaledVector(UP, y)
        .addScaledVector(side, local.z);
    };
    const hint = new THREE.Vector3().copy(UP).addScaledVector(dir, 0.3).normalize();
    const sample: SurfaceSample = {
      position: new THREE.Vector3(),
      normal: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
    };
    for (let i = 0; i < SEPAL_PARTICLES / 5; i++) {
      const u = (sepalRng() * 2 - 1) * 0.85;
      const v = 0.04 + sepalRng() * 0.9;
      sampleSurface(fn, u, v, hint, sample);
      const color = new THREE.Color(LEAF_PALETTE[1 + Math.floor(sepalRng() * 3)]);
      color.lerp(new THREE.Color('#8fdcb9'), sepalRng() * 0.2);
      pushParticle(sample, sample, color, 0.055 + sepalRng() * 0.025, 0.001);
      sepalCount++;
    }
  }

  const count = posO.length / 3;
  if (count !== PHRASE_COUNT) {
    console.warn(`Rose particle count ${count} does not match ${PHRASE_COUNT}`);
  }

  // ---------- instanced geometry ----------
  const base = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.attributes.position);
  geometry.setAttribute('uv', base.attributes.uv);
  geometry.instanceCount = count;

  const inst = (name: string, arr: number[], itemSize: number) => {
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), itemSize));
  };
  inst('aPosO', posO, 3);
  inst('aPosC', posC, 3);
  inst('aNrmO', nrmO, 3);
  inst('aNrmC', nrmC, 3);
  inst('aTanO', tanO, 3);
  inst('aTanC', tanC, 3);
  inst('aColor', colors, 3);
  inst('aPhrase', phraseIds, 1);
  inst('aSeed', seeds, 1);
  inst('aScale', scales, 1);
  inst('aScatter', scatter, 3);
  inst('aDelay', delays, 1);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 22);

  // ---------- glow geometry (a subset) ----------
  const glowPos: number[] = [];
  const glowPosC: number[] = [];
  const glowColor: number[] = [];
  const glowSeed: number[] = [];
  const glowScale: number[] = [];
  const glowScatter: number[] = [];
  const glowDelay: number[] = [];
  const stride = 2;
  for (let i = 0; i < count; i += stride) {
    const o = i * 3;
    const s = i;
    glowPos.push(posO[o], posO[o + 1], posO[o + 2]);
    glowPosC.push(posC[o], posC[o + 1], posC[o + 2]);
    glowColor.push(colors[o], colors[o + 1], colors[o + 2]);
    glowSeed.push(seeds[s]);
    glowScale.push(scales[s]);
    glowScatter.push(scatter[o], scatter[o + 1], scatter[o + 2]);
    glowDelay.push(delays[s]);
  }
  const glowGeometry = new THREE.BufferGeometry();
  glowGeometry.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  glowGeometry.setAttribute('aPosC', new THREE.Float32BufferAttribute(glowPosC, 3));
  glowGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(glowColor, 3));
  glowGeometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(glowSeed, 1));
  glowGeometry.setAttribute('aScale', new THREE.Float32BufferAttribute(glowScale, 1));
  glowGeometry.setAttribute('aScatter', new THREE.Float32BufferAttribute(glowScatter, 3));
  glowGeometry.setAttribute('aDelay', new THREE.Float32BufferAttribute(glowDelay, 1));
  glowGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 22);

  return {
    geometry,
    glowGeometry,
    count,
    stats: {
      head: headCount,
      stem: STEM_PARTICLES,
      leaves: leafCount,
      sepals: sepalCount,
    },
  };
}

export { HEAD_Y, ATLAS_COLS, ATLAS_ROWS };
