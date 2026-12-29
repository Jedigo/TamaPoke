# The game's own files, as they are, into pack.h + pack.bin for the device program.
# pack.py <repo> <out folder> [folder with compiled files]
import sys, os, re, struct
root, out = sys.argv[1:3]; app = root + '/app/'
skip = re.compile(r'^(studio|test|bootlab)')
files = [('shim.js', root + '/device/shim.js'), ('js/_bench.js', root + '/device/bench.js')]
files += [('js/' + f, app + 'js/' + f) for f in sorted(os.listdir(app + 'js')) if f.endswith('.js') and (not skip.match(f) or f in ('studiodata.js', 'testtools.js'))]
files += [('anims.json', app + 'anims.json')]
def patch(name, b):  # the web game's file stays as it is; only the device's copy changes
    # NOWORLD=1 packs the game without World Expansion V2: its drawing code would only take working memory
    if os.environ.get('NOWORLD') and name in ('js/regionart.js', 'js/worldui.js', 'js/cakepopui.js', 'js/skillui.js'):
        return ('\n'.join('export const %s = () => null;' % n for n in re.findall(r'^export (?:function|const) (\w+)', b.decode(), re.M)) + '\n').encode()
    P = { 'js/sprites.js': [('function makeFrame(idx, off, w, h, pal) {', 'function makeFrame(idx, off, w, h, pal, cut) {'), ('const make = (sil) => {', 'const make = (sil) => { return __frame(idx, off, w, h, pal, sil, cut);'),
        # TPK3 (spritepack.py): of each picture only what shows, with a table of where that is
        ("if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'TPK2') throw new Error('bad TPK2');", "const v3 = b[3] === 51; if (!v3 && String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'TPK2') throw new Error('bad TPK2');"),
        ('const frames = [], low = [];', 'const frames = [], low = [], cuts = [];'),
        ('const off = p + f * w * h;', 'const t = p + f * 8, cut = v3 ? [b[t], b[t + 1], b[t + 2], b[t + 3]] : undefined, off = v3 ? dv.getUint32(t + 4, true) : p + f * w * h; if (v3) cuts.push(cut);'),
        ('makeFrame(b, off, w, h, pal));', 'makeFrame(b, off, w, h, pal, cut));'), ('p += w * h * nf;', 'p += v3 ? nf * 8 : w * h * nf;'),
        ('for (let r = h - 1; r >= 0 && !bottom; r--) for (let c = 0; c < w; c++) if (b[off + r * w + c] !== 0xff) { bottom = r + 1; break; }', 'bottom = v3 ? (cut[2] ? cut[1] + cut[3] : 0) : __dev.low(b, off, w, h);'),
        ('let l = w, r = -1, t = h, u = -1;', 'const full = cuts.filter((q) => q[2]), [l, r, t, u] = !v3 ? __dev.box(b, p, w, h, nf) : full.length ? [Math.min(...full.map((q) => q[0])), Math.max(...full.map((q) => q[0] + q[2] - 1)), Math.min(...full.map((q) => q[1])), Math.max(...full.map((q) => q[1] + q[3] - 1))] : [w, -1, h, -1];'),
        ('for (let i = 0; i < w * h * nf; i++) if (b[p + i] !== 0xff) { const c = i % w, y = Math.floor(i / w) % h; if (c < l) l = c; if (c > r) r = c; if (y < t) t = y; if (y > u) u = y; }', ''),
        ('{ w, h, ...makeFrame(b, off + 3 + n * 2, w, h, pal) }', 'Object.assign(makeFrame(b, off + 3 + n * 2, w, h, pal), { w, h })')],  # not all 302 pictures at once
      'js/areaart.js': [('  cache.set(key, c);', '  cache.set(key, __big(cache, key, c));')],
      'js/regionart.js': [("if (i < 3) ellipse(g, ((t / 60 + i * 190) % 620) - 80, 170 + i * 70, 90, 14, 'rgba(235,245,245,0.13)');", "if (i < 4) ellipse(g, Math.round(((t / 45 + i * 150) % 560) - 40), 150 + i * 58, 20, 5, 'rgba(235,245,245,0.3)');"),
        ("      if (S.dark) {", "      if (S.fly === 'mist') for (const [x, y] of [[150, 170], [320, 240], [190, 310]]) for (const k of [1, 0.7]) ellipse(g, x, y, 100 * k, 17 * k, 'rgba(235,245,245,0.09)');\n      if (S.dark) {")],  # wide mist that drifts was a quarter of the screen to paint in every frame: it lies still, small wisps go by
      'js/trail.js': [('ground(g, o, first, open);', 'g.drawImage(__kept(`${o.page}:${open}`, (q) => ground(q, o, first, open)), 0, 0);')],  # the road is slow to draw: once
      'js/evolveui.js': [('const CALM = false,', 'const CALM = true,')],
      'js/cafeui.js': [('return (roomCache[key] = c);', 'return (roomCache[key] = __big(roomCache, key, c));')],
      'js/bathui.js': [('  pics.room = c;', "  pics.room = __big(pics, 'room', c);"), ('? Math.sin(now / 35) * 1.5 : 0', '? 0 : 0'), ('q.x + shake + Math.sin(now / 500 + q.ph) * 1.2', 'q.x')],  # the whole body trembling, and all its foam, is a whole screen to paint
      'js/stamp.js': [('const stamps = new Map()', 'const stamps = new __Lru()'), ('const STEP_MS = 0;', 'const STEP_MS = 90;')],
      'js/gfx.js': [('export const CALM = false;', 'export const CALM = true;'),
        ('export function still(key, fn) { fn(); }', 'export function still(key, fn) { g.drawImage(__kept(key, (q) => { const screen = g; g = q; try { fn(); } finally { g = screen; } }), 0, 0); }'),
        ('export function piece(key, x, y, w, h, fn) { fn(); }', 'const pieces = new __Lru(); export function piece(key, x, y, w, h, fn) { let c = pieces.get(key); if (!c) { c = pictureOf(x, y, w, h, fn); if (c._c.lost) { fn(); return; } while (pieces.size > 3) pieces.delete(pieces.keys().next().value); pieces.set(key, c); } g.drawImage(c, x, y); }'),
        ('{ g.fillStyle = c; g.fillRect(x, y, w, h); }', '{ g.shapeRect(c, x, y, w, h); }'), ('{ rr(x, y, w, h, r); g.fillStyle = c; g.fill(); }', '{ g.shapeRound(c, x, y, w, h, r); }'),  # one call instead of four
        ('{ g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.fillStyle = c; g.fill(); }', '{ g.shapeCircle(c, x, y, r); }'), ('{ g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }', '{ g.shapeEllipse(c, x, y, rx, ry); }'),
        ("{ g.font = font(n); return g.measureText(s).width; }", "{ return g.shapeWidth(s, Math.round(8.5 * n)); }")],
      'js/rules.js': [('  v2: {\n    on: false,', '  v2: {\n    on: true,')],  # Combat V2 is on here (the user, 2026-12-27)
      'js/icons.js': [('img.src = `icons/${k}.png`;', 'if (k < 100) sheets.set(k, img);'), ('g.drawImage(sheets.get(k), (i % COLS) * k, Math.floor(i / COLS) * k, k, k,', 'g.drawImage(__icon(k, i), 0, 0, k, k,')],
      'js/hands.js': [('this.sets = new Map();', 'this.sets = new __Lru();')],
      'js/scenes.js': [('  cache.set(idx, c);', '  cache.set(idx, __big(cache, idx, c));'), ('for (let i = 0; i < 10; i++) {  // fireflies', 'for (let i = 0; i < 5; i++) {')],
      'js/main.js': [('const monCache = new Map();', 'const monCache = new __Lru();'), ('const faceCache = new Map();', 'const faceCache = new __Lru();'),
        ('g.drawImage(sceneCanvas(it.i), r.x, r.y, r.s, r.s)', 'g.drawImage(__small(it.i, sceneCanvas), r.x, r.y, r.s, r.s)')] }
    if not os.environ.get('NOWORLD'): P['js/rules.js'].append(('  world: {\n    on: false,', '  world: {\n    on: true,')); P['js/rules.js'].append(('  lively: {\n    on: false,', '  lively: {\n    on: true,')); P['js/rules.js'].append(('  careRow: {\n    on: false,', '  careRow: {\n    on: true,')); P['js/rules.js'].append(('  trainRow: {\n    on: false,', '  trainRow: {\n    on: true,'))  # World Expansion V2 is on here (the user, 2026-12-28); the real web game still has it off
    for was, now in P.get(name, []):
        assert b.count(was.encode()) == 1, name + ' changed: ' + was
        b = b.replace(was.encode(), now.encode())
    return b
