// V6 · AI 思考的时候，芯片到底在算什么？ —— three.js 场景 + 时间轴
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
const GOLD = new THREE.Color('#ffb931');

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const ease = (u) => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const easeIn = (u) => Math.pow(clamp(u), 3);
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const bump = (t, a, b) => ramp(t, a, (a + b) / 2) * (1 - ramp(t, (a + b) / 2, b));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData = { canvas: c, ctx: g, draw }; return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ---------- 时间轴 ----------
const T = { tease: 2.4, vec: 6.8, mac: 9.8, scale: 15.0, score: 20.2, chip: 24.4, slow: 29.6, batch: 40.6, outro: 50.6, end: 54.4, out: 60.0 };
const XF1 = [31.8, 36.3], FL1 = 36.45;          // 慢放：搬 4.5 秒（=4.5 ms ×1000），算一闪（0.015 秒）
const XF2 = [42.2, 46.7], CB = [46.7, 47.18];   // 批处理：同一趟 4.5 秒；32 人一起算 0.48 秒

// ---------- 渲染器 ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
scene.background = canvasTex(64, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#121848'); gr.addColorStop(.45, '#232874'); gr.addColorStop(.62, '#332c7c'); gr.addColorStop(1, '#121a44');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
scene.fog = new THREE.Fog('#262a70', 140, 560);
const camera = new THREE.PerspectiveCamera(36, W / H, 0.3, 2000);
scene.add(new THREE.HemisphereLight('#a8b6ff', '#1a1440', 0.85));
const key = new THREE.DirectionalLight('#fff1dc', 2.4); key.position.set(60, 120, 80); scene.add(key);
const rimA = new THREE.DirectionalLight('#8c6bff', 2.0); rimA.position.set(-80, 40, -60); scene.add(rimA);
const rimB = new THREE.DirectionalLight('#5aa0ff', 1.2); rimB.position.set(90, 20, -40); scene.add(rimB);

// 地面：细线电路板（比 V5 更稀、更细）
const floorTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#181e58'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = hash(i) * w, y = hash(i + 9) * h, L = 80 + hash(i + 3) * 260, horiz = hash(i + 5) > .5;
    g.strokeStyle = `rgba(130,150,255,${0.07 + hash(i + 7) * 0.1})`; g.lineWidth = 1.5 + hash(i + 2) * 2;
    g.beginPath(); g.moveTo(x, y); const mx = horiz ? x + L : x, my = horiz ? y : y + L; g.lineTo(mx, my); g.lineTo(mx + 24, my + 24); g.stroke();
    g.fillStyle = 'rgba(170,180,255,.18)'; g.beginPath(); g.arc(mx + 24, my + 24, 4, 0, 7); g.fill();
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(10, 10);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .5, metalness: .3, color: '#c9d0ff' }));
floor.rotation.x = -Math.PI / 2; floor.position.set(150, -0.02, 0); scene.add(floor);

