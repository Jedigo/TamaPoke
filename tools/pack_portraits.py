#!/usr/bin/env python3
"""Packs the PMD SpriteCollab emotion portraits (40x40) of the first 151 Pokemon.

Writes /mons/fNNN.bin (and fsNNN.bin, shiny) in the TPF1 format, one file per species:

  char[4] "TPF1"
  u8  w, u8 h                        (40, 40)
  u8  count
  count x { u8 emotion, u8 nColors, u32 offset }   (offset from the start of the file)
  per portrait, at its offset:
    u8 pal[nColors * 3]              (RGB888: the original colours, untouched)
    nColors <= 16: u8 data[w*h/2]    (4 bits per pixel, high nibble first)
    else:          u8 data[w*h]      (8 bits per pixel)

Emotions (ids): 0 Normal, 1 Happy, 2 Pain, 3 Angry, 4 Worried, 5 Sad, 6 Crying,
7 Shouting, 8 Teary-Eyed, 9 Determined, 10 Joyous, 11 Inspired, 12 Surprised, 13 Dizzy,
14 Sigh, 15 Stunned. Only the ones that exist upstream are packed: nothing is drawn or
generated here. Portraits are opaque (they keep their background).

Each portrait can be read by itself (seek to its offset), which is what a
microcontroller wants. The web app reads the whole file (app/js/faces.js).

Also writes:
  app/js/facedata.js            which emotions each species has (bit masks)
  app/portrait-credits.txt      the authors, from the upstream credits files

  python3 tools/pack_portraits.py --src /path/to/SpriteCollab   # a checkout, fastest
  python3 tools/pack_portraits.py                               # downloads into tools/pmd_cache
  python3 tools/pack_portraits.py 25 133                        # only these
"""
import os
import struct
import sys
import urllib.parse
import urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'sdcard', 'mons')
CACHE = os.path.join(HERE, 'pmd_cache', 'portrait')
BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master'
EMOTIONS = ['Normal', 'Happy', 'Pain', 'Angry', 'Worried', 'Sad', 'Crying', 'Shouting', 'Teary-Eyed',
            'Determined', 'Joyous', 'Inspired', 'Surprised', 'Dizzy', 'Sigh', 'Stunned']
W = H = 40


def http(url, dest):
    """True if the file is there (downloaded now or before). A miss is remembered too."""
    if os.path.exists(dest):
        return os.path.getsize(dest) > 0
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        data = urllib.request.urlopen(req, timeout=30).read()
    except Exception:
        data = b''
    open(dest, 'wb').write(data)
    return bool(data)


class Source:
    def __init__(self, src):
        self.src = src

    def path(self, rel):
        """A local path for portrait/<rel>, or None if upstream has no such file."""
        if self.src:
            p = os.path.join(self.src, 'portrait', rel)
            return p if os.path.exists(p) else None
        dest = os.path.join(CACHE, rel)
        return dest if http(f'{BASE}/portrait/{urllib.parse.quote(rel)}', dest) else None

    def names(self):
        if self.src:
            p = os.path.join(self.src, 'credit_names.txt')
        else:
            p = os.path.join(CACHE, 'credit_names.txt')
            http(f'{BASE}/credit_names.txt', p)
        out = {}
        if os.path.exists(p):
            for line in open(p, encoding='utf-8').read().splitlines()[1:]:
                cols = line.split('\t')
                if len(cols) >= 2 and cols[0].strip():
                    out[cols[1].strip()] = cols[0].strip()
        return out


def encode(png):
    im = Image.open(png).convert('RGBA')
    if im.size != (W, H):
        raise RuntimeError(f'{png}: {im.size}, expected {W}x{H}')
    px = list(im.getdata())
    pal, index, data = [], {}, []
    for r, g, b, a in px:
        if a != 255:
            raise RuntimeError(f'{png}: not opaque')
        k = (r, g, b)
        if k not in index:
            index[k] = len(pal)
            pal.append(k)
        data.append(index[k])
    if len(pal) > 255:
        raise RuntimeError(f'{png}: {len(pal)} colours')
    blob = bytearray(c for k in pal for c in k)
    if len(pal) <= 16:
        for i in range(0, len(data), 2):
            blob.append(data[i] << 4 | data[i + 1])
    else:
        blob.extend(data)
    return len(pal), bytes(blob)


