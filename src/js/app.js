/**
 * Streamlined, Heartfelt Photobooth Controller — Majlis Persaraan Pn. Haliza
 * Designed for effortless usability across all ages:
 *   - 2 Signature Classy Frames: Hitam Songket & Gading Bunga Raya
 *   - 3 Essential Formats: Potret, Group (Landscape), and Strip 3 Foto
 *   - Zero filters, zero technical clutter — pure authentic memories.
 */

import { CONFIG } from './config.js';
import { CameraController, loadOrientedImageFromFile, isIOSDevice } from './camera.js';
import { FRAME_COLLECTIONS, getCollection } from '../frames/collections.js';
import { getLayout, isStripLayout } from '../frames/layouts.js';
import {
  ensureFrameAssets,
  computePhotoDrawRect,
  renderLiveFrameOverlay,
  composeFinalCanvas,
} from '../frames/renderer.js';
import {
  nextPhotoSequence,
  buildFilename,
  canvasToBlob,
  triggerDownload,
  sharePhotoBlob,
  triggerHaptic,
} from './export.js';
import { DriveUploader, getPendingQueueCount } from './driveUpload.js';
import { attachPanZoomGestures } from './gestures.js';

const $ = (id) => document.getElementById(id);

export function initPhotoboothApp() {
  const els = {
    screens: {
      landing: $('screen-landing'),
      studio: $('screen-studio'),
      preview: $('screen-preview'),
    },
    // Landing
    heroBackdropImg: $('heroBackdropImg'),
    landingMonogram: $('landingMonogram'),
    landingVenueTop: $('landingVenueTop'),
    landingGalaLabel: $('landingGalaLabel'),
    landingHeadline: $('landingHeadline'),
    landingOrg: $('landingOrg'),
    landingDateVenue: $('landingDateVenue'),
    landingTimeDress: $('landingTimeDress'),
    landingTagline: $('landingTagline'),
    landingWarmSubline: $('landingWarmSubline'),
    landingFooterCredit: $('landingFooterCredit'),
    enterBoothBtn: $('enterBoothBtn'),
    enterStripBtn: $('enterStripBtn'),
    landingUploadInput: $('landingUploadInput'),
    installPwaBtn: $('installPwaBtn'),
    iosInstallHint: $('iosInstallHint'),
    landingQueuePill: $('landingQueuePill'),

    // Studio
    studioBackBtn: $('studioBackBtn'),
    modeSingleBtn: $('modeSingleBtn'),
    modeStripBtn: $('modeStripBtn'),
    studioOrientGroup: $('studioOrientGroup'),
    stageArea: $('studioStageArea'),
    stageBox: $('stageFrameBox'),
    stageWindow: $('stagePhotoWindow'),
    video: $('liveVideo'),
    overlayCanvas: $('stageOverlayCanvas'),
    stripProgressHud: $('stripProgressHud'),
    stripProgressLabel: $('stripProgressLabel'),
    stripDots: $('stripDots'),
    stripTray: $('stripTray'),
    countdownOverlay: $('countdownOverlay'),
    countdownNum: $('countdownNum'),
    countdownSub: $('countdownSub'),
    shutterFlash: $('shutterFlash'),
    cameraFallback: $('cameraFallback'),
    cameraFallbackTitle: $('cameraFallbackTitle'),
    cameraFallbackText: $('cameraFallbackText'),
    retryCameraBtn: $('retryCameraBtn'),
    fallbackUploadBtn: $('fallbackUploadBtn'),
    galleryInput: $('galleryFileInput'),
    shutterBtn: $('shutterBtn'),
    shutterCaption: $('shutterCaption'),
    flipCamBtn: $('flipCamBtn'),

    // Preview
    previewBackBtn: $('previewBackBtn'),
    previewTitleSub: $('previewTitleSub'),
    previewCanvasWrap: $('previewCanvasWrap'),
    previewImg: $('previewCanvasImg'),
    previewKeepsakeNote: $('previewKeepsakeNote'),
    previewDragHint: $('previewDragHint'),
    previewOrientBlock: $('previewOrientBlock'),
    previewStripBlock: $('previewStripBlock'),
    previewStripSlots: $('previewStripSlots'),
    savePhotoBtn: $('savePhotoBtn'),
    shareMomentBtn: $('shareMomentBtn'),
    previewRetakeBtn: $('previewRetakeBtn'),
    previewFooterCredit: $('previewFooterCredit'),

    // Optional Drive Memories
    memoriesCard: $('memoriesCard'),
    memoriesTitle: $('memoriesTitle'),
    memoriesDesc: $('memoriesDesc'),
    memoriesConsentCheck: $('memoriesConsentCheck'),
    memoriesConsentLabel: $('memoriesConsentLabel'),
    memoriesUploadBtn: $('memoriesUploadBtn'),
    memoriesProgressTrack: $('memoriesProgressTrack'),
    memoriesProgressBar: $('memoriesProgressBar'),
    memoriesStatus: $('memoriesStatus'),
    memoriesGalleryLink: $('memoriesGalleryLink'),

    toast: $('appToast'),
  };

  const state = {
    screen: 'landing',
    mode: 'single', // 'single' | 'strip'
    collectionId: CONFIG.photobooth.defaultFrame || 'gading-bunga-raya',
    layoutId: CONFIG.photobooth.defaultLayout || 'portrait-4-5',
    lastSingleLayoutId: CONFIG.photobooth.defaultLayout || 'portrait-4-5',

    countdownSec: CONFIG.photobooth.defaultCountdown ?? 3,
    mirrorSelfie: true,
    liveZoom: 1,
    livePanX: 0,
    livePanY: 0,

    // Photo Strip sequential capture buffer
    stripShots: [],
    activeStripSlot: 0,
    replacingSingleSlotIndex: null,
    isCapturing: false,
    abortCapture: false,

    // Preview composition state
    shots: [],
    lastPreviewUrl: null,
    compositionSignature: '',
    currentSequence: '001',
    isRenderingPreview: false,
    renderQueued: false,
  };

  const camera = new CameraController(els.video);
  const uploader = new DriveUploader(CONFIG.googleDrive);

  /* ==========================================================================
     TOAST & BRANDING HYDRATION
     ========================================================================== */
  let toastTimer = null;
  function showToast(message, tone = 'default', durationMs = 2800) {
    els.toast.textContent = message;
    els.toast.dataset.tone = tone;
    els.toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('visible');
    }, durationMs);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    els.toast.classList.remove('visible');
  }

  function hydrateEventBranding() {
    const ev = CONFIG.event;
    document.title = `${ev.shortName} — ${ev.headline} | Digital Photobooth`;
    if (els.heroBackdropImg && CONFIG.branding.heroBackdropUrl) {
      els.heroBackdropImg.src = CONFIG.branding.heroBackdropUrl;
    }
    els.landingMonogram.textContent = ev.monogram;
    els.landingVenueTop.textContent = ev.venue;
    els.landingGalaLabel.textContent = ev.galaLabel;
    if (ev.headline.toLowerCase() === 'selaut kasih, selangit kenangan') {
      els.landingHeadline.innerHTML = 'Selaut Kasih,<br /><em>Selangit Kenangan</em>';
    } else {
      els.landingHeadline.textContent = ev.headline;
    }
    els.landingOrg.textContent = ev.tagline;
    els.landingDateVenue.textContent = `${[ev.date, ev.venue].filter(Boolean).join(' · ')}`;
    els.landingTimeDress.textContent = ev.time;
    els.landingTagline.textContent = '';
    els.landingWarmSubline.textContent = ev.warmSubline || '';
    els.previewKeepsakeNote.textContent = ev.keepsakeNote || 'Kenangan bersama Pn. Haliza binti Kamaruzaman.';
    if (ev.footerCredit) {
      if (els.landingFooterCredit) els.landingFooterCredit.textContent = ev.footerCredit;
      if (els.previewFooterCredit) els.previewFooterCredit.textContent = ev.footerCredit;
    }

    const gd = CONFIG.googleDrive;
    els.memoriesTitle.textContent = gd.consentTitle;
    els.memoriesDesc.textContent = gd.consentDescription;
    els.memoriesConsentLabel.textContent = gd.consentCheckboxText;
    if (gd.galleryVisible && gd.galleryUrl) {
      els.memoriesGalleryLink.href = gd.galleryUrl;
      els.memoriesGalleryLink.classList.remove('hidden');
    }
  }

  /* ==========================================================================
     SCREEN NAVIGATION
     ========================================================================== */
  async function navigate(target) {
    state.screen = target;
    Object.entries(els.screens).forEach(([key, el]) => {
      el.classList.toggle('active', key === target);
    });

    if (target === 'studio') {
      syncStudioUI();
      requestAnimationFrame(() => fitStage());
      await Promise.all([
        ensureFrameAssets(CONFIG.branding).then(() => redrawLiveOverlay()),
        initLiveCamera(),
      ]);
    } else {
      cancelActiveCapture();
      camera.stop();
    }

    if (target === 'preview') {
      syncPreviewUI();
      await schedulePreviewRender();
    }

    if (target === 'landing') {
      refreshQueuePill();
    }
  }

  /* ==========================================================================
     CAMERA & LIVE VIEWFINDER GEOMETRY
     ========================================================================== */
  async function initLiveCamera() {
    els.cameraFallback.classList.add('hidden');
    const res = await camera.start(camera.facingMode);
    if (!res.ok) {
      showCameraFallback(res);
      return;
    }
    state.mirrorSelfie = res.isFrontCamera;
    els.flipCamBtn.disabled = false;
    layoutLiveVideo();
  }

  function showCameraFallback({ reason, inApp }) {
    els.cameraFallback.classList.remove('hidden');
    if (inApp) {
      els.cameraFallbackTitle.textContent = `Buka dalam ${isIOSDevice() ? 'Safari' : 'Chrome'}`;
      els.cameraFallbackText.textContent = `${inApp} mengehadkan akses kamera. Buka pautan dalam ${
        isIOSDevice() ? 'Safari' : 'Chrome'
      } atau pilih foto dari galeri telefon.`;
    } else if (reason === 'denied') {
      els.cameraFallbackTitle.textContent = 'Kebenaran Kamera Diperlukan';
      els.cameraFallbackText.textContent =
        'Benarkan akses kamera dan tekan Cuba Kamera Semula, atau pilih foto dari galeri.';
    } else {
      els.cameraFallbackTitle.textContent = 'Kamera Tidak Tersedia';
      els.cameraFallbackText.textContent =
        'Cuba kamera semula atau pilih foto dari galeri telefon.';
    }
  }

  function fitStage() {
    if (state.screen !== 'studio') return;
    const layout = getLayout(state.layoutId);
    const wrap = els.stageArea;
    const cs = getComputedStyle(wrap);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const trayReserve = state.mode === 'strip' ? 74 : 0;
    const availW = Math.max(180, wrap.clientWidth - padX);
    const availH = Math.max(200, wrap.clientHeight - padY - trayReserve);

    const aspect = layout.width / layout.height;
    let w = availW;
    let h = w / aspect;
    if (h > availH) {
      h = availH;
      w = h * aspect;
    }

    els.stageBox.style.width = `${Math.floor(w)}px`;
    els.stageBox.style.height = `${Math.floor(h)}px`;

    const slots = layout.getSlots(w, h, state.collectionId);
    const slotIdx = state.mode === 'strip' ? Math.min(state.activeStripSlot, slots.length - 1) : 0;
    const slot = slots[slotIdx] || slots[0];

    Object.assign(els.stageWindow.style, {
      left: `${slot.x}px`,
      top: `${slot.y}px`,
      width: `${slot.w}px`,
      height: `${slot.h}px`,
      borderRadius: `${slot.r || 0}px`,
    });

    layoutLiveVideo();
    redrawLiveOverlay();
  }

  function layoutLiveVideo() {
    const v = els.video;
    const winW = els.stageWindow.clientWidth;
    const winH = els.stageWindow.clientHeight;
    if (!winW || !winH) return;

    const srcW = v.videoWidth || 1280;
    const srcH = v.videoHeight || 960;
    const placement = computePhotoDrawRect(winW, winH, srcW, srcH, {
      zoom: state.liveZoom,
      panX: state.livePanX,
      panY: state.livePanY,
    });

    const left = placement.centerX - placement.rawW / 2;
    const top = placement.centerY - placement.rawH / 2;

    Object.assign(v.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${placement.rawW}px`,
      height: `${placement.rawH}px`,
      transform: state.mirrorSelfie ? 'scaleX(-1)' : 'none',
    });
  }

  function redrawLiveOverlay() {
    if (state.screen !== 'studio') return;
    renderLiveFrameOverlay(els.overlayCanvas, {
      collectionId: state.collectionId,
      layoutId: state.layoutId,
      event: CONFIG.event,
      activeSlotIndex: state.activeStripSlot,
      capturedSlots: state.stripShots,
    });
  }

  /* ==========================================================================
     STUDIO UI SYNCHRONISATION
     ========================================================================== */
  function syncStudioUI() {
    const isStrip = state.mode === 'strip';
    els.modeSingleBtn.setAttribute('aria-pressed', String(!isStrip));
    els.modeStripBtn.setAttribute('aria-pressed', String(isStrip));
    els.studioOrientGroup.classList.toggle('hidden', isStrip);

    document.querySelectorAll('[data-frame-choice]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.frameChoice === state.collectionId));
    });
    document.querySelectorAll('[data-orient-choice]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.orientChoice === state.layoutId));
    });

    if (state.isCapturing) {
      els.shutterCaption.textContent = 'Batal';
    } else if (state.replacingSingleSlotIndex !== null) {
      els.shutterCaption.textContent = `Ulang #${state.replacingSingleSlotIndex + 1}`;
    } else {
      els.shutterCaption.textContent = isStrip ? 'Mula 3 Foto' : 'Ambil Foto';
    }

    els.stripProgressHud.classList.toggle('hidden', !isStrip);
    els.stripTray.classList.toggle('hidden', !isStrip);
    if (isStrip) renderStripHudAndTray();
  }

  function renderStripHudAndTray() {
    const total = 3;
    const capturedCount = state.stripShots.filter(Boolean).length;

    if (state.replacingSingleSlotIndex !== null) {
      els.stripProgressLabel.textContent = `Mengulang foto ${state.replacingSingleSlotIndex + 1} daripada ${total}`;
    } else {
      els.stripProgressLabel.textContent = `Foto ${Math.min(state.activeStripSlot + 1, total)} daripada ${total}`;
    }

    els.stripDots.innerHTML = '';
    els.stripTray.innerHTML = '';

    for (let i = 0; i < total; i++) {
      const dot = document.createElement('span');
      dot.className = 'strip-dot';
      if (state.stripShots[i]) dot.classList.add('captured');
      if (i === state.activeStripSlot) dot.classList.add('current');
      els.stripDots.appendChild(dot);

      const slotBtn = document.createElement('button');
      slotBtn.type = 'button';
      slotBtn.className = 'strip-thumb-slot';
      if (state.stripShots[i]) slotBtn.classList.add('filled');
      if (i === state.activeStripSlot) slotBtn.classList.add('active-slot');
      slotBtn.setAttribute('aria-label', `Foto ${i + 1}`);
      if (state.stripShots[i]?.thumbUrl) {
        const img = document.createElement('img');
        img.src = state.stripShots[i].thumbUrl;
        img.alt = `Foto ${i + 1}`;
        slotBtn.appendChild(img);
      } else {
        slotBtn.textContent = String(i + 1);
      }
      slotBtn.addEventListener('click', () => {
        if (state.isCapturing) return;
        state.activeStripSlot = i;
        syncStudioUI();
        fitStage();
      });
      els.stripTray.appendChild(slotBtn);
    }

    if (capturedCount === total && !state.isCapturing) {
      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'btn btn-primary';
      doneBtn.style.minHeight = '46px';
      doneBtn.style.padding = '0 1rem';
      doneBtn.style.fontSize = '0.72rem';
      doneBtn.textContent = 'Lihat Strip';
      doneBtn.addEventListener('click', () => openStripPreview());
      els.stripTray.appendChild(doneBtn);
    }
  }

  function setMode(nextMode) {
    if (state.isCapturing) return;
    state.mode = nextMode;
    state.replacingSingleSlotIndex = null;
    if (nextMode === 'strip') {
      state.layoutId = 'photostrip-3';
      state.stripShots = [];
      state.activeStripSlot = 0;
    } else {
      state.layoutId = state.lastSingleLayoutId || 'portrait-4-5';
    }
    syncStudioUI();
    fitStage();
  }

  /* ==========================================================================
     CAPTURE ENGINE (Foto Tunggal & 3-Shot Automatic Photo Strip)
     ========================================================================== */
  function waitMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function runCountdown(seconds, subText = 'Senyum...') {
    if (!seconds || seconds <= 0) return true;
    els.countdownSub.textContent = subText;
    els.countdownOverlay.classList.remove('hidden');

    for (let s = seconds; s >= 1; s--) {
      if (state.abortCapture) {
        els.countdownOverlay.classList.add('hidden');
        return false;
      }
      els.countdownNum.textContent = String(s);
      els.countdownNum.style.animation = 'none';
      void els.countdownNum.offsetWidth;
      els.countdownNum.style.animation = '';
      triggerHaptic(10, CONFIG.photobooth.enableHaptics);
      await waitMs(1000);
    }

    els.countdownOverlay.classList.add('hidden');
    return !state.abortCapture;
  }

  function fireShutterVisual() {
    els.shutterFlash.classList.remove('fire');
    void els.shutterFlash.offsetWidth;
    els.shutterFlash.classList.add('fire');
    triggerHaptic([18, 30, 12], CONFIG.photobooth.enableHaptics);
  }

  function cancelActiveCapture() {
    state.abortCapture = true;
    state.isCapturing = false;
    els.countdownOverlay.classList.add('hidden');
    els.shutterBtn.classList.remove('counting');
    syncStudioUI();
  }

  async function handleShutterClick() {
    if (state.isCapturing) {
      cancelActiveCapture();
      showToast('Dibatalkan.');
      return;
    }

    if (!camera.isActive || !els.video.videoWidth) {
      showToast('Kamera belum aktif. Pilih foto dari galeri.', 'warn');
      return;
    }

    state.isCapturing = true;
    state.abortCapture = false;
    els.shutterBtn.classList.add('counting');
    syncStudioUI();

    try {
      if (state.mode === 'single') {
        const ok = await runCountdown(state.countdownSec, 'Senyum...');
        if (!ok) return;
        fireShutterVisual();
        const frameCanvas = camera.captureFrame();
        if (!frameCanvas) throw new Error('Foto gagal diambil.');

        state.shots = [
          {
            source: frameCanvas,
            transform: {
              zoom: state.liveZoom,
              panX: state.livePanX,
              panY: state.livePanY,
              mirror: state.mirrorSelfie,
            },
          },
        ];
        state.currentSequence = nextPhotoSequence();
        await waitMs(180);
        await navigate('preview');
      } else {
        const total = 3;

        // Retaking a single specific photo in the 3-shot strip
        if (state.replacingSingleSlotIndex !== null) {
          const idx = state.replacingSingleSlotIndex;
          state.activeStripSlot = idx;
          syncStudioUI();
          fitStage();
          const ok = await runCountdown(state.countdownSec, `Foto ${idx + 1} daripada ${total}`);
          if (!ok) return;
          fireShutterVisual();
          const cap = captureStripShot();
          if (cap) {
            state.stripShots[idx] = cap;
            state.shots[idx] = { source: cap.source, transform: { ...cap.transform } };
          }
          state.replacingSingleSlotIndex = null;
          await waitMs(220);
          await navigate('preview');
          return;
        }

        // Full 3-shot automatic sequence
        const startSlot = state.stripShots.length >= total ? 0 : state.activeStripSlot;
        if (startSlot === 0 && state.stripShots.filter(Boolean).length === total) {
          state.stripShots = [];
        }

        for (let i = startSlot; i < total; i++) {
          if (state.abortCapture) return;
          state.activeStripSlot = i;
          syncStudioUI();
          fitStage();
          const ok = await runCountdown(
            i === startSlot ? state.countdownSec : CONFIG.photobooth.photostripGapSeconds || 3,
            `Pose ${i + 1} daripada ${total}`
          );
          if (!ok) return;
          fireShutterVisual();
          const cap = captureStripShot();
          if (cap) {
            state.stripShots[i] = cap;
            syncStudioUI();
            redrawLiveOverlay();
          }
          await waitMs(500);
        }

        if (!state.abortCapture && state.stripShots.filter(Boolean).length === total) {
          await openStripPreview();
        }
      }
    } catch (err) {
      showToast(err?.message || 'Foto gagal diambil.', 'err');
    } finally {
      state.isCapturing = false;
      els.shutterBtn.classList.remove('counting');
      syncStudioUI();
    }
  }

  function captureStripShot() {
    const frameCanvas = camera.captureFrame();
    if (!frameCanvas) return null;
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = 120;
    thumbCanvas.height = 144;
    const tctx = thumbCanvas.getContext('2d');
    if (state.mirrorSelfie) {
      tctx.translate(120, 0);
      tctx.scale(-1, 1);
    }
    tctx.drawImage(frameCanvas, 0, 0, 120, 144);
    return {
      source: frameCanvas,
      transform: {
        zoom: state.liveZoom,
        panX: state.livePanX,
        panY: state.livePanY,
        mirror: state.mirrorSelfie,
      },
      thumbUrl: thumbCanvas.toDataURL('image/jpeg', 0.72),
    };
  }

  async function openStripPreview() {
    state.shots = state.stripShots.map((s) => ({
      source: s.source,
      transform: { ...s.transform },
    }));
    state.currentSequence = nextPhotoSequence();
    hideToast();
    await navigate('preview');
  }

  /* ==========================================================================
     GALLERY PHOTO UPLOAD
     ========================================================================== */
  async function handleFileUpload(file) {
    if (!file) return;
    try {
      showToast('Menyediakan foto...', 'default', 1600);
      const canvas = await loadOrientedImageFromFile(file, 3200);
      const newShot = {
        source: canvas,
        transform: { zoom: 1, panX: 0, panY: 0, mirror: false },
      };

      if (state.mode === 'strip' && state.screen === 'studio') {
        const total = 3;
        const idx =
          state.replacingSingleSlotIndex !== null
            ? state.replacingSingleSlotIndex
            : state.activeStripSlot;
        const thumbUrl = canvas.toDataURL('image/jpeg', 0.65);
        state.stripShots[idx] = { ...newShot, thumbUrl };

        if (state.replacingSingleSlotIndex !== null) {
          state.shots[idx] = newShot;
          state.replacingSingleSlotIndex = null;
          hideToast();
          await navigate('preview');
          return;
        }

        if (state.stripShots.filter(Boolean).length >= total) {
          await openStripPreview();
        } else {
          state.activeStripSlot = Math.min(idx + 1, total - 1);
          syncStudioUI();
          fitStage();
          showToast(`Foto ${idx + 1} added. Ready for Foto ${state.activeStripSlot + 1}.`);
        }
        return;
      }

      // Single photo upload — auto-match Potret or Group (Landscape) to uploaded photo shape!
      state.mode = 'single';
      const isWide = canvas.width > canvas.height * 1.12;
      state.layoutId = isWide ? 'landscape-3-2' : 'portrait-4-5';
      state.lastSingleLayoutId = state.layoutId;
      state.shots = [newShot];
      state.currentSequence = nextPhotoSequence();
      hideToast();
      await navigate('preview');
    } catch (err) {
      showToast(err?.message || 'Foto gagal dibuka.', 'err');
    }
  }

  /* ==========================================================================
     PREVIEW, EXPORT & OPTIONAL DRIVE ARCHIVE
     ========================================================================== */
  function computeSignature() {
    const tr = JSON.stringify(state.shots.map((s) => s.transform));
    return `${state.currentSequence}|${state.collectionId}|${state.layoutId}|${tr}`;
  }

  function syncPreviewUI() {
    const col = getCollection(state.collectionId);
    const layout = getLayout(state.layoutId);
    const isStrip = isStripLayout(state.layoutId) && state.shots.length > 1;

    els.previewTitleSub.textContent = `${col.name} · ${layout.name}`;

    document.querySelectorAll('[data-preview-frame]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.previewFrame === state.collectionId));
    });

    els.previewOrientBlock.classList.toggle('hidden', isStrip);
    if (els.previewDragHint) els.previewDragHint.classList.toggle('hidden', isStrip);
    if (!isStrip) {
      document.querySelectorAll('[data-preview-orient]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.previewOrient === state.layoutId));
      });
    }

    els.previewStripBlock.classList.toggle('hidden', !isStrip);
    if (isStrip) {
      els.previewStripSlots.innerHTML = '';
      state.shots.forEach((_, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preview-slot-btn';
        btn.textContent = `Ulang ${idx + 1}`;
        btn.addEventListener('click', () => {
          state.replacingSingleSlotIndex = idx;
          state.activeStripSlot = idx;
          navigate('studio');
        });
        els.previewStripSlots.appendChild(btn);
      });
    }

    const driveReady = uploader.isConfigured();
    els.memoriesCard.classList.toggle('hidden', !driveReady);
    if (driveReady) syncMemoriesCardState();
  }

  function syncMemoriesCardState() {
    const alreadySent = uploader.hasAlreadyUploaded(state.compositionSignature);
    if (alreadySent) {
      els.memoriesUploadBtn.disabled = true;
      els.memoriesUploadBtn.textContent = 'Disimpan dalam Album';
      els.memoriesStatus.textContent = 'Foto anda telah ditambah ke album majlis.';
      els.memoriesStatus.dataset.tone = 'ok';
    } else {
      els.memoriesUploadBtn.disabled = !els.memoriesConsentCheck.checked;
      els.memoriesUploadBtn.textContent = 'Tambah ke Album Majlis';
    }
  }

  async function schedulePreviewRender() {
    if (state.isRenderingPreview) {
      state.renderQueued = true;
      return;
    }
    state.isRenderingPreview = true;
    try {
      do {
        state.renderQueued = false;
        const { canvas } = await composeFinalCanvas({
          collectionId: state.collectionId,
          layoutId: state.layoutId,
          event: CONFIG.event,
          branding: CONFIG.branding,
          shots: state.shots,
        });
        state.compositionSignature = computeSignature();
        const blob = await canvasToBlob(canvas, 'image/jpeg', CONFIG.photobooth.photoQuality);
        const nextUrl = URL.createObjectURL(blob);
        if (state.lastPreviewUrl) URL.revokeObjectURL(state.lastPreviewUrl);
        state.lastPreviewUrl = nextUrl;
        els.previewImg.src = nextUrl;
        if (uploader.isConfigured()) syncMemoriesCardState();
      } while (state.renderQueued);
    } catch (err) {
      showToast(err?.message || 'Pratonton gagal disediakan.', 'err');
    } finally {
      state.isRenderingPreview = false;
    }
  }

  async function buildFinalExportBlob() {
    const { canvas, collection } = await composeFinalCanvas({
      collectionId: state.collectionId,
      layoutId: state.layoutId,
      event: CONFIG.event,
      branding: CONFIG.branding,
      shots: state.shots,
    });
    const blob = await canvasToBlob(canvas, 'image/jpeg', CONFIG.photobooth.photoQuality);
    const filename = buildFilename({
      filePrefix: CONFIG.event.filePrefix,
      collectionSlug: collection.fileSlug,
      layoutId: state.layoutId,
      mimeType: 'image/jpeg',
      sequence: state.currentSequence,
    });
    return { blob, filename };
  }

  async function handleSavePhoto() {
    els.savePhotoBtn.disabled = true;
    try {
      const { blob, filename } = await buildFinalExportBlob();
      triggerDownload(blob, filename);
      triggerHaptic(16, CONFIG.photobooth.enableHaptics);
      showToast('Foto disimpan pada peranti anda.', 'ok', 3000);
    } catch (err) {
      showToast(err?.message || 'Foto gagal disimpan.', 'err');
    } finally {
      els.savePhotoBtn.disabled = false;
    }
  }

  async function handleShareMoment() {
    els.shareMomentBtn.disabled = true;
    try {
      const { blob, filename } = await buildFinalExportBlob();
      const res = await sharePhotoBlob(blob, filename, CONFIG.event);
      if (res.status === 'shared') {
        showToast('Foto telah dikongsi.', 'ok');
      } else if (res.status === 'downloaded-fallback') {
        showToast('Foto dimuat turun. Anda boleh berkongsi melalui WhatsApp.', 'ok', 3400);
      }
    } catch (err) {
      showToast(err?.message || 'Foto gagal dikongsi.', 'err');
    } finally {
      els.shareMomentBtn.disabled = false;
    }
  }

  async function handleConsentedDriveUpload() {
    if (!els.memoriesConsentCheck.checked) {
      showToast('Tandakan kotak persetujuan dahulu.', 'warn');
      return;
    }
    els.memoriesUploadBtn.disabled = true;
    els.memoriesProgressTrack.classList.remove('hidden');
    els.memoriesProgressBar.style.width = '15%';
    els.memoriesStatus.textContent = 'Menambah foto ke album majlis...';
    els.memoriesStatus.dataset.tone = '';

    try {
      const { blob, filename } = await buildFinalExportBlob();
      const res = await uploader.uploadConsentedPhoto({
        blob,
        filename,
        signature: state.compositionSignature,
        collectionId: state.collectionId,
        layoutId: state.layoutId,
        onProgress: (pct) => {
          els.memoriesProgressBar.style.width = `${pct}%`;
        },
      });

      if (res.queuedOffline) {
        els.memoriesStatus.textContent =
          'Foto akan dihantar apabila sambungan internet kembali.';
        els.memoriesStatus.dataset.tone = 'warn';
        els.memoriesUploadBtn.textContent = 'Menunggu Sambungan';
      } else {
        els.memoriesStatus.textContent = 'Foto telah ditambah ke album majlis.';
        els.memoriesStatus.dataset.tone = 'ok';
        els.memoriesUploadBtn.textContent = 'Disimpan dalam Album';
        showToast('Foto telah ditambah ke album.', 'ok');
      }
    } catch (err) {
      els.memoriesStatus.textContent = err?.message || 'Muat naik gagal. Cuba lagi.';
      els.memoriesStatus.dataset.tone = 'err';
      els.memoriesUploadBtn.disabled = false;
      els.memoriesUploadBtn.textContent = 'Cuba Semula';
      els.memoriesProgressBar.style.width = '0%';
    }
  }

  /* ==========================================================================
     PWA INSTALL & OFFLINE SHELL
     ========================================================================== */
  let deferredInstallPrompt = null;

  async function refreshQueuePill() {
    const count = await getPendingQueueCount();
    if (count > 0 && uploader.isConfigured()) {
      els.landingQueuePill.textContent = `${count} foto menunggu sambungan internet`;
      els.landingQueuePill.classList.remove('hidden');
    } else {
      els.landingQueuePill.classList.add('hidden');
    }
  }

  function setupPWA() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      els.installPwaBtn.classList.remove('hidden');
    });

    els.installPwaBtn.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice.catch(() => {});
      deferredInstallPrompt = null;
      els.installPwaBtn.classList.add('hidden');
    });

    window.addEventListener('appinstalled', () => {
      els.installPwaBtn.classList.add('hidden');
      showToast('Ditambah ke skrin utama.', 'ok');
    });

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isIOSDevice() && !isStandalone) {
      els.iosInstallHint.classList.remove('hidden');
    }

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    window.addEventListener('online', async () => {
      const flushed = await uploader.flushPendingQueue();
      if (flushed > 0) showToast(`${flushed} foto telah dikongsi.`, 'ok');
      refreshQueuePill();
    });
  }

  /* ==========================================================================
     EVENT LISTENERS
     ========================================================================== */
  // Landing
  els.enterBoothBtn.addEventListener('click', () => {
    state.mode = 'single';
    state.layoutId = state.lastSingleLayoutId || 'portrait-4-5';
    navigate('studio');
  });

  els.enterStripBtn.addEventListener('click', () => {
    state.mode = 'strip';
    state.layoutId = 'photostrip-3';
    state.stripShots = [];
    state.activeStripSlot = 0;
    navigate('studio');
  });

  els.landingUploadInput.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) handleFileUpload(f);
    e.target.value = '';
  });

  // Studio
  els.studioBackBtn.addEventListener('click', () => navigate('landing'));
  els.modeSingleBtn.addEventListener('click', () => setMode('single'));
  els.modeStripBtn.addEventListener('click', () => setMode('strip'));

  document.querySelectorAll('[data-frame-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.collectionId = btn.dataset.frameChoice;
      triggerHaptic(8, CONFIG.photobooth.enableHaptics);
      syncStudioUI();
      fitStage();
    });
  });

  document.querySelectorAll('[data-orient-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.isCapturing) return;
      state.layoutId = btn.dataset.orientChoice;
      state.lastSingleLayoutId = state.layoutId;
      triggerHaptic(8, CONFIG.photobooth.enableHaptics);
      syncStudioUI();
      fitStage();
    });
  });

  els.shutterBtn.addEventListener('click', handleShutterClick);

  els.flipCamBtn.addEventListener('click', async () => {
    if (state.isCapturing) return;
    els.flipCamBtn.disabled = true;
    try {
      const res = await camera.toggleFacing();
      if (res.ok) {
        state.mirrorSelfie = res.isFrontCamera;
        layoutLiveVideo();
      } else {
        showToast('Kamera gagal ditukar.', 'warn');
      }
    } finally {
      els.flipCamBtn.disabled = false;
    }
  });

  els.galleryInput.addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (f) handleFileUpload(f);
    e.target.value = '';
  });

  els.retryCameraBtn.addEventListener('click', () => initLiveCamera());
  els.fallbackUploadBtn.addEventListener('click', () => els.galleryInput.click());

  // Gentle pinch-zoom & pan on live stage and preview (quietly available without cluttered sliders)
  attachPanZoomGestures(els.stageBox, {
    getState: () => ({ zoom: state.liveZoom, panX: state.livePanX, panY: state.livePanY }),
    onChange: (delta) => {
      if (delta.zoom !== undefined) state.liveZoom = delta.zoom;
      if (delta.panX !== undefined) state.livePanX = delta.panX;
      if (delta.panY !== undefined) state.livePanY = delta.panY;
      layoutLiveVideo();
    },
  });

  let previewGestureRaf = null;
  attachPanZoomGestures(els.previewCanvasWrap, {
    getState: () => state.shots[0]?.transform || { zoom: 1, panX: 0, panY: 0 },
    onChange: (delta) => {
      const shot = state.shots[0];
      if (!shot || isStripLayout(state.layoutId)) return;
      if (delta.zoom !== undefined) shot.transform.zoom = delta.zoom;
      if (delta.panX !== undefined) shot.transform.panX = delta.panX;
      if (delta.panY !== undefined) shot.transform.panY = delta.panY;
      if (!previewGestureRaf) {
        previewGestureRaf = requestAnimationFrame(() => {
          previewGestureRaf = null;
          schedulePreviewRender();
        });
      }
    },
  });

  // Preview
  els.previewBackBtn.addEventListener('click', () => navigate('studio'));
  els.previewRetakeBtn.addEventListener('click', () => {
    state.replacingSingleSlotIndex = null;
    if (state.mode === 'strip') {
      state.stripShots = [];
      state.activeStripSlot = 0;
    }
    navigate('studio');
  });

  document.querySelectorAll('[data-preview-frame]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.collectionId = btn.dataset.previewFrame;
      triggerHaptic(8, CONFIG.photobooth.enableHaptics);
      syncPreviewUI();
      schedulePreviewRender();
    });
  });

  document.querySelectorAll('[data-preview-orient]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.layoutId = btn.dataset.previewOrient;
      state.lastSingleLayoutId = state.layoutId;
      triggerHaptic(8, CONFIG.photobooth.enableHaptics);
      syncPreviewUI();
      schedulePreviewRender();
    });
  });

  els.savePhotoBtn.addEventListener('click', handleSavePhoto);
  els.shareMomentBtn.addEventListener('click', handleShareMoment);
  els.memoriesConsentCheck.addEventListener('change', () => syncMemoriesCardState());
  els.memoriesUploadBtn.addEventListener('click', handleConsentedDriveUpload);

  // Lifecycle & keyboard
  window.addEventListener('resize', () => {
    if (state.screen === 'studio') fitStage();
  });
  els.video.addEventListener('loadedmetadata', layoutLiveVideo);
  els.video.addEventListener('resize', layoutLiveVideo);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      camera.stop();
    } else if (state.screen === 'studio') {
      initLiveCamera();
    }
  });

  window.addEventListener('pagehide', () => {
    cancelActiveCapture();
    camera.stop();
  });

  document.addEventListener('keydown', (e) => {
    if (state.screen === 'studio' && e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
      e.preventDefault();
      handleShutterClick();
    }
  });

  hydrateEventBranding();
  setupPWA();
  refreshQueuePill();
  ensureFrameAssets(CONFIG.branding);

  window.__SKSJ_BOOTH__ = {
    getState: () => ({
      screen: state.screen,
      mode: state.mode,
      collectionId: state.collectionId,
      layoutId: state.layoutId,
      shotsCount: state.shots.length,
    }),
    collections: FRAME_COLLECTIONS.map((c) => c.id),
  };
}
