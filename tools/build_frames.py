"""Export editable ArtCraft VectorCraft masters and matching transparent web frames."""
import base64
import json
import os
import subprocess
from functools import cache
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets"
MASTERS = ROOT / "artcraft"
CLI = Path(os.getenv("ProgramFiles", "C:/Program Files")) / "ArtCraft/VectorCraft/vectorcraft-cli.exe"
LAYOUTS = json.loads((ROOT / "src/frames/geometry.json").read_text())
ARTWORK = json.loads((ROOT / "src/frames/artwork.json").read_text())
THEMES = ARTWORK["palettes"]
CREST = ARTWORK["crest"]
with Image.open(ASSETS / CREST) as image:
    CREST_RATIO = image.width / image.height


@cache
def embedded(file, tint=None):
    with Image.open(ASSETS / file) as image:
        im = image.convert("RGBA")
    im.thumbnail((520, 520), Image.Resampling.LANCZOS)
    if tint:
        luminance = im.convert("L")
        alpha = ImageChops.multiply(im.getchannel("A"), luminance)
        im = Image.new("RGBA", im.size, ImageColor.getrgb(tint))
        im.putalpha(alpha)
    out = BytesIO()
    im.save(out, "PNG")
    return base64.b64encode(out.getvalue()).decode("ascii")


def picture(file, x, y, w, h, tint=None):
    return f'<image x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" xlink:href="data:image/png;base64,{embedded(file, tint)}"/>'


def path(d, color, weight=1):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{weight:.2f}" stroke-linecap="round" stroke-linejoin="round"/>'


def lettering(x, y, text, face, size, color, tracking=0, anchor="middle"):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-family="{face}" font-size="{size:.2f}" letter-spacing="{tracking}" fill="{color}">{text}</text>'


def aperture(x,y,w,h,r):
    return f'M{x+r},{y} h{w-2*r} q{r},0 {r},{r} v{h-2*r} q0,{r} {-r},{r} h{-w+2*r} q{-r},0 {-r},{-r} v{-h+2*r} q0,{-r} {r},{-r} Z'


def blossom(x, y, scale, stroke):
    # A five-petalled hibiscus, hand-drawn veins and a curved staminal column.
    petals = []
    for angle in range(0,360,72):
        outline = path('M0 0 C-12 -11 -33 -17 -35 -37 C-36 -51 -26 -62 -15 -55 C-7 -69 7 -63 14 -53 C28 -56 33 -42 26 -31 C22 -20 8 -12 0 0 Z',stroke,1.6)
        veins = ''.join(path(d,stroke,.85) for d in ['M0 0 Q-16 -24 -22 -44','M0 0 Q-4 -21 -8 -47','M0 0 Q8 -26 15 -41'])
        petals.append(f'<g transform="rotate({angle})">{outline}{veins}</g>')
    stamen = path('M0 1 Q17 -8 39 -43',stroke,2)
    pollen = ''.join(f'<circle cx="{a}" cy="{b}" r="2.1" fill="{stroke}"/>' for a,b in [(35,-44),(39,-48),(44,-47),(43,-42),(40,-39)])
    return f'<g transform="translate({x},{y}) scale({scale})">{"".join(petals)}{stamen}{pollen}</g>'


def sprig(x, y, scale, angle, stroke):
    stem = path("M0 0 C8 -29 18 -84 55 -126",stroke,1.8)
    leaves = []
    for px,py,side in [(6,-20,-1),(12,-40,1),(18,-58,-1),(28,-80,1),(39,-103,-1)]:
        veins = path("M0 0 Q14 -8 25 -31 M0 0 Q4 -24 25 -31 Q25 -11 0 0",stroke,1.3)
        leaves.append(f'<g transform="translate({px} {py}) scale({side} 1)">{veins}</g>')
    return f'<g transform="translate({x} {y}) rotate({angle}) scale({scale})">{stem}{"".join(leaves)}</g>'


