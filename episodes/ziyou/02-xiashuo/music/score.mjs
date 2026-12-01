// music/score.mjs — score + sound effects, synthesized from scratch and locked to ../timeline.js.
//   node music/score.mjs  ->  music/score.wav (48 kHz stereo 16-bit, peak-normalised; loudness set by tools/master.sh)
// 自由短片 02「AI 为什么会瞎说」, 120 BPM, A minor → C major (01 was D major). Same paper palette as 01:
// reed pad, kalimba, celesta, felt kick, paper ticks; foley = rubber stamps, red pen, typewriter keys, page swishes, stickers.
//   A 0–4.5     the wrong birthdays: Am – F – E (a little uneasy), one stamp thud per answer, red-pen scratches
//   B 4.5–12.5  how it guesses: C – G – Am – F, kalimba arpeggios; each strip rises with a rising tick; the pick = sticker slap
//   C 12.5–20.5 the rare fact: Dm – Am – Dm – E, sparse; a wavering celesta while the stamp hesitates; thud on the pick
//   D 20.5–27.75 the exam: F – C – G – Am, staccato plucks + paper ticks on every answer cell
//   27.75–28.0  true silence (half beat)
//   28–32      the new rule (reveal): C – G/B – Am – F, felt kick on every beat, the score rolls down in descending blips
//   E 32–37.5  我不知道: F – G – C(add9), celesta melody, long tail
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const TL = createRequire(import.meta.url)("../timeline.js");
const { T, DUR, CELLS, CAND1, CAND2, MONTHS } = TL;

const SR = 48000, LEN = DUR + 0.4, N = Math.ceil(SR * LEN), TAU = Math.PI * 2;
const bus = () => [new Float32Array(N), new Float32Array(N)];
const DRUM = bus(), MUS = bus(), SFX = bus(), SEND = bus();
const duck = new Float32Array(N).fill(1);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 2402;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function put(B, t0, len, gen, { gain = 1, pan = 0, rev = 0 } = {}) {
  if (t0 < 0) { len += t0; t0 = 0; }
  const i0 = Math.max(0, Math.floor(t0 * SR)), i1 = Math.min(N, Math.floor((t0 + len) * SR));
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = i0; i < i1; i++) {
    const v = gen(i / SR - t0); if (!Number.isFinite(v)) continue;
    B[0][i] += v * gl; B[1][i] += v * gr;
    if (rev) { SEND[0][i] += v * gl * rev; SEND[1][i] += v * gr * rev; }
  }
}
function svf() { let lp = 0, bp = 0; return (x, fc, q = 0.7) => { const f = Math.min(0.8, 2 * Math.sin((Math.PI * Math.min(fc, SR / 6)) / SR)); lp += f * bp; const hp = x - lp - q * bp; bp += f * hp; return { lp, bp, hp }; }; }
const env = (tt, a, d, s, len, r) => (tt < a ? tt / a : tt < a + d ? 1 - (1 - s) * ((tt - a) / d) : tt < len ? s : s * Math.max(0, 1 - (tt - len) / r));

