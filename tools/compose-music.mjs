/**
 * Composes and renders the site's background music: an original, modern
 * lo-fi / neo-soul piece in F major (~84 BPM) — warm Rhodes chords, soft sub
 * bass, brushed drums with a gentle sidechain "breath", and a bell melody.
 *
 * The sparse intro (pad + keys only) is level-matched to the full groove, so the
 * music is at a comfortable volume from the first second. Synthesised from
 * scratch, so there are no licensing concerns.
 *
 *   node tools/compose-music.mjs            → public/music/lofi.mp3
 *
 * Tweak the tempo, chords, melody or arrangement below and re-run.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { Mp3Encoder } from '@breezystack/lamejs';

const SR = 44100;
const BPM = 84;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const OUT = new URL('../public/music/lofi.mp3', import.meta.url);

/* ---------------- music ---------------- */
const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const midi = (n) => {
  const [, p, o] = n.match(/^([A-G][#b]?)(-?\d)$/);
  return 12 * (+o + 1) + NOTE[p];
};
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Bbmaj9 – Am7 – Gm9 – C9sus4, one bar each
const CHORDS = [
  { bass: 'Bb1', keys: ['F3', 'A3', 'C4', 'D4'], pad: ['Bb2', 'F3', 'A3', 'D4'] },
  { bass: 'A1', keys: ['G3', 'A3', 'C4', 'E4'], pad: ['A2', 'E3', 'G3', 'C4'] },
  { bass: 'G1', keys: ['F3', 'A3', 'Bb3', 'D4'], pad: ['G2', 'D3', 'F3', 'Bb3'] },
  { bass: 'C2', keys: ['F3', 'G3', 'Bb3', 'D4'], pad: ['C3', 'F3', 'G3', 'Bb3'] },
];

// [beat, note, beats] over an 8-bar phrase
const MELODY = [
  [0.5, 'C5', 0.5], [1, 'D5', 0.5], [1.5, 'F5', 1.5], [3, 'D5', 1],
  [4.5, 'C5', 0.5], [5, 'E5', 1], [6, 'G5', 1.5], [7.5, 'E5', 0.5],
  [8.5, 'D5', 0.5], [9, 'F5', 1], [10, 'A5', 1], [11, 'G5', 1],
  [12, 'F5', 1.5], [13.5, 'G5', 0.5], [14, 'D5', 2],
  [16.5, 'C5', 0.5], [17, 'D5', 0.5], [17.5, 'F5', 1.5], [19, 'A5', 1],
  [20.5, 'G5', 0.5], [21, 'E5', 1], [22, 'C5', 2],
  [24.5, 'D5', 0.5], [25, 'F5', 1], [26, 'A5', 1], [27, 'G5', 1],
  [28, 'F5', 3.5],
];

// arrangement, 8 bars per section
const SECTIONS = [
  { keys: 0.75, pad: 1, bass: 0, kick: 0, rim: 0, shaker: 0, mel: 0, sparkle: 0 }, // intro: hush
  { keys: 0.9, pad: 1, bass: 1, kick: 1, rim: 0, shaker: 0.8, mel: 0, sparkle: 0 }, // groove enters
  { keys: 1, pad: 0.8, bass: 1, kick: 1, rim: 1, shaker: 1, mel: 1, sparkle: 0 }, // melody
  { keys: 1, pad: 0.8, bass: 1, kick: 1, rim: 1, shaker: 1, mel: 1.1, sparkle: 1 }, // full, with sparkle
  { keys: 0.9, pad: 1, bass: 1, kick: 0.6, rim: 0, shaker: 0.6, mel: 0, sparkle: 1 }, // breakdown
];
const OUTRO_BARS = 4;

/* ---------------- deterministic "humanising" ---------------- */
let seed = 20261224;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const jitter = (amt) => (rand() - 0.5) * 2 * amt;

/* ---------------- buses ---------------- */
const MUSIC_BARS = SECTIONS.length * 8 + OUTRO_BARS;
const TOTAL = MUSIC_BARS * BAR + 5; // + ring-out
const N = Math.ceil(TOTAL * SR);
const bus = () => ({ L: new Float32Array(N), R: new Float32Array(N) });
const keysBus = bus(); // ducked + autopanned
const padBus = bus(); // ducked
const bassBus = bus(); // lightly ducked
const leadBus = bus();
const drumBus = bus();
const kicks = []; // times, for the sidechain

const panGains = (pan) => [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
const add = (b, i, s, gl, gr) => {
  b.L[i] += s * gl;
  b.R[i] += s * gr;
};

/* Rhodes-style electric piano: 2-operator FM with a decaying index and a short tine "ping". */
function rhodes(t0, m, dur, vel, pan = 0) {
  const f = hz(m);
  const start = Math.max(0, Math.round((t0 + jitter(0.008)) * SR));
  const tau = 1.8 * Math.min(1.8, (260 / f) ** 0.5);
  const len = Math.min(N - start, Math.ceil((dur + 0.6) * SR));
  const [gl, gr] = panGains(pan);
  const w = (2 * Math.PI * f) / SR;
  const wt = (2 * Math.PI * f * 7.1) / SR;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const atk = t < 0.004 ? t / 0.004 : 1;
    let env = atk * Math.exp(-t / tau);
    if (t > dur) env *= Math.exp(-(t - dur) / 0.12);
    const index = (0.4 + 1.6 * vel) * Math.exp(-t / 0.35);
    const mod = index * Math.sin(w * i);
    const tine = 0.06 * vel * Math.exp(-t / 0.04) * Math.sin(wt * i);
    add(keysBus, start + i, vel * env * (Math.sin(w * i + mod) + tine), gl, gr);
  }
}

/* soft, slow-breathing pad: detuned sines with a touch of harmonics */
function pad(t0, m, dur, vel) {
  const f0 = hz(m);
  const start = Math.max(0, Math.round(t0 * SR));
  const atk = 1.6, rel = 2.2;
  const len = Math.min(N - start, Math.ceil((dur + rel) * SR));
  for (const [det, side] of [[-6, -0.7], [6, 0.7]]) {
    const w = (2 * Math.PI * f0 * 2 ** (det / 1200)) / SR;
    const ph = rand() * Math.PI * 2;
    const [gl, gr] = panGains(side);
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let env = t < atk ? 0.5 - 0.5 * Math.cos((Math.PI * t) / atk) : 1;
      if (t > dur) env *= Math.max(0, 0.5 + 0.5 * Math.cos((Math.PI * (t - dur)) / rel));
      const x = w * i + ph;
      add(padBus, start + i, vel * env * (Math.sin(x) + 0.12 * Math.sin(2 * x) + 0.05 * Math.sin(3 * x)), gl, gr);
    }
  }
}

/* round sub bass with a little 2nd/3rd harmonic so it is heard on phone speakers */
function bass(t0, m, dur, vel) {
  const f = hz(m);
  const start = Math.max(0, Math.round(t0 * SR));
  const len = Math.min(N - start, Math.ceil((dur + 0.15) * SR));
  const w = (2 * Math.PI * f) / SR;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    let env = (t < 0.012 ? t / 0.012 : 1) * (0.7 + 0.3 * Math.exp(-t / 0.3));
    if (t > dur) env *= Math.exp(-(t - dur) / 0.05);
    const x = w * i;
    add(bassBus, start + i, vel * env * (Math.sin(x) + 0.35 * Math.sin(2 * x) + 0.12 * Math.sin(3 * x)), 0.707, 0.707);
  }
}

/* glassy bell / music-box lead */
function bell(bus_, t0, m, dur, vel, pan = 0.1) {
  const f = hz(m);
  const start = Math.max(0, Math.round((t0 + jitter(0.006)) * SR));
  const len = Math.min(N - start, Math.ceil((dur + 1.6) * SR));
  const [gl, gr] = panGains(pan);
  const parts = [[1, 1, 1.4], [2, 0.28, 0.6], [3.01, 0.08, 0.25], [4.2, 0.05, 0.12]];
  for (const [ratio, amp, tau] of parts) {
    const w = (2 * Math.PI * f * ratio) / SR;
    for (let i = 0; i < len; i++) {
      const t = i / SR;
      let env = (t < 0.003 ? t / 0.003 : 1) * Math.exp(-t / tau);
      if (t > dur) env *= Math.exp(-(t - dur) / 0.4);
      add(bus_, start + i, vel * amp * env * Math.sin(w * i), gl, gr);
    }
  }
}

/* drums: soft kick, brushed rim, swung shaker */
function kick(t0, vel) {
  kicks.push(t0);
  const start = Math.round(t0 * SR);
  const len = Math.min(N - start, Math.ceil(0.45 * SR));
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const f = 46 + 70 * Math.exp(-t / 0.035);
    ph += (2 * Math.PI * f) / SR;
    const env = (t < 0.002 ? t / 0.002 : 1) * Math.exp(-t / 0.16);
    add(drumBus, start + i, vel * env * Math.sin(ph), 0.707, 0.707);
  }
}
function rim(t0, vel) {
  const start = Math.round((t0 + jitter(0.006)) * SR);
  const len = Math.min(N - start, Math.ceil(0.35 * SR));
  let lp1 = 0, lp2 = 0;
  const [gl, gr] = panGains(0.12);
  const w = (2 * Math.PI * 190) / SR;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const n = rand() * 2 - 1;
    lp1 += 0.35 * (n - lp1); // band-limit the noise to a brushy hiss
    lp2 += 0.08 * (lp1 - lp2);
    const noise = (lp1 - lp2) * Math.exp(-t / 0.09);
    const body = 0.5 * Math.sin(w * i) * Math.exp(-t / 0.03);
    add(drumBus, start + i, vel * (noise * 1.6 + body), gl, gr);
  }
}
function shaker(t0, vel, pan) {
  const start = Math.round((t0 + jitter(0.005)) * SR);
  const len = Math.min(N - start, Math.ceil(0.12 * SR));
  let lp = 0;
  const [gl, gr] = panGains(pan);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const n = rand() * 2 - 1;
    lp += 0.5 * (n - lp);
    const env = (t < 0.012 ? t / 0.012 : 1) * Math.exp(-t / 0.035);
    add(drumBus, start + i, vel * env * (n - lp), gl, gr);
  }
}

