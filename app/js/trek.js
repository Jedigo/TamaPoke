// The companion on an expedition, while the player watches (DESIGN.md §7e). Like play.js
// and yardlife.js: pure logic that moves an actor and says what it shows; main.js draws it.
//
// It explores by itself: wanders, pauses, and now and then walks to something worth a look
// and investigates it. The player can point at a thing by tapping it (point()): the
// companion then goes there next. There is no way to steer it over the ground.
// Pointing never makes anything new: what a thing holds is decided by explore.js alone.
//
// actor a: { x, y, way, pose: {act, t} | null }   goal: { kind, id, x, y, path, by: 'self' | 'player' }
import { RULES } from './rules.js';
import { AREAS, standAt, fieldOf } from './areas.js';
import { walk } from './play.js';
import { route } from './yardlife.js';
import { gather, bushesReady, discoverPath, unknownPaths } from './explore.js';

const X = () => RULES.explore;

export class Trek {
  constructor(rand = Math.random) { this.rand = rand; this.area = ''; this.a = null; this.reset(); }
  reset() { this.goal = null; this.spot = null; this.state = 'idle'; this.t = 0; this.nextIdea = 0; this.mark = 0; }

  // (re)place the companion: at the area's entry, or at the pathway it came through from `from`
  enter(area, from = '') {
    const back = AREAS[area].paths.find((p) => p.to === from), s = back && standAt(back);
    const [x, y] = s ? [s.x, s.y] : AREAS[area].spawn;
    this.area = area; this.field = fieldOf(area);
    this.a = { x, y, way: 'up', pose: null };
    this.reset();
  }
  between([lo, hi]) { return lo + this.rand() * (hi - lo); }

  // the things of the area the companion can go and look at
  things() { const A = AREAS[this.area]; return [...A.bushes.map((b) => ({ kind: 'bush', ...b })), ...A.paths.map((p) => ({ kind: 'path', id: p.to, ...p }))]; }
  thingAt(x, y, reach = 30) {
    let best = null, d0 = reach;
    for (const t of this.things()) { const d = Math.hypot(t.x - x, t.y - (t.kind === 'path' ? 14 : 8) - y); if (d < d0) { best = t; d0 = d; } }
    return best;
  }

  // The player tapped a thing. True if the companion will go there (or already is).
  point(thing, now) {
    if (!thing || !this.a) return false;
    if (this.goal && this.goal.kind === thing.kind && this.goal.id === thing.id) { this.goal.by = 'player'; return true; }
    if (this.state === 'look') return false;  // let it finish what it is looking at
    return this.go(thing, 'player', now);
  }
  go(thing, by, now) {
    const s = standAt(thing), path = route(this.a, [s.x, s.y], this.field);
    if (!path) return false;
    this.goal = { kind: thing.kind, id: thing.id, x: thing.x, y: thing.y, path, by };
    this.spot = null; this.state = 'walk'; this.mark = by === 'player' ? now + 900 : 0;
    return true;
  }

  // Advance. Returns what happened: [{kind: 'found', item, n} | {kind: 'empty', by} | {kind: 'look'}
  // | {kind: 'path', to, found, by}]: by 'player' means: ask whether to go through
  update(world, bag, now, dt, nowEpoch) {
    const out = [], a = this.a, c = X();
    if (!a || !world.trip) return out;
    dt = Math.min(dt, 100);  // the app was in the background: don't jump
    a.pose = null;
    if (this.state === 'look') {
      this.t += dt;
      a.pose = { act: 'hop', t: this.t % 650 };
      if (this.t < c.lookMs) return out;
      const g = this.goal; this.goal = null;
      if (g.kind === 'bush') out.push(gather(world, bag, g.id, nowEpoch, this.rand) || { kind: 'empty', by: g.by });
      // a pathway: found now, or one the player sent it to. Going through is asked, never done here.
      else if (g.kind === 'path') { const e = discoverPath(world, g.id); if (e) out.push({ ...e, found: true, by: g.by }); else if (g.by === 'player') out.push({ kind: 'path', to: g.id, found: false, by: g.by }); }
      else out.push({ kind: 'look' });
      this.rest(now);
      return out;
    }
    if (this.state === 'walk') {
      const next = this.goal ? this.goal.path[0] : this.spot;
      if (!next) { this.rest(now); return out; }
      if (!walk(a, next, c.walkSpeed, dt)) return out;
      if (!this.goal) { this.rest(now); return out; }
      this.goal.path.shift();
      if (!this.goal.path.length) { this.state = 'look'; this.t = 0; a.way = this.goal.y < a.y ? 'up' : a.way; }
      return out;
    }
    // idle: a little pause, then an idea, a stroll, or standing around a bit longer
    if (now < this.until) { if (this.posing) a.pose = { act: 'pose', t: now - this.t0 }; return out; }
    this.posing = false;
    if (!this.nextIdea) this.nextIdea = now + this.between(c.ideaSec) * 500;
    if (now >= this.nextIdea) {
      this.nextIdea = now + this.between(c.ideaSec) * 1000;
      // a bush with berries, or just a patch of tall grass that looks interesting
      const ready = bushesReady(world, this.area, nowEpoch).map((b) => ({ kind: 'bush', ...b }));
      const hidden = unknownPaths(world, this.area).map((p) => ({ kind: 'path', id: p.to, ...p }));
      const pool = hidden.length && this.rand() < c.pathIdea ? hidden : ready.length && this.rand() < c.berryIdea ? ready
        : AREAS[this.area].grass.map(([x, y], i) => ({ kind: 'sight', id: `g${i}`, x, y: y - 14 }));
      if (pool.length && this.go(pool[Math.floor(this.rand() * pool.length)], 'self', now)) return out;
    }
    if (this.rand() < c.wanderChance) {
      for (let i = 0; i < 12; i++) {
        const [x, y] = this.field.randomSpot(this.rand), d = Math.hypot(x - a.x, y - a.y);
        if (d > 45 && d < 230 && this.field.clearPath(a.x, a.y, x, y)) { this.spot = { x, y }; this.state = 'walk'; return out; }
      }
    }
    this.rest(now, this.rand() < 0.5);
    return out;
  }
  // stand still for a moment; sometimes with a little pose
  rest(now, pose = false) {
    this.state = 'idle'; this.spot = null; this.posing = pose; this.t0 = now;
    this.until = now + this.between(X().pauseSec) * 1000;
  }
}
