import geometry from './geometry.json';

function format(id, artKey, name, shortName) {
  const [width, height, slots] = geometry[artKey];
  return {
    id, artKey, name, shortName, width, height,
    category: slots.length === 1 ? 'single' : 'strip',
    slotsCount: slots.length,
    getSlots(W, H) {
      const sx = W / width;
      const sy = H / height;
      return slots.map(([x,y,w,h,r]) => ({
        x: x*sx, y: y*sy, w: w*sx, h: h*sy, r: r*Math.min(sx,sy),
      }));
    },
  };
}

export const FRAME_LAYOUTS = {
  'portrait-4-5': format('portrait-4-5', 'portrait', 'Potret', 'Potret'),
  'landscape-3-2': format('landscape-3-2', 'group', 'Berkumpulan', 'Kumpulan'),
  'photostrip-3': format('photostrip-3', 'strip', 'Strip 3 Foto', 'Strip Foto'),
};

export function getLayout(id) {
  return FRAME_LAYOUTS[id] || FRAME_LAYOUTS['portrait-4-5'];
}

export function isStripLayout(layoutId) {
  return getLayout(layoutId).category === 'strip';
}