// ------------------------------------------------------------------ instruments (paper-and-celesta palette, from 01)
function pad(t0, len, notes, { gain = 0.08, att = 0.6, rel = 0.8 } = {}) {      // a soft reed / harmonium
  notes.forEach((m, j) => { const f = mtof(m), ph = rnd() * TAU;
    put(MUS, t0, len + rel, (tt) => { const v = 1 + 0.004 * Math.sin(TAU * 5 * tt + j); return (Math.sin(TAU * f * v * tt + ph) + 0.35 * Math.sin(2 * TAU * f * v * tt) + 0.12 * Math.sin(3 * TAU * f * tt)) * env(tt, att, 0.2, 1, len, rel); }, { gain: gain * 0.7, pan: ((j % 2) - 0.5) * 0.5, rev: 0.35 }); });
}
function pluck(t0, m, { gain = 0.22, pan = 0, dec = 5, rev = 0.3 } = {}) {      // kalimba: a tine with an inharmonic overtone
  const f = mtof(m);
  put(MUS, t0, 1.4, (tt) => (Math.sin(TAU * f * tt) * Math.exp(-tt * dec * 0.8) + 0.28 * Math.sin(TAU * f * 5.4 * tt) * Math.exp(-tt * 30) + 0.1 * (rnd() * 2 - 1) * Math.exp(-tt * 300)) * Math.min(1, tt / 0.002), { gain, pan, rev });
}
function bell(t0, m, { gain = 0.16, pan = 0, dec = 2.2, rev = 0.45 } = {}) {    // celesta
  const f = mtof(m);
  put(MUS, t0, 3, (tt) => (Math.sin(TAU * f * tt) + 0.4 * Math.sin(2 * TAU * f * tt) * Math.exp(-tt * 4) + 0.15 * Math.sin(3 * TAU * f * tt) * Math.exp(-tt * 7)) * Math.exp(-tt * dec) * Math.min(1, tt / 0.002), { gain, pan, rev });
}
function stab(t0, notes, { gain = 0.07, len = 0.16 } = {}) { notes.forEach((m, j) => bell(t0, m, { gain: gain * 1.3, dec: 3.5 / Math.max(0.1, len * 4), pan: (j / Math.max(1, notes.length - 1) - 0.5) * 0.7, rev: 0.3 })); }
function bass(t0, m, len = 0.22, gain = 0.3) { const f = mtof(m); put(MUS, t0, len + 0.1, (tt) => (Math.sin(TAU * f * tt) + 0.3 * Math.sin(2 * TAU * f * tt) * Math.exp(-tt * 9)) * env(tt, 0.003, 0.12, 0.5, len, 0.08), { gain: gain * 1.1 }); }
function kick(t0, v = 1) {                                                      // a felt kick
  put(DRUM, t0, 0.3, (tt) => v * Math.sin(TAU * (58 * tt + (60 * (1 - Math.exp(-tt * 40))) / 40)) * Math.exp(-tt * 11) * Math.min(1, tt / 0.003), { gain: 0.75 });
  const i0 = Math.floor(t0 * SR); for (let i = 0; i < SR * 0.25 && i0 + i < N; i++) duck[i0 + i] = Math.min(duck[i0 + i], 1 - 0.4 * v * Math.exp((-i / SR) * 12));
}
function hat(t0, v = 1, open = false) { const f1 = svf(); put(DRUM, t0, open ? 0.09 : 0.03, (tt) => v * f1(rnd() * 2 - 1, 2600, 1.6).bp * Math.exp(-tt * (open ? 35 : 120)), { gain: 0.32, pan: 0.25, rev: 0.08 }); }   // a paper tick
function tick(t0, v = 1) {                                                      // a typewriter key: a click and a little thump
  const f1 = svf(); put(SFX, t0, 0.03, (tt) => v * f1(rnd() * 2 - 1, 4200, 1.2).bp * Math.exp(-tt * 180), { gain: 0.55, pan: -0.15 });
  put(SFX, t0 + 0.004, 0.06, (tt) => v * Math.sin(TAU * 170 * tt) * Math.exp(-tt * 70), { gain: 0.35 });
}
function boom(t0, v = 1) {                                                      // a stamp / a book closing on the desk
  put(SFX, t0, 0.5, (tt) => v * Math.sin(TAU * (62 * tt + 25 * (1 - Math.exp(-tt * 30)) / 30)) * Math.exp(-tt * 9) * Math.min(1, tt / 0.003), { gain: 0.8 });
  const f1 = svf(); put(SFX, t0, 0.12, (tt) => v * f1(rnd() * 2 - 1, 500, 0.8).bp * Math.exp(-tt * 40), { gain: 0.6, rev: 0.15 });
}
function whoosh(t0, len, up = true, v = 1) {                                    // a page swish
  const f1 = svf(), f2 = svf();
  put(SFX, t0, len + 0.05, (tt) => { const p = Math.min(1, tt / len), e = up ? Math.pow(p, 1.6) * (1 - Math.pow(p, 8)) : Math.pow(1 - p, 1.2) * Math.min(1, p * 10); const n = rnd() * 2 - 1;
    return v * (f1(n, 1400 + 1600 * p, 0.9).bp + 0.4 * f2(n, 5000, 1.4).bp) * e * (1 + 0.5 * Math.sin(TAU * 31 * tt)); }, { gain: 0.42, rev: 0.12 });
}
function crash(t0, v = 1) { const f1 = svf(); put(SFX, t0, 0.45, (tt) => v * f1(rnd() * 2 - 1, 3200, 1).bp * Math.exp(-tt * 7) * (0.6 + 0.4 * (rnd() < 0.3 ? 1 : 0)), { gain: 0.3, rev: 0.25 }); }   // paper crinkle
function slap(t0, v = 1) {                                                      // a sticker pressed down: a soft pop and a short paper slap
  const f1 = svf(); put(SFX, t0, 0.05, (tt) => v * f1(rnd() * 2 - 1, 1200, 0.7).lp * Math.exp(-tt * 90), { gain: 0.7 });
  put(SFX, t0, 0.05, (tt) => v * Math.sin(TAU * (320 - 1800 * tt) * tt) * Math.exp(-tt * 80), { gain: 0.35 });
}

