// music/score.mjs — EP.12 手表睡眠 的配乐（第二季钢鼓体系，按 EP.11 定下的 A 版做法：每段跟着画面起伏）。
//   node music/score.mjs  ->  out/score.wav，再 sh tools/master.sh out/score.wav audio/mix.wav（-14 LUFS）
// 和 EP.11 不同：F 大调（EP.11 是 D 大调）、新的和声进行和旋律；夜里的段落加一层柔和的弦乐垫和钟琴，「做梦」段用不规则的心跳。
//   开头（0–2.75）：钢鼓动机 sol-do-mi-re（C6 F6 A6 G6，没解决），轻切音
//   医院 → 钻进表（2.75–13.25）：Bb–C 两和弦，贝斯进；7.0 上扬 + 镲钻进去；手腕一翻一声通鼓；绿灯一闪钟琴
//   一整晚（13.25–24.5）：Dm–Bb–Gm–C 夜色进行，织体一层层加，20.0 起加鼓；小军鼓滚奏 + 停半拍 → 24.5「深睡」揭晓（动机解决）
//   做梦（26.75–33.75）：弦乐垫 + 不规则的钟琴和心跳；29.0「做梦」镲 + 定音鼓
//   准不准（33.75–42.75）：变薄，小调色彩；40.75 答案一个「啵」
//   停半拍 → 闭环（44.75）：升一个全音，全编制；小提示放轻；片尾卡动机 + 问号音
import { createRequire } from "node:module";
const TL = createRequire(import.meta.url)("../timeline.js");
const { T, HITS, DUR, E8 } = TL;
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
mkdirSync(OUT, { recursive: true });
const SR = 48000, TAU = Math.PI * 2;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 4242, N, L, R, SL, SRv;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function reset(dur) { N = Math.ceil(SR * dur); L = new Float32Array(N); R = new Float32Array(N); SL = new Float32Array(N); SRv = new Float32Array(N); seed = 4242; }
function put(t0, len, gen, { gain = 1, pan = 0, rev = 0.2 } = {}) {
  const i0 = Math.max(0, Math.floor(t0 * SR)), i1 = Math.min(N, Math.floor((t0 + len) * SR));
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = i0; i < i1; i++) { const v = gen(i / SR - t0); if (!Number.isFinite(v)) continue; L[i] += v * gl; R[i] += v * gr; SL[i] += v * gl * rev; SRv[i] += v * gr * rev; }
}
function reverb(size, damp, wet) {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356], aps = [556, 441, 341];
  const proc = (inp, sp) => { const out = new Float32Array(N);
    for (const c of combs) { const d = c + sp, b = new Float32Array(d); let k = 0, fs = 0; for (let i = 0; i < N; i++) { const y = b[k]; fs = y * (1 - damp) + fs * damp; b[k] = inp[i] + fs * size; k = (k + 1) % d; out[i] += y / combs.length; } }
    for (const a of aps) { const d = a + sp, b = new Float32Array(d); let k = 0; for (let i = 0; i < N; i++) { const bb = b[k], x = out[i]; b[k] = x + bb * 0.5; out[i] = bb - x; k = (k + 1) % d; } }
    return out; };
  const wl = proc(SL, 0), wr = proc(SRv, 23); for (let i = 0; i < N; i++) { L[i] += wl[i] * wet; R[i] += wr[i] * wet; }
}
function lowpassAll(fc) { const a = 1 - Math.exp(-TAU * fc / SR); let l = 0, r = 0; for (let i = 0; i < N; i++) { l += a * (L[i] - l); r += a * (R[i] - r); L[i] = l; R[i] = r; } }
function silence(t0, t1) { for (let i = Math.floor(t0 * SR); i < Math.min(N, Math.floor(t1 * SR)); i++) L[i] = R[i] = 0; }
function writeWav(name) {
  let pk = 1e-9; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  const g = 0.89 / pk, buf = Buffer.alloc(44 + N * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4); }
  writeFileSync(join(OUT, name), buf); console.log(name, (N / SR).toFixed(1) + " s");
}
const att = (tt, a = 0.002) => Math.min(1, tt / a);
const rel = (tt, len, r) => (tt < len ? 1 : Math.max(0, 1 - (tt - len) / r));

