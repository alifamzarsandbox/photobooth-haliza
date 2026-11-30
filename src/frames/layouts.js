/**
 * Three Essential Formats — Exact 1:1 Geometry Synchronised with ArtCraft VectorCraft Masters
 * Potret (1080x1350), Berkumpulan (1800x1200), and Strip 3 Foto (760x2240).
 */

function scaleSlots(baseW, baseH, W, H, rawSlots) {
  const sx = W / baseW;
  const sy = H / baseH;
  const sr = Math.min(sx, sy);
  return rawSlots.map((s) => ({
    x: s.x * sx,
    y: s.y * sy,
    w: s.w * sx,
    h: s.h * sy,
    r: s.r * sr,
  }));
}

export const FRAME_LAYOUTS = {
  'portrait-4-5': {
    id: 'portrait-4-5',
    artKey: 'portrait',
    name: 'Potret',
    shortName: 'Potret',
    category: 'single',
    slotsCount: 1,
    width: 1080,
    height: 1350,
    getSlots(W, H) {
      return scaleSlots(1080, 1350, W, H, [{ x: 66, y: 192, w: 948, h: 798, r: 26 }]);
    },
  },

  'landscape-3-2': {
    id: 'landscape-3-2',
    artKey: 'group',
    name: 'Berkumpulan',
    shortName: 'Kumpulan',
    category: 'single',
    slotsCount: 1,
    width: 1800,
    height: 1200,
    getSlots(W, H) {
      return scaleSlots(1800, 1200, W, H, [{ x: 76, y: 154, w: 1648, h: 776, r: 24 }]);
    },
  },

  'photostrip-3': {
    id: 'photostrip-3',
    artKey: 'strip',
    name: 'Strip 3 Foto',
    shortName: 'Strip Foto',
    category: 'strip',
    slotsCount: 3,
    width: 760,
    height: 2240,
    getSlots(W, H) {
      return scaleSlots(760, 2240, W, H, [
        { x: 58, y: 274, w: 644, h: 428, r: 24 },
        { x: 58, y: 740, w: 644, h: 428, r: 24 },
        { x: 58, y: 1206, w: 644, h: 428, r: 24 },
      ]);
    },
  },
};

export function getLayout(id) {
  return FRAME_LAYOUTS[id] || FRAME_LAYOUTS['portrait-4-5'];
}

export function isStripLayout(layoutId) {
  return getLayout(layoutId).category === 'strip';
}
