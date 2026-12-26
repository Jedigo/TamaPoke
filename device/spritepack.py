# Every sprite file of the game except the studio's full sheets, packed small, in one file: z.pak
# "ZPK1" u32 count, then per file: name[12], u32 at, u32 packed size, u32 real size (sorted by name)
import sys, os, zlib, struct
src, out = sys.argv[1:3]; rows, blob = [], b''
for n in sorted(os.listdir(src)):
    if not n.endswith('.bin') or n[0] == 'n': continue
    d = open(f'{src}/{n}', 'rb').read(); c = zlib.compressobj(9, zlib.DEFLATED, -15); z = c.compress(d) + c.flush()
    assert len(n) < 12 and zlib.decompress(z, -15) == d; rows.append((n.encode(), len(blob), len(z), len(d))); blob += z
at = 8 + 24 * len(rows)
open(out, 'wb').write(b'ZPK1' + struct.pack('<I', len(rows)) + b''.join(struct.pack('<12sIII', n, at + o, z, d) for n, o, z, d in rows) + blob)
print(len(rows), 'files', at + len(blob), 'bytes')
