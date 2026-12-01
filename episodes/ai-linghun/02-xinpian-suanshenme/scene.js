// AI 思考的时候，芯片到底在算什么？ —— three.js 场景 + 时间轴
// 确定性渲染：window.setTime(t) 设置画面，render.mjs 逐帧截图。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920;
const FONT = '"Noto Sans CJK SC","Noto Sans CJK",sans-serif';
const NUMFONT = '"Inter","Noto Sans CJK SC",sans-serif';

// ---------- 色板 ----------
const COL = {
  gold: new THREE.Color('#ffb931'),
  goldHot: new THREE.Color('#ffd879'),
  slate: new THREE.Color('#2c3b72'),
  slateHi: new THREE.Color('#4a5fb0'),
  coral: new THREE.Color('#ff6f55'),
};

// ---------- 工具 ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const ease = (u) => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { canvas: c, ctx: g, draw }; return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ---------- 渲染器 ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

// 背景：深靛到紫的竖向渐变（不是黑色虚空）
scene.background = canvasTex(64, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#141a52'); gr.addColorStop(.45, '#262a7a');
  gr.addColorStop(.62, '#3a2f86'); gr.addColorStop(1, '#141c4a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog('#2a2c78', 120, 520);

const camera = new THREE.PerspectiveCamera(36, W / H, 0.5, 2000);

// 灯光：暖主光 + 紫蓝轮廓光
scene.add(new THREE.HemisphereLight('#9fb0ff', '#1a1440', 0.9));
const key = new THREE.DirectionalLight('#fff1dc', 2.2); key.position.set(40, 90, 60); scene.add(key);
const rimA = new THREE.DirectionalLight('#8c6bff', 2.4); rimA.position.set(-80, 40, -60); scene.add(rimA);
const rimB = new THREE.DirectionalLight('#5aa0ff', 1.4); rimB.position.set(90, 20, -40); scene.add(rimB);

// ---------- 地面：延伸到远处的电路板 ----------
const floorTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#1a2160'; g.fillRect(0, 0, w, h);
  g.lineCap = 'round';
  for (let i = 0; i < 140; i++) {
    const x = hash(i) * w, y = hash(i + 9) * h, L = 60 + hash(i + 3) * 260;
    const horiz = hash(i + 5) > .5;
    g.strokeStyle = `rgba(120,140,255,${0.10 + hash(i + 7) * 0.16})`;
    g.lineWidth = 2 + hash(i + 2) * 4;
    g.beginPath(); g.moveTo(x, y);
    const mx = horiz ? x + L : x, my = horiz ? y : y + L;
    g.lineTo(mx, my); g.lineTo(mx + 30, my + 30); g.stroke();
    g.fillStyle = 'rgba(160,170,255,.25)'; g.beginPath(); g.arc(mx + 30, my + 30, 5, 0, 7); g.fill();
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(10, 10);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: .42, metalness: .35, color: '#c9d0ff' }));
floor.rotation.x = -Math.PI / 2; floor.position.set(150, -0.02, 0); scene.add(floor);

// 远处的光点（被景深虚化成光斑）
const bokeh = new THREE.Group(); scene.add(bokeh);
{
  const cols = ['#7f6bff', '#4f7dff', '#ff9e5a', '#c46bff', '#6f8bff'];
  for (let i = 0; i < 160; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.4 + hash(i + 40) * 2.2, 12, 10),
      new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: .55 + hash(i) * .4, fog: false }));
    m.position.set(-60 + hash(i + 1) * 420, 4 + hash(i + 2) * 90, -140 - hash(i + 3) * 260);
    m.userData.ph = hash(i + 4) * 6.28; m.userData.base = .18 + hash(i) * .3; bokeh.add(m);
  }
}

// =====================================================================
// 1. 手机（实物开场）
// =====================================================================
const ANSWER = '因为阳光里的蓝光波长短，更容易被空气散射，所以天空看起来是蓝色的。';
const IDX_QI = ANSWER.indexOf('气'); // 「空气」的「气」：最新吐出的字
const phone = new THREE.Group(); scene.add(phone);
const PH = { w: 7.4, h: 15.6, d: 0.82 };
{
  const body = new THREE.Mesh(new RoundedBoxGeometry(PH.w, PH.h, PH.d, 6, 1.0),
    new THREE.MeshStandardMaterial({ color: '#8d93a8', metalness: .9, roughness: .28 }));
  phone.add(body);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(PH.w - .18, PH.h - .18, .06, 6, .92),
    new THREE.MeshStandardMaterial({ color: '#05060c', metalness: .2, roughness: .08 }));
  glass.position.z = PH.d / 2; phone.add(glass);
  const cam = new THREE.Mesh(new RoundedBoxGeometry(3.1, 3.1, .5, 4, .6),
    new THREE.MeshStandardMaterial({ color: '#6f7488', metalness: .9, roughness: .3 }));
  cam.position.set(-1.7, 5.6, -PH.d / 2 - .15); phone.add(cam);
}
const SCR = { w: 720, h: 1530 };
let screenState = { n: IDX_QI + 1, glow: 1, lift: 0, cursor: 1 };
const screenTex = canvasTex(SCR.w, SCR.h, () => { });
function drawScreen(st) {
  const g = screenTex.userData.ctx, w = SCR.w, h = SCR.h;
  g.clearRect(0, 0, w, h);
  g.save(); rr(g, 0, 0, w, h, 78); g.clip();
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#111427'); bg.addColorStop(1, '#0b0d1c');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // 状态栏 + 标题
  g.fillStyle = '#e8ebff'; g.font = `600 30px ${NUMFONT}`; g.fillText('9:41', 64, 66);
  g.fillStyle = '#20243f'; rr(g, w / 2 - 95, 30, 190, 52, 26); g.fill();
  g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#ffffff';
  g.fillText('AI 助手', w / 2, 168); g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 200, w, 2);
  // 用户气泡
  const q = '天空为什么是蓝色的？';
  g.font = `500 40px ${FONT}`; const qw = g.measureText(q).width;
  const gb = g.createLinearGradient(w - qw - 120, 0, w, 0); gb.addColorStop(0, '#5b5cf0'); gb.addColorStop(1, '#7b54e8');
  g.fillStyle = gb; rr(g, w - qw - 104, 250, qw + 64, 92, 40); g.fill();
  g.fillStyle = '#fff'; g.fillText(q, w - qw - 72, 310);
  // AI 头像
  const av = g.createRadialGradient(80, 420, 4, 80, 420, 34); av.addColorStop(0, '#ffd56b'); av.addColorStop(1, '#ff8a3d');
  g.fillStyle = av; g.beginPath(); g.arc(80, 420, 30, 0, 7); g.fill();
  // 回答：逐字排版
  g.font = `500 56px ${FONT}`;
  const x0 = 60, maxW = w - 110, lh = 86; let x = x0, y = 540;
  const n = Math.min(st.n, ANSWER.length);
  let last = null;
  for (let i = 0; i < n; i++) {
    const ch = ANSWER[i], cw = g.measureText(ch).width;
    if (x + cw > x0 + maxW && !'，。、？！：；）'.includes(ch)) { x = x0; y += lh; }
    const isLast = i === n - 1;
    if (isLast) last = { x, y, cw, ch };
    if (!(isLast && st.lift > 0.02)) {
      g.fillStyle = isLast && st.glow > 0 ? '#ffffff' : '#dfe3f5';
      g.fillText(ch, x, y);
    }
    x += cw;
  }
  if (last && st.glow > 0 && st.lift <= 0.02) {
    g.save(); g.shadowColor = '#ffb931'; g.shadowBlur = 36 * st.glow;
    g.fillStyle = `rgba(255,196,73,${st.glow})`; g.fillText(last.ch, last.x, last.y);
    g.fillText(last.ch, last.x, last.y); g.restore();
  }
  if (last && st.lift > 0.02) { // 被拿走的字留下一个淡框
    g.strokeStyle = `rgba(255,196,73,${.5 * (1 - st.lift * .5)})`; g.lineWidth = 3;
    rr(g, last.x - 6, last.y - 54, last.cw + 12, 72, 10); g.stroke();
  }
  if (st.cursor > 0 && last) {
    g.fillStyle = `rgba(255,196,73,${st.cursor})`; g.fillRect(last.x + last.cw + 6, last.y - 40, 5, 50);
  }
  // 输入框
  g.fillStyle = '#1b1f38'; rr(g, 40, h - 150, w - 80, 96, 48); g.fill();
  g.fillStyle = '#6c7299'; g.font = `400 34px ${FONT}`; g.fillText('有问题，尽管问', 90, h - 90);
  g.restore();
  screenTex.needsUpdate = true;
  return last;
}
const screen = new THREE.Mesh(new THREE.PlaneGeometry(PH.w - .5, (PH.w - .5) * SCR.h / SCR.w),
  new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, toneMapped: false }));
