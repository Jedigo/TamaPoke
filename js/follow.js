// Walking speed by species on an expedition (DESIGN.md §9, option B). Cosmetic only.
//
// On an expedition the walking IS the schedule: when the companion arrives somewhere decides
// when things are found and met (trek.js). That stays exactly as it is, for every species.
// What is drawn is a second, "shown" companion that walks the same paths at its species' own
// pace: a slow one (Snorlax) falls a little behind and catches up during the pause that
// follows, so it walks slower and pauses less; a quick one (Rattata) gets there first and
// waits a little longer. Before anything is found or met, the shown one is always there:
// it walks just fast enough to arrive in time (by `deadline`).
//
// Nothing here reads or changes the game: it gets the positions and plans of the real one.

export const FOLLOW = {
  lead: 300,    // the shown companion arrives at least this long before the event is shown (ms)
  slack: 110,   // it never falls further behind than this (px) ...
  snap: 160,    // ... and beyond this (a jump: travel, a scene) it is simply put there
};

const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export function pathLength(from, pts) {
  let s = 0, at = from;
  for (const p of pts) { s += len(at, p); at = p; }
  return s;
}

export class Follower {
  constructor() { this.pos = null; this.q = []; this.way = 'down'; this.moving = false; this.plan = null; }
  // put it where the real one is, with nothing left to walk
  snap(at) { this.pos = { x: at.x, y: at.y }; this.q = []; this.moving = false; }
  // The real one set out on a new walk (`plan`: the object trek uses for it, to notice a new
  // one; `path`: the points it will go through). From wherever the shown one is, it goes to
  // where the real one starts from, then the same way.
  start(plan, from, path) {
    this.plan = plan;
    this.q = [{ x: from.x, y: from.y }, ...path.map((p) => ({ x: p.x, y: p.y }))];
  }
  left() { return this.pos ? pathLength(this.pos, this.q) : 0; }
  // Move it. real: {x, y} where the real one is now · own: its species' speed (px/s) ·
  // deadline: ms until it must be where the walk ends (Infinity: no hurry) · base: the
  // shared speed of the real one (px/s), for keeping up when too far behind.
  update(real, dt, own, deadline = Infinity, base = own) {
    if (!this.pos || len(this.pos, real) > FOLLOW.snap) { this.snap(real); return this; }
    const rest = this.left();
    let speed = own;
    if (rest > 0 && deadline < Infinity) speed = Math.max(speed, (rest * 1000) / Math.max(1, deadline));
    if (len(this.pos, real) > FOLLOW.slack) speed = Math.max(speed, base * 1.3);
    let step = (speed * dt) / 1000;
    this.moving = false;
    while (step > 0 && this.q.length) {
      const t = this.q[0], d = len(this.pos, t);
      if (d <= step) { this.pos = { x: t.x, y: t.y }; this.q.shift(); step -= d; if (d > 0.01) this.moving = true; continue; }
      const dx = t.x - this.pos.x, dy = t.y - this.pos.y;
      this.pos = { x: this.pos.x + (dx / d) * step, y: this.pos.y + (dy / d) * step };
      this.dir = { dx, dy };
      this.moving = true; step = 0;
    }
    return this;
  }
}

// One step of following the real companion of an expedition (trek.js): notices a new walk,
// works out by when the shown one must be there, and moves it. c: RULES.explore ·
// speed: the species' speed factor (motion.js) · dt: ms since the last step.
export function followTrek(f, trek, c, speed, dt) {
  const a = trek.a;
  if (!a) return f;
  if (a !== f.src || !f.pos) { f.snap(a); f.src = a; f.plan = trek.goal || trek.spot; f.real = { x: a.x, y: a.y }; return f; }
  const plan = trek.goal || trek.spot;
  if (trek.state === 'walk' && plan && plan !== f.plan) f.start(plan, f.real || a, trek.goal ? trek.goal.path : [trek.spot]);
  // a find or a meeting is shown at the end of the look: it is there before that
  const v = trek.pace ? trek.pace() : c.walkSpeed, lookMs = trek.lookMs ? trek.lookMs() : c.lookMs;
  let deadline = Infinity;
  if (trek.state === 'walk' && trek.goal) deadline = (pathLength(a, trek.goal.path) * 1000) / v + lookMs - FOLLOW.lead;
  else if (trek.state === 'look') deadline = lookMs - FOLLOW.lead - trek.t;
  else if (trek.state === 'social') deadline = 400 - trek.t;
  f.update(a, dt, v * speed, deadline, v);
  f.real = { x: a.x, y: a.y };
  return f;
}
