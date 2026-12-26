#!/usr/bin/env python3
"""Makes app/icons/<px>.png from the big pictures in tools/icon_src/ (DESIGN.md 13).

One sheet per size: every picture in a square cell of <px>, 8 in a row, in the order of NAMES
(the same list as in js/icons.js). Each is reduced once from the source, never from another
size. 256 is for the drinks only: they are also seen close up.
    python3 app/tools/icon_sheets.py
"""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE / "icon_src", HERE.parent / "icons"
NAMES = """drink_espresso drink_latte drink_cappuccino drink_mocha drink_coldbrew drink_pecha
need_food need_bath need_sleep need_play need_evolve berry_oran berry_sitrus berry_pecha berry_green candy
sign_heart sign_energy sign_star sign_coin sign_yes sign_no sign_back
app_explore app_cafe app_pasture app_battle app_mart app_bag app_nest app_pokedex app_items app_train app_stats app_toy app_scenes app_settings""".split()
COLS, CROP = 8, (24, 24, 488, 488)  # the art fills 32..480 of 512

for px in (32, 64, 144, 256):
    names = [n for n in NAMES if px < 256 or n.startswith("drink")]
    sheet = Image.new("RGBA", (COLS * px, -(-len(names) // COLS) * px))
    for i, n in enumerate(names):
        im = Image.open(SRC / f"{n}.png").convert("RGBA").resize((px, px), Image.Resampling.BOX if px < 64 else Image.Resampling.LANCZOS, CROP)
        sheet.paste(im, (i % COLS * px, i // COLS * px))
    OUT.mkdir(exist_ok=True)
    sheet.save(OUT / f"{px}.png", optimize=True)
    print(px, sheet.size, (OUT / f"{px}.png").stat().st_size)