screen.position.z = PH.d / 2 + .04; phone.add(screen);
phone.position.set(0, PH.h / 2 + .3, 0);
// 手机下方的反光底座光晕
{
  const halo = new THREE.Mesh(new THREE.CircleGeometry(9, 48),
    new THREE.MeshBasicMaterial({ color: '#6b5cff', transparent: true, opacity: .22 }));
  halo.rotation.x = -Math.PI / 2; halo.position.set(0, .02, 0); scene.add(halo);
}
// 浮起的那个字（3D 小牌）
const liftTex = canvasTex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.font = `700 200px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ffb931'; g.shadowBlur = 30; g.fillStyle = '#ffd36a'; g.fillText('气', w / 2, h / 2 + 8);
});
const liftChar = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2),
  new THREE.MeshBasicMaterial({ map: liftTex, transparent: true, toneMapped: false, depthWrite: false }));
scene.add(liftChar);

// =====================================================================
// 2. 数字墙：向量 × 参数矩阵（乘了再加）
// =====================================================================
const WALL = new THREE.Group(); WALL.position.set(80, 0, 0); scene.add(WALL);
const NC = 7, NR = 12, TW = 2.3, TH = 1.25, GAP = .32;
const wallX0 = -((NC - 1) * (TW + GAP)) / 2, wallTop = 25;
function numTile(text, opts = {}) {
  let cur = text;
  const tex = canvasTex(256, 140, (g, w, h) => {
    text = cur; g.clearRect(0, 0, w, h);
    g.fillStyle = opts.bg || '#1d2766'; rr(g, 4, 4, w - 8, h - 8, 22); g.fill();
    g.strokeStyle = opts.edge || 'rgba(150,170,255,.55)'; g.lineWidth = 5; rr(g, 4, 4, w - 8, h - 8, 22); g.stroke();
    g.fillStyle = opts.fg || '#e6eaff'; g.font = `700 70px ${NUMFONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .5, metalness: .1,
    emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: .55 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(TW, TH, .22), [
    new THREE.MeshStandardMaterial({ color: '#28336f' }), new THREE.MeshStandardMaterial({ color: '#28336f' }),
    new THREE.MeshStandardMaterial({ color: '#28336f' }), new THREE.MeshStandardMaterial({ color: '#28336f' }),
    mat, new THREE.MeshStandardMaterial({ color: '#28336f' })]);
  m.userData.face = mat;
  m.userData.setText = (t) => { if (t === cur) return; cur = t; const u = tex.userData; u.draw(u.ctx, 256, 140); tex.needsUpdate = true; };
  return m;
}
// react-bits DecryptedText 的做法改成按时间驱动：先乱码，再从左到右逐个定格（固定种子，每 50 ms 换一次乱码）
function decrypt(final, t, tReveal, id) {
  if (t < 0) return '气';
  const step = Math.floor(t / .05);
  return Array.from(final).map((ch, j) => {
    if (t >= tReveal + j * .07) return ch;
    if (!/[0-9]/.test(ch)) return ch; // 只乱跳数字位，保留小数点和负号，读起来仍像数
    return String(Math.floor(hash(step * 7.13 + j * 3.1 + id * 11.7) * 10));
  }).join('');
}
const fmt = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
const VEC = [], WM = [], OUT = [];
const vecVals = [0.40, -0.87, 0.12, 0.65, -0.31, 0.93, -0.05];
const wVals = []; for (let r = 0; r < NR; r++) { wVals.push([]); for (let c = 0; c < NC; c++) wVals[r].push(Math.round((hash(r * 13 + c * 7 + 1) * 2 - 1) * 100) / 100); }
wVals[0][0] = 0.82;
for (let c = 0; c < NC; c++) {
  const t = numTile(fmt(vecVals[c]), { bg: '#6b4a10', edge: 'rgba(255,200,90,.95)', fg: '#fff2cf' });
  t.userData.face.emissiveIntensity = .9; WALL.add(t); VEC.push(t);
}
for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
  const t = numTile(fmt(wVals[r][c])); t.position.set(wallX0 + c * (TW + GAP), wallTop - r * (TH + GAP), 0);
  WALL.add(t); WM.push(t);
}
const outVals = wVals.map(row => row.reduce((s, w, c) => s + w * vecVals[c], 0));
for (let r = 0; r < NR; r++) {
  const t = numTile(fmt(outVals[r]), { bg: '#6b4a10', edge: 'rgba(255,200,90,.95)', fg: '#fff2cf' });
  t.position.set(wallX0 + NC * (TW + GAP) + 1.6, wallTop - r * (TH + GAP), 0); WALL.add(t); OUT.push(t);
}
// 行扫描的金色光条
const rowBeam = new THREE.Mesh(new THREE.BoxGeometry(NC * (TW + GAP) + 2.2, .14, .14),
  new THREE.MeshBasicMaterial({ color: '#ffc449', toneMapped: false }));
WALL.add(rowBeam);
const sumArrow = new THREE.Mesh(new THREE.ConeGeometry(.35, .9, 16),
  new THREE.MeshBasicMaterial({ color: '#ffd879', toneMapped: false }));
sumArrow.rotation.z = -Math.PI / 2; WALL.add(sumArrow);
// 墙后的更多层（暗示一层层）
for (let k = 1; k <= 5; k++) {
  const ghost = new THREE.Mesh(new THREE.PlaneGeometry(NC * (TW + GAP) + 4, NR * (TH + GAP) + 3),
    new THREE.MeshBasicMaterial({ color: '#4b56c8', transparent: true, opacity: .16 - k * .02, depthWrite: false }));
  ghost.position.set(1, wallTop - (NR - 1) * (TH + GAP) / 2, -k * 4.5); WALL.add(ghost);
}