/* ---------------- arrangement ---------------- */
const swing = (eighth) => (eighth % 2 ? 0.58 : 0) * BEAT + Math.floor(eighth / 2) * BEAT; // swung 8ths
const KEYS_HITS = [[0, 1.4, 0.5], [1.5, 0.45, 0.32], [2.5, 1.4, 0.42]]; // beat, length, velocity

SECTIONS.forEach((s, si) => {
  for (let bar = 0; bar < 8; bar++) {
    const b0 = (si * 8 + bar) * BAR;
    const c = CHORDS[bar % 4];
    const rise = si === 0 ? 0.55 + 0.45 * (bar / 7) : 1; // intro gently swells

    s.pad && c.pad.forEach((n) => pad(b0 - 0.3, midi(n), BAR, 0.012 * s.pad));
    KEYS_HITS.forEach(([beat, d, v]) =>
      c.keys.forEach((n, k) => rhodes(b0 + beat * BEAT + k * 0.012, midi(n), d * BEAT, v * s.keys * rise * (0.9 + jitter(0.08)), -0.3 + k * 0.2)),
    );
    if (s.bass) {
      bass(b0, midi(c.bass), BEAT * 1.4, 0.32);
      bass(b0 + BEAT * 2.5, midi(c.bass), BEAT * 0.9, 0.26);
      if (bar % 2) bass(b0 + BEAT * 3.5, midi(c.bass) + 12, BEAT * 0.4, 0.18);
    }
    if (s.kick) {
      kick(b0, 0.55 * s.kick);
      kick(b0 + BEAT * 2.5, 0.42 * s.kick);
      if (si === 3 && bar % 4 === 3) kick(b0 + BEAT * 3.5, 0.3);
    }
    if (s.rim) [1, 3].forEach((beat) => rim(b0 + beat * BEAT, 0.16 * s.rim));
    if (s.shaker) for (let e = 0; e < 8; e++) shaker(b0 + swing(e), (e % 2 ? 0.05 : 0.08) * s.shaker, e % 2 ? 0.35 : -0.25);
    if (s.sparkle) {
      // a soft, high, swung arpeggio of chord tones an octave up
      [0, 2, 1, 3, 2, 3].forEach((k, j) => bell(leadBus, b0 + swing(j + 2), midi(c.keys[k]) + 24, BEAT * 0.4, 0.035, 0.4 - j * 0.12));
    }
  }
  if (s.mel) MELODY.forEach(([b, n, d]) => bell(leadBus, si * 8 * BAR + b * BEAT, midi(n), d * BEAT, 0.16 * s.mel * (0.9 + jitter(0.08))));
});