// ---------------------------------------------------------------- instruments
function rhodes(t, m, len, v = 1, pan = 0) { const f = mtof(m);
  put(t, len + 0.6, (tt) => v * 0.13 * att(tt, 0.004) * Math.exp(-tt * 1.1) * rel(tt, len, 0.5) * (Math.sin(TAU * f * tt + 1.1 * Math.exp(-tt * 4) * Math.sin(TAU * f * tt)) * (1 + 0.15 * Math.sin(TAU * 4.8 * tt)) + 0.15 * Math.sin(TAU * f * 14 * tt) * Math.exp(-tt * 45)), { pan, rev: 0.25 }); }
function feltPiano(t, m, v = 1, pan = 0, dec = 2.2) { const f = mtof(m), dt = 0.0015 * f;
  put(t, 3.0, (tt) => { const e = att(tt, 0.006) * Math.exp(-tt * dec); let s = Math.sin(TAU * f * tt) + 0.5 * Math.sin(TAU * (f + dt) * tt) + 0.35 * Math.sin(TAU * 2 * f * tt) * Math.exp(-tt * 3) + 0.12 * Math.sin(TAU * 3 * f * tt) * Math.exp(-tt * 6);
    const thump = (rnd() * 2 - 1) * Math.exp(-tt * 120) * 0.15; return v * 0.12 * (s * e + thump); }, { pan, rev: 0.45 }); }
function pad(t, notes, len, v = 1) { notes.forEach((m, k) => { const f = mtof(m), ph = [rnd(), rnd()];
  put(t, len + 1.2, (tt) => v * 0.02 * (Math.sin(TAU * (f * tt + ph[0])) + Math.sin(TAU * (f * 1.003 * tt + ph[1])) + 0.25 * Math.sin(TAU * 2 * f * tt)) * Math.min(1, tt / 0.8) * rel(tt, len, 1.2), { pan: (k - (notes.length - 1) / 2) * 0.35, rev: 0.6 }); }); }
function uprightBass(t, m, len, v = 1) { const f = mtof(m); put(t, len + 0.1, (tt) => v * 0.17 * (Math.sin(TAU * f * tt) + 0.3 * Math.sin(TAU * 2 * f * tt) * Math.exp(-tt * 8)) * att(tt, 0.006) * Math.exp(-tt * 2.2) * rel(tt, len, 0.08), { rev: 0.05 }); }
function guitar(t, m, v = 1, pan = 0, len = 1.2) { // Karplus–Strong nylon
  const p = Math.max(2, Math.round(SR / mtof(m))), b = new Float32Array(p); let lp = 0; for (let i = 0; i < p; i++) { lp += 0.5 * ((rnd() * 2 - 1) - lp); b[i] = lp; } let k = 0;
  put(t, len, (tt) => { const y = b[k], nx = b[(k + 1) % p]; b[k] = 0.4985 * (y + nx); k = (k + 1) % p; return v * 0.3 * y * Math.min(1, (len - tt) / 0.06); }, { pan, rev: 0.22 }); }
