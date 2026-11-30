"""Export editable ArtCraft VectorCraft masters and matching transparent web frames."""
import base64
import json
import os
import subprocess
from functools import cache
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets"
MASTERS = ROOT / "artcraft"
CLI = Path(os.getenv("ProgramFiles", "C:/Program Files")) / "ArtCraft/VectorCraft/vectorcraft-cli.exe"
LAYOUTS = json.loads((ROOT / "src/frames/geometry.json").read_text())
THEMES = {
    "hitam-songket": ("#19150e", "#060504", "#f4e9cd", "#e0c078", "#896831"),
    "gading-bunga-raya": ("#fff8e6", "#e5cfaa", "#452b29", "#654026", "#ad8250"),
    "marun-floral": ("#591a31", "#270a19", "#ffecd7", "#f0cb87", "#a3664a"),
}


@cache
def embedded(file):
    im = Image.open(ASSETS / file).convert("RGBA")
    im.thumbnail((520, 520), Image.Resampling.LANCZOS)
    out = BytesIO()
    im.save(out, "PNG")
    return base64.b64encode(out.getvalue()).decode("ascii")


def picture(file, x, y, w, h):
    return f'<image x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" xlink:href="data:image/png;base64,{embedded(file)}"/>'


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


def woven_border(x,y,w,step,ink):
    pieces = []
    for i in range(int(w/step)):
        px = x+i*step
        a = step*.46
        pieces.append(path(f'M{px},{y} l{a},{-a} {a},{a} {-a},{a} Z',ink,1.3))
        pieces.append(path(f'M{px+a*.55},{y} l{a*.45},{-a*.45} {a*.45},{a*.45} {-a*.45},{a*.45} Z',ink,1.4))
    return ''.join(pieces)


