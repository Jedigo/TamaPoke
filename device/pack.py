# The game's own files, as they are, into pack.h + pack.bin for the device program.
import sys, os, re
root, out = sys.argv[1:3]; app = root + '/app/'
skip = re.compile(r'^(studio|test|bootlab)')
files = [('shim.js', root + '/device/shim.js'), ('js/_bench.js', root + '/device/bench.js')]
files += [('js/' + f, app + 'js/' + f) for f in sorted(os.listdir(app + 'js')) if f.endswith('.js') and (not skip.match(f) or f in ('studiodata.js', 'testtools.js'))]
files += [('anims.json', app + 'anims.json')]
blob = b''; rows = []
for name, path in files:
    b = open(path, 'rb').read(); rows.append((name, len(blob), len(b))); blob += b + b'\0' * (4 - len(b) % 4)
new = lambda p, b: None if os.path.exists(p) and open(p, 'rb').read() == b else open(p, 'wb').write(b)
new(out + '/pack.bin', blob)
new(out + '/pack.S', ('.section .rodata\n.balign 16\n.global pack_bin\npack_bin:\n.incbin "%s/pack.bin"\n// %d %d\n' % (out, len(blob), hash(blob) if 0 else sum(blob))).encode())
new(out + '/pack.h', ('#pragma once\nextern "C" const uint8_t pack_bin[];\nstruct PackFile { const char *name; const uint8_t *data; size_t len; };\nstatic const PackFile PACK[] = {\n' + ''.join('  {"%s", pack_bin + %d, %d},\n' % r for r in rows) + '};\nstatic const int PACK_N = %d;\n' % len(rows)).encode())
print('packed', len(rows), 'files', len(blob), 'bytes')
