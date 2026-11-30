/**
 * ============================================================================
 * Majlis Persaraan Pn. Haliza — ADMINISTRATOR EVENT CONFIGURATION
 * ============================================================================
 * Edit this file to customise event details, frame defaults, or optional
 * Google Drive archiving without modifying application code.
 */
window.EVENT_CONFIG = {
  event: {
    name: 'Majlis Persaraan Pn. Haliza',
    shortName: 'Persaraan Pn. Haliza',
    monogram: 'Photobooth',
    organisation: 'Sekolah Kebangsaan Subang Jaya',
    galaLabel: 'Majlis Persaraan',
    headline: 'Selaut Kasih, Selangit Kenangan',
    tagline: 'Pn. Haliza binti Kamaruzaman',
    warmSubline: '',
    keepsakeNote: 'Kenangan bersama Pn. Haliza binti Kamaruzaman.',
    date: '4 Disember 2026',
    fullDate: 'Jumaat, 4 Disember 2026',
    time: '2.30 petang',
    venue: 'SK Subang Jaya',
    dressCode: 'Melayu Klasik',
    footerCredit: '37 Tahun Jasa & Bakti · 1989–2026',
    filePrefix: 'Persaraan-Pn-Haliza',
  },

  photobooth: {
    // Three curated luxury frame collections
    availableFrames: ['hitam-songket', 'gading-bunga-raya', 'marun-floral'],
    // Three effortless formats: Potret, Group (Landscape), and Strip 3 Foto
    availableLayouts: ['portrait-4-5', 'landscape-3-2', 'photostrip-3'],
    defaultFrame: 'hitam-songket',
    defaultLayout: 'portrait-4-5',
    defaultCountdown: 3,
    photostripGapSeconds: 3,
    photoQuality: 0.94,
    enableHaptics: true,
  },

  googleDrive: {
    // Set enabled: true and paste your deployed Google Apps Script Web App URL
    // to reveal the optional "Tambah ke Album Majlis" upload feature.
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
    heroBackdropUrl: './assets/textures/songket.webp',
    paperTextureUrl: './assets/textures/paper-ivory-texture.webp',
  },
};
