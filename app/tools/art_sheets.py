#!/usr/bin/env python3
"""Makes app/art/ and app/js/paintlist.js from the painted pictures in tools/art_src/ (DESIGN.md 13b).

One sheet per size: every picture in a square cell of <px>, 12 in a row, in the order of the file names; its longer
side fills the cell but for a rim. The sources are half the size of the masters (exactly 2 x 2 pixels to one), the wide ones
as they came. The biggest sheet has no small scenery (7-, 13-, 14-: that is drawn into the places at their own size). The wide
pictures and those in layers get files of their own: the island, the tub, and the bowl, case and board of the cake pops.
    python3 app/tools/art_sheets.py [folder with new pictures of the package: copies them to art_src first]
"""
import json, re, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT, LIST = HERE / "art_src", HERE.parent / "art", HERE.parent / "js" / "paintlist.js"
SIZES, COLS, FILL = (32, 64, 128, 256), 12, 0.94
BIG = {"6-01-island-map": ("island", (466, 466)), "9-05a-tub-back-water": ("tub-back", (704, 246)), "9-05b-tub-front-wall": ("tub-front", (704, 246)),
       **{n: (n.replace("_", "-"), (552, 252)) for n in ("bowl_back", "bowl_front", "frosting_chocolate", "frosting_strawberry", "frosting_vanilla")},
       "case_empty": ("case-empty", (618, 120)), "case_glass": ("case-glass", (618, 120)), "board": ("board", (696, 468))}
CUT = {(1024, 400): (32, 32, 992, 368), (1024, 502): (32, 32, 992, 470), (1024, 250): (32, 32, 992, 218), (1024, 710): (32, 32, 992, 678)}  # layers of one thing, cut alike
SMALL = ("7-", "13-", "14-")
GROUPS = [r"3-0[1-4]", r"3-0[789]", r"2-2[146]-.*feather", r"8-0[5-9]", r"9-08"]  # states of one thing: cut alike, so nothing jumps


def bbox(im):
    return im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()


def source(f):
    im = Image.open(f).convert("RGBA")
    if f.stem not in BIG: im = im.convert("RGBa").reduce(2).convert("RGBA")
    im.save(SRC / f"{f.stem}.webp", quality=95, alpha_quality=100, method=4)


def sheet(px, names, ims, boxes):
    l = [n for n in names if px < 256 or not n.startswith(SMALL)]; out = Image.new("RGBA", (COLS * px, -(-len(l) // COLS) * px))
    for i, n in enumerate(l):
        im = ims[n].crop(boxes[n]); f = px * FILL / max(im.size); w, h = max(1, round(im.width * f)), max(1, round(im.height * f))
        im = im.convert("RGBa").resize((w, h), Image.Resampling.BOX if px < 64 else Image.Resampling.LANCZOS).convert("RGBA")
        out.paste(im, (i % COLS * px + (px - w) // 2, i // COLS * px + (px - h) // 2))
    out.save(OUT / f"{px}.webp", quality=90, method=5, alpha_quality=95); return px, out.size, (OUT / f"{px}.webp").stat().st_size


def order(ims):  # the pictures as they are numbered, and what is cut out of each
    boxes = {n: bbox(im) for n, im in ims.items()}
    for g in GROUPS:
        same = [n for n in ims if re.match(g, n)]; b = [boxes[n] for n in same]; assert len({ims[n].size for n in same}) == 1, same
        for n in same: boxes[n] = (min(q[0] for q in b), min(q[1] for q in b), max(q[2] for q in b), max(q[3] for q in b))
    small = lambda n: n.startswith(SMALL)
    names = sorted(ims, key=lambda n: (small(n), n))
    return names, boxes


def cells():
    return order({f.stem: Image.open(f).convert("RGBA") for f in sorted(SRC.glob("*.webp")) if f.stem not in BIG})


def main():
    SRC.mkdir(exist_ok=True); OUT.mkdir(exist_ok=True)
    if len(sys.argv) > 1:
        new = [f for f in sorted(Path(sys.argv[1]).glob("**/*.png")) if not {"previews", "source_sheets"} & set(f.parts)]
        with ProcessPoolExecutor() as pool: list(pool.map(source, new))
    files = sorted(SRC.glob("*.webp"), key=lambda f: f.stem); ims = {f.stem: Image.open(f).convert("RGBA") for f in files}
    for stem, (name, size) in BIG.items():
        im = ims.pop(stem); im = im.crop(CUT[im.size]) if im.size in CUT else im.convert("RGB")
        im.resize(size, Image.Resampling.LANCZOS).save(OUT / f"{name}.webp", quality=90, method=6)
    names, boxes = order(ims)
    with ProcessPoolExecutor() as pool:
        for px, size, n in pool.map(sheet, SIZES, *([q] * len(SIZES) for q in (names, ims, boxes))): print(px, size, n)
    row = lambda n: (re.sub(r"^\d+-\d+[a-z]?-", "", n).replace("_", "-"), *[round((boxes[n][k + 2] - boxes[n][k]) / max(boxes[n][2] - boxes[n][0], boxes[n][3] - boxes[n][1]), 3) for k in (0, 1)])
    rows = [row(n) for n in names]; assert len({r[0] for r in rows}) == len(rows)
    LIST.write_text("// Made by tools/art_sheets.py: the painted pictures in the order of the sheets: name, width and height (the longer side is 1)\n"
                    f"export const SCENERY = {sum(not n.startswith(SMALL) for n in names)};  // from here on: not in the biggest sheet\nexport const LIST = [\n" + "\n".join("  " + ", ".join(json.dumps(list(r)) for r in rows[i:i + 5]) + "," for i in range(0, len(rows), 5)) + "\n];\n")


if __name__ == "__main__": main()
