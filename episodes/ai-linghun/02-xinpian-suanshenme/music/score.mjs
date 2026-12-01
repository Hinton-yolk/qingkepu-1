// 「芯片在算什么」配乐：代码合成，120 BPM（1 拍 = 0.5 秒），时间点跟 scene.js 的时间轴对齐。
// 用法：node music/score.mjs out/score_raw.wav   （之后用 ffmpeg loudnorm 统一到 -14 LUFS）
import fs from 'fs';
const SR = 44100, DUR = 58.6, N = Math.ceil(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N), RV = new Float32Array(N); // RV：混响送量（单声道）
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function add(t0, buf, gain = 1, pan = 0, send = .25) {
  const i0 = Math.round(t0 * SR), gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < buf.length; i++) { const j = i0 + i; if (j < 0 || j >= N) continue; L[j] += buf[i] * gl; R[j] += buf[i] * gr; RV[j] += buf[i] * gain * send; }
}
const env = (t, a, d) => t < a ? t / a : Math.exp(-(t - a) / d);

// ---------- 音色 ----------
function pad(m, dur, amp = .08) { // 柔和铺底：加法合成 + 两个失谐副本
  const n = Math.round(dur * SR), b = new Float32Array(n), f = mtof(m);
  for (let i = 0; i < n; i++) { const t = i / SR; const e = Math.min(1, t / .7) * Math.min(1, (dur - t) / .8);
    let v = 0; for (const dt of [-.12, 0, .13]) { const ff = f * Math.pow(2, dt / 12); v += Math.sin(2 * Math.PI * ff * t) + .28 * Math.sin(4 * Math.PI * ff * t) + .1 * Math.sin(6 * Math.PI * ff * t); }
    b[i] = v * e * amp / 3; }
  return b;
}
function pluck(m, dur = .9, amp = .22, bright = .5) { // Karplus–Strong 拨弦
  const n = Math.round(dur * SR), b = new Float32Array(n), p = Math.max(2, Math.round(SR / mtof(m)));
  const d = new Float32Array(p); for (let i = 0; i < p; i++) d[i] = rnd() * 2 - 1;
  let k = 0, prev = 0;
  for (let i = 0; i < n; i++) { const x = d[k]; const y = bright * x + (1 - bright) * prev; prev = x; d[k] = .996 * (x + y) / 2 * 1.0; b[i] = x * amp * Math.min(1, (n - i) / 800); k = (k + 1) % p; }
  return b;
}
function bass(m, dur, amp = .28) {
  const n = Math.round(dur * SR), b = new Float32Array(n), f = mtof(m);
  for (let i = 0; i < n; i++) { const t = i / SR; b[i] = (Math.sin(2 * Math.PI * f * t) + .25 * Math.sin(4 * Math.PI * f * t)) * env(t, .01, dur * .6) * amp * Math.min(1, (dur - t) / .05); }
  return b;
}
function bell(m, dur = 1.6, amp = .12, ratio = 3.5, idx = 2.2) { // FM 钟片
  const n = Math.round(dur * SR), b = new Float32Array(n), f = mtof(m);
  for (let i = 0; i < n; i++) { const t = i / SR, e = env(t, .003, dur * .35); b[i] = Math.sin(2 * Math.PI * f * t + idx * e * Math.sin(2 * Math.PI * f * ratio * t)) * e * amp; }
  return b;
}
function kick(amp = .5) {
  const n = Math.round(.35 * SR), b = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, f = 45 + 85 * Math.exp(-t / .045); ph += 2 * Math.PI * f / SR; b[i] = Math.sin(ph) * Math.exp(-t / .16) * amp; }
  return b;
}
function hat(amp = .05, dec = .035) {
  const n = Math.round(.12 * SR), b = new Float32Array(n); let p = 0;
  for (let i = 0; i < n; i++) { const x = rnd() * 2 - 1; b[i] = (x - p) * Math.exp(-i / SR / dec) * amp; p = x; }
  return b;
}
function tick(f = 1900, amp = .1, dec = .025) { // 木块 / 「嗒」
  const n = Math.round(.12 * SR), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; b[i] = (Math.sin(2 * Math.PI * f * t) + .4 * Math.sin(2 * Math.PI * f * 2.7 * t)) * Math.exp(-t / dec) * amp; }
  return b;
}
function whoosh(dur, amp = .18, up = true) { // 带通扫频的噪声，渐强冲进切点
  const n = Math.round(dur * SR), b = new Float32Array(n); let lp = 0, lp2 = 0;
  for (let i = 0; i < n; i++) { const u = i / n, c = up ? .02 + .25 * u * u : .27 - .25 * u; const x = rnd() * 2 - 1; lp += c * (x - lp); lp2 += c * .5 * (lp - lp2); b[i] = (lp - lp2) * amp * (up ? u * u : (1 - u)) * 3; }
  return b;
}
function boom(amp = .5) {
  const n = Math.round(1.2 * SR), b = new Float32Array(n); let ph = 0, lp = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, f = 38 + 50 * Math.exp(-t / .08); ph += 2 * Math.PI * f / SR; lp += .08 * ((rnd() * 2 - 1) - lp);
    b[i] = (Math.sin(ph) * Math.exp(-t / .45) + lp * 1.5 * Math.exp(-t / .08)) * amp; }
  return b;
}
function glide(t0, t1, m0, m1, amp = .06) { // 计时条长长：慢慢往上滑的正弦
  const n = Math.round((t1 - t0) * SR), b = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const u = i / n, f = mtof(m0 + (m1 - m0) * u); ph += 2 * Math.PI * f / SR; b[i] = (Math.sin(ph) + .3 * Math.sin(2 * ph)) * amp * Math.min(1, u * 8) * Math.min(1, (1 - u) * 20); }
  add(t0, b, 1, 0, .35);
}

