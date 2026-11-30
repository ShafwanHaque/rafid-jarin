/**
 * Composes and renders the site's background music: an original, quiet
 * felt-piano + warm-pad piece in D major (~66 BPM), levelled to an even volume
 * with soft fades at the loop point. Synthesised from scratch,
 * so there are no licensing concerns.
 *
 *   node tools/compose-music.mjs            → public/music/background.mp3
 *
 * Tweak the tempo, chords or melodies below and re-run.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { Mp3Encoder } from '@breezystack/lamejs';

const SR = 44100;
const BPM = 66;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const OUT = new URL('../public/music/background.mp3', import.meta.url);

/* ---------------- music ---------------- */
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (n) => {
  const [, p, o] = n.match(/^([A-G]#?)(-?\d)$/);
  return 12 * (+o + 1) + NOTE[p];
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// I – vi – IV – Vsus, two bars each
const CHORDS = [
  { bass: ['D2', 'A2'], upper: ['F#3', 'A3', 'C#4', 'E4'], pad: ['D3', 'F#3', 'A3', 'E4'] }, // Dmaj9
  { bass: ['B1', 'F#2'], upper: ['D3', 'F#3', 'A3', 'C#4'], pad: ['B2', 'D3', 'F#3', 'C#4'] }, // Bm9
  { bass: ['G1', 'D2'], upper: ['B2', 'D3', 'F#3', 'A3'], pad: ['G2', 'B2', 'F#3', 'A3'] }, // Gmaj9
  { bass: ['A1', 'E2'], upper: ['D3', 'E3', 'A3', 'B3'], pad: ['A2', 'D3', 'E3', 'B3'] }, // Asus4(add9)
];

// [beat, note, beats] within an 8-bar (32-beat) pass
const MELODY_A = [
  [0, 'F#5', 1.5], [1.5, 'E5', 0.5], [2, 'F#5', 1], [3, 'A5', 1], [4, 'E5', 3.5],
  [8, 'D5', 1.5], [9.5, 'C#5', 0.5], [10, 'D5', 1], [11, 'F#5', 1], [12, 'C#5', 3.5],
  [16, 'B4', 1], [17, 'D5', 1], [18, 'F#5', 1.5], [19.5, 'E5', 0.5], [20, 'D5', 2], [22, 'A4', 2],
  [24, 'B4', 1], [25, 'C#5', 1], [26, 'E5', 2], [28, 'D5', 3.5],
];
const MELODY_B = [
  [0, 'A5', 1], [1, 'F#5', 1], [2, 'E5', 1], [3, 'F#5', 1], [4, 'A5', 2], [6, 'B5', 1], [7, 'A5', 1],
  [8, 'F#5', 2], [10, 'E5', 1], [11, 'D5', 1], [12, 'E5', 3.5],
  [16, 'D5', 1], [17, 'E5', 1], [18, 'F#5', 2], [20, 'A5', 1.5], [21.5, 'G5', 0.5], [22, 'F#5', 2],
  [24, 'E5', 2], [26, 'D5', 1], [27, 'C#5', 1], [28, 'D5', 3.5],
];
// arpeggio over the 4 upper chord tones, 8 eighth-notes per bar
const ARP = [
  [0, 1, 2, 3, 2, 1, 3, 2],
  [0, 2, 1, 3, 2, 3, 1, 2],
];

/* ---------------- deterministic "humanising" ---------------- */
let seed = 20261224;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const jitter = (amt) => (rand() - 0.5) * 2 * amt;

/* ---------------- synthesis ---------------- */
const PASSES = 3;
const TOTAL = PASSES * 8 * BAR + BAR * 2 + 6; // passes + final chord + ring-out
const N = Math.ceil(TOTAL * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

function piano(t0, m, dur, vel, pan = 0) {
  const f0 = hz(m);
  const start = Math.max(0, Math.round((t0 + jitter(0.012)) * SR));
  const tau = 2.6 * Math.min(2.2, (220 / f0) ** 0.45); // low notes ring longer
  const len = Math.min(N - start, Math.ceil((dur + 1.2 + tau * 1.5) * SR));
  const soft = 1.25 - vel * 0.55; // felt hammer: softer = darker
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let n = 1; n <= 10; n++) {
    const fn = n * f0 * Math.sqrt(1 + 0.00035 * n * n);
    if (fn > 9000) break;
    const amp = (vel / n ** 1.4) * Math.exp(-(n - 1) * soft);
    const tn = tau / (1 + 0.55 * (n - 1));
    const phase = rand() * Math.PI * 2;
    const w = (2 * Math.PI * fn) / SR;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      const atk = t < 0.008 ? t / 0.008 : 1;
      let env = atk * (0.55 * Math.exp(-t / (tn * 0.22)) + 0.45 * Math.exp(-t / tn));
      if (t > dur) env *= Math.exp(-(t - dur) / 0.35); // damper
      const s = amp * env * Math.sin(w * i + phase);
      L[start + i] += s * gl;
      R[start + i] += s * gr;
    }
  }
}

function pad(t0, m, dur, vel) {
  const f0 = hz(m);
  const start = Math.round(t0 * SR);
  const atk = 2.2;
  const rel = 2.8;
  const len = Math.min(N - start, Math.ceil((dur + rel) * SR));
  for (const [det, side] of [[-4, -0.6], [4, 0.6]]) {
    const f = f0 * 2 ** (det / 1200);
    const w = (2 * Math.PI * f) / SR;
    const ph = rand() * Math.PI * 2;
    const gl = Math.cos(((side + 1) * Math.PI) / 4);
    const gr = Math.sin(((side + 1) * Math.PI) / 4);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let env = t < atk ? 0.5 - 0.5 * Math.cos((Math.PI * t) / atk) : 1;
      if (t > dur) env *= Math.max(0, 0.5 + 0.5 * Math.cos((Math.PI * (t - dur)) / rel));
      const x = w * i + ph;
      const s = vel * env * (Math.sin(x) + 0.18 * Math.sin(2 * x) + 0.06 * Math.sin(3 * x));
      L[start + i] += s * gl;
      R[start + i] += s * gr;
    }
  }
}

for (let pass = 0; pass < PASSES; pass++) {
  const p0 = pass * 8 * BAR;
  CHORDS.forEach((c, ci) => {
    const c0 = p0 + ci * 2 * BAR;
    if (pass > 0 || ci > 0) c.pad.forEach((n) => pad(c0 - 0.4, midi(n), 2 * BAR, 0.016));
    for (let bar = 0; bar < 2; bar++) {
      const b0 = c0 + bar * BAR;
      piano(b0, midi(c.bass[0]), BEAT * 2.5, 0.42, -0.25);
      piano(b0 + BEAT * 2, midi(c.bass[1]), BEAT * 2, 0.3, -0.2);
      ARP[bar].forEach((idx, k) => {
        const accent = k % 4 === 0 ? 0.08 : 0;
        const vel = 0.2 + accent + jitter(0.03) + (pass === 0 ? 0 : -0.03);
        const m = midi(c.upper[idx]);
        piano(b0 + (k * BEAT) / 2, m, BEAT * 0.9, vel, ((m - 57) / 24) * 0.6);
      });
    }
  });
  const mel = pass === 1 ? MELODY_A : pass === 2 ? MELODY_B : null;
  mel?.forEach(([b, n, d]) => piano(p0 + b * BEAT, midi(n), d * BEAT, 0.5 + jitter(0.05), 0.15));
}

// ending: rolled Dmaj9 with the melody landing on F#
const end = PASSES * 8 * BAR;
CHORDS[0].pad.forEach((n) => pad(end - 0.4, midi(n), BAR * 1.6, 0.016));
piano(end, midi('D2'), BAR * 2, 0.45, -0.25);
piano(end, midi('D3'), BAR * 2, 0.3, -0.2);
['F#3', 'A3', 'C#4', 'E4', 'A4'].forEach((n, i) => piano(end + 0.11 * i, midi(n), BAR * 2, 0.24, 0.1 * i - 0.1));
piano(end + 0.7, midi('F#5'), BAR * 2, 0.42, 0.15);

/* ---------------- reverb (Freeverb) ---------------- */
function freeverb(input, spread) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => ({
    buf: new Float32Array(d + spread), i: 0, store: 0,
  }));
  const aps = [556, 441, 341, 225].map((d) => ({ buf: new Float32Array(d + spread), i: 0 }));
  const fb = 0.86, damp = 0.3, pre = Math.round(0.025 * SR);
  const out = new Float32Array(input.length);
  for (let n = 0; n < input.length; n++) {
    const x = (n >= pre ? input[n - pre] : 0) * 0.015;
    let y = 0;
    for (const c of combs) {
      const o = c.buf[c.i];
      c.store = o * (1 - damp) + c.store * damp;
      c.buf[c.i] = x + c.store * fb;
      c.i = (c.i + 1) % c.buf.length;
      y += o;
    }
    for (const a of aps) {
      const b = a.buf[a.i];
      a.buf[a.i] = y + b * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      y = b - y;
    }
    out[n] = y;
  }
  return out;
}
const wetL = freeverb(L, 0);
const wetR = freeverb(R, 23);