def leaf(x, y, scale, angle, stroke):
    outline = path("M0 0 C-13 -12 -13 -26 0 -48 C12 -31 16 -17 0 0 Z", stroke, 1.8)
    vein = path("M0 0 Q5 -24 0 -48 M3 -19 L-5 -26 M3 -26 L8 -34", stroke, 1.15)
    return f'<g transform="translate({x} {y}) rotate({angle}) scale({scale})">{outline}{vein}</g>'


def ivory_group_botanical(width, height, profile, stroke):
    # Matching bouquets at opposite corners, related by a half turn.
    stems = path("M0 104 C19 86 37 69 56 50 C79 35 105 31 132 15 "
                 "M56 50 Q88 73 116 68", stroke, 1.8)
    leaves = ''.join(leaf(x, y, scale, angle, stroke) for x,y,scale,angle in [
        (20, 85, .58, -30), (37, 68, .50, -86),
        (80, 36, .48, 20), (101, 29, .40, 82),
        (93, 69, .47, 106), (116, 68, .40, 71),
    ])
    blooms = blossom(*profile["mainBloom"], stroke) + blossom(*profile["secondaryBloom"], stroke)
    bouquet = stems + leaves + blooms
    margin, top = profile["marginX"], profile["top"]
    return (f'<g id="ivory-group-botanicals">'
            f'<g transform="translate({margin} {top})">{bouquet}</g>'
            f'<g transform="translate({width-margin} {height-top}) rotate(180)">{bouquet}</g>'
            '</g>')


def ivory_strip_botanical(stroke):
    # Leave space for the centered crest and the long recipient line on the narrow sheet.
    stems = path("M23 138 C34 112 44 88 66 73 Q85 58 113 53 "
                 "M743 2216 C732 2193 714 2160 695 2147 M723 2178 Q738 2169 741 2149", stroke, 2)
    leaves = ''.join(leaf(x, y, scale, angle, stroke) for x,y,scale,angle in [
        (46, 96, .70, -62), (81, 64, .74, 42), (107, 55, .52, 62),
        (733, 2195, .75, -117), (717, 2169, .61, 19), (739, 2157, .50, -11),
    ])
    blooms = blossom(66, 73, .55, stroke) + blossom(695, 2147, .57, stroke)
    return f'<g id="hibiscus-corners">{stems}{leaves}{blooms}</g>'


def woven_border(x,y,w,step,ink):
    pieces = []
    for i in range(int(w/step)):
        px = x+i*step
        a = step*.46
        pieces.append(path(f'M{px},{y} l{a},{-a} {a},{a} {-a},{a} Z',ink,1.3))
        pieces.append(path(f'M{px+a*.55},{y} l{a*.45},{-a*.45} {a*.45},{a*.45} {-a*.45},{a*.45} Z',ink,1.4))
    return ''.join(pieces)


def school_signature(center_x, header, group, detail, border):
    lines = ("SK Subang Jaya",) if group else ("SEKOLAH", "KEBANGSAAN", "SUBANG JAYA")
    size, tracking = header["schoolSize"], header["tracking"]
    center_y, crest_h, gap = header["centerY"], header["crestHeight"], header["gap"]
    crest_w = crest_h * CREST_RATIO
    font = ImageFont.truetype("pala.ttf", size)
    line_w = max(font.getlength(line) + tracking * (len(line)-1) for line in lines)
    crest_x = center_x - (crest_w + gap + line_w)/2
    text_x = crest_x + crest_w + gap
    rule_x = text_x - gap/2
    rule_h = crest_h * .36
    baseline = center_y + size * (.24 if group else .32)
    return [
        picture(CREST, crest_x, center_y-crest_h/2, crest_w, crest_h),
        path(f"M{rule_x},{center_y-rule_h} V{center_y+rule_h}", border, 1.8),
        *(lettering(text_x, baseline+(row-(len(lines)-1)/2)*size*1.08, name,
                    "Palatino Linotype", size, detail, tracking, anchor="start")
          for row, name in enumerate(lines)),
    ]


