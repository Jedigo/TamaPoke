// A friend from the pasture comes to see the companion at home, plays with it for a while and goes back (the user,
// 2026-12-29; RULES.lively.visit). Only for show and only while somebody watches: nothing is saved, nothing is given, and it
// stays one of the pasture. Pure logic like play.js: it moves the visitor; main.js draws, play.js and gearlife.js do the playing.
import { RULES } from './rules.js';
import { canPlay, walk } from './play.js';

const C = () => RULES.lively.visit, FADE = 700, NEAR = 58;
export class Visits {
  constructor(rand = Math.random) { this.rand = rand; this.v = null; this.next = 0; this.last = 0; }
  is(uid) { return !!this.v && this.v.uid === uid; }
  // it can play by itself now (not on its way in or out)
  settled(uid) { return this.is(uid) && this.v.phase === 'stay'; }
  meeting() { return !!this.v && (this.v.phase === 'come' || this.v.phase === 'bye'); }  // both stand still for it
  fade() { return this.v ? this.v.fade : 1; }
  later(now, first) { const [a, b] = C()[first ? 'firstSec' : 'everySec']; this.next = now + (a + this.rand() * (b - a)) * 1000; }
  clear() { this.v = null; this.next = 0; }
  fit(p) { return canPlay(p) && Math.min(p.energy, p.fullness, p.hygiene, p.joy) >= C().minEnergy; }

  // where it comes in: a free place at the far left or right that it can walk from to beside the companion
  way(a, field) {
    let best = null, top = 0; const tried = new Set();
    for (let i = 0; i < 60 && top < 125; i++) {  // far enough to the side is good enough: every way looked at costs the board a millisecond or two
      const [x, y] = field.randomSpot(), k = `${x},${y}`; if (Math.abs(x - 233) <= top || tried.has(k)) continue;
      tried.add(k);
      for (const side of x < a.x ? [-1, 1] : [1, -1]) {
        const to = { x: a.x + side * NEAR, y: a.y };
        if (field.walkable(to.x, to.y) && field.clearPath(x, y, to.x, to.y)) { best = { from: { x, y }, to }; top = Math.abs(x - 233); break; }
      }
    }
    return best;
  }

  // pals: the ones in the pasture, the best friend first. actor(p): where it is now. free: the companion has time
  // Returns events: come | met | bye | gone
  update(c, a, pals, actor, field, now, dt, free, busy) {
    const out = [], v = this.v; dt = Math.min(dt, 100);
    if (!v) {
      if (!this.next) this.later(now, true);
      if (now < this.next || !free || !canPlay(c) || c.energy < C().minEnergy) return out;
      const list = pals.filter((p) => this.fit(p)), other = list.filter((p) => p.uid !== this.last), of = other.length ? other : list;
      const p = of[Math.floor(this.rand() * this.rand() * of.length)], w = p && this.way(a, field);
      if (!w) { this.next = now + 10000; return out; }
      this.v = { uid: p.uid, phase: 'come', fade: 0, to: w.to, from: w.from, t0: now, end: 0 }; this.last = p.uid;
      const b = actor(p); Object.assign(b, { x: w.from.x, y: w.from.y, tx: w.from.x, ty: w.from.y, mode: 0, pose: null });
      out.push({ kind: 'come', p }); return out;
    }
    const p = pals.find((q) => q.uid === v.uid);
    if (!p) { this.clear(); this.later(now); return out; }
    const b = actor(p);
    if (v.phase !== 'go' && (p.sleeping || p.ceremony || c.sleeping)) { v.phase = 'go'; v.at = null; v.t0 = now; }
    if (v.phase === 'come') {
      v.fade = Math.min(1, (now - v.t0) / FADE);
      if (walk(b, v.to, RULES.pasture.walkSpeed, dt) || now - v.t0 > 12000) {
        const [lo, hi] = C().staySec; v.phase = 'stay'; v.end = now + (lo + this.rand() * (hi - lo)) * 1000; b.pose = null; b.until = 0; out.push({ kind: 'met', p });
      }
    } else if (v.phase === 'stay') {
      if (now >= v.end && !busy(v.uid)) { v.phase = 'bye'; v.t0 = now; out.push({ kind: 'bye', p }); }
    } else if (v.phase === 'bye') {  // they look at each other once more
      b.way = b.way8 = a.x < b.x ? 'left' : 'right'; b.pose = { act: 'stand', way: b.way, t: now - v.t0 };
      if (now - v.t0 > 1500) { v.phase = 'go'; v.t0 = now; v.at = field.clearPath(b.x, b.y, v.from.x, v.from.y) ? v.from : null; }
    } else {
      const there = !v.at || walk(b, v.at, RULES.pasture.walkSpeed, dt) || now - v.t0 > 12000;
      if (there && !v.out) v.out = now;
      if (v.out) { v.fade = Math.max(0, 1 - (now - v.out) / FADE); if (!v.fade) { this.clear(); this.later(now); out.push({ kind: 'gone', p }); } }
    }
    return out;
  }
}