// outro: two slow passes of Bbmaj9 → C9sus4, then a final Fmaj9 that rings out
{
  const o0 = SECTIONS.length * 8 * BAR;
  [CHORDS[0], CHORDS[3]].forEach((c, k) => {
    const t = o0 + k * BAR * 1.5;
    c.pad.forEach((n) => pad(t - 0.3, midi(n), BAR * 1.5, 0.012));
    c.keys.forEach((n, j) => rhodes(t + j * 0.03, midi(n), BAR * 1.3, 0.4, -0.3 + j * 0.2));
    bass(t, midi(c.bass), BAR * 1.2, 0.26);
  });
  const fin = o0 + BAR * 3;
  ['F2', 'C3', 'A3', 'E4', 'G4'].forEach((n) => pad(fin - 0.3, midi(n), BAR * 1.5, 0.012));
  ['A3', 'C4', 'E4', 'G4'].forEach((n, j) => rhodes(fin + j * 0.05, midi(n), BAR * 1.5, 0.38, -0.3 + j * 0.2));
  bass(fin, midi('F1'), BAR * 1.2, 0.26);
  bell(leadBus, fin + 0.35, midi('A5'), BAR, 0.12);
}

/* ---------------- sidechain + autopan ---------------- */
// the keys, pad and bass dip softly under each kick — the modern "breathing" pulse
const duck = new Float32Array(N).fill(1);
for (const tk of kicks) {
  const s = Math.round(tk * SR);
  const len = Math.min(N - s, Math.round(0.45 * SR));
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const d = 1 - 0.28 * (t < 0.01 ? t / 0.01 : Math.exp(-(t - 0.01) / 0.16));
    duck[s + i] = Math.min(duck[s + i], d);
  }
}
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const p = 0.18 * Math.sin(2 * Math.PI * (BPM / 60 / 2) * t); // gentle Rhodes autopan, one cycle per 2 beats
  keysBus.L[i] *= duck[i] * (1 - p);
  keysBus.R[i] *= duck[i] * (1 + p);
  padBus.L[i] *= duck[i];
  padBus.R[i] *= duck[i];
  const db = 1 - (1 - duck[i]) * 0.5;
  bassBus.L[i] *= db;
  bassBus.R[i] *= db;
}