def dedication(center_x, top, footer, group, ink, detail, accent):
    label_y, label_size, label_tracking = footer["label"]
    title_size, *title_baselines = footer["title"]
    titles = ("Selaut Kasih, Selangit Kenangan",) if group else ("Selaut Kasih,", "Selangit Kenangan")
    name_y, name_size = footer["recipient"]
    date_y, date_size, date_tracking = footer["date"]
    if group:
        # Restore the original shared name/date row, retaining the smaller type sizes.
        divider_x, gap, rule_top, rule_height, rule_weight = footer["details"]
        return [
            lettering(center_x, top+label_y, "MAJLIS PERSARAAN", "Palatino Linotype", label_size, detail, label_tracking),
            lettering(center_x, top+title_baselines[0], titles[0], "Monotype Corsiva", title_size, ink),
            lettering(divider_x-gap, top+name_y, "Pn. Haliza binti Kamaruzaman", "Palatino Linotype", name_size, ink, anchor="end"),
            path(f"M{divider_x},{top+rule_top} v{rule_height}", accent, rule_weight),
            lettering(divider_x+gap, top+date_y, "4 DISEMBER 2026", "Palatino Linotype", date_size, detail, date_tracking, anchor="start"),
        ]
    rule_y, rule_half, weight, diamond_x, diamond_y = footer["divider"]
    rule_y += top
    c, y = center_x, rule_y
    clearance = diamond_x + 7
    lines = path(f"M{c-rule_half},{y} H{c-clearance} M{c+clearance},{y} H{c+rule_half}", accent, weight)
    diamond = f'<path d="M{c-diamond_x},{y} L{c},{y-diamond_y} {c+diamond_x},{y} {c},{y+diamond_y} Z" fill="{accent}"/>'
    return [
        lettering(c, top+label_y, "MAJLIS PERSARAAN", "Palatino Linotype", label_size, detail, label_tracking),
        *(lettering(c, top+y, title, "Monotype Corsiva", title_size, ink)
          for y, title in zip(title_baselines, titles, strict=True)),
        f'<g id="title-divider">{lines}{diamond}</g>',
        lettering(c, top+name_y, "Pn. Haliza binti Kamaruzaman", "Palatino Linotype", name_size, ink),
        lettering(c, top+date_y, "4 DISEMBER 2026", "Palatino Linotype", date_size, detail, date_tracking),
    ]