// ------------------------------------------------------------------ extra foley for this film
function stampThud(t0, v = 1) { put(SFX, t0, 0.25, (tt) => v * Math.sin(TAU * (90 * tt + 40 * (1 - Math.exp(-tt * 50)) / 50)) * Math.exp(-tt * 22) * Math.min(1, tt / 0.004), { gain: 0.42 }); const f1 = svf(); put(SFX, t0, 0.06, (tt) => v * f1(rnd() * 2 - 1, 900, 0.8).bp * Math.exp(-tt * 70), { gain: 0.6 }); }
function penScratch(t0, len = 0.2, v = 1) { const f1 = svf(); put(SFX, t0, len, (tt) => v * f1(rnd() * 2 - 1, 3500 + 1500 * Math.sin(tt * 90), 0.6).bp * (0.6 + 0.4 * Math.sin(tt * 160)) * Math.min(1, tt / 0.01) * (1 - tt / len), { gain: 0.5, pan: 0.2 }); }
function blip(t0, m, v = 1) { const f = mtof(m); put(SFX, t0, 0.12, (tt) => v * Math.sin(TAU * f * tt) * Math.exp(-tt * 30), { gain: 0.25 }); }
const chord = (root, q) => q.map((x) => root + x);
const MIN9 = [0, 7, 10, 14, 15], MAJ7 = [0, 7, 11, 14, 16], MAJ9 = [0, 7, 14, 16, 19], SUS = [0, 7, 12, 14, 17];

