// music/score.mjs — score + sound effects, synthesized from scratch and locked to ../timeline.js.
//   node music/score.mjs  ->  music/score.wav (48 kHz stereo 16-bit, peak-normalised; loudness set by tools/master.sh)
// 自由短片 01「一个字」, D major, 120 BPM. Palette (style #47+#90+#120, paper on a desk): reed pad, kalimba, celesta,
// felt kick, paper ticks; foley = typewriter keys, page swishes, sticker slaps, a stamp on the landing.
//   A 0–2.5   typing: a soft Dmaj9 pad, one pentatonic pluck per typed character, a quiet "thinking" bell pattern
//   B 2.5–5   whoosh into the cursor, a sub boom on entering (3.05), Bm9 → Gmaj7; glass pings descend through the layers
//   C 5–8.72  the row: one rising pluck per multiply; then the wave: Em9 → A7sus, 16th arpeggios, kick + bass build,
//             noise riser; 8.72–9.0 true silence (the half-beat stop before the reveal)
//   D 9–12.5  impact; four on the floor, off-beat hats, a gated chord stab on every chip pulse (D – A/C# – Bm – G)
//   E 12.5–15 reverse whoosh into the cursor; 13.0 the bell chord as 岸 lands; quick ticks as the line streams;
//             Gmaj9 → Dmaj9 to close
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const TL = createRequire(import.meta.url)("../timeline.js");
const { T, DUR, TYPES, STREAM, ROWHITS, CHIPPULSE } = TL;

const SR = 48000, LEN = DUR + 0.4, N = Math.ceil(SR * LEN), TAU = Math.PI * 2;
const bus = () => [new Float32Array(N), new Float32Array(N)];
const DRUM = bus(), MUS = bus(), SFX = bus(), SEND = bus();
const duck = new Float32Array(N).fill(1);
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 1201;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function put(B, t0, len, gen, { gain = 1, pan = 0, rev = 0 } = {}) {
  const i0 = Math.max(0, Math.floor(t0 * SR)), i1 = Math.min(N, Math.floor((t0 + len) * SR));
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = i0; i < i1; i++) {
    const v = gen(i / SR - t0); if (!Number.isFinite(v)) continue;
    B[0][i] += v * gl; B[1][i] += v * gr;
    if (rev) { SEND[0][i] += v * gl * rev; SEND[1][i] += v * gr * rev; }
  }
}
function svf() { let lp = 0, bp = 0; return (x, fc, q = 0.7) => { const f = Math.min(0.8, 2 * Math.sin((Math.PI * Math.min(fc, SR / 6)) / SR)); lp += f * bp; const hp = x - lp - q * bp; bp += f * hp; return { lp, bp, hp }; }; }
const saw = (ph) => 2 * (ph - Math.floor(ph)) - 1;
const env = (tt, a, d, s, len, r) => (tt < a ? tt / a : tt < a + d ? 1 - (1 - s) * ((tt - a) / d) : tt < len ? s : s * Math.max(0, 1 - (tt - len) / r));

// ------------------------------------------------------------------ instruments (paper-and-celesta palette)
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
  const f1 = svf(); put(SFX, t0, 0.03, (tt) => v * f1(rnd() * 2 - 1, 4200, 2).bp * Math.exp(-tt * 180), { gain: 0.55, pan: -0.15 });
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

