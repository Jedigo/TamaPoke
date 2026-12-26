# The code the board uses most goes into its fast memory.
#   hot.py pick [KB]        : from what profile.py measured, writes hot.txt
#   hot.py move <build dir> : before linking (build.sh): moves those functions
import sys, os, re, subprocess, glob, collections
D = os.path.dirname(os.path.abspath(__file__)); T = os.path.expanduser('~/.local/share/esp'); B = os.path.dirname(glob.glob(os.path.expanduser('~/.arduino15/packages/esp32/tools/esp-x32/*/bin/xtensa-esp32s3-elf-nm'))[0]) + '/xtensa-esp32s3-elf-'
run = lambda *a: subprocess.run([B + a[0], *a[1:]], capture_output=True, text=True, check=True).stdout
if sys.argv[1] == 'pick':
    E = T + '/out-device/build/PokeDevice.ino.elf'; os.path.exists(E) or sys.exit('build once first (with an empty hot.txt)'); rows = lambda f: {l.split()[0]: l.split(None, 3) for l in run('nm', f, E).splitlines() if re.match(r'^[0-9a-f]{8} [0-9a-f]{8} [tTwW] ', l)}
    raw, nice = rows('-S'), rows('-SC'); size, real = {}, {}
    for a, r in nice.items(): k = r[3].strip().split('(')[0]; size[k] = int(r[1], 16); real[k] = raw[a][3].strip()
    mine = set(); [mine.update(re.findall(r'\.text\.(\S+)', run('readelf', '-SW', f'{T}/out-device/build/sketch/{o}'))) for o in ('quickjs.c.o', 'PokeDevice.ino.cpp.o')]
    was = set(open(D + '/hot.txt').read().split()) if os.path.exists(D + '/hot.txt') else set()
    n = collections.Counter()
    for l in open(T + '/profile.txt'): p, c, k = l.rstrip('\n').split(' ', 2); n[k] += int(c)
    left = int(sys.argv[2] if len(sys.argv) > 2 else 90) * 1024; out = []
    for k in sorted((k for k in n if k in size and (real[k] in mine or real[k] in was)), key=lambda k: -n[k] / (size[k] + 40)):
        if n[k] >= 3 and size[k] + 8 <= left: left -= size[k] + 8; out.append((real[k], n[k]))
    open(D + '/hot.txt', 'w').write('\n'.join(sorted(r for r, _ in out)) + '\n'); print(len(out), 'functions,', f'{100 * sum(c for _, c in out) / sum(n.values()):.0f}% of the time,', left, 'bytes left')
else:
    hot = set(open(D + '/hot.txt').read().split())
    for o in ('quickjs.c.o', 'PokeDevice.ino.cpp.o'):
        f = f'{sys.argv[2]}/sketch/{o}'; have = set(re.findall(r' (\.(?:text|rodata)\.\S+)', run('readelf', '-SW', f))); a = []
        for s in have:
            if s.startswith('.text.') and s[6:] in hot: a += ['--rename-section', f'{s}=.iram1.hot.{s[6:]}']
            if s.startswith('.rodata.dispatch_table'): a += ['--rename-section', f'{s}=.dram1.{s[8:]}']
        if a: run('objcopy', *a, f)