// =====================================================================
// 1. 手机
// =====================================================================
const ANSWER = '因为阳光里的蓝光波长短，更容易被空气散射，所以天空看起来是蓝色的。';
const IDX_QI = ANSWER.indexOf('气');
const phone = new THREE.Group(); scene.add(phone);
const PH = { w: 7.4, h: 15.6, d: 0.82 };
{ // 更逼真的手机：钛金属边框、黑色玻璃面板、侧键、背面镜头模组
  const rrShape = (w, h, r) => { const sh = new THREE.Shape(), x = -w / 2, y = -h / 2; sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh; };
  const ext = (w, h, r, d, bev) => { const g = new THREE.ExtrudeGeometry(rrShape(w, h, r), { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 6, curveSegments: 24 }); g.translate(0, 0, -d / 2); return g; };
  const frame = new THREE.Mesh(ext(PH.w - .24, PH.h - .24, 1.0, PH.d - .24, .12), new THREE.MeshPhysicalMaterial({ color: '#d8cfc2', metalness: 1, roughness: .24, clearcoat: .4 }));
  phone.add(frame);
  const glass = new THREE.Mesh(ext(PH.w - .12, PH.h - .12, 1.04, .04, .02), new THREE.MeshPhysicalMaterial({ color: '#050507', metalness: .1, roughness: .04, clearcoat: 1, clearcoatRoughness: .02 }));
  glass.position.z = PH.d / 2 - .02; phone.add(glass);
  const back = new THREE.Mesh(ext(PH.w - .12, PH.h - .12, 1.04, .04, .02), new THREE.MeshPhysicalMaterial({ color: '#d9d2c6', metalness: .2, roughness: .45 })); back.position.z = -PH.d / 2 + .02; phone.add(back);
  const btnM = new THREE.MeshPhysicalMaterial({ color: '#c8bfb0', metalness: 1, roughness: .3 });
  for (const [x, y, h] of [[-PH.w / 2 - .04, 4.2, 1.0], [-PH.w / 2 - .04, 2.6, 1.6], [-PH.w / 2 - .04, .7, 1.6], [PH.w / 2 + .04, 3.0, 2.6]]) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(.14, h, .34, 2, .06), btnM); b.position.set(x, y, 0); phone.add(b); }
  const camBump = new THREE.Mesh(new RoundedBoxGeometry(3.0, 3.0, .3, 4, .7), new THREE.MeshPhysicalMaterial({ color: '#d4ccbf', metalness: .3, roughness: .3, clearcoat: 1 }));
  camBump.position.set(-1.8, 5.6, -PH.d / 2 - .12); phone.add(camBump);
}
const SCR = { w: 720, h: 1564 }; // 屏幕 7.08 × 15.38，四边黑边约 0.16
const screenTex = canvasTex(SCR.w, SCR.h, () => { });
function drawScreen(st) {
  const g = screenTex.userData.ctx, w = SCR.w, h = SCR.h;
  g.clearRect(0, 0, w, h); g.save(); rr(g, 0, 0, w, h, 88); g.clip();
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#f8f6f1'); bg.addColorStop(1, '#efebe3');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d1d22'; g.font = `600 30px ${NUMFONT}`; g.fillText('9:41', 64, 66);
  g.fillStyle = '#0b0b0e'; rr(g, w / 2 - 95, 30, 190, 52, 26); g.fill();
  g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#1d1d22'; g.fillText('AI 助手', w / 2, 168); g.textAlign = 'left';
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 200, w, 2);
  const q = '天空为什么是蓝色的？'; g.font = `500 40px ${FONT}`; const qw = g.measureText(q).width;
  const gb = g.createLinearGradient(w - qw - 120, 0, w, 0); gb.addColorStop(0, '#3d7bff'); gb.addColorStop(1, '#5a63f2');
  const qa = st.q ?? 1; g.save(); g.globalAlpha = qa; g.translate(0, (1 - qa) * 30);
  g.fillStyle = gb; rr(g, w - qw - 104, 250, qw + 64, 92, 40); g.fill(); g.fillStyle = '#fff'; g.fillText(q, w - qw - 72, 310); g.restore();
  if (st.think) { for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(60,60,70,${.25 + .5 * ((Math.floor(st.think * 3) % 3) === k ? 1 : 0)})`; g.beginPath(); g.arc(140 + k * 30, 422, 8, 0, 7); g.fill(); } }
  const av = g.createRadialGradient(80, 420, 4, 80, 420, 34); av.addColorStop(0, '#ffd56b'); av.addColorStop(1, '#ff8a3d');
  g.fillStyle = av; g.beginPath(); g.arc(80, 420, 30, 0, 7); g.fill();
  g.font = `500 56px ${FONT}`;
  const x0 = 60, maxW = w - 110, lh = 86; let x = x0, y = 540; const n = Math.min(st.n, ANSWER.length); let last = null;
  for (let i = 0; i < n; i++) {
    const ch = ANSWER[i], cw = g.measureText(ch).width;
    if (x + cw > x0 + maxW && !'，。、？！：；）'.includes(ch)) { x = x0; y += lh; }
    const isLast = i === n - 1; if (isLast) last = { x, y, cw, ch };
    g.fillStyle = '#2a2a30'; if (!(isLast && st.glow > 0)) g.fillText(ch, x, y); x += cw;
  }
  if (last && st.glow > 0) {
    g.fillStyle = `rgba(255,190,70,${.42 * st.glow})`; rr(g, last.x - 6, last.y - 54, last.cw + 12, 72, 10); g.fill();
    g.save(); g.shadowColor = '#ffb931'; g.shadowBlur = 14 * st.glow; g.fillStyle = '#b8690a'; g.fillText(last.ch, last.x, last.y); g.restore();
  }
  if (st.cursor > 0 && last) { g.fillStyle = `rgba(214,140,20,${st.cursor})`; g.fillRect(last.x + last.cw + 6, last.y - 40, 5, 50); }
  g.fillStyle = '#ffffff'; rr(g, 40, h - 150, w - 80, 96, 48); g.fill(); g.strokeStyle = '#e0dbd1'; g.lineWidth = 3; rr(g, 40, h - 150, w - 80, 96, 48); g.stroke();
  g.fillStyle = '#9a958c'; g.font = `400 34px ${FONT}`; g.fillText('有问题，尽管问', 90, h - 90);
  g.restore(); screenTex.needsUpdate = true; return last;
}
const screen = new THREE.Mesh(new THREE.PlaneGeometry(PH.w - .32, (PH.w - .32) * SCR.h / SCR.w), new THREE.MeshBasicMaterial({ map: screenTex, transparent: true, toneMapped: false, color: '#e9e5dd' }));
screen.position.z = PH.d / 2 + .04; phone.add(screen);
{ // 玻璃上很淡的一道反光
  const refl = new THREE.Mesh(new THREE.PlaneGeometry(PH.w - .32, (PH.w - .32) * SCR.h / SCR.w), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    map: canvasTex(256, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h * .6); gr.addColorStop(0, 'rgba(255,240,220,0)'); gr.addColorStop(.42, 'rgba(255,240,220,0)'); gr.addColorStop(.5, 'rgba(255,240,220,.10)'); gr.addColorStop(.58, 'rgba(255,240,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
  refl.position.z = PH.d / 2 + .06; phone.add(refl);
}
phone.position.set(0, PH.h / 2 + 1.0, 0); phone.rotation.x = -0.16; // 斜靠在手机支架上
// ---------- 生活场景：木桌、咖啡杯、笔记本、绿植、暖色窗光（开头和结尾） ----------
const LIFE = new THREE.Group(); scene.add(LIFE);
const woodTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#9a6a42'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const y = hash(i) * h, a = .04 + hash(i + 7) * .1; g.strokeStyle = hash(i + 3) > .5 ? `rgba(70,40,20,${a})` : `rgba(210,160,110,${a})`; g.lineWidth = 1 + hash(i + 2) * 3;
    g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .01 + i) * 6 + Math.sin(x * .031 + i * 2) * 3); g.stroke(); }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 3);
const desk = new THREE.Mesh(new THREE.PlaneGeometry(240, 160), new THREE.MeshPhysicalMaterial({ map: woodTex, roughness: .45, clearcoat: .35, clearcoatRoughness: .3 }));
desk.rotation.x = -Math.PI / 2; desk.position.set(0, 0, -20); LIFE.add(desk);
const roomTex = canvasTex(1024, 640, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f3dcbc'); gr.addColorStop(.6, '#e6bf92'); gr.addColorStop(1, '#c99a6c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,248,230,.95)'; g.fillRect(520, 150, 200, 300); g.fillStyle = '#c9a57c'; g.fillRect(614, 150, 12, 300); g.fillRect(520, 292, 200, 12); g.fillStyle = 'rgba(240,226,200,.9)'; g.fillRect(500, 140, 18, 330); g.fillRect(722, 140, 18, 330);   // 窗
  const lg = g.createRadialGradient(620, 300, 30, 620, 300, 380); lg.addColorStop(0, 'rgba(255,236,200,.7)'); lg.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = lg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8f6a4c'; g.fillRect(250, 250, 200, 14); g.fillRect(250, 380, 200, 14);   // 书架
  for (let i = 0; i < 16; i++) { g.fillStyle = ['#b5523b', '#3f6e78', '#d9a441', '#6b7f4a', '#8a5a7a'][i % 5]; if (i < 12) { g.fillRect(258 + i * 15, 190 + (i % 3) * 6, 12, 60 - (i % 3) * 6); g.fillRect(262 + i * 15, 320 + (i % 2) * 8, 12, 60 - (i % 2) * 8); } }
  for (let i = 0; i < 26; i++) { const x = hash(i + 50) * w, y = hash(i + 60) * h * .7, r = 10 + hash(i + 70) * 30; const bg2 = g.createRadialGradient(x, y, 0, x, y, r); bg2.addColorStop(0, 'rgba(255,214,150,.45)'); bg2.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = bg2; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const lamp = g.createRadialGradient(170, 420, 10, 170, 420, 160); lamp.addColorStop(0, 'rgba(255,200,120,.8)'); lamp.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = lamp; g.fillRect(0, 250, 400, 340);
});
const room = new THREE.Mesh(new THREE.PlaneGeometry(260, 162), new THREE.MeshBasicMaterial({ map: roomTex, fog: false })); room.position.set(0, 38, -95); LIFE.add(room);
{
  const stand = new THREE.Mesh(new RoundedBoxGeometry(5.4, 1.0, 4.2, 3, .3), new THREE.MeshPhysicalMaterial({ color: '#3a3330', metalness: .6, roughness: .4 })); stand.position.set(0, .5, -.6); LIFE.add(stand);
  const prof = []; for (let i = 0; i <= 12; i++) { const u = i / 12; prof.push(new THREE.Vector2(2.3 + .25 * u + (i === 0 ? -.4 : 0), u * 5.2)); }
  const mug = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshPhysicalMaterial({ color: '#f1e8da', roughness: .25, clearcoat: .8, side: THREE.DoubleSide })); mug.position.set(-6.2, 0, 6); LIFE.add(mug);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), new THREE.MeshPhysicalMaterial({ color: '#3a2214', roughness: .15, clearcoat: 1 })); coffee.rotation.x = -Math.PI / 2; coffee.position.set(-6.2, 4.6, 6); LIFE.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.25, .32, 14, 30, Math.PI * 1.25), mug.material); handle.position.set(-8.8, 2.7, 6); handle.rotation.z = Math.PI * .62; LIFE.add(handle);
  const book = new THREE.Group(); const cover = new THREE.Mesh(new RoundedBoxGeometry(9, .7, 12, 2, .15), new THREE.MeshPhysicalMaterial({ color: '#c0613f', roughness: .6 })); cover.position.y = .35; book.add(cover);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(8.6, .5, 11.6), new THREE.MeshStandardMaterial({ color: '#f4efe4', roughness: .9 })); pages.position.set(.25, .38, 0); book.add(pages);
  book.position.set(7.5, 0, 5); book.rotation.y = -.35; LIFE.add(book);
  const pencil = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 9, 6), new THREE.MeshStandardMaterial({ color: '#e7b53a', roughness: .5 })); pencil.rotation.set(0, .6, Math.PI / 2); pencil.position.set(6.5, 1.0, 11); LIFE.add(pencil);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.1, 4.2, 32), new THREE.MeshPhysicalMaterial({ color: '#e9e2d6', roughness: .5 })); pot.position.set(-9, 2.1, -7); LIFE.add(pot);
  for (let i = 0; i < 9; i++) { const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: i % 2 ? '#4f7a3e' : '#6a9150', roughness: .6 }));
    const a = i / 9 * Math.PI * 2; leaf.scale.set(.7, 2.6, .25); leaf.position.set(-9 + Math.cos(a) * 1.3, 6 + (i % 3) * .8, -7 + Math.sin(a) * 1.3); leaf.rotation.set(Math.sin(a) * .5, a, -Math.cos(a) * .5); LIFE.add(leaf); }
}
const lifeBG = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f0d6b4'); gr.addColorStop(1, '#b98a5e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const TECH = { bg: scene.background, fog: scene.fog.color.clone(), hemiSky: null };
const hemi = scene.children.find(o => o.isHemisphereLight);
function setLife(on) {
  LIFE.visible = on; floor.visible = !on;
  scene.background = on ? lifeBG : TECH.bg; scene.fog.color.set(on ? '#e2c29c' : TECH.fog);
  hemi.color.set(on ? '#ffe6c8' : '#a8b6ff'); hemi.groundColor.set(on ? '#6b4a32' : '#1a1440'); hemi.intensity = on ? 1.0 : .85;
  key.color.set(on ? '#ffd9ad' : '#fff1dc'); key.intensity = on ? 2.6 : 2.4; key.position.set(on ? -50 : 60, on ? 90 : 120, on ? 40 : 80);
  rimA.color.set(on ? '#ffb46e' : '#8c6bff'); rimA.intensity = on ? 1.4 : 2.0; rimB.color.set(on ? '#ffe2bd' : '#5aa0ff'); rimB.intensity = on ? .7 : 1.2;
  bloom.threshold = on ? 1.5 : .9;
  document.getElementById('shade').style.opacity = on ? 0 : 1;
}
function charWorld(last) { // 屏幕上某个字的世界坐标（手机斜靠，要经过手机的变换）
  const sx = (last.x + last.cw / 2) / SCR.w - .5, sy = .5 - (last.y - 18) / SCR.h, sw = PH.w - .32, sh = sw * SCR.h / SCR.w;
  phone.updateWorldMatrix(true, false); return phone.localToWorld(v3(sx * sw, sy * sh, PH.d / 2 + .1));
}

// =====================================================================
// 2. 「数的地形」：权重矩阵平铺，方块高度 = 数的大小
//    行 i 沿 x 排开，列 j 沿 z 排开；向量沿 z 落在某一行上，积沿 +z 滑进前方的累加槽
// =====================================================================
const MATO = v3(200, 70, 0);
const FR = 32, FC = 40, P = 2.4, TS = 2.0;
const rowX = (i) => MATO.x - (FR - 1) * P / 2 + i * P;
const colZ = (j) => MATO.z - (FC - 1) * P / 2 + j * P;
const RAILZ = colZ(FC - 1) + P * 1.25;
const NV = 8; // 示意：画 8 个数（实际 4096）
const wv = []; for (let i = 0; i < FR; i++) { wv.push([]); for (let j = 0; j < FC; j++) wv[i].push(Math.round((hash(i * 41 + j * 7 + 3) * 2 - 1) * 100) / 100); }
wv[0][FC - 1] = 0.82;
const vecVals = [0.40, -0.87, 0.12, 0.65, -0.31, 0.93, -0.05, 0.58];
const vecFull = []; for (let j = 0; j < FC; j++) vecFull.push(j >= FC - NV ? vecVals[FC - 1 - j] : Math.round((hash(j * 5 + 77) * 2 - 1) * 100) / 100);
const outVals = wv.map(row => row.reduce((s, w, j) => s + w * vecFull[j], 0));
const focusOut = wv.map(row => { let s = 0; for (let k = 0; k < NV; k++) s += row[FC - 1 - k] * vecVals[k]; return s; });
const tileH = (w) => .16 + .95 * Math.abs(w);
const MAT = new THREE.Group(); scene.add(MAT);
const plateTex = canvasTex(1024, 1280, (g, w, h) => {
  g.fillStyle = '#141a44'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(140,160,255,.10)'; g.lineWidth = 2;
  for (let i = 0; i <= FR; i++) { const x = i / FR * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let j = 0; j <= FC; j++) { const y = j / FC * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
});
const plate = new THREE.Mesh(new RoundedBoxGeometry(FR * P + 1.6, .6, FC * P + 1.6, 2, .25),
  new THREE.MeshStandardMaterial({ color: '#2a3270', map: plateTex, metalness: .55, roughness: .38, transparent: true }));
plate.position.set(MATO.x, MATO.y - .3, MATO.z); MAT.add(plate);
const rail = new THREE.Mesh(new RoundedBoxGeometry(FR * P + 1.6, .5, P * .9, 2, .2), new THREE.MeshStandardMaterial({ color: '#3a2f1a', metalness: .7, roughness: .3, transparent: true }));
rail.position.set(MATO.x, MATO.y - .25, RAILZ); MAT.add(rail);
const tileGeo = new RoundedBoxGeometry(TS, 1, TS, 2, .12);
const tileMat = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: .35, roughness: .32, transparent: true });
const TILES = new THREE.InstancedMesh(tileGeo, tileMat, FR * FC); MAT.add(TILES);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const CPOS = new THREE.Color('#3c4f9e'), CPOS2 = new THREE.Color('#8ea2ff'), CNEG = new THREE.Color('#4b3a8e'), CNEG2 = new THREE.Color('#b293ff');
function tileBase(w) { return (w >= 0 ? CPOS : CNEG).clone().lerp(w >= 0 ? CPOS2 : CNEG2, Math.abs(w) * .8); }
const tileCol = []; for (let i = 0; i < FR; i++) for (let j = 0; j < FC; j++) tileCol.push(tileBase(wv[i][j]));
function setTiles(fnLit, sink = 0) { // fnLit(i,j) → 0..1 金色
  let k = 0;
  for (let i = 0; i < FR; i++) for (let j = 0; j < FC; j++, k++) {
    const h = tileH(wv[i][j]); _p.set(rowX(i), MATO.y + h / 2 - sink, colZ(j)); _s.set(1, h, 1); _q.identity();
    _m.compose(_p, _q, _s); TILES.setMatrixAt(k, _m);
    const a = fnLit(i, j); _c.copy(tileCol[k]); if (a > 0) _c.lerp(GOLD, a * .8).multiplyScalar(1 + a * .6);
    TILES.setColorAt(k, _c);
  }
  TILES.instanceMatrix.needsUpdate = true; TILES.instanceColor.needsUpdate = true;
}
// 累加槽里的结果（金）
const OUTS = new THREE.InstancedMesh(new RoundedBoxGeometry(TS, 1, TS * .8, 2, .14), new THREE.MeshStandardMaterial({ color: '#ffc449', emissive: new THREE.Color('#b87a10'), emissiveIntensity: .35, metalness: .5, roughness: .3 }), FR);
MAT.add(OUTS);
function setOuts(fnH) { for (let i = 0; i < FR; i++) { const h = fnH(i); _p.set(rowX(i), MATO.y + h / 2, RAILZ); _s.set(h > .001 ? 1 : 0, Math.max(h, .001), h > .001 ? 1 : 0); _q.identity(); _m.compose(_p, _q, _s); OUTS.setMatrixAt(i, _m); } OUTS.instanceMatrix.needsUpdate = true; }
// 向量：8 块金色数字牌（react-bits DecryptedText 的做法改成按时间驱动）
function numTile(text) {
  let cur = text;
  const tex = canvasTex(256, 140, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#5e420f'; rr(g, 4, 4, w - 8, h - 8, 22); g.fill();
    g.strokeStyle = 'rgba(255,205,100,.95)'; g.lineWidth = 5; rr(g, 4, 4, w - 8, h - 8, 22); g.stroke();
    g.fillStyle = '#fff2cf'; g.font = `700 70px ${NUMFONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(cur, w / 2, h / 2 + 4);
  });
  const face = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: .45, metalness: .1, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: .7 });
  const side = new THREE.MeshStandardMaterial({ color: '#8a6420', metalness: .6, roughness: .3 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, .22), [side, side, side, side, face, side]);
  m.userData.face = face;
  m.userData.setText = (t) => { if (t === cur) return; cur = t; tex.userData.draw(tex.userData.ctx, 256, 140); tex.needsUpdate = true; };
  return m;
}
function decrypt(final, t, tReveal, id) {
  const step = Math.floor(Math.max(0, t) / .05);
  return Array.from(final).map((ch, j) => {
    if (t >= tReveal + j * .07) return ch; if (!/[0-9]/.test(ch)) return ch;
    return String(Math.floor(hash(step * 7.13 + j * 3.1 + id * 11.7) * 10));
  }).join('');
}
const fmt = (v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
const qiTex = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `700 200px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffb931'; g.shadowBlur = 26; g.fillStyle = '#ffd36a'; g.fillText('气', w / 2, h / 2 + 8); });
const QI = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: qiTex, transparent: true, toneMapped: false, depthWrite: false })); scene.add(QI);
const VEC = []; for (let k = 0; k < NV; k++) { const t = numTile(fmt(vecVals[k])); scene.add(t); VEC.push(t); }
// 整排向量（拉远后补齐）
const VROW = new THREE.InstancedMesh(new RoundedBoxGeometry(TS, .22, TS * .55, 2, .08), new THREE.MeshStandardMaterial({ color: '#ffc449', emissive: new THREE.Color('#c88a18'), emissiveIntensity: .5, metalness: .4, roughness: .3 }), FC);
scene.add(VROW);
// 积：小金块
const PROD = []; for (let k = 0; k < NV; k++) { const m = new THREE.Mesh(new RoundedBoxGeometry(.9, .5, .9, 2, .12), new THREE.MeshStandardMaterial({ color: '#ffd36a', emissive: new THREE.Color('#ffb931'), emissiveIntensity: .8, metalness: .3, roughness: .3 })); scene.add(m); PROD.push(m); }
// 32 层：一层算完，上面叠出下一层
const NL = 32, LY0 = MATO.y + 2.4, LDY = 1.25;
const slabTex = canvasTex(512, 640, (g, w, h) => {
  g.fillStyle = '#1f2766'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < FR; i++) for (let j = 0; j < FC; j++) {
    const a = Math.abs(hash(i * 13 + j * 29 + 5) * 2 - 1);
    g.fillStyle = `rgba(${120 + a * 60},${140 + a * 50},255,${.15 + a * .4})`;
    g.fillRect(i / FR * w + 2, j / FC * h + 2, w / FR - 4, h / FC - 4);
  }
});
const SLABS = [];
for (let k = 0; k < NL; k++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(FR * P, .28, FC * P), new THREE.MeshStandardMaterial({ color: '#8f9cf0', map: slabTex, emissive: new THREE.Color('#ffb931'), emissiveIntensity: 0, metalness: .5, roughness: .3, transparent: true }));
  scene.add(m); SLABS.push(m);
  // 落进 HBM 时一层拆成 5 条，分别落进 5 块 HBM（每层权重分散存在全部 HBM 里）
  m.userData.shards = [0, 1, 2, 3, 4].map(() => { const sh = new THREE.Mesh(new THREE.BoxGeometry(FR * P / 5, .28, FC * P), m.material); sh.visible = false; scene.add(sh); return sh; });
}
const LT = (k) => T.scale + 2.7 + 2.3 * (1 - Math.pow(1 - k / (NL - 1), 1.7)); // 第 k 层出现的时间（越来越快）
const TOPY = LY0 + (NL - 1) * LDY + .14;

// 候选打分：塔顶长出候选柱
const SCORE = new THREE.Group(); SCORE.position.set(MATO.x, TOPY, MATO.z + 12); scene.add(SCORE);
const CANDS = [['散', .62], ['中', .21], ['分', .09], ['吸', .03], ['里', .02]];
const BARS = [];
const pickRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, .2, 10, 48), new THREE.MeshBasicMaterial({ color: '#ffc449', toneMapped: false })); SCORE.add(pickRing);
const TAILN = 360;
const TAIL = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1, 1.1), new THREE.MeshStandardMaterial({ color: '#4250a6', roughness: .4, metalness: .3 }), TAILN); SCORE.add(TAIL);
CANDS.forEach(([ch, p], i) => {
  const bar = new THREE.Mesh(new RoundedBoxGeometry(3.2, 1, 3.2, 3, .3), new THREE.MeshStandardMaterial({ color: '#5468c9', metalness: .35, roughness: .3, emissive: new THREE.Color('#3d4fb0'), emissiveIntensity: .2 }));
  const x = [0, -3.9, 3.9, -7.8, 7.8][i]; bar.position.set(x, 0, 0); SCORE.add(bar);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => {
    g.font = `700 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e5e9ff'; g.fillText(ch, w / 2, h / 2 + 10); }), transparent: true, toneMapped: false, depthWrite: false }));
  SCORE.add(lab); BARS.push({ bar, lab, p, x });
});

