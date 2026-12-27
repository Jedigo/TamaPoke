// Training minigames, rules only (DESIGN.md §5b): no drawing, no clock, no rewards.
// Each has update(dt), tap(dx, dy), done, state ('ready' first), score() in 0..1,
// rating() and `events` ('tap' | 'good' | 'perfect' | 'miss') for the sounds.
// Time only moves through update(), so a paused app pauses the exercise.
// Numbers: RULES.training.games (rules.js).
import { RULES } from './rules.js';

export function ratingOf(score, cfg) {
  return score >= cfg.excellent ? 'excellent' : score >= cfg.good ? 'good' : 'poor';
}

// Power Strike (Attack): a marker sweeps over a bar; tap while it is in the zone.
export class PowerStrike {
  constructor(rand = Math.random) {
    this.cfg = RULES.training.games.atk;
    this.rand = rand;
    this.n = 0; this.points = 0; this.done = false; this.events = [];
    this.results = [];      // 'perfect' | 'good' | 'miss', one per strike
    this.last = null;       // the strike being animated
    this.state = 'ready'; this.t = 0;
    this.#place();
  }
  #place() {  // a new zone, away from the ends and from where the sweep starts
    this.zone = 0.3 + this.rand() * 0.55;
    this.sweep = 0;
  }
  // marker position 0..1: there and back, a bit faster on every strike
  get pos() { const x = this.sweep % 2; return x <= 1 ? x : 2 - x; }
  get sweepMs() { return this.cfg.sweepMs * Math.pow(this.cfg.speedUp, this.n); }
  update(dt) {
    if (this.done) return;
    dt = Math.min(dt, 100);
    this.t += dt;
    if (this.state === 'ready') { if (this.t >= this.cfg.readyMs) { this.state = 'aim'; this.t = 0; } }
    else if (this.state === 'aim') {
      this.sweep += dt / this.sweepMs;
      if (this.sweep >= this.cfg.maxSweeps) this.#strike('miss');  // waited too long
    } else if (this.t >= this.cfg.strikeMs) {
      if (++this.n >= this.cfg.strikes) { this.done = true; return; }
      this.#place(); this.state = 'aim'; this.t = 0;
    }
  }
  tap() {
    if (this.done || this.state !== 'aim') return null;
    const off = Math.abs(this.pos - this.zone);
    return this.#strike(off <= this.cfg.perfect ? 'perfect' : off <= this.cfg.zone ? 'good' : 'miss');
  }
  #strike(kind) {
    this.last = kind; this.results.push(kind); this.events.push(kind);
    this.points += this.cfg.value[kind];
    this.state = 'strike'; this.t = 0;
    return kind;
  }
  score() { return this.points / (this.cfg.strikes * this.cfg.value.perfect); }
  rating() { return ratingOf(this.score(), this.cfg); }
}