/* ---------------- mix & master ---------------- */
const WET = 0.75;
let lpL = 0, lpR = 0;
const a = 1 - Math.exp((-2 * Math.PI * 7500) / SR); // gentle top-end roll-off
for (let i = 0; i < N; i++) {
  lpL += a * (L[i] + wetL[i] * WET - lpL);
  lpR += a * (R[i] + wetR[i] * WET - lpR);
  L[i] = lpL;
  R[i] = lpR;
}
/* level meter: loudness of each 3-second stretch of the piece, ignoring the ring-out at the end */
const BLOCK = Math.round(0.1 * SR);
const NB = Math.ceil(N / BLOCK);
const blockPower = () => {
  const p = new Float64Array(NB);
  for (let i = 0; i < N; i++) p[(i / BLOCK) | 0] += (L[i] * L[i] + R[i] * R[i]) / (2 * BLOCK);
  return p;
};
const spread = (label) => {
  const p = blockPower();
  const music = Math.floor((TOTAL - 8) / 0.1); // exclude the final ring-out
  const db = [];
  for (let b = 0; b + 30 <= music; b += 10) {
    let s = 0;
    for (let k = 0; k < 30; k++) s += p[b + k];
    db.push(10 * Math.log10(s / 30 + 1e-12));
  }
  db.sort((x, y) => x - y);
  const q = (f) => db[Math.floor(f * (db.length - 1))];
  console.log(`${label}: quiet-to-loud spread ${(q(0.95) - q(0.05)).toFixed(1)} dB`);
};
spread('before levelling');

