/**
 * High-Resolution ArtCraft Frame Compositor & Live Transparent Overlay Engine
 * Uses verified 0-alpha rounded-aperture RGBA WebP overlays exported from ArtCraft VectorCraft,
 * keeping live viewfinder 60fps and final exported keepsakes razor-sharp.
 */

import { getLayout } from './layouts.js';
import { getCollection } from './collections.js';

const frameImgCache = new Map();
const paperCache = { paper: null };

function loadImageSafe(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function getFrameOverlayUrl(collectionId, layoutId) {
  const layout = getLayout(layoutId);
  const col = getCollection(collectionId);
  return `./assets/frames/${col.id}-${layout.artKey}.webp`;
}

export async function ensureArtcraftFrame(collectionId, layoutId) {
  const url = getFrameOverlayUrl(collectionId, layoutId);
  if (frameImgCache.has(url)) {
    const existing = frameImgCache.get(url);
    return existing instanceof Promise ? existing : existing;
  }
  const p = loadImageSafe(url).then((img) => {
    frameImgCache.set(url, img);
    return img;
  });
  frameImgCache.set(url, p);
  return p;
}

let preloadPromise = null;
export function ensureFrameAssets(branding) {
  if (preloadPromise) return preloadPromise;
  const pairs = [
    ['hitam-songket', 'portrait-4-5'],
    ['gading-bunga-raya', 'portrait-4-5'],
    ['marun-floral', 'portrait-4-5'],
    ['hitam-songket', 'landscape-3-2'],
    ['gading-bunga-raya', 'landscape-3-2'],
    ['marun-floral', 'landscape-3-2'],
    ['hitam-songket', 'photostrip-3'],
    ['gading-bunga-raya', 'photostrip-3'],
    ['marun-floral', 'photostrip-3'],
  ];
  preloadPromise = Promise.all([
    loadImageSafe(branding?.paperTextureUrl).then((img) => {
      paperCache.paper = img;
    }),
    ...pairs.map(([c, l]) => ensureArtcraftFrame(c, l)),
  ]);
  return preloadPromise;
}

export function traceRoundedRect(ctx, x, y, w, h, r = 0) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function computePhotoDrawRect(boxW, boxH, srcW, srcH, transform = {}) {
  const zoom = Math.max(1, transform.zoom || 1);
  const baseScale = Math.max(boxW / srcW, boxH / srcH);
  const scale = baseScale * zoom;
  const drawW = srcW * scale;
  const drawH = srcH * scale;

  const maxOffsetX = Math.max(0, (drawW - boxW) / 2);
  const maxOffsetY = Math.max(0, (drawH - boxH) / 2);
  const panX = Math.max(-1, Math.min(1, transform.panX || 0));
  const panY = Math.max(-1, Math.min(1, transform.panY || 0));

  return {
    drawW,
    drawH,
    rawW: drawW,
    rawH: drawH,
    centerX: boxW / 2 + panX * maxOffsetX,
    centerY: boxH / 2 + panY * maxOffsetY,
  };
}

function drawSlotPhoto(ctx, slot, source, transform = {}) {
  const srcW = source.naturalWidth || source.videoWidth || source.width;
  const srcH = source.naturalHeight || source.videoHeight || source.height;
  if (!srcW || !srcH) return;

  const placement = computePhotoDrawRect(slot.w, slot.h, srcW, srcH, transform);

  ctx.save();
  traceRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, slot.r || 0);
  ctx.clip();

  ctx.fillStyle = '#0B0B0B';
  ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

  ctx.save();
  ctx.translate(slot.x + placement.centerX, slot.y + placement.centerY);
  if (transform.mirror) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, -placement.rawW / 2, -placement.rawH / 2, placement.rawW, placement.rawH);
  ctx.restore();

  ctx.restore();
}