// Obstacle Course (Speed): hurdles scroll towards the pet; tap to jump over them.
export class ObstacleCourse {
  constructor(rand = Math.random) {
    this.cfg = RULES.training.games.spe;
    this.state = 'ready'; this.t = 0; this.done = false; this.events = [];
    this.jump = -1;        // ms since take-off, -1 = on the ground
    this.land = 0; this.stumble = 0; this.run = 0; this.cleared = 0; this.passed = 0;
    // x = distance to the pet. Gaps are in time, so faster also means further apart.
    let x = 330, v = this.cfg.speed;
    this.hurdles = Array.from({ length: this.cfg.hurdles }, () => {
      const [a, b] = this.cfg.gapMs, h = { x, kind: Math.floor(rand() * this.cfg.kinds.length), hit: false, over: false };
      x += v * (a + rand() * (b - a)); v *= this.cfg.speedUp;
      return h;
    });
  }
  get speed() { return this.cfg.speed * Math.pow(this.cfg.speedUp, this.passed); }
  get height() { return this.jump < 0 ? 0 : this.cfg.jumpHeight * Math.sin((this.jump / this.cfg.jumpMs) * Math.PI); }
  update(dt) {
    if (this.done) return;
    for (dt = Math.min(dt, 100); dt > 0; dt -= 10) this.#step(Math.min(dt, 10));  // small steps: no hurdle is skipped
  }
  #step(dt) {
    this.t += dt;
    if (this.state === 'ready') { if (this.t >= this.cfg.readyMs) { this.state = 'run'; this.t = 0; } return; }
    if (this.state === 'end') { if (this.t >= this.cfg.endMs) this.done = true; return; }
    if (this.land > 0) this.land -= dt;
    if (this.jump >= 0 && (this.jump += dt) >= this.cfg.jumpMs) { this.jump = -1; this.land = this.cfg.landMs; }
    if (this.stumble > 0) this.stumble -= dt;
    const d = this.speed * dt;
    this.run += d;
    for (const h of this.hurdles) {
      h.x -= d;
      const k = this.cfg.kinds[h.kind], half = k.w / 2 + 8 - this.cfg.margin;
      if (!h.hit && !h.over && Math.abs(h.x) <= half && this.height < k.h - this.cfg.margin) { h.hit = true; this.stumble = 350; this.events.push('miss'); }
      if (!h.over && h.x < -half) { h.over = true; this.passed++; if (!h.hit) { this.cleared++; this.events.push('good'); } }
    }
    if (this.passed >= this.hurdles.length) { this.state = 'end'; this.t = 0; }
  }
  tap() { if (this.state === 'run' && this.jump < 0 && this.land <= 0) { this.jump = 0; this.events.push('tap'); } }
  score() { return this.cleared / this.hurdles.length; }
  rating() { return ratingOf(this.score(), this.cfg); }
}

// Guard Practice (Defense): balls fly in from the left, the top or the right. Tap on
// that side to guard it when the ball arrives; guarding the wrong side leaves you open.
export class GuardPractice {
  constructor(rand = Math.random) {
    const c = this.cfg = RULES.training.games.def;
    this.state = 'ready'; this.t = 0; this.done = false; this.events = [];
    this.guard = null; this.guardT = 0; this.blocked = 0; this.hurt = 0;
    let at = 300, fly = c.flightMs, last = '';
    this.balls = Array.from({ length: c.balls }, () => {
      const sides = ['left', 'top', 'right'].filter((s) => s !== last || rand() < 0.4);
      const b = { side: last = sides[Math.floor(rand() * sides.length)], start: at, fly, result: '' };
      at += c.everyMs; fly *= c.speedUp;
      return b;
    });
  }
  // 0 = just launched, 1 = arrives at the pet
  progress(b) { return this.state === 'ready' ? 0 : (this.t - b.start) / b.fly; }
  update(dt) {
    if (this.done) return;
    dt = Math.min(dt, 100);
    this.t += dt;
    if (this.state === 'ready') { if (this.t >= this.cfg.readyMs) { this.state = 'play'; this.t = 0; } return; }
    if (this.guard) { this.guardT += dt; if (this.guardT >= this.cfg.guardMs + this.cfg.recoverMs) this.guard = null; }
    if (this.hurt > 0) this.hurt -= dt;
    for (const b of this.balls) {
      if (b.result || this.progress(b) < 1) continue;
      const ok = this.guarding() === b.side;
      b.result = ok ? 'block' : 'miss'; b.endT = this.t;
      if (ok) { this.blocked++; this.guardT = this.cfg.guardMs; this.events.push('good'); }
      else { this.hurt = 320; this.events.push('miss'); }
    }
    const last = this.balls[this.balls.length - 1];
    if (last.result && this.t - last.endT >= this.cfg.endMs) this.done = true;
  }
  guarding() { return this.guard && this.guardT < this.cfg.guardMs ? this.guard : ''; }
  // dx, dy: where the tap is, seen from the pet
  tap(dx, dy) {
    if (this.state !== 'play' || this.guard) return;
    this.guard = -dy > Math.abs(dx) ? 'top' : dx < 0 ? 'left' : 'right';
    this.guardT = 0; this.events.push('tap');
  }
  score() { return this.blocked / this.balls.length; }
  rating() { return ratingOf(this.score(), this.cfg); }
}