/* 1. steady level — a slow, gentle leveller evens out quiet and busy passages.
      The envelope is smoothed forwards and backwards (no lag), so the gain glides
      rather than pumping. At most ±5 dB of correction. */
{
  const p = blockPower();
  const smooth = Float64Array.from(p);
  const k = 1 - Math.exp(-0.1 / 1.6); // ~1.6 s time constant
  // simple one-pole forward then backward pass
  for (let b = 1; b < NB; b++) smooth[b] = smooth[b - 1] + k * (p[b] - smooth[b - 1]);
  for (let b = NB - 2; b >= 0; b--) smooth[b] = smooth[b + 1] + k * (smooth[b] - smooth[b + 1]);
  const musicEnd = Math.floor((TOTAL - 8) / 0.1);
  let mean = 0;
  for (let b = 0; b < musicEnd; b++) mean += smooth[b] / musicEnd;
  const g = new Float64Array(NB);
  const lim = 10 ** (5 / 20);
  for (let b = 0; b < NB; b++) {
    const want = Math.sqrt(mean / Math.max(smooth[b], 1e-12)) ** 0.75; // 75% of the way to even
    g[b] = b < musicEnd ? Math.min(lim, Math.max(1 / lim, want)) : g[musicEnd - 1]; // hold through the ring-out
  }
  for (let i = 0; i < N; i++) {
    const x = i / BLOCK - 0.5;
    const b = Math.max(0, Math.min(NB - 2, Math.floor(x)));
    const t = Math.max(0, Math.min(1, x - b));
    const gi = g[b] + (g[b + 1] - g[b]) * t;
    L[i] *= gi;
    R[i] *= gi;
  }
}
spread('after levelling ');

/* 2. loudness: ≈ -17 dBFS RMS (was -20) — present but still background */
let sum = 0;
for (let i = 0; i < N; i++) sum += L[i] * L[i] + R[i] * R[i];
const rms = Math.sqrt(sum / (2 * N));
const gain = 10 ** (-17 / 20) / rms;

/* 3. loop fades — a soft swell in and a slow fade out, so each time the track
      loops it breathes out and back in instead of cutting. Raised-cosine curves. */
const FADE_IN = 2.5 * SR;
const FADE_OUT = 5 * SR;
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
let peak = 0;
for (let i = 0; i < N; i++) {
  const fade = ease(i / FADE_IN) * ease((N - i) / FADE_OUT);
  L[i] = Math.tanh(L[i] * gain * fade * 1.1) / 1.1; // soft clip guards the odd peak
  R[i] = Math.tanh(R[i] * gain * fade * 1.1) / 1.1;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}

/* ---------------- encode ---------------- */
const toI16 = (f) => Int16Array.from(f, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
const li = toI16(L), ri = toI16(R);
const enc = new Mp3Encoder(2, SR, 112);
const chunks = [];
for (let i = 0; i < N; i += 1152) chunks.push(enc.encodeBuffer(li.subarray(i, i + 1152), ri.subarray(i, i + 1152)));
chunks.push(enc.flush());
mkdirSync(new URL('.', OUT), { recursive: true });
const mp3 = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.length)));
writeFileSync(OUT, mp3);
console.log(
  `${(N / SR).toFixed(1)}s · peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS · ${(mp3.length / 1024).toFixed(0)} KB → ${OUT.pathname}`,
);
