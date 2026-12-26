// Pasture pets using the feeder and the pond while the player watches (DESIGN.md §3b).
// Like play.js: pure logic that moves the actors and says which action each one shows.
//
// field: { walkable, clearPath, randomSpot, feeder: [[x, y]...], pond: [[x, y]...], water: [[x, y]...] },
// the places to stand at, one pet each; `water` is in the pond, straight in front of each `pond`
// place: to wash they wade in there and come out the same way. Nobody else walks in the water.
import { RULES } from './rules.js';
import { canPlay, walk } from './play.js';
import { hungry, dirty, eatMeal, wash } from './pasture.js';

const EAT_MS = 2500, WASH_MS = 4200, DRINK_MS = 2600, WADE = 0.6;

// straight there, or around things through one spot on the way (more if one isn't enough)
export function route(a, [x, y], field) {
  const free = field.wayIsFree || (() => true);  // around the others too, if there is a way
  if (field.clearPath(a.x, a.y, x, y) && free(a, x, y)) return [{ x, y }];
  let best = null, len = Infinity;
  for (let i = 0; i < 60; i++) {
    const [mx, my] = field.randomSpot(), m = { x: mx, y: my };
    const d = Math.hypot(mx - a.x, my - a.y) + Math.hypot(mx - x, my - y) + (free(a, mx, my) && free(m, x, y) ? 0 : 250);
    if (d < len && field.clearPath(a.x, a.y, mx, my) && field.clearPath(mx, my, x, y)) { best = [m, { x, y }]; len = d; }
  }
  if (!best && !field.clearPath(a.x, a.y, x, y)) return around(a, x, y, field);
  return field.clearPath(a.x, a.y, x, y) && len > 400 ? [{ x, y }] : best;
}

// The long way around, when one turn isn't enough: a search over a grid of points, then only the
// turns that are needed. null if there is no way.
const STEP = 8;
function around(a, x, y, field) {
  const start = { x: a.x, y: a.y, from: null }, queue = [start], seen = new Set(['0,0']);
  start.i = start.j = 0;
  for (let n = 0; n < queue.length && n < 4000; n++) {
    const q = queue[n];
    if (Math.hypot(q.x - x, q.y - y) <= STEP * 1.5 && field.clearPath(q.x, q.y, x, y)) {
      const way = [{ x, y }];
      for (let k = q; k.from; k = k.from) way.unshift({ x: k.x, y: k.y });
      const out = [];
      for (let at = start, i = 0; i < way.length;) {  // as far as it can see, each time
        let j = way.length - 1;
        while (j > i && !field.clearPath(at.x, at.y, way[j].x, way[j].y)) j--;
        out.push(way[j]); at = way[j]; i = j + 1;
      }
      return out;
    }
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const i = q.i + u, j = q.j + v, key = `${i},${j}`, px = a.x + i * STEP, py = a.y + j * STEP;
      if (seen.has(key) || !field.walkable(px, py) || !field.clearPath(q.x, q.y, px, py)) continue;
      seen.add(key); queue.push({ x: px, y: py, i, j, from: q });
    }
  }
  return null;
}

export class YardLife {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.tasks = new Map();  // uid -> {kind: 'eat'|'wash'|'drink', slot, path, t}
    this.nextVisit = 0;
  }
  busy(uid) { return this.tasks.has(uid); }
  washing(uid) { const t = this.tasks.get(uid); return !!t && !t.path.length && t.kind !== 'eat' && (!t.water || t.wade === 'in') ? t : null; }
  // in the water, or on its way in or out
  wet(uid) { return !!this.tasks.get(uid)?.wade; }
  clear() { for (const uid of [...this.tasks.keys()]) this.drop(uid); this.nextVisit = 0; }
  // it ends here; one that was in the water is back on the grass, where it can walk
  drop(uid) {
    const t = this.tasks.get(uid);
    if (t?.wade) { t.a.x = t.shore[0]; t.a.y = t.shore[1]; }
    this.tasks.delete(uid);
  }

  start(p, a, kind, field) {
    const spots = kind === 'eat' ? field.feeder : field.pond;
    const taken = [...this.tasks.values()].filter((t) => (t.kind === 'eat') === (kind === 'eat')).map((t) => t.slot);
    const free = spots.map((s, slot) => ({ s, slot })).filter((q) => !taken.includes(q.slot))
      .sort((u, v) => Math.hypot(u.s[0] - a.x, u.s[1] - a.y) - Math.hypot(v.s[0] - a.x, v.s[1] - a.y));
    for (const { s, slot } of free) {
      const path = route(a, s, field);
      if (path) { this.tasks.set(p.uid, { kind, slot, path, t: 0, a, shore: s, water: kind === 'wash' && field.water ? field.water[slot] : null, wade: '' }); return true; }
    }
    return false;
  }

  // isFree(uid): not playing and not being looked at by the player
  update(pets, actors, field, yard, now, dt, isFree = () => true) {
    dt = Math.min(dt, 100);
    for (const uid of this.tasks.keys()) if (!pets.some((p) => p.uid === uid)) this.drop(uid);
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
    if (p.sleeping || p.ceremony || (t.kind === 'eat' && t.path.length && yard.food <= 0)) { this.drop(p.uid); return; }
    a.pose = t.path.length || (t.water && t.wade !== 'in') ? null : { act: 'idle' };  // walking: walk() sets it, also at the corners
    if (t.path.length) {
      if (walk(a, t.path[0], RULES.pasture.walkSpeed, dt)) {
        t.path.shift();
        if (!t.path.length && t.kind === 'eat' && eatMeal(p, yard)) { p.startEating(EAT_MS); p.save(); }
      }
      return;
    }
    if (t.water && t.wade !== 'in') {  // slowly into the water, or out of it
      const out = t.wade === 'out', [x, y] = out ? t.shore : t.water;
      t.wade ||= 'going';
      if (walk(a, { x, y }, RULES.pasture.walkSpeed * WADE, dt)) { if (out) this.tasks.delete(p.uid); else t.wade = 'in'; }
      return;
    }
    t.t += dt;
    if (t.kind === 'wash') a.pose = { act: 'wash', t: t.t };
    if (t.t < (t.kind === 'eat' ? EAT_MS : t.kind === 'wash' ? WASH_MS : DRINK_MS)) return;
    if (t.kind === 'wash') { wash(p); p.save(); if (t.water) { t.wade = 'out'; return; } }
    this.tasks.delete(p.uid);
  }
}