/* ---------------- reverb (Freeverb) ---------------- */
function freeverb(input, spread) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => ({ buf: new Float32Array(d + spread), i: 0, store: 0 }));
  const aps = [556, 441, 341, 225].map((d) => ({ buf: new Float32Array(d + spread), i: 0 }));
  const fb = 0.84, damp = 0.35, pre = Math.round(0.02 * SR);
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

/* ---------------- mix ---------------- */
const MIX = [
  [keysBus, 1, 0.45],
  [padBus, 1, 0.6],
  [bassBus, 1, 0],
  [leadBus, 1, 0.9],
  [drumBus, 1, 0.12],
]; // bus, dry, reverb send
const sendL = new Float32Array(N), sendR = new Float32Array(N);
const L = new Float32Array(N), R = new Float32Array(N);
for (const [b, dry, send] of MIX)
  for (let i = 0; i < N; i++) {
    L[i] += b.L[i] * dry;
    R[i] += b.R[i] * dry;
    sendL[i] += b.L[i] * send;
    sendR[i] += b.R[i] * send;
  }
const wetL = freeverb(sendL, 0);
const wetR = freeverb(sendR, 23);

/* ---------------- master ---------------- */
// warm top end (lo-fi), and a little high-pass so nothing rumbles
let lpL = 0, lpR = 0, hpL = 0, hpR = 0;
const a = 1 - Math.exp((-2 * Math.PI * 8000) / SR);
const h = 1 - Math.exp((-2 * Math.PI * 30) / SR);
for (let i = 0; i < N; i++) {
  lpL += a * (L[i] + wetL[i] - lpL);
  lpR += a * (R[i] + wetR[i] - lpR);
  hpL += h * (lpL - hpL);
  hpR += h * (lpR - hpR);
  L[i] = lpL - hpL;
  R[i] = lpR - hpR;
}