// ------------------------------------------------------------------ A · the wrong birthdays (0–4.5)
pad(0, 1.5, chord(45, MIN9), { gain: 0.05, att: 0.02 });          // Am9
pad(1.5, 1.5, chord(41, MAJ7), { gain: 0.05, att: 0.1 });         // Fmaj7
pad(3.0, 1.55, [40, 47, 52, 56, 62], { gain: 0.055, att: 0.1 });  // E7 (uneasy)
[T.stamp1, T.stamp2, T.stamp3].forEach((t, i) => { stampThud(Math.max(0, t), 1); bell(Math.max(0, t), [81, 79, 76][i], { gain: 0.08, dec: 3 }); });
const typeKeys = (t0, n, dur) => { for (let i = 0; i < n; i += 2) tick(t0 + (i / n) * dur, 0.5); };
typeKeys(T.q2, 22, 0.35); typeKeys(T.q3, 22, 0.35); typeKeys(T.q4, 13, 0.3);
T.strike.forEach((t) => penScratch(t, 0.2));
for (let t = 0; t < 4.5; t += 1) kick(t, 0.35);
whoosh(T.push, 0.55, true, 0.9);
// ------------------------------------------------------------------ B · it guesses the next character (4.5–12.5)
slap(T.push + 0.6, 0.5);
[[4.5, 48, MAJ7], [6.5, 43, MAJ7], [8.5, 45, MIN9], [10.5, 41, MAJ9]].forEach(([t, r, q]) => pad(t, 2.05, chord(r, q), { gain: 0.05, att: 0.15 }));
const ARPB = [72, 76, 79, 83, 84, 83, 79, 76];
for (let i = 0, t = 5.0; t < 12.4; t += 0.25, i++) { const shift = t < 6.5 ? 0 : t < 8.5 ? -5 : t < 10.5 ? -3 : -7; pluck(t, ARPB[i % 8] + shift, { gain: 0.07, dec: 8, pan: i % 2 ? 0.3 : -0.3 }); }
CAND1.forEach(([, p], i) => tick(T.rise1 + i * 0.05 + 0.2, 0.3 + p));
CAND2.forEach(([, p], i) => tick(T.rise2 + i * 0.05 + 0.2, 0.3 + p));
slap(T.pick1, 0.9); whoosh(T.fly1, 0.35, true, 0.4); bell(T.fly1 + 0.4, 84, { gain: 0.1 });
slap(T.pick2, 0.9); whoosh(T.fly2, 0.35, true, 0.4); bell(T.fly2 + 0.4, 88, { gain: 0.1 });
for (let t = 8.5; t < 12.5; t += 0.5) { kick(t, 0.5); hat(t + 0.25, 0.7); }
// ------------------------------------------------------------------ C · the rare fact (12.5–20.5)
whoosh(T.flip, 0.45, false, 0.7);
[[12.5, 38, MIN9], [14.5, 45, MIN9], [16.5, 38, MIN9], [18.5, 40, [0, 7, 12, 16, 22]]].forEach(([t, r, q]) => pad(t, 2.05, chord(r, q), { gain: 0.045, att: 0.3 }));
MONTHS.forEach(([, p], i) => tick(T.rise3 + i * 0.05 + 0.2, 0.45));
for (let t = T.hover; t < T.pick3 - 0.05; t += 0.125) { const m = [76, 77, 76, 74][Math.round((t - T.hover) / 0.125) % 4]; bell(t, m, { gain: 0.04, dec: 7 }); }   // hesitating
stampThud(T.pick3, 1); slap(T.pick3 + 0.02, 0.6); whoosh(T.fly3, 0.35, true, 0.4);
typeKeys(T.day, 4, 0.25); stampThud(T.day + 0.3, 0.8);
stampThud(T.pair + 0.12, 0.9); stampThud(T.pair + 0.42, 0.9);
penScratch(18.6, 0.25, 0.8); penScratch(19.0, 0.3, 0.8);
for (let t = 12.5; t < 20.5; t += 1) kick(t, 0.3);
// ------------------------------------------------------------------ D · the exam (20.5–27.75)
whoosh(T.exam, 0.5, true, 0.8);
[[20.5, 41, MAJ7], [22.5, 48, MAJ7], [24.5, 43, SUS], [26.5, 45, MIN9]].forEach(([t, r, q]) => pad(t, t < 26 ? 2.05 : 1.22, chord(r, q), { gain: 0.045, att: 0.1 }));
T.rule.forEach((t, i) => { stampThud(t, 0.7); pluck(t, [72, 67, 67][i], { gain: 0.12, dec: 9 }); });
for (let t = 23.5; t < 27.7; t += 0.5) { kick(t, 0.55); hat(t + 0.25, 0.8); bass(t, t < 24.5 ? 31 : t < 26.5 ? 36 : 33, 0.18, 0.22); }
CELLS.forEach((t, i) => { tick(t, 0.6); tick(t + 0.03, 0.4); if (i === TL.GUESS_RIGHT) bell(t, 84, { gain: 0.08, dec: 5 }); else penScratch(t, 0.08, 0.5); });
bell(T.score, 79, { gain: 0.1 }); bell(T.score + 0.02, 84, { gain: 0.08 });
// 27.75–28.0: silence (applied in the mix)
// ------------------------------------------------------------------ the new rule (28–32), the reveal texture
penScratch(T.strikeRule, 0.25, 1); stampThud(T.newRule, 0.9);
[[28.0, 48, MAJ9], [29.0, 47, [0, 5, 9, 12, 16]], [30.0, 45, MIN9], [31.0, 41, MAJ9]].forEach(([t, r, q]) => { pad(t, 1.05, chord(r, q), { gain: 0.05, att: 0.03 }); stab(t, chord(r + 12, q.slice(1, 4)), { gain: 0.05, len: 0.2 }); });
for (let t = 28.5; t < 32.0; t += 0.5) { kick(t, 0.65); hat(t + 0.25, 0.9, true); bass(t, [36, 35, 33, 29][Math.floor(t - 28)], 0.2, 0.2); bass(t + 0.25, [48, 47, 45, 41][Math.floor(t - 28)], 0.15, 0.14); }
for (let i = 0; i < 11; i++) blip(T.rescore + i * 0.09, 84 - i * 2, 0.9);
slap(T.zeroWin, 1); bell(T.zeroWin + 0.05, 91, { gain: 0.1 }); bell(T.zeroWin + 0.05, 88, { gain: 0.08 });
// ------------------------------------------------------------------ E · 我不知道 (32–37.5)
whoosh(T.back, 0.45, false, 0.8);
stampThud(T.stampBlue, 0.9);
pad(32.0, 1.5, chord(41, MAJ9), { gain: 0.06, att: 0.2 });
pad(33.5, 1.5, chord(43, SUS), { gain: 0.06, att: 0.2 });
pad(35.0, 2.6, chord(36, MAJ9), { gain: 0.07, att: 0.25, rel: 1.2 });
const MEL = [[33.5, 76], [34.0, 79], [34.5, 81], [35.0, 84], [35.75, 83], [36.25, 79], [36.75, 84]];
MEL.forEach(([t, m]) => bell(t, m, { gain: 0.11, dec: 2 }));
kick(T.final, 0.7); slap(T.tip, 0.9);

