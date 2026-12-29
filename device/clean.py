# Takes the original TamaPoke's sprites (20 MB, never read by this game) off the board's flash drive: clean.py <file with a fresh backup of the save>
# The game, its pictures and the save stay. Copies of the old files are kept here: tools/sdcard/mons and out-tamapoke/storage.littlefs.bin
import sys, os, re, subprocess, time
T = os.path.expanduser('~/.local/share/esp'); here = os.path.dirname(os.path.abspath(__file__))
talk = lambda *c: subprocess.run([sys.executable, here + '/talk.py', '0.5', *c], capture_output=True, text=True, timeout=120).stdout
old = f'{T}/out-tamapoke/storage.littlefs.bin'
if not (os.path.exists(old) and os.path.getsize(old) == 0x1CE0000): sys.exit('no copy of the old files: ' + old)
if not os.path.exists(T + '/out-device/last-good.bin'): sys.exit('no last-good.bin: the old TamaPoke is still the safety net')
b = sys.argv[1] if len(sys.argv) > 1 else ''
if not b or not os.path.exists(b) or os.path.getsize(b) < 2000 or time.time() - os.path.getmtime(b) > 3600: sys.exit('first a backup of the save, not older than an hour: clean.py <backup file>')
before = talk('SAVE', 'WAIT 3', 'FILES', 'WAIT 8')  # a nearly full drive answers slowly
print(before.strip())
if 'save there' not in before: sys.exit('this version does not know FILES, or there is no save: nothing done')
print(talk('CLEAN old', 'WAIT 60', 'FILES', 'WAIT 5').strip())
