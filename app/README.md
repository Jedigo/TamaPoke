# TamaPoke web app

A browser/phone port of the TamaPoke firmware. It uses the same rules, screens, gestures and sprites, with no build step.

```bash
node app/serve.mjs          # http://localhost:8466 (also prints your LAN address)
```

Add `?speed=60` to the URL for testing (1 game minute per real second).

## Files

| File | Ported from |
|---|---|
| `js/pet.js` | `pet.cpp` / `pet.h`: game logic, close to line-for-line |
| `js/main.js` | `TamaPoke.ino`: rendering, gestures, minigame, training bag, stat card, Pokédex |
| `js/sprites.js` | `sdmon.cpp`: reads the TPK2 / TPTH sprite files directly |
| `js/audio.js` | `audio.cpp`: same square-wave notes |
| `js/data.js` | **generated**: `node app/tools/gen_data.mjs` (from `dex.h`, `species.h`, `i18n.*`) |
| `mons/` | symlink to `tools/sdcard/mons` (the sprite set) |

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
