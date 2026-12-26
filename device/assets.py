# Letters (DejaVu Sans Mono Bold, free licence) and emoji (Noto, OFL) for the device: assets.cpp
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
f = TTFont('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'); gs, cmap = f.getGlyphSet(), f.getBestCmap()
codes = list(range(32, 127)) + [0xa0, 0xb0, 0xb7, 0xd7, 0xe9, 0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026, 0x2190, 0x2191, 0x2192, 0x2193, 0x2605, 0x2640, 0x2642, 0x2713]
pts, rows = [], []
for c in codes:
    if c not in cmap: print('no letter', hex(c)); continue
    pen = DecomposingRecordingPen(gs); gs[cmap[c]].draw(pen); at = len(pts)
    for op, a in pen.value:
        if op == 'moveTo': pts.append((*a[0], 2))
        elif op == 'lineTo': pts.append((*a[0], 1))
        elif op == 'qCurveTo':
            if a[-1] is None:  # a loop with no point on the line
                a = a[:-1]; s = ((a[-1][0] + a[0][0]) / 2, (a[-1][1] + a[0][1]) / 2); pts.append((*s, 2)); a = (*a, s)
            for q, e in decomposeQuadraticSegment(a): pts += [(*q, 0), (*e, 1)]
    rows.append((c, at, len(pts) - at))
em = '🎒🌳📖🏠🧭🥚🥊📊🏪🏞⚙⚔☕✨'
font = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf', 109)
S, pics = 44, []
for ch in em:
    im = Image.new('RGBA', (136, 136)); ImageDraw.Draw(im).text((0, 0), ch, font=font, embedded_color=True); box = im.getbbox()
    if not box: print('no emoji', ch); continue
    im = im.resize((S, S), Image.LANCZOS); pics.append((ord(ch), im.tobytes()))
with open(out, 'w') as o:
    o.write('// made by assets.py\n#include "raster.h"\nextern const int16_t GLYPH_PTS[] = {' + ','.join(f'{round(x)},{round(y)},{t}' for x, y, t in pts) + '};\n')
    o.write('extern const Glyph GLYPHS[] = {' + ','.join('{%d,%d,%d}' % r for r in rows) + '};\nextern const int GLYPH_N = %d;\n' % len(rows))
    o.write('extern const int EMOJI_PX = %d, EMOJI_N = %d;\nextern const uint32_t EMOJI_CODES[] = {%s};\n' % (S, len(pics), ','.join(str(c) for c, _ in pics)))
    o.write('extern const uint8_t EMOJI_RGBA[] = {' + ','.join(str(b) for _, d in pics for b in d) + '};\n')
print(len(rows), 'letters', len(pts), 'points', len(pics), 'emoji')