def pack(src, dex, shiny):
    sub = f'{dex:04d}/0000/0001' if shiny else f'{dex:04d}'
    found = []
    for eid, name in enumerate(EMOTIONS):
        p = src.path(f'{sub}/{name}.png')
        if p:
            found.append((eid, *encode(p)))
    if not found:
        return 0
    head = 7 + 6 * len(found)
    out = bytearray(b'TPF1' + struct.pack('<3B', W, H, len(found)))
    off = head
    for eid, ncol, blob in found:
        out += struct.pack('<BBI', eid, ncol, off)
        off += len(blob)
    for _, _, blob in found:
        out += blob
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, f'f{"s" if shiny else ""}{dex:03d}.bin'), 'wb').write(out)
    return sum(1 << eid for eid, _, _ in found)


def authors(src, dex, names):
    """Who made this species' portraits (normal and shiny), in the order of the credits files."""
    out = []
    for sub in (f'{dex:04d}', f'{dex:04d}/0000/0001'):
        p = src.path(f'{sub}/credits.txt')
        if not p:
            continue
        for line in open(p, encoding='utf-8').read().splitlines():
            cols = line.split('\t')
            if len(cols) >= 2:
                who = names.get(cols[1].strip(), cols[1].strip())
                if who not in out:
                    out.append(who)
    return out


def main():
    args = sys.argv[1:]
    src = None
    if '--src' in args:
        i = args.index('--src')
        src = args[i + 1]
        del args[i:i + 2]
    nums = [int(a) for a in args if a.isdigit()]
    full = not nums
    nums = nums or list(range(1, 152))
    source = Source(src)
    masks, shiny_masks = [0] * 152, [0] * 152
    for n in nums:
        masks[n] = pack(source, n, False)
        shiny_masks[n] = pack(source, n, True)
        print(f'#{n:03d}: {bin(masks[n]).count("1"):2d} portraits, shiny {bin(shiny_masks[n]).count("1"):2d}')
        if not masks[n] & 1:
            print('   NO NORMAL PORTRAIT')
    if not full:
        return  # the coverage table and the credits are only rewritten by a full run
    js = os.path.join(HERE, '..', 'app', 'js', 'facedata.js')
    with open(js, 'w') as f:
        f.write('// Generated by tools/pack_portraits.py: which emotion portraits each species has.\n')
        f.write('// Bit i = emotion i of FACES (faces.js). Index = Pokedex number.\n')
        f.write(f'export const FACE_MASK = [{",".join(map(str, masks))}];\n')
        f.write(f'export const FACE_MASK_SHINY = [{",".join(map(str, shiny_masks))}];\n')
    names = source.names()
    with open(os.path.join(HERE, '..', 'app', 'portrait-credits.txt'), 'w', encoding='utf-8') as f:
        f.write('Emotion portraits: PMD Sprite Collaboration (PMDCollab/SpriteCollab)\n')
        f.write('https://github.com/PMDCollab/SpriteCollab  -  https://sprites.pmdcollab.org\n')
        f.write('Licence: Creative Commons Attribution-NonCommercial 4.0 (CC BY-NC 4.0)\n')
        f.write('Unchanged pixel art, repacked for this app. Authors per Pokedex number, as listed\n')
        f.write('in the upstream credits files (CHUNSOFT = the original Mystery Dungeon games;\n')
        f.write('a number is the Discord id of an author who gave no name).\n\n')
        for n in nums:
            who = [w.replace('<@!', '').replace('>', '') for w in authors(source, n, names)]
            f.write(f'{n:03d}: {", ".join(who)}\n')
    print('facedata.js and portrait-credits.txt written')


if __name__ == '__main__':
    main()
