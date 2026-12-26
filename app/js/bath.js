// The bath (DESIGN.md §5h): scrub the dirt off with a finger, rinse the foam away, done. Pure
// logic, no drawing (bathui.js) and no storage. No timer and no way to fail; stopped early, it is
// as clean as what was done (share()).
import { RULES } from './rules.js';

const TUB = 338;  // screen y: below it the tub hides the body
const dist = Math.hypot;

export class Bath {
  // body: { w, h, area (screen px it covers; small ones have fewer patches), solid(px, py), s (screen px per sprite pixel), x, y (screen, its top left corner) }
  constructor(uid, hygiene, body, now, rand = Math.random) {
    Object.assign(this, { uid, body, rand, phase: 'scrub', t0: now, last: now, foam: [], finger: null, moved: 0, rinsed: 0 });
    const c = RULES.bath, want = Math.max(c.spots[0], Math.min(c.spots[1], Math.round((100 - hygiene) / 9), Math.round(body.area / 5200 || 9)));
    this.spots = [];
    const at = [];
    for (let y = 0; y < body.h; y++) for (let x = 0; x < body.w; x++) if (body.solid(x, y) && this.sy(y) < TUB - 8) at.push([x, y]);
    // spread over the body: each one the farthest of a few tries from those there already
    while (at.length && this.spots.length < want) {
      let best = null, far = -1;
      for (let i = 0; i < 8; i++) {
        const [px, py] = at[Math.floor(rand() * at.length) % at.length], d = Math.min(999, ...this.spots.map((q) => dist(q.px - px, q.py - py)));
        if (d > far) { far = d; best = [px, py]; }
      }
      this.spots.push({ px: best[0], py: best[1], x: this.sx(best[0]), y: this.sy(best[1]), r: 15 + rand() * 7, dirt: 1 });
    }
    this.all = this.spots.length;
  }
  sx(px) { return this.body.x + (px + 0.5) * this.body.s; }
  sy(py) { return this.body.y + (py + 0.5) * this.body.s; }
  on(x, y, near = 0) {  // on the body, or that close to it (screen px)
    const { x: bx, y: by, s, solid } = this.body, n = Math.ceil(near / s), px = Math.floor((x - bx) / s), py = Math.floor((y - by) / s);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (solid(px + i, py + j)) return true;
    return false;
  }
  press(x, y) { this.finger = { x, y }; }
  lift() { this.finger = null; }
  // the finger went there: rubs along the way. Returns true if it rubbed the body.
  move(x, y) {
    const f = this.finger; this.finger = { x, y };
    if (!f || this.phase !== 'scrub') return false;
    const c = RULES.bath, len = dist(x - f.x, y - f.y), n = Math.max(1, Math.ceil(len / 10));
    let rubbed = false;
    for (let i = 1; i <= n; i++) {
      const u = f.x + ((x - f.x) * i) / n, v = f.y + ((y - f.y) * i) / n;
      for (const q of this.spots) if (q.dirt > 0 && dist(q.x - u, q.y - v) < c.brush) q.dirt = Math.max(0, q.dirt - len / n / c.rubPx);
      if (v > TUB || !this.on(u, v, 6)) continue;
      rubbed = true;
      if (this.foam.length < c.foam && !this.foam.some((b) => dist(b.x - u, b.y - v) < 17)) this.foam.push({ x: u + (this.rand() - 0.5) * 12, y: v + (this.rand() - 0.5) * 12, r: 9 + this.rand() * 9, ph: this.rand() * 6, left: 1 });
    }
    if (rubbed) this.moved += len;
    return rubbed;
  }
  // time goes on: water runs over the foam under the shower. Returns 'rinse' or 'done' when that begins, 'end' when it is over.
  tick(now) {
    const dt = Math.min(100, Math.max(0, now - this.last)); this.last = now;
    if (this.phase === 'scrub' && this.spots.every((q) => q.dirt <= 0) && this.foam.length) { this.phase = 'rinse'; this.t0 = now; this.finger = null; this.foamed = this.foam.length; return 'rinse'; }
    if (this.phase === 'rinse') {
      const f = this.finger, c = RULES.bath;
      if (f) for (const b of this.foam) if (Math.abs(b.x - f.x) < c.shower && b.y > f.y - 40) b.left -= dt / c.rinseMs;
      this.foam = this.foam.filter((b) => b.left > 0);
      if (!this.foam.length) { this.phase = 'done'; this.t0 = now; return 'done'; }
    }
    return this.phase === 'done' && now - this.t0 >= RULES.bath.doneMs ? 'end' : '';
  }
  scrubbed() { return this.all ? 1 - this.spots.reduce((n, q) => n + q.dirt, 0) / this.all : 1; }
  // how much of the bath was done, 0..1: scrubbing is most of it
  share() { return this.phase === 'done' ? 1 : this.phase === 'rinse' ? 0.8 + 0.2 * (1 - this.foam.length / this.foamed) : 0.8 * this.scrubbed(); }
}
