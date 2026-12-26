#!/usr/bin/env python3
"""Every native animation of every species, exactly as drawn (web app only).

The other packers pick some animations and directions and re-time them. This one keeps all
that PMD SpriteCollab has for a species: every animation of its AnimData.xml, all directions,
all frames, the original frame times. Used by the Animation Studio (app/studio.html), and by
the game only for species that have an animation assigned by hand (app/js/anims.js).

Writes, into tools/sdcard/mons:
  nNNN.bin (nsNNN.bin shiny)   "TPN1", u32 length of the index, the index (JSON), the sheets
     index: { dex, shiny, ground, idleH, anims: [{ name, of, w, h, dirs, ticks, hit, src, at, len }] }
       of     the animation it is a copy of upstream (CopyOf), else null
       w, h   one frame; dirs: rows of the sheet (8: down, down-right, right, up-right, up,
              up-left, left, down-left; 1: a single direction)
       ticks  how long each frame lasts, in 1/60 s · hit: the frame where a blow lands, or null
       edit   only in animations made for this app (custom_anims.py): what they were made from
     ground: how far below the middle of a frame the feet are when it stands (Idle, facing the
       camera). All animations share that middle, so one ground line fits them all and jumps
       stay as drawn · idleH: height of the Idle frame (the game sizes a species by it)
       at,len the sheet (a PNG with the same pixels, saved with a palette), after the index
  native.json   which animations each species has: { "25": { "Attack": 8, ... } } (name: directions)
and app/sprite-credits.txt (the authors, from the upstream credits files) and app/ANIMATIONS.md
(which animations exist, for how many species).

  python3 tools/pack_native.py            # all 151, normal + shiny (downloads what is missing)
  python3 tools/pack_native.py 25 9       # some (native.json and the credits only with all)
"""
import io
import json
import os
import struct
import sys
import xml.etree.ElementTree as ET
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from custom_anims import CUSTOM, custom  # noqa: E402
from pack_pmd import BASE, CACHE, OUT, fetch  # noqa: E402
from PIL import Image  # noqa: E402

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app')
ROOT = BASE.rsplit('/', 1)[0]


def folder(n, shiny):
    return os.path.join(CACHE, f'{n:04d}{"s" if shiny else ""}')


def url(n, shiny):
    return f'{BASE}/{n:04d}{"/0000/0001" if shiny else ""}'


def read(n, shiny):
    """{name: {...}} of AnimData.xml, in its order; copies resolved."""
    out = {}
    for a in ET.parse(os.path.join(folder(n, shiny), 'AnimData.xml')).getroot().find('Anims'):
        name = a.find('Name').text
        if a.find('CopyOf') is not None:
            out[name] = {'of': a.find('CopyOf').text}
            continue
        hit = a.find('HitFrame')
        out[name] = {'of': None, 'w': int(a.find('FrameWidth').text), 'h': int(a.find('FrameHeight').text),
                     'ticks': [int(d.text) for d in a.find('Durations')], 'hit': int(hit.text) if hit is not None else None}
    return out


def download(jobs):
    want = []
    for n, s in jobs:
        fetch(f'{url(n, s)}/AnimData.xml', os.path.join(folder(n, s), 'AnimData.xml'))
        want += [(f'{url(n, s)}/{k}-Anim.png', os.path.join(folder(n, s), f'{k}-Anim.png')) for k, a in read(n, s).items() if not a['of']]
        want.append((f'{url(n, False)}/credits.txt', os.path.join(folder(n, False), 'credits.txt')))
    want.append((f'{ROOT}/credit_names.txt', os.path.join(CACHE, 'credit_names.txt')))
    want = [w for w in dict.fromkeys(want) if not os.path.exists(w[1])]
    print(f'{len(want)} files to download')
    with ThreadPoolExecutor(12) as ex:
        ok = list(ex.map(lambda w: fetch(*w), want))
        again = [w for w, o in zip(want, ok) if not o]
        return [w[0] for w, o in zip(again, ex.map(lambda w: fetch(*w), again)) if not o]


