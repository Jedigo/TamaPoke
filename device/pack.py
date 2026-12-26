# The game's own files, as they are, into pack.h + pack.bin for the device program.
# pack.py <repo> <out folder> [folder with compiled files]
import sys, os, re, struct
root, out = sys.argv[1:3]; app = root + '/app/'
skip = re.compile(r'^(studio|test|bootlab)')
files = [('shim.js', root + '/device/shim.js'), ('js/_bench.js', root + '/device/bench.js')]
files += [('js/' + f, app + 'js/' + f) for f in sorted(os.listdir(app + 'js')) if f.endswith('.js') and (not skip.match(f) or f in ('studiodata.js', 'testtools.js'))]
files += [('anims.json', app + 'anims.json')]
def patch(name, b):  # the web game's file stays as it is; only the device's copy changes
    P = { 'js/sprites.js': [('const make = (sil) => {', 'const make = (sil) => { return __frame(idx, off, w, h, pal, sil);'),
        ('for (let r = h - 1; r >= 0 && !bottom; r--) for (let c = 0; c < w; c++) if (b[off + r * w + c] !== 0xff) { bottom = r + 1; break; }', 'bottom = __dev.low(b, off, w, h);'),
        ('let l = w, r = -1, t = h, u = -1;', 'const [l, r, t, u] = __dev.box(b, p, w, h, nf);'),
        ('for (let i = 0; i < w * h * nf; i++) if (b[p + i] !== 0xff) { const c = i % w, y = Math.floor(i / w) % h; if (c < l) l = c; if (c > r) r = c; if (y < t) t = y; if (y > u) u = y; }', ''),
        ('{ w, h, ...makeFrame(b, off + 3 + n * 2, w, h, pal) }', 'Object.assign(makeFrame(b, off + 3 + n * 2, w, h, pal), { w, h })')],  # not all 302 pictures at once
      'js/scenes.js': [('  cache.set(idx, c);', '  cache.set(idx, __big(cache, idx, c));')], 'js/areaart.js': [('  cache.set(id, c);', '  cache.set(id, __big(cache, id, c));')],
      'js/cafeui.js': [('return (roomCache[when] = c);', 'return (roomCache[when] = __big(roomCache, when, c));')],
      'js/main.js': [('g.drawImage(sceneCanvas(it.i), r.x, r.y, r.s, r.s)', 'g.drawImage(__small(it.i, sceneCanvas), r.x, r.y, r.s, r.s)')] }
    for was, now in P.get(name, []):
        assert b.count(was.encode()) == 1, name + ' changed: ' + was
        b = b.replace(was.encode(), now.encode())
    return b
def picture(path):  # a PNG as RGB565 and alpha
    from PIL import Image
    im = Image.open(path).convert('RGBA'); px = list(im.getdata())
    return struct.pack('<HH', *im.size) + b''.join(struct.pack('<H', (r >> 3) << 11 | (g >> 2) << 5 | b >> 3) for r, g, b, a in px) + bytes(p[3] for p in px)
bc = sys.argv[3] if len(sys.argv) > 3 else ''  # folder with compiled files (host 'compile')
blob = b''; rows = []
todo = [(n, patch(n, open(p, 'rb').read())) for n, p in files]
if bc: todo = [(n + 'c', open(bc + '/' + n[3:] + 'c', 'rb').read()) if n.startswith('js/') else (n, b) for n, b in todo]
todo += [(f'gear/{k}/{f}', picture(f'{app}gear/{k}/{f}')) for k in (2, 3) for f in sorted(os.listdir(f'{app}gear/{k}')) if f.endswith('.png')]
for name, b in todo:
    rows.append((name, len(blob), len(b))); blob += b + b'\0' * (4 - len(b) % 4)
new = lambda p, b: None if os.path.exists(p) and open(p, 'rb').read() == b else open(p, 'wb').write(b)
new(out + '/pack.bin', blob)
new(out + '/pack.S', ('.section .rodata\n.balign 16\n.global pack_bin\npack_bin:\n.incbin "%s/pack.bin"\n// %d %d\n' % (out, len(blob), hash(blob) if 0 else sum(blob))).encode())
new(out + '/pack.h', ('#pragma once\nextern "C" const uint8_t pack_bin[];\nstruct PackFile { const char *name; const uint8_t *data; size_t len; };\nstatic const PackFile PACK[] = {\n' + ''.join('  {"%s", pack_bin + %d, %d},\n' % r for r in rows) + '};\nstatic const int PACK_N = %d;\n' % len(rows)).encode())
print('packed', len(rows), 'files', len(blob), 'bytes')
