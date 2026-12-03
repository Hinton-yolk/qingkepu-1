// 用法：
//   node render.mjs stills out/kf 0.3 9.5 17.5        # 关键帧（PNG）
//   node render.mjs video out/clip.mp4 0 15 [fps=30]  # 逐帧渲染成视频（无声）
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const port = server.address().port;

const [mode, out, ...rest] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type() === 'error') console.error('[page]', m.text()); });
page.on('pageerror', e => console.error('[pageerror]', e.message));
await page.goto(`http://localhost:${port}/index.html${process.env.CLEAN ? '?clean' : ''}`);
await page.waitForFunction(() => window.setTime && window.SCENE_READY);
await page.evaluate(() => window.SCENE_READY);
const stage = await page.$('#stage');

async function frame(t) { await page.evaluate((t) => window.setTime(t), t); }

if (mode === 'stills') {
  fs.mkdirSync(out, { recursive: true });
  for (const s of rest) {
    const t = parseFloat(s); const t0 = Date.now();
    await frame(t);
    await stage.screenshot({ path: path.join(out, `t${t.toFixed(2).padStart(5, '0')}.png`) });
    console.log('t=', t, (Date.now() - t0) + 'ms');
  }
} else if (mode === 'video') {
  const [a, b, fpsS] = rest; const fps = parseInt(fpsS || '30');
  const n = Math.round((parseFloat(b) - parseFloat(a)) * fps);
  const tmp = out.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const T0 = Date.now();
  for (let i = 0; i < n; i++) {
    const t = parseFloat(a) + i / fps;
    await frame(t);
    const buf = await stage.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log(`frame ${i}/${n}  t=${t.toFixed(2)}  ${((Date.now() - T0) / (i + 1)).toFixed(0)}ms/f`);
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on('close', c => c === 0 ? r() : j(new Error('ffmpeg ' + c))));
  fs.renameSync(tmp, out);
  console.log('done', out);
}
await browser.close(); server.close();