function strum(t, notes, v = 1, down = true, len = 0.9) { (down ? notes : notes.slice().reverse()).forEach((m, k) => guitar(t + k * 0.012, m, v * (0.8 + 0.2 * rnd()), (k / notes.length - 0.5) * 0.5, len)); }
function bell(t, m, v = 1, pan = 0) { const f = mtof(m); put(t, 2.5, (tt) => v * 0.1 * Math.sin(TAU * f * tt + 1.6 * Math.exp(-tt * 4) * Math.sin(TAU * f * 3.01 * tt)) * Math.exp(-tt * 2.4) * att(tt), { pan, rev: 0.5 }); }
function lofiKick(t, v = 1) { put(t, 0.4, (tt) => v * 0.55 * Math.sin(TAU * (50 * tt + 70 * (1 - Math.exp(-tt * 25)) / 25)) * Math.exp(-tt * 9) * att(tt, 0.003), { rev: 0 }); }
function lofiSnare(t, v = 1) { let lp = 0; put(t, 0.25, (tt) => { const n = rnd() * 2 - 1; lp += 0.25 * (n - lp); return v * (0.5 * lp * Math.exp(-tt * 16) + 0.25 * Math.sin(TAU * 185 * tt) * Math.exp(-tt * 28)); }, { pan: -0.05, rev: 0.2 }); }
function softHat(t, v = 1, pan = 0.3) { let hp = 0, pv = 0; put(t, 0.06, (tt) => { const n = rnd() * 2 - 1; hp = 0.8 * (hp + n - pv); pv = n; return v * 0.06 * hp * Math.exp(-tt * 70); }, { pan, rev: 0.05 }); }
function rimClick(t, v = 1) { put(t, 0.05, (tt) => v * 0.35 * (Math.sin(TAU * 1650 * tt) + 0.5 * Math.sin(TAU * 820 * tt)) * Math.exp(-tt * 110), { pan: 0.25, rev: 0.12 }); }
function shaker(t, v = 1, pan = -0.35) { let hp = 0, pv = 0; put(t, 0.08, (tt) => { const n = rnd() * 2 - 1; hp = 0.7 * (hp + n - pv); pv = n; return v * 0.06 * hp * Math.sin(Math.PI * Math.min(1, tt / 0.08)); }, { pan, rev: 0.08 }); }
function crackle() { for (let t = 0; t < N / SR; t += 0.03 + rnd() * 0.25) put(t, 0.004, (tt) => (rnd() * 2 - 1) * 0.08 * (1 - tt / 0.004), { pan: rnd() - 0.5, rev: 0 });
  let lp = 0; put(0, N / SR, () => { lp += 0.02 * ((rnd() * 2 - 1) - lp); return lp * 0.05; }, { rev: 0 }); }
function kick(t, v = 1) { put(t, 0.45, (tt) => v * 0.7 * Math.sin(TAU * (52 * tt + 90 * (1 - Math.exp(-tt * 30)) / 30)) * Math.exp(-tt * 7) * att(tt), { rev: 0 }); }

// ---------------------------------------------------------------- new instruments
function uke(t, m, v = 1, pan = 0, len = 0.7) { // bright, short Karplus–Strong
  const p = Math.max(2, Math.round(SR / mtof(m))), b = new Float32Array(p); for (let i = 0; i < p; i++) b[i] = rnd() * 2 - 1; let k = 0;
  put(t, len, (tt) => { const y = b[k], nx = b[(k + 1) % p]; b[k] = 0.497 * (y + nx); k = (k + 1) % p; return v * 0.2 * y * Math.min(1, (len - tt) / 0.04); }, { pan, rev: 0.18 }); }
function ukeStrum(t, notes, v = 1, down = true) { (down ? notes : notes.slice().reverse()).forEach((m, k) => uke(t + k * 0.009, m, v * (0.85 + 0.15 * rnd()), (k - 1.5) * 0.2)); }
function glock(t, m, v = 1, pan = 0.2) { const f = mtof(m); put(t, 1.6, (tt) => v * 0.1 * (Math.sin(TAU * f * tt) + 0.25 * Math.sin(TAU * f * 2.76 * tt) * Math.exp(-tt * 8) + 0.1 * Math.sin(TAU * f * 5.4 * tt) * Math.exp(-tt * 20)) * Math.exp(-tt * 2.6) * att(tt, 0.001), { pan, rev: 0.35 }); }
function clap(t, v = 1) { let lp = 0; put(t, 0.25, (tt) => { const n = rnd() * 2 - 1; lp += 0.5 * (n - lp); const e = tt < 0.025 ? (Math.floor(tt / 0.008) % 2 ? 0.4 : 1) : Math.exp(-(tt - 0.025) * 18); return v * 0.3 * (n - lp) * e; }, { pan: 0.05, rev: 0.25 }); }
function whistle(t, m, len, v = 1) { const f = mtof(m); let ph = 0;
  put(t, len + 0.1, (tt) => { const vib = 1 + 0.006 * Math.sin(TAU * 5.5 * tt) * Math.min(1, tt * 4); ph += f * vib / SR; return v * 0.12 * (Math.sin(TAU * ph) + 0.04 * (rnd() * 2 - 1)) * Math.min(1, tt / 0.03) * rel(tt, len, 0.08); }, { pan: -0.1, rev: 0.3 }); }