// =====================================================================
// 3. 芯片封装：计算芯片 + 6 个 HBM 位置（硅中介层上）
// =====================================================================
const CHIP = new THREE.Group(); CHIP.position.set(200, 0, 0); scene.add(CHIP);
const SUB = { x: 64, z: 84, h: 2.2 }, INT = { x: 36, z: 62, h: .6 }, DIE = { x: 28, z: 24, h: 2.4 };
const HBM = { x: 8.6, z: 11, h: 2.4 };
const HBM_OFF = 2; // 第 6 个位置不启用（H100 SXM5：6 个位置 5 个启用）
const zSub = SUB.h, zInt = zSub + INT.h, zDie = zInt + DIE.h;
{
  const subTex = canvasTex(512, 672, (g, w, h) => {
    g.fillStyle = '#1d3a33'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(220,190,110,${.05 + hash(i) * .12})`; g.fillRect(hash(i + 1) * w, hash(i + 2) * h, 3, 3); }
  });
  const sub = new THREE.Mesh(new RoundedBoxGeometry(SUB.x, SUB.h, SUB.z, 3, .5),
    new THREE.MeshStandardMaterial({ map: subTex, roughness: .55, metalness: .25 }));
  sub.position.y = SUB.h / 2; CHIP.add(sub);
  // 基板上的小电容（金色端头）
  for (let i = 0; i < 46; i++) {
    const side = i % 4, k = Math.floor(i / 4);
    const along = -26 + (k % 12) * 4.7;
    let x, z;
    if (side === 0) { x = along * .9; z = SUB.z / 2 - 4; } else if (side === 1) { x = along * .9; z = -SUB.z / 2 + 4; }
    else if (side === 2) { x = SUB.x / 2 - 4; z = along * 1.25; } else { x = -SUB.x / 2 + 4; z = along * 1.25; }
    if (Math.abs(x) < INT.x / 2 + 2 && Math.abs(z) < INT.z / 2 + 2) continue;
    const cap = new THREE.Group();
    const bodyC = new THREE.Mesh(new THREE.BoxGeometry(1.6, .7, .8), new THREE.MeshStandardMaterial({ color: '#7a6a55', roughness: .6 }));
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(.35, .74, .84), new THREE.MeshStandardMaterial({ color: '#d9c08a', metalness: .9, roughness: .3 }));
    const e2 = e1.clone(); e1.position.x = -.8; e2.position.x = .8; cap.add(bodyC, e1, e2);
    cap.position.set(x, SUB.h + .35, z); if (side > 1) cap.rotation.y = Math.PI / 2; CHIP.add(cap);
  }
  const inter = new THREE.Mesh(new THREE.BoxGeometry(INT.x, INT.h, INT.z),
    new THREE.MeshStandardMaterial({ color: '#6b6f8f', metalness: .7, roughness: .22 }));
  inter.position.y = zSub + INT.h / 2; CHIP.add(inter);
}
// HBM 堆叠：8 层 DRAM + 底层逻辑，和计算芯片一样高（厚度示意）
const hbmNumTex = canvasTex(256, 330, (g, w, h) => {
  g.fillStyle = '#2b3266'; g.fillRect(0, 0, w, h);
  g.font = `600 17px ${NUMFONT}`; g.textAlign = 'center';
  for (let r = 0; r < 16; r++) for (let c = 0; c < 5; c++) {
    const v = (hash(r * 9 + c * 5 + 3) * 2 - 1); g.fillStyle = `rgba(255,214,120,${.55 + .4 * hash(r + c * 3)})`;
    g.fillText((v < 0 ? '−' : '') + Math.abs(v).toFixed(2), 26 + c * 51, 22 + r * 20);
  }
});
const HBMS = [];
const hbmPos = [];
for (const sz of [-1, 1]) for (const ix of [-1, 0, 1]) hbmPos.push([ix * (HBM.x + .9), sz * (DIE.z / 2 + .9 + HBM.z / 2)]);
for (const [x, z] of hbmPos) {
  const g = new THREE.Group(); g.position.set(x, zInt, z);
  const nL = 9;
  for (let l = 0; l < nL; l++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(HBM.x, HBM.h / nL * .78, HBM.z),
      new THREE.MeshStandardMaterial({ color: l === 0 ? '#2a2d48' : '#3a4170', metalness: .75, roughness: .22,
        emissive: new THREE.Color('#ffb931'), emissiveIntensity: 0 }));
    slab.userData.layer = true;
    slab.position.y = (l + .5) * HBM.h / nL; g.add(slab);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(HBM.x, .04, HBM.z),
    new THREE.MeshStandardMaterial({ color: '#4a5288', metalness: .8, roughness: .2, map: hbmNumTex,
      emissive: new THREE.Color('#ffffff'), emissiveMap: hbmNumTex, emissiveIntensity: 0 }));
  top.position.y = HBM.h; g.add(top); g.userData.top = top;
  CHIP.add(g); HBMS.push(g);
}
// 计算芯片：透视示意，里面 132 个格子（对应 132 个 SM）
const dieGroup = new THREE.Group(); dieGroup.position.y = zInt; CHIP.add(dieGroup);
const dieShell = new THREE.Mesh(new THREE.BoxGeometry(DIE.x, DIE.h, DIE.z),
  new THREE.MeshPhysicalMaterial({ color: '#2a2f55', metalness: .3, roughness: .12, transparent: true, opacity: .28,
    clearcoat: 1, clearcoatRoughness: .05, depthWrite: false }));
dieShell.position.y = DIE.h / 2; dieGroup.add(dieShell);
const dieBase = new THREE.Mesh(new THREE.BoxGeometry(DIE.x - .2, .2, DIE.z - .2), new THREE.MeshStandardMaterial({ color: '#141836', roughness: .5 }));
dieBase.position.y = .1; dieGroup.add(dieBase);
const SM = []; const SMC = 12, SMR = 11;
{
  const cw = (DIE.x - 2.2) / SMC, ch = (DIE.z - 3.4) / SMR;
  const geo = new RoundedBoxGeometry(cw * .82, .42, ch * .8, 2, .08);
  for (let r = 0; r < SMR; r++) for (let c = 0; c < SMC; c++) {
    const mat = new THREE.MeshStandardMaterial({ color: '#33407a', metalness: .4, roughness: .35, emissive: COL.gold.clone(), emissiveIntensity: 0 });
    const m = new THREE.Mesh(geo, mat);
    const zz = -DIE.z / 2 + 1.7 + (r + .5) * ch + (r >= SMR / 2 ? .5 : -.5) * 0; // 中间留 L2 带
    m.position.set(-DIE.x / 2 + 1.1 + (c + .5) * cw, DIE.h * .55, zz + (r > 4 ? 1.0 : 0) - .5);
    m.userData = { r, c, ph: hash(r * 31 + c) }; dieGroup.add(m); SM.push(m);
  }
  const l2 = new THREE.Mesh(new THREE.BoxGeometry(DIE.x - 2.4, .3, .9),
    new THREE.MeshStandardMaterial({ color: '#5a4fb0', metalness: .5, roughness: .3, emissive: new THREE.Color('#6b5cff'), emissiveIntensity: .25 }));
  l2.position.set(0, DIE.h * .5, -DIE.z / 2 + 1.7 + 5 * ch + .5 - .5 + ch * .1); dieGroup.add(l2);
}
// 数据流：HBM → 计算芯片（金色光粒，走在中介层表面，示意）
const FLOW_N = 900; let flowScale = 1;
const flowGeo = new THREE.SphereGeometry(.14, 6, 5);
const flow = new THREE.InstancedMesh(flowGeo, new THREE.MeshBasicMaterial({ color: '#ffc449', toneMapped: false }), FLOW_N);
CHIP.add(flow);
const flowSeed = [...Array(FLOW_N)].map((_, i) => ({ h: i % 6, lane: hash(i + 5) * 2 - 1, ph: hash(i * 3 + 1), sp: .8 + hash(i + 77) * .4 }));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function setFlow(t, density, speed, toCards = 0) {
  let k = 0;
  for (let i = 0; i < FLOW_N; i++) {
    const s = flowSeed[i];
    if (s.ph > density) { _s.set(0, 0, 0); _m.compose(_p.set(0, -10, 0), _q, _s); flow.setMatrixAt(i, _m); continue; }
    if (s.h === HBM_OFF) { _s.set(0, 0, 0); _m.compose(_p.set(0, -10, 0), _q, _s); flow.setMatrixAt(i, _m); continue; }
    const [hx, hz] = hbmPos[s.h];
    const u = ((t * speed * s.sp + s.ph * 7.3) % 1 + 1) % 1;
    const sx = hx + s.lane * HBM.x * .4, sz = hz - Math.sign(hz) * (HBM.z / 2 - .5);
    const ex = hx * .7 + s.lane * 3, ez = Math.sign(hz) * (DIE.z / 2 - 3 - hash(i) * 6);
    const y = zInt + DIE.h + .35 + Math.sin(u * Math.PI) * 1.4;
    _p.set(lerp(sx, ex, u), y, lerp(sz, ez, u));
    const sc = (Math.sin(u * Math.PI) * .8 + .25) * flowScale; _s.set(sc, sc, sc * 2.6);
    _q.setFromAxisAngle(v3(1, 0, 0), 0);
    _m.compose(_p, _q, _s); flow.setMatrixAt(i, _m); k++;
  }
  flow.instanceMatrix.needsUpdate = true;
}

// =====================================================================
// 4. 候选词打分
// =====================================================================
const SCORE = new THREE.Group(); SCORE.position.set(330, 0, 0); scene.add(SCORE);
const CANDS = [['散', .62], ['中', .21], ['分', .09], ['吸', .03], ['里', .02]];
const BARS = [];
const pickRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, .22, 10, 48), new THREE.MeshBasicMaterial({ color: '#ffc449', toneMapped: false }));
SCORE.add(pickRing);
const TAIL = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1, 1.1), new THREE.MeshStandardMaterial({ color: '#36418f', emissive: new THREE.Color('#2a3a96'), emissiveIntensity: .3, roughness: .4 }), 220);
SCORE.add(TAIL);
CANDS.forEach(([ch, p], i) => {
  const isWin = i === 0;
  const bar = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1, 3.2, 3, .3),
    new THREE.MeshStandardMaterial({ color: '#5468c9', metalness: .3, roughness: .3, emissive: new THREE.Color('#3d4fb0'), emissiveIntensity: .25 }));
  const x = [0, -3.9, 3.9, -7.8, 7.8][i]; bar.position.set(x, 0, 0); SCORE.add(bar);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => {
    g.font = `700 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e5e9ff'; g.fillText(ch, w / 2, h / 2 + 10);
  }), transparent: true, toneMapped: false, depthWrite: false }));
  SCORE.add(lab);
  BARS.push({ bar, lab, p, x });
});

