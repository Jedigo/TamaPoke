#!/usr/bin/env python3
"""Makes app/gear/<k>/*.png from the big equipment pictures in tools/gear_src/ (DESIGN.md 10).

Each picture is made in several sizes, each reduced once from the source: k screen px per unit
of the piece's size (SIZE, the same numbers as in js/gearart.js). 2 and 3 are the pasture and
the habitat on a 466 px screen; 5 and 8 are the same two on a phone. Three are prepared:
- the punching bag is split in two layers, so the bag swings and its stand doesn't
- the ball is also made round and without its shadow, so it can roll (js/gearart.js)
- the feeder becomes a strip of 7 pictures, from empty to full: berry by berry
    python3 app/tools/gear_sprites.py
"""
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
SRC, OUT = HERE / "gear_src", HERE.parent / "gear"
SCALES = (2, 3, 5, 8)
SIZE = {"ball": (14, 15), "doll": (22, 22), "music": (24, 26), "bag": (24, 31), "dummy": (25, 30),
        "course": (34, 27), "mat": (31, 17), "cushion": (31, 23), "basin": (29, 22), "feeder": (28, 23)}
FILE = {"ball": "toy_ball", "doll": "plush_doll", "music": "music_box", "bag": "punching_bag", "dummy": "training_dummy",
        "course": "obstacle_course", "mat": "exercise_mat", "cushion": "resting_cushion", "basin": "water_basin", "feeder": "berry_feeder"}
LEVELS = 7  # feeder pictures, empty .. full (gearart.js FEEDER_LEVELS)


def source(name):
    return Image.open(SRC / f"{FILE[name]}.png").convert("RGBA")


def sized(im, name, k):
    """the picture in its box of SIZE * k px, with one unit free around it"""
    w, h = SIZE[name]
    f = min((w - 2) * k / im.width, (h - 2) * k / im.height)
    small = im.convert("RGBa").resize((round(im.width * f), round(im.height * f)), Image.Resampling.BOX).convert("RGBA")
    box = Image.new("RGBA", (w * k, h * k))
    box.paste(small, (k, k))
    return box


def bag():
    """the stand, and the bag with its rings (a bit of the rope is in both: no gap between them)"""
    im = source("bag")
    stand, swing = im.copy(), Image.new("RGBA", im.size)
    for y in range(76, 421):
        for x in range(212, 362):
            if y < 92 and not 262 <= x <= 308 or x < 240 and y < 130:
                continue  # the beam and its brace
            p = im.getpixel((x, y))
            if y >= 416 and max(p[:3]) - min(p[:3]) < 30 and p[0] > 95:
                continue  # its shadow stays on the ground
            swing.putpixel((x, y), p)
            if y >= 92:
                stand.putpixel((x, y), (0, 0, 0, 0))
    return stand, swing


def rolling(k):
    """the ball alone, 12 units across, its middle at (7, 7)"""
    im = source("ball")
    for y in range(130, im.height):
        for x in range(im.width):
            r, g, b, a = im.getpixel((x, y))
            if a < 200 or g > 80 and max(r, g, b) - min(r, g, b) < 40:
                im.putpixel((x, y), (0, 0, 0, 0))
    ball = im.crop(im.getbbox()).convert("RGBa").resize((12 * k, 12 * k), Image.Resampling.BOX).convert("RGBA")
    box = Image.new("RGBA", (14 * k, 15 * k))
    box.paste(ball, (k, k))
    return box


# the berries, in the order they are eaten, by the pictures they are gone from (6 = full)
BERRIES = [("red", 195, 40, 5), ("blue", 107, 115, 5), ("purple", 318, 112, 4), ("red", 152, 65, 4),
           ("blue", 62, 137, 3), ("purple", 255, 122, 3), ("red", 247, 63, 2), ("blue", 145, 135, 2), ("purple", 297, 158, 2),
           ("blue", 102, 160, 1), ("red", 200, 88, 1), ("blue", 145, 182, 0), ("purple", 240, 172, 0)]
CELL = 8.12  # one drawn pixel of the source


def heap(x, y, p):
    r, g, b, a = p
    if 200 <= x <= 283 and y < 49 and not (r > 2.3 * g and r > 90):
        return "leaf"
    if 47 <= x <= 113 and 64 <= y <= 109 and not (y < 75 and x < 58) and not b > r + 8:
        return "leaf"
    if a < 128 or y > 206:
        return None
    if x < 190 and y > 85 and b > r + 4:
        return "blue"
    if x > 200 and y > 80 and b > g + 6 and r < 215:
        return "purple"
    return "red" if 118 < x < 285 and y < 106 and (r > 2.15 * g or r > 190) and g - b < 26 else None


def feeder():
    im = source("feeder")
    W, H = im.size
    what = {(x, y): h for y in range(H) for x in range(W) if (h := heap(x, y, im.getpixel((x, y))))}
    for (x, y), h in list(what.items()):  # the soft edge around each heap goes with it
        for dx in (-2, -1, 0, 1, 2):
            for dy in (-2, -1, 0, 1, 2):
                if not (0 <= x + dx < W and 0 <= y + dy < H):
                    continue
                r, g, b, a = im.getpixel((x + dx, y + dy))
                if a and not (r > 150 and g > 95 and g - b > 30):  # not the light wood
                    what.setdefault((x + dx, y + dy), h)

    def gone(x, y, h):  # from which picture down it is no longer there
        if h == "leaf":
            return 5
        return min((((x - bx) ** 2 + (y - by) ** 2), n) for kind, bx, by, n in BERRIES if kind == h)[1]

    def behind(x, y):
        if y < 49 and (W - 1 - x, y) not in what:
            return im.getpixel((W - 1 - x, y))  # the bowl is the same on both sides
        if y < 8:
            return (0, 0, 0, 0)
        if y < 16:
            return (80, 43, 23, 255)
        if y < 33:
            return (209, 144, 86, 255)
        y = int(y / CELL) * CELL  # the wood inside, in steps like the rest
        top = 33 if y < 108 and 118 < x < 285 else 84
        shade = 0.74 if y < top + 17 else 0.88 if y < top + 34 else 1
        return tuple(round(v * shade) for v in (118, 69, 38)) + (255,)

    pics = []
    for level in range(LEVELS):
        pic = im.copy()
        for (x, y), h in what.items():
            if level <= gone(x, y, h):
                pic.putpixel((x, y), behind(x, y))
        pics.append(pic)
    return pics


if __name__ == "__main__":
    stand, swing = bag()
    levels = feeder()
    for k in SCALES:
        to = OUT / str(k)
        to.mkdir(parents=True, exist_ok=True)
        for name in SIZE:
            if name == "feeder":
                w, h = SIZE[name]
                strip = Image.new("RGBA", (w * k * LEVELS, h * k))
                for i, pic in enumerate(levels):
                    strip.paste(sized(pic, name, k), (w * k * i, 0))
                strip.save(to / "feeder.png", optimize=True)
            else:
                sized(stand if name == "bag" else source(name), name, k).save(to / f"{name}.png", optimize=True)
        rolling(k).save(to / "ball_roll.png", optimize=True)
        sized(swing, "bag", k).save(to / "bag_swing.png", optimize=True)
