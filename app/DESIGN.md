# TamaPoke: Game Design

Living document for the web app (and, later, the ESP32 firmware fork).
Every item is marked **APPROVED**, **PROVISIONAL** (implemented for now, but the rule
itself is not decided), **PROPOSED** (an idea, not approved, not built) or **UNDECIDED**.
Gameplay mechanics that are not approved are not finalized here.

The earlier Mon-Mon project (github.com/Jedigo/Mon-Mon-Vpet) is a source of
inspiration only. Its mechanics are not requirements.

---

## 1. Vision (APPROVED)

A virtual pet, not a traditional Pokémon RPG. It blends:

| Influence | What we take from it |
|---|---|
| Digimon V-Pet | automatic battles, training, care, creature development |
| Pokémon Mystery Dungeon | visual style (PMD sprites), environments, exploration, discovery |
| Neko Atsume | autonomous creatures, social interactions, living environments |
| Pokéwalker | short sessions, expeditions, encounters, collection |

It should support quick check-ins through the day as well as longer play sessions with meaningful things to do.

### Development principles
- Every reported bug gets an automated regression test. Reset, updates and offline start are
  tested in a real browser (`app/test/browser.test.mjs`).
- Approachable and relaxing; avoid needless micromanagement and feature bloat.
- Individual Pokémon matter.
- Systems are modular and data-driven where practical (undecided rules live in `js/rules.js`).
- Existing saves always keep working, and no pet is ever deleted by a migration.
- Keep the ESP32 hardware's limits in mind without unnecessarily restricting the web version.

## 2. Current implementation (preserved)

Installable PWA, offline play, saves on the device, automatic updates. A top-down
living habitat with autonomous movement and chatter, care buttons around the tapped pet, need
alerts, 8 scenes, day/night lighting, the Pokédex, training,
stat cards, evolution and the nest. The game rules come from the TamaPoke firmware
(`pet.cpp`) unless changed below.

## 3. Pokémon capacity (APPROVED, implemented)

- **Habitat (active):** up to 3. Only these appear and roam in the world.
- **Reserve:** up to 3, off-screen.
- **Owned total:** up to 6.
- Pets can be moved and swapped between the groups on the **Team** screen
  (Apps → Team): tap a Pokémon, then tap a slot in the other row.
  - The habitat always keeps at least one pet.
  - A pet can't be moved while it is evolving, in a goodbye sequence, or waiting for its starter pick.
- Nest eggs go to the habitat if there is room, otherwise to reserve.
- Numbers are in `RULES.maxActive` / `RULES.maxReserve`.

### Reserve behavior (UNDECIDED, PROVISIONAL)
Configurable in `RULES.reserveMode`, with the code isolated in `js/reserve.js`:

| Mode | Behavior | Status |
|---|---|---|
| `stasis` | time stops for the pet: no aging, needs frozen, no care needed. It resumes exactly where it left off. | **temporary default** |
| `rest` | energy recovers (+1/min), other needs hold steady, no mess or care mistakes, wakes up. Aging is off by default (`reserveRest.ages`). | available for playtesting with `?reserve=rest` |

Either way, a pet moved into the habitat starts its normal clock fresh. Time spent in
reserve is never applied as missed care.

### Save migration (implemented)
- Save versions: v1 (single pet) → v2 (up to 4 pets, all in the habitat) → **v3** (habitat + reserve).
- A v2 save with 4 pets keeps 3 in the habitat and moves the newest extra to reserve.
  Pets that are busy on screen (starter pick, release) stay in the habitat.
- A one-time message reports what moved.
- If the rules ever shrink, extra pets are kept, never deleted. The nest simply stays closed until there is room.

## 3b. Focused companion and pasture (direction APPROVED 2026-12-13, NOT BUILT)

Replaces the 3 + 3 split above. The implementation and the save upgrade must be presented
and approved before they are published.

- One companion in the main habitat; everyone else lives in a shared pasture, up to six if the
  companion joins them. Six owned in total. Switching is free, with no cooldown.
- Swiping sideways goes between habitat and pasture. The Pokédex moves to Apps only.
- Shared care: a feeding station refilled now and then, a pond, sleep and play on their own.
  Pasture pets age, get no XP or training points, and are always safe.
- Not in this milestone: decoration, passive training equipment, personalities, friendships,
  currency, items.