function clav(t, m, len = 0.12, v = 1, pan = 0.25) { const f = mtof(m); let ph = 0, lp = 0;
  put(t, len + 0.03, (tt) => { ph = (ph + f / SR) % 1; const s = ph < 0.25 ? 1 : -0.33; lp += (0.25 + 0.5 * Math.exp(-tt * 30)) * (s - lp); return v * 0.16 * lp * att(tt, 0.001) * rel(tt, len, 0.02); }, { pan, rev: 0.12 }); }
function mute(t, m, v = 1, pan = -0.3) { uke(t, m, v * 0.8, pan, 0.09); }
function popBass(t, m, len, v = 1) { const f = mtof(m); put(t, len + 0.05, (tt) => v * 0.2 * (Math.sin(TAU * f * tt) + 0.5 * Math.sin(TAU * 2 * f * tt) * Math.exp(-tt * 14) + 0.25 * Math.sin(TAU * 3 * f * tt) * Math.exp(-tt * 25)) * att(tt, 0.002) * Math.exp(-tt * 3) * rel(tt, len, 0.04), { rev: 0.03 }); }
function snareBright(t, v = 1) { let hp = 0, pv = 0; put(t, 0.2, (tt) => { const n = rnd() * 2 - 1; hp = 0.6 * (hp + n - pv); pv = n; return v * (0.35 * hp * Math.exp(-tt * 20) + 0.25 * Math.sin(TAU * 210 * tt) * Math.exp(-tt * 30)); }, { rev: 0.18 }); }
function steelpan(t, m, v = 1, pan = 0.1) { const f = mtof(m); put(t, 1.4, (tt) => v * 0.12 * (Math.sin(TAU * f * tt) + 0.6 * Math.sin(TAU * 2.005 * f * tt) * Math.exp(-tt * 5) + 0.3 * Math.sin(TAU * 3.98 * f * tt) * Math.exp(-tt * 9)) * Math.exp(-tt * 3.2) * Math.min(1, tt / 0.004), { pan, rev: 0.3 }); }
function conga(t, hi = false, v = 1) { const f0 = hi ? 330 : 220; put(t, 0.25, (tt) => v * 0.3 * Math.sin(TAU * f0 * tt * (1 + 0.3 * Math.exp(-tt * 40))) * Math.exp(-tt * (hi ? 18 : 12)) * att(tt, 0.001), { pan: hi ? 0.35 : -0.25, rev: 0.12 }); }
const tri = (tt) => 0;

// ---------------------------------------------------------------- sound effects
function thunk(t, v = 1) { put(t, 0.3, (tt) => v * 0.5 * Math.sin(TAU * (90 * tt + 60 * (1 - Math.exp(-tt * 30)) / 30)) * Math.exp(-tt * 16) * att(tt, 0.002), { rev: 0.05 }); glock(t + 0.01, 98, 0.35, 0.1); }   // phone lands on glass
function chime(t, v = 1) { [86, 93].forEach((m, i) => glock(t + i * 0.06, m, 0.8 * v, 0.15)); }                       // ⚡ charging
function qmark(t) { glock(t, 81, 0.55, -0.2); glock(t + E8 / 2, 86, 0.6, -0.2); }                                     // every question: a rising fourth
function click(t, v = 1, f0 = 2400) { put(t, 0.04, (tt) => v * 0.3 * Math.sin(TAU * f0 * tt) * Math.exp(-tt * 160), { pan: 0.1, rev: 0.05 }); }
function magSnap(t) { click(t, 1.2, 1800); thunk(t, 0.6); }
function ping(t) { put(t, 0.5, (tt) => 0.18 * Math.sin(TAU * 1320 * tt) * Math.exp(-tt * 7) * att(tt, 0.004), { pan: 0, rev: 0.4 }); }
function pop(t) { put(t, 0.12, (tt) => 0.25 * Math.sin(TAU * (500 + 900 * tt * 8) * tt) * Math.exp(-tt * 30), { pan: -0.2, rev: 0.2 }); }
function metal(t) { [3100, 4270, 5650].forEach((f, i) => put(t, 0.6, (tt) => 0.06 * Math.sin(TAU * f * tt) * Math.exp(-tt * (6 + i * 3)), { pan: 0.2, rev: 0.3 })); }
function slamHit(t) { lofiKick(t, 1.0); clap(t, 0.9); put(t, 0.8, (tt) => 0.12 * Math.sin(TAU * mtof(38) * tt) * Math.exp(-tt * 3), { rev: 0.1 }); }

