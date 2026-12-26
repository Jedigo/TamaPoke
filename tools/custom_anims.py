#!/usr/bin/env python3
"""Animations made for this app by editing the original frames (PMD SpriteCollab, CC BY-NC 4.0).

They stand next to the original ones in the studio, marked "edited"; nothing is replaced.
Only the sprite's own pixels and colours are used, and normal and shiny are made by the same
steps, so they always match. pack_native.py adds them to a species' pack.

  python3 tools/custom_anims.py out_folder     # big GIFs to look at
"""
import os
import sys

from PIL import Image

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pmd_cache')


def breathe(cell, row):
    """The body swells by one pixel at this row: all above goes up one, the feet stay."""
    assert cell.crop((0, 0, cell.width, 1)).getbbox() is None, 'no room above it'
    out = cell.copy()
    out.paste((0, 0, 0, 0), (0, 0, cell.width, row))
    out.paste(cell.crop((0, 1, cell.width, row + 1)), (0, 0))
    return out


def recolour(cell, edits):
    """edits: (x, y) -> (x, y) of the pixel whose colour it takes"""
    out = cell.copy()
    for to, frm in edits.items():
        out.putpixel(to, cell.getpixel(frm))
    return out


# Blastoise's own Idle is nearly his Charge (crouching, cannons forward, shaking). This one
# stands as in its first frame, breathes slowly and blinks.
# per direction: the row that swells first (chest), then (belly); the closed eye: pixel <- pixel
BLASTOISE = [
    (17, 19, {(15, 9): (14, 8), (24, 9): (23, 9), (15, 10): (17, 10), (16, 10): (17, 10), (23, 10): (22, 10), (24, 10): (22, 10)}),
    (18, 20, {(18, 10): (17, 10), (19, 11): (21, 11), (20, 11): (21, 11)}),
    (18, 20, {(22, 10): (16, 10), (23, 10): (16, 10), (24, 10): (16, 10)}),
    (17, 20, {(26, 8): (27, 8)}),
    (17, 21, {}),
    (17, 20, {(13, 8): (12, 8)}),
    (18, 20, {(15, 10): (21, 10), (16, 10): (21, 10), (17, 10): (21, 10)}),
    (18, 20, {(20, 10): (19, 10), (18, 11): (17, 11), (19, 11): (17, 11)}),
]


def blastoise(folder):
    sheet = Image.open(os.path.join(folder, 'Idle-Anim.png')).convert('RGBA')
    w = h = 40
    rows = []
    for d, (chest, belly, lids) in enumerate(BLASTOISE):
        rest = Image.new('RGBA', (w, h + 2))  # a row more above (a cannon touches the top) and below: the same middle
        rest.paste(sheet.crop((0, d * h, w, (d + 1) * h)), (0, 1))
        shut = {(x, y + 1): (u, v + 1) for (x, y), (u, v) in lids.items()}
        rows.append({'R': rest, 'A': breathe(rest, chest + 1), 'B': breathe(rest, belly + 1), 'K': recolour(rest, shut)})
    h += 2
    # three slow breaths, two seconds each, and one blink
    play = [('R', 56), ('A', 8), ('B', 48), ('A', 8), ('R', 30), ('K', 8), ('R', 18), ('A', 8), ('B', 48), ('A', 8), ('R', 56), ('A', 8), ('B', 48), ('A', 8)]
    out = Image.new('RGBA', (w * len(play), h * len(rows)))
    for r, cells in enumerate(rows):
        for i, (k, _) in enumerate(play):
            out.paste(cells[k], (i * w, r * h))
    return out, {'w': w, 'h': h, 'ticks': [t for _, t in play]}


# species -> { name: (made by, made from) }
CUSTOM = {9: {'CalmIdle': (blastoise, 'Idle')}}


def custom(n, folder):
    return {name: (*make(folder), frm) for name, (make, frm) in CUSTOM.get(n, {}).items()}


if __name__ == '__main__':
    to = sys.argv[1]
    for n in CUSTOM:
        for s in ('', 's'):
            for name, (im, a, _) in custom(n, os.path.join(CACHE, f'{n:04d}{s}')).items():
                k = 5
                frames = []
                for i in range(len(a['ticks'])):
                    f = Image.new('RGB', (a['w'] * 4 * k, a['h'] * 2 * k), (112, 160, 88))
                    for d in range(8):
                        c = im.crop((i * a['w'], d * a['h'], (i + 1) * a['w'], (d + 1) * a['h'])).resize((a['w'] * k, a['h'] * k), 0)
                        f.paste(c, (d % 4 * a['w'] * k, d // 4 * a['h'] * k), c)
                    frames.append(f)
                frames[0].save(os.path.join(to, f'{n:03d}{s}-{name}.gif'), save_all=True, append_images=frames[1:], duration=[round(t * 1000 / 60) for t in a['ticks']], loop=0, disposal=1)
