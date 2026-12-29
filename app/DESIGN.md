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
living habitat with autonomous movement and emotion bubbles (§8), care buttons around the tapped pet, need
alerts, 8 scenes, day/night lighting, the Pokédex, training,
stat cards, evolution and the nest. The game rules come from the TamaPoke firmware
(`pet.cpp`) unless changed below.

## 3. One companion and a shared pasture (APPROVED 2026-12-13, implemented)

Why: three active pets felt like a checklist. The aim is to enjoy raising one Pokémon while the
rest live together with almost no work. Replaces the old habitat of 3 + frozen reserve of 3.

- **Owned:** up to four, eggs included (`RULES.maxOwned`; six until 2026-12-25). A save with more
  keeps everyone. Since 2026-12-26 the others rest in the PC (§16).
- **Habitat:** one companion, or nobody. Care, training, battles and evolving are about the companion.
- **Pasture:** everyone else, up to all four. Switching is free and instant and changes nothing
  about the pets. Sideways swipes (or the button next to Apps) go between the two.
- Tap a pasture pet: name, STATS, MAKE COMPANION. Tap it again to pet it; stroking is for the
  habitat only, because it would get in the way of swiping.
- Without a companion, the habitat offers CHOOSE A COMPANION, and Stats, Train, Battle and Toy
  lead to the pasture with a hint.
- The Team screen is gone. The Pokédex is in Apps.
- Nest eggs always go to the pasture and hatch there with the usual rules. They never replace
  the companion. Exception: the starter egg of a new game, and the egg given when no pet is left
  at all, are in the habitat.
- Starters: Bulbasaur, Charmander, Squirtle or Pikachu. The nest's first free egg comes 12 hours
  after the starter was chosen, not at once (user request 2026-12-26; `RULES.nestHours`).

### Eating must be visible (user request 2026-12-13)
123 of the 151 species have no eating sprite. So for everyone, in the habitat and at the feeder,
the chosen food lies in front of the pet and disappears in four bites with crumbs; pets without
the sprite also bob down to it. 2.5 s; another snack starts it again.

### Shared care (first playtest values in `RULES.pasture`; code `js/pasture.js`)
- Hunger, hygiene and joy drop 1 every 6 minutes. Energy, sleep and age as everywhere.
- Feeder: 72 meals, about 3 days for four. They eat at 40 hunger; a meal gives 40. One tap on it
  fills it, free. The heap of food shows how much is left.
- Empty feeder: they nibble around; hunger never goes below 30. No alert.
- They wash in the pond at 40 hygiene: they wade in, stand up to the belly in the water and come out
  again (user, 2026-12-26); to drink they stay on the shore. No mess, no care mistakes, no XP, no training points.
- Joy does not go below 40, on screen or away (PROVISIONAL: the approved rule is for offline).
  A pet that arrives with less recovers 1 every 6 minutes if it has company (PROVISIONAL).
- The same rule runs minute by minute with the app open or closed. On screen they walk to the
  feeder and pond (`js/yardlife.js`); if one can't get there in 5 minutes it counts anyway.
- Now and then one goes for a drink: only for show.
- Filling the feeder counts for the daily streak, only if something was missing. The daily bond
  gift still goes to the first pet cared for directly.
- Not in this milestone: decoration, passive training equipment, personalities, friendships,
  currency, items.

### Care page (APPROVED 2026-12-13)
The second page of the stat card, for any hatched pet: food, joy, energy, hygiene, weight
(with the overweight note) and awake or asleep. Information only: no alerts, no duties.

### The companion's needs (`RULES.needs`)
- Hunger drops 1 per minute (was 2).
- App closed: food, joy and hygiene stop dropping at 30, 35 and 45, awake or asleep. Lower
  values stay as they are: it's a limit, not recovery.

### Save upgrade v4 -> v5 (`js/migrate.js`)
- New key `tp.save5`. The v4 save (`tp.save4`) is never written again and stays as a backup;
  only Reset erases it.
- Companion: the pet tapped last if it was in the habitat, else the first hatched one there.
- Every pet is copied as it is. Reserve pets were frozen: their clock starts at the upgrade.
- Tested with every mix of habitat and reserve sizes, and with a save made by the version before.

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
Since 2026-12-26 only in the PC (§16): HOLD TO RELEASE for 3 s → a question that names the pet, its species and
level → it leaves for good. Its slot and its egg family are free again. It is
no longer needed to make room, and it is behind `RULES.allowRelease`. It is irreversible,
so it needs a decision: keep it as-is, hide it, or fold it into retirement.

### Voluntary retirement (APPROVED in principle, NOT BUILT)
Players will be able to retire eligible Pokémon to make room for new generations.
Irreversible retirement stays disabled until its **eligibility, confirmation flow
and rewards** are approved.

PROPOSED rewards (not approved): unlocking egg groups, inherited traits, habitat or
expedition unlocks, commemorative decorations, a legacy journal.

## 5. Battles (APPROVED, implemented)

- Automatic 1v1. The player is the trainer, with no move selection during combat.
- Outcome = species + level + training + types + attacks + care condition + randomness.
- Types and automatic attacks: §5i. Not approved: choosing attacks or plans, cheering, status
  effects, opponent personalities, daily challengers, team battles.
- Engine: `js/battle.js` (pure logic: the fight is resolved first, then animated).
  Numbers: `RULES.battle`.
- **Turn order and speed:** the faster side acts first, dodges more and gets a few extra
  turns. Extra turns are APPROVED FOR TESTING (`extraTurns`, 0 = strictly alternating).
- **Damage:** `(3.4 + 0.34 x level) x attack power x ATK/DEF (or SP.ATK/SP.DEF) x type x same-type bonus`, +-20%, 10% chance of a x1.5 critical hit,
  at most 40% of max HP per hit. Each side also has a good or bad day (+-12%).
- **Care:** needs and bond move every attribute but HP by up to +-15%.
- **Energy (unchanged):** a battle costs 15 and needs at least 20. No rest timer.
- **Rewards:** XP (§5b). Win: bond +3, joy +10. Loss: bond +1, joy -5. Either way food -10.
  Battles no longer give training points: those are limited, so only the player spends them.
- **Balance goal:** no build that beats everything. Builds may have good and bad matchups.

### Challenge ladder (APPROVED as a TEMPORARY testing ground)
- 30 stages, a boss every 5th, a legendary last. Unlocks are shared by all pets and stay
  when a pet leaves. Beaten stages can be replayed.
- Each pet records the stages it has beaten itself (from save v4 on).
- Wild level = `1 + 49 x ((stage-1)/29)^1.6` (top level 50 since 2026-12-14; it was `1 + 99 x ...`),
  so early steps are small. Same 30 opponents, shared unlocks and records. A stage is met after the
  same share of the way to the top as before. Wilds start at 80% strength (full from stage 8) and
  get even training after stage 8, up to 20 points per stat.
- Simulated win rate at equal level and training (Combat V1): 83% on stage 1, 62% on 3, 57% and
  50% on 6 and 7, about 70-99% in the middle, 53% on 25, 45-54% on the last four. Care is not
  included. Provisional until playtested.
- `stageTune` eases single stages that were far harder than their neighbors: 3, 6, 7, 17, 20,
  25, 27, 28, 30, and since the top level is 50 also 10 and 14 (evolved opponents at levels 9 and 15,
  before the player's pet can evolve: 39% and 37% without it, 64% and 67% with it). Species and
  order of the opponents are unchanged. Stages 16-30 simulate within 7 points of what they were.

## 5b. Growth and training (APPROVED 2026-12-12; numbers are first playtest values)

Code: `js/growth.js`. Numbers: `RULES.growth`, `RULES.training`.

- Level and age are independent. Pets start at level 1, the maximum is 50 (APPROVED 2026-12-14; it
  was 100), levels are never lost.
- XP comes only from battles and finished training sessions. Care, feeding, petting and
  play give none. No daily caps or cooldowns.
- XP to the next level: `20 + 5L + 0.12L^2` (PROVISIONAL; `0.03L^2` before the top level came down:
  the first ten levels cost the same within 8 XP, level 49 costs 553 instead of 337; 11,956 XP in
  all, a third of the old 1-100 total). Win: `20 + 3 x wild level`. Loss: 40% of a win.
  Training: `12 + 2 x level`, for any rating.
- A wild Pokemon on an expedition gives what a ladder opponent of its level gives, in full up to
  5 levels below the pet, then `(wild level + 5) / pet level` of it, never under a quarter
  (`RULES.explore.wildXp`): no levelling up on the forest's weakest inhabitants.
- Attributes: HP, Attack, Defense, Special Attack, Special Defense, Speed, from the canonical base
  stats. Four trainings: Attack training also raises Special Attack, Defense training also Special
  Defense, with the same percentage. `floor(2 x base x level / 100) + 5` (HP: `+ level + 10`).
- No individual differences: same species, level and training = same stats.
- Training: 100 points per pet for life, at most 50 per stat. Poor 2, Good 4, Excellent 6
  (doubled 2026-12-13 because sessions felt unrewarding; caps, XP and points already earned are unchanged).
  Points past a cap are not awarded and never moved. Training at capacity still gives XP.
- A session costs 10 energy, paid at the start, so abandoned sessions lose the energy and give nothing.
- Retraining: approved in principle, NOT BUILT.

### Training formula: compound (linear until 2026-12-27; compared 2026-12-12, `node app/tools/balance.mjs scaling`)
`stat x (1 + points/75)`: 25 points = +33%, so an even build is 25% of the final stat.

| | linear (used) | compounding |
|---|---|---|
| 50 points | x1.67 | x1.78 |
| a lower natural stat at 50 points beats a higher one at 25 | 43% of species pairs | 54% |
| average win rate of the builds at Lv100 | 42-58% | 43-57% |

Balance is equal, and linear keeps species differences better. `scaling` switches between them.

**Compound since 2026-12-27 (user):** "otherwise everyone will just use the 25 spread". Simulated with Combat V2, a build with two stats
at 50 against 25 in each, random species on both sides: linear 43-50% wins, compound 48-53%. The best build was the even one for 23 of
50 species, now for 4. An even build is exactly as strong as before, so the ladder stays as hard. Known: against its own copy Attack +
Speed wins 62%. Tried and dropped: talents at 50 points (more critical hits, a shield, a heal, an extra first turn): up to 85%.
**Badges:** a stat at 50 gives a medal, only for show: heart HEALTHY, claws STRONG, shield TOUGH, bolt FAST (`badgesOf`, `badge` in
signs.js). On the first page of the stat card, the stats page, and the result of the training that reached it.

### Pace
Each pet records its battles, sessions, time and taps, plus a snapshot at levels 16, 36 and 50
(`act`, `marks`; shown on the stat card). Estimates: `node app/tools/balance.mjs pace`.

Simulated way to level 50 (PROVISIONAL targets: 6-8 weeks, 3-4 weeks, 1-2 weeks):

| Player | A day | Lv.16 | Lv.36 | Lv.50 |
|---|---|---|---|---|
| casual check-ins | 1 ladder fight, 1 session, 2 wild fights | day 7 | day 28 | day 53 (7.6 weeks) |
| regular play | 2 ladder fights, 3 sessions, 4 wild fights | day 4 | day 13 | day 24 (3.4 weeks) |
| very active | 5 ladder fights, 7 sessions, 10 wild fights | day 2 | day 6 | day 10 (1.4 weeks) |

About 210 activities in every case. Ladder fights are against an opponent of the pet's level, 70%
won; wild fights are in the forest area that fits best, 80% won. With only the forest (wild levels
1-15) expeditions add little XP after about level 25: later destinations will carry higher levels.

### Training activities (`js/minigames.js` rules, `js/trainui.js` drawing)
- **Power Strike (Attack): implemented.** Six strikes; a marker sweeps over a bar, 7% faster
  each time. Yellow = perfect (3), green = good (2), else 0. Score: 40% Good, 75% Excellent.
  About 10-15 s. The exercise pauses while the app is in the background. X = stop, no reward.
- **Obstacle Course (Speed): implemented.** Ten hurdles scroll in, getting faster; tap to jump (the native Hop,
  at the height the game works with).
  Two shapes (tall fence, long log) and a short landing pause, so jumps must be timed.
  60% cleared Good, 85% Excellent.
- **Guard Practice (Defense): implemented.** Twelve Pokeballs (the one of the capture scene, 36 px; user, 2026-12-27) from the left, top or right; tap that
  side as the ball arrives. A wrong or early guard leaves the pet open. 50% / 85%.
- **Chansey Snacks (HP): implemented** (user, 2026-12-27; replaces the tap-on-the-beat Endurance). Chansey tosses 15 foods onto six
  spots around the pet, a finger apart, where each lies still for 2.3 s, later 1.1 s. Tap the good ones (berries, one egg that counts
  double) to fill the heart; a yucky one (green wisps) takes 1.5 out and makes sick for a moment. Leaving food costs nothing.
  About 22 s. 50% / 90%. The rule is shown as a picture first (berry: yes, bone: no).
- Apps > Train, or the stat card, opens a menu to pick the companion's exercise.
- Training gives no joy (decided 2026-12-12).

### Evolution (APPROVED)
- Level is the only condition. Always optional and started by the player; after "Keep form"
  it stays available on the stat card's progress page.
- Canonical levels, except where one is above the top level: Dragonair evolves at 45 instead of 55
  (`RULES.evolution.levelOverrides`; PROVISIONAL). It is the only one; `evolveLevel()` in `js/growth.js`.
- Keeps level, XP, training, records and identity.
- The scene (approved 2026-12-28, `js/evolveui.js`, 9.2 s): light gathers, the two white shapes take turns, a flash, then the new
  Pokemon stands in the middle and roars twice, all of them. Background in its type's color. A tap ends it after the first roar.
- A card that only needs "OK" shows the green check mark (`okSign`); an arrow only means "this becomes that" or a way onward.
- **PLACEHOLDERS:** these evolve by stone or trade in the traditional games and use a stand-in level
  until those systems exist (`RULES.evolution`, national numbers):
  stones 25, 30, 33, 35, 37, 39, 44, 58, 61, 70, 90, 102, 120, 133; trades 64, 67, 75, 93.
  The branch picked for 133 (an undiscovered one first) is also a placeholder.

## 5e. Random eggs (APPROVED 2026-12-12, implemented)
- A random egg is never from an evolution family the player owns any member of, branches
  included: companion, pasture and unhatched eggs count. The family returns once its last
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
- **Social play (pasture):** now and then one pet walks up to another and they hop or play chase:
  joy +6 each, then both rest 10-20 min. Only while the pasture is on screen. Pets that
  are asleep, hungry, dirty or tired (below 25) don't take part. Simulated with three pets: it
  returns about 27% of the joy lost.
- NOT approved: toy inventory, shop, decorations, personalities, favorite toys.
- FUTURE (not built): social play while the player is away, as part of the autonomous
  behavior system.

## 5d-2. Walking directions (APPROVED 2026-12-13, implemented)

Pets roam in all directions, so they walk with 4 sprites: left, right, toward the camera and
away from it (the firmware only moves left and right). On near-diagonals a pet keeps the way
it already faced. Without the extra file a species uses the side sprites.
Code: `heading` in `js/play.js`. Sprites: `tools/pack_walk.py`.

- UNDECIDED: the 4 diagonals; decided after playtesting these.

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
- SEND TO PASTURE sits at the bottom of the screen while they are open.

## 5h. Bath and droppings (APPROVED 2026-12-26, implemented)
Code: `js/bath.js` (logic), `js/bathui.js` (drawing), numbers in `RULES.dirt`, `RULES.bath`, `RULES.poop`.

- The bath button opens a close-up: the Pokemon in a tub, as big as fits, with patches of dirt.
  Scrub with a finger (foam where you rub), hold the shower over the foam, it shakes itself, done.
- No timer, no failing. STOP, or leaving the app: as clean as what was done.
- Water types love it, fire, rock and ground ones look worried, the rest are happy. The
  dirtier, the more patches (3 to 8, fewer on small ones).
- A finished bath: hygiene 100, bond 1, joy 5 (not if it was clean already, 90 or more).
- Hygiene of the companion: 1 every 15 minutes awake, 45 asleep, the same with the app closed:
  one or two baths a day. Smudges show on its body below 60, more at 50, 40 and 30; below 50
  flies, and it asks for a bath. The pasture is as before: the pond, by themselves.
- Droppings: 40 to 90 minutes awake after a meal, one pile; two at most; none on an expedition or
  in the pasture. A pile costs 1 joy every 4 minutes and nothing else (before: it made the
  Pokemon dirty, 15% each minute). Tap it: gone, joy 3. The bath does not clear piles.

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
- Untouched, that is about 4 hours awake and 13 minutes asleep. The gentle limits for
  needs while the app is closed (§3) don't depend on sleeping.

## 5i. Types and attacks: Combat V1 (APPROVED 2026-12-13; numbers are first playtest values)

Code: `js/types.js` (generated: species types, special stats, type chart), `js/moves.js` (library
and movesets), `js/battle.js`, `js/battlefx.js` and `js/typeui.js` (drawing). Numbers: `RULES.battle`.

- **One combat type per pet** (`ctype`). Species keep their canonical types (18 types). One type:
  set by itself. Two: the player chooses once, with weaknesses and resistances shown, and confirms.
  Offered right after hatching or evolving, or later from Stats > TYPE & ATTACKS and before a
  fight. Without a choice a pet can't fight; everything else works.
- Evolution: same possible types = the choice stays; other types = choose again.
- Choosing is for good. A later rare item may change it (`chooseType(type, true)`), NOT BUILT.
- **Effectiveness:** canonical chart with x1.25, x1, x0.75, and x0.5 instead of immunity. Attack type
  against the defender's chosen type. Same-type bonus x1.1, only for the chosen type.
- **Attacks:** at most three: basic at Lv.1, basic at Lv.5, charged at Lv.10, for all species.
  A move has a type, physical or special, basic or charged, and an effect; optionally its own
  power, accuracy, charge need. Which moves a species can use does not depend on the chosen type.
- Every assignment is checked against the canonical learnsets (`tools/gen_combat.mjs`). Two-type
  species have at least one attack of each type. Exception: 132 can't learn any and has normal ones.
- **Choice of basic attack:** random, weighted by expected damage (power, attributes, type, same-type
  bonus, accuracy; never luck): 50/50, 60/40 from 10% better, 75/25 from 30% better.
- **Charge:** +20 per basic hit, +15 per hit received, misses nothing, charged attack at 100 on the
  next turn, then 0 even if it misses. Power 2 against 1. Every fight starts at 0.
- **Base damage** was lowered by 15% so that charged attacks don't shorten fights. Simulated at Lv.50:
  9 attacks per fight, 81% of fights have a charged one, 25% of all damage.
- **Preview before a fight:** both types, every attack's effect both ways (same function as the
  fight), energy, and SWAP, which makes somebody from the pasture the companion. Green is good for
  the player, red is bad.
