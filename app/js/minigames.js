// Training minigames, rules only (DESIGN.md §5b): no drawing, no clock, no rewards.
// Each has update(dt), tap(), done, score() in 0..1 and `events` for sound/animation.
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
    this.n = 0; this.points = 0; this.done = false;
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
    this.last = kind; this.results.push(kind);
    this.points += this.cfg.value[kind];
    this.state = 'strike'; this.t = 0;
    return kind;
  }
  score() { return this.points / (this.cfg.strikes * this.cfg.value.perfect); }
  rating() { return ratingOf(this.score(), this.cfg); }
}

export const MINIGAMES = {
  atk: { name: 'POWER STRIKE', hint: 'Tap when the marker is in the green', make: (r) => new PowerStrike(r) },
};