// ---------------------------------------------------------------- extra instruments
function crash(t, v = 1) { let hp = 0, pv = 0; put(t, 2.2, (tt) => { const n = rnd() * 2 - 1; hp = 0.92 * (hp + n - pv); pv = n; return v * 0.14 * hp * Math.exp(-tt * 1.8) * att(tt, 0.002); }, { pan: 0.15, rev: 0.4 }); }
function riser(t0, t1, v = 1) { let lp = 0; const d = t1 - t0; put(t0, d, (tt) => { const u = tt / d, n = rnd() * 2 - 1; lp += (0.02 + 0.5 * u * u) * (n - lp); return v * 0.16 * lp * u * u; }, { rev: 0.5 }); put(t0, d, (tt) => { const u = tt / d; return v * 0.05 * Math.sin(TAU * (200 * tt + 500 * tt * u)) * u * u; }, { rev: 0.4 }); }
function drone(t0, t1, m, v = 1) { const f = mtof(m); put(t0, t1 - t0, (tt) => v * 0.08 * (Math.sin(TAU * f * tt) + 0.4 * Math.sin(TAU * 2.003 * f * tt)) * Math.min(1, tt / 0.6) * Math.min(1, (t1 - t0 - tt) / 0.4), { rev: 0.5 }); }
function timp(t, m, v = 1) { const f = mtof(m); put(t, 1.6, (tt) => v * 0.45 * Math.sin(TAU * f * tt * (1 + 0.08 * Math.exp(-tt * 12))) * Math.exp(-tt * 2.4) * att(tt, 0.003) + v * 0.08 * (rnd() * 2 - 1) * Math.exp(-tt * 40), { rev: 0.35 }); }
function pizz(t, m, v = 1, pan = 0) { uke(t, m, 0.9 * v, pan, 0.35); }
function logDrum(t, m, v = 1, pan = 0) { const f = mtof(m); put(t, 0.5, (tt) => v * 0.32 * Math.sin(TAU * f * tt * (1 + 0.25 * Math.exp(-tt * 30))) * Math.exp(-tt * 9) * att(tt, 0.002), { pan, rev: 0.15 }); }
function marimba(t, m, v = 1, pan = 0) { const f = mtof(m); put(t, 1.0, (tt) => v * 0.2 * (Math.sin(TAU * f * tt) + 0.35 * Math.sin(TAU * f * 4 * tt) * Math.exp(-tt * 28)) * Math.exp(-tt * 5.5) * att(tt, 0.0015), { pan, rev: 0.25 }); }
function tom(t, m, v = 1) { const f = mtof(m); put(t, 0.5, (tt) => v * 0.4 * Math.sin(TAU * f * tt * (1 + 0.5 * Math.exp(-tt * 20))) * Math.exp(-tt * 7) * att(tt, 0.002), { rev: 0.2 }); }
function strings(t, notes, len, v = 1, trem = 0) { notes.forEach((m, k) => { const f = mtof(m), ph = [rnd(), rnd(), rnd()];
  put(t, len + 0.8, (tt) => { let s = 0; [-0.07, 0, 0.07].forEach((d, j) => { s += Math.sin(TAU * (f * Math.pow(2, d / 12) * tt + ph[j])) + 0.35 * Math.sin(TAU * (2 * f * Math.pow(2, d / 12) * tt + ph[j])) + 0.15 * Math.sin(TAU * (3 * f * tt + ph[j])); });
    const tr = trem ? 0.65 + 0.35 * Math.sin(TAU * 7 * tt) : 1; return v * 0.02 * s * tr * Math.min(1, tt / 0.5) * rel(tt, len, 0.8); }, { pan: (k - (notes.length - 1) / 2) * 0.4, rev: 0.55 }); }); }
