/** Real studio/preview/download evidence, served under the production Pages subpath. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const before = process.argv.includes('--before');
const outputIndex = process.argv.indexOf('--output');
const out = outputIndex >= 0
  ? path.resolve(process.argv[outputIndex + 1])
  : path.resolve('docs/patch-evidence', before ? 'before' : 'after');
fs.mkdirSync(out, { recursive: true });
const root = path.resolve('dist');
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/photobooth-haliza\//, '');
  const file = path.resolve(root, rel || 'index.html');
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/photobooth-haliza/`;
const browser = await chromium.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const checks = [];
const themes = ['hitam-songket', 'gading-bunga-raya', 'marun-floral'];
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 960;
    const g = c.getContext('2d');
    g.fillStyle = '#abc5bb'; g.fillRect(0, 0, 1280, 960);
    // Fixed landmarks expose crop and alignment changes in all three formats.
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b7cfc4' : '#9cb9af'; g.fillRect(i * 160, 0, 160, 960); }
    for (const [x, color] of [[360, '#84384b'], [640, '#244f58'], [920, '#705f92']]) {
      g.fillStyle = color; g.beginPath(); g.ellipse(x, 820, 150, 280, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e5bd97'; g.beginPath(); g.ellipse(x, 400, 90, 120, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#372c2c'; g.beginPath(); g.ellipse(x, 325, 90, 52, 0, Math.PI, 2 * Math.PI); g.fill();
      g.fillRect(x - 35, 395, 10, 10); g.fillRect(x + 25, 395, 10, 10);
      g.strokeStyle = '#84434c'; g.lineWidth = 6; g.beginPath(); g.arc(x, 435, 25, 0.2, Math.PI - 0.2); g.stroke();
    }
    window.syntheticImage = c.toDataURL('image/png');
    setInterval(() => { g.fillStyle = '#abc5bb'; g.fillRect(0, 0, 1, 1); }, 80);
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
      getUserMedia: async () => {
        const stream = c.captureStream(12);
        const track = stream.getVideoTracks()[0];
        const settings = track.getSettings.bind(track);
        track.getSettings = () => ({ ...settings(), facingMode: 'environment' });
        return stream;
      }, enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'synthetic-camera' }],
    } });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', err => errors.push(err.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  const png = Buffer.from((await page.evaluate(() => window.syntheticImage)).split(',')[1], 'base64');
  const upload = { name: 'synthetic-people.png', mimeType: 'image/png', buffer: png };
  fs.writeFileSync(path.join(out, 'synthetic-people.png'), png);
  if (!before) {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [format, choice] of [['portrait', 'portrait-4-5'], ['group', 'landscape-3-2']]) {
      await page.click('#enterBoothBtn');
      await page.waitForFunction(() => document.querySelector('#liveVideo').videoWidth > 0);
      await page.click(`[data-orient-choice="${choice}"]`);
      await page.waitForTimeout(200);
      await page.locator('#stageFrameBox').screenshot({ path: path.join(out, `studio-${format}-art.png`) });
      await page.click('#studioBackBtn');
    }
  }
  async function readyPreview() {
    await page.waitForSelector('#screen-preview.active');
    await page.waitForFunction(() => { const i = document.querySelector('#previewCanvasImg'); return i.src.startsWith('blob:') && i.complete && i.naturalWidth > 0; });
  }
  async function changed(selector) {
    const old = await page.locator('#previewCanvasImg').getAttribute('src');
    await page.click(selector);
    await page.waitForFunction(old => { const i = document.querySelector('#previewCanvasImg'); return i.src !== old && i.complete; }, old);
  }
  async function save(theme, format, width, height) {
    await changed(`[data-preview-frame="${theme}"]`);
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    const target = path.join(out, `${theme}-${format}.jpg`); await download.saveAs(target);
    const preview = await page.locator('#previewCanvasImg').evaluate(async img => ({ width: img.naturalWidth, height: img.naturalHeight, bytes: Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())) }));
    assert.equal(preview.width, width); assert.equal(preview.height, height);
    assert.ok(Buffer.from(preview.bytes).equals(fs.readFileSync(target)), `${theme}/${format} preview and download differ`);
    checks.push(`${theme}/${format}: ${width}×${height}, preview = downloaded JPEG`);
  }
  await page.setInputFiles('#landingUploadInput', upload); await readyPreview();
  await changed('[data-preview-orient="portrait-4-5"]');
  for (const t of themes) await save(t, 'portrait', 1080, 1350);
  await changed('[data-preview-orient="landscape-3-2"]');
  for (const t of themes) await save(t, 'group', 1800, 1200);
  await page.click('#previewBackBtn'); await page.click('#studioBackBtn'); await page.click('#enterStripBtn');
  await page.waitForFunction(() => document.querySelector('#liveVideo').videoWidth > 0);
  if (!before) {
    await page.waitForTimeout(200);
    await page.locator('#stageFrameBox').screenshot({ path: path.join(out, 'studio-strip-art.png') });
  }
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(size); await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(out, `studio-strip-${size.width}x${size.height}.png`) });
    const metrics = await page.evaluate(() => {
      const h = document.querySelector('#stripProgressHud').getBoundingClientRect();
      const f = document.querySelector('#stageFrameBox').getBoundingClientRect();
      return { hudBottom: h.bottom, frameTop: f.top, frameBottom: f.bottom, viewport: innerHeight, overflow: document.documentElement.scrollWidth > innerWidth };
    });
    checks.push({ viewport: size, metrics });
    if (!before) { assert.ok(metrics.hudBottom <= metrics.frameTop, 'HUD overlaps strip artwork'); assert.ok(!metrics.overflow, 'Horizontal overflow'); }
    if (!before && size.height === 640) {
      await page.locator('#shutterBtn').scrollIntoViewIfNeeded();
      const dock = await page.locator('#shutterBtn').boundingBox();
      assert.ok(dock.y >= 0 && dock.y + dock.height <= size.height, 'Shutter cannot be reached on short phone');
      await page.screenshot({ path: path.join(out, 'studio-strip-short-dock.png') });
      await page.locator('#stripProgressHud').scrollIntoViewIfNeeded();
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 3; i++) {
    if (!before) {
      for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 640 }]) {
        await page.setViewportSize(size); await page.waitForTimeout(120);
        await page.locator('#stripProgressHud').scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(out, `studio-strip-step-${i + 1}-${size.width}x${size.height}.png`) });
        const separated = await page.evaluate(() => document.querySelector('#stripProgressHud').getBoundingClientRect().bottom <= document.querySelector('#stageFrameBox').getBoundingClientRect().top);
        assert.ok(separated, `Step ${i + 1} at ${size.width}×${size.height}: HUD overlaps`);
        checks.push(`HUD separated: step ${i + 1} at ${size.width}×${size.height}`);
      }
    }
    await page.setInputFiles('#galleryFileInput', upload);
    if (i < 2) await page.waitForFunction(n => document.querySelectorAll('#stripTray .filled').length === n, i + 1);
  }
  await readyPreview();
  for (const t of themes) await save(t, 'strip', 760, 2240);
  if (!before) {
    await page.locator('#previewStripSlots button').nth(1).click();
    await page.waitForSelector('#screen-studio.active');
    for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 640 }]) {
      await page.setViewportSize(size); await page.waitForTimeout(120);
      assert.ok(await page.evaluate(() => document.querySelector('#stripProgressHud').getBoundingClientRect().bottom <= document.querySelector('#stageFrameBox').getBoundingClientRect().top));
      checks.push(`HUD separated: Retake 2 at ${size.width}×${size.height}`);
      await page.screenshot({ path: path.join(out, `studio-strip-retake-${size.width}x${size.height}.png`) });
    }
  }
  assert.deepEqual(errors, []);
  if (!before) {
    const geometry = JSON.parse(fs.readFileSync('src/frames/geometry.json', 'utf8'));
    for (const format of ['portrait', 'group', 'strip']) {
      const native = fs.readFileSync(path.join(out, `hitam-songket-${format}.jpg`)).toString('base64');
      const studio = fs.readFileSync(path.join(out, `studio-${format}-art.png`)).toString('base64');
      const differences = await page.evaluate(async ({ native, studio, dimensions }) => {
        const [width, height, [[x, y, w, h]]] = dimensions;
        async function pixels(base64, mime) {
          const bitmap = await createImageBitmap(await (await fetch(`data:${mime};base64,${base64}`)).blob());
          const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
          const g = c.getContext('2d'); g.drawImage(bitmap, 0, 0);
          return [[.2,.2], [.5,.3], [.8,.2], [.5,.7]].map(([a,b]) => Array.from(g.getImageData(Math.round((x+w*a)*c.width/width), Math.round((y+h*b)*c.height/height), 1, 1).data).slice(0,3));
        }
        const a = await pixels(native, 'image/jpeg'), b = await pixels(studio, 'image/png');
        return a.map((rgb, i) => Math.max(...rgb.map((v,j) => Math.abs(v-b[i][j]))));
      }, { native, studio, dimensions: geometry[format] });
      assert.ok(differences.every(d => d <= 35), `${format} studio/export crop differs: ${differences}`);
      checks.push(`${format}: 4 studio/JPEG crop landmarks match, max channel differences ${differences}`);
    }
    const offlineCtx = await browser.newContext({ acceptDownloads: true });
    const offlinePage = await offlineCtx.newPage(); offlinePage.setDefaultTimeout(15000);
    await offlinePage.goto(url, { waitUntil: 'networkidle' });
    await offlinePage.evaluate(async () => { await navigator.serviceWorker.ready; });
    await offlinePage.reload({ waitUntil: 'networkidle' });
    await offlinePage.waitForFunction(() => !!navigator.serviceWorker.controller);
    await offlineCtx.setOffline(true);
    await offlinePage.reload({ waitUntil: 'domcontentloaded' });
    await offlinePage.waitForFunction(() => !!window.__SKSJ_BOOTH__);
    await offlinePage.setInputFiles('#landingUploadInput', upload);
    await offlinePage.waitForSelector('#screen-preview.active');
    async function offlineSave(theme, format) {
      await offlinePage.click(`[data-preview-frame="${theme}"]`);
      const [download] = await Promise.all([offlinePage.waitForEvent('download'), offlinePage.click('#savePhotoBtn')]);
      assert.ok(fs.statSync(await download.path()).size > 25000, `Offline ${theme}/${format} JPEG missing`);
      checks.push(`Offline gallery export: ${theme}/${format}`);
    }
    for (const format of ['portrait-4-5', 'landscape-3-2']) {
      await offlinePage.click(`[data-preview-orient="${format}"]`);
      for (const theme of themes) await offlineSave(theme, format);
    }
    await offlinePage.click('#previewBackBtn'); await offlinePage.click('#modeStripBtn');
    for (let i = 0; i < 3; i++) {
      await offlinePage.setInputFiles('#galleryFileInput', upload);
      if (i < 2) await offlinePage.waitForFunction(n => document.querySelectorAll('#stripTray .filled').length === n, i + 1);
    }
    await offlinePage.waitForSelector('#screen-preview.active');
    for (const theme of themes) await offlineSave(theme, 'strip');
    await offlineCtx.close();
  }
  fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify(checks, null, 2));
  console.log(`PASS visual/export evidence (${before ? 'before' : 'after'}): 9 actual JPEG downloads and studio screenshots at 3 viewports`);
  await ctx.close();
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
