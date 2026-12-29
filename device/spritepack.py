# Every sprite file of the game except the studio's full sheets, packed small, in one file: z.pak
# "ZPK1" u32 count, then per file: name[12], u32 at, u32 packed size, u32 real size (sorted by name)
import sys, os, zlib, struct
# TPK2 (tools/pack_pmd.py: every picture w x h, mostly empty) becomes TPK3: the same but "TPK3", and instead of an action's pixels a
# table, for each picture x y w h (u8: what shows of it) and u32 where those pixels are in the file; equal ones are there once. A tenth of the memory.
# With a third argument the files are written there too (for the computer version, host.cpp)
def cut(b):
    p = 7 + struct.unpack('<H', b[5:7])[0] * 2; head = [b'TPK3' + b[4:p]]; size = p; pool = b''; seen = {}; tab = []
    for _ in range(b[4]):
        _, w, h, nf = b[p:p + 4]; k = 4 + nf * 2; head.append(b[p:p + k]); p += k; size += k + nf * 8; rows = []
        for f in range(nf):
            d = b[p:p + w * h]; p += w * h; ys = [r for r in range(h) if d[r * w:r * w + w].strip(b'\xff')]
            if not ys: rows.append((0, 0, 0, 0, 0)); continue
            xs = [c for c in range(w) if d[c::w].strip(b'\xff')]; x, X, y, Y = xs[0], xs[-1] + 1, ys[0], ys[-1] + 1; q = b''.join(d[r * w + x:r * w + X] for r in range(y, Y))
            if (X - x, q) not in seen: seen[X - x, q] = len(pool); pool += q
            rows.append((x, y, X - x, Y - y, seen[X - x, q]))
        tab.append(rows)
    assert p == len(b); return head[0] + b''.join(h + b''.join(struct.pack('<BBBBI', *r[:4], r[4] + size) for r in rows) for h, rows in zip(head[1:], tab)) + pool
def one(n):
    d = open(f'{src}/{n}', 'rb').read(); d = cut(d) if d[:4] == b'TPK2' else d; c = zlib.compressobj(9, zlib.DEFLATED, -15); z = c.compress(d) + c.flush(); assert len(n) < 12 and zlib.decompress(z, -15) == d
    if len(sys.argv) > 3: open(f'{sys.argv[3]}/{n}', 'wb').write(d)
    return n.encode(), z, len(d)
src, out = sys.argv[1:3]; rows, blob = [], b''; len(sys.argv) > 3 and os.makedirs(sys.argv[3], exist_ok=True)
if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool() as ex:
        for n, z, k in ex.map(one, [n for n in sorted(os.listdir(src)) if n.endswith('.bin') and n[0] != 'n'], chunksize=16): rows.append((n, len(blob), len(z), k)); blob += z
    at = 8 + 24 * len(rows)
    open(out, 'wb').write(b'ZPK1' + struct.pack('<I', len(rows)) + b''.join(struct.pack('<12sIII', n, at + o, z, d) for n, o, z, d in rows) + blob)
    print(len(rows), 'files', at + len(blob), 'bytes')