function tapeStop(t, v = 1) { put(t, 0.7, (tt) => v * 0.22 * Math.sin(TAU * (330 * tt - 220 * tt * tt)) * Math.max(0, 1 - tt / 0.7), { rev: 0.2 }); put(t, 0.5, (tt) => v * 0.3 * Math.sin(TAU * (60 * tt - 40 * tt * tt)) * Math.max(0, 1 - tt / 0.5), { rev: 0 }); }
function heartbeat(t, v = 1) { kick(t, 0.55 * v); kick(t + 0.22, 0.38 * v); }
function roll(t0, t1, hit, v0 = 0.3, v1 = 1) { const n = Math.round((t1 - t0) / (E8 / 2)); for (let i = 0; i < n; i++) hit(t0 + i * E8 / 2, lerp(v0, v1, i / n)); }
const lerp = (a, b, k) => a + (b - a) * k;
// ---------------------------------------------------------------- shared (F major)
const B = 60 / TL.BPM, S = B / 4;
const tr = (ch, k) => ch.map((m) => m + k);
const CH = { F: [65, 69, 72], Bb: [65, 70, 74], C: [64, 67, 72], Dm: [65, 69, 74], Gm: [62, 67, 70], Am: [64, 69, 72], Csus: [65, 67, 72], Eb: [63, 67, 70] };
const ROOT = { F: 41, Bb: 46, C: 48, Dm: 38, Gm: 43, Am: 45, Csus: 48, Eb: 39 };
const MOTIF = [[0, 84], [0.5, 89], [0.75, 93], [1.5, 91]], RESOLVE = [[0, 84], [0.5, 89], [0.75, 93], [1.25, 96]];
const MEL = [[0, 81], [0.75, 84], [1.5, 86], [2.5, 84], [4, 82], [4.75, 86], [5.5, 89], [6.5, 86], [8, 81], [8.75, 79], [9.5, 77], [10.5, 79], [12, 84], [12.75, 86], [13.5, 88], [14.5, 84]];
const each = (t0, t1, step, fn) => { let i = 0; for (let t = t0; t < t1 - 1e-6; t += step, i++) fn(t, i); };
function sfx() {
  chime(T.liftEnd, 0.6); chime(T.lift2End, 0.6);
  HITS.whoosh.forEach((t) => riser(t - 0.45, t + 0.05, 0.45));
  HITS.flip.forEach((t) => { tom(t, 52, 0.6); click(t + 0.12, 0.7, 1900); });
  HITS.led.forEach((t) => [93, 96, 100].forEach((m, i) => glock(t + i * 0.07, m, 0.45, 0.2)));
  HITS.question.forEach((t) => qmark(t)); HITS.phone.forEach((t) => pop(t)); HITS.guess.forEach((t) => slamHit(t));
  each(T.rowS, T.q3, 2 * E8, (t, i) => click(t, 0.25, 2600));                       // the epoch slot ticking forward
}
function finish(name) { reverb(0.8, 0.4, 0.24); HITS.stop.forEach((t) => silence(t, t + E8)); writeWav(name); }