// =====================================================================
// 5. 拼车：很多人的问题卡片
// =====================================================================
const QS = ['天空为什么是蓝色的？', '番茄炒蛋怎么做？', '帮我写段周报', '猫为什么怕黄瓜？', '把这句翻成英文', '给我起个网名'];
const NEXT = ['散', '先', '本', '猫', 'T', '星'];
const CARDS = [];
QS.forEach((q, i) => {
  const tex = canvasTex(560, 200, () => { });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  m.userData = { tex, q, nx: NEXT[i], i };
  CHIP.add(m); CARDS.push(m);
});
function drawCard(card, lit) {
  const g = card.userData.tex.userData.ctx, w = 560, h = 200;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(18,22,60,.88)'; rr(g, 6, 6, w - 12, h - 12, 36); g.fill();
  g.strokeStyle = lit > .5 ? 'rgba(255,196,73,.95)' : 'rgba(150,165,255,.6)'; g.lineWidth = 5; rr(g, 6, 6, w - 12, h - 12, 36); g.stroke();
  const hue = (card.userData.i * 37) % 360;
  g.fillStyle = `hsl(${hue},70%,62%)`; g.beginPath(); g.arc(62, 70, 30, 0, 7); g.fill();
  g.fillStyle = '#e8ebff'; g.font = `700 44px ${FONT}`; g.fillText(card.userData.q, 108, 86);
  g.fillStyle = 'rgba(220,225,255,.6)'; g.font = `500 42px ${FONT}`; g.fillText('AI：', 40, 162);
  if (lit > 0) { g.save(); g.shadowColor = '#ffb931'; g.shadowBlur = 24; g.fillStyle = `rgba(255,205,100,${lit})`; g.font = `700 52px ${FONT}`; g.fillText(card.userData.nx, 118, 164); g.restore(); }
  card.userData.tex.needsUpdate = true;
}
// 卡片的金线
const threads = new THREE.Group(); CHIP.add(threads);
const threadMat = new THREE.MeshBasicMaterial({ color: '#ffc449', toneMapped: false, transparent: true, depthWrite: false });
CARDS.forEach(() => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1, 8), threadMat); threads.add(t); });

