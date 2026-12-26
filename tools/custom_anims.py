#!/usr/bin/env python3
"""Animations made for this app by editing the original frames (PMD SpriteCollab, CC BY-NC 4.0).

They stand next to the original ones in the studio, marked "edited"; nothing is replaced.
Only the sprite's own pixels and colours are used, and normal and shiny are made by the same
steps, so they always match. pack_native.py adds them to a species' pack.

  python3 tools/custom_anims.py out_folder     # big GIFs to look at
"""
import os
import sys
import xml.etree.ElementTree as ET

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


# ---- the same for others whose own Idle stands in the charging pose, or does not move at all.
# Eyes, per direction (down, down-right, right; the left ones are their mirror image): "x:y-y" the
# pixels of the open eyes, column by column. Closed: the lowest of a column turns black, those above
# it take the colour next to them.
EYES = {
    38: ['17:15-16 21:15-16', '22:15-16 23:16', '25:13-14 26:14'],
    68: ['17:10 18:10 20:10 21:10', '23:9 24:8', '23:9 24:9'],
    77: ['13:16-17 17:16-17', '21:15', '24:12'],
    78: ['17:17 18:17 22:16-17 23:17', '24:17 25:17', '27:16 28:16'],
    80: ['16:14 17:13-14 18:14 21:14 22:13-14 23:14', '24:13 25:12-13', '27:11-12 28:11-12'],
    106: ['15:13-14 16:13-15 17:13-15 18:14-15 21:14-15 22:13-15 23:13-15 24:13-15', '18:13-14 19:13-15 20:13-15 21:14-15 23:13 24:13', '20:12-13 21:12-14 22:12-14 23:13-14'],
    150: ['12:19 18:19', '16:19 20:18', '18:18-19'],
    53: ['12:13-14 18:13-14', '18:11-12', '21:11-12'],
    59: ['16:12-13 17:12-13 22:12-13 23:12-13', '24:12-13 25:12-13', '27:11-12 28:11-12'],
    8: ['7:13-15 8:14-15 9:15 14:15 15:14-15 16:13-15', '11:13-15 12:13-15 13:14-15', '15:13-15 16:13-15 17:14-15'],
    17: ['12:16-17 13:17 17:17 18:16-17', '17:16', '20:15-16 21:15-16 22:15-16'],
    18: ['12:13-14 13:14 17:14 18:13-14', '18:13', '20:12-13 21:12-13'],
    27: ['11:13-14 12:13-14 13:13-14 17:13-14 18:13-14 19:13', '15:13 16:13-14 17:13-14', '18:12 19:12-13 20:12-13'],
    30: ['7:18-19 8:18-19 14:18-19 15:18-19', '12:18-19 13:18-19', '17:16-17 18:16-17 19:17'],
    58: ['16:14-15 17:14-15 22:14-15 23:14-15', '22:14-15 23:14-15', '26:13-14 27:13-14'],
    62: ['9:12 10:12-13 11:13 12:13 20:13 21:13 22:12-13 23:12', '11:13 12:13-14 13:13-14 14:14', '17:14-15 18:14-15'],
    64: ['18:14 22:14', '20:14 24:13', '23:13'],
    70: ['12:13 13:12-14 14:13 16:13 17:12-14 18:13', '14:13 15:12-14 16:13 17:12 18:11-13', '16:12 17:11-13 18:12'],
    74: ['12:9-10 13:9-10 14:9-10 17:9-10 18:9-10 19:9-10', '14:9-10 15:9-10 16:9-10 17:9-10 21:8', '16:8-9 17:8-9 18:8-9 19:8-9'],
    100: ['7:14-15 8:14-16 9:15-16 10:15-16 13:15-16 14:15-16 15:14-16 16:14-15', '11:15 12:15-16 13:15-16 14:15-16', '14:14 15:14-15 16:14-15 17:14'],
    116: ['8:12-13 9:12-13 10:12-13 14:12-13 15:12-13 16:12-13', '10:12-13 11:12-13 12:12-13', '13:11-12 14:11-12 15:11-12'],
    137: ['', '16:14 17:14-15 18:15', '19:13 20:12-13 21:13'],
    151: ['12:15-16 13:15-17 14:16-17 17:16-17 18:15-17 19:15-16', '15:15-16 16:15-17 17:16-17 20:15-16', '17:16-17 18:15-17 19:16-17'],
}
STANDING = [8, 14, 17, 18, 27, 30, 38, 47, 53, 58, 59, 62, 68, 77, 78, 80, 86, 100, 101, 106, 120, 130, 132, 139, 140, 150]
FLOATING = [63, 64, 65, 70, 74, 116, 137, 151]


def black(p):
    return p[3] and max(p[:3]) < 40


def lids(cell, text):
    """{pixel: pixel whose colour it takes} for closing these eyes"""
    out, cols = {}, []
    for part in text.split():
        x, ys = part.split(':')
        lo, hi = (ys.split('-') * 2)[:2]
        cols.append((int(x), int(lo), int(hi)))
    eye = {(x, y) for x, lo, hi in cols for y in range(lo, hi + 1)}
    ink = next((x, y) for y in range(cell.height) for x in range(cell.width) if black(cell.getpixel((x, y))) and (x, y) not in eye)

    def skin(x, y):
        for r in range(1, 5):
            for q in ((x - r, y), (x + r, y), (x, y - r)):
                if q in eye or not (0 <= q[0] < cell.width and 0 <= q[1] < cell.height):
                    continue
                p = cell.getpixel(q)
                if p[3] and not black(p) and min(p[:3]) <= 215:
                    return q
        return ink
    for x, lo, hi in cols:
        for y in range(lo, hi):
            out[(x, y)] = skin(x, y)
        out[(x, hi)] = ink
    return out


