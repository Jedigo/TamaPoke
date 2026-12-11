"""Renders the PNG app icons (same design as icon.svg). python3 app/tools/make_icons.py"""
import os
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(__file__), '..')
for size in (192, 512):
    S = 4 * size; k = S / 512
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=112 * k, fill='#111318')
    c, r = 256 * k, 196 * k
    d.ellipse([c - r, c - r, c + r, c + r], fill='#eeeae0')
    d.pieslice([c - r, c - r, c + r, c + r], 180, 360, fill='#d8402f')
    d.rectangle([c - r, 244 * k, c + r, 268 * k], fill='#1a1a1f')
    d.ellipse([c - r, c - r, c + r, c + r], outline='#1a1a1f', width=int(20 * k))
    for rr, col in ((58, '#1a1a1f'), (36, '#eeeae0')):
        d.ellipse([c - rr * k, c - rr * k, c + rr * k, c + rr * k], fill=col)
    im.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f'icon-{size}.png'))
print('icons ok')