def frame_svg(theme, layout):
    W,H,slots = LAYOUTS[layout]
    light,dark,ink,gold,bronze = THEMES[theme]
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
    parts.append(path(f'M{inset},{H-inset} V{inset+arch} Q{inset},{inset} {inset+arch},{inset} H{W-inset-arch} Q{W-inset},{inset} {W-inset},{inset+arch} V{H-inset} Z',bronze,2*u))
    if theme == "hitam-songket":
        if not strip:
            for x in (W*.08, W*.66):
                parts.append(woven_border(x,H-34*u,W*.26,22*u,bronze))
        else:
            parts.append(woven_border(W*.08,H-34*u,W*.84,22*u,bronze))
        # A narrow, continuous woven selvedge at the edges of the photo apertures.
        for edge in (27*u, W-27*u):
            band = woven_border(0,0,bottom-top,23*u,bronze)
            parts.append(f'<g transform="translate({edge} {top}) rotate(90)">{band}</g>')
        for x in (W*.055,W*.815):
            parts.append(woven_border(x,top*.53,W*.13,19*u,bronze))
    if theme == "gading-bunga-raya":
        # Constrain the upper sprig on the narrow strip so the crest and lettering stay clear.
        corner_scale = min(top, W*.15) if strip else top
        for sx,sy,k,angle in [(W*.062,top*.42,corner_scale*.009,71),(W*.075,top*.44,corner_scale*.006,163),(W*.95,H-foot*.19,foot*.0029,-54),(W*.94,H-foot*.205,foot*.0035,-9)]:
            parts.append(sprig(sx,sy,k,angle,bronze))
        for x,y,size in [(W*.072,top*.39,corner_scale*.0073),(W*.134,top*.33,corner_scale*.0034),(W*.91,H-foot*.25,foot*.003),(W*.86,H-foot*.12,foot*.0018)]:
            parts.append(blossom(x,y,size,bronze))
    if theme != "gading-bunga-raya":
        size = min(W*.33,top*1.13)
        parts.append(picture("ornaments/rose-tl.webp",0,0,size,size))
        size = min(W*.34,foot*.80)
        parts.append(picture("ornaments/rose-br.webp",W-size,H-size,size,size))
    if theme == "marun-floral":
        parts.append(picture("ornaments/butterfly.webp",W*.80,top*.15,top*.42,top*.40))
        for i in range(3):
            dx=i*9*u
            parts.append(path(f'M{inset},{H-foot*.30+dx} Q{W*.10},{H-foot*.09+dx} {W*.25},{H-inset-dx}',bronze,1.6*u))

    # The wide edition has room for a single, larger school signature.
    crest = min(top*.59 if group else top*.62, W*.13)
    school_size = top*.46 if group else min(top*.21, W*.047)
    gap = 30*u
    block = school_size*(7.0 if group else 7.5)
    center_y = top*(.54 if group else .5)
    emblem_x = c - (block+crest+gap)/2
    text_x = emblem_x+crest+gap
    parts.append(picture("icons/sksj-logo.png",emblem_x,center_y-crest*.50,crest,crest))
    separator = text_x-gap/2
    parts.append(path(f"M{separator},{center_y-top*.26} V{center_y+top*.26}",bronze,1.5*u))
    school_lines = ("SK Subang Jaya",) if group else ("SEKOLAH", "KEBANGSAAN", "SUBANG JAYA")
    baseline = center_y + school_size*(.25 if group else .34)
    for row, name in enumerate(school_lines):
        offset = (row - (len(school_lines)-1)/2)*school_size*1.12
        parts.append(lettering(text_x, baseline+offset, name,
                               "Palatino Linotype", school_size, gold, .6*u, anchor="start"))
    for x,y,w,h,r in slots:
        for gap,colour,weight in [(9*u,bronze,2*u),(4*u,gold,3*u)]:
            parts.append(path(aperture(x-gap,y-gap,w+gap*2,h+gap*2,r+gap),colour,weight))

    if group:
        # Keep the two shorter details on a common baseline above the bottom ornament.
        parts.append(lettering(c,bottom+foot*.21,"MAJLIS PERSARAAN","Palatino Linotype",foot*.125,gold,3*u))
        parts.append(lettering(c,bottom+foot*.53,"Selaut Kasih, Selangit Kenangan","Monotype Corsiva",foot*.33,ink))
        detail_y = bottom+foot*.77
        divider_x = W*.60
        parts.append(lettering(divider_x-28*u,detail_y,"Pn. Haliza binti Kamaruzaman",
                               "Palatino Linotype",foot*.17,ink,anchor="end"))
        parts.append(path(f"M{divider_x},{detail_y-foot*.12} v{foot*.13}",bronze,2*u))
        parts.append(lettering(divider_x+28*u,detail_y,"4 DISEMBER 2026","Palatino Linotype",foot*.14,gold,1.4*u,anchor="start"))
    else:
        label, title, rule, name, date = (.16,.38,.635,.77,.88)
        if theme == "hitam-songket" and layout == "portrait":
            label, title, rule, name, date = (.145,.35,.60,.72,.837)
        parts.append(lettering(c,bottom+foot*label,"MAJLIS PERSARAAN","Palatino Linotype",min(foot*.081,W*.029),gold,3*u))
        parts.append(lettering(c,bottom+foot*title,"Selaut Kasih,","Monotype Corsiva",min(foot*.246,W*.114),ink))
        parts.append(lettering(c,bottom+foot*(title+.195),"Selangit Kenangan","Monotype Corsiva",min(foot*.246,W*.114),ink))
        parts.append(picture("ornaments/scroll-flourish.webp",c-W*.16,bottom+foot*(rule-.045),W*.32,foot*.09))
        parts.append(lettering(c,bottom+foot*name,"Pn. Haliza binti Kamaruzaman","Palatino Linotype",min(foot*.139,W*.046),ink))
        parts.append(lettering(c,bottom+foot*date,"4 DISEMBER 2026","Palatino Linotype",min(foot*.07,W*.025),gold,2.5*u))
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
