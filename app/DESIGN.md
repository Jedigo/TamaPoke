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
- Approachable and relaxing; avoid needless micromanagement and feature bloat.
- Individual Pokémon matter.
- Systems are modular and data-driven where practical (undecided rules live in `js/rules.js`).
- Existing saves always keep working, and no pet is ever deleted by a migration.
- Keep the ESP32 hardware's limits in mind without unnecessarily restricting the web version.

## 2. Current implementation (preserved)

Installable PWA, offline play, saves on the device, automatic updates. A top-down
living habitat with autonomous movement and chatter, a care panel per pet, need
alerts, 8 scenes, day/night lighting, the Pokédex, the minigame, the training bag,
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

## 5. Battles (APPROVED direction, NOT BUILT)

- Pokémon fight **automatically**. The player is the trainer, with no move selection during combat.
- Short and fun to watch: animated attacks, hits, dodges, victory reactions.
- Care, training and development influence performance; randomness adds uncertainty.
- The first version is **1v1**. No turn-based or manual move-selection prototypes.
- UNDECIDED: stats, damage formula, moves, type advantages, special abilities, team battles.

## 5a. Battles v1 (APPROVED as proposed 2026-12-11, implemented; numbers PROVISIONAL)

Apps → Battle. All tuning numbers are in `RULES.battle` (`js/rules.js`); the engine
is `js/battle.js` (pure logic: the whole fight is resolved first, then animated).

What was built on top of the proposal below (provisional choices, open to change):
- Ladder: 30 stages, wild level = 5 × stage. Opponents come from a strength-sorted
  species list, a boss every 5th stage (+10%), and a legendary on stage 30.
  Cleared stages can be replayed with the < > arrows.
- Only habitat pets fight. The result is applied when the fight starts, so closing the app can't undo it.
- Each fight, each side rolls a "form" of ±12% (good or bad day), so upsets happen.
  One hit takes at most 40% of max HP, so fights last at least 3 exchanges.
- No timer: energy is the only limit. Each battle costs 15 energy and a pet needs at least 20, so about 4–5 fights before it needs rest or care. (`cooldownMin` in `rules.js` can bring back a rest timer.)
- Win: bond +3, joy +10, +2 training to a random stat (ATK/DEF/SPE). Loss: bond +1, joy −5, +1 training.
  Either way: energy −15, food −10.
- The fighters face each other: right-facing battle sprites (`bNNN.bin`), mirrored for the opponent.
- Tap during a fight for 3× speed. Wins and losses show on the stat card's battle page.

**Stats: reuse what exists.** The firmware already gives each pet
ATK / DEF / SPE = species base × genes + level + training. Training already feeds them:
the punching bag → ATK, the minigame → SPE, good care → DEF. No new stat screens.

**Condition at fight time** (care matters): needs, bond and mood scale performance,
for example ±15%. A hungry or tired pet fights worse. A sleeping pet or an egg can't fight.

**The fight** (about 20–40 s, watched, no input):
- Turn order and dodge chance come from SPE.
- Damage ≈ ATK vs DEF with ±20% randomness, plus a small crit chance.
- HP comes from level + DEF.
- Animations use the PMD actions already in the sprite files (attack, hurt, hop/dodge,
  pose for victory), plus code-drawn hit effects.

**Opponents (first version):** a **Challenge ladder** of stages with wild Pokémon
whose level and stats rise step by step. A wild encounter system can come later with expeditions.

**Costs and results** (keeps it relaxing):
- A battle costs energy and some hunger; there's no permanent harm and no death.
- Winning raises bond/joy and gives a small training boost. Losing gives a smaller boost and a sad reaction.
- A per-pet cooldown or daily limit, so battling doesn't replace care.

**Not in v1:** type advantages, special abilities, teams, items, catching.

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
3. **Automatic battles** (moved up 2026-12-11)
4. Care, autonomous behavior and personalities
5. Growth, training and evolution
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
6. Battle balance: level is age (+1/hour, +24/day), so an older pet climbs the ladder
   mostly by waiting. Should level weigh less in battle stats, or should growth change (roadmap phase 5)?
7. Battle tuning after playtesting: costs and rewards, ladder length and steepness.
