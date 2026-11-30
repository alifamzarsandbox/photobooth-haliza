/**
 * Turnkey QR Code & Luxury Promotional Kit Generator (Run once final live URL is confirmed)
 * Usage: node tools/generate-promo-kit.mjs --url "https://YOUR-USER.github.io/YOUR-REPO/"
 */
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const urlFlagIdx = args.indexOf('--url');
const targetUrl = urlFlagIdx >= 0 ? args[urlFlagIdx + 1] : '';

if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
  console.error(
    'Please provide the confirmed live deployment URL.\n' +
      'Example: node tools/generate-promo-kit.mjs --url "https://username.github.io/photobooth-haliza/"'
  );
  process.exit(1);
}

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'promo');
fs.mkdirSync(OUT_DIR, { recursive: true });
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function fontDataUri(relPath) {
  const b64 = fs.readFileSync(path.join(ROOT, 'node_modules', relPath)).toString('base64');
  return `data:font/woff2;base64,${b64}`;
}

function imageDataUri(relPath, mime) {
  const b64 = fs.readFileSync(path.join(ROOT, relPath)).toString('base64');
  return `data:${mime};base64,${b64}`;
}

async function run() {
  // 1. Crisp SVG QR Code with generous 4-module quiet zone & High (H) error correction
  const qrSvg = await QRCode.toString(targetUrl, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 4,
    color: { dark: '#101110', light: '#F4E8D3' },
  });
  fs.writeFileSync(path.join(OUT_DIR, 'haliza-qr.svg'), qrSvg, 'utf8');
  console.log('[OK] promo/haliza-qr.svg');

  // 2. High-Resolution 2048x2048 PNG QR Code
  await QRCode.toFile(path.join(OUT_DIR, 'haliza-qr-hires.png'), targetUrl, {
    width: 2048,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: { dark: '#101110', light: '#F4E8D3' },
  });
  console.log('[OK] promo/haliza-qr-hires.png (2048x2048)');

  const qrDataUrl = await QRCode.toDataURL(targetUrl, {
    width: 900,
    margin: 4,
    errorCorrectionLevel: 'H',
    color: { dark: '#101110', light: '#F4E8D3' },
  });

  const serif300 = fontDataUri('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-300-normal.woff2');
  const serif300i = fontDataUri('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-300-italic.woff2');
  const sans400 = fontDataUri('@fontsource/inter/files/inter-latin-400-normal.woff2');
  const sans500 = fontDataUri('@fontsource/inter/files/inter-latin-500-normal.woff2');
  const ornaments = Object.fromEntries(['rose-tl', 'rose-br', 'wax-seal'].map(name => [
    name, imageDataUri(`public/assets/ornaments/${name}.webp`, 'image/webp'),
  ]));
  const scriptFont = fontDataUri('@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2');

  const buildPromoHtml = (W, H, isA4) => `<!doctype html><html lang="ms"><head><style>
    @font-face { font-family: 'Great Vibes'; src: url('${scriptFont}') format('woff2'); }
    @font-face { font-family: 'Cormorant Garamond'; font-weight: 300; font-style: normal; src: url('${serif300}') format('woff2'); }
    @font-face { font-family: 'Cormorant Garamond'; font-weight: 300; font-style: italic; src: url('${serif300i}') format('woff2'); }
    @font-face { font-family: 'Inter'; font-weight: 400; font-style: normal; src: url('${sans400}') format('woff2'); }
    @font-face { font-family: 'Inter'; font-weight: 500; font-style: normal; src: url('${sans500}') format('woff2'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: ${W}px; height: ${H}px; overflow: hidden;
      background: #090806; color: #fff2d9; position: relative;
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: ${Math.round(H * 0.068)}px ${Math.round(W * 0.08)}px ${Math.round(H * 0.064)}px;
      text-align: center;
    }
    .bg,.veil { position: absolute; width: 36%; aspect-ratio: 1; background-size: contain; background-repeat: no-repeat; z-index: 1; }
    .bg { top: 0; left: 0; background-image: url('${ornaments['rose-tl']}'); }
    .veil { bottom: 0; right: 0; background-image: url('${ornaments['rose-br']}'); }
    .frame { position: absolute; inset: 3.2%; border: 2px solid #987538; border-radius: 48% 48% 1% 1% / 26% 26% 1% 1%; }
    .seal { width: ${Math.round(W*.112)}px; height: auto; margin-bottom: ${Math.round(W*.016)}px; }
    .z { position: relative; z-index: 2; width: 100%; display: flex; flex-direction: column; align-items: center; }
    .eyebrow { font-family: 'Inter', sans-serif; font-size: ${Math.round(W * 0.018)}px; font-weight: 500; letter-spacing: 0.34em; text-transform: uppercase; color: #D9BD8C; }
    h1 { font-family: 'Great Vibes', cursive; color: #ecd598; font-weight: 400; font-size: ${Math.round(W * 0.104)}px; line-height: 0.96; margin: ${Math.round(H * 0.015)}px 0 ${Math.round(H * 0.012)}px; }
    h1 em { font-style: normal; color: #E8CFA2; }
    .sub { font-family: 'Inter', sans-serif; font-size: ${Math.round(W * 0.02)}px; letter-spacing: 0.24em; text-transform: uppercase; color: #EFE5D5; margin-top: ${Math.round(H * 0.008)}px; }
    .quote { font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: ${Math.round(W * 0.036)}px; color: #D9BD8C; margin-top: ${Math.round(H * 0.01)}px; }
    .qr-box {
      background: #F4E8D3; padding: ${Math.round(W * 0.02)}px;
      border: ${isA4 ? 4 : 2}px solid #D9BD8C;
      box-shadow: 0 24px 64px rgba(0,0,0,0.65);
    }
    .qr-box img { width: ${Math.round(W * 0.38)}px; height: ${Math.round(W * 0.38)}px; display: block; }
    .scan-cta { font-family: 'Inter', sans-serif; font-size: ${Math.round(W * 0.0195)}px; font-weight: 500; letter-spacing: 0.22em; text-transform: uppercase; color: #F4E8D3; margin-top: ${Math.round(H * 0.022)}px; }
    .venue { font-family: 'Inter', sans-serif; font-size: ${Math.round(W * 0.0155)}px; letter-spacing: 0.19em; text-transform: uppercase; color: #A39B8D; margin-top: 0; }
    .url { font-family: 'Inter', sans-serif; font-size: ${Math.round(W * 0.0135)}px; letter-spacing: 0.05em; color: rgba(217,189,140,0.78); margin-top: ${Math.round(H * 0.009)}px; word-break: break-all; }
  </style></head><body>
    <div class="bg"></div><div class="veil"></div><div class="frame"></div>
    <div class="z">
      <img class="seal" src="${ornaments['wax-seal']}" alt=""><div class="eyebrow">SK Subang Jaya &nbsp;·&nbsp; Majlis Persaraan</div>
      <h1>Selaut Kasih,<br><em>Selangit Kenangan</em></h1>
      <div class="sub">Pn. Haliza binti Kamaruzaman</div>

    </div>
    <div class="z">
      <div class="qr-box"><img src="${qrDataUrl}" alt="Photobooth QR Code"></div>
      <div class="scan-cta">Imbas untuk bergambar</div>
    </div>
    <div class="z">
      <div class="venue">Jumaat, 4 Disember 2026 &nbsp;·&nbsp; 2.30 petang</div>
      <div class="url">${targetUrl}</div>
    </div>
  </body></html>`;

  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  try {
    const social = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await social.setContent(buildPromoHtml(1200, 630, false), { waitUntil: 'networkidle' });
    await social.addStyleTag({ content: `
      body { justify-content: center; padding: 20px; }
      .z:has(.qr-box), .url { display: none; }
      .bg,.veil { width: 26%; }
      h1 { font-size: 86px; line-height: 1; }
      .seal { width: 84px; margin-bottom: 14px; }
      .sub { font-size: 22px; } .venue { margin-top: 20px; }
    ` });
    await social.evaluate(() => document.fonts.ready);
    await social.screenshot({ path: path.join(ROOT, 'public/assets/icons/og-card.jpg'), quality: 92 });
    await social.close();

    // 3. WhatsApp-Friendly Digital Promotional Card (1080 x 1350)
    const waPage = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    await waPage.setContent(buildPromoHtml(1080, 1350, false), { waitUntil: 'networkidle' });
    await waPage.evaluate(() => document.fonts.ready);
    await waPage.screenshot({ path: path.join(OUT_DIR, 'haliza-whatsapp-card.jpg'), type: 'jpeg', quality: 92 });
    await waPage.close();
    console.log('[OK] promo/haliza-whatsapp-card.jpg (1080x1350)');

    // 4. Optional A4 Printable Table Display (2480 x 3508 — 300 DPI)
    const a4Page = await browser.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 2 });
    await a4Page.setContent(buildPromoHtml(1240, 1754, true), { waitUntil: 'networkidle' });
    await a4Page.evaluate(() => document.fonts.ready);
    await a4Page.screenshot({ path: path.join(OUT_DIR, 'haliza-a4-printable-display.png'), type: 'png' });
    await a4Page.close();
    console.log('[OK] promo/haliza-a4-printable-display.png (2480x3508 A4 300-DPI)');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
