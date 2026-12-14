// Pasture pets using the feeder and the pond while the player watches (DESIGN.md §3b).
// Like play.js: pure logic that moves the actors and says which action each one shows.
//
// field: { walkable, clearPath, randomSpot, feeder: [[x, y]...], pond: [[x, y]...] },
// the last two are the places to stand at, one pet each.
import { RULES } from './rules.js';
import { canPlay, walk } from './play.js';
import { hungry, dirty, eatMeal, wash } from './pasture.js';

const EAT_MS = 2500, WASH_MS = 3200, DRINK_MS = 2600;

// straight there, or around things through one spot on the way
export function route(a, [x, y], field) {
  const free = field.wayIsFree || (() => true);  // around the others too, if there is a way
  if (field.clearPath(a.x, a.y, x, y) && free(a, x, y)) return [{ x, y }];
  let best = null, len = Infinity;
  for (let i = 0; i < 60; i++) {
    const [mx, my] = field.randomSpot(), m = { x: mx, y: my };
    const d = Math.hypot(mx - a.x, my - a.y) + Math.hypot(mx - x, my - y) + (free(a, mx, my) && free(m, x, y) ? 0 : 250);
    if (d < len && field.clearPath(a.x, a.y, mx, my) && field.clearPath(mx, my, x, y)) { best = [{ x: mx, y: my }, { x, y }]; len = d; }
  }
  return field.clearPath(a.x, a.y, x, y) && len > 400 ? [{ x, y }] : best;
}

export class YardLife {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.tasks = new Map();  // uid -> {kind: 'eat'|'wash'|'drink', slot, path, t}
    this.nextVisit = 0;
  }
  busy(uid) { return this.tasks.has(uid); }
  washing(uid) { const t = this.tasks.get(uid); return !!t && !t.path.length && t.kind !== 'eat' ? t : null; }
  clear() { this.tasks.clear(); this.nextVisit = 0; }

  start(p, a, kind, field) {
    const spots = kind === 'eat' ? field.feeder : field.pond;
    const taken = [...this.tasks.values()].filter((t) => (t.kind === 'eat') === (kind === 'eat')).map((t) => t.slot);
    const free = spots.map((s, slot) => ({ s, slot })).filter((q) => !taken.includes(q.slot))
      .sort((u, v) => Math.hypot(u.s[0] - a.x, u.s[1] - a.y) - Math.hypot(v.s[0] - a.x, v.s[1] - a.y));
    for (const { s, slot } of free) {
      const path = route(a, s, field);
      if (path) { this.tasks.set(p.uid, { kind, slot, path, t: 0 }); return true; }
    }
    return false;
  }

  // isFree(uid): not playing and not being looked at by the player
  update(pets, actors, field, yard, now, dt, isFree = () => true) {
    dt = Math.min(dt, 100);
    for (const uid of this.tasks.keys()) if (!pets.some((p) => p.uid === uid)) this.tasks.delete(uid);
    for (const p of pets) {
      const a = actors.get(p.uid), t = this.tasks.get(p.uid);
      if (!a) continue;
      if (t) { this.step(p, a, t, yard, dt); continue; }
      if (!canPlay(p) || !isFree(p.uid)) continue;
      if (hungry(p) && yard.food > 0) this.start(p, a, 'eat', field);
      else if (dirty(p)) this.start(p, a, 'wash', field);
    }
    // now and then somebody goes to the pond just for a drink
    const [lo, hi] = RULES.pasture.visitSec;
    if (!this.nextVisit) this.nextVisit = now + lo * 1000;
    if (now >= this.nextVisit) {
      this.nextVisit = now + (lo + this.rand() * (hi - lo)) * 1000;
      const idle = pets.filter((p) => canPlay(p) && isFree(p.uid) && !this.busy(p.uid) && actors.has(p.uid));
      const p = idle[Math.floor(this.rand() * idle.length)];
      if (p) this.start(p, actors.get(p.uid), 'drink', field);
    }
  }

  step(p, a, t, yard, dt) {
    if (p.sleeping || p.ceremony || (t.kind === 'eat' && t.path.length && yard.food <= 0)) { this.tasks.delete(p.uid); return; }
    a.pose = { act: 'idle' };
    if (t.path.length) {
      if (walk(a, t.path[0], RULES.pasture.walkSpeed, dt)) {
        t.path.shift();
        if (!t.path.length && t.kind === 'eat' && eatMeal(p, yard)) { p.startEating(EAT_MS); p.save(); }
      }
      return;
    }
    t.t += dt;
    if (t.kind === 'wash') a.pose = { act: 'hop', t: t.t % 800 };
    if (t.t < (t.kind === 'eat' ? EAT_MS : t.kind === 'wash' ? WASH_MS : DRINK_MS)) return;
    if (t.kind === 'wash') { wash(p); p.save(); }
    this.tasks.delete(p.uid);
  }
}