- UNDECIDED: food capacity and refill rhythm, what an empty feeder does, where eggs live.
- The pet tapped last is saved (`lastUid`), so the upgrade can make it the companion.

## 4. Life cycle: no mandatory endings (APPROVED, implemented)

- Pokémon can stay with the player indefinitely. Nothing leaves because of age or stage.
- Evolution is not required for maturity (some Pokémon can't evolve).
- Firmware endings that are now **switched off** (`rules.js`):
  - **Farewell** (offered to a final-form pet after 3 days): `farewellEnding: false`.
  - **Runaway** (after 60 min of total neglect): `runawayEnding: false`.
    Neglect still costs care mistakes and bond.
  - A save caught in the middle of either sequence has it cancelled on load.
- The firmware's farewell bonus to the next egg (better shiny/rarity odds) is now
  unreachable. It is left in the code, inert, until retirement rewards are decided.

### Release (existing feature, PENDING REVIEW)
Holding a selected pet for 3 s → confirm → it leaves for good. It is kept for now as
the only way to free a slot, and it is behind `RULES.allowRelease`. It is irreversible,
so it needs a decision: keep it as-is, hide it, or fold it into retirement.

### Voluntary retirement (APPROVED in principle, NOT BUILT)
Players will be able to retire eligible Pokémon to make room for new generations.
Irreversible retirement stays disabled until its **eligibility, confirmation flow
and rewards** are approved.

PROPOSED rewards (not approved): unlocking egg groups, inherited traits, habitat or
expedition unlocks, commemorative decorations, a legacy journal.

## 5. Battles (APPROVED, implemented)

- Automatic 1v1. The player is the trainer, with no move selection during combat.
- Outcome = species + level + training + care condition + randomness.
- Not approved: movesets, type advantages, special abilities, team battles.
- Engine: `js/battle.js` (pure logic: the fight is resolved first, then animated).
  Numbers: `RULES.battle`.
- **Turn order and speed:** the faster side acts first, dodges more and gets a few extra
  turns. Extra turns are APPROVED FOR TESTING (`extraTurns`, 0 = strictly alternating).
- **Damage:** `(4 + 0.4 x level) x ATK/DEF`, +-20%, 10% chance of a x1.5 critical hit,
  at most 40% of max HP per hit. Each side also has a good or bad day (+-12%).
- **Care:** needs and bond move ATK, DEF and SPE by up to +-15%.
- **Energy (unchanged):** a battle costs 15 and needs at least 20. No rest timer.
- **Rewards:** XP (§5b). Win: bond +3, joy +10. Loss: bond +1, joy -5. Either way food -10.
  Battles no longer give training points: those are limited, so only the player spends them.
- **Balance goal:** no build that beats everything. Builds may have good and bad matchups.

### Challenge ladder (APPROVED as a TEMPORARY testing ground)
- 30 stages, a boss every 5th, a legendary last. Unlocks are shared by all pets and stay
  when a pet leaves. Beaten stages can be replayed.
- Each pet records the stages it has beaten itself (from save v4 on).
- Wild level = `1 + 99 x ((stage-1)/29)^1.6`, so early steps are small. Wilds start at 80%
  strength (full from stage 8) and get even training after stage 8, up to 20 points per stat.
- Simulated win rate at equal level and training: about 85% on stage 1, 75-95% in the middle,
  25-35% on the last four stages. Care condition is not included. Provisional until playtested.

## 5b. Growth and training (APPROVED 2026-12-12; numbers are first playtest values)

Code: `js/growth.js`. Numbers: `RULES.growth`, `RULES.training`.

- Level and age are independent. Pets start at level 1, the maximum is 100, levels are never lost.
- XP comes only from battles and finished training sessions. Care, feeding, petting and
  play give none. No daily caps or cooldowns.
- XP to the next level: `20 + 5L + 0.03L^2`. Win: `20 + 3 x wild level`. Loss: 40% of a win.
  Training: `12 + 2 x level`, for any rating.
- Stats: HP, Attack, Defense, Speed. `floor(2 x base x level / 100) + 5` (HP: `+ level + 10`).
- No individual differences: same species, level and training = same stats.
- Training: 100 points per pet for life, at most 50 per stat. Poor 2, Good 4, Excellent 6
  (doubled 2026-12-13 because sessions felt unrewarding; caps, XP and points already earned are unchanged).
  Points past a cap are not awarded and never moved. Training at capacity still gives XP.
- A session costs 10 energy, paid at the start, so abandoned sessions lose the energy and give nothing.
- Retraining: approved in principle, NOT BUILT.

### Training formula: linear (compared 2026-12-12, `node app/tools/balance.mjs scaling`)
`stat x (1 + points/75)`: 25 points = +33%, so an even build is 25% of the final stat.

| | linear (used) | compounding |
|---|---|---|
| 50 points | x1.67 | x1.78 |
| a lower natural stat at 50 points beats a higher one at 25 | 43% of species pairs | 54% |
| average win rate of the builds at Lv100 | 42-58% | 43-57% |

Balance is equal, and linear keeps species differences better. `scaling` switches between them.

### Pace
Each pet records its battles, sessions, time and taps, plus a snapshot at levels 16, 36, 50
and 100 (`act`, `marks`; shown on the stat card). Estimates: `node app/tools/balance.mjs pace`.
Concern to watch: about 20 activities per pet per day may be repetitive with three pets.

### Training activities (`js/minigames.js` rules, `js/trainui.js` drawing)
- **Power Strike (Attack): implemented.** Six strikes; a marker sweeps over a bar, 7% faster
  each time. Yellow = perfect (3), green = good (2), else 0. Score: 40% Good, 75% Excellent.
  About 10-15 s. The exercise pauses while the app is in the background. X = stop, no reward.
- **Obstacle Course (Speed): implemented.** Ten hurdles scroll in, getting faster; tap to jump.
  Two shapes (tall fence, long log) and a short landing pause, so jumps must be timed.
  60% cleared Good, 85% Excellent.
- **Guard Practice (Defense): implemented.** Twelve balls from the left, top or right; tap that
  side as the ball arrives. A wrong or early guard leaves the pet open. 50% / 85%.
- **Endurance (HP): implemented.** Tap on the beat, 16 beats, faster in the second half. Extra
  taps cost points. 50% / 80%.
- Apps > Train, or the stat card, opens a menu to pick the exercise and the pet.
- Training gives no joy (decided 2026-12-12).

### Evolution (APPROVED)
- Level is the only condition. Always optional and started by the player; after "Keep form"
  it stays available on the stat card's progress page.
- Keeps level, XP, training, records and identity.
- **PLACEHOLDERS:** these evolve by stone or trade in the traditional games and use a stand-in level
  until those systems exist (`RULES.evolution`, national numbers):
  stones 25, 30, 33, 35, 37, 39, 44, 58, 61, 70, 90, 102, 120, 133; trades 64, 67, 75, 93.
  The branch picked for 133 (an undiscovered one first) is also a placeholder.

## 5e. Random eggs (APPROVED 2026-12-12, implemented)
- A random egg is never from an evolution family the player owns any member of, branches
  included: habitat, reserve and unhatched eggs count. The family returns once its last
  member is gone. Random eggs only: other ways to get pets may have different rules later.
- Species that are gone can come back, whatever the collection says. 75% of eggs favor lines not
  fully discovered (APPROVED for playtesting, `RULES.eggs.preferNew`); the rest can be anything.
- Existing duplicates and relatives stay, and evolving is never blocked.

## 5c. Save upgrade v3 -> v4 (APPROVED 2026-12-12, implemented)

Code: `js/migrate.js`. v4 is stored under a new key (`tp.save4`); the v3 save (`tp.world`)
is never written again and stays as a backup, except that "Reset game" erases everything.

- Level = the higher of what past battles and training earned and what the current form
  needs; never above the old level or 100.
- Old training / 4 (at most 25 per stat), HP starts at 0.
- Identity, forms, age, bond, medals, records, places, collection, unlocks and duplicates stay.
- The old level, training and hidden potential are kept in each pet's `legacy`.
- A one-time message lists old and new levels.

## 5d. Joy and play (APPROVED 2026-12-12, implemented; numbers are playtest values)

The old ball keep-up minigame is removed. Joy comes from being with the pets and watching
them, never from a skill game. Nothing here gives XP or training points.
Code: `js/play.js`. Numbers: `RULES.joy`.

- **Petting:** stroke or tap a pet. It always reacts (hearts, happy pose); joy +10 counts
  once per 30 s, so repeated tapping is never needed.
- **Toy:** the ball button around the pet (§5f), or Apps > Toy. The pet chases and bats the ball
  by itself for about 15 s: joy +24 in total. Always available, costs nothing.
- **Social play:** now and then one active pet walks up to another and they hop or play chase:
  joy +6 each, then both rest 10-20 min. Only while the app is open on the habitat. Pets that
  are asleep, hungry, dirty or tired (below 25) don't take part. Simulated with three pets: it
  returns about 27% of the joy lost.
- NOT approved: toy inventory, shop, decorations, personalities, favorite toys.
- FUTURE (not built): social play while the player is away, as part of the autonomous
  behavior system.

## 5f. Care buttons (APPROVED 2026-12-12, implemented)

They replace the old care panel, which covered the bottom third of the habitat.
Code: `js/radial.js` (placement), `drawCare` / `careTap` in `js/main.js`.

- Tap a pet: its name and four round buttons (food, ball, sleep, bath) open around it.
- The ring on each button is the need it fills: hunger, joy, energy, cleanliness.
- Food swaps the buttons for the three berries and the candy, in the same spots.
- The foods stay open so several can be given in a row: one tap, one snack.
- They close after another choice, on a tap on the ground, or 10 s after the last tap. The pet stands still
  meanwhile; a game it was in waits. Near an edge the group slides inward.
- Evolve and goodbye prompts sit at the bottom of the screen while the buttons are open.
- The other screens open on the last pet tapped, also after its buttons have closed.

## 5g. Energy (APPROVED 2026-12-13, implemented)

Numbers: `RULES.energy`. Energy is mostly for battles (15, needs 20) and training (10).

- Awake: -1 every 3 minutes, app open or closed. It stops at 15 while the app is closed.
- Overweight (weight above 50): -2 every 3 minutes, only while the app is open, as before
  (PROVISIONAL). A small weight mark sits by the pet, explained when its buttons are open.
- Asleep: +6 per minute.

## 5h. Sleeping and waking on their own (APPROVED 2026-12-13, implemented)

Numbers: `RULES.sleep` (first playtest values). Code: `autoSleep` in `js/pet.js`, the same
rule minute by minute with the app open or closed.

- At 15 energy or less, a pet dozes off after 3 quiet minutes. It gets up at 90.
- Never in the middle of training, a battle, a game, a bath or with its care buttons open.
- The sleep button still works and its choice holds: woken pets stay up for at least 30
  minutes, pets put to bed stay there for at least 20, even if they are already rested.
- Untouched, that is about 4 hours awake and 13 minutes asleep. A pet put to bed before closing
  the app no longer sleeps until the player returns, so its food and the rest drop as when awake.
- Reserve pets stay paused.

## 6. Living habitat (FUTURE, needs design)

PROPOSED: personalities and quirks, autonomous sleeping and resting, friendships and
social interactions, environmental preferences, food placed in the habitat, toys and
decorations, independent play and training.
Principle: autonomous behavior should reflect real needs, personality or environment
rather than pure randomness.

Today, chatter lines are chosen from the pet's needs, and movement is random wandering.

## 7. Expeditions (FUTURE, needs design)

PROPOSED: sending a pet or small group away on timed trips, an event journal, item
and resource finds, wild encounters, battles, souvenirs and collection entries,
unlockable destinations.

## 8. Roadmap (PROVISIONAL)

1. Living habitat: ✅ existing
2. Capacity and foundational life-cycle changes: ✅ done
3. Automatic battles: ✅ first version
4. Growth, training and evolution: ✅ **milestone complete (2026-12-12), in phone playtesting**. Only bug fixes and approved balance changes until that is done. Built: data model, save upgrade, stats screens, evolution, joy and play, the four training activities, egg duplicates, first balance
5. Care, autonomous behavior and personalities
6. Expeditions and exploration
7. Economy, items and habitat customization
8. Catching, collection and legacy progression
9. ESP32 device integration

The earlier economy-first plan is superseded.

## 9. Open questions


1. Reserve: stasis or rest? If rest, should reserve pets age?
2. Release: keep, hide, or replace with retirement?
3. Retirement eligibility, confirmation flow and rewards.
4. The nest (a free egg every 12 h) is a placeholder egg source. Should it stay until catching or economy arrives?
5. Should reserve pets keep counting toward the daily care streak? (Today the streak is player-wide and driven by care in the habitat.)
6. Battle tuning after playtesting: ladder difficulty, XP rewards, number of daily activities.