function score() {
  reset(DUR + 1.2);
  const groove = (t0, t1, prog, lvl, k = 0) => each(t0, t1, 4 * B, (t, i) => { const c = tr(CH[prog[i % prog.length]], k - 12), r = ROOT[prog[i % prog.length]] + k;
    [2, 6, 10, 14].forEach((j) => ukeStrum(t + j * S, c, 0.5 * (lvl ? 1 : 0.7), true));
    if (lvl >= 1) { popBass(t, r, 3 * S, 0.9); popBass(t + 3 * S, r + 7, 2 * S, 0.7); popBass(t + 8 * S, r + 12, 2 * S, 0.7); popBass(t + 11 * S, r + 10, S, 0.5); popBass(t + 12 * S, r + 7, 3 * S, 0.8); each(t, t + 4 * B, S, (u, j) => shaker(u, j % 2 ? 0.45 : 0.9)); }
    if (lvl >= 2) { [0, 6, 8, 11].forEach((j) => lofiKick(t + j * S, 0.65)); [4, 12].forEach((j) => snareBright(t + j * S, 0.6)); [3, 7, 10, 14, 15].forEach((j, n) => conga(t + j * S, n % 2 === 1, 0.75)); }
    if (lvl >= 3) each(t, t + 4 * B, S, (u, j) => softHat(u, j % 2 ? 0.6 : 1.2)); });
  const mel = (list, t0, v, k = 0) => list.forEach(([b, m]) => { steelpan(t0 + b * B, m + k, v); steelpan(t0 + b * B + 0.07, m + k, 0.28 * v, -0.3); });
  const arp = (t0, t1, prog, v, oct = 12) => each(t0, t1, E8, (t, i) => { const c = CH[prog[Math.floor(i / 8) % prog.length]]; steelpan(t, c[[0, 1, 2, 1][i % 4]] + oct, v, ((i % 4) - 1.5) * 0.3); });
  // 1 hook: alone, light
  mel(MOTIF, 0, 1.1); groove(0, T.toHead, ["F"], 0);
  // 2 the hospital: bass in; a soft pad under the brain waves
  groove(T.toHead, T.dive, ["Bb", "C"], 1); pad(T.eeg, [58, 65, 70, 74], T.dive - T.eeg, 0.7);
  riser(T.dive - 1.4, T.dive, 0.9); crash(T.dive, 0.7);
  // 3 inside the watch: half-time, glassy arps
  each(T.dive, T.night, 4 * B, (t) => { lofiKick(t, 0.75); clap(t + 2 * B, 0.5); }); arp(T.dive, T.night, ["Bb", "C", "Dm", "C"], 0.3);
  each(T.pulse, T.night, 60 / 69, (t) => heartbeat(t, 0.45));                       // the heart in the strip
  // 4 the night: Dm–Bb–Gm–C, building; drums at the question; roll + half-beat stop into 深睡
  groove(T.night, T.q3, ["Dm", "Bb", "Gm", "C"], 1); pad(T.night, [50, 57, 62, 65], T.q3 - T.night, 0.6);
  groove(T.q3, T.deep - E8, ["Dm", "Bb", "Gm", "C"], 2); mel(MEL, T.q3, 0.55);
  roll(T.deep - E8 - 4 * B, T.deep - E8, (t, v) => snareBright(t, v), 0.15, 0.9); riser(T.deep - E8 - 2 * B, T.deep - E8, 0.7);
  mel(RESOLVE, T.deep, 1.25); slamHit(T.deep); crash(T.deep, 1); groove(T.deep, T.q4, ["Bb", "C", "F", "F"], 3);
  // 5 dreaming: the groove drops away; strings, scattered glock, an uneven heart
  strings(T.q4, [53, 60, 65, 69], T.hosp - T.q4, 0.9); groove(T.q4, T.rem, ["Dm", "Bb"], 0);
  { let t = T.q4 + 0.2, i = 0; const r = [0.5, 0.31, 0.62, 0.27, 0.44, 0.36, 0.58, 0.29]; while (t < T.hosp) { heartbeat(t, 0.4); t += r[i++ % r.length] + 0.2; } }
  { let t = T.q4, i = 0; const ms = [84, 89, 86, 93, 88, 81, 91, 86]; while (t < T.hosp - 0.3) { glock(t, ms[i % 8], 0.32, ((i % 3) - 1) * 0.4); t += [E8, 2 * E8, E8 * 1.5, 3 * E8][i++ % 4]; } }
  timp(T.rem, 41, 1); crash(T.rem, 0.8); mel(MOTIF.slice(0, 3), T.rem, 0.9); groove(T.rem, T.still, ["Bb", "C", "F"], 1);
  // 6 how good is the guess: thinner, a minor colour; the phone answer pops
  groove(T.hosp, T.miss, ["Dm", "Am", "Bb", "C"], 1); groove(T.miss, T.back, ["Gm", "Dm", "Eb", "C"], 1); arp(T.miss, T.back, ["Gm", "Dm", "Eb", "C"], 0.22, 0);
  // 7 closing: back to the morning, drums; half-beat stop; the answer up a whole step, the full band; tip lighter; end card motif
  groove(T.back, T.a13 - E8, ["Bb", "C", "Dm", "C"], 2); riser(T.a13 - E8 - 1.2, T.a13 - E8, 0.6);
  mel(RESOLVE, T.a13, 1.3, 2); crash(T.a13, 1); groove(T.a13, T.tip, ["Bb", "C", "F"], 3, 2);
  groove(T.tip, T.end, ["Bb", "C", "F", "F"], 1, 2); mel(MOTIF.slice(0, 3), T.ep - 2 * E8, 0.9, 2); groove(T.end, DUR, ["F"], 0, 2);
  steelpan(T.sting, 93 + 2, 1.2, 0); glock(T.sting, 105, 0.6);
  sfx(); finish("score.wav");
}
score();