def mirrored(cell, other, edits):
    """The same edits on the frame looking the other way, if its eyes are the mirror image."""
    w = cell.width
    for o in (0, -1, 1):
        flip = {(w - 1 - x + o, y): (w - 1 - u + o, v) for (x, y), (u, v) in edits.items()}
        pairs = [(a, (w - 1 - a[0] + o, a[1])) for a in [*edits, *edits.values()]]
        if edits and all(0 <= q[0] < w and cell.getpixel(p) == other.getpixel(q) for p, q in pairs):
            return flip
    return {}


def belly(cell, below):
    """The row that may be seen twice without anybody noticing: the most like the next one,
    under the face and above the feet."""
    _, top, _, low = cell.getbbox()
    h, best = low - top, None
    for y in range(max(below + 2, top + round(h * .58)), max(below + 3, top + round(h * .84))):
        row, nxt = ([cell.getpixel((x, y + d)) for x in range(cell.width)] for d in (0, 1))
        cost = sum(p != q for p, q in zip(row, nxt)) + 1.5 * sum(bool(black(p) and black(q)) for p, q in zip(row, row[1:]))
        if best is None or cost < best[0]:
            best = (cost, y)
    return best[1]


def pad(cell, n):
    out = Image.new('RGBA', (cell.width, cell.height + 2 * n))
    out.paste(cell, (0, n))
    return out


def up(cell, n):
    out = Image.new('RGBA', cell.size)
    out.paste(cell, (0, -n))
    return out


def sheet_of(rows, play):
    w, h = rows[0]['R'].size
    out = Image.new('RGBA', (w * len(play), h * len(rows)))
    for r, cells in enumerate(rows):
        for i, (k, _) in enumerate(play):
            out.paste(cells[k], (i * w, r * h))
    return out, {'w': w, 'h': h, 'ticks': [t for _, t in play]}


def first_frames(folder):
    a = next(q for q in ET.parse(os.path.join(folder, 'AnimData.xml')).getroot().find('Anims') if q.find('Name').text == 'Idle')
    w, h = int(a.find('FrameWidth').text), int(a.find('FrameHeight').text)
    im = Image.open(os.path.join(folder, 'Idle-Anim.png')).convert('RGBA')
    return [im.crop((0, d * h, w, (d + 1) * h)) for d in range(8)], im, w, h


def plan(n, folder):
    """Where to change what: decided on the normal sprites, used for the shiny ones as well."""
    cells = first_frames(folder[:-1] if folder.endswith('s') else folder)[0]
    shut = [lids(cells[d], t) if t else {} for d, t in enumerate(EYES.get(n, []))] or [{}, {}, {}]
    shut += [{}, {}, {}, mirrored(cells[2], cells[6], shut[2]), mirrored(cells[1], cells[7], shut[1])]
    low = max([y for e in shut for _, y in e] or [0])
    return shut, [belly(c, max([y for _, y in e], default=min(low, c.getbbox()[1] + round((c.getbbox()[3] - c.getbbox()[1]) * .5)))) for c, e in zip(cells, shut)]


def shifted(edits, by):
    return {(x, y + by): (u, v + by) for (x, y), (u, v) in edits.items()}


def standing(n):
    def make(folder):
        shut, rows = plan(n, folder)
        cells, _, w, h = first_frames(folder)
        out = []
        for c, e, y in zip(cells, shut, rows):
            r = pad(c, 1)
            out.append({'R': r, 'B': breathe(r, y + 1), 'K': recolour(r, shifted(e, 1))})
        tall = cells[0].getbbox()[3] - cells[0].getbbox()[1]
        t = 40 if tall < 22 else 48 if tall < 32 else 58  # the bigger, the slower
        if not any(shut):
            return sheet_of(out, [('R', t), ('B', t)])
        return sheet_of(out, [('R', t), ('B', t), ('R', t // 2), ('K', 8), ('R', t // 2 - 8), ('B', t), ('R', t), ('B', t)])
    return make


def floating(n):
    def make(folder):
        shut, _ = plan(n, folder)
        cells, _, w, h = first_frames(folder)
        out = []
        for c, e in zip(cells, shut):
            r = pad(c, 2)
            k = recolour(r, shifted(e, 2))
            out.append({'R': r, '1': up(r, 1), '2': up(r, 2), 'K': k})
        rise = [('1', 12), ('2', 26), ('1', 12)]
        if not any(shut):
            return sheet_of(out, [('R', 26), *rise])
        return sheet_of(out, [('R', 26), *rise, ('R', 9), ('K', 8), ('R', 9), *rise, ('R', 26), *rise])
    return make


def flapping(frames, ticks):
    """Its own wing beats, evenly, without the held pose and the shaking"""
    def make(folder):
        _, im, w, h = first_frames(folder)
        out = Image.new('RGBA', (w * len(frames), h * 8))
        for i, f in enumerate(frames):
            out.paste(im.crop((f * w, 0, (f + 1) * w, h * 8)), (i * w, 0))
        return out, {'w': w, 'h': h, 'ticks': ticks}
    return make


# species -> { name: (made by, made from) }
CUSTOM = {9: {'CalmIdle': (blastoise, 'Idle')}, 22: {'CalmIdle': (flapping([1, 2, 3, 4, 5], [9, 7, 7, 7, 7]), 'Idle')},
          **{n: {'CalmIdle': (standing(n), 'Idle')} for n in STANDING}, **{n: {'CalmIdle': (floating(n), 'Idle')} for n in FLOATING}}
CUSTOM = dict(sorted(CUSTOM.items()))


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