// =====================================================================
// 后期：景深 + 辉光
// =====================================================================
const composer = new EffectComposer(renderer);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bokehPass = new BokehPass(scene, camera, { focus: 30, aperture: 0.0016, maxblur: 0.012 });
composer.addPass(bokehPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.75, 0.55, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// =====================================================================
// 叠字层
// =====================================================================
const ov = document.getElementById('ov');
const cueEls = new Map();
function cue(id, html, cls, top, extra = '') {
  let el = cueEls.get(id);
  if (!el) { el = document.createElement('div'); el.className = 'cue ' + cls; el.style.cssText = `top:${top}px;${extra}`; el.innerHTML = html; ov.appendChild(el); cueEls.set(id, el); }
  return el;
}
function showCue(id, a, dy = 0) { const el = cueEls.get(id); el.style.opacity = a; el.style.transform = `translateY(${dy}px)`; }

// 字幕（每句一条；时间按约 5.5 字/秒）
const T = { wall: 4.4, chip: 13.4, score: 21.2, wait: 26.6, batch: 46.4, end: 54.8, out: 58.6 };
const SUBS = [
  [0.0, 2.1, 'AI 思考，几乎只做<span class="g">乘和加</span>。'],
  [2.1, 4.4, '它每吐一个字之前——'],
  [4.4, 7.0, '最新的这个字，先变成<span class="g">一长串数字</span>。'],
  [7.0, 11.2, '再和模型里存的数，<br>一对一对<span class="g">相乘</span>，再<span class="g">加</span>起来。'],
  [11.2, 13.4, '乘、加、乘、加。几乎就这些。'],
  [13.4, 16.2, '这些数，存在芯片旁边的<span class="g">内存</span>里。'],
  [16.2, 21.2, '80 亿参数的模型，每吐一个字，<br>差不多<span class="g">每个数都要用一遍</span>。'],
  [21.2, 26.6, '一层层算完，<br>给 12 万多个候选打分，<br>按分数挑出<span class="g">下一个字</span>。'],
  [26.6, 31.0, '只给你一个人算的话，<br>这块芯片一秒能算近 <span class="g">1000 万亿次</span>，'],
  [31.0, 33.4, '算一个字，不到 <span class="g">0.02 毫秒</span>。'],
  [33.4, 35.4, '可算完，它还得<span class="c">等</span>。'],
  [35.4, 41.0, '计算芯片只装得下几十 MB，<br>这 15 GB，每个字都得<br>从内存<span class="c">重读一遍</span>。'],
  [41.0, 43.2, '读一遍，最快也要将近 <span class="c">5 毫秒</span>。'],
  [43.2, 46.4, '算力大多闲着，时间都花在<span class="c">搬</span>上。'],
  [46.4, 51.4, '所以服务器会把很多人的问题<br>拼在一起：<br><span class="g">数搬一趟，几十个人一起用</span>。'],
  [51.4, 54.8, '所以 AI 芯片旁边，<br>要贴满<span class="g">一次能搬最多</span>的内存。'],
];
SUBS.forEach(([a, b, h], i) => cue('s' + i, h, 'sub', 1270));
// 大字与小字
cue('q', 'AI 思考时，<br><span class="g">芯片</span>在算什么？', 'big', 250);
cue('end', 'AI 思考的时候，<br>芯片最花时间的<br>不是算——<span class="g">是搬</span>。', 'big', 200, 'font-size:90px');
cue('n_vec', '<span style="background:rgba(12,14,44,.7);padding:4px 14px;border-radius:10px">示意：这个模型里一个字变成 4096 个数；省略了和前文的比对</span>', 'note', 1180, 'font-size:31px');
cue('n_eq', '', 'eq big', 300, 'font-size:92px');
cue('n_cnt', '', 'big', 240, 'font-size:120px');
cue('n_cnt2', '次运算 · 每吐一个字（乘、加各算一次）', 'note', 395, 'font-size:40px');
cue('n_scr', '共 128256 个候选（字或词的片段）· 分数为示意', 'note', 1180, 'padding:0 70px');
cue('n_h100', 'H100 SXM · BF16 · 不含稀疏 · 理论峰值', 'note', 1180);
cue('n_wait', '只给一个人算时：算的时间 ≈ 搬的 1/300', 'note', 1180);
cue('n_hbm', '高带宽内存 HBM：几层内存芯片叠起来，贴着计算芯片', 'note', 1180);
cue('n_batch', '业内叫「批处理」', 'note', 1180);
cue('n_bf16', 'BF16：每个数 2 字节；不含只查表的嵌入层', 'note', 1180);
cue('n_xray', '透视示意 · 厚度示意 · 金色 = 数据（电信号）', 'note', 262, 'font-size:30px;text-align:right;padding-right:140px');
const tagHBM = document.createElement('div'); tagHBM.className = 'tag'; tagHBM.innerHTML = '内存 HBM<br><span style="font-size:30px;font-weight:400">模型的数存在这里</span>'; ov.appendChild(tagHBM);
const tagDIE = document.createElement('div'); tagDIE.className = 'tag cool'; tagDIE.innerHTML = '计算芯片<br><span style="font-size:30px;font-weight:400">在这里乘、加</span><div style="position:absolute;left:50%;bottom:-50px;margin-left:-16px;border:16px solid transparent;border-top:34px solid rgba(170,185,255,.95)"></div>'; ov.appendChild(tagDIE);
const tagWAIT = document.createElement('div'); tagWAIT.className = 'tag'; tagWAIT.style.borderColor = 'rgba(255,111,85,.9)'; tagWAIT.innerHTML = '计算单元：大多空着'; ov.appendChild(tagWAIT);
// 计时条（算 vs 搬）
const timer = document.createElement('div'); timer.style.cssText = 'position:absolute;left:0;top:230px;width:1080px;height:300px;opacity:0';
timer.innerHTML = `
  <div class="barlab" style="top:0">算一个字</div>
  <div class="bar" id="barC" style="top:70px;background:#ffc449;box-shadow:0 0 24px #ffb931;width:4px"></div>
  <div class="barlab eq" id="labC" style="top:58px;left:180px;font-size:50px;color:#ffd879">不到 0.02 毫秒</div>
  <div class="barlab" id="labM0" style="top:160px">从内存读一遍</div>
  <div class="bar" id="barM" style="top:230px;background:linear-gradient(90deg,#ff9a5c,#ff6f55);box-shadow:0 0 24px rgba(255,111,85,.7);width:0"></div>
  <div class="barlab eq" id="labM" style="top:290px;left:560px;font-size:50px;color:#ffb3a1;background:rgba(12,14,44,.72);padding:4px 18px;border-radius:14px">将近 5 毫秒</div>`;
ov.appendChild(timer);
const barM = timer.querySelector('#barM'), labM = timer.querySelector('#labM'), labM0 = timer.querySelector('#labM0');

function placeTag(el, p, dx, dy) { el.style.left = clamp(p.x + dx, 40, 900 - el.offsetWidth) + 'px'; el.style.top = clamp(p.y + dy, 300, 1150 - el.offsetHeight) + 'px'; }
function project(obj, local) {
  obj.updateWorldMatrix(true, false); camera.updateMatrixWorld();
  const p = local.clone(); obj.localToWorld(p); p.project(camera);
  return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * H, z: p.z };
}

// =====================================================================
// 镜头与时间轴
// =====================================================================
function camAt(pos, look, fov = 36) { camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); }
function camPath(u, A, B) { camAt(A.p.clone().lerp(B.p, u), A.l.clone().lerp(B.l, u), lerp(A.f ?? 36, B.f ?? 36, u)); }
function camSpline(t, keys) { // keys: [[time, pos, look, fov]...]，Catmull-Rom，全程不停
  if (!keys._c) { keys._c = new THREE.CatmullRomCurve3(keys.map(k => k[1]), false, 'centripetal'); keys._l = new THREE.CatmullRomCurve3(keys.map(k => k[2]), false, 'centripetal'); }
  const n = keys.length; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const f = clamp((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]));
  const u = (i + f) / (n - 1);
  camAt(keys._c.getPoint(u), keys._l.getPoint(u), lerp(keys[i][3] ?? 38, keys[i + 1][3] ?? 38, f));
}
function focusOn(worldPt, aperture = .0016, maxblur = .014) {
  bokehPass.uniforms.focus.value = camera.position.distanceTo(worldPt);
  bokehPass.uniforms.aperture.value = aperture; bokehPass.uniforms.maxblur.value = maxblur;
}
const C0 = CHIP.position;
function chipPt(x, y, z) { return v3(C0.x + x, C0.y + y, C0.z + z); }
function setHBM(fn) { HBMS.forEach((h, i) => { const a = i === HBM_OFF ? 0 : clamp(fn(i));
  h.userData.top.material.emissiveIntensity = a * 1.1;
  h.children.forEach(c => { if (c.userData.layer) c.material.emissiveIntensity = a * .18; }); }); }