// ------------------------------------------------------------------ A · typing (0–2.5)
pad(0, 2.55, [50, 57, 61, 64, 66], { gain: 0.05, att: 0.02 });                       // Dmaj9 (already sounding on frame 0)
const PENTA = [78, 81, 83, 86, 88, 90];                                               // F#5 A5 B5 D6 E6 F#6
TYPES.forEach((t, i) => { if (t >= 0) { pluck(t, PENTA[i], { gain: 0.2, pan: -0.2 + i * 0.08 }); tick(t, 0.9); } });
slap(0.3, 0.7);                                                                   // the question sticker lands
for (let t = 1.0; t < 2.5; t += 0.25) bell(t, [81, 88, 86, 88][Math.round((t - 1) / 0.25) % 4], { gain: 0.05, dec: 6, pan: 0.3 });   // thinking
// ------------------------------------------------------------------ B · into the cursor (2.5–5)
whoosh(2.45, 0.6, true, 1.0);
boom(3.05, 0.9); crash(3.05, 0.5);
pad(3.0, 1.0, [47, 54, 61, 62, 66], { gain: 0.06, att: 0.08 });                      // Bm9
pad(4.0, 1.05, [43, 50, 54, 59, 66], { gain: 0.06, att: 0.1 });                      // Gmaj7
for (let k = 0; k < 12; k++) bell(T.reveal + 0.25 + k * 0.09, [98, 97, 95, 93, 90, 88, 86, 85, 83, 81, 78, 76][k], { gain: 0.07, dec: 4, pan: 0.5 - k * 0.08 });
// ------------------------------------------------------------------ C · multiply, add; the wave (5–8.72)
const ARP = [67, 71, 74, 78, 79, 83, 86, 90, 91, 95, 98, 102, 103, 107];             // G B D F# rising: one per multiply
ROWHITS.forEach((t, k) => { pluck(t, ARP[k] - 12, { gain: 0.13, dec: 9, pan: -0.5 + k * 0.07, bright: 3000 }); });
bell(ROWHITS[ROWHITS.length - 1] + 0.3, 86, { gain: 0.09, dec: 3 });                // the + ring fills
pad(5.0, 1.75, [40, 47, 55, 59, 66], { gain: 0.055, att: 0.2 });                      // Em9
pad(6.75, 1.0, [40, 47, 55, 59, 62, 66], { gain: 0.06, att: 0.05 });
pad(7.75, 0.97, [45, 52, 55, 59, 62], { gain: 0.065, att: 0.05, cutoff: 2200 });      // A7sus
for (let t = 5.0; t < 6.75; t += 0.5) kick(t, 0.55);
for (let t = 6.75; t < 8.72; t += 0.5) { kick(t, 0.85); bass(t, t < 7.75 ? 28 : 33, 0.22); bass(t + 0.25, t < 7.75 ? 40 : 45, 0.18, 0.22); }
for (let t = 6.75; t < 8.7; t += 0.25) hat(t + 0.125, 0.8);
const ARP2 = [64, 67, 71, 74, 76, 79, 83, 86];
for (let i = 0, t = 6.75; t < 8.7; t += 0.125, i++) pluck(t, ARP2[i % 8] + (t > 7.75 ? 2 : 0) + 12 * Math.floor(i / 8) * 0.0, { gain: 0.07 + 0.05 * ((t - 6.75) / 2), dec: 12, pan: i % 2 ? 0.35 : -0.35, bright: 2500 + 2000 * ((t - 6.75) / 2) });
whoosh(7.6, 1.12, true, 0.7);
// ------------------------------------------------------------------ D · the chip (9–12.5)
boom(T.chip, 1.0); crash(T.chip, 1.0);
stab(T.chip, [50, 57, 62, 66, 69, 76], { gain: 0.09, len: 0.5, cutoff: 3500 });
for (let t = T.chip; t < T.chipEnd - 0.01; t += 0.5) { kick(t, 1); hat(t + 0.25, 0.9, true); }
const CH = (t) => (t < 10 ? [50, 57, 62, 66, 69] : t < 11 ? [49, 57, 61, 64, 69] : t < 12 ? [47, 54, 59, 62, 66] : [43, 55, 59, 62, 67]);
const BS = (t) => (t < 10 ? 38 : t < 11 ? 37 : t < 12 ? 35 : 31);
CHIPPULSE.forEach((t) => { stab(t, CH(t).map((m) => m + 12), { gain: 0.05, len: 0.12 }); slap(t, 0.9); });
slap(3.05, 0.6);                                                                  // the first stickers in the model
for (let t = 9.5; t < T.chipEnd - 0.01; t += 0.25) bass(t, BS(t) + (Math.round((t - 9.75) / 0.25) % 2 ? 12 : 0), 0.18, 0.26);
pad(9.0, 3.5, [50, 57, 62, 66], { gain: 0.035, att: 0.3, cutoff: 900 });
// ------------------------------------------------------------------ E · back to the chat (12.5–15)
whoosh(12.5, 0.48, false, 0.8);
bell(T.land, 86, { gain: 0.14 }); bell(T.land, 90, { gain: 0.11, pan: -0.3 }); bell(T.land, 93, { gain: 0.1, pan: 0.3 }); bell(T.land + 0.02, 98, { gain: 0.07 });
boom(T.land, 0.45);
STREAM.forEach((t, i) => { tick(t, 0.6); pluck(t, [78, 81, 83, 86, 88, 90, 93, 95][i % 8], { gain: 0.08, dec: 10 }); });
pad(13.0, 0.75, [43, 50, 59, 62, 66, 69], { gain: 0.06, att: 0.1 });                 // Gmaj9
pad(13.75, 1.3, [38, 50, 57, 61, 64, 66], { gain: 0.075, att: 0.15, rel: 0.9 });     // Dmaj9 to close
bell(13.75, 81, { gain: 0.08 }); bell(14.25, 88, { gain: 0.06 }); bell(14.5, 90, { gain: 0.05 });
kick(13.75, 0.6);

// ------------------------------------------------------------------ reverb (4 combs + 2 allpass per side) and mix
function reverb(x, side) {
  const y = new Float32Array(N); const cl = [1557, 1617, 1491, 1422].map((d) => Math.round(d * 1.4 + side * 23)), fb = 0.8;
  for (const d of cl) { const buf = new Float32Array(d); let idx = 0, lp = 0; for (let i = 0; i < N; i++) { const o = buf[idx]; lp = o * 0.7 + lp * 0.3; buf[idx] = x[i] + lp * fb; idx = (idx + 1) % d; y[i] += o * 0.25; } }
  for (const d of [556, 441].map((d) => d + side * 13)) { const buf = new Float32Array(d); let idx = 0; for (let i = 0; i < N; i++) { const b = buf[idx], v = -0.5 * y[i] + b; buf[idx] = y[i] + 0.5 * b; idx = (idx + 1) % d; y[i] = v; } }
  return y;
}
const R = [reverb(SEND[0], 0), reverb(SEND[1], 1)];
const out = [new Float32Array(N), new Float32Array(N)];
const s0 = Math.floor((T.hush - 0.03) * SR), s1 = Math.floor(T.chip * SR);         // the half-beat of silence
for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) {
  let v = MUS[c][i] * duck[i] + DRUM[c][i] + SFX[c][i] + R[c][i] * 0.6 * duck[i];
  if (i >= s0 && i < s1) v *= Math.max(0, 1 - (i - s0) / (SR * 0.012));
  const tEnd = i / SR; if (tEnd > DUR - 0.25) v *= Math.max(0, (DUR + 0.15 - tEnd) / 0.4);
  out[c][i] = Math.tanh(v * 1.1);
}
let peak = 0; for (const ch of out) for (const v of ch) peak = Math.max(peak, Math.abs(v));
const buf = Buffer.alloc(44 + N * 4); buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.round((out[c][i] / peak) * 0.89 * 32767), 44 + (i * 2 + c) * 2);
writeFileSync(new URL("./score.wav", import.meta.url), buf);
console.log(`score.wav: ${LEN.toFixed(2)} s, peak ${peak.toFixed(2)}`);