// =====================================================================
// 3. 芯片封装：计算芯片（不透明硅片）+ 6 个 HBM 位置（5 个启用），连线在中介层上（间距放大示意）
// =====================================================================
const CHIP = new THREE.Group(); CHIP.position.set(200, 0, 0); scene.add(CHIP);
const C0 = CHIP.position; const chipPt = (x, y, z) => v3(C0.x + x, C0.y + y, C0.z + z);
const SUB = { x: 64, z: 84, h: 2.2 }, INT = { x: 36, z: 64, h: .6 }, DIE = { x: 28, z: 24, h: 2.4 }, HBM = { x: 8.6, z: 11, h: 2.4 };
const GAPH = 5.0, HBM_OFF = 2;
const zSub = SUB.h, zInt = zSub + INT.h, zDie = zInt + DIE.h;
const hbmPos = []; for (const sz of [-1, 1]) for (const ix of [-1, 0, 1]) hbmPos.push([ix * (HBM.x + .9), sz * (DIE.z / 2 + GAPH + HBM.z / 2)]);
const ACTIVE = [0, 1, 3, 4, 5];
{
  const subTex = canvasTex(512, 672, (g, w, h) => { g.fillStyle = '#1b352f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(220,190,110,${.04 + hash(i) * .08})`; g.fillRect(hash(i + 1) * w, hash(i + 2) * h, 2, 2); } });
  const sub = new THREE.Mesh(new RoundedBoxGeometry(SUB.x, SUB.h, SUB.z, 3, .5), new THREE.MeshStandardMaterial({ map: subTex, roughness: .6, metalness: .2 }));
  sub.position.y = SUB.h / 2; CHIP.add(sub);
  const capG = new THREE.BoxGeometry(1.6, .7, .8), capB = new THREE.MeshStandardMaterial({ color: '#7a6a55', roughness: .6 }), capE = new THREE.MeshStandardMaterial({ color: '#d9c08a', metalness: .9, roughness: .3 }), endG = new THREE.BoxGeometry(.35, .74, .84);
  for (let i = 0; i < 60; i++) {
    const side = i % 4, k = Math.floor(i / 4), along = -28 + (k % 15) * 4.0; let x, z;
    if (side === 0) { x = along * .95; z = SUB.z / 2 - 3.5; } else if (side === 1) { x = along * .95; z = -SUB.z / 2 + 3.5; }
    else if (side === 2) { x = SUB.x / 2 - 3.5; z = along * 1.3; } else { x = -SUB.x / 2 + 3.5; z = along * 1.3; }
    if (Math.abs(x) < INT.x / 2 + 2 && Math.abs(z) < INT.z / 2 + 2) continue;
    const cap = new THREE.Group(); const e1 = new THREE.Mesh(endG, capE), e2 = new THREE.Mesh(endG, capE); e1.position.x = -.8; e2.position.x = .8;
    cap.add(new THREE.Mesh(capG, capB), e1, e2); cap.position.set(x, SUB.h + .35, z); if (side > 1) cap.rotation.y = Math.PI / 2; CHIP.add(cap);
  }
  // 中介层：表面画出 HBM → 计算芯片的细连线（实际在中介层内部；间距放大示意）
  const S = 24; // px / 单位
  const intTex = canvasTex(INT.x * S, INT.z * S, (g, w, h) => {
    g.fillStyle = '#4e536f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(255,255,255,${hash(i) * .05})`; g.fillRect(hash(i + 3) * w, hash(i + 4) * h, 1.5, 1.5); }
    for (const [hx, hz] of hbmPos) {
      const s = Math.sign(hz), z0 = (s * (DIE.z / 2 - .6) + INT.z / 2) * S, z1 = (s * (DIE.z / 2 + GAPH + .8) + INT.z / 2) * S;
      for (let l = 0; l < 36; l++) {
        const x = (hx - HBM.x * .42 + l * HBM.x * .84 / 35 + INT.x / 2) * S;
        g.strokeStyle = 'rgba(214,170,110,.55)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, z0); g.lineTo(x, z1); g.stroke();
      }
    }
  });
  const inter = new THREE.Mesh(new THREE.BoxGeometry(INT.x, INT.h, INT.z), [
    new THREE.MeshStandardMaterial({ color: '#5a5f7c', metalness: .6, roughness: .3 }), new THREE.MeshStandardMaterial({ color: '#5a5f7c', metalness: .6, roughness: .3 }),
    new THREE.MeshStandardMaterial({ map: intTex, metalness: .55, roughness: .3 }), new THREE.MeshStandardMaterial({ color: '#5a5f7c' }),
    new THREE.MeshStandardMaterial({ color: '#5a5f7c', metalness: .6, roughness: .3 }), new THREE.MeshStandardMaterial({ color: '#5a5f7c', metalness: .6, roughness: .3 })]);
  inter.position.y = zSub + INT.h / 2; CHIP.add(inter);
}
// HBM：8 层 DRAM + 底层逻辑，层与层之间有细缝（厚度示意）
const HBMS = [];
for (const [x, z] of hbmPos) {
  const g = new THREE.Group(); g.position.set(x, zInt, z); const layers = [];
  for (let l = 0; l < 9; l++) {
    const th = HBM.h / 9;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(HBM.x, th * .74, HBM.z), new THREE.MeshPhysicalMaterial({ color: l === 0 ? '#2b2e4a' : '#5b648f', metalness: .8, roughness: .2, clearcoat: .5, emissive: GOLD.clone(), emissiveIntensity: 0 }));
    slab.position.y = (l + .5) * th; g.add(slab); layers.push(slab);
    if (l > 0) { const gap = new THREE.Mesh(new THREE.BoxGeometry(HBM.x - .2, th * .26, HBM.z - .2), new THREE.MeshStandardMaterial({ color: '#15172a', roughness: .8 })); gap.position.y = l * th; g.add(gap); }
  }
  g.userData.layers = layers; CHIP.add(g); HBMS.push(g);
}
// 计算芯片：不透明硅片，表面是 132 个计算单元的版图
const SMC = 12, SMR = 11;
const smRect = (r, c) => { const cw = (DIE.x - 2.2) / SMC, ch = (DIE.z - 3.6) / SMR; return { x: -DIE.x / 2 + 1.1 + (c + .5) * cw, z: -DIE.z / 2 + 1.8 + (r + .5) * ch + (r > 4 ? .9 : -.1), w: cw * .84, h: ch * .78 }; };
const dieTex = canvasTex(1120, 960, (g, w, h) => {
  const S = w / DIE.x;
  g.fillStyle = '#161a36'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(160,170,255,${hash(i) * .05})`; g.fillRect(hash(i + 1) * w, hash(i + 2) * h, 2, 2); }
  for (let i = 0; i < 120; i++) { g.fillStyle = 'rgba(200,190,140,.35)'; const u = i / 120; g.fillRect(u * w, 6, 4, 4); g.fillRect(u * w, h - 10, 4, 4); g.fillRect(6, u * h, 4, 4); g.fillRect(w - 10, u * h, 4, 4); }
  const l2 = smRect(5, 0); g.fillStyle = '#2a2452'; g.fillRect(1.1 * S, (l2.z + DIE.z / 2 - .95) * S, (DIE.x - 2.2) * S, .7 * S);
  for (let k = 0; k < 60; k++) { g.fillStyle = 'rgba(160,140,255,.18)'; g.fillRect((1.2 + k * .43) * S, (l2.z + DIE.z / 2 - .9) * S, .3 * S, .6 * S); }
  for (let r = 0; r < SMR; r++) for (let c = 0; c < SMC; c++) {
    const q = smRect(r, c), X = (q.x - q.w / 2 + DIE.x / 2) * S, Y = (q.z - q.h / 2 + DIE.z / 2) * S, ww = q.w * S, hh = q.h * S;
    g.fillStyle = '#242b58'; g.fillRect(X, Y, ww, hh); g.strokeStyle = 'rgba(140,155,240,.45)'; g.lineWidth = 2; g.strokeRect(X + 1, Y + 1, ww - 2, hh - 2);
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { g.fillStyle = '#323b78'; g.fillRect(X + ww * (.1 + a * .45), Y + hh * (.12 + b * .44), ww * .35, hh * .32); }
    g.fillStyle = 'rgba(180,190,255,.25)'; g.fillRect(X + ww * .1, Y + hh * .5, ww * .8, 1.5);
  }
});
// V6.3：硅片表面的发光走线（计算单元之间的互连、L2、边缘密封环），等待时冷紫色缓慢呼吸
const dieGlowTex = canvasTex(1120, 960, (g, w, h) => {
  const S = w / DIE.x; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(165,145,255,1)'; g.lineWidth = 3;
  for (let r = 0; r <= SMR; r++) { const q = smRect(Math.min(r, SMR - 1), 0); const y = (q.z + (r === SMR ? q.h / 2 + .25 : -q.h / 2 - .25) + DIE.z / 2) * S; g.beginPath(); g.moveTo(1.0 * S, y); g.lineTo((DIE.x - 1.0) * S, y); g.stroke(); }
  for (let c = 0; c <= SMC; c++) { const q = smRect(0, Math.min(c, SMC - 1)); const x = (q.x + (c === SMC ? q.w / 2 + .13 : -q.w / 2 - .13) + DIE.x / 2) * S; g.beginPath(); g.moveTo(x, 1.2 * S); g.lineTo(x, (DIE.z - 1.2) * S); g.stroke(); }
  for (let r = 0; r <= SMR; r++) for (let c = 0; c <= SMC; c++) { const q = smRect(Math.min(r, SMR - 1), Math.min(c, SMC - 1)); g.fillStyle = 'rgba(220,210,255,1)';
    g.beginPath(); g.arc((q.x + (c === SMC ? q.w / 2 + .13 : -q.w / 2 - .13) + DIE.x / 2) * S, (q.z + (r === SMR ? q.h / 2 + .25 : -q.h / 2 - .25) + DIE.z / 2) * S, 3, 0, 7); g.fill(); }
  const l2 = smRect(5, 0); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(120,100,255,.2)'); gr.addColorStop(.5, 'rgba(150,130,255,.75)'); gr.addColorStop(1, 'rgba(120,100,255,.2)');
  g.fillStyle = gr; g.fillRect(1.1 * S, (l2.z + DIE.z / 2 - .95) * S, (DIE.x - 2.2) * S, .7 * S);
  g.strokeStyle = 'rgba(170,150,255,.8)'; g.lineWidth = 4; g.strokeRect(.45 * S, .45 * S, (DIE.x - .9) * S, (DIE.z - .9) * S);
});
const dieMatTop = new THREE.MeshPhysicalMaterial({ map: dieTex, metalness: .6, roughness: .18, clearcoat: 1, clearcoatRoughness: .05, iridescence: .85, iridescenceIOR: 1.8, iridescenceThicknessRange: [180, 620],
  emissive: new THREE.Color('#ffffff'), emissiveMap: dieGlowTex, emissiveIntensity: .5 });
const dieLight = new THREE.PointLight('#c8b8ff', 0, 110, 1.4); dieLight.position.set(C0.x + 2, 34, C0.z - 4); scene.add(dieLight);
const RIPPLE = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 96), new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
RIPPLE.rotation.x = -Math.PI / 2; RIPPLE.visible = false;
const dieMatSide = new THREE.MeshStandardMaterial({ color: '#2a2f52', metalness: .6, roughness: .3 });
const die = new THREE.Mesh(new THREE.BoxGeometry(DIE.x, DIE.h, DIE.z), [dieMatSide, dieMatSide, dieMatTop, dieMatSide, dieMatSide, dieMatSide]);
die.position.y = zInt + DIE.h / 2; CHIP.add(die); RIPPLE.position.set(0, zDie + .06, 0); CHIP.add(RIPPLE);
// 硅片边缘一圈细细的冷光
{ const em = new THREE.MeshBasicMaterial({ color: '#9b8cff', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); globalThis.DIE_EDGE = em;
  for (const [w, d, x, z] of [[DIE.x + .1, .1, 0, DIE.z / 2], [DIE.x + .1, .1, 0, -DIE.z / 2], [.1, DIE.z + .1, DIE.x / 2, 0], [.1, DIE.z + .1, -DIE.x / 2, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .06, d), em); m.position.set(x, zDie + .01, z); CHIP.add(m); } }
const SMO = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), SMR * SMC);
{ let k = 0; for (let r = 0; r < SMR; r++) for (let c = 0; c < SMC; c++, k++) { const q = smRect(r, c); _q.setFromAxisAngle(v3(1, 0, 0), -Math.PI / 2); _m.compose(_p.set(q.x, zDie + .03, q.z), _q, _s.set(q.w, q.h, 1)); SMO.setMatrixAt(k, _m); SMO.setColorAt(k, _c.setRGB(0, 0, 0)); } }
CHIP.add(SMO);
const SMHUE = []; for (let i = 0; i < 8; i++) SMHUE.push(new THREE.Color().setHSL(((i * 37) % 360) / 360, .7, .62));
function setSMs(fn) { let k = 0; for (let r = 0; r < SMR; r++) for (let c = 0; c < SMC; c++, k++) { const v = fn(r, c); if (v && v.isColor) SMO.setColorAt(k, v); else SMO.setColorAt(k, _c.copy(GOLD).multiplyScalar(clamp(v) * 1.3)); } SMO.instanceColor.needsUpdate = true; }
function setHBM(fn) { HBMS.forEach((h, i) => { const on = i !== HBM_OFF; h.userData.layers.forEach((s, l) => { s.material.emissiveIntensity = on ? clamp(fn(i, l)) * .9 : 0; }); }); }
// 数据块：沿连线排队流进计算芯片
const PK_LANES = 18, PK_PER = 9, PKN = ACTIVE.length * PK_LANES * PK_PER;
const PK = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .14, .6), new THREE.MeshStandardMaterial({ color: '#e8a83a', emissive: new THREE.Color('#ffb931'), emissiveIntensity: .28, metalness: .2, roughness: .4 }), PKN);
CHIP.add(PK);
// 各人的上下文缓存（批处理时，彩色小块，单独读）
const KVN = ACTIVE.length * 8 * 4;
const KV = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .12, .3), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), KVN); CHIP.add(KV);
function setPackets(t, flowOn, kvOn = 0) {
  let k = 0; const span = GAPH + 1.6;
  for (const hi of ACTIVE) {
    const [hx, hz] = hbmPos[hi], s = Math.sign(hz);
    for (let l = 0; l < PK_LANES; l++) for (let n = 0; n < PK_PER; n++, k++) {
      const x = hx - HBM.x * .42 + l * HBM.x * .84 / (PK_LANES - 1);
      const u = (((t * .55 + n / PK_PER + hash(l * 7 + hi * 13) * .9) % 1) + 1) % 1; // 0：HBM 下方 → 1：计算芯片下方
      const zz = s * (DIE.z / 2 + GAPH + .8 - u * span);
      const on = flowOn(u, hi, l, n);
      _s.set(on > .02 ? 1 : 0, on > .02 ? 1 : 0, on > .02 ? .3 + .7 * on : 0);
      _m.compose(_p.set(x, zInt + .1, zz), _q.identity(), _s); PK.setMatrixAt(k, _m);
    }
  }
  PK.instanceMatrix.needsUpdate = true;
  let q = 0;
  for (const hi of ACTIVE) { const [hx, hz] = hbmPos[hi], s = Math.sign(hz);
    for (let a = 0; a < 8; a++) for (let n = 0; n < 4; n++, q++) {
      const x = hx - HBM.x * .45 + (a + .5) * HBM.x * .9 / 8 + .1;
      const u = (((t * .42 + n / 4 + a * .13 + hi * .07) % 1) + 1) % 1, zz = s * (DIE.z / 2 + GAPH + .8 - u * span);
      const on = kvOn > 0.02; _s.setScalar(on ? kvOn : 0);
      _m.compose(_p.set(x, zInt + .22, zz), _q.identity(), _s); KV.setMatrixAt(q, _m); KV.setColorAt(q, SMHUE[a]);
    } }
  KV.instanceMatrix.needsUpdate = true; KV.instanceColor.needsUpdate = true;
}
// 提问卡（批处理）
const QS = ['天空为什么是蓝色的？', '番茄炒蛋怎么做？', '帮我写段周报', '猫为什么怕黄瓜？', '把这句翻成英文', '给我起个网名', '明天穿什么？', '黑洞是什么？'];
const NEXT = ['散', '先', '本', '猫', 'T', '星', '看', '黑'];
const CARDS = QS.map((q, i) => { const tex = canvasTex(560, 200, () => { });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
  m.userData = { tex, q, nx: NEXT[i], i, lit: -1 }; CHIP.add(m); return m; });
function drawCard(card, lit) {
  if (Math.abs(card.userData.lit - lit) < .02) return; card.userData.lit = lit;
  const g = card.userData.tex.userData.ctx, w = 560, h = 200; g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(20,24,64,.9)'; rr(g, 6, 6, w - 12, h - 12, 36); g.fill();
  g.strokeStyle = SMHUE[card.userData.i].getStyle(); g.globalAlpha = .9; g.lineWidth = 5; rr(g, 6, 6, w - 12, h - 12, 36); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = SMHUE[card.userData.i].getStyle(); g.beginPath(); g.arc(62, 70, 26, 0, 7); g.fill();
  g.fillStyle = '#e8ebff'; g.font = `700 44px ${FONT}`; g.fillText(card.userData.q, 108, 86);
  g.fillStyle = 'rgba(220,225,255,.6)'; g.font = `500 42px ${FONT}`; g.fillText('AI：', 40, 162);
  if (lit > 0) { g.fillStyle = `rgba(255,205,100,${lit})`; g.font = `700 52px ${FONT}`; g.fillText(card.userData.nx, 118, 164); }
  card.userData.tex.needsUpdate = true;
}
const threads = new THREE.Group(); CHIP.add(threads);
CARDS.forEach((c, i) => threads.add(new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 1, 6), new THREE.MeshBasicMaterial({ color: SMHUE[i], toneMapped: false, transparent: true, depthWrite: false }))));

// =====================================================================
// 后期：景深 + 很轻的辉光
// =====================================================================
const composer = new EffectComposer(renderer); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bokehPass = new BokehPass(scene, camera, { focus: 30, aperture: 0.0016, maxblur: 0.012 }); composer.addPass(bokehPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.38, 0.45, 0.9); composer.addPass(bloom);
composer.addPass(new OutputPass());

// =====================================================================
// 叠字层
// =====================================================================
const ov = document.getElementById('ov');
const cueEls = new Map();
function cue(id, html, cls, top, extra = '') { const el = document.createElement('div'); el.className = 'cue ' + cls; el.style.cssText = `top:${top}px;${extra}`; el.innerHTML = html; ov.appendChild(el); cueEls.set(id, el); return el; }
function showCue(id, a, dy = 0) { const el = cueEls.get(id); el.style.opacity = a; el.style.transform = `translateY(${dy}px)`; }
const SUBS = [ // 新时间轴（V6.2，55.2 秒）：0–6.5 秒只有画面和大字问题
  [6.5, 9.1, '把「气」当作一个 token：<br>它先变成<span class="g">一长串数字</span>，'],
  [9.1, 12.1, '再和模型存的数，<br>一对一对<span class="g">相乘</span>、<span class="g">加</span>起来。'],
  [12.1, 13.5, '乘、加、乘、加……'],
  [13.5, 16.4, '每个 token，约 <span class="g">75 亿次乘加</span>，<br>一层接一层。'],
  [16.4, 19.6, '给 12 万多个候选打分，<br>挑出下一个字：「<span class="g">散</span>」。'],
  [19.6, 22.2, '模型存的这些数，<br>放在旁边的内存 <span class="g">HBM</span> 里：'],
  [22.2, 24.8, '约 <span class="g">15 GB</span>；<br>芯片上只放得下几十 MB。'],
  [24.8, 27.0, '每吐一个字，<br>都得<span class="c">重搬一遍</span>。'],
  [27.0, 31.5, '放慢 1000 倍看：<br>搬，要 <span class="c">4.5 秒</span>——'],
  [31.65, 33.6, '算，<span class="g">一闪</span>就完。'],
  [33.6, 35.8, '芯片最花时间的不是算，<br>是<span class="c">等数</span>。'],
  [35.8, 39.4, '于是服务器把很多人的问题<br>放在<span class="g">一起算</span>：'],
  [39.4, 42.8, '模型的数搬一趟，<br><span class="g">几十个人一起用</span>。'],
  [42.8, 45.8, '分开算，模型的数要搬 32 趟；<br>一起算，只搬 <span class="g">1 趟</span>。'],
  [45.8, 49.6, '所以 AI 芯片旁边，要贴满<br><span class="g">带宽最高</span>（每秒搬得最多）的内存。'],
];


SUBS.forEach(([a, b, h], i) => cue('s' + i, h, 'sub', 1270));
cue('q', '<span style="display:inline-block;background:rgba(48,30,18,.72);padding:22px 40px;border-radius:30px">AI 生成回答的文字时，<br><span class="g">究竟发生了什么</span>？</span>', 'big', 1200, 'font-size:80px');
cue('end', '<span style="display:inline-block;background:rgba(48,30,18,.9);padding:20px 36px;border-radius:30px">AI 吐出每个字之前，<br>芯片最花时间的<br>不是算——<span class="g">是搬</span>。</span>', 'big', 130, 'font-size:84px');
const NOTE = (s) => `<span style="background:rgba(12,14,44,.66);padding:4px 16px;border-radius:10px">${s}</span>`;
cue('n_tease', NOTE('理论下限 · 80 亿参数模型 · BF16 · 一块 H100 SXM · 只服务一个人'), 'note', 1520, 'font-size:28px');
cue('n_tokdef', NOTE('token：AI 每次吐出的一小段（这里画成一个字，示意）'), 'note', 1572, 'font-size:28px');
cue('n_tok', NOTE('示意：把「气」画成一个 token · 实际 4096 个数，这里画 8 个'), 'note', 1520, 'font-size:28px');
cue('n_san', '<span style="background:rgba(18,21,48,.88);padding:10px 28px;border-radius:22px;border:2px solid rgba(255,255,255,.12)">…更容易被空气<span class="g">散</span><span style="color:#ffc449">｜</span></span>', 'note', 165, 'font-size:56px;color:#e4e8f8');
cue('n_ops', NOTE('另有和前文比对等运算（上下文越长越多）· 嵌入表只查不算'), 'note', 1520, 'font-size:28px');
cue('n_scr', NOTE('共 128256 个候选 · 分数为示意'), 'note', 1520, 'font-size:30px');
cue('n_hbm', NOTE('15 GB ≈ 75 亿个数 × 2 字节 · 厚度、间距为示意'), 'note', 1520, 'font-size:28px');
cue('n_slow', NOTE('理论下限 · 80 亿参数模型 · BF16 · 一块 H100 SXM · 只服务一个人'), 'note', 1520, 'font-size:27px');
cue('n_slow2', NOTE('示意：实际边搬边算，算的时间攒到最后一起画'), 'note', 1520, 'font-size:28px');
cue('n_batch', NOTE('业内叫「批处理」· 8 张卡代表 32 人'), 'note', 1520, 'font-size:29px');
cue('n_batch2', NOTE('斜纹：各人的上下文缓存仍要各读各的，吞吐不一定同比增长'), 'note', 1520, 'font-size:27px');
cue('n_end', NOTE('说的是：逐个 token 生成、同时服务的人不太多时'), 'note', 515, 'font-size:32px');
cue('n_lay', '', 'note', 1520, 'font-size:30px');
const tagTok = document.createElement('div'); tagTok.className = 'tag'; tagTok.innerHTML = 'token'; ov.appendChild(tagTok);
const tagHBM = document.createElement('div'); tagHBM.className = 'tag'; tagHBM.innerHTML = '内存 HBM<br><span style="font-size:30px;font-weight:400">模型的数存在这里</span>'; ov.appendChild(tagHBM);
const tagDIE = document.createElement('div'); tagDIE.className = 'tag cool'; tagDIE.innerHTML = '计算芯片<br><span style="font-size:30px;font-weight:400">在这里乘、加（版图示意）</span>'; ov.appendChild(tagDIE);
const lblMac = document.createElement('div'); lblMac.className = 'tag eq'; lblMac.style.cssText += 'font-size:46px;border-color:rgba(255,196,73,.8)'; ov.appendChild(lblMac);
// 时间轨：开场「算 vs 搬」、慢放时钟、批处理「32 趟 vs 1 趟」
const TL = document.createElement('div'); TL.style.cssText = 'position:absolute;left:0;top:200px;width:1080px;height:520px;opacity:0';
TL.innerHTML = `<div id="tlbg" style="position:absolute;left:70px;top:-30px;width:940px;height:520px;border-radius:30px;background:rgba(12,14,44,.62);border:1px solid rgba(255,255,255,.08)"></div>
 <div id="clk" style="position:absolute;left:110px;top:0;font-weight:700;font-size:34px;color:#cfd6ff;opacity:0">
   <span style="background:rgba(255,255,255,.1);border:2px solid rgba(255,255,255,.25);padding:4px 16px;border-radius:24px">慢放 1000 倍：演示 1 秒 = 实际 1 毫秒</span>
   <span id="clkv" class="eq" style="margin-left:22px;font-size:60px;color:#fff;vertical-align:-6px">0.00 毫秒</span></div>
 <div class="row" id="rA" style="position:absolute;left:110px;top:100px;width:860px">
   <div id="rAl" class="tll">算</div>
   <div style="position:relative;margin-top:14px;height:30px;width:760px;border-radius:15px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14)">
     <div id="rAf" style="position:absolute;left:0;top:0;height:30px;border-radius:15px;background:#ffc449;width:0"></div>
 <div id="rAk" style="position:absolute;top:0;height:30px;border-radius:0 15px 15px 0;background:repeating-linear-gradient(45deg,rgba(255,154,92,.85) 0 5px,rgba(255,154,92,.25) 5px 10px);width:0"></div>
     <div id="rAh" style="position:absolute;top:-7px;width:44px;height:44px;border-radius:22px;background:radial-gradient(circle,#fff6d8 0,#ffc449 45%,rgba(255,196,73,0) 72%);opacity:0"></div></div>
   <div id="rAv" class="eq" style="margin-top:10px;font-size:40px;color:#ffd879;text-shadow:0 2px 10px #000"></div></div>
 <div class="row" id="rB" style="position:absolute;left:110px;top:290px;width:860px">
   <div id="rBl" class="tll">搬</div>
   <div id="rBt" style="position:relative;margin-top:14px;height:30px;width:760px;border-radius:15px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);overflow:hidden">
     <div id="rBf" style="position:absolute;left:0;top:0;height:30px;background:linear-gradient(90deg,#ff9a5c,#ff6f55);width:0"></div>
     <div id="rBg" style="position:absolute;left:0;top:0;height:30px;background:#ffc449;width:0"></div>
     <div id="rBs" style="position:absolute;inset:0"></div></div>
   <div id="rBv" class="eq" style="margin-top:10px;font-size:40px;color:#ffb3a1;text-shadow:0 2px 10px #000"></div></div>`;
ov.appendChild(TL);
const $ = (id) => TL.querySelector('#' + id);
{ const s = $('rBs'); for (let i = 1; i < 32; i++) { const d = document.createElement('div'); d.style.cssText = `position:absolute;top:0;bottom:0;left:${i * 760 / 32 - 1}px;width:2px;background:rgba(20,20,50,.7);opacity:0`; s.appendChild(d); } }
const BW = 760; // 4.5 ms

function placeTag(el, p, dx, dy) { el.style.left = clamp(p.x + dx, 40, 1040 - el.offsetWidth) + 'px'; el.style.top = clamp(p.y + dy, 200, 1180 - el.offsetHeight) + 'px'; }
function project(obj, local) { obj.updateWorldMatrix(true, false); camera.updateMatrixWorld(); const p = local.clone(); obj.localToWorld(p); p.project(camera); return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * H }; }
function projW(p0) { camera.updateMatrixWorld(); const p = p0.clone().project(camera); return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * H }; }

// =====================================================================
// 镜头
// =====================================================================
function camAt(pos, look, fov = 36) { camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look); }
function camPath(u, A, B) { camAt(A.p.clone().lerp(B.p, u), A.l.clone().lerp(B.l, u), lerp(A.f ?? 36, B.f ?? 36, u)); }
function camSpline(t, keys) {
  if (!keys._c) { keys._c = new THREE.CatmullRomCurve3(keys.map(k => k[1]), false, 'centripetal'); keys._l = new THREE.CatmullRomCurve3(keys.map(k => k[2]), false, 'centripetal'); }
  const n = keys.length; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const f = smooth(clamp((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))) * .5 + clamp((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])) * .5;
  const u = (i + f) / (n - 1);
  camAt(keys._c.getPoint(u), keys._l.getPoint(u), lerp(keys[i][3] ?? 38, keys[i + 1][3] ?? 38, f));
}
function focusOn(pt, aperture = .0016, maxblur = .012) { bokehPass.uniforms.focus.value = camera.position.distanceTo(pt); bokehPass.uniforms.aperture.value = aperture; bokehPass.uniforms.maxblur.value = maxblur; }
const M = (x, y, z) => v3(MATO.x + x, MATO.y + y, MATO.z + z);
const VX0 = rowX(0), FZ = colZ(FC - 1); // 第 0 行、最前一列
// 矩阵世界：从 6.8 到 24.4 一个连续镜头
const MATCAM = [
  [6.8, v3(VX0 + 5, MATO.y + 11, FZ + 31), v3(VX0, MATO.y + 8.2, FZ + 1), 34],
  [9.8, v3(VX0 + 9, MATO.y + 12, FZ + 26), v3(VX0, MATO.y + 4, FZ - 6), 36],
  [11.6, v3(VX0 + 10, MATO.y + 8.5, FZ + 17), v3(VX0 + 1, MATO.y + 2, FZ - 6), 36],
  [13.6, v3(VX0 + 14, MATO.y + 12, FZ + 22), v3(VX0 + 6, MATO.y + 1.5, FZ - 7), 36],
  [15.0, v3(VX0 + 20, MATO.y + 18, FZ + 30), v3(VX0 + 10, MATO.y + 1, FZ - 10), 38],
  [16.8, v3(MATO.x + 40, MATO.y + 46, MATO.z + 118), v3(MATO.x + 4, MATO.y + 2, MATO.z), 40],
  [18.6, v3(MATO.x + 56, MATO.y + 34, MATO.z + 180), v3(MATO.x, MATO.y + 4, MATO.z), 40],
  [20.2, v3(MATO.x + 16, TOPY + 22, MATO.z + 96), v3(MATO.x, TOPY + 2, MATO.z + 8), 40],
  [22.4, v3(MATO.x - 4, TOPY + 14, SCORE.position.z + 62), v3(MATO.x, TOPY + 5.6, SCORE.position.z), 40],
  [24.4, v3(MATO.x + 3, TOPY + 15, SCORE.position.z + 56), v3(MATO.x, TOPY + 5.6, SCORE.position.z), 40],
  [25.4, chipPt(44, 120, 190), chipPt(0, 50, 0), 40],
  [26.8, chipPt(34, 62, 118), chipPt(0, 6, 0), 40],
  [29.6, chipPt(24, 46, 90), chipPt(0, 1, 2), 38],
  [31.8, chipPt(6, 17, 31), chipPt(0, 2.8, 13.5), 36],
  [36.3, chipPt(3, 13, 22), chipPt(0, 3, 7), 36],
  [38.4, chipPt(-2, 22, 40), chipPt(0, 2, 2), 38],
  [40.6, chipPt(-6, 36, 66), chipPt(0, 6, 0), 38],
  [42.2, chipPt(-4, 48, 100), chipPt(0, 15, 0), 40],
  [46.7, chipPt(4, 46, 96), chipPt(0, 14, 0), 40],
  [50.6, chipPt(12, 50, 104), chipPt(0, 10, 0), 40],
  [54.4, chipPt(26, 64, 96), chipPt(0, 0, 0), 40],
];

const flashEl = document.createElement('div');
flashEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 45%,rgba(255,246,220,1) 0%,rgba(255,214,140,.8) 35%,rgba(140,110,255,.3) 75%,rgba(60,50,160,0) 100%)';
document.getElementById('stage').insertBefore(flashEl, ov);
const CUTS = [[T.vec, .9], [T.end, .8]];
function flashAmp(t) { let a = 0; for (const [c, k] of CUTS) { if (t < c && t > c - .14) a = Math.max(a, k * Math.pow(ramp(t, c - .14, c), 2)); if (t >= c && t < c + .32) a = Math.max(a, k * Math.pow(1 - ramp(t, c, c + .32), 2)); } return a; }

function hideAll() {
  for (const [id] of cueEls) showCue(id, 0);
  [tagTok, tagHBM, tagDIE, lblMac].forEach(e => e.style.opacity = 0); TL.style.opacity = 0;
  tagDIE.innerHTML = '计算芯片<br><span style="font-size:30px;font-weight:400">在这里乘、加（版图示意）</span>';
  bloom.strength = .38; dieLight.intensity = 0; RIPPLE.visible = false; QI.visible = false; VEC.forEach(v => v.visible = false); PROD.forEach(p => p.visible = false); VROW.visible = false;
  MAT.visible = false; SLABS.forEach(s => { s.visible = false; s.userData.shards.forEach(h => h.visible = false); }); SCORE.visible = false;
  CARDS.forEach(c => c.visible = false); threads.visible = false;
  setPackets(0, () => 0, 0); setSMs(() => 0); setHBM(() => 0);
}
// V6.1：新时间轴 tn → 场景时间 s（开场重做；矩阵段加速；之后整体提前 5.9 秒）
const WK = [[6.5, 6.8], [9.1, 9.8], [12.1, 13.0], [13.5, 15.0], [16.4, 20.2], [19.6, 24.4]];
const SHIFT = 4.8, OUT_NEW = T.out - SHIFT;
function warp(tn) { if (tn <= WK[0][0]) return WK[0][1]; for (let i = 0; i < WK.length - 1; i++) if (tn < WK[i + 1][0]) return lerp(WK[i][1], WK[i + 1][1], (tn - WK[i][0]) / (WK[i + 1][0] - WK[i][0])); return tn + SHIFT; }
const CUTN = [[6.5, .9], [T.end - SHIFT, .8]];
function flashN(t) { let a = 0; for (const [c, k] of CUTN) { if (t < c && t > c - .14) a = Math.max(a, k * Math.pow(ramp(t, c - .14, c), 2)); if (t >= c && t < c + .32) a = Math.max(a, k * Math.pow(1 - ramp(t, c, c + .32), 2)); } return a; }
let TN = 0;
function setTime(tn) {
  TN = tn; hideAll();
  SUBS.forEach(([a, b], i) => { const fi = ramp(tn, a, a + .18), fo = 1 - ramp(tn, b - .15, b); if (tn >= a && tn < b) showCue('s' + i, Math.min(fi, fo), (1 - easeOut(fi)) * 16); });
  const life = tn < 6.5 || warp(tn) >= T.end; setLife(life);
  if (tn < 6.5) shotOpen(tn);
  else {
    let t = warp(tn);
    const wb = ramp(tn, 7.0, 7.7) * (1 - ramp(tn, 18.7, 19.4));
    if (wb > 0) { let m = 0; for (let k = -6; k <= 6; k++) m += warp(tn + k * .1); t = lerp(t, m / 13, wb); }
    if (t < T.end) { camSpline(t, MATCAM); if (t < T.chip + 2.2) shotMatrix(t); if (t >= T.chip) shotChip(t); }
    else shotEnd(t);
  }
  flashEl.style.opacity = flashN(tn);
  composer.render();
}
const OPENA = { p: v3(4.0, 17.5, 42), l: v3(0, 14.0, 0), f: 36 };
// ---- 开场 0–7.8：用户提问 → AI 一个字一个字地答，越答越慢，镜头推到「气」→ 弹出本集问题 → 急推进「气」
const NQ = IDX_QI + 1;
const nAt = (t) => Math.min(NQ, Math.floor(NQ * (1 - Math.pow(1 - ramp(t, .3, 3.6), 2.2)) + 1e-6));
function shotOpen(t) {
  const n = nAt(t), done = t >= 3.6;
  drawScreen({ n, q: 1, glow: done ? .75 + .25 * Math.sin(t * 5) : 0, cursor: (Math.floor(t * 2.6) % 2) ? .95 : .2, think: n === 0 ? t + .4 : 0 });
  const cwq = QIW;
  const A = OPENA;
  const B = { p: cwq.clone().add(v3(-1.2, -.6, 15)), l: cwq.clone().add(v3(-1.6, -.4, 0)), f: 34 };
  const D = { p: cwq.clone().add(v3(-.5, -.5, 11)), l: cwq.clone().add(v3(-.7, -.5, 0)), f: 34 };
  if (t < 4.0) camPath(easeOut(ramp(t, 0, 4.0)) * .85 + ramp(t, 0, 4.0) * .15, A, B); else camPath(smooth(ramp(t, 4.0, 6.0)), B, D);
  const crash = Math.pow(ramp(t, 6.0, 6.5), 3);
  if (crash > 0) camAt(camera.position.clone().lerp(cwq.clone().add(v3(0, 0, 1.2)), crash), cwq.clone().add(v3(-.3, -.2, 0)).lerp(cwq, crash), 34 - 8 * crash);
  focusOn(cwq, .001, .012);
  showCue('q', ramp(t, 3.85, 4.2) * (1 - ramp(t, 5.95, 6.25)), (1 - easeOut(ramp(t, 3.85, 4.25))) * 26);
}

// ---- 开场：手机 + 「算 vs 搬」时间轨
function shotPhone(t) {
  const last = drawScreen({ n: IDX_QI + 1, glow: .8 + .2 * Math.sin(t * 5), cursor: (Math.floor(t * 2.2) % 2) ? .9 : .2 });
  const A = { p: v3(3.4, 9.6, 40), l: v3(0, 10.4, 0), f: 36 }, B = { p: v3(1.6, 15.0, 41), l: v3(-.2, 13.4, 0), f: 36 }, C = { p: v3(.6, 11.5, 20), l: v3(-.5, 10.8, 0), f: 34 };
  if (t < 2.4) camPath(ease(ramp(t, 0, 2.4)) * .3, A, B); else if (t < 5.9) camPath(.3 + .7 * ease(ramp(t, 2.0, 5.9)), A, B); else camPath(ease(ramp(t, 5.9, T.vec - .3)), B, C);
  const cw = charWorld(last);
  const crash = Math.pow(ramp(t, T.vec - .5, T.vec), 3);
  if (crash > 0) camAt(camera.position.clone().lerp(cw.clone().add(v3(0, 0, 2.2)), crash), v3(-.6, 9.6, 0).lerp(cw, crash), 34 - 8 * crash);
  focusOn(phone.position.clone().add(v3(0, 0, 1)), .001, .012);
  showCue('q', 1 - ramp(t, 2.1, 2.5), -ramp(t, 2.1, 2.5) * 30);
  // 时间轨
  const tl = ramp(t, 2.3, 2.6) * (1 - ramp(t, 6.4, 6.7)); TL.style.opacity = tl;
  if (tl > 0) {
    $('clk').style.opacity = 0; $('rAl').textContent = '算出一个 token'; $('rBl').textContent = '把要用的数搬一遍';
    const zip = ramp(t, 2.75, 2.95);
    $('rAh').style.opacity = zip > 0 && zip < 1 ? 1 : (zip >= 1 ? 1 - ramp(t, 2.95, 3.3) : 0); $('rAh').style.left = (zip * 12 - 22) + 'px';
    $('rAf').style.background = '#ffc449'; $('rAk').style.width = 0; $('rAf').style.width = (zip >= 1 ? 3 : 0) + 'px'; $('rAv').textContent = '不到 0.02 毫秒'; $('rAv').style.opacity = ramp(t, 2.95, 3.2);
    const mv = easeOut(ramp(t, 4.6, 6.3)) * .6 + ramp(t, 4.6, 6.3) * .4; $('rBf').style.width = mv * BW + 'px'; $('rBg').style.width = 0;
    $('rB').style.opacity = ramp(t, 4.45, 4.7); $('rBv').textContent = '约 4.5 毫秒'; $('rBv').style.opacity = ramp(t, 6.0, 6.3);
    TL.querySelectorAll('#rBs div').forEach(d => d.style.opacity = 0);
  }
  showCue('n_tease', ramp(t, 2.6, 3.0) * (1 - ramp(t, 6.4, 6.7))); showCue('n_tokdef', ramp(t, 2.6, 3.0) * (1 - ramp(t, 6.4, 6.7)));
  if (last) { const p = projW(cw); tagTok.style.opacity = ramp(t, 2.4, 2.8) * (1 - ramp(t, 6.3, 6.6)); tagTok.style.left = clamp(p.x + 44, 40, 1040 - tagTok.offsetWidth) + 'px'; tagTok.style.top = Math.min(p.y - tagTok.offsetHeight / 2 - 6, 1250 - tagTok.offsetHeight) + 'px'; }
}

// ---- 矩阵世界（6.8–26.6）
function shotMatrix(t) {
  MAT.visible = true;
  const mt = t - T.mac;
  // 32 层 & 塔顶打分 & 落进 HBM
  const morph = (k) => ease(ramp(t, T.chip + .1 + k * .03, T.chip + 1.6 + k * .03));
  const fieldFade = 1 - ramp(t, T.chip, T.chip + .8);
  tileMat.opacity = plate.material.opacity = rail.material.opacity = fieldFade;
  OUTS.visible = fieldFade > .02; TILES.visible = fieldFade > .02;
  // 向量牌：飞出 → 竖排 → 向后倒下，平躺在第 0 行上方
  const yHover = MATO.y + 2.2;
  const fall = ease(ramp(t, 9.5, 10.5));
  QI.visible = t < T.vec + .7;
  if (QI.visible) { const u = ramp(t, T.vec, T.vec + .6); const dir = new THREE.Vector3(); camera.getWorldDirection(dir); QI.position.copy(camera.position).addScaledVector(dir, 14); QI.lookAt(camera.position); QI.scale.setScalar(.4 + u * .5); QI.material.opacity = 1 - u; }
  VEC.forEach((v, k) => {
    v.visible = t < T.scale + .9;
    if (!v.visible) return;
    const fly = easeOut(ramp(t, T.vec + .05 * k, T.vec + .9 + .05 * k));
    const colY = yHover + (k + .5) * P, colZ0 = FZ + P / 2;
    // 倒下：绕 (y=yHover, z=FZ+P/2) 转 -90°
    const th = -Math.PI / 2 * fall, d = (k + .5) * P;
    let px = VX0, py = yHover + d * Math.cos(th), pz = colZ0 + d * Math.sin(th);
    // 飞出起点：「气」所在的方向（镜头前）
    const sx = VX0 + (hash(k + 3) - .5) * 4, sy = MATO.y + 11, sz = FZ + 18;
    px = lerp(sx, px, fly); py = lerp(sy, py, fly); pz = lerp(sz, pz, fly);
    v.rotation.set(th + (1 - fly) * (k % 2 ? 1.2 : -1.2), (1 - fly) * .9, 0);
    v.scale.setScalar(.4 + .6 * fly);
    // 乘加：第 0 行，第 k 块落到第 (FC-1-k) 列的方块上
    const w = wv[0][FC - 1 - k], top = MATO.y + tileH(w) + .12;
    let drop = 0;
    if (k === 0) drop = bump(mt, .7, 2.0) > 0 ? Math.min(1, easeIn(ramp(mt, .7, 1.1)) ) * (1 - ease(ramp(mt, 1.6, 2.0))) : 0;
    else { const a = 2.0 + (k - 1) * .16; drop = easeIn(ramp(mt, a, a + .08)) * (1 - ease(ramp(mt, a + .1, a + .2))); }
    // 之后整排一起落到第 r 行（r = 1..7）
    let rowShift = 0, rdrop = 0;
    if (mt > 3.3) { const rr_ = clamp((mt - 3.3) / .25, 0, 7); const r = Math.min(7, Math.floor(rr_) + 1), f = rr_ - Math.floor(rr_);
      rowShift = mt > 3.3 + 7 * .25 ? 7 : (r - 1) + ease(clamp(f / .5)); rdrop = mt < 3.3 + 7 * .25 ? bump(f, .45, 1.0) : 0; }
    if (mt > 5.05) rowShift = 7 + ease(ramp(mt, 5.05, 5.2)) * 0;
    px += rowShift * P;
    const wr = wv[Math.round(rowShift)][FC - 1 - k];
    py = lerp(py, MATO.y + tileH(wr) + .12, Math.max(drop * (k === 0 || mt < 3.3 ? 1 : 0), rdrop * .85));
    if (fall >= 1) py = Math.min(py, yHover) - 0;
    v.position.set(px, py, pz);
    v.userData.setText(decrypt(fmt(vecVals[k]), t - T.vec - .2, .3 + k * .06, k));
    v.userData.face.emissiveIntensity = .6 + .5 * drop;
    // 拉远时收进整排向量
    const shrink = ease(ramp(t, T.scale + .2, T.scale + .9)); if (shrink > 0) { v.scale.setScalar((.4 + .6 * fly) * (1 - shrink * .55)); v.position.y = lerp(v.position.y, yHover, shrink); }
  });
  // 积：第 0 行的 8 个积滑进累加槽；之后每行 8 个积一起滑
  PROD.forEach((p, k) => {
    let a, b; if (mt < 3.3) { a = k === 0 ? 1.1 : 2.08 + (k - 1) * .16; b = k === 0 ? 1.9 : a + .28; } else { const rr_ = (mt - 3.3) / .25; const r = Math.floor(rr_); if (r > 6) { p.visible = false; return; } a = 3.3 + r * .25 + .12 - 3.3 + 3.3; b = a + .2; }
    const u = ramp(mt, a, b); p.visible = mt >= a && mt < b + .05 && t < T.scale;
    if (!p.visible) return;
    const r = mt < 3.3 ? 0 : Math.floor((mt - 3.3) / .25) + 1, j = FC - 1 - k;
    const z0 = colZ(j), y0 = MATO.y + tileH(wv[r][j]) + .5;
    p.position.set(rowX(r), lerp(y0, MATO.y + .9, u), lerp(z0, RAILZ, easeIn(u)));
    p.scale.setScalar(k === 0 && mt < 3.3 ? .6 + .6 * ramp(mt, 1.1, 1.3) : .8);
  });
  // 方块被点亮：落下 / 并行波 / 一层层
  const wave = (i, j) => { if (t < T.scale + 1.6) return 0; const d = (i / FR) * .7 + ((FC - 1 - j) / FC) * .5; return bump(t - (T.scale + 1.6) - d * .9, 0, .5); };
  setTiles((i, j) => {
    let a = 0;
    if (i === 0 && j >= FC - NV && mt < 3.3) { const k = FC - 1 - j; const tt = k === 0 ? 1.1 : 2.08 + (k - 1) * .16; a = bump(mt, tt - .05, tt + .45); }
    if (mt >= 3.3 && j >= FC - NV && i >= 1 && i <= 7) { const tt = 3.3 + (i - 1) * .25 + .12; a = Math.max(a, bump(mt, tt - .04, tt + .3)); }
    return Math.max(a, wave(i, j));
  });
  // 累加槽
  setOuts((i) => {
    if (i === 0) { let s = 0; for (let k = 0; k < NV; k++) { const tt = k === 0 ? 1.9 : 2.36 + (k - 1) * .16; if (mt >= tt) s += wv[0][FC - 1 - k] * vecVals[k]; }
      if (t > T.scale + 1.6) s = lerp(s, outVals[0], ramp(t, T.scale + 1.6, T.scale + 2.6)); return mt > 1.85 ? .18 + Math.abs(s) * .9 : 0; }
    if (i <= 7) { const tt = 3.3 + (i - 1) * .25 + .32; let h = mt > tt ? .18 + Math.abs(focusOut[i]) * .9 * easeOut(ramp(mt, tt, tt + .2)) : 0;
      if (t > T.scale + 1.6) h = lerp(h, .18 + Math.abs(outVals[i]) * .5, ramp(t, T.scale + 1.6, T.scale + 2.6)); return h; }
    const tt = T.scale + 1.6 + (i / FR) * .7 * .9 + .3; return t > tt ? (.18 + Math.abs(outVals[i]) * .5) * easeOut(ramp(t, tt, tt + .3)) : 0;
  });
  // 乘加数字：只在第一次出现
  if (mt > 1.05 && mt < 3.2) {
    const k = mt < 2.0 ? 0 : Math.min(NV - 1, Math.floor((mt - 2.0) / .16) + 1);
    let s = 0; for (let q = 0; q <= k; q++) s += wv[0][FC - 1 - q] * vecVals[q];
    lblMac.innerHTML = mt < 2.0 ? `<span class="g">${fmt(vecVals[0])}</span> × ${fmt(wv[0][FC - 1])} = <span class="g">${fmt(vecVals[0] * wv[0][FC - 1])}</span>` : `累加 <span class="g">${fmt(s)}</span>`;
    lblMac.style.opacity = ramp(mt, 1.05, 1.3) * (1 - ramp(mt, 1.85, 2.0)); lblMac.style.left = (540 - lblMac.offsetWidth / 2) + 'px'; lblMac.style.top = '300px';
  }
  // 拉远：整排向量 40 个
  const ext = ramp(t, T.scale + .3, T.scale + 1.5);
  VROW.visible = ext > 0 && t < T.chip;
  if (VROW.visible) { for (let j = 0; j < FC; j++) { const on = ramp(ext * FC, FC - 1 - j - 1, FC - 1 - j) ; const sweep = t > T.scale + 1.6 ? (ramp(t, T.scale + 1.6, T.scale + 2.5)) * (FR - 1) * P : 0;
      _p.set(VX0 + sweep, yHover + .1, colZ(j)); _s.setScalar(on > 0.01 ? on : 0); _m.compose(_p, _q.identity(), _s); VROW.setMatrixAt(j, _m); } VROW.instanceMatrix.needsUpdate = true; }
  // 32 层
  SLABS.forEach((s, k) => {
    const at = LT(k); if (t < at) return; s.visible = true;
    const ap = easeOut(ramp(t, at, at + .25)), mo = morph(k);
    const gl = Math.exp(-(t - at) / .2);
    s.material.emissiveIntensity = gl * .55; s.material.opacity = ap * (1 - ramp(mo, .9, 1));
    const y0 = LY0 + k * LDY - (1 - ap) * .8;
    s.position.set(MATO.x, y0, MATO.z); s.scale.set(1, 1, 1);
    s.userData.shards.forEach(sh => sh.visible = false);
    if (mo > 0) {
      s.visible = false;
      s.userData.shards.forEach((sh, q) => {
        const [hx, hz] = hbmPos[ACTIVE[q]], tgt = chipPt(hx, zInt + HBM.h + .2, hz);
        const sp = ease(clamp(mo * 1.25 - q * .06));
        const x0 = MATO.x + (q - 2) * FR * P / 5 * (1 + mo * .25);
        sh.visible = t < T.chip + 2.2 && sp < .99; sh.position.set(lerp(x0, tgt.x, sp), lerp(y0, tgt.y, easeIn(sp) * .4 + sp * .6), lerp(MATO.z, tgt.z, sp));
        const sc = easeOut(clamp(sp * 1.6)); sh.scale.set(lerp(1, HBM.x / (FR * P / 5), sc), lerp(1, .6, sc), lerp(1, HBM.z / (FC * P), sc));
      });
    }
    if (t > T.chip + 2.2) s.visible = false;
  });
  const layersDone = SLABS.reduce((n, s, k) => n + (t >= LT(k) ? 1 : 0), 0);
  if (t > T.scale + 2.6 && t < T.score) { cueEls.get('n_lay').innerHTML = NOTE(`第 <b class="eq">${layersDone}</b> / 32 层`);  }
  // 打分
  if (t >= T.score - .3) shotScore(t);
  // 镜头焦点
  if (t < T.mac) focusOn(v3(VX0, MATO.y + 11, FZ - 4), .0012, .012);
  else if (t < T.scale) focusOn(v3(VX0 + 2, MATO.y + 1, FZ - 3), .0018, .014);
  else if (t < T.score) focusOn(lerp(0, 1, ramp(t, T.scale, T.scale + 3)) > .5 ? M(0, 14, 0) : M(-8, 2, 10), .0008, .01);
  else if (t < T.chip) focusOn(v3(MATO.x, TOPY + 6, SCORE.position.z), .001, .012);
  showCue('n_tok', ramp(t, T.vec + .4, T.vec + .8) * (1 - ramp(t, T.mac - .2, T.mac)));
  showCue("n_ops", ramp(TN, 13.6, 13.9) * (1 - ramp(TN, 16.1, 16.4)));
}

function shotScore(t) {
  const lt = t - T.score; SCORE.visible = true;
  const gone = ease(ramp(t, T.chip, T.chip + .6));
  const grow = easeOut(ramp(lt, .2, 1.8)) * (1 - gone);
  const hops = [1, 2, 0, 3, 1, 0, 2, 1, 0], hopT = [1.6, 1.78, 1.98, 2.2, 2.46, 2.76, 3.1, 3.5, 3.95].map(h => 1.3 + (h - 1.6) * .8);
  let sel = -1, lastHop = 0; hopT.forEach((h, i) => { if (lt >= h) { sel = hops[i]; lastHop = h; } });
  const WIN = 1.3 + 2.35 * .8; const won = lt >= WIN;
  BARS.forEach(({ bar, lab, p, x }, i) => {
    const h = .3 + 16 * p * grow; bar.scale.y = h; bar.position.y = h / 2; bar.visible = grow > .01;
    const on = sel === i, gold = won && i === 0;
    bar.material.color.set(gold ? '#ffb931' : on ? '#7d8cff' : '#5468c9'); bar.material.emissive.set(gold ? '#ffb931' : on ? '#ffc449' : '#3d4fb0');
    bar.material.emissiveIntensity = gold ? .7 : on ? .4 : .2;
    lab.position.set(x, h + 2.8, 0); lab.lookAt(camera.position); lab.scale.setScalar((on ? 1.3 : 1) * (1 - gone)); lab.visible = grow > .05;
  });
  for (let i = 0; i < TAILN; i++) {
    const row = Math.floor(i / 30), col = i % 30, hh = ((.12 + hash(i + 9) * .45) * grow) + .01;
    _p.set(-35 + col * 2.4 + (row % 2) * 1.2, hh / 2, -6 - row * 3.6); _s.set(1, hh, 1); _m.compose(_p, _q.identity(), _s); TAIL.setMatrixAt(i, _m);
  }
  TAIL.instanceMatrix.needsUpdate = true; TAIL.visible = grow > .01;
  const win = smooth(ramp(lt, WIN, WIN + .45)); if (win > 0) { const L = BARS[0].lab; L.position.y += win * 2; L.scale.setScalar((1.25 + win * .3) * (1 - gone)); }
  pickRing.visible = sel >= 0 && gone < .5; pickRing.material.color.set(won ? '#ffc449' : '#aeb6d8');
  if (pickRing.visible) { const pop = 1 + .35 * Math.exp(-(lt - lastHop) / .06); pickRing.position.copy(BARS[sel].lab.position); pickRing.position.z += .3; pickRing.lookAt(camera.position); pickRing.scale.setScalar(pop * .78 * Math.min(1.3, BARS[sel].lab.scale.x)); }
  showCue('n_scr', ramp(lt, .6, 1.0) * (1 - ramp(lt, WIN - .2, WIN)));
  showCue('n_san', ramp(lt, WIN, WIN + .25) * (1 - ramp(t, T.chip + .9, T.chip + 1.2)), (1 - easeOut(ramp(lt, WIN, WIN + .35))) * 20);
}

// ---- 芯片（24.4–54.4）
function shotChip(t) {
  const ct = t - T.chip;
  // HBM：落进来的层一闪；慢放时一层层被读出
  // 读：5 块 HBM 同时、整块地亮（每一层权重都从 5 块里并行读出）
  const scanA = (t0, t1) => (i, l) => { const u = ramp(t, t0, t0 + .2) * (1 - ramp(t, t1 - .15, t1)); return l === 0 ? u * .2 : u * (.42 + .1 * Math.sin(t * 7 + i * 1.3)); };
  const xf1 = scanA(XF1[0], XF1[1]), xf2 = scanA(XF2[0], XF2[1]), xf3 = scanA(38.4, 42.9);
  setHBM((i, l) => {
    let a = .12 * ramp(t, T.chip + 1.2, T.chip + 2.4);
    const land = .55 * bump(t, T.chip + .9, T.chip + 3.2);
    a = Math.max(a, land, xf1(i, l), xf2(i, l), t < XF2[0] ? xf3(i, l) * (1 - ramp(t, 40.6, 41.4)) : 0);
    if (t > T.outro) a = Math.max(a, (.35 + .25 * Math.sin(t * 4 - l * .8 + i)) * ramp(t, T.outro, T.outro + 1));
    return a;
  });
  // 数据流：慢放 / 下一个 token / 批处理 / 结尾
  const flowGate = (t0, t1) => ramp(t, t0, t0 + .25) * (1 - ramp(t, t1 - .1, t1 + .15));
  const g = Math.max(flowGate(XF1[0], XF1[1]), flowGate(38.4, 42.0) * .8, flowGate(XF2[0], XF2[1]), flowGate(T.outro - .2, T.end) * .7, flowGate(T.chip + 2.2, T.slow + 1.8) * .55);
  const kv = flowGate(XF2[0], XF2[1]);
  setPackets(t, (u, hi, l, n) => g * Math.min(1, u * 5, (1 - u) * 5) * (hash(l * 3 + n * 11 + hi) < .85 ? 1 : 0), kv * .9);
  // 计算单元
  setSMs((r, c) => {
    const idle = () => _cc.copy(VIOLET).multiplyScalar(.22 + .1 * Math.sin(t * 2.2 - c * .5 - r * .35));
    if (t < T.slow) return t < T.chip + 2 ? .0 : idle();
    if (t < FL1) return idle();
    if (t < T.batch) { // 一闪：从中心向外的一道金白波（0.1 秒内扫过全片），之后余辉
      const q = smRect(r, c), d = Math.hypot(q.x / (DIE.x / 2), q.z / (DIE.z / 2)) / 1.414, ta = FL1 + d * .1, dt = t - ta;
      if (dt < 0) return idle();
      const f = 1.25 * Math.exp(-dt / .16) + .45 * Math.exp(-dt / .7);
      return _cc.copy(GOLD).lerp(WHITEHOT, .6 * clamp(Math.exp(-dt / .06))).multiplyScalar(Math.max(f, .1)).add(_c2.copy(VIOLET).multiplyScalar(.1 * clamp(dt / 1.2))); }
    if (t >= CB[0] && t < CB[1] + .5) { const on = ramp(t, CB[0], CB[0] + .05) * (1 - ramp(t, CB[1], CB[1] + .35)); const hue = SMHUE[(r * 3 + c) % 8]; return _cc.copy(hue).lerp(GOLD, .35).multiplyScalar(on * 1.2 * (.85 + .15 * Math.sin(t * 40 + c))); }
    if (t >= T.outro) return .18 + .12 * Math.sin(t * 6 - c * .5 - r * .4);
    return idle();
  });
  // 硅片：冷紫色呼吸；一闪时整片表面走线变金、一圈涟漪扩散、辉光和镜头轻震
  const fl = t >= FL1 && t < T.batch ? Math.exp(-(t - FL1) / .3) : 0;
  const fb = t >= CB[0] && t < CB[1] + .6 ? ramp(t, CB[0], CB[0] + .05) * (1 - ramp(t, CB[1], CB[1] + .5)) : 0;
  dieMatTop.emissiveIntensity = (1.1 + .35 * Math.sin(t * 2.2)) * ramp(t, T.chip + 1.5, T.chip + 3) + 1.4 * fl + .9 * fb;
  dieMatTop.emissive.copy(WHITEHOT).lerp(GOLD, Math.max(fl, fb) > .05 ? 1 : 0);
  DIE_EDGE.opacity = .35 + .2 * Math.sin(t * 2.2) + .6 * Math.max(fl, fb);
  dieLight.intensity = (90 + 25 * Math.sin(t * 2.2)) * ramp(t, T.chip + 1.5, T.chip + 3) + 140 * fl + 80 * fb;
  dieLight.color.copy(VIOLET).lerp(GOLD, Math.max(fl, fb));
  RIPPLE.visible = t >= FL1 && t < FL1 + .7;
  if (RIPPLE.visible) { const u = (t - FL1) / .7; RIPPLE.scale.setScalar(2 + easeOut(u) * 26); RIPPLE.material.opacity = (1 - u) * .9; }
  bloom.strength = .38 + .5 * fl + .25 * fb;
  if (t >= FL1 && t < FL1 + .3) { const k = Math.exp(-(t - FL1) / .08); camera.position.add(v3(Math.sin(t * 173) * .12 * k, Math.sin(t * 211) * .1 * k, 0)); }
  // 标签
  if (ct > 1.6 && ct < 3.6) {
    tagHBM.innerHTML = '内存 HBM<br><span style="font-size:30px;font-weight:400">模型的数存在这里</span>';
    placeTag(tagHBM, project(CHIP, v3(hbmPos[4][0] + 4, zInt + HBM.h, hbmPos[4][1] + 4)), -40, 40); tagHBM.style.opacity = ramp(ct, 1.7, 2.0) * (1 - ramp(ct, 3.2, 3.5));
    placeTag(tagDIE, project(CHIP, v3(0, zDie, -2)), -120, -160); tagDIE.style.opacity = ramp(ct, 2.0, 2.3) * (1 - ramp(ct, 3.2, 3.5));
  }
  showCue('n_hbm', ramp(t, 27.9, 28.2) * (1 - ramp(t, 29.4, 29.6)));
  // 时间轨：慢放时钟
  const slowTL = ramp(t, XF1[0] - .4, XF1[0]) * (1 - ramp(t, 40.2, 40.6));
  const batchTL = ramp(t, 48.3, 48.6) * (1 - ramp(t, T.outro + .2, T.outro + .6));
  TL.style.opacity = Math.max(slowTL, batchTL);
  if (slowTL > 0) {
    $('clk').style.opacity = 1; const ms = ramp(t, XF1[0], XF1[1]) * 4.5; $('clkv').textContent = ms.toFixed(2) + ' 秒';
    $('rA').style.top = '290px'; $('rB').style.top = '100px'; $('rB').style.opacity = 1;
    $('rBl').textContent = '搬：15 GB ÷ 3.35 TB/s'; $('rBf').style.width = ramp(t, XF1[0], XF1[1]) * BW + 'px'; $('rBg').style.width = 0;
    $('rBv').textContent = t > XF1[1] - .05 ? '= 实际约 4.5 毫秒（理论下限）' : ''; $('rBv').style.opacity = 1;
    $('rAl').textContent = '算：75 亿次乘加（150 亿次运算）'; $('rA').style.opacity = ramp(t, FL1 - .2, FL1);
    $('rAf').style.background = '#ffc449'; $('rAk').style.width = 0; $('rAf').style.width = (t >= FL1 ? 3 : 0) + 'px'; $('rAh').style.left = '-20px'; $('rAh').style.opacity = t >= FL1 ? Math.exp(-(t - FL1) / .5) : 0;
    $('rAv').textContent = '一闪 = 实际约 0.015 毫秒（峰值算力）'; $('rAv').style.opacity = ramp(t, FL1, FL1 + .2);
    TL.querySelectorAll('#rBs div').forEach(d => d.style.opacity = 0);
    if (t > FL1 + .7) { const k = ramp(t, FL1 + .7, FL1 + 1.0); $('clk').style.opacity = 1 - k; $('rBl').textContent = '搬'; $('rAl').textContent = '算';
      $('rBv').textContent = '约 4.5 毫秒'; $('rAv').textContent = '约 0.015 毫秒'; $('rBv').style.fontSize = $('rAv').style.fontSize = '58px'; }
    else { $('rBv').style.fontSize = $('rAv').style.fontSize = '40px'; }
    showCue('n_slow', ramp(t, XF1[0] + .6, XF1[0] + 1.0) * (1 - ramp(t, FL1 - .2, FL1))); showCue('n_slow2', ramp(t, FL1 + .3, FL1 + .6) * (1 - ramp(t, 40.2, 40.6)));
  }
  if (batchTL > 0 && t >= T.batch) {
    $('clk').style.opacity = 0; $('rA').style.top = '100px'; $('rB').style.top = '290px';
    // 上：拼在一起，搬 1 趟；下：不拼，32 个人各搬一趟
    $('rAl').textContent = '一起算：模型的数搬 1 趟'; $('rA').style.opacity = 1;
    const u1 = ramp(t, 48.5, 48.8);
    $('rAf').style.width = (u1 * BW / 32) + 'px'; $('rAf').style.background = 'linear-gradient(90deg,#ff9a5c,#ff6f55)'; $('rAh').style.opacity = 0;
    $('rAk').style.left = (BW / 32) + 'px'; $('rAk').style.width = (ramp(t, 48.8, 49.0) * 14) + 'px';
    $('rAv').textContent = '1 趟，够 32 人用'; $('rAv').style.opacity = ramp(t, 48.8, 49.1);
    $('rBl').textContent = '分开算：模型的数搬 32 趟'; $('rB').style.opacity = ramp(t, 48.9, 49.2);
    const u2 = ramp(t, 49.0, 50.4); $('rBf').style.width = u2 * BW + 'px'; $('rBg').style.width = 0;
    TL.querySelectorAll('#rBs div').forEach((d, i) => d.style.opacity = u2 * 32 > i + 1 ? 1 : 0);
    $('rBv').textContent = ''; $('rBv').style.opacity = 1;
  }
  // 批处理：提问卡 + 分给 32 人
  const bt = t - T.batch;
  if (bt > 0 && t < T.outro + 1.2) {
    threads.visible = true;
    CARDS.forEach((c, i) => {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2);
      const appear = easeOut(ramp(bt, .3 + i * .08, 1.0 + i * .08)) * (1 - ramp(t, 47.9 + i * .04, 48.4 + i * .04));
      c.visible = appear > 0.01;
      c.position.set(side * 10.5, 18 + row * 6.8 + (1 - appear) * -4, 4 - row * 3); c.scale.setScalar(.9 * (.6 + .4 * appear)); c.lookAt(camera.position);
      c.material.opacity = appear; drawCard(c, ramp(t, CB[1] + .05 + i * .05, CB[1] + .35 + i * .05));
      const th = threads.children[i], from = v3(side * 3 + (i % 4 - 1.5) * .8, zDie + .2, (row - 1.5) * 2.5), to = c.position.clone().add(v3(-side * 5.5, -1.8, 0));
      const k = ramp(t, CB[0] + i * .03, CB[1] + i * .03), end = from.clone().lerp(to, k);
      th.position.copy(from.clone().lerp(end, .5)); th.scale.set(1, Math.max(.001, from.distanceTo(end)), 1);
      th.quaternion.setFromUnitVectors(v3(0, 1, 0), end.clone().sub(from).normalize()); th.visible = appear > .5 && k > 0;
      th.material.opacity = .85;
    });
    showCue('n_batch', ramp(t, 42.4, 42.8) * (1 - ramp(t, 48.2, 48.4))); showCue('n_batch2', ramp(t, 48.6, 48.9) * (1 - ramp(t, T.outro - .3, T.outro)));
  }
  // 焦点
  if (t < T.slow) focusOn(chipPt(0, 3, 4), .0009, .01);
  else if (t < FL1 + .1) focusOn(chipPt(0, 3, lerp(15, 10, ramp(t, XF1[0], XF1[1]))), .0011, .012);
  else if (t < T.batch) focusOn(chipPt(0, 3, 2), .0012, .012);
  else focusOn(chipPt(0, 8, 0), .0008, .01);
}
const _cc = new THREE.Color(), _c2 = new THREE.Color(), VIOLET = new THREE.Color('#8f7bff'), WHITEHOT = new THREE.Color('#fff6e0');

// ---- 结尾：回到手机
function shotEnd(t) { // 从「气」里退出来，回到开场时的位置：走了一圈
  const lt = t - T.end;
  const n = Math.min(ANSWER.length, IDX_QI + 2 + Math.floor(Math.max(0, lt - .5) * 9));
  drawScreen({ n, glow: 0, cursor: n < ANSWER.length ? 1 : 0 });
  const E0 = { p: QIW.clone().add(v3(0, 0, 1.2)), l: QIW.clone(), f: 26 }, D = { p: QIW.clone().add(v3(-.5, -.5, 11)), l: QIW.clone().add(v3(-.7, -.5, 0)), f: 34 };
  if (lt < .9) camPath(easeOut(ramp(lt, 0, .9)), E0, D); else camPath(ease(ramp(lt, .9, 2.8)), D, OPENA);
  if (lt > 2.8) { const cr = lt - 2.8; camera.position.add(v3(cr * .3, cr * .12, cr * .6)); camera.lookAt(OPENA.l); }
  focusOn(phone.position.clone().add(v3(0, 0, 1)), .001, .012);
  showCue('end', ramp(lt, 2.4, 2.8), (1 - easeOut(ramp(lt, 2.4, 2.9))) * 30);
  showCue('n_end', ramp(lt, 3.2, 3.5));
}

const QIW = charWorld(drawScreen({ n: IDX_QI + 1, glow: 1, cursor: 1 }));
CARDS.forEach(c => drawCard(c, 0));
window.setTime = (t) => { setTime(t); if (location.search.includes('clean')) { ov.style.display = 'none'; document.getElementById('shade').style.display = 'none'; flashEl.style.display = 'none'; } return true; };
window.SCENE_READY = document.fonts.ready.then(() => true);