function setSMs(fn) { for (const m of SM) { const a = clamp(fn(m.userData)); m.material.emissiveIntensity = a * 1.15; m.material.color.copy(COL.slate).lerp(COL.gold, a * .45); } }

const flashEl = document.createElement('div');
flashEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 45%,rgba(255,246,220,1) 0%,rgba(255,214,140,.85) 35%,rgba(140,110,255,.35) 75%,rgba(60,50,160,0) 100%)';
document.getElementById('stage').insertBefore(flashEl, ov);
const CUTS = [[T.wall, .95], [T.chip, .8], [T.score, .7], [T.wait, .75], [T.end, .85]];
function flashAmp(t) { let a = 0; for (const [c, k] of CUTS) { const pre = ramp(t, c - .14, c), post = 1 - ramp(t, c, c + .32);
  if (t < c && t > c - .14) a = Math.max(a, k * pre * pre); if (t >= c && t < c + .32) a = Math.max(a, k * post * post); } return a; }
function setTime(t) {
  for (const [id] of cueEls) showCue(id, 0);
  tagHBM.innerHTML = '内存 HBM<br><span style="font-size:30px;font-weight:400">模型的数存在这里</span>'; tagHBM.style.opacity = 0; tagDIE.style.opacity = 0; tagWAIT.style.opacity = 0; timer.style.opacity = 0;
  liftChar.visible = false; CARDS.forEach(c => c.visible = false); threads.visible = false;
  flowScale = 1; setFlow(t, 0, 0); setSMs(() => .05); setHBM(() => 0);
  bokeh.children.forEach(m => m.material.opacity = m.userData.base * (.7 + .3 * Math.sin(t * 1.3 + m.userData.ph)));
  SUBS.forEach(([a, b], i) => { const fi = ramp(t, a, a + .18), fo = 1 - ramp(t, b - .15, b); if (t >= a && t < b) showCue('s' + i, Math.min(fi, fo), (1 - easeOut(fi)) * 18); });
  if (t < T.wall) shotPhone(t);
  else if (t < T.chip) shotWall(t);
  else if (t < T.score) shotChip(t);
  else if (t < T.wait) shotScore(t);
  else if (t < T.batch) shotWait(t);
  else if (t < T.end) shotBatch(t);
  else shotEnd(t);
  cueEls.get('n_xray').style.top = (t > 16.0 && t < 21.4 ? 470 : t > 30.8 && t < 46.4 ? 640 : t >= 46.4 && t < 54.8 ? 1120 : 262) + 'px';
  flashEl.style.opacity = flashAmp(t);
  composer.render();
}

// ---- 镜头 1：手机
function shotPhone(t) {
  const lift = smooth(ramp(t, 2.3, 4.0));
  const last = drawScreen({ n: IDX_QI + 1, glow: .75 + .25 * Math.sin(t * 6), lift, cursor: (Math.floor(t * 2.2) % 2) ? .9 : .2 });
  const A = { p: v3(3.6, 10, 38), l: v3(0, 10.2, 0), f: 36 };
  const B = { p: v3(.6, 8.8, 12), l: v3(-.8, 9.6, 0), f: 34 };
  camPath(ease(ramp(t, 0, T.wall)) * .35 + ease(ramp(t, 2.2, T.wall - .35)) * .65, A, B);
  const crash = Math.pow(ramp(t, T.wall - .45, T.wall), 3);
  if (crash > 0) camAt(camera.position.clone().lerp(v3(-.3, 11.2, 4.5), crash), v3(-.6, 11.0, 0).lerp(v3(-.6, 11.6, 0), crash), 34 - 6 * crash);
  focusOn(phone.position.clone().add(v3(0, 0, 1)), .0011, .014);
  if (last && lift > 0) {
    const sx = (last.x + last.cw / 2) / SCR.w - .5, sy = .5 - (last.y - 18) / SCR.h;
    const sw = PH.w - .5, sh = sw * SCR.h / SCR.w;
    liftChar.visible = true;
    liftChar.position.set(sx * sw + lift * .3, sy * sh + PH.h / 2 + .3 + lift * .8, PH.d / 2 + .1 + lift * 4);
    liftChar.scale.setScalar(.3 + lift * .6); liftChar.lookAt(camera.position);
  }
  showCue('q', 1 - ramp(t, 2.0, 2.5), -ramp(t, 2.0, 2.5) * 30);
}

// ---- 镜头 2：数字墙
function shotWall(t) {
  const lt = t - T.wall;
  VEC.forEach((v, c) => {
    const tx = wallX0 + c * (TW + GAP), ty = wallTop + 3.2;
    const k = easeOut(ramp(lt, c * .12, c * .12 + 1.1));
    v.position.set(lerp(-1, tx, k), lerp(wallTop + 1, ty, k), lerp(24, 0, k));
    v.userData.setText(decrypt(fmt(vecVals[c]), lt - .2, .55 + c * .12, c));
    v.rotation.y = (1 - k) * 1.6 * (c % 2 ? 1 : -1); v.rotation.x = (1 - k) * .8; v.scale.setScalar(.5 + .5 * k);
  });
  const rowF = 7.0 - T.wall;
  const rowsDone = clamp((lt - rowF) / .5, 0, NR);
  const ar = Math.min(Math.floor(rowsDone), NR - 1), frac = rowsDone - Math.floor(rowsDone);
  WM.forEach((m, i) => {
    const r = Math.floor(i / NC), c = i % NC;
    const appear = easeOut(ramp(lt, .6 + r * .05 + c * .02, 1.4 + r * .05 + c * .02));
    m.position.z = (1 - appear) * -8; m.scale.setScalar(.6 + .4 * appear); m.userData.face.opacity = appear;
    const act = r === ar && rowsDone > 0 && rowsDone < NR && c <= Math.floor(frac * NC) ? 1 : 0;
    const flash = lt > 11.2 - T.wall ? .5 + .5 * Math.sin((lt - 6.8) * 9 - r * .7 - c * .5) : 0;
    m.userData.face.emissive.set(act ? '#ffc449' : '#ffffff');
    m.userData.face.emissiveIntensity = act ? 1.1 : (.42 + flash * .8);
    if (flash > 0) m.userData.face.emissive.lerp(COL.gold, flash);
  });
  OUT.forEach((o, r) => { const k = easeOut(clamp(rowsDone - r)); o.visible = k > 0; o.scale.setScalar(.3 + .7 * k); o.userData.face.opacity = k; });
  rowBeam.visible = rowsDone > 0 && rowsDone < NR;
  rowBeam.scale.x = Math.max(.02, frac);
  rowBeam.position.set(wallX0 - TW / 2 + (NC * (TW + GAP) + 2.2) * frac / 2, wallTop - ar * (TH + GAP) - TH / 2 - .12, .3);
  sumArrow.visible = rowBeam.visible; sumArrow.position.set(wallX0 - TW / 2 + (NC * (TW + GAP) + 2.2) * frac, wallTop - ar * (TH + GAP) - TH / 2 - .12, .3);
  const A = { p: v3(80 - 16, 26, 25), l: v3(80 + 1, 21, 0), f: 40 };
  const B = { p: v3(80 - 13, 22, 36), l: v3(80 + 2, 16, 0), f: 40 };
  const C = { p: v3(80 + 6, 30, 58), l: v3(80 + 2, 13, -2), f: 40 };
  if (lt < 6.8) camPath(ease(ramp(lt, 0, 6.8)), A, B); else camPath(ease(ramp(lt, 6.8, 8.4)), B, C);
  const dive = Math.pow(ramp(lt, 8.45, 9.0), 3);
  if (dive > 0) camPath(dive, C, { p: v3(80 + 4.5, 16.5, 3), l: v3(80 + 4.5, 15.5, 0), f: 40 });
  focusOn(dive > 0 ? v3(84.5, 15.5, 0) : v3(80, wallTop - ar * (TH + GAP), 0), .0015, .012);
  showCue('n_vec', ramp(lt, .3, .7) * (1 - ramp(lt, 6.4, 6.6)));
  if (rowsDone > 0 && rowsDone < NR && lt < 6.8) {
    const c = Math.min(NC - 1, Math.floor(frac * NC)), w = wVals[ar][c], x = vecVals[c];
    let sum = 0; for (let k = 0; k <= c; k++) sum += wVals[ar][k] * vecVals[k];
    cueEls.get('n_eq').innerHTML = `<span class="g">${fmt(x)}</span> × ${fmt(w)}<br><span style="font-size:60px;opacity:.85">累加 → ${fmt(sum)}</span>`;
    showCue('n_eq', 1);
  }
}