// ---------- 和声 ----------
const CH = { // MIDI 音
  Dmaj9: [50, 57, 62, 66, 69, 73, 76], Bm7: [47, 54, 59, 62, 66, 69], Gmaj7: [43, 50, 55, 59, 62, 66], A6: [45, 52, 57, 61, 64, 66],
  D: [50, 57, 62, 66, 69], A: [45, 52, 57, 61, 64], Bm: [47, 54, 59, 62, 66], G: [43, 50, 55, 59, 62],
  Fsm: [42, 49, 54, 57, 61], Dmaj7: [38, 45, 50, 54, 57], Cs7sus: [37, 44, 49, 54, 56],
  E: [40, 47, 52, 56, 59, 64], B: [47, 54, 59, 63, 66], Csm: [49, 56, 61, 64, 68], Aadd9: [45, 52, 57, 59, 61, 64],
};
function chordBlock(t0, dur, name, { padAmp = .06, arp = 0, arpRate = .25, bassAmp = .22, pluckAmp = .16, oct = 12, bright = .5 } = {}) {
  const c = CH[name];
  for (const m of c.slice(1)) add(t0, pad(m, dur + .3, padAmp), 1, (m % 5 - 2) * .2, .4);
  if (bassAmp) add(t0, bass(c[0] - 12, dur, bassAmp), 1, 0, .05);
  if (arp) { const notes = c.slice(1).map(m => m + oct); let k = 0;
    for (let t = 0; t < dur - .01; t += arpRate) { const m = notes[(k * 2 + (k >> 2)) % notes.length]; add(t0 + t, pluck(m, .8, pluckAmp, bright), 1, ((k % 4) - 1.5) * .3, .3); k++; } }
}

// ===== A 开头 0–4.4：D 大调铺底，打字声
chordBlock(0, 4.4, 'Dmaj9', { padAmp: .05, bassAmp: .12 });
[.15, .3, .42, .58, .7, .86, 1.0, 1.4, 1.9].forEach((t, i) => add(t, tick(2600 + (i % 3) * 300, .035, .015), 1, .3, .1));
add(0.0, bell(81, 2.0, .06), 1, -.2, .5); add(2.1, bell(78, 2.0, .06), 1, .2, .5);
add(3.95, whoosh(.45, .25), 1, 0, .2); add(4.4, boom(.32), 1, 0, .3);