def picture(path, cell=None):  # a PNG (or one cell of it): how see-through as (how many, alpha) pairs, then the RGB565 of every pixel that shows
    from PIL import Image
    im = Image.open(path).convert('RGBA'); im = im.crop(cell) if cell else im; px = list(im.getdata())
    runs = bytearray()
    for *_, a in px:
        if runs and runs[-1] == a and runs[-2] < 255: runs[-2] += 1
        else: runs += bytes((1, a))
    return struct.pack('<HH', *im.size) + bytes(runs) + b''.join(struct.pack('<H', (r >> 3) << 11 | (g >> 2) << 5 | b >> 3) for r, g, b, a in px if a)
bc = sys.argv[3] if len(sys.argv) > 3 else ''  # folder with compiled files (host 'compile')
blob = b''; rows = []
files = [(n, root + '/device/' + n[3:] if n in ('js/native.js', 'js/paint.js', 'js/trainerpic.js') else p) for n, p in files]
todo = [(n, patch(n, open(p, 'rb').read())) for n, p in files]
if bc: todo = [(n + 'c', open(bc + '/' + n[3:] + 'c', 'rb').read()) if n.startswith('js/') else (n, b) for n, b in todo]
if bc: todo.append(('names.bin', open(bc + '/names.bin', 'rb').read()))  # first of all: PokeDevice/romnames.h
todo += [(f'gear/{k}/{f}', picture(f'{app}gear/{k}/{f}')) for k in (2, 3) for f in sorted(os.listdir(f'{app}gear/{k}')) if f.endswith('.png')]
for k in (32, 64):  # each icon by itself: the whole sheets took 600 KB of memory (__icon in shim.js). The bigger ones are for phones
    from PIL import Image
    w, h = Image.open(f'{app}icons/{k}.png').size
    todo += [(f'icons/{k}/{i}', picture(f'{app}icons/{k}.png', (i % (w // k) * k, i // (w // k) * k, i % (w // k) * k + k, i // (w // k) * k + k))) for i in range(w // k * (h // k))]
for name, b in todo:
    rows.append((name, len(blob), len(b))); blob += b + b'\0' * (4 - len(b) % 4)
new = lambda p, b: None if os.path.exists(p) and open(p, 'rb').read() == b else open(p, 'wb').write(b)
new(out + '/pack.bin', blob)
new(out + '/pack.S', ('.section .rodata\n.balign 16\n.global pack_bin\npack_bin:\n.incbin "%s/pack.bin"\n// %d %d\n' % (out, len(blob), hash(blob) if 0 else sum(blob))).encode())
new(out + '/pack.h', ('#pragma once\nextern "C" const uint8_t pack_bin[];\nstruct PackFile { const char *name; const uint8_t *data; size_t len; };\nstatic const PackFile PACK[] = {\n' + ''.join('  {"%s", pack_bin + %d, %d},\n' % r for r in rows) + '};\nstatic const int PACK_N = %d;\n' % len(rows)).encode())
print('packed', len(rows), 'files', len(blob), 'bytes')
