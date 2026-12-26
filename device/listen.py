# Restarts the board and prints what it says: listen.py <seconds> [stop word]
import serial, sys, time, glob
end, stop, s, first, buf = time.time() + float(sys.argv[1]), (sys.argv[2] if len(sys.argv) > 2 else '').encode(), None, True, b''
while time.time() < end and not (stop and stop in buf) and b'CRASHED reason' not in buf:
    try:
        if s is None:
            s = serial.Serial(sorted(glob.glob('/dev/ttyACM*'))[0], 115200, timeout=0.2)
            if first: s.dtr = False; s.rts = True; time.sleep(0.2); s.rts = False; first = False
        buf += s.read(4096)
    except Exception: s = None; time.sleep(0.2)
print(buf.decode('utf8', 'replace'))
