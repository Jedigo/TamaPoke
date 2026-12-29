# The painted pictures (app/tools/art_src, DESIGN.md 13e) for the board: each a file of its own, cut to what shows, in a.pak
# (nativepack.py) on the flash drive, as they do not fit into the program. artpack.py by itself says how big they are.
#   ap<size><number>: size 1 2 3 4 = 32 64 128 192 (the largest only for what is shown that big); aw<name>: the wide ones, as big as shown
#   each: the format of pack.py picture(): width, height, see-through runs, RGB565 of what shows
import re, struct, sys, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(ROOT / 'app/tools'))
import art_sheets as A
SIZES = (32, 64, 128, 192)
HUGE = re.compile(r'(ball|frosted|pop|stand)_|2-|1-|8-0|9-01|12-06|11-06')
WIDE = {'island': (466, 466), 'tub-back': (352, 123), 'tub-front': (352, 123), 'bowl-back': (276, 126), 'bowl-front': (276, 126), 'frosting-chocolate': (276, 126), 'frosting-strawberry': (276, 126), 'frosting-vanilla': (276, 126), 'case-empty': (206, 40), 'case-glass': (206, 40), 'board': (348, 234)}
def pack(im):
    runs = bytearray(); px = im.tobytes(); col = bytearray()
    for i in range(0, len(px), 4):
        r, g, b, a = px[i:i + 4]; a = 0 if a < 8 else 255 if a > 247 else a
        if runs and runs[-1] == a and runs[-2] < 255: runs[-2] += 1
        else: runs += bytes((1, a))
        if a: col += struct.pack('<H', (r >> 3) << 11 | (g >> 2) << 5 | b >> 3)
    return struct.pack('<HH', *im.size) + bytes(runs) + bytes(col)
def one(q):
    n, i, box = q; im = Image.open(A.SRC / f'{n}.webp').convert('RGBA').crop(box); out = []
    for s, px in enumerate(SIZES):
        if px > 128 and not HUGE.match(n): continue
        f = px * A.FILL / max(im.size); c = im.convert('RGBa').resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.Resampling.BOX if px < 64 else Image.Resampling.LANCZOS).convert('RGBA'); out.append((f'ap{s + 1}{i:03d}', pack(c)))
    return out
def wide(n):
    stem = next(k for k, v in A.BIG.items() if v[0] == n); im = Image.open(A.SRC / f'{stem}.webp').convert('RGBA'); im = im.crop(A.CUT[im.size]) if im.size in A.CUT else im
    im = im.convert('RGBa').resize(WIDE[n], Image.Resampling.LANCZOS).convert('RGBA')
    if n == 'island': return [(f'awisland{i}', pack(im.crop((0, i * 117, 466, min(466, i * 117 + 117))))) for i in range(4)]  # in strips: less memory at once
    return [('aw' + n.replace('frosting', 'f')[:10], pack(im))]
def pictures():
    names, boxes = A.cells(); jobs = [(n, i, boxes[n]) for i, n in enumerate(names)]
    with ProcessPoolExecutor() as ex: return [x for l in ex.map(one, jobs, chunksize=4) for x in l] + [x for l in ex.map(wide, WIDE) for x in l]
if __name__ == '__main__':
    t = {}
    for n, b in pictures(): q = t.setdefault(n[:3] if n[1] == 'p' else n, [0, 0, 0]); q[0] += 1; q[1] += len(b); q[2] += len(zlib.compress(b, 9))
    for k, q in t.items(): print(k, *q)
    print('all', sum(q[2] for q in t.values()))