// ===== B 讲解 4.4–13.4：Bm–G–D–A，拨弦八分音符，每行乘加一记「嗒」
const B = [['Bm7', 4.4, 6.4], ['Gmaj7', 6.4, 8.4], ['D', 8.4, 10.4], ['A6', 10.4, 12.4], ['Bm7', 12.4, 13.4]];
for (const [c, a, b] of B) chordBlock(a, b - a, c, { padAmp: .045, arp: 1, arpRate: .25, pluckAmp: .12 });
for (let c = 0; c < 7; c++) add(4.4 + c * .12, tick(1500 + c * 120, .06, .02), 1, (c - 3) * .25, .2); // 数字牌飞出
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88];
for (let r = 0; r < 12; r++) add(7.0 + r * .5, bell(SCALE[r], .5, .05, 2, 1.2), 1, (r % 2 ? .35 : -.35), .2);
for (let t = 11.4; t < 13.0; t += .25) add(t, hat(.04), 1, .2, .05);
add(12.95, whoosh(.45, .22), 1, 0, .2); add(13.4, tick(900, .12, .06), 1, 0, .4);

// ===== C 芯片 13.4–26.6：D–A–Bm–G，加底鼓、反拍镲；计数器上行；抽签滴答；「散」揭晓
const C = [['D', 13.4, 15.4], ['A', 15.4, 17.4], ['Bm', 17.4, 19.4], ['G', 19.4, 21.2], ['D', 21.2, 23.2], ['A', 23.2, 25.2], ['G', 25.2, 26.6]];
for (const [c, a, b] of C) chordBlock(a, b - a, c, { padAmp: .045, arp: 1, arpRate: .25, pluckAmp: .11, bright: .6 });
for (let t = 14.4; t < 26.4; t += .5) { add(t, kick(.32), 1, 0, .02); add(t + .25, hat(.045), 1, .25, .05); }
glide(16.4, 20.0, 62, 74, .035);
add(21.2, boom(.22), 1, 0, .3);
[2.6, 2.75, 2.92, 3.12, 3.36, 3.64, 3.98, 4.38, 4.85].forEach((h, i) => add(21.2 + h, tick(1200 + (i % 2) * 400, .07, .03), 1, (i % 2 ? .3 : -.3), .2));
add(26.05, bell(86, 1.6, .09), 1, 0, .5); add(26.05, bell(81, 1.6, .06), 1, 0, .5);
add(26.2, whoosh(.4, .2), 1, 0, .2);

// ===== D 算力爆发 26.6–31.0：快十六分琶音；31.0 骤停；33.15–33.4 停半拍
chordBlock(26.6, 4.4, 'D', { padAmp: .05, arp: 1, arpRate: .125, pluckAmp: .1, oct: 24, bright: .7 });
for (let t = 26.6; t < 31.0; t += .5) add(t, kick(.3), 1, 0, .02);
add(26.6, boom(.3), 1, 0, .3);
add(31.0, bell(74, 2.0, .08, 1.4, 1), 1, 0, .6); // 「不到 0.02 毫秒」
chordBlock(31.0, 2.15, 'Bm', { padAmp: .035, bassAmp: .1 });
// 33.15–33.4：真静音（混音前清零）

// ===== E 揭晓 33.4–46.4：F# 小调，低音持续 + 钟表滴答 = 等
const E = [['Fsm', 33.4, 37.4], ['Dmaj7', 37.4, 41.4], ['Cs7sus', 41.4, 44.4], ['Fsm', 44.4, 46.4]];
for (const [c, a, b] of E) chordBlock(a, b - a, c, { padAmp: .05, bassAmp: .2 });
for (let t = 33.4; t < 46.3; t += .5) add(t, tick(Math.round((t - 33.4) / .5) % 2 ? 1100 : 1400, .06, .02), 1, Math.round((t - 33.4) / .5) % 2 ? .4 : -.4, .15);
[[34.4, 69], [36.4, 66], [38.4, 69], [40.4, 73], [42.4, 68], [44.4, 66]].forEach(([t, m]) => add(t, pluck(m, 1.8, .14, .35), 1, 0, .5));
glide(35.6, 43.0, 42, 54, .05); // 「从内存读一遍」的条慢慢长
add(41.0, boom(.25), 1, 0, .3); add(41.0, bell(61, 1.8, .07, 1.4, 1.2), 1, 0, .5);
add(45.9, whoosh(.5, .16), 1, 0, .2);