// Chansey's Snacks (HP): Chansey tosses food onto spots around the pet, where it lies for a
// moment. Tap the good food to eat it, leave the yucky one. Spots: from the middle of the pet.
export const SPOTS = [[-142, -34], [142, -34], [-128, 58], [128, 58], [-84, 138], [84, 138]];
export const GOOD = ['oran', 'sitrus', 'pecha'], YUCKY = ['bone', 'rotten'];
export class ChanseySnacks {
  constructor(rand = Math.random) {
    const c = this.cfg = RULES.training.games.hp, pick = (l) => l[Math.floor(rand() * l.length)], n = c.foods + c.yucky;
    this.state = 'ready'; this.t = 0; this.done = false; this.events = [];
    this.fill = 0; this.sick = 0; this.ate = null;
    // never yucky first, never three yucky in a row; the egg comes in the second half
    let kinds; do { kinds = Array.from({ length: n }, (_, i) => i < c.yucky); for (let i = n - 1; i > 0; i--) { const k = Math.floor(rand() * (i + 1)); [kinds[i], kinds[k]] = [kinds[k], kinds[i]]; } } while (kinds[0] || kinds.some((b, i) => b && kinds[i + 1] && kinds[i + 2]));
    const late = kinds.map((b, i) => (!b && i >= n / 2 ? i : -1)).filter((i) => i >= 0), egg = pick(late); let at = 200, used = [];
    this.foods = kinds.map((bad, i) => {
      const q = i / (n - 1), mix = ([a, b]) => a + (b - a) * q, spot = pick(SPOTS.map((_, k) => k).filter((k) => !used.includes(k)));
      used = [...used, spot].slice(-3);  // a spot is free again before the next one lands on it
      const f = { kind: bad ? pick(YUCKY) : i === egg ? 'egg' : pick(GOOD), bad, spot, at, stay: mix(c.stayMs), result: '', endT: 0 };
      at += mix(c.everyMs); return f;
    });
    this.total = c.foods - 1 + c.egg;
  }
  // 0..1 on its way, then lying there
  flight(f) { return this.state === 'ready' ? -1 : (this.t - f.at) / this.cfg.flyMs; }
  // how much longer it lies there: 1 = just landed, 0 = gone
  left(f) { return 1 - (this.t - f.at - this.cfg.flyMs) / f.stay; }
  update(dt) {
    if (this.done) return;
    dt = Math.min(dt, 100); this.t += dt;
    if (this.state === 'ready') { if (this.t >= this.cfg.readyMs) { this.state = 'play'; this.t = 0; } return; }
    if (this.sick > 0) this.sick -= dt;
    for (const f of this.foods) if (!f.result && this.left(f) <= 0) { f.result = 'gone'; f.endT = this.t; }
    if (this.foods.every((f) => f.result && this.t - f.endT >= this.cfg.endMs)) this.done = true;
  }
  tap(dx, dy) {
    if (this.state !== 'play' || this.sick > 0) return;
    const c = this.cfg, off = (f) => Math.hypot(SPOTS[f.spot][0] - dx, SPOTS[f.spot][1] - dy);
    const f = this.foods.filter((x) => !x.result && this.flight(x) >= 0.6 && off(x) <= c.reach).sort((a, b) => off(a) - off(b))[0];
    if (!f) return;
    f.result = 'eaten'; f.endT = this.t; this.ate = f;
    if (f.bad) { this.sick = c.sickMs; this.fill = Math.max(0, this.fill - c.bad); this.events.push('bad'); }
    else { this.fill = Math.min(this.total, this.fill + (f.kind === 'egg' ? c.egg : 1)); this.events.push(f.kind === 'egg' ? 'perfect' : 'good'); }
  }
  score() { return this.fill / this.total; }
  rating() { return ratingOf(this.score(), this.cfg); }
}

export const MINIGAMES = {
  hp: { name: 'CHANSEY SNACKS', hint: 'Good food fills the heart!', helper: 113, make: (r) => new ChanseySnacks(r) },
  atk: { name: 'POWER STRIKE', hint: 'Tap when the marker is in the green', make: (r) => new PowerStrike(r) },
  def: { name: 'GUARD PRACTICE', hint: 'Tap the side the ball comes from', make: (r) => new GuardPractice(r) },
  spe: { name: 'OBSTACLE COURSE', hint: 'Tap to jump', make: (r) => new ObstacleCourse(r) },
};
