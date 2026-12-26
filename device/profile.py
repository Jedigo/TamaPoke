# Where the board spends its time: profile.py <place>...  (4 s each; uses the game that is on it)
import subprocess, sys, re, bisect, os, collections, glob
T = os.path.expanduser('~/.local/share/esp'); E = T + '/out-device/build/PokeDevice.ino.elf'; nm = glob.glob(os.path.expanduser('~/.arduino15/packages/esp32/tools/esp-x32/*/bin/xtensa-esp32s3-elf-nm'))[0]
sy = sorted((int(l.split()[0], 16), int(l.split()[1], 16), l.split(None, 3)[3].strip()) for l in subprocess.run([nm, '-SC', E], capture_output=True, text=True).stdout.splitlines() if re.match(r'^[0-9a-f]{8} [0-9a-f]{8} [tTwW] ', l)); at = [s[0] for s in sy]
def name(pc):
    i = bisect.bisect(at, pc) - 1; s = sy[i]; return s[2].split('(')[0] if i >= 0 and pc < s[0] + max(s[1], 4) else ('rom' if pc < 0x40370000 else '?%x' % pc)
for p in sys.argv[1:]:
    o = subprocess.run([sys.executable, os.path.dirname(os.path.abspath(__file__)) + '/talk.py', '0.3', f"JS __go('{p}')", 'WAIT 2', 'PROF', 'WAIT 8'], capture_output=True, text=True).stdout
    pc = [int(x, 16) for l in o.splitlines() if l.startswith('PC') for x in l[3:].split()]; c = collections.Counter(map(name, pc)); print(f'== {p}: {len(pc)} samples'); mem = lambda a: 'fast' if 0x40370000 <= a < 0x403E0000 else 'flash' if a >= 0x42000000 else 'rom'
    open(T + '/profile.txt', 'a').write(''.join(f'{p} {n} {k}\n' for k, n in c.items()))
    where = {name(a): mem(a) for a in pc}; print('   in', dict(collections.Counter(map(mem, pc)))); [print(f'  {100 * n / len(pc):5.1f}%  {where[k]:5} {k[:70]}') for k, n in c.most_common(42)]