- **Speed:** fights are shown at 0.8 of the first version's speed (EXPERIMENT, `playSpeed`); the result
  doesn't change. A tap still speeds up to 3x.
- Opponents follow the same rules. Two-type opponents have a fixed type (`stageTypes`).
- Saves: still v5. Pets gained one field; old pets with two types wait for the player.
- Checks: `node app/tools/balance.mjs combat | ladder | matrix`.

## 6. Living habitat (FUTURE, needs design)

PROPOSED: personalities and quirks, autonomous sleeping and resting, friendships and
social interactions, environmental preferences, food placed in the habitat, toys and
decorations, independent play and training.
Principle: autonomous behavior should reflect real needs, personality or environment
rather than pure randomness.

Today: what a Pokemon shows comes from its needs (§8), how it moves from its species (§9) and its
personality (§14), and where it wanders is random.

## 7. Expeditions V1 (APPROVED 2026-12-14; numbers, names and tables are first playtest values)

The player accompanies the companion on an adventure: it explores by itself, the player may point
things out by tapping them. No movement controls, no manual combat, no timers.

Approved: semi-autonomous exploration of connected handcrafted areas; tapping objects as optional
guidance; permanent geographical discoveries shared by all pets; discovered areas as starting
points; fixed wild level ranges per area; visible and hidden encounters; wild fights only with the
player's approval, fully automatic; HP that lasts for the whole expedition; a guaranteed capture
after a won fight; peaceful recruiting by socializing and gifts; a shared permanent bag; exploring
while the app is closed, without fights; top level 50.

Built in seven slices; each section says what exists.

### 7a. Top level 50 (slice 1, built 2026-12-14)
See §5b (curve, pace), §5 (ladder) and Evolution. Nothing about an existing pet is changed.

**Pets above level 50: WAITING FOR A DECISION.** Until then a pet that was already above 50 keeps
its level, its XP and its stats, and gains no more XP (`addXp` in `js/growth.js`). The one-time
message names them. Proposed (not done): set them to level 50 and keep the old level and XP in the
pet's `legacy`, so it can be undone.

### 7b. Save v6 (slice 1, built)
- New key `tp.save6`. The v5 save (`tp.save5`) is never written again and stays as a backup; only
  Reset erases it. `migrateV5` in `js/migrate.js` copies every pet as it is and adds the bag and
  the explored world. Running it again, or on its own result, changes nothing.
- One-time message: top level 50, what stayed, the bag.

### 7c. The bag (slice 1, built)
Code: `js/items.js` (definitions and pure functions), the BAG app in `js/main.js`.

- One bag for the player, `{item: quantity}` in the save. It stays through changing companions,
  travelling, going home, fainting, closing and updating the app.
- An item has an id, a name, an icon, a description, a category, the contexts it can be used in
  and its effect. Quantities are whole and never negative; taking is all or nothing.

| Item | Category | Used | Effect |
|---|---|---|---|
| Oran Berry | healing | during an expedition, outside a fight | restores 20% of max HP |
| Sitrus Berry | healing | during an expedition, outside a fight | restores 40% of max HP |
| Pecha Berry | friendship | offered to a friendly or curious wild Pokemon | +1 friendship |

- The habitat's food buttons and the pasture feeder are unchanged and never use the bag.
- NOT approved: weight, bag slots, preparing a backpack, currency, shops, crafting, equipment,
  losing items, evolution stones, TMs, type-changing items.

### 7d. The Explore app and the forest (slices 2-3 built 2026-12-14)
Code: `js/areas.js` (data), `js/explore.js` (rules), `js/trek.js` (the companion on screen),
`js/areaart.js` (scenery), the EXPLORE app and the expedition screen in `js/main.js`.

- EXPLORE lists the areas of the destination: found ones with their wild levels and GO, the
  others as "? ? ?". Any found area is a starting point. With an expedition under way, EXPLORE
  goes straight back to it. No level is required to enter an area.
- Only the companion goes. Until it is home the habitat is empty (with a button to the
  expedition), it can't be swapped, released, trained, sent up the ladder or given the toy, and
  evolving waits. The others live on in the pasture.
- The expedition is a third place next to habitat and pasture (swipe, three dots). Its screen is
  the area itself: area name, HP and energy bars on top; bag, Apps and HOME (with a question) below.
- An area is data: name, wild levels, obstacles, berry bushes, tall grass, pathways, who lives
  there, what hidden finds hold. Scenery is drawn in code like the habitat's scenes.

| Area | Wild levels | Inhabitants (weights in `areas.js`) | Bushes |
|---|---|---|---|
| Forest Entrance | 1-5 | Caterpie 1-3, Weedle 1-3, Pidgey 2-5, Rattata 2-4 | 2 Oran, 1 Pecha |
| Woodland Trail | 5-10 | Oddish, Paras, Metapod, Kakuna, Bellsprout, Pikachu (rare) | 1 Oran, 2 Pecha |
| Deep Woods | 10-15 | Butterfree, Beedrill, Pidgeotto, Venonat, Scyther (rare) | 1 Sitrus, 2 Oran |

Entrance <-> Trail <-> Deep. Only the Entrance is known at first. All three areas, their
pathways and travel are built (slice 3, 2026-12-14). Wild Pokemon: NOT BUILT YET (slices 4-5);
their data is already there.

**Pathways and travel (slice 3, built)**
- A pathway nobody found yet shows as a glinting "?" at the edge of the area. The companion
  finds it by looking at it: by itself (30% of its ideas while one is unfound) or when the player
  points at it. Found, it becomes a signpost.
- Finding a pathway is permanent and shared by all pets: it is open in both directions, and the
  area behind it is on the map and can be chosen as a starting point in EXPLORE.
- **Travel always needs a yes.** Pointing at a signpost sends the companion there; when it
  arrives the game asks "Go on to the WOODLAND TRAIL? Wild Pokemon there: Lv.5-10" (GO / STAY).
  The companion never goes through by itself, on screen or while nobody watches.
- Travel keeps the expedition as it is: HP, what was found, the clock. It costs no energy. The
  companion arrives at the other end of the pathway.
- Every area keeps its own bushes and timers; walking back and forth refills nothing.
- **The map:** tapping the area's name on the expedition screen shows the EXPLORE list with the
  found areas, the ways between them and where the companion is. It starts nothing.
- Nobody watching: each minute a 5% chance to notice an unfound pathway of the area it is in
  (about 20 minutes on average). It is listed in "While you were away".

### 7e. Exploring (slice 2, built)
- **A find** (the user, 2026-12-28, instead of a line of words): the first thing of its kind flies into the journal, on a card like
  that of a landmark (`drawFirst`); found again, and berries: a big picture of it over the companion.
- **No lines of words out there** (the user, 2026-12-28): a wild Pokemon jumps out of the grass with leaves and a yellow "!" over it
  (`ui.leap`; its card, if the player sent the companion there, comes after that); a new pathway: a signpost in a round picture;
  nothing to pick yet: a bare bush and a clock. Wanting to join is the heart over it, the place is the name at the top.
- **Low HP or tired** (the user, 2026-12-28, instead of a red line of words over the place): the button that helps glows (`tripHelp`).
  At a quarter of the HP the bag, with the berry that heals; with none, the house with a heart. Tired: the house with a lightning sign.
- **By itself:** the companion wanders, pauses, and every 5-12 s has an idea. In this order: a
  pathway nobody found (30%), rustling grass (50%), a friendly wild Pokemon (35%), a bush with
  berries (70%), else a patch of tall grass. It walks there, looks, and picks what is there.
- **Pointing:** tapping a thing sends the companion there next. Tapping the ground does nothing:
  there is no way to steer it. Tapping the companion pets it, as at home.
- **Pointing never makes anything:** what a thing holds is decided by `explore.js` alone. A bush
  gives 1-2 berries, then has none for 90-150 minutes by the clock, whoever is or isn't there.
  Going home and back, another companion, reloading or tapping again changes nothing.
- Found items go straight into the bag, with a message ("PIKACHU found an Oran Berry!") and +2 joy.
- **Endurance:** no timer, no stamina. Energy drains as at home (1 per 3 minutes awake);
  exploring, looking, picking, playing, travelling and going home cost nothing; only a wild
  fight costs energy (15). From 25 the energy bar warns and the home button glows with a lightning sign; at 15
  (where it would doze off) the companion goes home by itself and then sleeps as always. It needs
  25 energy to set out. HOME ends an expedition at any time.
- **Needs out there (TEMPORARY DECISION, to be confirmed):** hunger, joy and hygiene follow the
  gentle "app closed" rules for the whole expedition, also with the app open: they stop at 30, 35
  and 45, there is no mess and no care mistake. Reason: the companion can't be fed or washed out
  there, so the normal open-app rules would punish exploring.
- **Nobody watching** (app closed, or another screen): see §7i.
- HP: see §7g.

### 7f. Wild Pokemon (slice 4, built 2026-12-14)
Code: `js/wild.js` (rules), `js/trek.js` (on screen), the meeting card and wild fights in `js/main.js`.

- **Inhabitants, by the clock.** Every area has its own comings and goings whether anybody is
  there or not: one arrival every 6-14 minutes while there is room (3 wild Pokemon at most),
  each staying 20-45 minutes. Species by the area's weights, level within the area's range
  (never scaled to the companion), one of the species' types picked on arrival and kept.
  Rarity is meeting it at all: e.g. Pikachu is 6 of 100 arrivals on the Trail.
