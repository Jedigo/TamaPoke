// Game rules that are still being decided live here, in one place, so they can
// change without touching the game code. See app/DESIGN.md for what is approved
// and what is only provisional.

export const RULES = {
  // ---- ownership (APPROVED 2026-12-13): one companion in the habitat, the others in the pasture
  nestHours: 12,       // from one free egg to the next; the first one comes this long after the starter was chosen
  maxOwned: 4,         // eggs included. Saves from when it was 6 keep everyone they have; nobody new until there is room

  // ---- the PC (APPROVED 2026-12-26, DESIGN.md §16): where the others rest
  pc: { places: 30, perPage: 8 },

  // ---- personalities (APPROVED 2026-12-26, DESIGN.md §14; first playtest values): only for show
  nature: {
    cares: 8, gapMin: 15,   // discovered after this many cares, each at least so long after the one before
    warmBond: 25,           // a shy one keeps its distance below this bond
    everySec: [20, 45],     // on screen: from one habit to the next
    minNeeds: 30,           // with a need below this it has other things on its mind
  },

  // ---- best friends (APPROVED 2026-12-26, DESIGN.md §15; first playtest values): only for show
  friends: {
    needMin: 1440,          // minutes together in the pasture, app open or closed: about a day
    playMin: 45,            // playing together counts as this many
    everySec: [30, 60],     // on screen: from one thing they do together to the next
  },

  // ---- the shared pasture (APPROVED 2026-12-13; first playtest values)
  pasture: {
    drainEveryMin: 6,   // hunger, hygiene and joy each lose 1 this often
    meals: 72,          // a full feeder: 2 days for six pets, 3 for four
    eatAt: 40, meal: 40,
    hungerFloor: 30,    // with an empty feeder they find enough food by themselves
    washAt: 40,
    joyFloor: 40,
    patienceMin: 5,     // on screen: minutes to reach the feeder or pond before it just happens
    visitSec: [50, 140], walkSpeed: 42,  // now and then one goes for a drink
    minGap: 64,         // px: pets keep about this far from each other when they settle
  },

  // ---- the companion's needs (APPROVED 2026-12-13)
  needs: {
    hungerPerMin: 1,
    // with the app closed needs stop dropping here, awake or asleep (never raised to it)
    offlineFloor: { fullness: 30, joy: 35, hygiene: 45 },
  },

  // ---- getting dirty, the bath, droppings (APPROVED 2026-12-26): one or two baths a day
  dirt: { everyMin: 15, asleepEveryMin: 45, shows: 50, smudges: [60, 50, 40, 30] },  // hygiene loses 1 this often (the companion); below `shows` it asks for a bath; the more it lacks, the more smudges on its body
  bath: {
    spots: [3, 8], brush: 36, rubPx: 85,   // patches of dirt; how far the sponge reaches; px of rubbing for a patch
    foam: 44, shower: 40, rinseMs: 420, doneMs: 1900, joy: 5,
  },
  poop: { afterMin: [40, 90], max: 2, joyEveryMin: 4, cleanJoy: 3 },  // minutes awake after a meal; a pile costs 1 joy this often

  // ---- approved: no mandatory endings
  // The firmware's automatic/prompted endings are switched off. Retirement will
  // replace them once its rules are approved.
  farewellEnding: false,  // firmware: final form + 3 days -> farewell prompt
  runawayEnding: false,   // firmware: 60 min fully neglected -> runs away

  // ---- existing feature, pending review: hold a pet 3 s -> confirm -> it leaves
  // for good. Kept because it is the only way to free a slot until retirement
  // exists. Set to false to turn it off.
  allowRelease: true,

  // ---- energy (APPROVED 2026-12-13). Being awake costs little: energy is mostly for
  // battles and training. Same drain with the app open or closed.
  energy: {
    drainEveryMin: 3, drain: 1,
    overweight: 50, overweightDrain: 1,  // above this weight: this much more, while the app is open
    offlineFloor: 15,
    sleepPerMin: 6,
  },

  // ---- sleeping and waking on their own (APPROVED 2026-12-13; first playtest values)
  sleep: {
    auto: true,
    sleepAt: 15, tiredMin: 3,  // dozes off after this many quiet minutes at or below sleepAt
    wakeAt: 90,
    // the player's choice holds for a while: after "wake up" it doesn't doze off again,
    // after "go to sleep" it doesn't get up, even if it's already rested
    awakeHoldMin: 30, sleepHoldMin: 20,
  },

  // ---- growth (APPROVED 2026-12-12; the numbers are first playtest values)
  growth: {
    // 50 since Expeditions V1 (was 100). A pet that was already above it keeps its level and
    // simply stops gaining XP (growth.js addXp) until its migration is approved.
    maxLevel: 50,
    // XP from level L to L+1 = base + linear*L + square*L^2. The first ten levels cost what
    // they always did (the square was 0.03); later ones cost more, so that the top takes about
    // 7 weeks of check-ins, 3 of regular play, 10 days of very active play (balance.mjs pace).
    xpCurve: { base: 20, linear: 5, square: 0.12 },
    battleXp: { base: 20, perFoeLevel: 3, lossShare: 0.4 },  // win = base + perFoeLevel * wild level
    trainingXp: { base: 12, perLevel: 2 },                   // same for any rating, even at full capacity
    milestones: [16, 36, 50],  // levels where the pace so far is recorded (for balancing)
  },

  // ---- training (APPROVED 2026-12-12)
  training: {
    totalCap: 100,        // lifetime points per pet
    statCap: 50,          // per stat
    points: { poor: 2, good: 4, excellent: 6 },  // doubled 2026-12-13; the caps are the same
    energy: 10,           // paid when a session starts, so restarting is never free
    minEnergy: 10,
    fullness: 5,          // hunger per finished session
    // what points do to a stat: 'linear' = 1 + points*perPoint, 'compound' = same
    // value at 25 points but accelerating. Compared with tools/balance.mjs
    // (DESIGN.md §5b): linear keeps species differences better.
    // 'compound' since 2026-12-27 (user): 25 points +33% as before, 50 points +78% instead of +67%, so two
    // stats trained to the top keep up with an even build
    scaling: 'compound',
    perPoint: 1 / 75,     // 25 points = +33%: a quarter of the final stat
    weightLoss: 4,        // a chubby pet slims down a little each session
    // the exercises (minigames.js). Scores are 0..1; good/excellent are the thresholds.
    games: {
      atk: {  // Power Strike
        strikes: 6, readyMs: 1600,
        sweepMs: 1150, speedUp: 0.93,  // one way across the bar; 7% faster each strike
        maxSweeps: 4,                  // no tap after two round trips = a miss
        zone: 0.11, perfect: 0.035,    // half-widths, as a share of the bar
        strikeMs: 950,                 // blow + swing before the next strike
        value: { perfect: 3, good: 2, miss: 0 },
        good: 0.4, excellent: 0.75,
      },
      spe: {  // Obstacle Course: judge the distance and jump
        hurdles: 10, readyMs: 1600, endMs: 900,
        gapMs: [1050, 1750],           // time between hurdles, random in this range
        speed: 0.2, speedUp: 1.035,    // px per ms, a bit faster after each hurdle
        jumpMs: 620, jumpHeight: 78, landMs: 330,  // landMs: no new jump right after landing
        kinds: [{ w: 12, h: 30 }, { w: 44, h: 24 }],  // a tall fence, a long log
        margin: 6,                     // forgiveness in px at each side
        good: 0.6, excellent: 0.85,
      },
      def: {  // Guard Practice: guard the side the ball comes from, when it arrives
        balls: 12, readyMs: 1600, endMs: 900,
        everyMs: 1050, flightMs: 1150, speedUp: 0.96,  // each ball flies a bit faster
        guardMs: 380, recoverMs: 220,  // how long a guard holds, then the pause before the next
        good: 0.5, excellent: 0.85,
      },
      hp: {  // Chansey's Snacks: good food fills the heart, yucky food empties it. What is left lying costs nothing
        good: 0.5, excellent: 0.9, readyMs: 2600, endMs: 900,
        foods: 10, yucky: 5,           // one of the good ones is Chansey's egg
        egg: 2, bad: 1.5,              // what they count, as good foods
        everyMs: [1300, 850], flyMs: 650, stayMs: [2300, 1100],  // the first and the last one
        reach: 56, sickMs: 700,        // px a tap may be off; after yucky food it can't eat for a moment
      },
    },
  },

  // ---- joy (APPROVED 2026-12-12; numbers are first playtest values). Awake pets lose
  // about 1 joy per minute. None of this gives XP or training points.
  joy: {
    // petting: stroke or tap. It always reacts; joy counts once per restSec, so one
    // stroke is enough and tapping over and over adds nothing.
    pet: { joy: 10, bond: 1, restSec: 30, strokePx: 70 },
    // the ball: the pet plays by itself for about 15 s. Always available.
    toy: { hits: 6, joyPerHit: 4, bond: 2, speed: 70, ballSpeed: 130 },
    // pets playing together, only while the app is open. Tried every checkSec with this
    // chance; then both rest restMin..+restExtraMin. About a third of the joy lost.
    social: {
      checkSec: 40, chance: 0.4, restMin: 10, restExtraMin: 10, joy: 6, minNeeds: 25,
      walkSpeed: 45, runSpeed: 75, gap: 52, hops: 6, legs: 4,
    },
  },

  // ---- random eggs (APPROVED 2026-12-12)
  eggs: {
    // never a relative of a pet the player owns (habitat, pasture, unhatched eggs).
    // 'family' = the whole evolution line, 'species' = only the exact species. Random
    // eggs only: evolving is never restricted.
    unique: 'family',
    preferNew: 0.75,  // chance to favor lines not fully discovered; otherwise any species
  },

  // ---- evolution (APPROVED): level is the only condition, always the player's choice.
  evolution: {
    // PLACEHOLDERS: these evolve by stone or trade in the traditional games. Until
    // items and trading exist they keep the firmware's stand-in level (dex.h).
    stonePlaceholders: [25, 30, 33, 35, 37, 39, 44, 58, 61, 70, 90, 102, 120, 133],
    tradePlaceholders: [64, 67, 75, 93],
    branches: { from: 133, to: [134, 135, 136] },  // which branch is picked is also a placeholder
    // canonical levels above the top level, moved so the family stays obtainable (species: level).
    // 148 Dragonair is the only one: 55 in the traditional games.
    levelOverrides: { 148: 45 },
  },

  // ---- expeditions (APPROVED 2026-12-14, DESIGN.md §7; every number is a first playtest value)
  explore: {
    // XP from a wild Pokemon = what a ladder opponent of its level gives, x its share: full
    // up to `gap` levels below the pet, then (wild + gap) / pet level, never under minShare.
    // So a strong pet can't level up on the first forest's weakest inhabitants.
    wildXp: { gap: 5, minShare: 0.25 },
    // endurance: no timer and no stamina of its own. The companion's energy drains as at home
    // (energy.drainEveryMin); at homeAt it goes home by itself: the level where it would doze off.
    startEnergy: 25,     // too tired to set out below this
    homeAt: 15,          // = sleep.sleepAt
    lowEnergy: 25,       // the energy bar warns from here
    // berry bushes: what one picking gives, and how long until it has berries again. The time
    // runs by the clock whether anybody is there or not, so leaving and coming back, reloading
    // or tapping again never makes more.
    bush: { amount: [1, 2], regrowMin: [90, 150] },
    // what the companion does by itself in a minute nobody watches (app closed, or another
    // screen): the chance that it picks a bush that is ready. One thing per minute at most.
    // nobody watching, chance per minute: pick a ready bush, notice a pathway, look into rustling
    // grass, make friends with a wild Pokemon that is around
    auto: { gather: 0.2, path: 0.05, rustle: 0.08, social: 0.06 },
    wild: {
      max: 3,              // wild Pokemon in an area at a time (seen and hidden together)
      everyMin: [6, 14],   // one arrives this often (real minutes), if there is room
      stayMin: [20, 45],   // and stays this long
      hiddenShare: 0.4,    // of those that can be either: this share hides in the grass
      findShare: 0.2,      // an arrival is a berry lying in the grass instead, this often
      maxFinds: 1,
      training: 0,         // training points of a wild Pokemon, in every attribute
      meetHoldMin: 5,      // one the player is looking at stays at least this long
      speed: 22, rustleIdea: 0.5, wildIdea: 0.35, greetGapSec: 60,  // on screen: how it and the companion behave
    },
    friend: {
      max: 3,              // at this much friendship a wild Pokemon wants to join
      socialMin: 2,        // real minutes before the same one plays again
      socialMs: 2600,      // how long playing together takes on screen
      feedMax: 2,          // berries one wild Pokemon accepts: so it takes at least one play
      joy: 3,              // the companion enjoys it too
    },
    // on screen: it wanders, pauses, and now and then goes to look at something by itself
    walkSpeed: 36, ideaSec: [5, 12], pauseSec: [1.2, 4], lookMs: 1300, wanderChance: 0.6,
    berryIdea: 0.7,      // an idea is a bush with berries this often, else just a look around
    pathIdea: 0.3,       // ...and with a pathway nobody found yet around, this often it is that
    findJoy: 2,          // a find cheers it up a little; bushes regrow slowly, so it can't be farmed
  },

  // ---- save upgrade v3 -> v4 (APPROVED 2026-12-12)
  migration: {
    trainingScale: 0.25, maxPerStat: 25,  // old 0-100 points -> at most 25 each
    oldPointsPerSession: 18,              // best old punching-bag session, to estimate past sessions
  },

  // ---- battles (automatic 1v1). Formulas in battle.js; numbers are provisional.
  battle: {
    playSpeed: 0.8,  // how fast a fight is shown (1 = the first version); never changes the result
    stages: 30,               // challenge ladder length
    team: 3,                  // teams.js: at most this many on a side; the ladder brings as many as the player
    // the opponents before the stage's own one: their stats x this, so that three against three with anybody
    // sent in is about as hard as the stage is one against one. Sending the right types is then worth it
    mateTune: { 1: 0.92, 2: 0.9, 3: 0.93, 4: 0.94, 5: 1, 6: 1.13, 7: 1.12, 8: 0.98, 9: 0.94, 10: 1.02, 11: 1.1, 12: 0.96, 13: 0.94, 14: 0.96, 15: 1.3, 16: 1.3, 17: 1.3, 18: 1.12, 19: 1.09, 20: 1.16, 21: 1.07, 22: 1.08, 23: 1.11, 24: 1.03, 25: 1.09, 26: 1.01, 27: 1.02, 28: 0.97, 29: 0.95, 30: 1.02 },
    // wild level = 1 + (top level - 1) * ((stage-1)/(stages-1))^levelCurve: small steps early
    levelCurve: 1.6,
    // wilds have no training up to trainingFrom, then an even build that grows to
    // trainingMax points per stat at the last stage
    trainingFrom: 8, trainingMax: 20, trainingCurve: 0.6,  // below 1 = grows sooner
    easeFrom: 0.8, easeUntil: 8,    // wilds start at 80% strength, full from stage 8
    bossEvery: 5, bossBonus: 1.04,  // every 5th stage: stronger species, +4% stats
    lastBonus: 0.97,                // the legendary at the end is strong enough already
    conditionMax: 0.15,       // care/bond can change performance by at most +-15%
    form: 0.12,               // each fight, each side is +-12% (good or bad day)
    // damage = power(level) * move power * ATK/DEF (or the special pair) * type * stab * luck
    power: { base: 3, perLevel: 0.3 },  // was 3.4 + 0.34 until types counted x2: fights last about as long as before
    // ---- types and attacks (DESIGN.md §5i)
    effect: { super: 2, neutral: 1, weak: 0.5, immune: 0.5 },  // as in the real games since 2026-12-27 (was 1.25 and 0.75); "immune": never zero here
    stab: 1.25,               // the attack has the type chosen for this pet
    moveLevels: [1, 5, 10],   // first basic, second basic, charged
    movePower: { basic: 1, charged: 2 },  // a move may set its own (js/moves.js)
    charge: { hit: 20, taken: 15, max: 100 },  // per successful attack / per hit received
    // two basic attacks: how often the better one is used, by how much better it should be
    choice: [{ from: 1.3, p: 0.75 }, { from: 1.1, p: 0.6 }, { from: 1, p: 0.5 }],
    // single stages that were much harder than their neighbors: their strength x this.
    // 10 and 14 since the top level is 50: evolved opponents now come before the player's pet evolves
    stageTune: { 3: 0.95, 6: 0.75, 7: 0.74, 10: 0.9, 14: 0.88, 17: 0.94, 20: 0.96, 25: 0.95, 27: 0.94, 28: 0.98, 30: 0.97 },
    // the type each two-type opponent of the ladder fights with
    stageTypes: {
      5: 'grass', 6: 'ghost', 7: 'poison', 8: 'bug', 10: 'flying', 15: 'grass', 22: 'poison', 24: 'psychic',
      25: 'fire', 26: 'ice', 27: 'rock', 29: 'water', 30: 'fire',
    },
    randomness: 0.2,          // damage +-20%
    critChance: 0.1, critMult: 1.5,
    maxHitShare: 0.5,         // one hit takes at most half of max HP
    // speed: the faster side goes first, gets a few extra turns and dodges more
    extraTurns: 0.35,         // turns ratio = (speed ratio)^this; 0 = strictly alternating
    dodge: { base: 0.07, bySpeed: 0.3, min: 0.03, max: 0.22 },
    minEnergy: 20,            // too tired below this
    cost: { energy: 15, fullness: 10 },
    win: { bond: 3, joy: 10 },
    lose: { bond: 1, joy: -5 },
    cooldownMin: 0,           // per pet, real minutes between battles (0 = energy is the only limit)
  },

  // ---- the device's battery (battery.js), percent: under `half` its picture is orange, under `low` red and on the home screen too
  battery: { half: 45, low: 20 },

  // ---- Combat V2 (DESIGN.md §18): EXPERIMENT, off in the game; only the test version turns it on (testlab.js).
  // movebook.js: what moves do · combat.js: the fight · journey.js: the trainers. Every number is a first value
  v2: {
    on: false,
    softTypes: { super: 1.5, weak: 0.75, immune: 0.75 },  // another way for types to count, a switch in the test version
    // when a species learns what: its three attacks as before, and more
    learn: { first: 1, second: 5, trick: 8, charged: 10, basic2: 15, charged2: 20, tactic: 25, basic3: 30, charged3: 40, mastery: 50 },
    fullBar: 3.2,  // reading about a move: this power fills the bar
    charge: { hit: 20, taken: 15, tactic: 30 },  // a move without damage charges too
    // conditions: one at a time, never refreshed; when one is over nobody can give it another for `rest` of its turns
    poison: { share: 0.075, turns: 4 }, burn: { atk: 0.55, share: 0.03, turns: 4 }, para: { speed: 0.5, turns: 4 }, sleep: { turns: [1, 2] }, rest: 3,
    // on itself: not while it lasts, and each such move at most `uses` times in a battle
    guard: { taken: 0.55, turns: 3 }, focus: { hit: 1.6, turns: 3 }, heal: { share: 0.3 }, uses: 2,
    endure: { turns: 4 }, decoy: { cost: 0.1, takes: 0.32 }, rested: { share: 0.6 }, drum: { cost: 0.18, hit: 2, turns: 4 },
    // for the next one: one gift waits at a time, each Pokemon leaves one in a battle
    team: { relay: 0.8, relayPlus: 80, cover: { taken: 0.55, turns: 3 }, mend: 0.4, cheer: { hit: 1.4, turns: 3 }, hazard: 0.18, jam: 90, jamTo: -70, tempo: 1,  // such a move costs no turn: whoever used it goes on at once
      ahead: 0.6 },  // left by a side that has more Pokemon standing: this much of it, so a lead doesn't grow by itself
    // choosing between the two basic moves: weight = worth^sharp, worth x likes for what its personality prefers
    choose: { sharp: 2.2, likes: 1.3, least: 0.06 },
    tiresAfter: 22, tires: 0.12,  // very long fights: every turn after this many adds this much damage
    // the journey (journey.js): trainers know a basic move this many levels early; rematch (gyms, rival, title): teams at the player's level, about 60% for a usual team
    // (title: 50%), see tools/v2tune.mjs rematch; star: money for a
    // star; every stage's strength x this, so it is about as hard as the same stage was (gyms and the title a little harder)
    trainerAhead: 6, star: 80,
    rematch: { training: 25, fullAt: 18, tune: { 3: 0.98, 8: 0.98, 13: 0.91, 18: 0.91, 23: 0.9, 28: 0.92, 5: 0.89, 10: 0.85, 15: 0.86, 20: 1.09, 25: 0.92, cup0: 0.89, cup1: 1, cup2: 1.03, cup3: 0.92, cup4: 0.92 } }, 
    tune: { 1: 0.89, 2: 0.99, 3: 0.87, 4: 1.01, 5: 0.8, 6: 1.01, 7: 0.79, 8: 0.86, 9: 1.02, 10: 1.01, 11: 0.84, 12: 0.99, 13: 0.88, 14: 1.03, 15: 1.12, 16: 1.23, 17: 1.13, 18: 0.95, 19: 1.33, 20: 1.31, 21: 0.99, 22: 1.05, 23: 0.9, 24: 1.03, 25: 1.03, 26: 1.05, 27: 1.05, 28: 0.96, 29: 0.98, 30: 0.96 },
    // friends in the same team (friends.js): close from this share of the minutes on
    friends: { close: 0.5, charge: 10, cheer: { hit: 1.1, turns: 2 }, battleMin: 45 },
  },

  // ---- World Expansion V2 (DESIGN.md §19): EXPERIMENT, off in the game; only the test version turns it on (testlab.js).
  // regions.js: where, who, what · journey through it: world.js · cake pops: cakepop.js. Every number is a first value
  world: {
    on: false,
    // discovery (the user, 2026-12-28): in these regions things are hidden until the companion searches there. hints: so many
    // give themselves away at once; find: how near it has to search; sense: it notices something in passing; pace: x its
    // walking speed when the player sent it. Landmarks can always be seen
    discover: { regions: ['forest', 'meadow', 'coast', 'wetlands', 'caverns', 'ruins', 'mountain', 'volcanic', 'lab', 'safari'], hints: 4, find: 52, sense: 58, near: 125, searchMs: 900, pace: 1.6 },
    // XP without fighting. 1 = what winning a fight at its own level gives (20 + 3 x level). gapMin: minutes until the same
    // counts again; perDay: how often a day for each Pokemon. Tapping and just being there never give any
    xp: {
      befriend: { x: 0.7, perDay: 10 },          // a wild one's hearts are full; by ITS level: at most `above` over the companion's, less for much weaker ones (explore.wildXp)
      area: { x: 1 }, mark: { x: 0.8 }, species: { x: 0.15 },   // new on the map, a landmark, a species never met before: once for good
      gather: { x: 0.08, perDay: 30 }, find: { x: 0.06, perDay: 20 }, treasure: { x: 0.25, perDay: 8 },
      meal: { x: 0.12, gapMin: 90, perDay: 4 }, bath: { x: 0.2, gapMin: 240, perDay: 2 }, clean: { x: 0.06, gapMin: 30, perDay: 4 },
      toy: { x: 0.2, gapMin: 30, perDay: 4 },
      guest: { x: 0.18, perDay: 10 }, treat: { x: 0.12, perDay: 4 },   // the cafe: somebody served (the companion), something made for one's own
    },
    above: 5,
    share: 0.5,            // XP Share: the rest of the team gets this much. Never training points; the PC is paused
    price: { candy: 600, share: 2500 },
    candyIn: 0.12,         // a treasure spot holds a Rare Candy as well this often
    treasureMin: [240, 360],   // until a treasure spot has something again
    markIdea: 0.35,        // on screen: with a landmark nobody looked at around, an idea is that this often
    gift: { marks: { candy: 1 }, items: { money: 250 } },     // a page of the journal is full: its places, its things. Once each
    joinAbove: 5,          // whoever joins is at most this far above the best of the player's own: no shortcut past raising them
    // the special ones: where, at which level, and what for: page: this region's page of the journal is full (all landmarks,
    // all things, everybody there met); after: these are one's own or were; marks: so many landmarks. Never a fight (the
    // user, 2026-12-29). There for stayMin, back after againH. trust: hearts, while it is there
    legends: {
      144: { area: 'mountain3', lv: 45, page: 'mountain' },
      145: { area: 'lab2', lv: 45, page: 'lab' },
      146: { area: 'volcanic3', lv: 48, page: 'volcanic' },
      150: { area: 'lab3', lv: 50, page: 'lab', after: [144, 145, 146] },
      151: { area: '', lv: 40, marks: 30 },     // every day in another of the areas found
    },
    trail: 3,              // then it leaves so many signs, one a day, before it shows itself (world.js signAt)
    trust: 5, trustMin: 3, stayMin: 90, againH: 20,
    // cake pops: what a customer pays (+ starPay for each star above the first), what they do for one's own, how many a day
    // station: its price, once. recipe: a card each (chocolate comes with the station). orders: how many of the customers ask for one
    pop: { station: 500, recipe: { strawberry: 150, vanilla: 150 }, orders: 0.5, pay: 13, starPay: 3, food: 15, joy: [8, 12, 16], perDay: 2, rollPx: 1500, sprinkles: 6, max: 30 },
  },

  // ---- money (Habitat Items, Economy and Passive Training V1, APPROVED 2026-12-14; every
  // number is a first playtest value). One currency, Poke Dollars. Nothing for care.
  economy: {
    start: 250,               // given once: new games and the v7 save upgrade
    // a wild Pokemon beaten: min at level fromLv or below, max at toLv or above, linear between
    wild: { min: 5, max: 15, fromLv: 1, toLv: 15 },
    // a ladder stage won: min at stage 1, max at the last stage; first time a stage is cleared: + firstClear
    ladder: { min: 15, max: 50 },
    firstClear: 100,
    sell: { oran: 3, sitrus: 8, pecha: 5 },  // berries from expeditions, each
    lockMs: 450,              // after a purchase or sale the shop ignores taps this long (no double buys)
  },

  // ---- the cafe (APPROVED 2026-12-26; first playtest values): js/cafe.js, js/brew.js
  cafe: {
    seats: 3, perDay: 10, everyMin: [20, 40],   // customers at once, a day, and the minutes between two
    pay: { espresso: 8, latte: 9, cappuccino: 9, mocha: 12, pecha: 14, coldbrew: 17 }, starPay: 2, matchPay: 2,  // each star above the first; what it asked for
    ownPerDay: 2, energy: [15, 20, 25], favJoy: 10,  // drinks for one's own Pokemon, by stars
    turns: 3, shotMs: 3600, steamPx: 1500, pourMs: 3000, least: 0.18, near: 0.12,  // making it: turns of the grinder, ms and px for a full gauge
    walkPx: 62, drinkMs: 4200,
  },

  // ---- equipment in the habitat and the pasture (same milestone; first playtest values).
  // What each item is and does: js/gear.js. Pokemon decide by themselves once a minute; the
  // same rule runs on screen, on other screens and with the app closed.
  gear: {
    slots: { home: 3, yard: 5 },
    // chance per minute, while it is allowed, that a Pokemon starts something of that kind
    chance: { fun: 0.1, funBored: 0.25, rest: 0.15, restTired: 0.35, wash: 0.2, washDirty: 0.4, train: 0.035 },
    bored: 50, tired: 30, dirty: 40,   // below these, the kind is more likely
    // minutes before the same kind again, per Pokemon (all items of a kind share it: two copies
    // never make it faster)
    cooldownMin: { fun: 20, rest: 45, wash: 30, train: 300 },
    rest: { below: 50, energy: 15 },   // a cushion: only when energy is at most `below`
    wash: { below: 60, hygiene: 40 },  // a basin: only when hygiene is at most `below`
    // passive training, points per session (no XP). Points below 1 wait in a per-stat fraction
    // until they make a whole point. Tuned with tools/gearsim.mjs: about 3.5 points a day for the
    // companion and 1.4 in the pasture, a quarter and a tenth of a regular player's interactive
    // training (3 sessions a day, ~13.5 points)
    train: { home: 1.2, yard: 0.45, minEnergy: 40, energy: 8, fullness: 3, minNeeds: 25 },  // minEnergy: by itself; asked by the player: training.minEnergy, as by hand. minNeeds: below it a need is unmet (express.js FEEL.low); above the app-closed floors
    // on screen: how long it takes (ms, random in the range)
    ms: { fun: [15000, 25000], train: [18000, 28000], rest: [25000, 40000], wash: [9000, 13000] },
    watchChance: 0.35,                 // in the pasture someone may come to watch a session
    summaryMin: 30,                    // away at least this long: a summary of what they did
  },

  // ---- livelier to watch (the user, 2026-12-29): off in the real game until approved there. Only for show: what they do for fun
  // gives nothing, and friends that play again soon get no joy for it
  // the care buttons along the bottom and the menu button always there (the user, 2026-12-29); off in the real game until approved
  careRow: {
    on: false,
  },
  // the switches for training by itself beside the bars of the TRAINING page (the user, 2026-12-29); off in the real game until approved
  trainRow: {
    on: false,
  },
  lively: {
    on: false,
    // using any item that stands there, just for fun: the first time after firstSec of watching, then everySec
    home: { firstSec: [6, 14], everySec: [45, 85] }, yard: { firstSec: [5, 30], everySec: [60, 120] },
    ms: [8000, 13000], minNeeds: 25,
    // friends in the pasture: tried this often; both rest so many minutes; pairs at once
    friends: { checkSec: 6, chance: 0.6, restMin: 2, restExtraMin: 2, pairs: 2 },
    // one from the pasture comes to see the companion
    visit: { firstSec: [25, 45], everySec: [150, 260], staySec: [45, 70], minEnergy: 30 },
    // passive training: twice the points a session (instead of gear.train's), and it is on for whoever the player never decided
    // it for, once a piece to train with stands somewhere (gear.js autoOn)
    train: { home: 2.4, yard: 0.9 },
  },

  // the device after it was off (morning.js): the next morning at this hour, after so many minutes of play since the last
  morning: { playMin: 30, hour: 7 },
};
