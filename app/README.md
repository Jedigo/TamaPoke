# TamaPoke web app

A browser/phone port of the TamaPoke firmware. It uses the same rules, screens, gestures and sprites, with no build step.

```bash
node app/serve.mjs          # http://localhost:8466 (also prints your LAN address)
```

For testing, add `?speed=60` to the URL (1 game minute per real second) and/or `?hour=13` to fix the time of day. In the browser console, `__tp` gives access to the game state.

**Test version:** `test.html` is the same game with its own save and clock and a panel of buttons (levels, needs, any Pokemon, equipment, expeditions, money, skipping time). It never reads or changes the real game's save. Its files: `js/testboot.js` (separate storage and clock), `js/testtools.js` (what the buttons do), `js/testlab.js` (the page).

**Animation Studio:** `studio.html` (linked from the test version) shows every native animation of every species and assigns them to activities, for all species or one. Export the result and run `node tools/apply_anims.mjs anims.json` to publish it. See DESIGN.md §9f. Its files: `js/studio.js` (page), `js/studioscene.js` (the preview as in the game), `js/studiodata.js` (draft), `js/anims.js` (activities and rules), `js/hands.js` (the game's side), `js/native.js` (sprites).

Game design (what is approved, provisional or proposed): [DESIGN.md](DESIGN.md).


## Tests and balance

```bash
node --test app/test/*.test.mjs     # all rules, plus reset/update/offline in a real browser
                                    # (browser.test.mjs needs Chrome, else it is skipped)
node app/tools/balance.mjs          # balance simulations (scaling, speed, matrix, pace, ladder)
```

## Files

| File | Ported from |
|---|---|
| `js/pet.js` | `pet.cpp` / `pet.h`: game logic, close to line-for-line, split into a shared `Player` and per-pet `Pet` |
| `js/game.js` | new: the save (player, pets, companion, pasture), the nest, upgrading old saves |
| `js/rules.js` | new: rules that are still being decided (capacity, pasture, sleep, endings, release) |
| `js/growth.js` | new: XP, levels, stats and training points (pure functions) |
| `js/migrate.js` | new: upgrade from age-based levels (save v3) to XP levels (v4) |
| `js/battle.js` | new: automatic battles and the challenge ladder |
| `js/play.js` | new: toys and pets playing together |
| `js/radial.js` | new: where the care buttons go around a tapped pet |
| `js/minigames.js`, `js/trainui.js` | new: training exercises (rules, drawing) |
| `js/pasture.js` | new: what a minute does to the pasture pets (app open or closed) |
| `js/items.js` | new: item definitions and the shared bag |
| `js/areas.js`, `js/explore.js` | new: the areas of an expedition (data) and its rules: trips, bushes, what a minute does |
| `js/trek.js`, `js/areaart.js` | new: the companion exploring on screen, and how the areas look |
| `js/wild.js` | new: the wild Pokemon of the areas: who comes and goes, wild fights with lasting HP, berries |
| `js/yardlife.js` | new: pasture pets walking to the feeder and the pond on screen |
| `js/main.js` | `TamaPoke.ino` screens, rebuilt around a top-down world: pets roam, tap one to care for it, an apps grid |
| `js/scenes.js` | new: 8 top-down scenes drawn in code, day/night lighting, where pets can walk |
| `js/gfx.js` | canvas drawing helpers |
| `js/sprites.js` | `sdmon.cpp`: reads the TPK2 / TPTH sprite files directly |
| `js/audio.js` | `audio.cpp`: same square-wave notes |
| `js/data.js` | **generated**: `node app/tools/gen_data.mjs` (from `dex.h`, `species.h`, `i18n.*`) |
| `mons/` | symlink to `tools/sdcard/mons` (the sprite set: `pNNN.bin` habitat sprites from `tools/pack_pmd.py`, `bNNN.bin` right-facing battle sprites from `tools/pack_battle.py`, `wNNN.bin` walking toward and away from the camera from `tools/pack_walk.py`) |

## Differences from the firmware

- Saves to `localStorage` instead of NVS.
- When the app is closed or in the background, missed time uses the firmware's offline-progression rules (needs bottom out at 15, no slip-ups).
- The phone supplies the clock, so swiping down opens settings (sound, reset) instead of the set-time screen.
- Renaming uses the phone's keyboard.
- Only English for now.
- Desktop: the arrow keys act as swipes.

## Installing on a phone

To install it as an app, a browser needs **HTTPS** (or localhost). Over plain HTTP on your LAN the game runs in the browser but can't be installed or work offline. Host the `app/` folder on any HTTPS static host, then use "Add to Home Screen".

License: CC BY-NC-SA 4.0, like the upstream project. Sprites: PMD SpriteCollab (CC BY-NC). Pokémon © Nintendo/Game Freak. Personal, non-commercial use.

Types, special stats and move data (`js/types.js`) come from [PokeAPI](https://github.com/PokeAPI/pokeapi).