- **Nothing brings a new one:** not tapping, not leaving and coming back, not another
  companion, not reloading. The list is in the save and only the clock changes it.
- **Seen and hidden.** About 40% of those that can hide do: rustling grass with a "!" marker.
  Looking into it brings the Pokemon out. One arrival in five is a berry lying in the grass
  instead (1 at a time). From outside the two look the same.
- **On screen** they stroll about and fade in when they arrive. Friendly and curious ones drift
  toward the companion; a territorial one keeps to its patch and shows a red "!" when the
  companion is close. It never starts anything.
- **The companion by itself** looks into rustling grass and walks up to friendly and curious
  ones to play (§7h). It keeps away from territorial ones and never fights.
- **Meeting.** Tapping a wild Pokemon sends the companion over; then a card shows species,
  level, type and behaviour with BATTLE and LEAVE IT. Leaving costs nothing and the Pokemon
  stays around (at least 5 more minutes once looked at).
- **BATTLE** shows the same matchup preview as the ladder, plus the HP the companion has left
  and "it starts with full HP". FIGHT! starts Combat V1 unchanged: same fighter as on the
  ladder (attributes, chosen type, attacks, care), wild opponent with attacks by level and no
  training. Needs what a ladder fight needs: 20 energy, a chosen type.
- **Result:** applied and saved the moment FIGHT! is tapped, then shown, like ladder fights:
  closing the app in the middle changes and repeats nothing. Costs 15 energy and 10 food,
  win +10 joy +3 bond, loss -5 joy +1 bond (the ladder's numbers). XP by the wild one's level
  (§5b). The ladder, its stages, records and effort log are not touched.
- A beaten wild Pokemon may be taken along (§7h), else it is gone. One that won stays.
- **No XP farm:** XP is at most a ladder fight's against that level, drops for wild Pokemon
  more than 5 levels below the companion, every fight costs 15 energy, and an area only
  brings 4-5 wild Pokemon an hour.

### 7g. HP on an expedition (slice 4, built)
- The expedition has its own HP (`world.trip.hp`), apart from the attribute. It starts full,
  each fight starts with what the last one left, travel changes nothing, and the next
  expedition starts full again. Ladder fights start at full HP as before.
- The HP bar is on the expedition screen and blinks red at 25% or less.
- **Berries:** Bag -> USE -> "Give PIKACHU the Oran Berry? HP 9 -> 15 of 32" -> YES. Oran 20%,
  Sitrus 40% of full HP, never above it; at full HP nothing is used. Never by itself.
- **Fainting:** the fight is shown to its end, then the companion is home. Report "It fainted,
  but it is fine again." Bag, finds, paths and all Pokemon stay; energy is not restored.
- A level gained out there counts at once; evolving is offered at home ("It can evolve when it
  is home!").
- Nobody watching: no fights, nothing used from the bag. It may look into rustling grass (8% a
  minute): a berry goes into the bag, a Pokemon that came out is listed as "It saw a wild ...".

### 7h. Joining: capture and friendship (slice 5, built 2026-12-14)
Two ways for a wild Pokemon to join, with the same result. No balls, no chances, no minigame.

- **After a won fight** the result card says "The wild RATTATA Lv.2 is beaten", shows XP, HP
  left and "You have 4 of 6 Pokemon", with CAPTURE and CONTINUE. One of the two has to be
  tapped. CAPTURE always works if there is room. If the app closes first, the question comes
  back on the expedition screen; going home lets it go.
- **Friendship** (friendly and curious ones; territorial ones only through a fight): each wild
  Pokemon has 0-3 hearts for as long as it is around.
  - Playing together: +1. It takes 2.6 s on screen and the same Pokemon plays again only
    after 2 minutes. The companion does it by itself when it walks up to one; PLAY on the
    meeting card does the same.
  - A Pecha Berry (GIVE on the card; the tap is the yes): +1, one berry from the bag, at most
    2 per Pokemon, so at least one play is always needed.
  - At 3 hearts it wants to join: a heart marker over it, and it stays while the expedition
    is in its area. The card then offers INVITE IT TO JOIN -> "YES, JOIN US" / "NOT NOW".
- **What joins:** the species and level that were met, no training, the attacks of that level,
  needs at 80/80/80/100, in the pasture. The companion stays the companion. It is entered in
  the Pokedex. A one-type species has its type; a two-type species asks the player (the usual
  chooser, "later" allowed), whatever type it fought with as a wild Pokemon.
- **Room:** 4 owned (§1), eggs included. Full: it goes to the PC (§16); "no room" only when that is full too. Nobody
  is released and nothing else stores Pokemon.
- **Families (PROPOSED default, to be play-tested):** a wild Pokemon may be taken along even if
  its family is already owned. Eggs keep avoiding every family owned, captured ones included.
- Nobody watching: friendship may grow by play (6% a minute with one that is around), listed as
  "It played with a wild ...". Nobody joins, no berry is given, no fight.

### 7i. Nobody watching: the app closed, or another screen (slice 6, built 2026-12-14)
The expedition goes on by the clock: the same per-minute rules run live (app open on another
screen) and as a catch-up when the app is opened again. No timers or animations are needed.

| By itself (chance per minute) | Never by itself |
|---|---|
| picks a bush that is ready (20%) | fights |
| notices an unfound pathway of its area (5%) | goes to another area |
| looks into rustling grass: a berry, or a Pokemon comes out (8%) | takes a Pokemon along |
| plays with a friendly or curious wild Pokemon (6%) | uses or gives anything from the bag |
| goes home at 15 energy, then sleeps as always | chooses a type |

- **Bounded by the world, not by a counter:** bushes regrow in 90-150 minutes, an area holds
  3 wild Pokemon and 1 berry in the grass, friendship stops at 3 hearts, energy ends the trip
  (from 100: 255 minutes). Days away give the haul of those hours and no more.
- **Told once:** opening the expedition again shows "WHILE YOU WERE AWAY" with the berries, a
  pathway found, wild Pokemon seen, who it played with and "One of them wants to join you!".
  One tap closes it. Opening the app again adds nothing.
- **What waits:** the things themselves are still in the area (the signpost, the Pokemon that
  came out of the grass, the one with the heart marker). In the habitat the "is exploring"
  panel shows one hint line, e.g. "A wild PIDGEY wants to join you!".
- **Home by itself:** the habitat shows "PIKACHU IS HOME" with the reason, minutes out, fights
  won, who joined, pathways found and berries brought.
- **A wild friend at 3 hearts when it went home tired comes along:** "PIKACHU came home with a
  friend!" with YES, JOIN US / NOT NOW, so that chance is not lost. Called home by the player
  or fainted, it is not kept.

### 7j. Numbers and what the simulation says (slice 7, 2026-12-14; all PROVISIONAL)
Everything below is in `RULES.explore` (`js/rules.js`) or `js/areas.js`.
`node app/tools/balance.mjs explore` prints the figures again.

| What | Value |
|---|---|
| Energy to set out / to go home | 25 / 15 (from 100: 255 minutes without fights) |
| Bush | 1-2 berries, again after 90-150 minutes |
| Wild Pokemon in an area | 3 at most; one arrives every 6-14 min; stays 20-45 min |
| Hidden share / berry in the grass | 40% of those that can hide / 1 arrival in 5 |
| Wild training | none |
| Wild XP | a ladder fight's against that level; less from 5 levels below the companion, at least 25% |
| Friendship | 3 hearts; 2 min between plays; 2 berries at most per Pokemon |
| Nobody watching, per minute | bush 20%, pathway 5%, rustling grass 8%, play 6% |
| Healing | Oran 20%, Sitrus 40% of full HP |

Measured (400 simulated hours per area, real rules):
- 3.9 wild Pokemon an hour per area, 2.1 around at a time, 0.8 berries in the grass an hour.
- Shares follow the weights: e.g. Trail: Oddish 33%, Paras 25%, Metapod 13%, Kakuna 12%,
  Bellsprout 11%, Pikachu 6%. Deep Woods: Scyther 3%.
- Berries: 4.5 on a first visit to an area, then 2.3 an hour regrow.
- Friendship: PLAY gets 3 hearts in 4 minutes (or one play and 2 Pecha); app closed about 50.
- Fights in a row on one HP bar, no berries (untrained / half-trained companion):
  Entrance Lv1 0.2 / 0.5, Lv3 1.6 / 2.8, Lv5 4.0 / 5.4; Trail Lv5 0.6 / 1.1, Lv8 2.0 / 3.1,
  Lv10 3.5 / 4.8; Deep Woods Lv10 0.1 / 0.3, Lv13 0.4 / 1.0, Lv15 0.7 / 1.7.
  Read: a fresh Lv1 pet should look before it fights; the Deep Woods are for pets above 15.
- A 10-15 minute visit to one area: about 2 wild Pokemon there plus 1 arriving, 3 bushes,
  a pathway, now and then rustling grass. With all three areas found: three times that.
- Pace to level 50 (§5b) is unchanged by this: it already counted 2 / 4 / 10 wild fights a day.

## 8. Expressions: portraits instead of words (APPROVED 2026-12-14; slices 1-2, 4-5 built)

**Pokemon express themselves. The game provides factual information.**
Pokemon no longer speak in sentences. What they feel is shown with an emotion portrait in a
small bubble, a symbol, or both. Everything the player needs to know stays as text: item
names, discoveries, areas and pathways, names and levels, HP and XP, battle results,
confirmations, recruitment options, capacity, summaries, notices and refusals.

### 8a. Portraits (`tools/pack_portraits.py`, `js/faces.js`, `js/facedata.js`)

- Source: PMD SpriteCollab, the same project as the sprites. 16 standard emotions, normal and
  shiny, dex 1-151: 3,712 portraits of 40x40. Packed without any change: the packed files were
  compared pixel by pixel with the originals (0 different). Authors: `portrait-credits.txt`
  (shown from Settings), `CREDITS.md`.
- Files: `mons/fNNN.bin` (normal) and `mons/fsNNN.bin` (shiny), format TPF1: a directory of
  emotions, then per portrait its own palette and 4-bit pixels (8-bit for the 57 portraits
  with more than 16 colours). 3.2 MB in all. Each portrait can be read alone, by seeking: the
  same files are meant to work on the ESP32 later (no firmware change in this milestone).
- Drawn only at whole multiples of 40 px, nearest neighbour, on whole device pixels.
- Loaded with the sprites of a Pokemon and cached by the service worker with them, so they
  work offline once that Pokemon has been seen online.
- Coverage is uneven: 110 species have all 16 emotions, 22 only Normal, 19 something in
  between (shiny: 108 / 26 / 17). Nothing is generated to fill the gaps.
- Fallback, in this order: 1 the emotion asked for; 2 an alternative with the same meaning
  (table `FACE_ALT`; never one of the opposite feeling); 3 Normal with a symbol that says it;
  4 the symbol alone if the file can't be loaded. Never another species. A shiny Pokemon only
  ever uses its shiny portraits.
- Settings > PORTRAITS: every portrait of every species, to look at.

### 8b. Bubbles (`js/express.js`, drawing in `js/main.js`)

- Portrait bubble about 48 px with a 40 px portrait; symbol-only bubble about 28 px
  (PROVISIONAL sizes). Thought bubble = a need, pointed bubble = a reaction.
- Placed above the Pokemon; beside it near the screen edge or the interface; never over the
  Pokemon itself; moved again if Pokemon walk into each other's bubbles.
- One portrait at a time, two when two Pokemon do something together. A need or a
  spontaneous feeling waits its turn; a reaction that can't wait is shown as a small symbol;
  a more important one (rank) replaces a lesser one.
- Quick pop in (150 ms), short fade out (280 ms).

Situation -> emotion + symbol, time shown (`EXPR`; PROVISIONAL):

| Situation | Emotion | Symbol | Shown |
|---|---|---|---|
| Hungry / dirty | Worried | food / bath | 3.6 s, thought |
| Tired | Sigh | Zz | 3.6 s, thought |
| Bored | Sad | toy | 3.6 s, thought |
| Evolution available | Inspired | ! | 3.6 s, thought |
| Petted (first / again) | Joyous / Happy | heart | 2 s |
| Enjoyed playing | Joyous | heart | 2.2 s |
| Discovered something | Surprised | ! | 2 s |
| Investigating | Normal | ? | 1.8 s |
| Found nothing | Sigh | (dots if no Sigh portrait) | 1.8 s |
| Friendly wild / greeting | Happy | heart / note | 2.4 s |
| Curious wild | Normal | ? | 2.4 s |
| Territorial wild | Angry | warning | 2.2 s |
| Playing together, was fed | Joyous | heart | 2.4-2.6 s |
| Wants to join / joined | Joyous | heart | 3 s |
| Hurt / fainted | Pain / Dizzy | | 2-2.4 s |
| Content | Happy | (note) | 2.2 s |

- Frequency: a need is shown at most once a minute, any two bubbles a Pokemon starts by
  itself are 25 s apart, a content Pokemon shows it every 50-110 s. Far less often than the
  old text lines.
- Companion: portraits. Wild Pokemon: portraits when greeting, playing together, being fed,
  warning (once per 45 s, then a small badge) and wanting to join; small symbols otherwise.
- Meeting cards: the wild Pokemon's portrait instead of a mood sentence; the FRIENDLY /
  CURIOUS / TERRITORIAL label and the line that says what can be done stay.
- Sounds: three soft ones (pleased, curious, let down), only for an answer to the player or
  a discovery, never for idle feelings; they follow the sound setting.
- **The pasture and the other screens (slice 7, 2026-12-14)**: no Pokemon says anything
  anywhere any more. The pasture shows feelings the same way as the habitat (needs, content,
  petting), two friends that meet to play show Happy and Happy-or-heart together, and both
  show Joyous when they finish playing. A favourite berry shows Joyous with a heart (the
  floating hearts stay for when no portrait can be shown), a finished bath Happy.
  Ceremonies: the captions are facts ("It leaves, happy", "It ran away...", "It waves
  goodbye") with its portrait beside it (Joyous, Sad, Happy) instead of "THANKS! Farewell"
  and "Bye! Waving goodbye...". The old chatter lines and the speech bubble are removed.
  Fights: a dodge is a hop only for species whose profile allows one (at its lift), else a
  sidestep on the ground (Blastoise, Onix, Snorlax...); the winner celebrates its own way
  (motion.js) instead of looping the Pose animation. Training already used only walking,
  idle and hurt.
- "hurt" is defined but nothing shows it yet.
- **Polish (slice 8, 2026-12-14)**: the obsolete dialogue code is removed (pasture lines,
  the speech bubble, the `say` fields). Ceremony portrait placed beside the Pokemon's head.
  Performance, measured in headless Chrome with the CPU slowed 4x: habitat, pasture with
  two bubbles, an expedition with two wild Pokemon and the capture scene all hold 60 frames
  a second (worst single frame 27 ms). Bubbles stay inside the round screen and off the
  clock, the dock and the feeder. Expression sounds unchanged: waiting for the owner's
  playtest before tuning them.

### 8c. Joining scenes (slices 4-5, built 2026-12-14; `js/joinfx.js`, drawing in `js/main.js`)

Presentation only. The Pokemon is added and the save written BEFORE a scene starts (as
before: `game.recruit`, `game.recruitGuest`). Nothing about joining changed: capture is
still certain after a won fight if there is room, friendship rules are the same, a full
team (6) still refuses, nobody is released. Closing the app during a scene keeps the
Pokemon once; taps never add a second one.

**Capture after a won fight** (CAPTURE on the result card), about 4 s to the card:
the result card and the HP/charge bars go away; the area darkens around the beaten Pokemon;
a ball (drawn in code, 12x12 pixels at 2x) flies from the companion in an arc; a flash; the
Pokemon becomes a white silhouette and is drawn into the ball; the ball falls, bounces, shakes
three times; a click and stars; a short jingle while the companion celebrates its own way
(motion.js "celebrate"); then a card: its portrait (Joyous), CAPTURED!, name and level, "It is
in the pasture", how many of 6, and, for two-type species, that the type is chosen next. The
existing type chooser then opens by itself. Tapping: to the click, then to the card, then
back to the area. The scene waits up to 3 s for sprites to load. The same scene plays from
the "Take it along?" card that waits on the expedition screen after a reload.

**Peaceful joining on an expedition** (YES, JOIN US on a wild friend's card), about 3.2 s,
no ball: the two walk up to each other (each at most 60 px, they stop 44 px apart, nobody
steps onto ground it can't stand on), face each other, both show Joyous portraits together,
hearts rise between them, each celebrates in its own way (Snorlax stretches, Blastoise
flexes, Pikachu poses or hops: motion.js), the factual toast "X joined! It is in the pasture.",
then the new friend walks off toward the nearer edge and fades. A tap ends it at once.
Exploring waits while it plays.

**A friend that followed a tired companion home**: in the habitat it stands beside the
companion (58 px away), it shows Joyous with a heart and the companion greets it; after
1.5 s (or a tap) the existing yes/no card. YES: it is added and saved, a short celebration
(portraits, hearts, toast), then it walks off toward the pasture side and fades (2.9 s).
NOT NOW: it walks away the other way and fades (1.3 s). It takes no place on the team until
YES. The rest of the report follows. Anywhere other than the habitat with the companion there
(the pasture, a selected pet): the card alone, as before.

**Sounds** (`js/audio.js`, PROVISIONAL, follow the sound setting): throw, opening, landing,
each shake, the click, a capture jingle; a softer rounder jingle for peaceful joining.
All times are PROVISIONAL, for playtesting.

## 9. Movement by species (APPROVED 2026-12-14; slice 3 built for 27 species)

Cosmetic only. Nothing here changes combat, stats, energy, encounters, finds, care,
friendship or what happens while nobody watches. Every Pokemon of a species
moves the same way, with its personality (§14) on top. Code: `js/motion.js`.

- **Profiles**: a few presets (steady, lively, heavy, lazy, floaty, serpent) and per species
  a preset plus its own overrides. Properties: speed (strolling), stride (how fast the walk
  frames play), pause, roam, gesture (how often it shows one), move (walk / hover / fly /
  slither / crawl / burrow), hop (0 never, 1 to celebrate, 2 also when excited or idle),
  lift (how much of the jump's height is shown; 0 = feet on the ground), idleHop.
- **All 151 species are set** (slice 6, 2026-12-14). The 27 looked at one by one at the first
  checkpoint (Bulbasaur, Charmander, Charizard, Squirtle, Blastoise, Caterpie, Metapod,
  Butterfree, Weedle, Pidgey, Pidgeotto, Rattata, Ekans, Pikachu, Diglett, Arcanine, Machamp,
  Geodude, Slowpoke, Magnemite, Gastly, Haunter, Onix, Gyarados, Lapras, Eevee, Snorlax) are
  unchanged. The other 124 were set from their body type and the sprites they have, and
  conservatively: 123 species have no gestures of their own besides the Hop, and their Hop
  frames are real jumps (checked for the odd bodies: blobs, shells, stars, eggs, fish,
  jellyfish), so an unreviewed Hop is only ever a small jump to celebrate (hop 1, a few for
  small lively ones also when excited), never a pose with the feet on the ground and never an
  idle gesture. Heavy, huge, serpent-like and lazy bodies never jump (Venusaur, Golem,
  Rhydon, Exeggutor, Kangaskhan, Tauros, Muk, the legendary birds...). Fliers keep flapping
  when they stand (Zubat, Golbat, Beedrill, Venomoth, Aerodactyl, the three birds); slimes,
  shells and cocoons crawl (Grimer, Muk, Ditto, Kakuna, Paras, Omanyte, Kabuto); floaters
  drift (Koffing, Tentacool, Horsea, Goldeen, Porygon, Mew, Dragonair). Ten watched minutes
  on an expedition: Golem, Grimer, Aerodactyl 0 jumps; Jigglypuff, Meowth, Mew about 6;
  Magikarp flops about 10 times.
- **Meanings, not animations**: the game says what an action means (investigate, greet,
  happy, celebrate, refuse, disappointed, tired, socialize, eat, rest, discover, wash); the
  species' profile picks what is shown: 1 a native animation that fits, 2 another of the
  species' own, 3 a very small movement (a 3 px lean, a 1 px dip), 4 standing with a
  portrait. Standing still is a fine reaction.
- **Hop**: no longer the answer to everything. Played once, to its end, with a pause after
  it; never looped. Grounded species use its frames with their feet on the ground (Charizard
  spreads its wings, Snorlax stretches, Ekans raises its head) or not at all (Blastoise only
  to celebrate, Onix never).
- **One size**: a Pokemon is drawn at the scale of its idle sprite whatever it does (it used
  to shrink while hopping or attacking if those frames were tall).
- **Facing**: it keeps looking the way it walked, and turns to the thing or Pokemon it deals
  with. Standing sideways or away = the first frame of that walk animation (species that
  hover keep that animation running in place); toward the camera = the idle animation.
- **Needs**: the hurt animation is only for damage. A low Pokemon sits or sighs, strolls
  less and pauses longer. Eating without an eating sprite: the idle animation, no squash.
- **Speed and the schedule** (option B, approved and built 2026-12-14): in the habitat and
  pasture the speed property changes strolling, where walking decides nothing. On an
  expedition the walking IS the schedule (when things are found and met), so the real
  companion keeps the shared pace for every species and nothing about the expedition
  changes. What is drawn walks the same paths at the species' own pace (`js/follow.js`): a
  slow one (Snorlax, Slowpoke) walks slower and pauses less, catching up during the pause; a
  quick one (Rattata, Ponyta) gets there first and waits a little longer. It always walks
  just fast enough to be there 0.3 s before anything is found or met, never falls more than
  110 px behind, and is simply put in place after a jump (travel, a joining scene). Tests run
  ten minutes with Snorlax, Pikachu and Rattata: the same events at the same times, never
  late, Snorlax slower and Rattata quicker than the shared pace.
- **Eight directions** (approved, built 2026-12-14): walking diagonally uses the species' own
  diagonal walk, and standing still any way but toward the camera uses its own animated
  standing pose that way (before: a walking frame held still). From the PMD SpriteCollab
  Walk and Idle sheets, packed by `tools/pack_dirs.py` into an optional `mons/dNNN.bin`
  (`dsNNN.bin` shiny): 4 walks and 7 standing poses for all 151, about 47 KB a species and
  colour, 14 MB in all; a phone only downloads the species it sees. Without the file (or an
  older one) the game uses four directions as before; the firmware's files are not touched.
  The direction is picked with 10 degrees of hysteresis so it does not flicker on a shallow
  slant, and only when it agrees with the way the Pokemon was turned (one turned to face a
  friend on its left is never drawn looking the way it walked before). Wild Pokemon that
  wait for the companion turn to it diagonally too.
- **More native animations** (approved, built 2026-12-14), each used only where the species
  has it in its own sprites, otherwise everything stays as before. Facing the camera they
  come in an optional `mons/xNNN.bin` (`tools/pack_extra.py`), and facing right for fights
  in `mons/yNNN.bin` (`tools/pack_battle_extra.py`):
  - Charge (all 151): a territorial wild Pokemon braces itself for about a second when the
    companion comes close, then stands its ground; in fights, a charged move's wind-up.
  - Rotate (all 151): celebrating, as the last choice, after its own pose, dance, twirl,
    rearing up or its hop. The 27 reviewed species keep their approved celebration.
  - Faint (29 species): losing a fight, and lying there while the ball is thrown at it.
  - Wake (29): getting up after sleeping. Laying (29): tired or low, if it has no sitting
    pose. LookUp (29): looking at a bush from below it, held for the whole look.
  - Species gestures, joining the idle gestures: Hover, FlapAround, Lick, TailWhip, Shake.
    TailWhip also greets a friend, Shake also shakes off the water after a bath, Withdraw
    (shells) refuses, Dance, Twirl and RearUp celebrate.
- Ten watched minutes in the Forest Entrance, nobody tapping, 20 runs
  (`node tools/motion.mjs`). Before, for every species: about 52 hop bouts, 123 jumps, 68 s
  in the air. Now: Blastoise 0 / 0 / 0 s; Snorlax 0 jumps (2 stretches); Charizard 7 wing
  spreads rising 5 px; Pikachu 6 jumps, 3.7 s. Walking 45% and standing 55% as before.

### 9f. Animations assigned by hand, and the Animation Studio (user brief 2026-12-25; built)
The player's own eye decides which animation fits; the choices of `motion.js` are what is shown
until there is an assignment. Presentation only: rewards, costs, times and chances never look at it.
- **Assets:** `tools/pack_native.py` packs all that SpriteCollab has for a species (every
  animation, direction, frame and the native times) into `mons/nNNN.bin` and `nsNNN.bin` (31 MB
  for all, about 100 KB per species, loaded one at a time). `ANIMATIONS.md` is the audit: 65
  animations, 39 of them new here. All frames of a species share one middle, so one ground line
  (from Idle) fits them all and jumps and lunges stay as drawn. `js/native.js` loads and draws them.
- **Registry:** `ACTIVITIES` in `js/anims.js`. A new activity is one line there, plus its name
  where the game shows it (a pose's `what`).
- **Who decides:** 1. the species' own assignment; 2. the one for all species, if it has that
  animation; 3. the written fallback (animations listed by hand, then the activity it is `like`:
  Petting like Happiness, the expedition celebrations like Celebration...); 4. its native Idle.
  Hop, or anything else nobody chose, is never put in place. No assignment at all: as before.
- **Configuration:** `anims.json` (empty as published: the game looks as before). `js/hands.js`
  plays it in the game; a species' native file is fetched only if an assignment needs it.
- **Studio:** `studio.html`, linked from the test version. Native preview (nothing added) and "as in the
  game" (the game's own code and equipment art, saying what is added). It opens no game; its
  draft is under `studio:` keys. Every
  change is saved by itself; `test.html` always plays with the draft, the real game in the same browser once
  "Use my choices in my real game" is ticked (`followDraft` in `js/studiodata.js`; user request 2026-12-25).
  Choosing an activity or a species shows what is set for it (by hand, or automatic: the names come
  from the game's own code), and a line above the preview says so while others are watched.
- **Edited animations:** `tools/custom_anims.py` makes extra ones from original frames: `CalmIdle` for the 36
  whose own Idle stands in the charging pose or does not move (breathing, hovering, or a steady wing beat). Marked "edited", assigned by nobody but the player.
- **Suggestions (approved by the user 2026-12-25):** `tools/suggest.py` writes `suggest.json`: the calm idles, and
  for the charged attack of 137 one of their own animations chosen by the move (never Swing, a spin the user does
  not want; the other 14 keep Attack). The studio offers them one by
  one (Keep new / Keep old / Change / Later, or all at once); nothing is used until kept, nor over a hand-made choice.
- **Making it permanent (for everybody, every device):** Export file, then `node app/tools/apply_anims.mjs anims.json` (checks it,
  writes `app/anims.json`), commit, deploy.
- **Not covered:** the training minigames, evolution and goodbye scenes keep their animations.

## 10. Habitat items, economy and passive training V1 (APPROVED 2026-12-14; built; all numbers PROVISIONAL, in `js/rules.js` `economy` and `gear`)

### 10a. Money and the Poke Mart (`js/economy.js`)
- Poke Dollars, shown with a pixel coin. ₽250 to start, given once: new games, and older saves at
  the upgrade to save v7. Nothing back-dated, nothing for care.
- Earned: a wild Pokemon beaten ₽5-15 (by its level, 1-15); a ladder stage won ₽15-50 (by stage);
  the first win of each ladder stage +₽100, once (stages already cleared before v7 count as paid);
  berries sold at the Mart: Oran ₽3, Pecha ₽5, Sitrus ₽8.
- The MART app: BUY (three items a page, swipe or arrows; picture, benefit, capacity, owned,
  price) with a closer look (description, storage count, BUY, PLACE); SELL (berries in the bag).
  Every purchase or sale is saved at once; taps are ignored for 0.45 s after one (no double buys).
  Not enough money: nothing changes, a short message says so.
- Equipment is permanent: no wear, no resale, no upgrades. Duplicates allowed.

| Item | Kind | Gives | At a time | Price |
|---|---|---|---|---|
| Toy Ball | fun | joy +12 | 2 | ₽50 |
| Poke Doll | fun | joy +15 | 1 | ₽75 |
| Music Box | fun | joy +10 | 3 | ₽125 |
| Punching Bag | training | Attack (+Sp.Atk, combined) | 1 | ₽150 |
| Training Dummy | training | Defense (+Sp.Def, combined) | 1 | ₽150 |
| Obstacle Course | training | Speed | 1 | ₽150 |
| Exercise Mat | training | HP | 1 | ₽150 |
| Resting Cushion | comfort | energy +15 | 2 | ₽100 |
| Water Basin | comfort | hygiene +40 | 1 | ₽100 |

Definitions are data in `js/gear.js`. The art is drawn sprites, V2 since
2026-12-26 (V1 had been reduced to the Pokemon's pixel size and lost its detail): made from the big
pictures in `tools/gear_src/` by `tools/gear_sprites.py` into `gear/<k>/*.png`, k = 2, 3, 5 and 8
screen px per unit. The game draws the size that fits the screen, smoothed (Pokemon stay
unsmoothed). Size on screen, spots and use are as before. They have their own ground shadow. The older art drawn in code
(`js/gearart.js`) is the stand-in when an image can't be loaded.

### 10b. Placing (ITEMS app)
- Fixed spots: 3 in the habitat (each scene has its own, all walkable), 5 in the pasture (clear
  of the feeder and the pond). The ITEMS app opens arranging for the place on screen: spots show
  only then. Empty spot: pick from what is owned. Taken: REPLACE or REMOVE. Removed things go
  back to storage. Moving is free; a copy is only in one spot at a time.
- Solid things (doll, music box, bag, dummy, basin) can't be walked through, nor can the ground
  just behind the tall ones, where a Pokemon would be hidden; things are drawn in depth order with
  the Pokemon. Mat, cushion and course are walked over and drawn under whoever is on them.
- A piece is turned around by itself when its other side is easier to walk to, so it can be used
  in every spot of every scene. A Pokemon boxed in by a new piece steps aside.
- The feeder is a berry bowl in 7 pictures, full to empty: they go berry by berry with the meals.
- Tapping a thing (not arranging) suggests it: the companion in the habitat; in the pasture the
  selected Pokemon, else the nearest that may. No confirmation. A refusal shows a face and a
  short factual line (e.g. "Too tired", "Passive training is off").

### 10c. Using equipment by themselves (`js/gear.js` rules, `js/gearlife.js` on screen)
- Once a minute each Pokemon may start something: each kind is tried once with its chance
  (likelier when the need is low: joy < 50, energy < 30, hygiene < 40), then one item of that
  kind (one already in use is likelier: they join in). A second copy never makes it likelier.
- Each kind has its own wait after a session: fun 20 min, cushion 45, basin 30, training 300.
- A session: reserve a spot, walk, face, 15-25 s (training 18-28, cushion 25-40, basin 9-13),
  one benefit at the end, the spot is free again. Anything that interrupts it ends it with
  nothing given and nothing kept reserved.
- What it looks like: the ball is pushed (a small lean toward it) and rolls out and back, or to and
  fro between two: it turns exactly as far as it goes; the doll is pushed and rocks; up to three listen to the music box (notes, a soft
  tune if sound is on); the bag (hit from the side it hangs on; only the bag moves) sways after spaced attacks; the dummy is braced against; the
  course is run up and back, twice, at 1.5x, with the native Hop over both bars, whatever the species'
  profile says about hopping (user, 2026-12-25; an animation chosen for the course itself wins); the mat with its own gestures, or
  (89 species without any) small hops and marching on the spot; those that never jump march and brace; the cushion with sleep, the
  middle of the body on the middle of the cushion, two side by side (energy only: it doesn't replace
  sleep); the basin with bubbles over it and over the Pokemon. In the pasture an idle
  Pokemon sometimes comes to watch a training session (nothing given for it).
- The native Sit and LookUp are drawn from behind, slumping down, in all 28 species that have them:
  the game never picks them (user, 2026-12-26); only an animation chosen by hand can show them.
- The cushion only when energy is 50 or less, the basin when hygiene is 60 or less.

### 10d. Passive training
- Per Pokemon, the player's choice: a main switch and HP / Attack / Defense / Speed, all OFF for
  every Pokemon until changed (stats card, PASSIVE TRAINING page). It goes with the Pokemon
  between habitat and pasture and through evolution.
- Only switched-on stats, with energy 40+, no need under 25, the shared 5-hour training wait;
  costs 8 energy and 3 food. Same pool and caps as training (50 a stat, 100 in all); no XP.
- Points: 1.2 a session for the companion, 0.45 in the pasture; parts of a point wait (saved)
  until they make a whole one; a stat that is full drops its part.
- Suggestions (the player taps an item) follow the same rules, except that energy 10 is enough, as for training by hand
  (playtest, 2026-12-27: "too tired" there while training by hand worked). By itself it still waits for 40.

### 10e. Nobody watching, and the numbers
- The same per-minute rule runs for the habitat when it isn't on screen and the app was closed
  (the companion's offline minutes) and for the pasture (its minutes), with no animation. Each
  minute counts once, so nothing is given twice; later changes don't touch the past.
- After 30+ minutes away, if points were gained or there were 2+ sessions, a short WHILE YOU WERE
  AWAY message lists what they did and the points.
- `tools/gearsim.mjs` (all stats on, training items placed): companion ~2.9 sessions and ~3.5
  points a day (~26% of a regular player's ~13.5 interactive points a day); a pasture Pokemon
  ~3.1 sessions, ~1.4 points a day (~10%). 100 points take about 4 weeks and 10 weeks.

### 10f. Save v7
`tp.save7`, v6 kept as backup. Adds the purse (money, highest ladder stage already paid), the
equipment (owned, habitat and pasture spots), and per Pokemon the switches, the waits and the
parts of points. The upgrade gives ₽250 once, marks cleared ladder stages as paid, and turns
nothing on. Running it again changes nothing.

## 10z. Roadmap (PROVISIONAL)

1. Living habitat: ✅ existing
2. Capacity and foundational life-cycle changes: ✅ done
3. Automatic battles: ✅ first version
4. Growth, training and evolution: ✅ **milestone complete (2026-12-12), in phone playtesting**. Only bug fixes and approved balance changes until that is done. Built: data model, save upgrade, stats screens, evolution, joy and play, the four training activities, egg duplicates, first balance
5. One companion, the shared pasture and quality of life: ✅ **built (2026-12-13), in phone playtesting**
   Personalities: ✅ **built 2026-12-26 (§14), in playtesting**. Best friends: ✅ **built 2026-12-26 (§15), in playtesting**
6. Expeditions and exploration: **built 2026-12-14 (V1, phone playtesting)**. Built: top level 50, save v6, the bag, the Explore app, the three forest areas with pathways and travel, wild Pokemon with fights, lasting HP and berries, capture and friendship, exploring while nobody watches
6b. Expression and Animation V1: **slices 1-8 built 2026-12-14**: portraits, bubbles everywhere, movement for all 151 species, the capture scene, peaceful joining scenes, no Pokemon dialogue left. Approved next: species walking speeds on expeditions without changing timing or outcomes (option B), 8-direction walking and standing, extra native animations (Charge, Rotate, Faint, Wake, Laying, LookUp and the species-specific ones from the audit)
7. Economy, items and habitat customization: **V1 built 2026-12-14** (money, the Poke Mart, nine items, placing, using them by themselves, passive training; §10). **The cafe: V1 built 2026-12-26** (§12). Later: fishing, biomes, treasure, upgrades
8. Catching, collection and legacy progression
9. ESP32 device integration: **the game runs on the 1.75C since 2026-12-26**, with sound and the side buttons. Later: Wi-Fi (sets its clock, updates without the cable, loads graphics that don't fit; from GitHub, a home computer only if needed)
10. Later: more Pokemon, first generation 2 (100). First check how complete the free sprites are; each needs stats, attacks, evolutions, places and animations, and 151 is built in in several places
10b. Later (needs a second device; the user has none ready): two devices near each other, directly by radio (ESP-NOW), a Friends screen: visits and gifts first, then battles, trades last (must never lose or copy a Pokemon). First test: does the radio fit in the fast memory
10c. PC storage: ✅ **built 2026-12-26 (§16), in playtesting**
10d. Later (the user's idea, 2026-12-26; only noted, nothing decided): a sleeping Snorlax blocks one of the expedition pathways, and the Poke Flute is needed to wake it. Open: which pathway, where the flute comes from, what happens once it is awake
10e. **Teams of three with picks, types x2: built 2026-12-27 (§17), in playtesting.** Still to plan (the user wants it, 2026-12-26): battles that are more fun than a set of fights in a row. DECIDED: fights stay automatic, simple like Digimon; no tapping, dodging or choosing attacks during a fight. So the fun comes from what is around the fight. Proposals, not decided: gyms with badges instead of 30 numbers, teams of up to three that take turns by themselves, a rival, a challenger of the day, livelier fights to watch
   Simulated 2026-12-26, NOT in the game (`node app/tools/effects.mjs`; without effects it matches the real fight exactly). DECIDED: styles and effects are wanted; each Pokemon keeps its single type; simulations first.
   - Effects come with an attack (poison, fire, electric; psychic and ghost: sleep), 20% basic, 60% charged, one at a time. Tried: poison 4% of max HP growing by 2% a turn up to 12%; burn physical x0.75, special x0.88 and 2% a turn; paralysis speed x0.6; sleep 1-2 turns, once. Each adds 4 to 6 points of win chance, most against tough ones (7 to 8); fights stay at 9 turns. Nobody becomes unbeatable: the top stays Dragonite, Alakazam (highest 90%), Gengar, as before.
   - Styles: changing damage and defence alone gave one best style (Defend) and no circle. With +12% for the right one, Attack > Tricky > Defend > Attack each win 54 to 57%. Tricky doubles the chance of effects; those without such an attack get more critical hits.
   - Teams of three, one after the other, effects and HP stay: against a team one can see, the right styles win 57% instead of 49%, with the right order 66%. "A poisoner goes first" makes no difference by itself; the order matters through the matchups.
10f. Later (the user, 2026-12-26): the project gets a new name; none chosen yet. Best changed together with the web address, once
   - Without styles (`effects.mjs plain`, 2026-12-27): against a team one can see, the best order wins 58% instead of 50%, choosing three of six and their order 78% (perfect choices). Strongest: Dragonite 89%, Alakazam 88%. Recommended: no styles for now; the user has not decided yet
   - Six effects or nine, and moves that use them (`effects.mjs jobs` and `taught`, 2026-12-27). Measured: how much choosing the attacks for a fight adds over simply the strongest ones. As fights are now +2 points; six stronger effects and a Pokemon that sets up on purpose +5; the same with fights about 1.6 times as long +10. Nine effects: +8, not better. Moves that hit harder because of an effect: no measurable gain (+10 with and without), so only for fun. With fixed attacks effects add nothing to planning. Not checked yet: whether the stronger effects make somebody unbeatable. Attacks were taken from everything a species learns in any way (PokeAPI)
   - Six moves of our own (`tools/tricks.mjs`, 2026-12-27; NOT in the game, nothing decided), with the six stronger effects, setting up on purpose and fights 1.6 times as long. Evened out first; Hand over (+1.8 points) and Burst (+1.6) stay weaker than the others (+2.7 to 3.6) even at high settings. One in a team, thinking about who gets it and where, against giving it to whom it usually suits: a dull "hits 15% harder" +0.3; Hold on, Payback, Opener, Burst +0.6 to 0.7 (all within +-0.4 of the dull one); Hand over +1.6; Spread +3.7. All six, chosen for the team one can see: +7.1 (+-1.7) over the usual ones; without Spread +2.3; Spread for poison only +4.1. So moves that reach the next fight matter, those inside one fight are only flavor.
     Strongest one against one: Venusaur 91%, Arcanine 89%, Dragonite 89%. The best teams found win 97 to 98% against random ones; for three of the four strongest an answer was found that wins 63 to 76%, for one (Venusaur Hold on, Dragonite Spread, Arcanine Opener) only 43%. Styles on top of chosen moves: +1.9 (+-0.7), below the bar of 5: recommended to leave them out
   - Switching: the user's idea (2026-12-27; built, §17: also a pick when the other side's faints): as in the real games, one stays in until it faints, then the player picks the next one, seeing what is coming next with its type. Fights themselves stay automatic. No switching by themselves. Open: also a pick when the other side's faints (stay or swap)?
     Simulated (`tools/picks.mjs`), three against three. Wins with the first one and every later one picked by type alone / knowing how each fight would go: pick only when one's own faints 53% / 56%, when either faints 54% / 58%. With types counting as in the real games (x2 and x0.5 instead of x1.25 and x0.75; own type x1.25; one hit up to 50% instead of 40%): 56% / 59% and 58% / 63%. So for the type hint to help, types must count more. Not checked: what that does to the 30 numbered fights and wild ones
10g. To plan (the user, 2026-12-26): the attacks learned while leveling. Now: 3 per species at Lv.1, 5 and 10, nothing after that up to 50 except by evolving; all basic attacks are equally strong, and so are all charged ones
11. The stat card's nine pages: ✅ **five since 2026-12-27 (§13)**

12. World Expansion V2 (ten regions, peaceful XP, Rare Candy, XP Share, journal, abilities, special encounters, cake pops): **built 2026-12-28, only in the test version, waiting for the user's playtest (§19; device §20)**

The earlier economy-first plan is superseded.

## 11. Open questions

1. Release: keep, hide, or replace with retirement?
2. Retirement eligibility, confirmation flow and rewards.
3. The nest (a free egg every 12 h) is a placeholder egg source. Should it stay until catching or economy arrives?
4. Battle tuning after playtesting: ladder difficulty, XP rewards, number of daily activities.
5. Pets above level 50 (§7a): set them to 50 and keep the old level on record, or leave them?
6. Dragonair at level 45 (§5b Evolution), the XP curve for top level 50 and the pace targets.
7. Needs during an expedition (§7e): gentle rules also with the app open, or feeding out there?
8. Taking along a second Pokemon of a family already owned (§7h): allowed for now.
9. Friendship numbers (§7h): 3 hearts, 2 minutes between plays, 2 berries at most per Pokemon.
10. How lively an area should be (§7j): 3.9 wild Pokemon an hour, 2 around at a time.
11. A wild friend that comes home with a tired companion (§7i): keep, or drop the chance?
12. Bubble sizes, times and how often feelings are shown (§8b): first values.
13. Speed on expeditions (§9): the same for every species, to keep the schedule. Or let slow
    species walk slower and stand shorter, so the events still come at the same times?
14. Extra upstream animations and 8-direction walking (research 2026-12-14): import any?
15. Economy numbers (§10): prices, rewards, the ₽250 start, berry prices.
16. Passive training (§10d-e): ~25% and ~10% of interactive; the 5-hour wait; no XP for it.
17. Equipment art: ✅ drawn sprites (built and published 2026-12-25).

## 12. The cafe V1 (APPROVED 2026-12-26, implemented; all numbers first playtest values, `RULES.cafe`)
Code: `js/cafe.js` (rules, the room's walking), `js/brew.js` (making a drink), `js/cafeui.js` (all art, drawn
in code; the user may send drawn art later), `js/main.js` (screens). Kept in the v7 save as `cafe`; a save without it gets a new one.

- The third place to swipe to: habitat, pasture, cafe (and the expedition while there is one). Its dot is
  orange while somebody waits. Also an app tile.
- Customers: wild Pokemon that did not evolve from another, no legendary or very long ones. One at the start, then one every 20
  to 40 minutes, app open or closed, three at once, ten a day. They wait as long as it takes and never get upset.
- Making a drink: grind (three turns), espresso (hold, let go in the green), steam (rub up and down, let go in the
  green; not for black ones), pour (over the cup, what is drawn stays in the drink). No timer, no failing: one to
  three stars. STOP costs nothing.
- Recipes: espresso, latte, cappuccino. Oran Mocha, Sitrus Cold Brew and Pecha Latte are found by
  adding the berry to a basic drink; from then on they are on the menu and use one berry each.
- Pay: 8 to 17 by recipe, +2 for each star above the first, +2 for what it asked for. Any drink is welcome. A day of
  ten customers brings about 120 to 150 with the basic ones.
- Own Pokemon (tap the machine, or the companion behind the counter): 15, 20 or 25 energy by stars, two a
  day each. Every species has one favorite: joy 10, and the menu remembers it.
- It counts the moment the drink is ready, before it is served on screen.
- Not in V1: regulars, joining through the cafe, decoration, upgrades, snacks.

## 13. Screens for someone who can't read yet (APPROVED 2026-12-26, implemented)
Playtest: a five-year-old could do most of it, but there is much small text. One game, no children's mode:
**the first look is pictures and big buttons, the numbers are one tap deeper.** Signs are in `js/signs.js`.

- Apps: six big tiles (explore, cafe, pasture, battle, mart, bag) and MORE for the other eight.
- What the companion needs most stands over its head until it gets it: its framed face with a big sign on
  the corner (food, bubbles, moon, toy, star = can evolve); beside it when there is no room above. A tap on it goes straight to the snacks, the bath, sleep, the toy or the question.
- YES is a green check, NO a red cross, BACK an arrow, everywhere. Where the answer destroys something,
  green is the safe one.
- Stat card (APPROVED from previews 2026-12-27, built): five pages instead of nine. Main (needs, personality, friend,
  badges, a kettlebell while overweight), Level (XP bar, the next evolution as a dark shape), Training (four thick bars,
  the switch for passive training, TRAIN), Moves, Medals (with wins and streak). One tap deeper: "..." on Main (bond,
  weight, berry, age, slip-ups, best streak), "..." on Training (the six battle numbers), BY ITSELF (which stats).
  Pictures say what they are when tapped. Taken out: the second set of need bars, the effort counts, the 30 stage
  circles. Only BACK closes it. Releasing is only in the PC (§16); holding the companion itself does nothing.
- Text on redrawn screens is at least 16 px (size 1.9, about 1.5 mm on the device). Older screens follow one by one.
- Home from an expedition (built): its face with why it came (moon tired, arrow down fainted, house called), faces of
  whom it met (ball joined, heart played), what it brought, fights won, a new path. No sentences.
- Settings (built): five large rows; the credits and the version have their own page.
- Second round (APPROVED from previews 2026-12-27, built): speed is a running shoe (the bolt is energy). The two "while you
  were away" cards in pictures. Explore shows who lives in an area: a dark shape until it was met on an expedition (or
  owned at some time), then its face; `explore.met` in the save, a save without it starts empty. The PC has eight places
  of 90 px a page and big arrows. On the expedition bushes are 1.65 times as big, and a tap means the nearest thing
  within 70 px (was 30). Training menu with badges. A tap on a move shows what kind it is.
- Still with small text, not redrawn yet: battles, the bag, the mart, the cafe, meeting a wild Pokemon, the NEW messages.
- RESET GAME opens a question; only a 3 second hold erases.
- Before a fight: both stand in the arena facing each other, with the sprites of the fight, and one sign:
  EASY / FAIR / HARD with stars (16 tries of the real simulation). "..." shows attacks, numbers and energy.
  Lists and cards use the framed portraits, not enlarged thumbnails.
- During and after a fight: STRONG! / WEAK, thicker HP bars, a bar for XP, signs with numbers.
- Mart rows: picture, name, price; the rest is in the closer look.
- A drink for one of the player's own: it is seen close up, takes one long drink, the energy bar fills, then it
  shows how happy it is (more hearts and FAVORITE! for its favorite).

Art: the icon and cafe pack V1 (37 pictures, 2026-12-26). The big pictures are in `tools/icon_src/`;
`tools/icon_sheets.py` makes the sheets `icons/<px>.png`, and `js/icons.js` draws from the one that fits
the screen. `art(name, x, y, size)` says false while a sheet isn't there; the caller then draws its simple
stand-in in code. Yes and no stand on a white disc on their green and red buttons.

No clock and no streak at the top of the habitat, pasture, cafe and expedition (2026-12-26). The time is in
Settings, the streak on the last page of the stat card.

### 13c. Large pictures and buttons everywhere else (APPROVED 2026-12-27, implemented)
Bag, mart, equipment, cafe, wild meetings, battles, moves, team, types, results, pasture, nest, letting go. Shared parts are in `js/bigui.js`.
- No word under 1.9 (16 px), what is tapped is about 7 mm on the device, OK is always the green check mark, every button that decides something has a picture.
- **Levels are shown in every battle**: before, during, and on who goes next.
- **Who goes next**: swords = its best attack on the other one, shield = the other one's best attack on it (x2, x1, /2), green is good for the player.
- **Team**: tap in the order they should fight; the number says it. There is no GO FIRST and no tap on a small face any more.
- **Stages**: a tap on the stage (STAGE 19) opens the trail map, §13d.
- **Moves**: a tap on a move opens a page that says what it does, with USE IT.
- The goal of a rematch (Combat V2) is the heading behind "...". A trainer goes by its last name before the fight, by all of it when the fight starts.
- The last small ones followed the same day: STOP in the cafe and the bath, the question before erasing, the one-time cards, one Pokemon in the PC, scenes. Only the portrait viewer stays as it was.

### 13e. The painted pictures (three art packages of 2026-12-28; `js/paint.js`)
195 pictures replace what was drawn in code: finds, landmarks, abilities, regions, the island, scenery of the homes and
the 30 places, signs, treasures, medals, badges, training, bath, egg, the cafe's cake pops. Only pictures: places,
paths, hit areas, rules and saves are as they were.
- `tools/art_sheets.py` makes `art/<px>.webp` (32, 64, 128, 256; each picture reduced once per size) and
  `js/paintlist.js` from `tools/art_src/`. Pictures in layers and wide ones have files of their own (tub, bowl, case, board, island).
- `paint(g, name, x, y, size, { foot, turn, flip, tint })` draws from the sheet that fits and says false until it has come:
  the drawing in code stays as the stand-in. `onArt` throws away what was kept with stand-ins in it.
- States of one thing (berry bushes, treasures, eggs, flavours) are cut alike, so nothing jumps.
- Trees and rocks now stand and overlap: `inOrder` draws the nearer ones over the farther ones.
- On the devices each picture is a file on the flash drive (`device/artpack.py`, in `a.pak`, sent with `device/send.py`), read when it is
  shown and let go when memory is short (`device/paint.js` in place of `js/paint.js`: a new function there is needed in both). Without the files: the old drawings.
- Device speed (2026-12-28): sprite files keep only what shows of each picture (TPK3, `device/spritepack.py`; `send.py z` sends them): a tenth of
  the memory. The island and the stage map's road are drawn once and kept (`__kept`, shim.js). Easy/Fair/Hard stops trying as soon as the answer is
  certain. The Scenes menu makes one small picture a frame. Explore map 3 -> 62 frames a second, stage map 17 -> 30.
  `still(key, fn)` and `piece(...)` in gfx.js: parts that don't change are drawn once on the devices (cake pops, the fight behind a badge);
  the rays behind a badge and the finished cake pop stand still there (`CALM`). `device/still.txt` tests it, `cost` in host.cpp measures it.
- Original artwork made for TamaPoke, with AI assistance.

### 13d. The trail map (chosen by the user from four designs, 2026-12-27; `js/trail.js`)
Six roads of five stops, each in its own place (meadow, beach, oasis, forest, garden, volcano) and each ending at a gym,
the last one at the cup. A stop shows the strongest Pokemon of who waits there, a dark shape until it is reached; a check
mark or a star when beaten; red numbers are the rival. The road is gold as far as the player has come, and the first
Pokemon of the team stands at the chosen stage. A tap picks the stage; arrows or a swipe go to the next road.
Every visible change, also a small one, is shown to the user as a preview before it goes live.

**The battery** (user, 2026-12-28, B of three; `battery.js`, `RULES.battery`): only on the device. A small picture at the top of the menu,
no number: green, orange under 45%, red under 20%, a bolt while a cable is in. Under 20% without a cable a larger red one is on the home screen too.
`device/PokeDevice/battery.h` reads the power chip every 5 s and calls `__battery(percent, plugged)`; in a browser nobody does, so nothing shows.

## 14. Personalities (APPROVED 2026-12-26, implemented; numbers are first playtest values, `RULES.nature`)
Code: `js/nature.js` (all rules and habits), pictures `natureSign` in `js/signs.js`, the card in `js/main.js`.

- Six: playful, sleepy, hungry, cuddly, shy, brave. One per Pokemon, for life, kept when it evolves. Picked
  fully at random (the user's choice: no leaning by species). A save from before gets them on loading.
- Only for show: never needs, joy, XP, points, money or fights. None is a bad one to have.
- It shows in: how it strolls (on top of its species, §9); a habit every 20 to 45 s while on screen (dashes and
  the ball, a nap at the cushion, the feeder, coming close, keeping apart, blows at the bag); what is on its
  mind when content (§8). Any need, friend, equipment session or the player comes first.
- A touch on the ground: a cuddly one comes to the finger; a shy one steps back. From bond 25 it
  trusts the player: it waits, tiptoes closer and stops about 80 px away, blushing. It never acts like a cuddly one
  (it did at first, and the user took a shy one for cuddly). Petting a cuddly one: hearts all around. A brave one is proud after a ladder fight, won or lost.
- Found out: not told at first ("?" on the stat card). After 8 cares, each at least 15 minutes after the one
  before, a card says it once. From then on its picture stands by its name and on the stat card.
- Saved per Pokemon: `nature`, `natCare`, `natAt`, `natKnown`. The save version stays 7.
- Test page: "Its personality" sets it, discovers it, and sets the bond.
- Step two: best friends, §15.

## 15. Best friends (APPROVED 2026-12-26, implemented; numbers are first playtest values, `RULES.friends`)
Code: `js/friends.js` (rules and what they do together); card and stat page in `js/main.js`.

- Two that are in the pasture together get closer every minute, app open or closed; playing together counts as
  45 minutes. At 1440 minutes (about a day) they are best friends. It never goes down; nobody dislikes anybody.
- One best friend each. Of several pairs that are close enough at once, one is picked at random. When one is
  released, the other may find a new one.
- A card tells it once, in the pasture, with both faces and a heart. From then on the friend's face is on the
  first stat page.
- Every 30 to 60 s on screen: a walk side by side; a nap side by side; or just being pleased with
  each other. Needs, play, equipment and the player come first; habits (§14) wait for it.
- Only for show, as personalities. Kept when one becomes the companion; they meet again in the pasture.
- Saved with the game as `pals`. The save version stays 7.
- Test page: "Make two best friends", "Start over".

## 16. The PC (APPROVED 2026-12-26, implemented; numbers in `RULES.pc`)
Code: rules in `js/game.js` (`store`, `takeOut`, `swapPc`, `takeIn`), screen in `js/main.js` (`renderPc`, `pcTap`).

- The team stays at 4 (eggs included). The PC has 30 places, 15 to a page, as framed faces. In Apps, behind MORE.
- They rest there: no time passes for them, no needs, no training. Everything about them stays, best friends too.
- A Pokemon that joins while the team is full goes to the PC. Only when both are full it is "no room".
- With a full team, TAKE IT OUT asks who takes its place. If that was the companion, the new one is the companion.
- Only at home, never during an expedition (looking is always possible). Eggs stay with the team; the nest
  still needs a place in the team. At least one hatched Pokemon stays with the player.
- Releasing is only possible in the PC: a 3 second hold, then the question. No longer on the stat card.
- If the team is ever empty, the first one from the PC comes out; an egg only if nobody is left at all.
- Saved as `box` beside `pets`, always written together. The save version stays 7. A game from before the PC
  that opens a save with one would forget who is in it: never go back to an older version.
- Test page: "10 more in the PC", "Empty the PC".

## 17. Battles of teams (APPROVED 2026-12-27, implemented; numbers are first playtest values, `RULES.battle`)
Code: `js/teams.js` (all rules), the screens in `js/main.js` (`startBattle`, `renderChoose`, `renderTeam`).

- Up to three on each side; the ladder brings as many as the player. Fights stay automatic, one against one. When either
  side's faints and there is a choice, the player picks who goes next, seeing who stands or comes next with its type.
  The one standing may stay. HP and charge stay as they are. No undoing, no switching during a fight.
- TEAM on the screen before: who comes and in which order; the companion stays the companion. By itself: the companion,
  then the strongest others with 20 energy, as many as fit (user, 2026-12-27; before: only up to 4 levels below the stage).
  Asleep is fine: it wakes when it is sent in and may doze off again after. One without a type comes too and the screen asks for
  the type first; after LATER it stays out until the app is closed. Taking somebody out makes the team smaller; otherwise it
  is filled up again when somebody is too tired. With one Pokemon it is as before.
- Who goes first (user, 2026-12-27): one tap on a face of the team before the fight, or GO FIRST in TEAM; the others keep their
  order. The chosen team is remembered until the app is closed.
- The stage's own opponent comes last. The ones before it are fixed for each stage, have different types, and are tuned
  (`mateTune`) so that three against three with careless picks is about as hard as the stage alone was; picks by type win up to 15 points more.
- Everybody pays energy and food when first sent in. All who fought get XP, joy and bond; money and the stage once.
  The result is written when the last fight begins, before it is seen. Closing the app before that: only the costs.
- Types count as in the real games: x2 and x0.5 (was x1.25 and x0.75), "immune" x0.5; own type x1.25 (was x1.1); one hit
  takes at most half (was 40%); damage 12% lower so that fights last as long as before. Also in wild fights: how many a companion wins there stayed the same.
- Wild fights on expeditions stay one against one.

The Battle Tester (`battle.html`, `js/testbattle.js`): two teams, 1000 battles with the game's own rules, a table of
one against one, other type strengths to try, and WATCH, which plays one in the test game. It only reads the real save (MY POKEMON).

In the game since the evening of 2026-12-27 (the user; not on the device; the test version has a button for it): in a fight both face
each other at an angle, mine up-right seen from behind, the other one down-left, with the native sprites (all 151 have
them; 122 have no fainting and blink as before). Fainting is only drawn to the left: mirrored for mine.
The winner looks straight down. On the screen before the fight: turned towards each other and the player.
Code: `ui.angled`, `drawAngled` in main.js. Not decided for the game. The device has no native sprites on it: needs its own files.

## 18. Combat V2 (user brief "Combat Expansion V2", 2026-12-27; on in the game since the evening of that day, by the user's wish)
Everything is behind `RULES.v2.on`, which only `testlab.js` and the Battle Tester set. Off, the game fights exactly as in
§5 and §17. All numbers are first values, in `RULES.v2`; what each move does is in `js/movebook.js`.
Code: `movebook.js` (moves, learning, equipping), `movepools.js` (generated by `tools/gen_pools.mjs` from PokeAPI's
tables: only moves its own family can learn), `combat.js` (the fight), `teams.js` `bout2`, `journey.js` (trainers), `combatui.js` (drawing).

**Moves.** Three places as before: two basic, one charged that fires by itself. A species learns ten: Lv 1, 5, 8 (an early
trick, so there is a choice from level 8), 10 charged, 15, 20 charged, 25 (for the team, or healing), 30, 40 charged, 50 (a mastery move:
another way to fight, such as Hyper Beam that needs a rest, Explosion, Reversal, Substitute, Rest). What a Pokemon knows follows from its
species, its earlier forms and its level, so nothing is lost by evolving and nothing new has to be saved but the choice (`kit`, null = by
itself). Choices that no longer fit are filled in. One of the two basic moves has to do damage. Stat card page 5: tap a move to change it.
**Reading about a move** (user, 2026-12-28, layout A of three): its name and type, one sentence of its own about what it looks like (`movetext.js`,
209 of them), a bar for how strong it is (full at `RULES.v2.fullBar`), and one line with a picture for what else it does. That line
is made from the numbers of `movebook.js` (`does` in `combatui.js`), so it cannot disagree with the fight.
Kinds: steady, strong but less accurate, quick (first in the first round, next turn sooner), charging, status, guard, boost, healing, team.

**Conditions**, one at a time, never refreshed, then 3 turns of immunity: poison 7.5% per turn for 4; burn physical attack x0.55
and 3% per turn for 4; paralysis speed x0.5 for 4; sleep 1-2 missed turns. **On itself:** guard x0.55 damage for 3, focus x1.6 for 3, recover 30%.
Each such move at most twice in a battle. Good effects end with the fight, conditions stay. After 22 turns every hit grows 12% per turn.
**Choosing:** the full charged attack always fires. Else a draw between the two basic moves, weighted by what they are worth now (damage, type, accuracy, HP, effects, turns left, charge).

**For the team:** once per Pokemon, costs no turn, one gift and one trap wait at a time. Baton Pass: charge; Reflect: protection; Wish: 40% HP; Helping Hand: x1.4
for 3 turns; Stealth Rock: 18% to the next opponent; Roar: the next opponent charges later. It works when the next one comes in.
Left by the side with more Pokemon standing it is worth 60%. With nobody waiting, the move does something similar for its user.

**The journey:** the same 30 stages, levels and unlocks. 18 trainers with seven ways of fighting, gyms at 5, 10, 15, 20, 25 (rock, water, electric,
grass, psychic; one type each), a rival at 3, 8, 13, 18, 23, 28 whose team evolves, the championship at 30. Badges follow from the stages
already beaten, so nobody starts over. Strengths (`tune`) keep each stage about as hard as it was; gyms a little harder.
Rematches: a star per stage for a goal (three types, only two, nobody faints, a team move, one of the gym's type), +80 money once. Gyms and the rival bring another
team at the player's level (the average of the team), in the forms of that level, about 60% on average for a usual team, 37-79% depending on trainer and level (`rematch.tune`); the screen says REMATCH and every trainer's level; the title is defended against five challengers in turn. Saved as `player.journey { stars, cups }`.
Regular trainers keep their level for good (user, 2026-12-27): there new Pokemon catch up; their stars being easy later is accepted.

**Personalities** (§14) like some kinds of moves 30% more: brave strong and boosting, shy guarding and healing, sleepy status, playful quick and
charging, cuddly team and guard, hungry charging and healing. No stats. **Friends** (§15): half a day together in the pasture (or best friends) in the same
team: +10 charge on first coming in, best friends also x1.1 for 2 turns, and their face shows it. Fighting together counts as 45 minutes.

**Types:** x2 / x0.5 as in the game; the switch tries x1.5 / x0.75. "Immune" and the own-type bonus stay.
**Test tools:** test page "Combat V2" sections; Battle Tester: moves, personality, friends, trainers, "Compare old and new".
**Simulations** (`tools/v2sim.mjs shape|jobs|roles|builds|matters|choosing|strong`, `tools/v2tune.mjs`): see the numbers there; the main ones on 2026-12-27:
fights 6.9 -> 7.1 turns at Lv 5, 8.6 -> 10.0 at Lv 50; ways of fighting win 45-56% against each other (team moves best at Lv 40, speed weakest; at Lv 12 all 47-52%);
personalities 48-53%; best friends +0-3 (more with x1.5 types); moves chosen for an opponent +5; training 25 against 10: 90% (as before); x1.5 types change little.

**Provisional:** personality-to-moves mapping, burn also hurting, gym types, names, star goals, all numbers. A fight's row of balls no longer shows who loses before it is seen (only with V2; the game still does).

**On the device** (user, 2026-12-27): V2 and fights at an angle are on there; the web game still has V2 off. `device/pack.py` switches
V2 on in the device's copy. The sprites at an angle are their own file on its flash drive (`device/nativepack.py`, sent by `device/send.py`, the save
is not touched; without that file fights are from the side); the animations chosen in the studio (`anims.json`, published 2026-12-27) are in it too. It clears its memory itself when little is left (`shim.js` keepRoom).

**Small fingers** (playtest on the device, 2026-12-27): the four care buttons are 76 px wide (were 48; 7.3 mm on the 1.75 inch screen), the
nearest one counts up to 14 px beside it. The bath waits for a missing sprite instead of ending.

### 18a. Later (recorded from the brief, NOT to be built yet)
- One species-appropriate expedition move or passive effect per Pokemon.
- More moves after playtesting. More trainer journeys and regions. More advanced team combinations.
- Battles of two against two at once, as a separate experiment.

**Trainers as pictures (the user, 2026-12-28), on the devices only.** When a fight starts the trainer has the whole screen, on the stage screen it
stands between the two Pokemon (no name), and the stops of the road show the trainers (not reached yet: a dark shape). `js/trainerpic.js` is
empty on the web, which keeps the names; `device/trainerpic.js` reads the pictures from the flash drive. They are the user's own copies for
these two boards and are neither in this repository nor on the website.

## 19. World Expansion V2 (user brief of 2026-12-28, APPROVED; built, ON ONLY IN THE TEST VERSION; every name, level and number is provisional)
Goal: raising, exploring, battling and the cafe are equally valid, and Pokemon can be found on purpose instead of waiting for eggs.
Switch: `RULES.world.on`, false in the game and on the device. Only `testlab.js` (test.html) turns it on. It goes into the game when the user approves the test build.

- **19a. Peaceful XP (built; `RULES.world.xp`, `js/world.js`).** From befriending, new areas, landmarks, species met for the first time, gathering, treasure,
  meals, baths, cleaning, toys, cafe customers and treats. Safeguards: a wait and a daily limit for each Pokemon; care counts only if it was
  needed; nothing for tapping or for existing. This replaces the rule in §5b while the expansion is on. Befriending gives XP by the wild one's level, at most 5 above the companion.
  Pace (`tools/peace.mjs`): about as many days to Lv.50 as with fights, held between 0.75 and 1.35 times by a test. Playing both ways is faster than either.
- **19b. Rare Candy, XP Share (built).** Candy: exactly one level, no training points, never above 50; from treasure spots, full journal pages and the Mart (600).
  XP Share: bought once (2500), switched on and off in the bag. The one that earned the XP and all that fought get 100%, the rest of the team of four 50%.
  The PC is paused and gets none; training points are never shared; candy is not shared.
- **19c. Cake Pop Station V1 (user brief and approval 2026-12-28; `js/cakepop.js`, `js/cakepopui.js`, `RULES.world.pop`).** No cafe levels, no cafe XP: money buys equipment, equipment opens things to do.
  The station costs 500, once: the counter's front becomes a wooden display case, a chalkboard goes up; every flavour fills its place in the case, warm lights come with the second. The cozy wooden look stays, no recolouring, few buttons (the user). It brings chocolate; strawberry and vanilla are recipe cards (150 each, provisional).
  With it about half of the customers ask for a cake pop they can have, the first one after buying surely. It pays 13-19, and 2 more if asked for, as with drinks.
  In the room one taps the things themselves: a customer (its order, large, one button makes it; something else instead still works), the case or before that its price sign (bakery), the coffee maker (drinks).
  One button, a face with a cup: something for one's own, which one, then a drink or a cake pop.
  Making one: roll over the board (crumbs stick, it gets round), drag the stick in, lower it into the bowl, put on sprinkles, stars, hearts. No timing, nothing fails, letting go loses nothing.
  For one's own: food and joy, two a day each. The save: `cafe.station`, `cafe.pops`, `cafe.popFirst`, only once bought.
  Temporary art. To be painted, most useful first: the station, three cake pops, the bowl, the cake ball (rough, round), the board, topping pots, order ticket, pointing hand.
- **19d. Ten regions of three areas (built; `js/regions.js`, pictures `js/regionart.js`, screens `js/worldui.js`).** Levels say how hard fights are, never who may go there.
  Areas are data: one of eight layouts (`tools/layouts.mjs`, half of them mirrored), a landmark, a treasure spot, things to gather, inhabitants. Shared parts draw them, each region in its own colours.
  Explore opens a map of the regions; unknown ones show "?" until a pathway is found.

| Region | Levels | Areas | Found there |
|---|---|---|---|
| Forest | 1-15 | Forest Entrance, Woodland Trail, Deep Woods | herbs, mushrooms |
| Meadow | 3-20 | Flower Fields, Rolling Hills, Hidden Grove | flowers, honey |
| Coast | 5-25 | Sandy Beach, Tide Pools, Secluded Cove | shells, pearls |
| Wetlands | 10-30 | Riverbank, Marsh, Misty Lake | water lilies, roots |
| Caverns | 15-35 | Cave Entrance, Crystal Cavern, Underground Lake | stones, fossils |
| Ancient Ruins | 20-40 | Forgotten Garden, Old Sanctuary, Hidden Chamber | shards, relics |
| Mountain | 25-45 | Foothills, Snowy Pass, Frozen Summit | snow berries, crystals |
| Volcanic Highlands | 30-50 | Hot Springs, Ashlands, Volcanic Crater | minerals, warm stones |
| Research Facility | 35-50 | Exterior Grounds, Research Wing, Restricted Chamber | parts, chips |
| Safari Zone | 15-40 | Open Grasslands, Watering Hole, Quiet Sanctuary | feathers, photos |

  On an expedition the map leads to any area found (HP, finds and the clock stay; no energy), not while a beaten Pokemon waits for an answer.
  Pathways (the user, 2026-12-28): grown over until found, then the trees part and the way appears; the sign's board points along its way (`wayOut`), a picture on top if it leads to another region.
  Every sign has a way on the ground. The game without the expansion keeps its old signs (arrow always right) until the user decides.
- **19h. Discovery (the user chose clear hints, 2026-12-28; `trek.js`, `RULES.world.discover`; first the Forest, all ten regions since 2026-12-29).** Things are not on show, they give hints: a bush loses leaves (its berries show when searched),
  grass moves (a wild one or a berry, not told apart), a glint lies on the ground, footprints lead out where a path is. Four hints at a time, the next when one was found.
  A tap anywhere: the companion walks there and searches; nothing there but something close by: "!". In passing it notices things too. Left alone it goes where the hints are.
  What lies on the ground is somewhere else on every visit. Landmarks always stand there for all to see (the user), found paths stay. While away nothing changed. All wild ones that can hide do.
  On snow, sand and pale floors the glint is golden, on dark ground the footprints are light (`PALE`, `DARK` in `areaart.js`).
- **19e. Who lives where:** [ACQUISITION.md](ACQUISITION.md), made by `tools/coverage.mjs`. Every family can be had without a random egg; tests hold that.
  The special ones never ask for a fight (the user, 2026-12-29: everything can be collected without combat). The birds come when their region's journal page is full: landmarks, things, everybody met.
  Mewtwo: the Research Facility's page and the three birds; Mew: all 30 landmarks. In the journal a dot for each part. Those that joined or are around stay; eggs are as they were.
  The trail (approved 2026-12-29; `signAt`/`seeSign` in `world.js`, pictures `js/legendtrail.js`): once that is done it leaves three signs, one a day, each in another area of its region, the last where it lives; Mew's are anywhere.
  They wait, nothing is lost by missing days. The companion only goes there when the player taps it, so nobody misses it. The day after the third it is there; if it leaves it comes back (`againH`) without a new trail.
  The map and the area's row show a star where something waits; in the journal its shadow gets clearer with every sign. Signs: Articuno icy claw prints, a huge shadow, a snowstorm; Zapdos scorched ground, sparks, a thunderstorm;
  Moltres glowing prints, embers, a red sky; Mewtwo floating stones, the lights go out, a purple shimmer; Mew bubbles, a giggle in a bush, it slips away. In the save: `x.leg[dex].signs` and `day`.
- **19f. Safari Zone.** A region like the others: befriending, fights and catching (the user, 2026-12-28; until then it had no fights). No steps, fees or special balls.
- **Wetlands on the devices:** the wide mist lies still there and small wisps go by (`device/pack.py`): drifting, it made them paint 28% of the screen in every frame, other places take 6-12% (`cost` in `device/host.cpp` measures it).
- **19g. Abilities.** One each, by its first type: water, digging, plants, strength, electricity, sixth sense. The right one opens the treasure spot of an area
  (the rare find, sometimes a candy). Everything else is there for all. Later: by species instead of type.
  Shown (the user, 2026-12-28; `js/skillui.js`): a sign next to the level on the stat card (a tap: name, what it opens), at the top left while exploring, on the card of a wild one.
  A treasure the companion can't open shows who of one's own could, or three examples. A landmark flies into its page. Not wanted: signs on the page before leaving, first-time picture bubbles.
- **19h. Journal.** A page per region: three landmarks, two finds, species met, clues to the special one. A full row of landmarks gives a candy, both finds 250 coins, once.
- **19i. Special ones.** Articuno (Frozen Summit), Zapdos (Research Wing), Moltres (Volcanic Crater), Mewtwo (Restricted Chamber) come once the landmarks of their region are found;
  Mew after 12 landmarks, every day in another known area (it glitters on the map). Win it over (5 hearts) or beat it, then invite it. It stays 90 minutes and comes back 20 hours later. One of each at a time.
  Not in fights before it is asked, not lost by losing. Eggs are unchanged and can still be legendary.
- **19j. Joining level.** Whoever joins is at most 5 levels above the best Pokemon owned: a strong region is no shortcut past raising them.
- **19k. NOT to be built (the user, 2026-12-28):** lasting friendships with wild Pokemon in any form: no memory of earlier meetings, no friendship lists or meters, no visitors through friendship.
- **19l. The save.** One new field `world.x`, and `peace`, `pops`, `popDay` for each Pokemon, only when used. Opened without the expansion, everything unknown is kept aside (`kept`) and is back later.
- **Later, not decided:** finds as cafe ingredients, evolution stones that do something, regional weather, more kinds of baking.

## 19b. Livelier to watch (the user, 2026-12-29, "all 4 seem good", after moving previews; `RULES.lively`, on in the test version and on the devices)
For who watches more than fights. Before: at home nothing beyond small habits happened unless the right item stood there; in the pasture one pair in ten minutes.
- **Just for fun (`gearlife.js` play):** while somebody watches, each uses any piece that stands there about once a minute, training pieces and the
  cushion too, never the same twice in a row if there is a choice. No joy, points or waits; not below 25 in any need. The sessions that do give something
  stay as they were (§10c), also when nobody watches. A piece tapped by the player goes first.
- **Friends (`play.js`):** two pairs at once; they play again after 2-4 minutes. Joy and getting closer count no sooner than before (10-20 minutes).
- **Visitors (`visit.js`):** one from the pasture, the best friend a little likelier, walks in, both greet and play, use something, say goodbye. First after
  25-45 s, then every 2.5-4.5 minutes, for about a minute. Only for show: it stays one of the pasture, nothing is saved. A tap makes it happy.
- **The first ball:** once for everybody who has none, in a free place or in storage (`player.gift`).
- **Training by itself (instead of the numbers in §10d):** 2.4 points a session at home, 0.9 in the pasture: 6.8 and 2.9 a day, all four on (by hand about
  13.5). On for everyone the player never decided it for (`p.ptSet`), once a piece to train with stands somewhere.
  When a session on screen gives whole points, a sign with the stat's picture and "+2" rises over its head (user, after a preview).

## 19c. Care buttons along the bottom (the user, 2026-12-29, idea A of a preview page; `RULES.careRow`, on in the test version and on the devices)
Tapping the companion no longer puts four circles around it. They sit at fixed places in a curve (`ROW_SPOTS` in `radial.js`): food and play left, sleep and
bath right of the menu button, which stays and opens the menu straight away. The name is at the top, sending it to the pasture is a round button at the top
right, far from the rest. The foods take the same four places. EVOLVE and goodbye, and TOO HEAVY, are under the name. A Pokemon that stands behind the
buttons, or under its name, the pasture button or EVOLVE, steps out while they are open; not while it rests on its cushion. The real web game keeps the old circles (§5f) until approved.

## 19d. Switches on the training page (the user, 2026-12-29, idea A of a preview; `RULES.trainRow`, on in the test version and on the devices)
The TRAINING page of the stat card has a switch beside each bar, under BY ITSELF: green, it trains that by itself. The page behind "BY ITSELF" and the one
switch for everything are gone (`flipStat` in `gear.js`; `pt.on` is now "any of the four"). Who had the big one off shows four grey ones. The real web game
keeps the old page until approved.

## 19e. Speed while a friend visits (2026-12-29, measured on device 1)
Freezes of a quarter to half a second came from three things: `resolve` (`anims.js`) called itself through a closure, which left scraps with every Pokemon in
every picture until the engine had to stop and clear up (now a loop: none left at home, in the pasture or on a trip); looking for free places (`randomSpot`
now remembers 48 per place, as long as nothing there moves; `Visits.way` stops at a good one); and all files of a Pokemon unpacked in one frame (the device
now reads the further ones one after the other). Before: worst 492 ms, 29 to 43 pictures a second. After: 34 to 46 for most of a visit, at most one hitch of
about 240 ms when it arrives. Alone it is about 48.

## 20. Device audit for §19 (2026-12-28; made before the expansion, for version 41d528f on the 1.75C; what is built since: §20b)
M = measured or counted from the real files, C = calculated from them, E = estimate, S = maker's specification.

| What | Total | Used | Free |
|---|---|---|---|
| Flash chip | 32 MB (M) | | |
| App part | 3 MB (M) | 2.73 MB: firmware 1.41, game code 0.78, icons, equipment and animation list 0.54 (M) | 0.27 MB (M) |
| Flash drive | 28.9 MB (M) | 20.3 MB files only the original TamaPoke reads; z.pak 5.5; a.pak 1.9 (M) | about 1.1 MB (C) |
| Fast memory (SRAM) | 512 KB (S) | | 81 KB while playing (M) |
| Large memory (PSRAM) | 8 MB (S) | game code and objects 2.6-3.1 MB, loaded files 0.8, two screens 0.85, up to three backgrounds of 0.42, sprites | 0.9-1.5 MB, lowest 0.68 (M) |

- **Sprites:** z.pak packed: sprites and movement 3.7 MB, portraits 1.7 MB (M); a.pak: fights at an angle. All 151, shiny too: legendary Pokemon need no new sprites.
- **27 areas:** three cost 13 KB of drawing code and 4 KB of data. 24 more: about 0.14 MB as code (C). As packed pictures 8-19 KB in 64
  colours or 13-32 KB in full colour each (M on ten scenes), so 0.2-0.8 MB. Flash is not the limit.
- **Other growth (E):** icons and items 0.1-0.3 MB, bakery 0.03-0.15, moves and data 0.01-0.03. All of §19: about 0.3-1.3 MB.
- **The limit is the large memory.** Code that is loaded stays loaded. A background needs 424 KB in one piece; the lowest seen was 431 KB in one piece.
- **Save (C):** 6.7 KB now. All of §19 with 34 Pokemon: 56 KB if simply added, about 23 KB if empty fields and visitors that have left are not
  written. The device keeps about four copies while saving (E). Flash wear at a save every 5 s, day and night: 0.3 years with 1.1 MB free and
  56 KB, 7.9 years with 23 KB and the old files gone (E).
- **Simulation:** areas are brought up to date only when looked at (`refreshWild`); 27 areas cost no more time than three (from the code).
- **More storage:** no card slot on the 1.75C (S: not in the maker's list; upstream README: none). The 1.75 has one, but 16 MB of flash.
- **Not measured yet (the device was not connected):** memory per screen, how long writing a large save takes, exact free flash.

### 20a. Recommended architecture (PROPOSED, NOT IMPLEMENTED)
- One game for both, as now: same rules, same save. The device may only differ in how things are drawn and loaded.
- A region is a data file (areas, inhabitants, finds, scenery as a list of shared pieces), read when it is entered and dropped when it is
  left. One drawing routine for all; no code per area. The list of regions and what is found stays loaded.
- Icons, equipment and the animation list move from the app part to the flash drive: 0.54 MB more room for code.
- Remove the original TamaPoke's files (20.3 MB). Its job as a safety net goes to the last version of our own game that worked, kept on the computer.
- Save: only what differs from the default; friendships per species, not per meeting. New fields are optional, so old saves open. An older
  version drops areas it does not know: update the device before a newer save goes onto it.

### 20b. After building it (2026-12-28, on the computer; the device was not connected)
Computer build with the device's own engine and compiled code; nothing here was measured on the board.
- **App part:** 2,917,408 of 3,145,728 bytes with the expansion off, 228 KB free. The normal device build leaves its drawing code out (`pack.py`; `WORLD=1` packs it, only for tries on the computer).
- **Pictures:** with it off, all 116 check pictures are the same as before it, also when short of memory. With it on, all 30 areas, the map, the journal and cake pops draw without an error, also when short of memory.
- **Working memory of code and objects** (computer, 64 bit): 3.84 MB before, 4.03 off, 4.38 on. On the board that is about 0.13 MB more when off and 0.4 MB more when on (E). The lowest free seen
  there was 0.68 MB and one background needs 0.42 in one piece: **switched on as it is, it would be too tight.** Before it goes onto the device: load a region's data and drawing code when it is entered and drop them after, then measure on the board.
- **Save:** 4.8 KB for a small test save, 18.3 KB with every area visited and everything known.
- **Areas kept as pictures:** at most four in the web version; the device drops the oldest by itself.
- **Flash drive:** `device/clean.py` removes the original TamaPoke's unused files (about 20 MB) after checking the backups. Not run yet: needs the device.

### 20d. Time on the devices (the user, 2026-12-29: "B sounds good"; `js/morning.js`, `RULES.morning`)
- The board has no clock chip (looked for on its wires: none). Really off, its time stands still, and with it everything that waits for hours or a day.
- **A new morning:** turned on after it was off (power gone, not a restart or a new program), it is 7:00 of the next day, if there were 30 minutes of play
  since the last such morning. Only minutes with a touch in the last two count. The game catches up as after any time away. Web pages never do this.
- **Sleep:** a quick press of the top button turns the screen off; without a cable the processor sleeps too, its clock goes on, and the game is back at once.
  Once a minute it looks for a cable; on the cable it stays awake. The USB plug is let go before the sleep, or a computer gives up on it.
  `RESTED` over USB tells how long the last rest was and the battery before and after. Asleep for 89 minutes (device 2): 4015 to 4012 mV, well under 1%; a whole night is not measured yet.
- The time set over the cable never turns the day back: a clock that is days ahead only gets the right hour.
- Measured the same day: Forest with hints 27-29 frames a second; the signs 12-33, the third ones (weather) 12-29, for a few seconds.

### 20c. On the devices (the user, 2026-12-28), measured on the board
- The device build has the expansion on; `NOWORLD=1` packs it without. **The real web game keeps it off** until the user approves it there.
- No loading per region was needed. Memory was found elsewhere (free at rest: 1.0-1.3 MB before, about 2.3 MB without backgrounds now):
  - Compiled code runs from the flash instead of a copy in memory (`romnames.h`, `engine.py`; same speed) and has no debugging details: 0.6 MB. `KEEP_LINES=1` keeps the lines in error messages.
  - Every icon is read by itself when shown, not the two whole sheets: up to 0.6 MB. The little pictures of the Scenes menu leave again: 0.3 MB.
- **It does not give up** (after a crash of the user's on 2026-12-29: "GAME STOPPED, too many errors", on tapping the best friends card; not found again in
  340 replays, memory is the likely cause: 165 KB free at the least after long play). One failure never stops the game, not even in its own clean-up. After three
  bad pictures in a row it frees all it can, after eight it goes home, after 21 it saves and starts again by itself; only if that does not help the screen says so.
  The last four errors stay in the save (`tp.err`): `JS __errs()` over USB, with the screen, the memory and how long it had been on.
- After long play free memory is in small pieces. Two backgrounds have fixed places, taken at the start; a third is kept only while there is plenty.
  A sprite there is no room for is tried again every half second, instead of running out of memory.
- Looking for scraps takes a fifth of a second: below 1 MB only when something has piled up.
- Tested without a restart: all 30 areas, map, journal, cake pops, a fight, 400 random taps: no error, least 0.3 MB free. App part 2.85 of 3.15 MB.
- Speed: 20-25 pictures a second in the new areas, as elsewhere; coming into an area takes 1 to 1.6 seconds, as in the old ones.
- **Known limit:** four species have sprites of 300-484 KB in one piece (Onix, Gyarados). Two of them in the pasture at once: one may show "..." for a while.
  To solve it, their files would have to be split.
- `__held()` lists what takes the memory, `__mem()` how much there is.
- **Still things are stamps** (`js/stamp.js`, 2026-12-28): bushes, signs, treasures, landmarks are drawn once and then copied; glints and
  butterflies take sines and colours from tables and, on the device, move 11 times a second. Exploring there: 12-18 pictures a second before, 26-45 after.