def frame_svg(theme, layout):
    W,H,slots = LAYOUTS[layout]
    palette = THEMES[theme]
    light,dark,ink,detail,accent,border = (palette[key] for key in ("light", "dark", "ink", "detail", "accent", "border"))
    profile = ARTWORK["layouts"][layout]
    c = W/2
    u = min(W,H)/1080
    top = slots[0][1]
    bottom = slots[-1][1]+slots[-1][3]
    foot = H-bottom
    strip = layout == "strip"
    group = layout == "group"
    cuts = ' '.join(aperture(*s) for s in slots)
    ground_path = f'M0 0 H{W} V{H} H0 Z '+cuts
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}">',
             f'<defs><linearGradient id="silk" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{dark}"/><stop offset=".43" stop-color="{light}"/><stop offset="1" stop-color="{dark}"/></linearGradient></defs>',
             f'<path id="matte" d="{ground_path}" fill-rule="evenodd" fill="url(#silk)"/>']
    # Architectural outer rule echoes the shallow gold arch in the invitation.
    inset = 19*u
    arch = min(top*.62, W*.1)
    parts.append(path(f'M{inset},{H-inset} V{inset+arch} Q{inset},{inset} {inset+arch},{inset} H{W-inset-arch} Q{W-inset},{inset} {W-inset},{inset+arch} V{H-inset} Z',border,2*u))
    if theme == "hitam-songket":
        if not strip:
            for x in (W*.08, W*.66):
                parts.append(woven_border(x,H-34*u,W*.26,22*u,border))
        else:
            parts.append(woven_border(W*.08,H-34*u,W*.84,22*u,border))
        # A narrow, continuous woven selvedge at the edges of the photo apertures.
        for edge in (27*u, W-27*u):
            band = woven_border(0,0,bottom-top,23*u,border)
            parts.append(f'<g transform="translate({edge} {top}) rotate(90)">{band}</g>')
        for x in (W*.055,W*.815):
            parts.append(woven_border(x,top*.53,W*.13,19*u,border))
    elif theme == "gading-bunga-raya" and group:
        parts.append(ivory_group_botanical(W, H, profile["ivoryBotanical"], border))
    elif theme == "gading-bunga-raya" and strip:
        parts.append(ivory_strip_botanical(border))
    elif theme == "gading-bunga-raya":
        for sx,sy,k,angle in [(W*.062,top*.42,top*.009,71),(W*.075,top*.44,top*.006,163),(W*.95,H-foot*.19,foot*.0029,-54),(W*.94,H-foot*.205,foot*.0035,-9)]:
            parts.append(sprig(sx,sy,k,angle,border))
        for x,y,size in [(W*.072,top*.39,top*.0073),(W*.134,top*.33,top*.0034),(W*.91,H-foot*.25,foot*.003),(W*.86,H-foot*.12,foot*.0018)]:
            parts.append(blossom(x,y,size,border))
    if theme in ("hitam-songket", "marun-floral"):
        # Keep the invitation's rose linework quiet against the burgundy silk.
        tint = "#a37380" if theme == "marun-floral" else None
        size = min(W*.33, top*1.13) if group else top*.88
        parts.append(picture("ornaments/rose-tl.webp", 0, 0, size, size, tint))
        size = min(W*.34, foot*.80) if group else min(W*.30, foot*.70)
        parts.append(picture("ornaments/rose-br.webp", W-size, H-size, size, size, tint))
    if theme == "marun-floral" and group:
        for i in range(3):
            dx = i*9*u
            parts.append(path(f'M{inset},{H-foot*.30+dx} Q{W*.10},{H-foot*.09+dx} {W*.25},{H-inset-dx}',border,1.6*u))

    parts.extend(school_signature(c, profile["header"], group, detail, border))
    for x,y,w,h,r in slots:
        for gap,colour,weight in [(9*u,border,2*u),(4*u,accent,3*u)]:
            parts.append(path(aperture(x-gap,y-gap,w+gap*2,h+gap*2,r+gap),colour,weight))

    parts.extend(dedication(c, bottom, profile["footer"], group, ink, detail, accent))
    parts.append('</svg>')
    return '\n'.join(parts)


def convert(source, destination, *flags):
    cmd = [str(CLI),"convert",str(source),str(destination),*flags]
    subprocess.run(cmd, check=True, capture_output=True)


def export_floral_mark(directory):
    master = MASTERS/"bunga-raya.vectorcraft"
    convert(MASTERS/"bunga-raya.svg",master)
    raster = directory/"bunga-raya.png"
    convert(master,raster,"--scale","3")
    with Image.open(raster) as image:
        cropped = image.convert("RGBA")
        cropped = cropped.crop(cropped.getchannel("A").getbbox())
        cropped.save(ASSETS/"ornaments/bunga-raya.webp",quality=96,method=6)


def main():
    MASTERS.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        export_floral_mark(Path(tmp))
        for theme in THEMES:
            for layout,(width,height,slots) in LAYOUTS.items():
                key = f"{theme}-{layout}"
                source = Path(tmp)/f"{key}.svg"
                source.write_text(frame_svg(theme,layout),encoding="utf-8")
                master = MASTERS/f"{key}.vectorcraft"
                convert(source,master)
                raster = Path(tmp)/f"{key}.png"
                convert(master,raster,"--scale","1")
                im = Image.open(raster).convert("RGBA")
                assert im.size == (width,height), (key, im.size)
                # Keep the live video and exported photo edges exactly on the shared geometry.
                draw = ImageDraw.Draw(im)
                for x,y,w,h,r in slots:
                    draw.rounded_rectangle((x,y,x+w-1,y+h-1),radius=r,fill=(0,0,0,0))
                im.save(ASSETS/f"frames/{key}.webp",quality=95,method=5)
                print(f"{key} exported from {master.name}",flush=True)

if __name__ == "__main__":
    main()