// loudness: ≈ -20 dBFS RMS over the full-groove sections — a quiet background bed
const rmsOf = (from, to) => {
  let s = 0;
  const a0 = Math.round(from * SR), a1 = Math.round(to * SR);
  for (let i = a0; i < a1; i++) s += L[i] * L[i] + R[i] * R[i];
  return Math.sqrt(s / (2 * (a1 - a0)));
};
const GROOVE_RMS = rmsOf(16 * BAR, 32 * BAR);
const gain = 10 ** (-16 / 20) / GROOVE_RMS;

// level the opening: the sparse intro (pad + keys only) is much quieter than the
// groove, so lift each early bar up to ~2 dB under the groove level. The gain is
// interpolated between bar centres so there are no audible steps.
const LEVEL_BARS = 16;
const barGain = [];
for (let b = 0; b <= LEVEL_BARS; b++) {
  const r = b < LEVEL_BARS ? rmsOf(b * BAR, (b + 1) * BAR) : GROOVE_RMS;
  barGain.push(Math.min(8, Math.max(1, (GROOVE_RMS * 10 ** (-2 / 20)) / r)));
}
const levelAt = (i) => {
  const x = i / SR / BAR - 0.5; // position in bar centres
  if (x >= LEVEL_BARS) return 1;
  if (x <= 0) return barGain[0];
  const b = Math.floor(x);
  const t = x - b;
  return barGain[b] + (barGain[b + 1] - barGain[b]) * t;
};

// loop fades: a short 0.4 s fade in (just to avoid a click) and a 4 s fade out
const FADE_IN = 0.4 * SR;
const FADE_OUT = 4 * SR;
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
let peak = 0;
for (let i = 0; i < N; i++) {
  const fade = ease(i / FADE_IN) * ease((N - i) / FADE_OUT) * levelAt(i);
  L[i] = Math.tanh(L[i] * gain * fade * 1.2) / 1.2;
  R[i] = Math.tanh(R[i] * gain * fade * 1.2) / 1.2;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const db = (x) => (20 * Math.log10(x)).toFixed(1);
console.log(`level: first 8 s ${db(rmsOf(0, 8))} dBFS · intro ${db(rmsOf(0, 8 * BAR))} · groove ${db(rmsOf(16 * BAR, 32 * BAR))}`);

/* ---------------- encode ---------------- */
const toI16 = (f) => Int16Array.from(f, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
const li = toI16(L), ri = toI16(R);
const enc = new Mp3Encoder(2, SR, 128);
const chunks = [];
for (let i = 0; i < N; i += 1152) chunks.push(enc.encodeBuffer(li.subarray(i, i + 1152), ri.subarray(i, i + 1152)));
chunks.push(enc.flush());
mkdirSync(new URL('.', OUT), { recursive: true });
const mp3 = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.length)));
writeFileSync(OUT, mp3);
console.log(`${(N / SR).toFixed(1)}s · peak ${db(peak)} dBFS · ${(mp3.length / 1024).toFixed(0)} KB → ${OUT.pathname}`);