// ---- 镜头 3：芯片封装（数字墙退进 HBM，拉出全景）
function shotChip(t) {
  const lt = t - T.chip;
  const hb = hbmPos[4];
  const A = { p: chipPt(hb[0] + .5, 6.5, hb[1] + 2.5), l: chipPt(hb[0], zInt + HBM.h, hb[1]), f: 40 };
  const B = { p: chipPt(30, 52, 104), l: chipPt(0, 0, 2), f: 38 };
  const C = { p: chipPt(20, 44, 92), l: chipPt(0, 1, 0), f: 38 };
  if (lt < 3.4) camPath(easeOut(ramp(lt, 0, 3.4)), A, B); else camPath(ease(ramp(lt, 3.4, 7.8)), B, C);
  focusOn(chipPt(0, 2, 6), .0011, .012);
  setFlow(t, .2 + .75 * ramp(lt, 2.6, 4.2), .55);
  setHBM(i => .45 + .25 * Math.sin(t * 4 + i));
  setSMs(d => (.15 + .7 * (.5 + .5 * Math.sin(t * 7 - d.c * .6 - d.r * .4))) * ramp(lt, 2.8, 4.2));
  const ph = project(CHIP, v3(hbmPos[5][0] + 3, zInt + HBM.h, hbmPos[5][1] + 6));
  placeTag(tagHBM, ph, -60, 40);
  tagHBM.style.opacity = ramp(lt, 2.9, 3.4) * (1 - ramp(lt, 7.3, 7.8));
  const pd = project(CHIP, v3(0, zInt + DIE.h, -2));
  placeTag(tagDIE, pd, -tagDIE.offsetWidth / 2, -tagDIE.offsetHeight - 40);
  tagDIE.style.opacity = ramp(lt, 3.4, 3.9) * (1 - ramp(lt, 7.3, 7.8));
  showCue('n_hbm', ramp(lt, 1.0, 1.4) * (1 - ramp(lt, 2.6, 2.8)));
  showCue('n_xray', ramp(lt, 1, 1.5));
  if (lt > 2.8) {
    const k = easeOut(ramp(lt, 3.0, 6.6));
    cueEls.get('n_cnt').innerHTML = `<span class="g">约 ${Math.round(150 * k)} 亿</span>`;
    showCue('n_cnt', ramp(lt, 2.8, 3.2)); showCue('n_cnt2', ramp(lt, 3.0, 3.4));
  }
}

// ---- 镜头 4：一层层 → 候选打分 → 按分数抽
function shotScore(t) {
  const lt = t - T.score;
  const A = { p: v3(330 - 4, 12, 54), l: v3(330, 3.0, 0), f: 40 };
  const B = { p: v3(330 + 3, 14, 48), l: v3(330, 3.0, 0), f: 40 };
  camPath(ease(ramp(lt, 0, 5.4)), A, B);
  const grow = easeOut(ramp(lt, .5, 2.4));
  // 抽选：高亮在几根柱子间跳，越跳越慢，停在「散」
  const hops = [1, 2, 0, 3, 1, 0, 2, 1, 0];
  const hopT = [2.3, 2.5, 2.72, 2.98, 3.28, 3.62, 4.0, 4.42, 4.9];
  let sel = -1, lastHop = 0; hopT.forEach((h, i) => { if (lt >= h) { sel = hops[i]; lastHop = h; } });
  const won = lt >= 4.9;
  BARS.forEach(({ bar, lab, p, x }, i) => {
    const h = .8 + 17 * p * grow;
    bar.scale.y = h; bar.position.y = h / 2;
    const on = sel === i;
    const gold = won && i === 0;
    bar.material.color.set(gold ? '#ffb931' : on ? '#7d8cff' : '#5468c9');
    bar.material.emissive.set(gold ? '#ffb931' : on ? '#ffc449' : '#3d4fb0');
    bar.material.emissiveIntensity = gold ? .9 : on ? .55 : .25;
    lab.position.set(x, h + 2.8, 0); lab.lookAt(camera.position);
    lab.scale.setScalar(on ? 1.3 : 1);
  });
  for (let i = 0; i < 220; i++) {
    const row = Math.floor(i / 22), col = i % 22;
    const hh = (.15 + hash(i + 9) * .5) * grow + .02;
    _p.set(-17 + col * 1.6 + (row % 2) * .8, hh / 2, -9 - row * 3.4); _s.set(1, hh, 1); _q.identity();
    _m.compose(_p, _q, _s); TAIL.setMatrixAt(i, _m);
  }
  TAIL.instanceMatrix.needsUpdate = true;
  const win = smooth(ramp(lt, 4.9, 5.4));
  if (win > 0) { const L = BARS[0].lab; L.position.y += win * 5; L.scale.setScalar(1.25 + win * .5); }
  pickRing.visible = sel >= 0;
  if (sel >= 0) { const pop = 1 + .35 * Math.exp(-(lt - lastHop) / .06); pickRing.position.copy(BARS[sel].lab.position); pickRing.position.z += .3; pickRing.lookAt(camera.position); pickRing.scale.setScalar(pop * (won ? .95 : .8) * BARS[sel].lab.scale.x); }
  focusOn(v3(330, 10, 0), .0010, .012);
  showCue('n_scr', ramp(lt, .8, 1.2));
}

