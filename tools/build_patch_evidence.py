"""Contact sheet and before/after panels from real downloaded QA JPEGs."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / 'docs/patch-evidence'
FONT = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 25)
SMALL = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 19)
THEMES = [('hitam-songket', 'Black'), ('gading-bunga-raya', 'Ivory'), ('marun-floral', 'Maroon')]


def fitted(canvas, source, box):
    image = Image.open(source).convert('RGB') if isinstance(source, Path) else source.convert('RGB')
    image.thumbnail((box[2], box[3]), Image.Resampling.LANCZOS)
    canvas.paste(image, (box[0] + (box[2] - image.width)//2, box[1] + (box[3] - image.height)//2))


sheet = Image.new('RGB', (1500, 1850), '#e9e3da')
draw = ImageDraw.Draw(sheet)
draw.text((30, 20), 'Photobooth Haliza — sembilan JPEG eksport sebenar', fill='#302924', font=FONT)
for i, (_, name) in enumerate(THEMES):
    draw.text((150+i*480, 70), name, fill='#302924', font=FONT)
for fmt, y, height in [('portrait', 120, 530), ('group', 700, 310), ('strip', 1060, 750)]:
    draw.text((24, y-30), fmt.title(), fill='#5c4a3c', font=SMALL)
    for i, (theme, _) in enumerate(THEMES):
        fitted(sheet, ROOT/'after'/f'{theme}-{fmt}.jpg', (35+i*480, y, 450, height))
sheet.save(ROOT/'nine-exports.jpg', quality=94)

panel = Image.new('RGB', (1640, 1900), '#e9e3da')
draw = ImageDraw.Draw(panel)
draw.text((30, 20), 'Sebelum', fill='#302924', font=FONT)
draw.text((850, 20), 'Selepas', fill='#302924', font=FONT)
rows = [('Footer Portrait', 'gading-bunga-raya-portrait.jpg', 80, 280, (0, 990, 1080, 1350)),
        ('Ivory Group', 'gading-bunga-raya-group.jpg', 405, 505, None),
        ('Maroon Group', 'marun-floral-group.jpg', 955, 505, None),
        ('Studio Strip 390 × 844', 'studio-strip-390x844.png', 1505, 370, (0, 85, 390, 450))]
for title, filename, y, height, crop in rows:
    draw.text((30, y-28), title, fill='#5c4a3c', font=SMALL)
    for i, version in enumerate(['before', 'after']):
        source = Image.open(ROOT/version/filename)
        if crop:
            source = source.crop(crop)
        fitted(panel, source, (20+i*820, y, 780, height))
panel.save(ROOT/'before-after.jpg', quality=94)
print('Wrote nine-exports.jpg and before-after.jpg from browser downloads/screenshots')
