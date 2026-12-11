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
};
