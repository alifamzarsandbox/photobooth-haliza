/**
 * High-Resolution Image Export, Native Web Share API, Filename Generator & Haptics
 */

const COUNTER_KEY = 'haliza_photo_counter';

export function nextPhotoSequence() {
  let n = 1;
  try {
    n = parseInt(localStorage.getItem(COUNTER_KEY) || '0', 10) + 1;
    if (!Number.isFinite(n) || n < 1) n = 1;
    localStorage.setItem(COUNTER_KEY, String(n));
  } catch {
    n = Math.floor(Date.now() % 999) + 1;
  }
  return String(n).padStart(3, '0');
}

export function buildFilename({ filePrefix, collectionSlug, layoutId, mimeType, sequence }) {
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const stripTag = layoutId.startsWith('photostrip') ? '-Strip' : layoutId === 'polaroid' ? '-Polaroid' : '';
  return `${filePrefix}-${collectionSlug}${stripTag}-${sequence}.${ext}`;
}

export function canvasToBlob(canvas, mimeType = 'image/jpeg', quality = 0.93) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode final photograph.'));
      },
      mimeType,
      mimeType === 'image/png' ? undefined : quality
    );
  });
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function canUseNativeFileShare(file) {
  try {
    return (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

export async function sharePhotoBlob(blob, filename, eventConfig) {
  const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
  const title = `${eventConfig.name} — ${eventConfig.headline}`;
  const text = `${eventConfig.headline} · ${eventConfig.name}.`;

  if (canUseNativeFileShare(file)) {
    try {
      await navigator.share({
        files: [file],
        title,
        text,
      });
      return { status: 'shared' };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // Fall through to download fallback
    }
  }

  // Fallback for desktop / browsers without native file share
  triggerDownload(blob, filename);
  return { status: 'downloaded-fallback' };
}

export function triggerHaptic(pattern = 14, enabled = true) {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore unsupported environments
  }
}

/**
 * Subtle optional optical shutter click via Web Audio API (zero audio file needed).
 */
export function playSoftShutterSound(enabled = false) {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.exp(-i / (bufferSize * 0.2));
      data[i] = (Math.random() * 2 - 1) * env * 0.16;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    src.connect(filter);
    filter.connect(ctx.destination);
    src.start(now);
    setTimeout(() => ctx.close().catch(() => {}), 250);
  } catch {
    // ignore audio restrictions
  }
}
