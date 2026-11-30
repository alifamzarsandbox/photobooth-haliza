const themes = [
  ['hitam-songket', 'Black', 'Hitam-Songket', '#100e09', '#e0c078'],
  ['gading-bunga-raya', 'Ivory', 'Gading-Bunga-Raya', '#fff8e6', '#654026'],
  ['marun-floral', 'Maroon', 'Marun-Floral', '#400e24', '#f0cb87'],
];

// Lightweight canvas artwork for devices that cannot load the full WebP.
export const FRAME_COLLECTIONS = themes.map(([id, name, fileSlug, ground, ink]) => ({
  id, name, fileSlug,
  drawBackground(ctx, width, height) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
  },
  drawOverlay(ctx, width, height, slots, event, layout) {
    const last = slots[slots.length - 1];
    const start = last.y + last.h;
    const footer = height - start;
    ctx.save();
    ctx.fillStyle = ink;
    ctx.strokeStyle = '#c99b54';
    ctx.lineWidth = Math.max(1, width / 440);
    for (const slot of slots) ctx.strokeRect(slot.x, slot.y, slot.w, slot.h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const headerHeight = slots[0].y;
    const group = layout.artKey === 'group';
    const schoolSize = group ? headerHeight * .46 : Math.min(headerHeight * .21, width * .047);
    ctx.font = `${schoolSize}px "Palatino Linotype", Georgia, serif`;
    const schoolLines = group ? ['SK Subang Jaya'] : ['SEKOLAH', 'KEBANGSAAN', 'SUBANG JAYA'];
    schoolLines.forEach((line, index) => {
      const row = index - (schoolLines.length - 1) / 2;
      ctx.fillText(line, width / 2, headerHeight / 2 + row * schoolSize * 1.12);
    });
    const lines = group
      ? [[event.galaLabel, .12, .17], [event.headline, .25, .44, 'italic'],
        [`${event.tagline}  ·  ${event.date}`, .145, .74]]
      : [[event.galaLabel, .08, .14], ['Selaut Kasih,', .17, .32, 'italic'],
        ['Selangit Kenangan', .17, .50, 'italic'], [event.tagline, .105, .70], [event.date, .08, .84]];
    lines.forEach(([line, size, position, style = 'normal']) => {
      ctx.font = `${style} ${footer * size}px Georgia`;
      ctx.fillText(line, width / 2, start + footer * position, width * .88);
    });
    ctx.restore();
  },
}));

export function getCollection(id) {
  return FRAME_COLLECTIONS.find((collection) => collection.id === id) || FRAME_COLLECTIONS[0];
}
