/**
 * Procedural watercolour-style botanicals, generated at build time as SVG data.
 * Deterministic (seeded) so every build looks identical.
 */

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => Math.round(n * 100) / 100;

/** Lanceolate leaf pointing up, base at origin. */
export function leafPath(L: number, W: number, lean = 0) {
  const l = lean * W;
  return `M0 0 C${f(W)} ${f(-L * 0.2)} ${f(W * 0.9 + l)} ${f(-L * 0.7)} ${f(l * 0.6)} ${f(-L)} C${f(-W * 0.9 + l)} ${f(-L * 0.72)} ${f(-W)} ${f(-L * 0.22)} 0 0Z`;
}

export function ribPath(L: number, W: number, lean = 0) {
  return `M0 0 Q${f(W * 0.12 + lean * W * 0.4)} ${f(-L * 0.5)} ${f(lean * W * 0.5)} ${f(-L * 0.9)}`;
}

/** Rounded petal pointing up, base at origin. */
export function petalPath(r: number, w: number, curl = 0) {
  const c = curl * w;
  return `M0 0 C${f(w * 0.95)} ${f(-r * 0.12)} ${f(w * 1.18 + c)} ${f(-r * 0.72)} ${f(w * 0.5 + c)} ${f(-r * 0.97)} Q${f(c)} ${f(-r * 1.07)} ${f(-w * 0.5 + c)} ${f(-r * 0.97)} C${f(-w * 1.18 + c)} ${f(-r * 0.72)} ${f(-w * 0.95)} ${f(-r * 0.12)} 0 0Z`;
}

export type Tone = 'deep' | 'mid' | 'pale' | 'sage';

export interface SprigOptions {
  seed: number;
  bend?: number; // horizontal offset of the tip
  leaves?: number;
  leafLen?: number;
  leafRatio?: number; // width / length
  spread?: number; // degrees from stem
  buds?: boolean;
  tones?: Tone[];
}

export interface Leaf {
  x: number;
  y: number;
  a: number;
  d: string;
  rib: string;
  tone: Tone;
  i: number;
  bud?: boolean;
}

/** A stem with alternating leaves (or buds), in a 200×400 box, base at bottom-centre. */
export function sprig(o: SprigOptions) {
  const r = rng(o.seed);
  const bend = o.bend ?? 20;
  const n = o.leaves ?? 11;
  const leafLen = o.leafLen ?? 78;
  const ratio = o.leafRatio ?? 0.24;
  const spread = o.spread ?? 42;
  const tones: Tone[] = o.tones ?? ['deep', 'mid', 'deep', 'sage', 'mid'];

  const p0 = { x: 100, y: 398 };
  const p1 = { x: 100 - bend * 0.55, y: 215 };
  const p2 = { x: 100 + bend, y: 30 };
  const pt = (t: number) => ({
    x: (1 - t) ** 2 * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x,
    y: (1 - t) ** 2 * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y,
  });
  const tan = (t: number) => {
    const dx = 2 * (1 - t) * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
    const dy = 2 * (1 - t) * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
    return (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  };

  const stem = `M${p0.x} ${p0.y} Q${f(p1.x)} ${f(p1.y)} ${f(p2.x)} ${f(p2.y)}`;
  const leaves: Leaf[] = [];

  for (let i = 0; i < n; i++) {
    const t = 0.12 + (i / n) * 0.84 + (r() - 0.5) * 0.03;
    const p = pt(t);
    const side = i % 2 === 0 ? -1 : 1;
    const a = tan(t) + side * (spread + (r() - 0.5) * 16);
    const L = leafLen * (1 - t * 0.42) * (0.86 + r() * 0.28);
    const W = L * ratio * (0.9 + r() * 0.2);
    const lean = (r() - 0.5) * 0.5 + side * 0.15;
    const bud = !!o.buds && i % 3 === 1;
    leaves.push({
      x: f(p.x),
      y: f(p.y),
      a: f(a),
      d: bud ? '' : leafPath(L, W, lean),
      rib: bud ? '' : ribPath(L, W, lean),
      tone: tones[Math.floor(r() * tones.length)],
      i,
      bud,
    });
  }
  // terminal leaf
  const tip = pt(1);
  const TL = leafLen * 0.55;
  leaves.push({
    x: f(tip.x),
    y: f(tip.y),
    a: f(tan(1)),
    d: leafPath(TL, TL * ratio, 0),
    rib: ribPath(TL, TL * ratio, 0),
    tone: 'mid',
    i: n,
  });

  return { stem, leaves };
}

export interface PetalLayer {
  petals: { a: number; d: string; vein: string }[];
  fill: string;
  i: number;
}

/** A layered white bloom (gardenia / garden rose), centred on origin, radius ≈ 100. */
export function bloom(seed: number, petalsOuter = 7) {
  const r = rng(seed);
  const spec = [
    { n: petalsOuter, R: 96, w: 40, fill: 'url(#petal-outer)' },
    { n: petalsOuter - 1, R: 76, w: 34, fill: 'url(#petal-mid)' },
    { n: 5, R: 55, w: 28, fill: 'url(#petal-mid)' },
    { n: 5, R: 36, w: 20, fill: 'url(#petal-inner)' },
    { n: 3, R: 22, w: 14, fill: 'url(#petal-inner)' },
  ];
  const layers: PetalLayer[] = spec.map((s, li) => {
    const off = r() * 360;
    const petals = Array.from({ length: s.n }, (_, k) => {
      const a = off + (k * 360) / s.n + (r() - 0.5) * 14;
      const R = s.R * (0.9 + r() * 0.16);
      const w = s.w * (0.9 + r() * 0.2);
      const curl = (r() - 0.5) * 0.5;
      return {
        a: f(a),
        d: petalPath(R, w, curl),
        vein: `M0 -4 Q${f(curl * w * 0.4)} ${f(-R * 0.45)} ${f(curl * w * 0.3)} ${f(-R * 0.78)}`,
      };
    });
    return { petals, fill: s.fill, i: li };
  });
  const stamens = Array.from({ length: 14 }, () => {
    const a = r() * Math.PI * 2;
    const d = 3 + r() * 8;
    return { x: f(Math.cos(a) * d), y: f(Math.sin(a) * d), r: f(1.1 + r() * 1.3) };
  });
  return { layers, stamens };
}

/** Leaves arranged in an open wreath around a circle (for monograms). */
export function wreath(seed: number, radius = 82, count = 13) {
  const r = rng(seed);
  const leaves: Leaf[] = [];
  // two arcs from the bottom (90°) up each side, leaving the top open
  for (const side of [-1, 1]) {
    for (let k = 0; k < count; k++) {
      const t = k / (count - 1);
      const ang = 90 + side * (8 + t * 132); // degrees, 90 = bottom
      const rad = (ang * Math.PI) / 180;
      const x = Math.cos(rad) * radius;
      const y = Math.sin(rad) * radius;
      // tangent direction going away from bottom
      const tangent = ang + side * 90;
      const out = k % 2 === 0 ? 1 : -1;
      const a = tangent + 90 + out * 32 + (r() - 0.5) * 10;
      const L = 24 * (1 - t * 0.35) * (0.9 + r() * 0.2);
      leaves.push({
        x: f(x),
        y: f(y),
        a: f(a),
        d: leafPath(L, L * 0.36, (r() - 0.5) * 0.4),
        rib: ribPath(L, L * 0.36, 0),
        tone: (['deep', 'mid', 'sage'] as Tone[])[Math.floor(r() * 3)],
        i: k,
      });
    }
  }
  return leaves;
}
