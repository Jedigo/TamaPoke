// Making a drink by hand (DESIGN.md §12): grind, pull the shot, steam the milk, pour. Pure logic,
// no drawing (cafeui.js). No timer, no failing: whatever comes out is a drink of one to three stars.
import { RULES } from './rules.js';
import { RECIPES } from './cafe.js';

export const CUP = { x: 233, y: 236, r: 92 };  // the cup from above, when pouring
const TURN = { x: 233, y: 236 };               // the middle of the grinder
const dist = Math.hypot, clamp = (v) => Math.max(0, Math.min(1, v));
export const STEPS = { grind: 'GRIND', shot: 'ESPRESSO', milk: 'STEAM', pour: 'POUR', done: 'READY' };
// how good letting go at v was: in the zone 1, close to it a half, else 0
export const grade = (v, [a, b]) => (v >= a && v <= b ? 1 : v >= a - RULES.cafe.near && v <= b + RULES.cafe.near ? 0.5 : 0);

export class Brew {
  constructor(recipe, now) {
    const r = RECIPES[recipe];
    Object.assign(this, { recipe, r, steps: ['grind', 'shot', ...(r.milk ? ['milk'] : []), 'pour'], phase: 'grind', t0: now, last: now, finger: null, angle: 0, grind: 0, shot: 0, milk: 0, poured: 0, inside: 0, art: [], marks: {}, said: '' });
  }
  next(now) { this.phase = this.steps[this.steps.indexOf(this.phase) + 1] || 'done'; this.t0 = now; this.finger = null; }
  press(x, y) { if (this.phase !== 'done') this.finger = { x, y }; }
  lift(now) {
    const c = RULES.cafe, had = !!this.finger;
    this.finger = null;
    if (!had) return;
    // a short touch by mistake doesn't end a step
    if (this.phase === 'shot') { if (this.shot >= c.least) this.mark('shot', this.shot, this.r.shot, now); else this.shot = 0; } 
    else if (this.phase === 'milk' && this.milk >= c.least) this.mark('milk', this.milk, this.r.milk, now);
  }
  mark(step, v, zone, now) {
    this.marks[step] = grade(v, zone);
    this.said = this.marks[step] === 1 ? 'PERFECT!' : this.marks[step] ? 'GOOD' : 'OK'; this.saidAt = now;
    this.next(now);
  }
  // returns true if that did something (for the sounds)
  move(x, y) {
    const f = this.finger, c = RULES.cafe;
    if (!f) return false;
    this.finger = { x, y };
    if (this.phase === 'grind') {
      if (dist(x - TURN.x, y - TURN.y) < 22 || dist(f.x - TURN.x, f.y - TURN.y) < 22) return false;
      let d = Math.atan2(y - TURN.y, x - TURN.x) - Math.atan2(f.y - TURN.y, f.x - TURN.x);
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      this.angle += d; this.grind = clamp(this.grind + Math.abs(d) / (Math.PI * 2 * c.turns));
      return Math.abs(d) > 0.01;
    }
    if (this.phase === 'milk') { this.milk = clamp(this.milk + Math.abs(y - f.y) / c.steamPx); return Math.abs(y - f.y) > 0.5; }
    return false;
  }
  tick(now) {
    const c = RULES.cafe, dt = Math.min(100, Math.max(0, now - this.last)), f = this.finger; this.last = now;
    if (this.phase === 'grind' && this.grind >= 1) { this.next(now); return 'step'; }
    if (this.phase === 'shot' && f) { this.shot = clamp(this.shot + dt / c.shotMs); if (this.shot >= 1) this.mark('shot', 1, this.r.shot, now); }
    if (this.phase === 'milk' && this.milk >= 1) this.mark('milk', 1, this.r.milk, now);
    if (this.phase === 'pour' && f) {
      const x = f.x - CUP.x, y = f.y - CUP.y, inside = dist(x, y) < CUP.r - 6, k = Math.min(dt / c.pourMs, 1 - this.poured);
      this.poured += k; if (inside) this.inside += k;
      const l = this.art[this.art.length - 1];
      if (inside && (!l || dist(l[0] - x, l[1] - y) > 5)) this.art.push([Math.round(x), Math.round(y)]);
      if (this.poured >= 0.999) {
        const share = this.inside / this.poured;
        this.marks.pour = share >= 0.85 ? 1 : share >= 0.6 ? 0.5 : 0;
        this.phase = 'done'; this.t0 = now; this.finger = null;
        return 'done';
      }
    }
    return '';
  }
  stars() {
    const l = Object.values(this.marks), v = l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;
    return v >= 0.8 ? 3 : v >= 0.4 ? 2 : 1;
  }
}