const WAITCAM = [
  [26.6, chipPt(-8, 40, 74), chipPt(0, 0, 2), 38],
  [31.0, chipPt(-6, 30, 52), chipPt(0, 0, 0), 38],
  [33.4, chipPt(-3, 21, 33), chipPt(0, 1, -1), 38],
  [35.4, chipPt(4, 13, 36), chipPt(-1, 1.5, 2), 38],
  [38.5, chipPt(14, 10, 36), chipPt(-3, 1.5, 1), 38],
  [41.4, chipPt(8, 9, 40), chipPt(-2, 1.5, 0), 38],
  [44.0, chipPt(-4, 24, 54), chipPt(1, 0, 3), 38],
  [46.4, chipPt(-5, 30, 60), chipPt(1, 0, 3), 38],
];
const BATCHCAM = [
  [46.4, chipPt(-5, 30, 60), chipPt(1, 0, 3), 38],
  [48.6, chipPt(-2, 46, 104), chipPt(0, 20, 0), 40],
  [51.2, chipPt(2, 50, 114), chipPt(0, 22, 0), 40],
  [53.0, chipPt(14, 58, 92), chipPt(0, 4, 0), 40],
  [54.8, chipPt(22, 60, 86), chipPt(0, 0, 0), 40],
];
// ---- 镜头 5：算得快，等得久
function shotWait(t) {
  const lt = t - T.wait;
  camSpline(t, WAITCAM);
  focusOn(t > 35.4 && t < 41.5 ? chipPt(-2, 2, 6) : chipPt(0, 2, 0), .0014, .014);
  const flashDone = ramp(t, 30.6, 31.2);
  const idle = ramp(t, 35.4, 36.6);
  setSMs(d => {
    if (t < 31.2) return lerp(.85 + .15 * Math.sin(t * 14 - d.c), .04, flashDone);
    const blip = (Math.floor(t * 2.3 + d.ph * 9) % 23 === 0) ? .55 : 0;
    return lerp(.04, .03 + blip, idle);
  });
  flowScale = .7;
  setFlow(t, lerp(.6, .5, idle), lerp(.25, .07, idle));
  setHBM(i => .2 + .5 * idle * (.6 + .4 * Math.sin(t * 2 + i)));
  showCue('n_h100', ramp(lt, .2, .6) * (1 - ramp(t, 33.2, 33.4)));
  showCue('n_wait', ramp(t, 43.4, 43.8));
  showCue('n_bf16', ramp(t, 36.0, 36.4) * (1 - ramp(t, 40.8, 41.0)));
  showCue('n_xray', 1);
  timer.style.opacity = ramp(t, 31.0, 31.4);
  const mv = easeOut(ramp(t, 35.6, 43.0)) * 800;
  barM.style.width = mv + 'px'; labM.style.opacity = ramp(t, 41.0, 41.4);
  barM.style.opacity = ramp(t, 35.4, 35.6); labM0.style.opacity = ramp(t, 35.4, 35.8);
  const pd = project(CHIP, v3(hbmPos[4][0], zInt + HBM.h, hbmPos[4][1] + 3));
  placeTag(tagHBM, pd, -120, 30);
  tagHBM.style.opacity = ramp(t, 35.6, 36.0) * (1 - ramp(t, 41, 41.4));
  const pw = project(CHIP, v3(0, zInt + DIE.h, -4));
  tagWAIT.style.opacity = ramp(t, 41.2, 41.6); placeTag(tagWAIT, pw, -140, 40);
}

// ---- 镜头 6：拼车（批处理）
function shotBatch(t) {
  const lt = t - T.batch;
  camSpline(t, BATCHCAM);
  focusOn(chipPt(0, 14, 10), .0008, .01);
  const on = easeOut(ramp(lt, 1.6, 2.8));
  flowScale = .8;
  setFlow(t, .9, .35);
  setSMs(d => .05 + .8 * on * (.75 + .25 * Math.sin(t * 9 - d.c * .5 - d.r * .3)));
  const hb = ramp(t, 51.4, 52.2); setHBM(i => .5 + .4 * on + hb * (.3 + .3 * Math.sin(t * 5 - i)));
  threads.visible = true;
  CARDS.forEach((c, i) => {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
    const appear = easeOut(ramp(lt, 1.0 + i * .07, 1.6 + i * .07)) * (1 - ramp(t, 51.0 + i * .05, 51.6 + i * .05));
    c.visible = appear > 0;
    c.position.set(side * 8.0, 22 + row * 8.5 + (1 - appear) * -4, 8 - row * 3);
    c.scale.setScalar(1.1 * (.6 + .4 * appear)); c.lookAt(camera.position);
    c.material.opacity = appear;
    drawCard(c, ramp(lt, 2.4 + i * .05, 2.8 + i * .05));
    const th = threads.children[i];
    const from = v3(side * 6, zInt + DIE.h + .3, 0), to = c.position.clone().add(v3(-side * 6, -2.4, 0));
    const k = ramp(lt, 1.6 + i * .04, 2.4 + i * .04);
    const end = from.clone().lerp(to, k);
    th.position.copy(from.clone().lerp(end, .5)); th.scale.set(1, Math.max(.001, from.distanceTo(end)), 1);
    th.quaternion.setFromUnitVectors(v3(0, 1, 0), end.clone().sub(from).normalize()); th.visible = appear > .5 && k > 0;
  });
  threadMat.opacity = .6 + .3 * Math.sin(t * 6);
  showCue('n_batch', ramp(lt, 1.2, 1.6) * (1 - ramp(lt, 4.6, 4.8)));
  showCue('n_xray', 1);
  const ph5 = project(CHIP, v3(hbmPos[3][0], zInt + HBM.h, hbmPos[3][1] + 4));
  tagHBM.innerHTML = '内存 HBM<br><span style="font-size:30px;font-weight:400">一次能搬最多</span>';
  placeTag(tagHBM, ph5, -60, 60); tagHBM.style.opacity = ramp(t, 51.8, 52.3);
}

// ---- 镜头 7：回到手机，标题反过来说
function shotEnd(t) {
  const lt = t - T.end;
  const n = Math.min(ANSWER.length, IDX_QI + 2 + Math.floor(Math.max(0, lt - .5) * 9));
  drawScreen({ n, glow: .8, lift: 0, cursor: n < ANSWER.length ? 1 : 0 });
  const A = { p: v3(1, 9, 14), l: v3(-.4, 9.6, 0), f: 36 };
  const B = { p: v3(-3.6, 10, 38), l: v3(0, 10.2, 0), f: 36 };
  camPath(ease(ramp(lt, 0, 2.2)), A, B);
  const cr = Math.max(0, lt - 1.6); camera.position.add(v3(cr * .55, cr * .15, cr * 1.1)); camera.lookAt(v3(0, 10.2 + cr * .1, 0));
  focusOn(phone.position.clone().add(v3(0, 0, 1)), .0011, .014);
  showCue('end', ramp(lt, .9, 1.4), (1 - easeOut(ramp(lt, .9, 1.5))) * 30);
}

drawScreen({ n: IDX_QI + 1, glow: 1, lift: 0, cursor: 1 });
CARDS.forEach(c => drawCard(c, 0));
window.setTime = (t) => { setTime(t); return true; };
window.SCENE_READY = document.fonts.ready.then(() => true);