def shrink(sheet):
    """The same pixels, saved with a palette when there are few enough colours."""
    im = (Image.open(sheet) if isinstance(sheet, str) else sheet).convert('RGBA')
    px = list(im.getdata())
    px = [p if p[3] else (0, 0, 0, 0) for p in px]
    colours = list(dict.fromkeys(px))
    buf = io.BytesIO()
    if len(colours) <= 256:
        at = {c: i for i, c in enumerate(colours)}
        p = Image.new('P', im.size)
        p.putdata([at[c] for c in px])
        p.putpalette([v for c in colours for v in c[:3]])
        p.save(buf, 'PNG', optimize=True, transparency=bytes(c[3] for c in colours))
        same = [q if q[3] else (0, 0, 0, 0) for q in Image.open(io.BytesIO(buf.getvalue())).convert('RGBA').getdata()] == px
        assert same, sheet
    else:
        im.save(buf, 'PNG', optimize=True)
    return im.size, buf.getvalue()


def ground(path, a):
    im, low = Image.open(path).convert('RGBA'), 0
    for i in range(len(a['ticks'])):
        box = im.crop((i * a['w'], 0, (i + 1) * a['w'], a['h'])).getbbox()
        low = max(low, box[3] if box else 0)
    return low - a['h'] / 2


