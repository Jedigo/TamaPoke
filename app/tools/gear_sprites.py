#!/usr/bin/env python3
"""Makes app/gear/*.png from the drawn equipment sprites in tools/gear_src/ (DESIGN.md 10).

Most are copied as they are. Two are prepared:
- the punching bag is split in two layers, so the bag swings and its stand doesn't
- the feeder becomes a strip of 7 pictures, from empty to full
    python3 app/tools/gear_sprites.py
"""
from pathlib import Path
from shutil import copyfile

from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE / "gear_src", HERE.parent / "gear"
SAME = {"toy_ball": "ball", "plush_doll": "doll", "music_box": "music", "training_dummy": "dummy",
        "obstacle_course": "course", "exercise_mat": "mat", "resting_cushion": "cushion", "water_basin": "basin"}
LEVELS = 7  # feeder pictures, empty .. full (gearart.js FEEDER_LEVELS)


def bag():
    im = Image.open(SRC / "punching_bag.png").convert("RGBA")
    stand, swing = im.copy(), Image.new("RGBA", im.size)
    for y in range(6, 26):  # under the beam, above the shadow on the ground
        for x in range(14, 22):
            swing.putpixel((x, y), im.getpixel((x, y)))
            stand.putpixel((x, y), (0, 0, 0, 0))
    stand.save(OUT / "bag.png")
    swing.save(OUT / "bag_swing.png")


def feeder():
    im = Image.open(SRC / "berry_feeder.png").convert("RGBA")
    # the three heaps, row by row: {y: (first x, last x)}
    heaps = [
        {1: (8, 18), 2: (9, 18), 3: (12, 17), 4: (8, 18), 5: (10, 18), 6: (10, 18), 7: (12, 15)},
        {7: (5, 8), 8: (6, 10), 9: (5, 11), 10: (5, 12), 11: (5, 12), 12: (6, 12), 13: (7, 12), 14: (9, 11)},
        {7: (19, 21), 8: (17, 21), 9: (16, 22), 10: (15, 22), 11: (16, 22), 12: (16, 21), 13: (16, 20), 14: (17, 18)},
    ]
    rim, inside, deep = (226, 168, 104, 255), (110, 66, 40, 255), (84, 48, 32, 255)
    strip = Image.new("RGBA", (im.width * LEVELS, im.height))
    for level in range(LEVELS):
        pic = im.copy()
        for side, heap in zip((range(6, 22), range(14), range(14, 28)), heaps):
            rows = sorted(heap)
            for i, y in enumerate(rows[: round(len(rows) * (1 - level / (LEVELS - 1)))]):
                for x in side:  # berries and leaves reaching past their heap
                    r, g, b, a = pic.getpixel((x, y))
                    if a and (b > g or (g >= r and heap is heaps[0])):
                        pic.putpixel((x, y), (0, 0, 0, 0) if y < 3 else deep)
                for x in range(heap[y][0], heap[y][1] + 1):
                    # behind the red heap: the open air, then the bowl's far rim
                    pic.putpixel((x, y), (0, 0, 0, 0) if y < 3 else rim if y == 3 else deep if i < 2 or y == 4 else inside)
        if level < LEVELS - 1:  # the leaves at the back go with the first berries
            for y in range(3):
                for x in range(19, 23):
                    r, g, b, a = pic.getpixel((x, y))
                    if a and g >= r:
                        pic.putpixel((x, y), (0, 0, 0, 0) if y < 2 else rim)
        strip.paste(pic, (im.width * level, 0))
    strip.save(OUT / "feeder.png")


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for src, name in SAME.items():
        copyfile(SRC / f"{src}.png", OUT / f"{name}.png")
    bag()
    feeder()
