// Cake pops (DESIGN.md §19): choose a flavour, roll the cake, put the stick in, dip it, decorate it. Pure logic, no
// drawing (cakepopui.js). Same handling as a drink (brew.js): press, move, lift, tick. Nothing can fail.
import { RULES } from './rules.js';
import { dayOf } from './cafe.js';

const K = () => RULES.world.pop, clamp = (v) => Math.max(0, Math.min(1, v));
export const FLAVORS = ['chocolate', 'strawberry', 'vanilla'];
export const popId = (f) => `pop_${f}`;
export const isPop = (id) => String(id).startsWith('pop_');
export const popName = (id) => `${id.slice(4).toUpperCase()} POP`;
export const BALL = { x: 233, y: 232, r: 78 }, PICK = (i) => ({ x: 62 + i * 116, y: 156, w: 110, h: 150 }), READY = { x: 153, y: 330, w: 160, h: 52 };
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

export class Pop {
  constructor(now) { Object.assign(this, { pop: true, recipe: '', r: {}, marks: {}, steps: ['flavor', 'roll', 'stick', 'dip', 'deco'], phase: 'flavor', t0: now, now, last: now, finger: null, rolled: 0, turn: 0, dip: 0, dots: [] }); }
  next(now) { this.phase = this.steps[this.steps.indexOf(this.phase) + 1] || 'done'; this.t0 = now; this.finger = null; return this.phase === 'done' ? 'done' : 'step'; }
  press(x, y) {
    this.pending = '';
    if (this.phase === 'flavor') { const i = FLAVORS.findIndex((_, k) => inside(PICK(k), x, y)); if (i >= 0) { this.recipe = popId(FLAVORS[i]); this.pending = 'step'; } return; }
    if (this.phase === 'deco') { if (this.dots.length && inside(READY, x, y)) { this.pending = 'step'; return; } this.dot(x, y); }
    if (this.phase === 'stick') { if (!this.stuck) this.stuck = this.now; return; }
    if (this.phase !== 'done') this.finger = { x, y };
  }
  lift() { this.finger = null; }
  dot(x, y) {
    const u = (x - BALL.x) / BALL.r, v = (y - BALL.y) / BALL.r;
    if (Math.hypot(u, v) > 0.92 || this.dots.length >= K().max || this.dots.some(([a, b]) => Math.hypot(a - u, b - v) < 0.17)) return false;
    this.dots.push([Math.round(u * 100) / 100, Math.round(v * 100) / 100]); return true;
  }
  move(x, y) {
    const f = this.finger; if (!f) return false;
    this.finger = { x, y };
    if (this.phase === 'roll') { const d = Math.hypot(x - f.x, y - f.y); this.rolled = clamp(this.rolled + Math.min(d, 60) / K().rollPx); this.turn += (x - f.x) / 40; return d > 0.5; }
    return this.phase === 'deco' && this.dot(x, y);
  }
  tick(now) {
    const dt = Math.min(100, Math.max(0, now - this.last)); this.last = this.now = now;
    if (this.pending) { this.pending = ''; return this.next(now); }
    if (this.phase === 'roll' && this.rolled >= 1) return this.next(now);
    if (this.phase === 'stick' && this.stuck && now - this.stuck > 650) return this.next(now);
    if (this.phase === 'dip') { if (this.finger) this.dip = clamp(this.dip + dt / K().dipMs); if (this.dip >= 1) return this.next(now); }
    if (this.phase === 'deco' && this.dots.length >= K().max) return this.next(now);
    return '';
  }
  stars() { const n = this.dots.length, m = K().sprinkles; return n >= m ? 3 : n >= m / 2 ? 2 : 1; }
}

// a customer takes one, pays and goes: any customer is glad of one
export function servePop(c, purse, guestId, stars, now, rand = Math.random) {
  const q = c.guests.find((x) => x.id === guestId);
  if (!q) return { error: 'It is gone' };
  if (!(stars >= 1 && stars <= 3)) return { error: 'No such cake pop' };
  const money = K().pay + K().starPay * (stars - 1), [a, b] = RULES.cafe.everyMin;
  c.guests.splice(c.guests.indexOf(q), 1);
  if (c.next < now) c.next = now + Math.round((a + rand() * (b - a)) * 60);
  purse.money += money;
  return { pop: true, match: false, money, guest: q };
}
export const popsLeft = (p, now) => (p.popDay === dayOf(now) ? Math.max(0, K().perDay - (p.pops || 0)) : K().perDay);
export function whyNoPop(p, now) { return !p ? 'Nobody is here' : p.isEgg() ? 'It has to hatch first' : p.away ? 'It is exploring' : p.sleeping ? 'It is sleeping' : p.ceremony ? 'Busy right now' : popsLeft(p, now) < 1 ? 'Enough sweets for today' : ''; }
export function givePop(p, stars, now) {
  const e = whyNoPop(p, now); if (e) return { error: e };
  const left = popsLeft(p, now), was = p.fullness;
  p.popDay = dayOf(now); p.pops = K().perDay - left + 1;
  p.fullness = Math.min(100, p.fullness + K().food); p.addJoy(K().joy[Math.max(1, Math.min(3, stars)) - 1], true); p.registerCare();
  return { pop: true, food: Math.round(p.fullness - was), loved: false };
}