// ------------------------------------------------------------------ reverb (4 combs + 2 allpass per side) and mix
function reverb(x, side) {
  const y = new Float32Array(N); const cl = [1557, 1617, 1491, 1422].map((d) => Math.round(d * 1.4 + side * 23)), fb = 0.8;
  for (const d of cl) { const buf = new Float32Array(d); let idx = 0, lp = 0; for (let i = 0; i < N; i++) { const o = buf[idx]; lp = o * 0.7 + lp * 0.3; buf[idx] = x[i] + lp * fb; idx = (idx + 1) % d; y[i] += o * 0.25; } }
  for (const d of [556, 441].map((d) => d + side * 13)) { const buf = new Float32Array(d); let idx = 0; for (let i = 0; i < N; i++) { const b = buf[idx], v = -0.5 * y[i] + b; buf[idx] = y[i] + 0.5 * b; idx = (idx + 1) % d; y[i] = v; } }
  return y;
}
const R = [reverb(SEND[0], 0), reverb(SEND[1], 1)];
const out = [new Float32Array(N), new Float32Array(N)];
const s0 = Math.floor((T.hush - 0.03) * SR), s1 = Math.floor(T.strikeRule * SR);         // the half-beat of silence
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) {
  let v = MUS[c][i] * duck[i] + DRUM[c][i] + SFX[c][i] + R[c][i] * 0.6 * duck[i];
  if (i >= s0 && i < s1) v *= Math.max(0, 1 - (i - s0) / (SR * 0.012));
  const tEnd = i / SR; if (tEnd > DUR - 0.25) v *= Math.max(0, (DUR + 0.15 - tEnd) / 0.4);
  out[c][i] = Math.tanh(v * 0.9) / 0.9;
}
let peak = 0; for (const ch of out) for (const v of ch) peak = Math.max(peak, Math.abs(v));
const buf = Buffer.alloc(44 + N * 4); buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.round((out[c][i] / peak) * 0.89 * 32767), 44 + (i * 2 + c) * 2);
writeFileSync(new URL("./score.wav", import.meta.url), buf);
console.log(`score.wav: ${LEN.toFixed(2)} s, peak ${peak.toFixed(2)}`);
