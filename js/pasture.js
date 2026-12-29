// The shared pasture (DESIGN.md §3b): what one minute does to the pets living there.
// The same rule runs with the app open or closed; game.js calls it minute by minute for
// all of them together, because they share the food. Pure logic: no drawing, no storage.
//
// yard: { food } meals left in the feeder
import { RULES } from './rules.js';

const C = () => RULES.pasture;
const dropTo = (v, d, floor) => (v <= floor ? v : Math.max(floor, v - d));

export const hungry = (p) => !p.isEgg() && p.fullness <= C().eatAt;
export const dirty = (p) => !p.isEgg() && p.hygiene <= C().washAt;
export function eatMeal(p, yard) {
  if (yard.food <= 0) return false;
  yard.food--;
  p.fullness = Math.min(100, p.fullness + C().meal);
  p.waited = 0;
  return true;
}
export function wash(p) { p.hygiene = 100; p.poops = 0; p.waited = 0; }

// visible: the pasture is on screen, so pets walk to the feeder and the pond by themselves
// (yardlife.js); if one can't get there for a few minutes it happens here anyway.
export function pastureMinute(p, yard, { visible = false, company = false } = {}) {
  const c = C(), E = RULES.energy;
  p.ageMinutes++;
  if (p.isEgg()) { if (p.ageMinutes >= 3) p.hatch(); return; }
  if (p.ceremony || p.evolving()) return;
  if (p.sleeping) p.energy = Math.min(100, p.energy + E.sleepPerMin);
  else if (p.ageMinutes % E.drainEveryMin === 0) p.energy = dropTo(p.energy, E.drain + (p.overweight() ? E.overweightDrain : 0), E.offlineFloor);
  if (p.weight > 0 && p.ageMinutes % 3 === 0) p.weight--;
  if (p.ageMinutes % c.drainEveryMin === 0) {
    p.fullness = dropTo(p.fullness, 1, c.hungerFloor);
    p.hygiene = Math.max(0, p.hygiene - 1);
    if (p.joy > c.joyFloor) p.joy--;
    else if (company && p.joy < c.joyFloor) p.joy++;  // a sad arrival slowly cheers up among friends
  }
  if (!p.sleeping) {
    const eats = hungry(p) && yard.food > 0, washes = dirty(p);
    if (!eats && !washes) p.waited = 0;
    else if (!visible || ++p.waited > c.patienceMin) { if (eats) eatMeal(p, yard); if (washes) wash(p); }
    if (p.fullness < c.hungerFloor && yard.food <= 0) p.fullness++;  // finds something to nibble
  }
  p.autoSleep();
}

// all of them, for several minutes
export function pastureMinutes(pets, yard, mins, opt = {}) {
  for (let i = 0; i < mins; i++) {
    const company = pets.filter((p) => !p.isEgg()).length > 1;
    for (const p of pets) pastureMinute(p, yard, { ...opt, company });
  }
}
