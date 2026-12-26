# Talks to the game on the board: talk.py [--reset] <seconds to listen first> command...   e.g. talk.py 1 STAT "SHOT a.png" "WAIT 5" "TAP 230 410"
import serial, sys, time, glob
a = sys.argv[1:]; reset = a[0] == '--reset'; a = a[reset:]
s = serial.Serial(); s.port = sorted(glob.glob('/dev/ttyACM*'))[0]; s.baudrate = 115200; s.timeout = 0.1; s.dtr = True; s.rts = False; s.open()
if reset: s.dtr = False; s.rts = True; time.sleep(0.2); s.rts = False
def hear(sec, stop=None):
    b, end = b'', time.time() + sec
    while time.time() < end and not (stop and stop in b): b += s.read(8192)
    return b
def show(b): print(b.decode('utf8', 'replace').strip())
b = hear(float(a[0]), b'GAME READY' if reset else None); show(b)
if b'STOPPED' in b or (reset and b'GAME READY' not in b): sys.exit(1)
for c in a[1:]:
    if c.startswith('WAIT'): show(hear(float(c[5:]))); continue
    if c == 'TIME': c = 'TIME %d' % (time.time() + time.localtime().tm_gmtoff)
    if c.startswith('TAP'): x, y = c.split()[1:3]; s.write(f"JS __touch('pointerdown',{x},{y})\n".encode()); hear(0.12); s.write(f"JS __touch('pointerup',{x},{y})\n".encode()); hear(0.1); continue
    s.write((c.split()[0] if c.startswith('SHOT') else c).encode() + b'\n')
    if c.startswith('SHOT'):
        b = hear(3, b'SHOT\r\n'); b = b[b.index(b'SHOT\r\n') + 6:]; end = time.time() + 12
        while len(b) < 466 * 466 * 2 and time.time() < end: b += s.read(16384)
        from PIL import Image
        import struct
        n = 466 * 466; b = b[:n * 2]; print('picture', len(b), 'bytes'); px = struct.unpack('<%dH' % (len(b) // 2), b); im = Image.new('RGB', (466, 466)); im.putdata([((p >> 11) * 255 // 31, ((p >> 5) & 63) * 255 // 63, (p & 31) * 255 // 31) for p in px]); im.save(c.split()[1])
    else: show(hear(1.5, b'\n' if c != 'OPS' else None))
