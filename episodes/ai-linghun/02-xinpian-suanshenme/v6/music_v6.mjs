// V6「芯片在算什么」配乐：代码合成，120 BPM（1 拍 = 0.5 秒），时间点跟 scene.js 的时间轴对齐。
// 用法：node music/score.mjs out/score_raw.wav   （之后用 ffmpeg loudnorm 统一到 -14 LUFS）
import fs from 'fs';
const SR = 44100, DUR = 53.1, N = Math.ceil(SR * DUR);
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


function rain(t0, t1, amp = .05, dens = 60, f0 = 2400) { // 数据雨：很多细小的「嗒」= 搬运
  let k = 0; for (let t = t0; t < t1; t += 1 / dens) { const j = (hash01(k++) - .5) / dens; const fade = Math.min(1, (t - t0) / .3, (t1 - t) / .2);
    add(t + j, tick(f0 + hash01(k * 3) * 1400, amp * fade * (.5 + .5 * hash01(k * 7)), .008), 1, (hash01(k * 5) - .5) * 1.4, .15); }
}
function hash01(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function silence(a, b) { SIL.push([a, b]); }
const SIL = [];

// V6.1：场景时间（旧）→ 新时间轴
const WK = [[5.4, 6.8], [8.0, 9.8], [11.0, 13.0], [12.4, 15.0], [15.3, 20.2], [18.5, 24.4]];
function W(o) { if (o <= 6.8) return o - 1.4; for (let i = 0; i < WK.length - 1; i++) if (o < WK[i + 1][1]) return WK[i][0] + (WK[i + 1][0] - WK[i][0]) * (o - WK[i][1]) / (WK[i + 1][1] - WK[i][1]); return o - 5.9; }
const cb = (c, a, b, o) => chordBlock(W(a), W(b) - W(a), c, o);
const at = (o, buf, g, pan, send) => add(W(o), buf, g, pan, send);
function loopN(o0, o1, step, fn) { for (let t = W(o0); t < W(o1); t += step) fn(t); }

// ===== 开场 0–1.6：手机卡在「空气｜」；1.6 穿进芯片
chordBlock(0, 1.7, 'Dmaj9', { padAmp: .05, bassAmp: .12 });
for (let t = .1; t < 1.5; t += .33) add(t, tick(2600, .03, .015), 1, .3, .1);   // 光标一闪一闪
add(0.0, bell(81, 1.6, .06), 1, -.2, .5);
add(1.15, whoosh(.45, .24), 1, 0, .2); add(1.6, boom(.28), 1, 0, .3);
// 1.6–3.8：搬（数据雨 + 低音爬升 + 滴答）；3.8–4.0 真静音；4.0 一闪
chordBlock(1.6, 2.2, 'Fsm', { padAmp: .045, bassAmp: .2 });
rain(1.65, 3.8, .035, 70); glide(1.65, 3.8, 37, 47, .055);
for (let t = 1.8; t < 3.75; t += .5) add(t, tick(1250, .055, .02), 1, 0, .15);
silence(3.8, 4.0);
[81, 85, 88, 93].forEach((m) => add(4.0, bell(m, 2.0, .07, 1.4, 1.4), 1, 0, .6)); add(4.0, tick(3200, .12, .01), 1, 0, .3);
chordBlock(4.0, 1.4, 'Bm7', { padAmp: .045, bassAmp: .14 });
add(4.95, whoosh(.45, .22), 1, 0, .2); add(5.4, boom(.26), 1, 0, .3);

const cb_d = (a, d, c, o) => chordBlock(W(a), W(a + d) - W(a), c, o);
// ===== B 乘加 6.8–15.0：Bm–G–D–A 拨弦
const B = [['Bm7', 6.8, 8.8], ['Gmaj7', 8.8, 10.8], ['D', 10.8, 12.8], ['A6', 12.8, 15.0]];
for (const [c, a, b] of B) cb(c, a, b, { padAmp: .04, arp: 1, arpRate: .25, pluckAmp: .1 });
for (let k = 0; k < 8; k++) at(6.85 + k * .05, tick(1500 + k * 120, .05, .02), 1, (k - 3.5) * .2, .2); // 数字牌飞出
at(9.5, whoosh(.9, .12, false), 1, 0, .2);                          // 整排向后倒下
at(10.9, tick(700, .16, .05), 1, 0, .2); at(10.92, bell(86, 1.0, .07, 2, 1.2), 1, 0, .4);   // 第一次：落下「嗒」+ 积「叮」
at(11.0, whoosh(.7, .07), 1, .3, .1); at(11.7, tick(1200, .09, .03), 1, .3, .2);              // 积滑进累加槽
const SC = [74, 76, 78, 81, 83, 86, 88];
for (let k = 1; k < 8; k++) at(11.88 + (k - 1) * .16, tick(1300 + k * 90, .07, .02), 1, (k % 2 ? .3 : -.3), .15);
for (let r = 1; r < 8; r++) at(13.1 + (r - 1) * .25 + .12, bell(SC[r - 1], .6, .05, 2, 1.2), 1, (r % 2 ? .35 : -.35), .25);

// ===== C 规模 / 一层层 / 打分 15.0–24.4：底鼓 + 反拍
const C = [['D', 15.0, 17.0], ['A', 17.0, 19.0], ['Bm', 19.0, 20.2], ['G', 20.2, 22.2], ['D', 22.2, 24.4]];
for (const [c, a, b] of C) cb(c, a, b, { padAmp: .045, arp: 1, arpRate: .25, pluckAmp: .1, bright: .6 });
for (let t = W(15.0); t < W(24.2); t += .5) { add(t, kick(.3), 1, 0, .02); add(t + .25, hat(.04), 1, .25, .05); }
[86, 90, 93, 98].forEach((m, i) => at(16.6 + i * .12, bell(m, 1.4, .045), 1, (i - 1.5) * .4, .5)); // 整片并行
for (let k = 0; k < 32; k++) { const lt_ = 15.0 + 2.7 + 2.3 * (1 - Math.pow(1 - k / 31, 1.7)); at(lt_, tick(900 + k * 45, .045, .02), 1, (k % 2 ? .25 : -.25), .15); } // 一层一层
[1.6, 1.78, 1.98, 2.2, 2.46, 2.76, 3.1, 3.5, 3.95].forEach((h, i) => at(20.2 + h, tick(1200 + (i % 2) * 400, .07, .03), 1, (i % 2 ? .3 : -.3), .2));
at(24.15, bell(86, 1.6, .08), 1, 0, .5); at(24.15, bell(81, 1.6, .06), 1, 0, .5);
// ===== 落进 HBM 24.4–26.4：下行钟片
[93, 90, 88, 86, 83, 81, 78, 74, 71, 69].forEach((m, i) => at(24.5 + i * .14, bell(m, 1.0, .04), 1, (i % 2 ? .4 : -.4), .45));
at(24.4, whoosh(1.2, .1, false), 1, 0, .3); at(25.9, boom(.22), 1, 0, .3);
// ===== D 芯片 26.4–29.6：安静的铺底
cb_d(24.4, 2.0, 'Gmaj7', { padAmp: .045, bassAmp: .14 });
cb_d(26.4, 3.2, 'Dmaj7', { padAmp: .05, bassAmp: .16 });
at(26.9, bell(78, 1.6, .05), 1, -.3, .5); at(27.6, bell(81, 1.6, .05), 1, .3, .5);

// ===== E 慢放 29.6–40.6：F# 小调；搬 = 数据雨 + 低音爬升 + 时钟；「一闪」前真静音
cb_d(29.6, 2.2, 'Fsm', { padAmp: .045, bassAmp: .2 });
cb_d(31.8, 4.45, 'Fsm', { padAmp: .04, bassAmp: .22 });
rain(W(31.8), W(36.25), .035, 70);
glide(W(31.8), W(36.25), 37, 49, .055);
for (let t = W(31.8); t < W(36.2); t += .5) add(t, tick(Math.round((t - 31.8) / .5) % 2 ? 1100 : 1400, .06, .02), 1, Math.round((t - 31.8) / .5) % 2 ? .4 : -.4, .15);
silence(W(36.25), W(36.45));
[81, 85, 88, 93].forEach((m) => at(36.45, bell(m, 2.2, .07, 1.4, 1.4), 1, 0, .6)); // 算：一闪
at(36.45, tick(3200, .12, .01), 1, 0, .3);
cb_d(36.5, 4.1, 'Dmaj7', { padAmp: .045, bassAmp: .16 });
for (let t = W(37.0); t < W(40.5); t += 1.0) add(t, tick(1250, .045, .03), 1, 0, .2);   // 等：慢滴答
rain(W(38.4), W(40.6), .02, 40, 2000);

// ===== F 批处理 40.6–50.6：E 大调全编制
const F = [['E', 40.6, 42.6], ['B', 42.6, 44.6], ['Csm', 44.6, 46.7], ['Aadd9', 46.7, 48.6], ['E', 48.6, 50.6]];
for (const [c, a, b] of F) cb(c, a, b, { padAmp: .045, arp: 1, arpRate: .25, pluckAmp: .1, bright: .6 });
[76, 80, 83, 85, 88, 92, 95, 97].forEach((m, i) => at(40.9 + i * .08, bell(m, 1.0, .035), 1, (i % 2 ? .5 : -.5), .4));  // 提问卡浮起
for (let t = W(42.2); t < W(46.6); t += .5) { add(t, kick(.3), 1, 0, .02); add(t + .25, hat(.045), 1, -.2, .05); }
rain(W(42.2), W(46.7), .03, 70);
for (let t = W(42.2); t < W(46.6); t += .5) add(t + .12, tick(1400, .04, .02), 1, .4, .1);
silence(W(46.5), W(46.7));
[64, 68, 71, 76, 80, 83, 88, 92].forEach((m, i) => at(46.7 + i * .04, bell(m, 2.0, .06), 1, (i - 3.5) * .2, .5)); // 32 人一起算：扇形散开
at(46.7, boom(.24), 1, 0, .3);
for (let i = 0; i < 8; i++) at(47.23 + i * .05, tick(2200 + i * 150, .05, .015), 1, (i % 2 ? .5 : -.5), .2); // 每张卡吐出下一个 token
at(48.1, tick(900, .1, .04), 1, -.3, .3);                                           // 拼在一起：1 趟
for (let i = 0; i < 32; i++) at(48.9 + i * 1.4 / 32, tick(1000 + (i % 4) * 120, .05, .015), 1, .3, .1); // 不拼：32 趟

// ===== G 结尾 50.6–59.0
cb_d(50.6, 2.0, 'Aadd9', { padAmp: .05, arp: 1, arpRate: .25, pluckAmp: .1 });
cb_d(52.6, 1.8, 'A', { padAmp: .05, arp: 1, arpRate: .25, pluckAmp: .1 });
for (let t = W(50.6); t < W(54.0); t += .5) add(t, kick(.26), 1, 0, .02);
rain(W(50.6), W(54.2), .018, 40);
at(54.0, whoosh(.4, .2), 1, 0, .2);
cb_d(54.4, 4.6, 'Dmaj9', { padAmp: .055, bassAmp: .18 });
at(54.4, boom(.25), 1, 0, .3);
for (let i = 0; i < 12; i++) at(54.95 + i * .11, tick(2600 + (i % 3) * 300, .03, .015), 1, .3, .1);
at(55.3, bell(86, 2.6, .08), 1, 0, .6); at(55.3, bell(78, 2.6, .06), 1, 0, .6);

// ---------- 混响（Schroeder）----------
function reverb(x) {
  const out = new Float32Array(N), combs = [1557, 1617, 1491, 1422].map(d => ({ d, b: new Float32Array(d), k: 0, lp: 0 }));
  for (let i = 0; i < N; i++) { let s = 0; for (const c of combs) { const y = c.b[c.k]; c.lp = y * .7 + c.lp * .3; c.b[c.k] = x[i] + c.lp * .8; c.k = (c.k + 1) % c.d; s += y; } out[i] = s / 4; }
  for (const d of [225, 556]) { const b = new Float32Array(d); let k = 0; for (let i = 0; i < N; i++) { const bv = b[k], y = -out[i] + bv; b[k] = out[i] + bv * .5; out[i] = y; k = (k + 1) % d; } }
  return out;
}
const rv = reverb(RV);
for (let i = 0; i < N; i++) { L[i] += rv[i] * .8; R[i] += rv[(i + 331) % N] * .8; }
// 揭晓前停半拍：真静音（前后 10 ms 渐变）
for (const [sa, sb] of SIL) { const a = Math.round(sa * SR), b = Math.round(sb * SR), f = Math.round(.01 * SR);
  for (let i = a - f; i < b + f; i++) { const g = i < a ? (a - i) / f : i >= b ? (i - b) / f : 0; L[i] *= g; R[i] *= g; } }
// 结尾淡出
for (let i = Math.round(51.9 * SR); i < N; i++) { const g = Math.max(0, (N - i) / (N - 51.9 * SR)); L[i] *= g; R[i] *= g; }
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
