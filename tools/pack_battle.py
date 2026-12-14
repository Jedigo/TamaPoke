#!/usr/bin/env python3
"""Battle sprite pack: right-facing frames for automatic battles.

The habitat sprites (pack_pmd.py -> pNNN.bin) face the camera. Battles need the
two Pokemon to face each other, so this packs the RIGHT-facing row (row 2 of the
PMD SpriteCollab sheets) of a few actions into /mons/bNNN.bin (bsNNN.bin shiny).
The game mirrors them for the opponent. Same TPK2 format and action ids:
0 Idle, 5 Hurt, 6 Attack, 7 Pose, 8 Hop. An action whose sheet has only one
direction is left out (the game falls back to Idle).

  python3 tools/pack_battle.py            # all 151, normal + shiny
  python3 tools/pack_battle.py 4 25       # some
"""
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack_pmd import BASE, CACHE, OUT, SLOW, MIN_MS, ALPHA_T, fetch, load_animdata, rgb565  # noqa: E402
from PIL import Image  # noqa: E402

RIGHT = 2
ACTIONS = [(i, n, RIGHT) for i, n in ((0, 'Idle'), (5, 'Hurt'), (6, 'Attack'), (7, 'Pose'), (8, 'Hop'))]  # id, sheet, row


def pack(dexnum, shiny=False, actions=ACTIONS, prefix='b'):  # also used by pack_walk.py
    sub = '/0000/0001' if shiny else ''
    folder = os.path.join(CACHE, f'{dexnum:04d}{"s" if shiny else ""}')
    base = f'{BASE}/{dexnum:04d}{sub}'
    if not fetch(f'{base}/AnimData.xml', os.path.join(folder, 'AnimData.xml')):
        raise RuntimeError('no AnimData.xml')
    anims = load_animdata(folder)
    colmap, pal, packed = {}, [], []
    for aid, name, row in actions:
        if name not in anims or anims[name] is None:
            continue
        fw, fh, durs, srcname = anims[name]
        png = os.path.join(folder, f'{srcname}-Anim.png')
        if not fetch(f'{base}/{srcname}-Anim.png', png):
            continue
        im = Image.open(png).convert('RGBA')
        if im.size[1] // fh <= row:
            continue  # single-direction sheet
        nf = min(len(durs), im.size[0] // fw, 24)
        frames = [im.crop((i * fw, row * fh, (i + 1) * fw, (row + 1) * fh)) for i in range(nf)]
        # crop the empty margins shared by all frames: top/bottom freely (the game
        # anchors by the feet), left/right symmetrically (it centers horizontally)
        boxes = [f.getchannel('A').point(lambda a: 255 if a >= ALPHA_T else 0).getbbox() for f in frames]
        boxes = [b for b in boxes if b]
        if boxes:
            top, bot = min(b[1] for b in boxes), max(b[3] for b in boxes)
            half = max(max(fw / 2 - b[0], b[2] - fw / 2) for b in boxes)
            l, r = max(0, int(fw / 2 - half)), min(fw, int(round(fw / 2 + half)))
            frames = [f.crop((l, top, r, bot)) for f in frames]
            fw, fh = r - l, bot - top
        data = bytearray()
        for fr in frames:
            for px in fr.get_flattened_data() if hasattr(fr, 'get_flattened_data') else fr.getdata():
                if px[3] < ALPHA_T:
                    data.append(0xFF)
                    continue
                k = px[:3]
                if k not in colmap:
                    if len(pal) >= 255:
                        k2 = min(colmap, key=lambda c: sum((a - b) ** 2 for a, b in zip(c, k)))
                        colmap[k] = colmap[k2]
                    else:
                        colmap[k] = len(pal)
                        pal.append(k)
                data.append(colmap[k])
        ms = [max(MIN_MS, round(d * 1000 / 60 * SLOW)) for d in durs[:nf]]
        packed.append((aid, fw, fh, nf, ms, bytes(data)))
    if not any(p[0] == actions[0][0] for p in packed):
        raise RuntimeError(f'no {actions[0][1]} facing that way')
    path = os.path.join(OUT, f'{prefix}{"s" if shiny else ""}{dexnum:03d}.bin')
    with open(path, 'wb') as f:
        f.write(b'TPK2')
        f.write(struct.pack('<BH', len(packed), len(pal)))
        for r, g, b in pal:
            f.write(struct.pack('<H', rgb565(r, g, b)))
        for aid, fw, fh, nf, ms, data in packed:
            f.write(struct.pack('<4B', aid, fw, fh, nf))
            f.write(struct.pack(f'<{nf}H', *ms))
            f.write(data)
    print(f'  {prefix}{"s" if shiny else ""}{dexnum:03d}.bin: {[p[0] for p in packed]} {os.path.getsize(path) // 1024} KB')


def main(**kw):
    nums = [int(a) for a in sys.argv[1:] if a.isdigit()] or list(range(1, 152))
    failed = []
    for n in nums:
        for sh in (False, True):
            try:
                pack(n, sh, **kw)
            except Exception as e:
                print(f'#{n:03d}{" shiny" if sh else ""} FAILED: {e}')
                failed.append((n, sh))
    print(f'FAILED: {failed}' if failed else 'ALL PACKED')


if __name__ == '__main__':
    main()
