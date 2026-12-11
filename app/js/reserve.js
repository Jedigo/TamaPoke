// What happens to pets in reserve (off-screen). The rule is NOT decided yet:
// RULES.reserveMode picks one of the provisional models. Kept apart from pet.js
// so it can be swapped without touching the firmware-derived simulation.
import { RULES } from './rules.js';

const nowEpoch = () => Math.floor(Date.now() / 1000);
const MAX_CATCHUP_MIN = 14 * 24 * 60;

// Apply the reserve model for the time since the pet was last updated.
// Called every frame for reserve pets and once when the game loads.
export function reserveUpdate(p) {
  const now = nowEpoch();
  if (!p.lastSeenEpoch || now <= p.lastSeenEpoch) { p.lastSeenEpoch = now; return; }
  const mins = Math.min(MAX_CATCHUP_MIN, Math.floor((now - p.lastSeenEpoch) / 60));
  if (mins < 1) return;
  p.lastSeenEpoch += mins * 60;
  if (RULES.reserveMode === 'rest' && !p.isEgg()) {
    const r = RULES.reserveRest;
    p.energy = Math.min(100, p.energy + r.energyPerMin * mins);
    p.sleeping = false;
    p.poops = 0;
    if (r.ages) p.ageMinutes += mins;
  }
  // 'stasis': nothing changes; the clock simply moves on
  p.save();
}

// The pet has just been moved into the habitat: start its normal clock fresh.
export function leaveReserve(p) {
  reserveUpdate(p);
  p.resumeClock();
}
