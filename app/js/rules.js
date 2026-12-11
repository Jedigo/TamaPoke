// Game rules that are still being decided live here, in one place, so they can
// change without touching the game code. See app/DESIGN.md for what is approved
// and what is only provisional.
//
// Playtest overrides (URL): ?reserve=rest  switches the reserve simulation.

const q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

export const RULES = {
  // ---- approved: capacity
  maxActive: 3,    // pets living (and roaming) in the habitat
  maxReserve: 3,   // pets kept off-screen
  get maxOwned() { return this.maxActive + this.maxReserve; },

  // ---- NOT decided: what happens to a pet while it sits in reserve.
  // 'stasis' (temporary default): time stops for it. No aging, no needs
  //          dropping, no care needed. Back in the habitat it resumes exactly
  //          where it left off.
  // 'rest':  it recovers instead of decaying: energy refills, the other needs
  //          hold steady, no mess, no care mistakes. Aging is a separate switch.
  reserveMode: q.get('reserve') === 'rest' ? 'rest' : 'stasis',
  reserveRest: { energyPerMin: 1, ages: false },

  // ---- approved: no mandatory endings
  // The firmware's automatic/prompted endings are switched off. Retirement will
  // replace them once its rules are approved.
  farewellEnding: false,  // firmware: final form + 3 days -> farewell prompt
  runawayEnding: false,   // firmware: 60 min fully neglected -> runs away

  // ---- existing feature, pending review: hold a pet 3 s -> confirm -> it leaves
  // for good. Kept because it is the only way to free a slot until retirement
  // exists. Set to false to turn it off.
  allowRelease: true,

  // ---- battles v1 (APPROVED as proposed 2026-12-11; the numbers are provisional)
  battle: {
    stages: 30,               // challenge ladder length
    levelPerStage: 5,         // wild level = stage * this (pets gain 1 level per hour)
    trainingPerStage: 3,      // wild training bonus per stage (max 100)
    bossEvery: 5,             // every 5th stage: evolved species, +10% stats
    conditionMax: 0.15,       // care/bond can change performance by at most +-15%
    randomness: 0.3,          // damage +-30%
    critChance: 0.1, critMult: 1.6,
    form: 0.12,               // each fight, each side is +-12% (good or bad day)
    maxHitShare: 0.4,         // one hit takes at most 40% of max HP
    minEnergy: 20,            // too tired below this
    cost: { energy: 15, fullness: 10 },
    win: { bond: 3, joy: 10, training: 2 },
    lose: { bond: 1, joy: -5, training: 1 },
    cooldownMin: 0,           // per pet, real minutes between battles (0 = energy is the only limit)
  },
};
