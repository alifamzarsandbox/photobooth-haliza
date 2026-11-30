/**
 * Automated E2E & Visual QA Suite — Majlis Persaraan Pn. Haliza (Streamlined Senior-Friendly Edition)
 * Verifies 2 classy frames (Hitam Songket & Gading Bunga Raya), 3 formats (Potret, Group, Strip 3 Foto),
 * live simulated camera, 3s countdown, flip, gallery upload, offline PWA, fallback, Drive consent gate,
 * and 5 responsive viewports under simulated GitHub Pages subpath hosting.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const QA_DIR = path.join(ROOT, 'tools', 'qa-screenshots');
const FRAMES_QA_DIR = path.join(QA_DIR, 'frames');
fs.mkdirSync(FRAMES_QA_DIR, { recursive: true });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SUBPATH = '/photobooth-haliza';

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function startSubpathServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || '/').split('?')[0];
      if (!reqUrl.startsWith(SUBPATH)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      let rel = reqUrl.slice(SUBPATH.length);
      if (!rel || rel === '/') rel = '/index.html';
      const filePath = path.join(DIST_DIR, decodeURIComponent(rel));
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('404 ' + rel);
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}${SUBPATH}/` });
    });
  });
}

const results = [];
function assertCheck(name, condition, detail = '') {
  results.push({ name, passed: Boolean(condition), detail });
  console.log(`[${condition ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`);
  if (!condition) throw new Error(`Assertion failed: ${name} (${detail})`);
}

async function run() {
  const { server, baseUrl } = await startSubpathServer();
  const samplePotret = fs.existsSync(path.join(ROOT, 'tools', 'qa-sample-portrait.jpg'))
    ? path.join(ROOT, 'tools', 'qa-sample-portrait.jpg')
    : path.join(ROOT, 'public', 'assets', 'icons', 'og-card.jpg');

  console.log(`Testing streamlined production build at: ${baseUrl}`);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

  const consoleErrors = [];
  const failedRequests = [];

  try {
    // 1. Six Representative Viewports (including 390x690 simulating real mobile Chrome with URL bar!)
    const viewports = [
      { label: '360x660-mobile-chrome', width: 360, height: 660 },
      { label: '390x690-mobile-chrome', width: 390, height: 690 },
      { label: '390x844', width: 390, height: 844 },
      { label: '430x932', width: 430, height: 932 },
      { label: '768x1024', width: 768, height: 1024 },
      { label: '1440x900', width: 1440, height: 900 },
    ];

    const vpCtx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      deviceScaleFactor: 2,
      permissions: ['camera'],
    });
    const vpPage = await vpCtx.newPage();
    vpPage.on('pageerror', (e) => consoleErrors.push(`[vp] pageerror: ${e.message}`));
    vpPage.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(`[vp] console.error: ${m.text()}`);
    });
    vpPage.on('response', (r) => {
      if (r.status() >= 400) failedRequests.push(`[vp] ${r.status()} ${r.url()}`);
    });
    await vpPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await vpPage.evaluate(() => document.fonts.ready);

    for (const vp of viewports) {
      await vpPage.setViewportSize({ width: vp.width, height: vp.height });
      await vpPage.waitForTimeout(280);
      const metrics = await vpPage.evaluate(() => {
        const footer = document.getElementById('landingFooterCredit')?.getBoundingClientRect();
        const border = document.querySelector('.landing-frame-border')?.getBoundingClientRect();
        return {
          hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          footerBottom: footer ? Math.round(footer.bottom) : 0,
          borderBottom: border ? Math.round(border.bottom) : 0,
          vh: window.innerHeight,
        };
      });
      assertCheck(`Viewport ${vp.label} no horizontal overflow`, !metrics.hOverflow);
      assertCheck(
        `Viewport ${vp.label} footer fits inside gold frame & viewport`,
        metrics.footerBottom > 0 && metrics.footerBottom <= metrics.borderBottom - 2 && metrics.footerBottom <= metrics.vh,
        `footer=${metrics.footerBottom}px <= border=${metrics.borderBottom}px (vh=${metrics.vh}px)`
      );
      await vpPage.screenshot({ path: path.join(QA_DIR, `v2-landing-${vp.label}.png`) });
    }

    // Enter Studio once and verify live camera + responsive resizing across all 5 viewports
    await vpPage.setViewportSize({ width: 390, height: 844 });
    await vpPage.click('#enterBoothBtn');
    await vpPage.waitForSelector('#screen-studio.active');
    await vpPage.waitForFunction(() => {
      const v = document.getElementById('liveVideo');
      return v && v.videoWidth > 0 && v.videoHeight > 0 && v.readyState >= 2;
    }, null, { timeout: 8000 });
    await vpPage.waitForTimeout(550);

    for (const vp of viewports) {
      await vpPage.setViewportSize({ width: vp.width, height: vp.height });
      await vpPage.waitForTimeout(350);
      const okCam = await vpPage.evaluate(() => {
        const v = document.getElementById('liveVideo');
        return Boolean(v && v.videoWidth > 0 && v.readyState >= 2);
      });
      assertCheck(`Viewport ${vp.label} live camera active`, okCam);
      if (vp.label === '390x844' || vp.label === '1440x900') {
        await vpPage.screenshot({ path: path.join(QA_DIR, `v2-studio-${vp.label}.png`) });
      }
    }
    await vpPage.click('#studioBackBtn');
    await vpPage.waitForSelector('#screen-landing.active');
    await vpCtx.close();

    // 2. Full Functional Flow (2 Frames, 3 Formats, Live Capture, Upload, Strip, Offline)
    const mainCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      permissions: ['camera'],
      acceptDownloads: true,
    });
    const page = await mainCtx.newPage();
    page.on('pageerror', (e) => consoleErrors.push(`[main] pageerror: ${e.message}`));
    page.on('response', (r) => {
      if (r.status() >= 400) failedRequests.push(`[main] ${r.status()} ${r.url()}`);
    });

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);

    // Confirm exactly 3 classy frames & zero filter UI
    const stateInit = await page.evaluate(() => ({
      collections: window.__SKSJ_BOOTH__.collections,
      hasFilterBtn: Boolean(document.querySelector('[data-filter-id], #dockFiltersBtn')),
    }));
    assertCheck('Exactly 3 signature frames configured', stateInit.collections.length === 3, stateInit.collections.join(', '));
    assertCheck('Filter UI completely removed', !stateInit.hasFilterBtn);
    const flower = page.locator('.landing-flower');
    assertCheck('Floral mark loads on the welcome screen', await flower.evaluate(img =>
      img.currentSrc.endsWith('/ornaments/bunga-raya.webp') && img.complete && img.naturalWidth > 0));
    for (const [selector, expected] of [
      ['[data-frame-choice]', ['Black', 'Ivory', 'Maroon']],
      ['[data-preview-frame]', ['Black', 'Ivory', 'Maroon']],
      ['[data-orient-choice]', ['Portrait', 'Group']],
      ['[data-preview-orient]', ['Portrait', 'Group']],
      ['.mode-tab', ['Single Photo', '3-Photo Strip']],
    ]) {
      const labels = await page.locator(selector).allTextContents();
      assertCheck(`English photo options on ${selector}`,
        labels.map(label => label.trim()).join('|') === expected.join('|'));
    }

    const swRegistered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.getRegistration();
      return Boolean(reg && (reg.active || reg.installing || reg.waiting));
    });
    assertCheck('Service Worker v2 registered', swRegistered);

    // Enter camera, switch live frames & orientation, flip camera, capture with 3s countdown
    await page.click('#enterBoothBtn');
    await page.waitForSelector('#screen-studio.active');
    await page.waitForFunction(() => document.getElementById('liveVideo').videoWidth > 0, null,
      { polling: 100, timeout: 12000 });

    await page.click('[data-frame-choice="gading-bunga-raya"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-studio-ivory-390x844.png') });

    await page.click('[data-orient-choice="landscape-3-2"]');
    await page.waitForTimeout(250);
    await page.click('[data-orient-choice="portrait-4-5"]');
    await page.click('[data-frame-choice="hitam-songket"]');
    await page.click('#flipCamBtn');
    await page.waitForFunction(
      () => !document.getElementById('flipCamBtn').disabled && document.getElementById('liveVideo').videoWidth > 0,
      null,
      { timeout: 8000 }
    );

    const t0 = Date.now();
    await page.click('#shutterBtn');
    await page.waitForSelector('#countdownOverlay:not(.hidden)');
    await page.waitForSelector('#screen-preview.active', { timeout: 10000 });
    const elapsed = Date.now() - t0;
    assertCheck('Live 3s countdown capture transitions cleanly to Preview', elapsed >= 2700 && elapsed <= 6500, `${elapsed}ms`);

    // Upload portrait -> test Hitam Songket & Gading Bunga Raya & Group (Landscape) exports
    await page.click('#previewBackBtn');
    await page.waitForSelector('#screen-studio.active');
    await page.setInputFiles('#galleryFileInput', samplePotret);
    await page.waitForSelector('#screen-preview.active');
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-preview-mobile-390x844.png') });

    // Export Hitam Songket Potret
    const [dlNoir] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    const pNoir = path.join(FRAMES_QA_DIR, 'v2-hitam-songket-portrait.jpg');
    await dlNoir.saveAs(pNoir);
    assertCheck('Export Hitam Songket Potret JPEG', fs.statSync(pNoir).size > 25000, dlNoir.suggestedFilename());

    // Switch to Gading Bunga Raya on Preview in 1 tap & export
    await page.click('[data-preview-frame="gading-bunga-raya"]');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-preview-ivory-390x844.png') });
    const [dlIvory] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    const pIvory = path.join(FRAMES_QA_DIR, 'v2-gading-bunga-raya-portrait.jpg');
    await dlIvory.saveAs(pIvory);
    assertCheck('Export Gading Bunga Raya Potret JPEG', fs.statSync(pIvory).size > 25000, dlIvory.suggestedFilename());

    // Switch to Marun Floral on Preview in 1 tap & export
    await page.click('[data-preview-frame="marun-floral"]');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-preview-navy-390x844.png') });
    const [dlNavy] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    const pNavy = path.join(FRAMES_QA_DIR, 'v2-marun-floral-portrait.jpg');
    await dlNavy.saveAs(pNavy);
    assertCheck('Export Marun Floral Potret JPEG', fs.statSync(pNavy).size > 25000, dlNavy.suggestedFilename());

    // Switch to Group (Wide Landscape) & export
    await page.click('[data-preview-orient="landscape-3-2"]');
    await page.waitForTimeout(350);
    const [dlGroup] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    const pGroup = path.join(FRAMES_QA_DIR, 'v2-gading-bunga-raya-group.jpg');
    await dlGroup.saveAs(pGroup);
    assertCheck('Export Group (Landscape 3:2) JPEG', fs.statSync(pGroup).size > 25000, dlGroup.suggestedFilename());

    // Desktop Preview Split Layout Screenshot
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click('[data-preview-orient="portrait-4-5"]');
    await page.click('[data-preview-frame="hitam-songket"]');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-preview-desktop-1440x900.png') });

    // 3. Strip 3 Foto Flow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.click('#previewBackBtn');
    await page.waitForSelector('#screen-studio.active');
    await page.click('#modeStripBtn');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-studio-strip-390x844.png') });

    for (let i = 0; i < 3; i++) {
      await page.setInputFiles('#galleryFileInput', samplePotret);
      await page.waitForTimeout(420);
    }
    await page.waitForSelector('#screen-preview.active', { timeout: 8000 });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(QA_DIR, 'v2-preview-strip-390x844.png') });

    const [dlStrip] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    const pStrip = path.join(FRAMES_QA_DIR, 'v2-hitam-songket-strip.jpg');
    await dlStrip.saveAs(pStrip);
    assertCheck('Export Strip 3 Foto JPEG', dlStrip.suggestedFilename().includes('Strip'), dlStrip.suggestedFilename());

    // Switch strip to Gading Bunga Raya in 1 tap
    await page.click('[data-preview-frame="gading-bunga-raya"]');
    await page.waitForTimeout(350);
    const [dlStripIvory] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
    await dlStripIvory.saveAs(path.join(FRAMES_QA_DIR, 'v2-gading-bunga-raya-strip.jpg'));
    assertCheck('Export Gading Bunga Raya Strip 3 Foto JPEG', dlStripIvory.suggestedFilename().includes('Gading-Bunga-Raya-Strip'));


    // Every combination must produce the same JPEG bytes shown in the preview.
    async function verifyPreviewExport(frame, format, width, height) {
      const previous = await page.locator('#previewCanvasImg').getAttribute('src');
      await page.click(`[data-preview-frame="${frame}"]`);
      await page.waitForFunction((old) => {
        const img = document.querySelector('#previewCanvasImg');
        return img.src !== old && img.complete && img.naturalWidth > 0;
      }, previous);
      const preview = await page.locator('#previewCanvasImg').evaluate(async img => ({
        width: img.naturalWidth, height: img.naturalHeight,
        bytes: Array.from(new Uint8Array(await (await fetch(img.src)).arrayBuffer())),
      }));
      const [download] = await Promise.all([page.waitForEvent('download'), page.click('#savePhotoBtn')]);
      assertCheck(`${frame} ${format} preview matches saved JPEG`,
        preview.width === width && preview.height === height &&
        Buffer.from(preview.bytes).equals(fs.readFileSync(await download.path())));
    }
    const themes = ['hitam-songket', 'gading-bunga-raya', 'marun-floral'];
    for (const theme of themes) await verifyPreviewExport(theme, 'strip', 760, 2240);
    await page.locator('#previewStripSlots button').nth(1).click();
    await page.waitForFunction(() => document.getElementById('liveVideo').videoWidth > 0);
    await page.click('#shutterBtn');
    await page.waitForSelector('#screen-preview.active');
    assertCheck('Retake second pose returns to three-shot preview', await page.locator('#previewStripSlots button').count() === 3);
    await page.click('#previewBackBtn');
    await page.click('#modeSingleBtn');
    await page.setInputFiles('#galleryFileInput', samplePotret);
    await page.waitForSelector('#screen-preview.active');
    for (const [format,width,height] of [['portrait-4-5',1080,1350],['landscape-3-2',1800,1200]]) {
      await page.click(`[data-preview-orient="${format}"]`);
      await page.waitForFunction(w => document.querySelector('#previewCanvasImg').naturalWidth === w, width);
      for (const theme of themes) await verifyPreviewExport(theme, format, width, height);
    }
    await page.evaluate(() => Object.defineProperty(navigator, 'canShare', {value: () => false, configurable: true}));
    const [sharedFile] = await Promise.all([page.waitForEvent('download'), page.click('#shareMomentBtn')]);
    assertCheck('Share fallback delivers a JPEG', sharedFile.suggestedFilename().endsWith('.jpg'));

    // 4. Offline PWA Reload
    await mainCtx.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    assertCheck('Offline PWA shell loads cleanly', await page.isVisible('#landingHeadline') && await page.evaluate(() => Boolean(window.__SKSJ_BOOTH__)));
    await mainCtx.setOffline(false);
    await mainCtx.close();

    // 5. Camera Permission Fallback + Optional Consent Drive Upload Gate
    const errCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const errPage = await errCtx.newPage();
    await errPage.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: () => Promise.reject(Object.assign(new Error('Denied'), { name: 'NotAllowedError' })),
          enumerateDevices: () => Promise.resolve([]),
        },
        configurable: true,
      });
    });
    await errPage.route('**/config.js', async (route) => {
      const response = await route.fetch();
      const body = (await response.text())
        .replace('enabled: false,', 'enabled: true,')
        .replace("uploadEndpoint: '',", "uploadEndpoint: 'https://script.google.com/macros/s/test/exec',");
      await route.fulfill({ response, body });
    });

    await errPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await errPage.click('#enterBoothBtn');
    await errPage.waitForSelector('#cameraFallback:not(.hidden)');
    assertCheck('Friendly camera fallback displayed', await errPage.isVisible('#cameraFallback'));

    await errPage.setInputFiles('#galleryFileInput', samplePotret);
    await errPage.waitForSelector('#screen-preview.active');
    await errPage.waitForSelector('#memoriesCard:not(.hidden)');
    assertCheck('Drive upload locked until consent checked', await errPage.isDisabled('#memoriesUploadBtn'));
    await errPage.check('#memoriesConsentCheck');
    assertCheck('Drive upload unlocked after explicit consent', !(await errPage.isDisabled('#memoriesUploadBtn')));
    await errCtx.close();

    assertCheck('Zero console or uncaught runtime errors', consoleErrors.length === 0, consoleErrors.join(' | '));
    assertCheck('Zero 404 or failed asset requests', failedRequests.length === 0, failedRequests.join(' | '));

    console.log(`\nALL ${results.length} STREAMLINED E2E & VISUAL QA CHECKS PASSED!`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('\nQA SUITE FAILED:', err);
  process.exit(1);
});
