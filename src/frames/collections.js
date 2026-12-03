import artwork from './artwork.json';

const themes = [
  ['hitam-songket', 'Black', 'Hitam-Songket'],
  ['gading-bunga-raya', 'Ivory', 'Gading-Bunga-Raya'],
  ['marun-floral', 'Maroon', 'Marun-Floral'],
];

const serif = '"Palatino Linotype", Georgia, serif';
const script = '"Monotype Corsiva", "Great Vibes", "Palatino Linotype", Georgia, serif';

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

function setLettering(ctx, size, face, color, tracking = 0) {
  ctx.font = `${size}px ${face}`;
  ctx.fillStyle = color;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`;
}

function drawSchoolSignature(ctx, center, header, group, palette, crest) {
  const { centerY, crestHeight, gap, schoolSize, tracking } = header;
  const schoolLines = group ? ['SK Subang Jaya'] : ['SEKOLAH', 'KEBANGSAAN', 'SUBANG JAYA'];
  setLettering(ctx, schoolSize, serif, palette.detail, tracking);
  const textWidth = Math.max(...schoolLines.map((line) => ctx.measureText(line).width));
  const crestWidth = crest ? crestHeight * crest.naturalWidth / crest.naturalHeight : 0;
  const textX = center - textWidth / 2 + (crest ? (crestWidth + gap) / 2 : 0);
  if (crest) {
    ctx.drawImage(crest, textX - gap - crestWidth, centerY - crestHeight / 2, crestWidth, crestHeight);
    const ruleX = textX - gap / 2;
    const ruleHeight = crestHeight * .36;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ruleX, centerY - ruleHeight);
    ctx.lineTo(ruleX, centerY + ruleHeight);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  schoolLines.forEach((line, index) => {
    const row = index - (schoolLines.length - 1) / 2;
    ctx.fillText(line, textX, centerY + (row * 1.08 + (group ? .24 : .32)) * schoolSize);
  });
}

function drawDedication(ctx, center, start, footer, event, group, width, palette) {
  const [labelY, labelSize, labelTracking] = footer.label;
  const [titleSize, ...titleBaselines] = footer.title;
  const [nameY, nameSize] = footer.recipient;
  const [dateY, dateSize, dateTracking] = footer.date;
  const titles = group ? [event.headline] : ['Selaut Kasih,', 'Selangit Kenangan'];
  ctx.textAlign = 'center';
  setLettering(ctx, labelSize, serif, palette.detail, labelTracking);
  ctx.fillText(event.galaLabel.toUpperCase(), center, start + labelY, width * .9);
  setLettering(ctx, titleSize, script, palette.ink);
  titles.forEach((title, index) => {
    ctx.fillText(title, center, start + titleBaselines[index], width * .9);
  });

  if (group) {
    const [dividerX, gap, ruleTop, ruleHeight, ruleWeight] = footer.details;
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = ruleWeight;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dividerX, start + ruleTop);
    ctx.lineTo(dividerX, start + ruleTop + ruleHeight);
    ctx.stroke();
    ctx.textAlign = 'right';
    setLettering(ctx, nameSize, serif, palette.ink);
    ctx.fillText(event.tagline, dividerX - gap, start + nameY);
    ctx.textAlign = 'left';
    setLettering(ctx, dateSize, serif, palette.detail, dateTracking);
    ctx.fillText(event.date.toUpperCase(), dividerX + gap, start + dateY);
    return;
  }

  const [ruleY, halfWidth, weight, diamondX, diamondY] = footer.divider;
  const y = start + ruleY;
  const clearance = diamondX + 7;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = weight;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(center - halfWidth, y);
  ctx.lineTo(center - clearance, y);
  ctx.moveTo(center + clearance, y);
  ctx.lineTo(center + halfWidth, y);
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.moveTo(center - diamondX, y);
  ctx.lineTo(center, y - diamondY);
  ctx.lineTo(center + diamondX, y);
  ctx.lineTo(center, y + diamondY);
  ctx.closePath();
  ctx.fill();

  setLettering(ctx, nameSize, serif, palette.ink);
  ctx.fillText(event.tagline, center, start + nameY, width * .88);
  setLettering(ctx, dateSize, serif, palette.detail, dateTracking);
  ctx.fillText(event.date.toUpperCase(), center, start + dateY, width * .88);
}

// Lightweight canvas artwork for devices that cannot load the full WebP.
export const FRAME_COLLECTIONS = themes.map(([id, name, fileSlug]) => ({
  id, name, fileSlug,
  drawBackground(ctx, width, height) {
    const { light, dark } = artwork.palettes[id];
    ctx.save();
    const silk = ctx.createLinearGradient(0, 0, width, height);
    silk.addColorStop(0, dark);
    silk.addColorStop(.43, light);
    silk.addColorStop(1, dark);
    ctx.fillStyle = silk;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  },
  drawOverlay(ctx, width, height, event, layout, crest) {
    const { header, footer } = artwork.layouts[layout.artKey];
    const palette = artwork.palettes[id];
    const slots = layout.getSlots(layout.width, layout.height);
    const last = slots[slots.length - 1];
    const center = layout.width / 2;
    const unit = Math.min(layout.width, layout.height) / 1080;
    const group = layout.artKey === 'group';
    ctx.save();
    ctx.scale(width / layout.width, height / layout.height);
    ctx.textBaseline = 'alphabetic';
    for (const { x, y, w, h, r } of slots) {
      for (const [gap, color, weight] of [[9 * unit, palette.border, 2 * unit], [4 * unit, palette.accent, 3 * unit]]) {
        traceRoundedRect(ctx, x - gap, y - gap, w + 2 * gap, h + 2 * gap, r + gap);
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.stroke();
      }
    }
    drawSchoolSignature(ctx, center, header, group, palette, crest);
    drawDedication(ctx, center, last.y + last.h, footer, event, group, layout.width, palette);
    ctx.restore();
  },
}));

export function getCollection(id) {
  return FRAME_COLLECTIONS.find((collection) => collection.id === id) || FRAME_COLLECTIONS[0];
}