def pack(job):
    n, shiny = job
    data, anims, blobs, at, notes = read(n, shiny), [], {}, 0, []
    for name, a in data.items():
        src, seen = name, set()
        while data.get(src, {}).get('of') and src not in seen:
            seen.add(src)
            src = data[src]['of']
        d = data.get(src)
        png = os.path.join(folder(n, shiny), f'{src}-Anim.png')
        if not d or d['of'] or not os.path.exists(png):
            notes.append(f'{name}: no sheet')
            continue
        if src not in blobs:
            size, blob = shrink(png)
            blobs[src] = (size, at, blob)
            at += len(blob)
        (sw, sh), off, blob = blobs[src]
        frames = min(len(d['ticks']), sw // d['w'])
        if frames != len(d['ticks']):
            notes.append(f'{name}: {len(d["ticks"])} times but {sw // d["w"]} frames')
        rel = f'sprite/{n:04d}{"/0000/0001" if shiny else ""}/{src}-Anim.png'
        anims.append({'name': name, 'of': src if src != name else None, 'w': d['w'], 'h': d['h'], 'dirs': sh // d['h'],
                      'ticks': d['ticks'][:frames], 'hit': d['hit'], 'src': rel, 'at': off, 'len': len(blob)})
    for name, (sheet, d, frm) in custom(n, folder(n, shiny)).items():  # after the original ones
        (_, sh), blob = shrink(sheet)
        blobs[name] = (None, at, blob)
        anims.append({'name': name, 'of': None, 'w': d['w'], 'h': d['h'], 'dirs': sh // d['h'], 'ticks': d['ticks'], 'hit': None,
                      'src': f'sprite/{n:04d}{"/0000/0001" if shiny else ""}/{frm}-Anim.png', 'edit': frm, 'at': at, 'len': len(blob)})
        at += len(blob)
    idle = data['Idle']['of'] or 'Idle'
    head = json.dumps({'dex': n, 'shiny': shiny, 'ground': ground(os.path.join(folder(n, shiny), f'{idle}-Anim.png'), data[idle]),
                       'idleH': data[idle]['h'], 'anims': anims}, separators=(',', ':')).encode()
    with open(os.path.join(OUT, f'n{"s" if shiny else ""}{n:03d}.bin'), 'wb') as f:
        f.write(b'TPN1' + struct.pack('<I', len(head)) + head)
        for _, _, blob in blobs.values():
            f.write(blob)
    return n, shiny, {a['name']: a['dirs'] for a in anims}, notes, len(head) + at


def made():
    return ', '.join(f'#{n:03d} {k} (from {frm})' for n, t in CUSTOM.items() for k, (_, frm) in t.items())


def credits():
    names = {}
    for line in open(os.path.join(CACHE, 'credit_names.txt'), encoding='utf8').read().split('\n')[1:]:
        c = line.split('\t')
        if len(c) >= 2:
            names[c[1].strip()] = c[0].strip()
    out = ['Animation sprites: PMD Sprite Collaboration (PMDCollab/SpriteCollab)',
           'https://github.com/PMDCollab/SpriteCollab  -  https://sprites.pmdcollab.org',
           'Licence: Creative Commons Attribution-NonCommercial 4.0 (CC BY-NC 4.0)',
           'Unchanged pixel art, repacked for this app. Authors per Pokedex number, as listed',
           'in the upstream credits files (CHUNSOFT = the original Mystery Dungeon games;',
           'a number is the Discord id of an author who gave no name).',
           f'Edited for this app from those frames: {made()}.', '']
    for n in range(1, 152):
        who = []
        p = os.path.join(folder(n, False), 'credits.txt')
        for line in open(p, encoding='utf8') if os.path.exists(p) else []:
            c = line.rstrip('\n').split('\t')
            if len(c) >= 2:
                k = c[1].strip()
                who.append(names.get(k) or k.strip('<@!>'))
        out.append(f'{n:03d}: {", ".join(dict.fromkeys(who)) or "see upstream"}')
    open(os.path.join(APP, 'sprite-credits.txt'), 'w', encoding='utf8').write('\n'.join(out) + '\n')


# the animations the game had before this packer, and which ways (rows) of each
BEFORE = {'Idle': 'all 8', 'Walk': 'all 8', 'Attack': 'down, right', 'Hurt': 'down, right', 'Pose': 'down, right', 'Hop': 'down, right', 'Charge': 'down, right', 'Faint': 'down, right',
          **{k: 'down' for k in ('Sleep', 'Eat', 'Nod', 'DeepBreath', 'Sit', 'Rotate', 'Wake', 'Laying', 'LookUp', 'Hover', 'FlapAround', 'Withdraw', 'RearUp', 'Twirl', 'Dance', 'Lick', 'TailWhip', 'Shake')}}


def audit(index):
    names = {}
    for n, have in index.items():
        for k, d in have.items():
            if k in CUSTOM.get(int(n), {}):
                continue
            names.setdefault(k, []).append((int(n), d))
    out = ['# Native animations', '', 'Generated by `tools/pack_native.py` from PMD SpriteCollab (CC BY-NC 4.0, authors in',
           '`sprite-credits.txt`): everything it has for the 151 species, all in `mons/nNNN.bin`. Frame counts and times are',
           'per species: see them in the Animation Studio (`studio.html`).', '',
           f'{len(names)} different animations, {sum(map(len, names.values()))} in all; {min(map(len, index.values()))} to {max(map(len, index.values()))} per species.', '',
           '| Animation | Species | Directions | In the game before |', '|---|---|---|---|']
    for k, v in sorted(names.items(), key=lambda q: (-len(q[1]), q[0])):
        ds = sorted({d for _, d in v})
        who = '' if len(v) > 12 else ' (' + ', '.join(f'#{n}' for n, _ in v) + ')'
        out.append(f'| {k} | {len(v)}{who} | {" or ".join(map(str, ds))} | {BEFORE.get(k, "no")} |')
    out += ['', f'Made for this app by editing original frames (`tools/custom_anims.py`): {made()}.']
    open(os.path.join(APP, 'ANIMATIONS.md'), 'w').write('\n'.join(out) + '\n')


if __name__ == '__main__':
    nums = [int(a) for a in sys.argv[1:] if a.isdigit()]
    jobs = [(n, s) for n in nums or range(1, 152) for s in (False, True)]
    missing = download(jobs)
    index, total, notes = {}, 0, []
    with ProcessPoolExecutor(8) as ex:
        for n, shiny, have, note, size in ex.map(pack, jobs, chunksize=4):
            total += size
            notes += [f'#{n:03d}{" shiny" if shiny else ""} {x}' for x in note]
            if not shiny:
                index[n] = have
    if not nums:
        json.dump(index, open(os.path.join(OUT, 'native.json'), 'w'), separators=(',', ':'))
        credits()
        audit(index)
    print(f'{len(jobs)} packs, {total / 1e6:.1f} MB; not found upstream: {missing or "none"}')
    print('\n'.join(notes) or 'no notes')
