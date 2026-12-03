/**
 * Camera Stream Lifecycle Manager & Orientation-Safe Image Loader
 * Handles natural 4:3 sensor requests, front/rear switching, in-app browser
 * detection, graceful permission errors, and high-res frame capture.
 */

export function detectInAppBrowser() {
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/Line\//i.test(ua)) return 'LINE';
  if (/Musical_ly|TikTok|BytedanceWebview/i.test(ua)) return 'TikTok';
  if (/MicroMessenger/i.test(ua)) return 'WeChat';
  if (/Snapchat/i.test(ua)) return 'Snapchat';
  return null;
}

export function isIOSDevice() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function stopTracks(stream) {
  stream?.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Continue stopping any remaining tracks.
    }
  });
}

export class CameraController {
  constructor(videoEl) {
    this.videoEl = videoEl;
    this.stream = null;
    this.facingMode = 'user';
    this.isActive = false;
    this.isFrontCamera = true;
    this.deviceCount = 1;
    this.request = null;
  }

  stop() {
    this.request?.abort();
    this.request = null;
    stopTracks(this.stream);
    this.stream = null;
    this.isActive = false;
    if (this.videoEl) {
      this.videoEl.pause?.();
      this.videoEl.srcObject = null;
      this.videoEl.load?.();
    }
  }

  async start(facingMode = this.facingMode) {
    this.stop();
    this.request = new AbortController();
    const { signal } = this.request;
    this.facingMode = facingMode;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return {
        ok: false,
        reason: 'unsupported',
        inApp: detectInAppBrowser(),
      };
    }

    // Request natural 4:3 high-res first to avoid mobile sensor crop, then graceful fallbacks
    const constraintChain = [
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
        audio: false,
      },
      {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      },
      { video: { facingMode }, audio: false },
      { video: true, audio: false },
    ];

    let lastError = null;
    let stream = null;
    for (const constraints of constraintChain) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        if (signal.aborted) return { ok: false, cancelled: true };
        lastError = err;
        if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
          break;
        }
      }
    }

    if (signal.aborted) {
      if (stream !== this.stream) stopTracks(stream);
      return { ok: false, cancelled: true };
    }

    if (!stream) {
      const name = lastError?.name || 'UnknownError';
      let reason = 'unavailable';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        reason = 'denied';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        reason = 'no-camera';
      } else if (name === 'NotReadableError') {
        reason = 'in-use';
      }
      return {
        ok: false,
        reason,
        errorName: name,
        inApp: detectInAppBrowser(),
      };
    }

    this.stream = stream;
    this.videoEl.srcObject = stream;
    this.videoEl.setAttribute('playsinline', '');
    this.videoEl.muted = true;

    const track = stream.getVideoTracks()[0];
    const settings = track && typeof track.getSettings === 'function' ? track.getSettings() : {};
    const isFrontCamera = settings.facingMode
      ? settings.facingMode === 'user'
      : facingMode === 'user';

    // Enumerate cameras to check if flip is meaningful
    let deviceCount = 1;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      deviceCount = devices.filter((d) => d.kind === 'videoinput').length;
    } catch {
      // Continue with the default when enumeration is unavailable.
    }
    if (signal.aborted) return { ok: false, cancelled: true };

    try {
      await this.videoEl.play();
    } catch {
      // Autoplay attribute handles playback if gesture already happened
    }
    if (signal.aborted) return { ok: false, cancelled: true };

    // Wait for real video dimensions (robust against slower cold camera starts)
    if (!this.videoEl.videoWidth) {
      await new Promise((resolve) => {
        const onReady = () => {
          if (this.videoEl.videoWidth) finish();
        };
        const finish = () => {
          clearTimeout(timer);
          this.videoEl.removeEventListener('loadedmetadata', onReady);
          this.videoEl.removeEventListener('playing', onReady);
          signal.removeEventListener('abort', finish);
          resolve();
        };
        const timer = setTimeout(finish, 3000);
        this.videoEl.addEventListener('loadedmetadata', onReady);
        this.videoEl.addEventListener('playing', onReady);
        signal.addEventListener('abort', finish, { once: true });
      });
    }
    if (signal.aborted) return { ok: false, cancelled: true };

    this.isFrontCamera = isFrontCamera;
    this.deviceCount = deviceCount;
    this.isActive = stream.active;
    return {
      ok: true,
      isFrontCamera: this.isFrontCamera,
      width: this.videoEl.videoWidth,
      height: this.videoEl.videoHeight,
      deviceCount: this.deviceCount,
    };
  }

  async toggleFacing() {
    const next = this.facingMode === 'user' ? 'environment' : 'user';
    return this.start(next);
  }

  /**
   * Captures the current full-resolution video frame into an offscreen HTMLCanvasElement.
   */
  captureFrame() {
    const v = this.videoEl;
    if (!v || !v.videoWidth || !v.videoHeight) return null;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    return canvas;
  }
}

/**
 * Loads an uploaded File/Blob with automatic EXIF orientation handling (via createImageBitmap
 * when available) and safe downscaling for giant 48MP mobile photos to prevent iOS Safari
 * canvas memory crashes while keeping ultra-sharp photographic fidelity.
 */
export async function loadOrientedImageFromFile(file, maxDimension = 3200) {
  if (!file) throw new Error('Sila pilih foto dahulu.');

  let source = null;
  let srcW = 0;
  let srcH = 0;
  let cleanup = () => {};

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      source = bitmap;
      srcW = bitmap.width;
      srcH = bitmap.height;
      cleanup = () => {
        try {
          bitmap.close();
        } catch {
          // ignore
        }
      };
    } catch {
      source = null;
    }
  }

  if (!source) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Fail ini gagal dibuka. Pilih foto lain.'));
        el.src = url;
      });
      source = img;
      srcW = img.naturalWidth || img.width;
      srcH = img.naturalHeight || img.height;
      cleanup = () => URL.revokeObjectURL(url);
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  try {
    const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, dstW, dstH);
    return canvas;
  } finally {
    cleanup();
  }
}
