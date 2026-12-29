# The sprites of fights at an angle, small enough for the board: from mons/nNNN.bin (every animation of a species, as PNG)
# only the fight's poses and ways, cut to what shows, one byte a pixel. nativepack.py <mons> <out folder>
#   aNNN.bin (as.. shiny): "TPN2" u32 length, JSON { dex shiny ground idleH pal anims f }, pixels (255: see-through)
#   anims: name w h ticks, rows { way: [picture of each frame, -1: empty] }; f: at w h x y of each picture, one after the other
# What was chosen by hand in the Animation Studio (app/anims.json) is in it too: fights from both sides, all else in every way.
# and a.pak with all of them and the painted pictures (artpack.py), in the form of z.pak (spritepack.py)
import sys, os, io, json, struct, zlib
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
src, out = sys.argv[1:3]; ALL = range(8)
WANT = {'Idle': (0, 1, 3, 7), 'Attack': (3, 7), 'Charge': (3, 7), 'Hurt': (3, 7), 'Hop': ALL, 'Faint': (6,)}  # Hop: the obstacle course too
CFG = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../app/anims.json'))
def want(dex):
    w = {k: set(v) for k, v in WANT.items()}
    for cfg in (CFG['global'], CFG['species'].get(str(dex), {})):
        for what, a in cfg.items():
            for e in a['anims']: w.setdefault(e['anim'], set()).update([e['dir']] if e['dir'] >= 0 else (0, 3, 7) if what.startswith('fight.') else ALL)
    return {k: sorted(v) for k, v in w.items()}
def one(n):
    b = open(f'{src}/{n}', 'rb').read(); k = struct.unpack('<I', b[4:8])[0]; head = json.loads(b[8:8 + k]); b = b[8 + k:]
    WANT = want(head['dex']); px = bytearray(); seen = {}; f = []; pal = {}; anims = []
    for a in head['anims']:
        if a['name'] not in WANT: continue
        im = Image.open(io.BytesIO(b[a['at']:a['at'] + a['len']])).convert('RGBA'); rows = {}
        for r in WANT[a['name']]:
            r = r if r < a['dirs'] else 0; rows[r] = []
            for i in range(len(a['ticks'])):
                c = im.crop((i * a['w'], r * a['h'], (i + 1) * a['w'], (r + 1) * a['h'])); box = c.getchannel('A').point(lambda v: 255 * (v > 127)).getbbox()
                if not box: rows[r].append(-1); continue
                q = c.crop(box); t = q.tobytes(); d = bytes(255 if t[j + 3] < 128 else pal.setdefault(t[j:j + 3], len(pal)) for j in range(0, len(t), 4)); assert len(pal) < 255
                if (q.size, d) not in seen: seen[q.size, d] = len(px); px += d
                rows[r].append(len(f) // 5); f += [seen[q.size, d], *q.size, *box[:2]]
        anims.append(dict(name=a['name'], w=a['w'], h=a['h'], dirs=a['dirs'], ticks=a['ticks'], rows=rows))
    j = json.dumps(dict(dex=head['dex'], shiny=head['shiny'], ground=head['ground'], idleH=head['idleH'], pal=[list(p) for p in pal], anims=anims, f=f), separators=(',', ':')).encode()
    d = b'TPN2' + struct.pack('<I', len(j)) + j + bytes(px); c = zlib.compressobj(9, zlib.DEFLATED, -15); name = 'a' + n[1:]
    open(f'{out}/{name}', 'wb').write(d); return name.encode(), c.compress(d) + c.flush(), len(d)
if __name__ == '__main__':
    os.makedirs(out, exist_ok=True)
    with ProcessPoolExecutor() as ex: rows = sorted(ex.map(one, [n for n in os.listdir(src) if n[0] == 'n' and n.endswith('.bin')], chunksize=8))
    import artpack
    for n, d in artpack.pictures():
        open(f'{out}/{n}', 'wb').write(d); c = zlib.compressobj(9, zlib.DEFLATED, -15); rows.append((n.encode(), c.compress(d) + c.flush(), len(d)))
    own = os.path.expanduser('~/tamapoke-trainers/cut')  # the user's own pictures of the trainers (trainerpic.js), only for these boards: not in the repository
    for f in sorted(os.listdir(own)) if os.path.isdir(own) else []:
        n = 'at' + f[:-4]; d = artpack.pack(Image.open(f'{own}/{f}').convert('RGBA')); assert len(n) <= 12
        open(f'{out}/{n}', 'wb').write(d); c = zlib.compressobj(9, zlib.DEFLATED, -15); rows.append((n.encode(), c.compress(d) + c.flush(), len(d)))
    rows.sort()
    at = 8 + 24 * len(rows); head = b'ZPK1' + struct.pack('<I', len(rows))
    for n, z, k in rows: head += struct.pack('<12sIII', n, at, len(z), k); at += len(z)
    open(f'{out}/a.pak', 'wb').write(head + b''.join(z for _, z, _ in rows)); print(len(rows), 'files,', at, 'bytes; the biggest', max(k for *_, k in rows))
