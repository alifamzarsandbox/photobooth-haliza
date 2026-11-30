"""Build the nine transparent overlays and event stationery from the approved sample."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/assets"
SOURCE = Image.open(ROOT / "samplehaliza.png").convert("RGB")
CREST = Image.open(ART / "icons/sksj-logo.png").convert("RGBA")
FONTS = Path("C:/Windows/Fonts")
RESAMPLE = Image.Resampling.LANCZOS
THEMES = {
    "hitam-songket": ("#19150e", "#ffe09a", (435, 22, 568, 139), "tr"),
    "gading-bunga-raya": ("#fff0d9", "#731d2a", (948, 745, 1069, 909), "br"),
    "marun-floral": ("#510c21", "#ffe4a4", (1477, 22, 1555, 136), "tr"),
}
LAYOUTS = {
    "portrait": (1080, 1350, [(66, 192, 948, 798, 26)]),
    "group": (1800, 1200, [(76, 154, 1648, 776, 24)]),
    "strip": (760, 2240, [(58, y, 644, 428, 24) for y in (274, 740, 1206)]),
}

def font(name, size):
    return ImageFont.truetype(str(FONTS / name), max(10, round(size)))

def motif(theme, width):
    _, _, box, corner = THEMES[theme]
    piece = SOURCE.crop(box).convert("RGBA")
    if corner == "br":
        piece = ImageOps.flip(piece)
    a, b = piece.size
    mask = Image.new("L", (a, b))
    for y in range(b):
        for x in range(a):
            # Fade the inner diagonal into the paper or woven-colour ground.
            mask.putpixel((x, y), int(255 * max(0, min(1, (x/a - y/b + .27) * 4, x / (a * .16), (b-1-y) / (b * .16)))))
    piece.putalpha(mask.filter(ImageFilter.GaussianBlur(1)))
    return piece.resize((width, round(width*b/a)), RESAMPLE)

def paste_corners(canvas, theme, width):
    ornament = motif(theme, width)
    canvas.alpha_composite(ornament, (canvas.width-width, 0))
    canvas.alpha_composite(ornament.rotate(180), (0, canvas.height-ornament.height))

def label(draw, xy, words, face, size, color, maxwidth):
    style = font(face, size)
    length = draw.textlength(words, font=style)
    if length > maxwidth:
        style = font(face, size * maxwidth / length)
    draw.text(xy, words, font=style, fill=color, anchor="mm")

def build_frame(theme, layout):
    W, H, slots = LAYOUTS[layout]
    bg, ink, _, _ = THEMES[theme]
    im = Image.new("RGBA", (W,H), bg)
    paste_corners(im, theme, round(min(W,H)*.22))
    d = ImageDraw.Draw(im)
    for inset, col, stroke in [(4, "#bc8335", 6), (13,"#d9aa60",2)]:
        d.rounded_rectangle((inset,inset,W-inset-1,H-inset-1), radius=22, outline=col, width=stroke)
    top = slots[0][1]
    crest_h = min(round(top*.68), 165)
    crest = CREST.copy()
    crest.thumbnail((crest_h,crest_h), RESAMPLE)
    face = font("georgiab.ttf", min(top*.15,W*.04))
    lines = ["SEKOLAH KEBANGSAAN", "SUBANG JAYA"]
    text_w = max(d.textlength(s, font=face) for s in lines)
    x = round((W-crest.width-text_w-42)/2)
    im.alpha_composite(crest, (x,(top-crest.height)//2))
    left = x + crest.width + 42
    d.line((left-21,top*.28,left-21,top*.72),fill="#c39a55",width=2)
    for s, pos in zip(lines,(.40,.61)):
        d.text((left,top*pos),s,font=face,fill=ink,anchor="lm")
    for x,y,w,h,r in slots:
        for delta, color in [(9,"#a76b28"),(6,"#ffe8ae"),(3,"#b48243"),(0,(0,0,0,0))]:
            d.rounded_rectangle((x-delta,y-delta,x+w-1+delta,y+h-1+delta),radius=r+delta,fill=color)
    start = slots[-1][1] + slots[-1][3]
    space = H-start
    label(d,(W/2,start+.15*space),"M A J L I S   P E R S A R A A N","georgiab.ttf",min(W*.025,space*.078),ink,W*.8)
    for line, pos in [("Selaut Kasih,",.34),("Selangit Kenangan",.51)]:
        label(d,(W/2,start+pos*space),line,"georgiai.ttf",min(W*.080,space*.174),ink,W*.83)
    rule_y = round(start + space * .636)
    mid = W // 2
    radius = max(3, round(min(W, H) * .005))
    for direction in (-1, 1):
        d.line((mid + direction * radius*3, rule_y, mid + direction * W*.14, rule_y), fill="#bf954f", width=2)
    d.polygon([(mid, rule_y-radius), (mid+radius, rule_y), (mid, rule_y+radius), (mid-radius, rule_y)], fill="#bf954f")
    y = start + space*.755
    ph = min(space*.155,W*.076)
    name = "Pn. Haliza binti Kamaruzaman"
    style = font("georgiab.ttf",ph*.55)
    pw = d.textlength(name,font=style) + ph*1.1
    d.rounded_rectangle((W/2-pw/2,y-ph/2,W/2+pw/2,y+ph/2),radius=ph/2,fill="#f2ca80",outline="#a66c2e",width=2)
    d.text((W/2,y),name,font=style,fill="#381c18",anchor="mm")
    im.save(ART / f"frames/{theme}-{layout}.webp",quality=94,method=6)

def stationery(size):
    im = Image.new("RGBA", size, "#fbefdc")
    paste_corners(im,"gading-bunga-raya",round(min(size)*.26))
    return im

def main():
    for theme in THEMES:
        for layout in LAYOUTS:
            build_frame(theme,layout)
    stationery((1300,1000)).convert("RGB").save(ART/"textures/majlis-gading.webp",quality=94)
    card = stationery((1200,630))
    d = ImageDraw.Draw(card)
    crest = CREST.copy()
    crest.thumbnail((96,96),RESAMPLE)
    card.alpha_composite(crest,((1200-crest.width)//2,38))
    for words, y, size, face in [
        ("M A J L I S   P E R S A R A A N",172,24,"georgiab.ttf"),
        ("Selaut Kasih,",263,85,"georgiai.ttf"),
        ("Selangit Kenangan",354,85,"georgiai.ttf"),
        ("Pn. Haliza binti Kamaruzaman",468,42,"georgiab.ttf"),
        ("Sekolah Kebangsaan Subang Jaya",549,24,"georgia.ttf"),
    ]:
        label(d,(600,y),words,face,size,"#69182e",1090)
    card.convert("RGB").save(ART/"icons/og-card.jpg",quality=94)
    for filename, size in [("icon-192",192),("icon-512",512),("icon-maskable-512",512),("apple-touch-icon",180),("favicon-32",32)]:
        icon = Image.new("RGBA",(size,size),"#fbefdc")
        emblem = CREST.copy()
        emblem.thumbnail((int(size*.7),int(size*.7)),RESAMPLE)
        icon.alpha_composite(emblem,((size-emblem.width)//2,(size-emblem.height)//2))
        icon.save(ART/f"icons/{filename}.png")

if __name__ == "__main__":
    main()