// ===== F 拼车 46.4–54.8：转 E 大调，全编制；每张卡亮一记钟片
const F = [['E', 46.4, 48.4], ['B', 48.4, 50.4], ['Csm', 50.4, 52.4], ['Aadd9', 52.4, 54.8]];
for (const [c, a, b] of F) chordBlock(a, b - a, c, { padAmp: .05, arp: 1, arpRate: .25, pluckAmp: .12, bright: .6 });
for (let t = 46.4; t < 54.4; t += .5) { add(t, kick(.34), 1, 0, .02); add(t + .25, hat(.05), 1, -.2, .05); }
add(46.4, boom(.28), 1, 0, .3);
[76, 80, 83, 85, 88, 92].forEach((m, i) => add(48.6 + i * .05 + i * .12, bell(m, 1.4, .05), 1, (i % 2 ? .5 : -.5), .4));
add(54.35, whoosh(.45, .2), 1, 0, .2);

// ===== G 结尾 54.8–58.6：回到 D，反写标题时一记钟片
chordBlock(54.8, 3.8, 'Dmaj9', { padAmp: .055, bassAmp: .18 });
add(54.8, boom(.25), 1, 0, .3);
[55.3, 55.42, 55.55, 55.66, 55.8, 55.92, 56.05, 56.2, 56.33, 56.45, 56.6].forEach((t, i) => add(t, tick(2600 + (i % 3) * 300, .03, .015), 1, .3, .1));
add(55.7, bell(86, 2.6, .08), 1, 0, .6); add(55.7, bell(78, 2.6, .06), 1, 0, .6);

// ---------- 混响（Schroeder）----------
function reverb(x) {
  const out = new Float32Array(N), combs = [1557, 1617, 1491, 1422].map(d => ({ d, b: new Float32Array(d), k: 0, lp: 0 }));
  for (let i = 0; i < N; i++) { let s = 0; for (const c of combs) { const y = c.b[c.k]; c.lp = y * .7 + c.lp * .3; c.b[c.k] = x[i] + c.lp * .8; c.k = (c.k + 1) % c.d; s += y; } out[i] = s / 4; }
  for (const d of [225, 556]) { const b = new Float32Array(d); let k = 0; for (let i = 0; i < N; i++) { const bv = b[k], y = -out[i] + bv; b[k] = out[i] + bv * .5; out[i] = y; k = (k + 1) % d; } }
  return out;
}
const rv = reverb(RV);
for (let i = 0; i < N; i++) { L[i] += rv[i] * .8; R[i] += rv[(i + 331) % N] * .8; }
// 揭晓前停半拍：33.15–33.4 真静音（前后 10 ms 渐变）
{ const a = Math.round(33.15 * SR), b = Math.round(33.4 * SR), f = Math.round(.01 * SR);
  for (let i = a - f; i < b + f; i++) { const g = i < a ? (a - i) / f : i >= b ? (i - b) / f : 0; L[i] *= g; R[i] *= g; } }
// 结尾淡出
for (let i = Math.round(57.4 * SR); i < N; i++) { const g = Math.max(0, (N - i) / (N - 57.4 * SR)); L[i] *= g; R[i] *= g; }
// 峰值归一 + 软限幅
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const g = .89 / pk;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(Math.tanh(L[i] * g) * 32000), 44 + i * 4); buf.writeInt16LE(Math.round(Math.tanh(R[i] * g) * 32000), 46 + i * 4); }
fs.writeFileSync(process.argv[2] || 'out/score_raw.wav', buf);
console.log('wrote', process.argv[2], 'peak', pk.toFixed(3));
