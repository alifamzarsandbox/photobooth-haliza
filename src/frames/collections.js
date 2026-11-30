const themes = [
  ['hitam-songket', 'Hitam Songket', '#19150e', '#ffe09a'],
  ['gading-bunga-raya', 'Gading Bunga Raya', '#fff0d9', '#731d2a'],
  ['marun-floral', 'Marun Floral', '#510c21', '#ffe4a4'],
];

// Lightweight canvas artwork for devices that cannot load the full WebP.
export const FRAME_COLLECTIONS = themes.map(([id, name, ground, ink]) => ({
  id, name, fileSlug: name.replaceAll(' ', '-'),
  drawBackground(ctx, width, height) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, width, height);
  },
  drawOverlay(ctx, width, height, slots, event) {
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
    ctx.font = `bold ${slots[0].y * .19}px Georgia`;
    ctx.fillText(event.organisation, width / 2, slots[0].y / 2, width * .90);
    const lines = [event.galaLabel, 'Selaut Kasih,', 'Selangit Kenangan', event.tagline];
    lines.forEach((line, i) => {
      ctx.font = `${i === 1 || i === 2 ? 'italic' : 'bold'} ${footer * (i === 1 || i === 2 ? .16 : .085)}px Georgia`;
      ctx.fillText(line, width / 2, start + footer * (.16 + i * .205), width * .88);
    });
    ctx.restore();
  },
}));

export function getCollection(id) {
  return FRAME_COLLECTIONS.find((collection) => collection.id === id) || FRAME_COLLECTIONS[0];
}
