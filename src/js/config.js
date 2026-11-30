/**
 * Merges external runtime window.EVENT_CONFIG (public/config.js)
 * with clean application defaults.
 */
const DEFAULT_CONFIG = {
  event: {
    name: 'Majlis Persaraan Pn. Haliza',
    shortName: 'Persaraan Pn. Haliza',
    monogram: 'SK Subang Jaya',
    organisation: 'Sekolah Kebangsaan Subang Jaya',
    galaLabel: 'Majlis Persaraan',
    headline: 'Selaut Kasih, Selangit Kenangan',
    tagline: 'Pn. Haliza binti Kamaruzaman',
    warmSubline: '',
    keepsakeNote: 'Kenangan bersama Pn. Haliza binti Kamaruzaman.',
    date: '',
    fullDate: '',
    time: '',
    venue: '',
    dressCode: '',
    footerCredit: 'Sekolah Kebangsaan Subang Jaya',
    filePrefix: 'Persaraan-Pn-Haliza',
  },
  photobooth: {
    availableFrames: ['hitam-songket', 'gading-bunga-raya', 'marun-floral'],
    availableLayouts: ['portrait-4-5', 'landscape-3-2', 'photostrip-3'],
    defaultFrame: 'gading-bunga-raya',
    defaultLayout: 'portrait-4-5',
    defaultCountdown: 3,
    photostripGapSeconds: 3,
    photoQuality: 0.94,
    enableHaptics: true,
  },
  googleDrive: {
    enabled: false,
    uploadEndpoint: '',
    eventPasscode: '',
    maxUploadMB: 12,
    galleryVisible: false,
    galleryUrl: '',
    consentTitle: 'Tambah ke Album Majlis',
    consentDescription: 'Simpan kenangan ini dalam album majlis persaraan.',
    consentCheckboxText:
      'Saya bersetuju berkongsi foto ini dalam album persendirian majlis persaraan.',
  },
  branding: {
    heroBackdropUrl: './assets/textures/majlis-gading.webp',
    paperTextureUrl: './assets/textures/paper-ivory-texture.webp',
  },
};

function deepMerge(target, source) {
  if (!source || typeof source !== 'object') return { ...target };
  const output = { ...target };
  for (const key of Object.keys(source)) {
    if (
      source[key] &&
      typeof source[key] === 'object' &&
      !Array.isArray(source[key]) &&
      target[key] &&
      typeof target[key] === 'object' &&
      !Array.isArray(target[key])
    ) {
      output[key] = deepMerge(target[key], source[key]);
    } else if (source[key] !== undefined) {
      output[key] = source[key];
    }
  }
  return output;
}

export const CONFIG = deepMerge(
  DEFAULT_CONFIG,
  typeof window !== 'undefined' ? window.EVENT_CONFIG : null
);