export function renderLiveFrameOverlay(
  canvas,
  { collectionId, layoutId, event, activeSlotIndex = 0, capturedSlots = [] }
) {
  const layout = getLayout(layoutId);
  const collection = getCollection(collectionId);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const rect = canvas.getBoundingClientRect();
  const W = Math.max(240, Math.round((rect.width || 360) * dpr));
  const H = Math.max(240, Math.round((rect.height || 450) * dpr));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const slots = layout.getSlots(W, H, collection.id);
  const url = getFrameOverlayUrl(collectionId, layoutId);
  const cached = frameImgCache.get(url);
  const artImg = cached && !(cached instanceof Promise) && cached.complete && cached.naturalWidth ? cached : null;

  if (!artImg) {
    // Load asynchronously and trigger repaint once ready; draw clean fallback meantime
    ensureArtcraftFrame(collectionId, layoutId).then((loaded) => {
      if (loaded) {
        renderLiveFrameOverlay(canvas, { collectionId, layoutId, event, activeSlotIndex, capturedSlots });
      }
    });
    collection.drawBackground(ctx, W, H, paperCache);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const liveSlot = layout.category === 'strip' ? slots[activeSlotIndex] || slots[0] : slots[0];
    traceRoundedRect(ctx, liveSlot.x, liveSlot.y, liveSlot.w, liveSlot.h, liveSlot.r || 0);
    ctx.fill();
    ctx.restore();
    collection.drawOverlay(ctx, W, H, slots, event, layout, paperCache);
    return;
  }

  // 1. In strip mode, render already-captured shots & calm numbered placeholders for upcoming slots
  if (layout.category === 'strip') {
    slots.forEach((slot, idx) => {
      if (idx === activeSlotIndex) return;
      const cap = capturedSlots[idx];
      if (cap && cap.source) {
        drawSlotPhoto(ctx, slot, cap.source, cap.transform);
      } else {
        ctx.save();
        traceRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, slot.r || 0);
        ctx.fillStyle = collection.id === 'gading-bunga-raya' ? 'rgba(244, 234, 217, 0.92)' : 'rgba(14, 15, 17, 0.88)';
        ctx.fill();
        ctx.fillStyle = collection.id === 'gading-bunga-raya' ? 'rgba(138, 102, 46, 0.78)' : 'rgba(224, 193, 120, 0.65)';
        ctx.font = `400 ${Math.max(14, Math.round(W * 0.055))}px 'Cormorant Garamond', Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`Foto ${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2);
        ctx.restore();
      }
    });
  }

  // 2. Composite our crisp ArtCraft VectorCraft transparent RGBA WebP overlay on top!
  ctx.drawImage(artImg, 0, 0, W, H);
}

export async function composeFinalCanvas({ collectionId, layoutId, event, branding, shots }) {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }
  const [artImg] = await Promise.all([
    ensureArtcraftFrame(collectionId, layoutId),
    ensureFrameAssets(branding),
  ]);

  const layout = getLayout(layoutId);
  const collection = getCollection(collectionId);
  const W = layout.width;
  const H = layout.height;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const slots = layout.getSlots(W, H, collection.id);

  // Clean base canvas matte
  ctx.fillStyle =
    collection.id === 'gading-bunga-raya'
      ? '#F5EBDC'
      : collection.id === 'marun-floral'
        ? '#510c21'
        : '#0B0C0E';
  ctx.fillRect(0, 0, W, H);

  if (!artImg) {
    collection.drawBackground(ctx, W, H, paperCache);
  }

  // Draw user photo(s) strictly clipped inside each rounded aperture
  slots.forEach((slot, idx) => {
    const shot = shots[idx] || shots[0];
    if (shot && shot.source) {
      drawSlotPhoto(ctx, slot, shot.source, shot.transform);
    } else {
      ctx.save();
      traceRoundedRect(ctx, slot.x, slot.y, slot.w, slot.h, slot.r || 0);
      ctx.fillStyle = '#141514';
      ctx.fill();
      ctx.restore();
    }
  });

  // Composite verified ArtCraft VectorCraft master overlay right on top
  if (artImg) {
    ctx.drawImage(artImg, 0, 0, W, H);
  } else {
    collection.drawOverlay(ctx, W, H, slots, event, layout, paperCache);
  }

  return { canvas, width: W, height: H, collection, layout };
}
