# Credits

TamaPoke is a **non-commercial, personal-use** project. It does not sell or
commercially redistribute any copyrighted material. Pokémon and all related
names, designs and characters are trademarks and © of **Nintendo / Game Freak /
The Pokémon Company**.

This project is not affiliated with or endorsed by any of those companies.

## Sprites and data

| Resource | Source | Use in the project |
|---|---|---|
| **All sprites** (idle, walk, sleep, eat, hurt, attack…) | [PMD Sprite Collaboration (PMDCollab/SpriteCollab)](https://github.com/PMDCollab/SpriteCollab) | Mystery-Dungeon-style animated sprites used everywhere: main screen, stat card, minigame, and the Pokédex grid + detail view |
| **Emotion portraits** (40×40, up to 16 emotions per species, normal and shiny) | [PMD Sprite Collaboration (PMDCollab/SpriteCollab)](https://github.com/PMDCollab/SpriteCollab), `portrait/` | Web app: what a Pokémon feels, shown in a small bubble and on the cards of wild Pokémon. Unchanged pixel art, repacked by `tools/pack_portraits.py` |
| **Habitat equipment and berry feeder** (`app/gear/`, `app/tools/gear_src/`) | Original artwork made for TamaPoke, with AI assistance | Web app: the equipment, the shop and the pasture's feeder |
| **Gen 1 base stats** | [PokéAPI](https://pokeapi.co) | Real ATK/DEF/SPD/HP for each species |

The **SpriteCollab** sprites are the work of its community of artists under their
own terms (Creative Commons Attribution-NonCommercial 4.0). Per-species/per-author
credit is in the original repository's
[tracker.json](https://github.com/PMDCollab/SpriteCollab/blob/master/tracker.json).
Huge thanks to that whole community for an enormous amount of work.

The authors of the animation sprites, per Pokédex number, are listed in
[`app/sprite-credits.txt`](app/sprite-credits.txt), generated and published the same way.

The **emotion portraits** come from the same collection under the same licence
(CC BY-NC 4.0). Their authors, per Pokédex number, are listed in
[`app/portrait-credits.txt`](app/portrait-credits.txt), which is generated from the
upstream credits files and is published together with the web app. No portrait was
edited, recoloured or generated: a species without a given emotion simply doesn't show it.

> **Important if you reuse this repo:** the packaged sprite files
> (`tools/sdcard/mons/*.bin`) are derived from the sources above. Don't
> redistribute them commercially. If you publish the project, the clean approach
> is to distribute **only the code and scripts**, and have each user download and
> package the sprites from the original sources with `tools/pack_*.py` (or the web
> installer).

## Software / hardware

| Component | Author / source |
|---|---|
| GFX Library for Arduino | [moononournation](https://github.com/moononournation/Arduino_GFX) |
| SensorLib (CST9217 touch, PCF85063 RTC) | [Lewis He / lewisxhe](https://github.com/lewisxhe/SensorLib) |
| XPowersLib (AXP2101 PMU) | [Lewis He / lewisxhe](https://github.com/lewisxhe/XPowersLib) |
| U8g2 (CJK font data only) | [olikraus](https://github.com/olikraus/u8g2) |
| Board and pinout | [Waveshare ESP32-S3-Touch-AMOLED-1.75](https://www.waveshare.com/wiki/ESP32-S3-Touch-AMOLED-1.75) |
| Web installer | [ESP Web Tools](https://esphome.github.io/esp-web-tools/) (Nabu Casa) |

TamaPoke's own code (firmware and tools) is original work.
