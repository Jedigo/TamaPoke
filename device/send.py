# Sends the sprites of fights at an angle (nativepack.py) to the running game over USB; nothing else on its flash drive changes.
import serial, sys, time, glob, zlib, os
# send.py z: all other sprites (spritepack.py) instead
w = 'z' if sys.argv[1:] == ['z'] else 'a'; d = open(os.path.expanduser('~/.local/share/esp/' + ('sprites/z.pak' if w == 'z' else 'native/a.pak')), 'rb').read()
s = serial.Serial(); s.port = sorted(glob.glob('/dev/ttyACM*'))[0]; s.baudrate = 115200; s.timeout = 6; s.dtr = True; s.rts = False; s.open()
time.sleep(0.3); s.reset_input_buffer(); s.write(b'PUT %s.pak %d %08x\n' % (w.encode(), len(d), zlib.crc32(d))); t = time.time()
while True:
    l = s.readline(); 
    if b'PUT go' in l: break
    if not l or b'ERR' in l: sys.exit('refused: %r' % l)
for i in range(0, len(d), 2048):
    s.write(d[i:i + 2048])
    if s.read(1) != b'.': sys.exit('stopped at %d: %r' % (i, s.read(200)))
s.readline(); r = s.readline().decode().strip(); print(r, len(d), 'bytes in %.0f s' % (time.time() - t)); sys.exit(r != 'PUT ok')
