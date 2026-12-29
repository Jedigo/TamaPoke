// The Cake Pop Station (DESIGN.md §19c): bought once for the cafe, recipe cards for more flavours, customers who ask for
// cake pops, and making one by hand: roll, stick, dip, decorate. Pure logic, no drawing (cakepopui.js). Handled like a
// drink (brew.js): press, move, lift, tick. Nothing needs timing, nothing can fail, letting go loses nothing.
//   cafe.station 1 = bought · cafe.pops { flavour: best stars } · cafe.popFirst 1 = the next customer asks for one
import { RULES } from './rules.js';
import { dayOf } from './cafe.js';

const K = () => RULES.world.pop, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const FLAVORS = ['chocolate', 'strawberry', 'vanilla'], FIRST = 'chocolate';
export const popId = (f) => `pop_${f}`;
export const flavorOf = (id) => String(id).slice(4);
export const isPop = (id) => String(id).startsWith('pop_');
export const popName = (id) => `${flavorOf(id).toUpperCase()} POP`;

// ---- what the cafe owns. '' = done, else why not (nothing changes then)
export const hasStation = (c) => !!c.station;
export const knowsPop = (c, f) => !!c.station && !!c.pops && f in c.pops;
export const recipePrice = (f) => K().recipe[f] || 0;
export function buyStation(c, purse) {
  if (c.station) return 'You have it already';
  if (purse.money < K().station) return 'Not enough money';
  purse.money -= K().station; c.station = 1; c.pops = { [FIRST]: 0, ...c.pops }; c.popFirst = 1;
  return '';
}
export function buyRecipe(c, purse, f) {
  if (!c.station) return 'You need the station first';
  if (!FLAVORS.includes(f)) return 'No such recipe';
  if (f in c.pops) return 'You know it already';
  if (purse.money < recipePrice(f)) return 'Not enough money';
  purse.money -= recipePrice(f); c.pops[f] = 0;
  return '';
}

// ---- making one
export const BALL = { x: 233, y: 206, r: 76 }, BOARD = { x: 233, y: 236, rx: 118, ry: 74 };
export const STICK = { len: 124, x: 356, y: 214, hold: 62 };                      // where it waits (its tip), and how far below the tip it is held
export const DIP = { r: 60, top: 166, rim: 292, deep: 300 };                      // the middle of the cake: up, and all the way in
export const POT = (i) => ({ x: 70, y: 146 + i * 82, r: 35 }), READY = { x: 394, y: 228, r: 42 };
export const TOPPINGS = ['sprinkle', 'star', 'heart'], CRUMBS = 22;
const touch = DIP.rim - DIP.r;  // from here down it is in the frosting

export class Pop {
  constructor(now, recipe = popId(FIRST)) {
    const crumbs = Array.from({ length: CRUMBS }, (_, i) => { const a = i * 2.4 + 0.6, d = 0.55 + 0.45 * ((i * 7) % 10) / 9; return { x: BOARD.x + Math.cos(a) * BOARD.rx * 1.12 * d, y: BOARD.y + Math.sin(a) * BOARD.ry * 1.15 * d, r: 5 + (i * 5) % 5, at: 0 }; });
    const pts = Array.from({ length: 22 }, (_, i) => { const z = 1 - (2 * i + 1) / 22, q = Math.sqrt(1 - z * z), a = i * 2.4; return [Math.cos(a) * q, Math.sin(a) * q, z]; });  // on a ball: they turn with it
    Object.assign(this, { pop: true, recipe, r: {}, marks: {}, steps: ['roll', 'stick', 'dip', 'deco'], phase: 'roll', t0: now, now, last: now, finger: null, snd: '',
      way: 0, rolled: 0, ball: { x: BOARD.x, y: BOARD.y }, crumbs, pts, round: 0, tip: { x: STICK.x, y: STICK.y }, stuck: 0, dy: DIP.top, dx: 0, coat: 0, coated: 0, kind: 0, dots: [] });
  }
  size() { return 42 + 34 * this.rolled; }
  next(now) { this.phase = this.steps[this.steps.indexOf(this.phase) + 1] || 'done'; this.t0 = now; this.finger = null; return this.phase === 'done' ? 'done' : 'step'; }
  press(x, y) {
    if (this.phase === 'done') return;
    if (this.phase === 'deco') {
      if (this.dots.length && Math.hypot(x - READY.x, y - READY.y) <= READY.r + 6) { this.pending = true; return; }
      const i = TOPPINGS.findIndex((_, k) => Math.hypot(x - POT(k).x, y - POT(k).y) <= POT(k).r + 6);
      if (i >= 0) { this.kind = i; this.snd = 'pick'; return; }
      if (this.dot(x, y)) this.snd = 'dot';
    }
    this.finger = { x, y }; this.drag = 0;
  }
  lift() { this.finger = null; }
  dot(x, y) {
    const u = (x - BALL.x) / BALL.r, v = (y - BALL.y) / BALL.r;
    if (Math.hypot(u, v) > 0.88 || this.dots.length >= K().max || this.dots.some(([a, b]) => Math.hypot(a - u, b - v) < 0.2)) return false;
    this.dots.push([Math.round(u * 100) / 100, Math.round(v * 100) / 100, this.kind, this.now]); return true;
  }
  move(x, y) {
    const f = this.finger; if (!f) return false;
    this.finger = { x, y }; this.drag += Math.hypot(x - f.x, y - f.y);
    if (this.phase === 'roll') { const d = Math.hypot(x - f.x, y - f.y); if (!this.round) this.way += Math.min(d, 60); return d > 0.5; }
    return this.phase === 'deco' && this.dot(x, y);
  }
  spin(dx, dy) {  // the cake turns the way it rolls
    const a = dx / this.size(), b = dy / this.size(), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    for (const p of this.pts) { const x = p[0] * ca + p[2] * sa, z = p[2] * ca - p[0] * sa; p[0] = x; p[2] = z * cb - p[1] * sb; p[1] = p[1] * cb + z * sb; }
  }
  tick(now) {
    const dt = Math.min(100, Math.max(0, now - this.last)), f = this.finger; this.last = this.now = now;
    if (this.pending) { this.pending = false; return this.next(now); }
    if (this.phase === 'roll') {  // it follows the finger, takes up the crumbs and gets rounder
      const b = this.ball, k = Math.min(1, dt / (this.round ? 130 : 70)), t = this.round ? BALL : f;
      if (t) {
        let u = (t.x - BOARD.x) / BOARD.rx, v = (t.y - BOARD.y) / BOARD.ry; const d = Math.hypot(u, v); if (d > 1) { u /= d; v /= d; }
        const nx = b.x + (BOARD.x + u * BOARD.rx - b.x) * k, ny = b.y + (BOARD.y + v * BOARD.ry - b.y) * k; this.spin(nx - b.x, ny - b.y); b.x = nx; b.y = ny;
      }
      this.rolled = clamp(this.way / K().rollPx);
      const left = this.crumbs.filter((c) => !c.at).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)), due = left.length - Math.round(CRUMBS * (1 - this.rolled));
      left.forEach((c, i) => { if (i < due || (this.way > 0 && Math.hypot(c.x - b.x, c.y - b.y) < this.size() * 0.8)) c.at = now; });
      if (this.rolled >= 1 && !this.round) { this.round = now; this.finger = null; this.snd = 'good'; }
      if (this.round && now - this.round > 750) return this.next(now);
    } else if (this.phase === 'stick') {
      const p = this.tip;
      if (this.stuck) { if (now - this.stuck > 900) return this.next(now); } else if (f) {
        const k = Math.min(1, dt / 60); p.x += (f.x - p.x) * k; p.y += (f.y - STICK.hold - p.y) * k;
        if (this.drag > 30 && Math.abs(p.x - BALL.x) < 52 && p.y < BALL.y + BALL.r + 12 && p.y > BALL.y - BALL.r - STICK.hold) { this.stuck = now; this.from = { ...p }; this.finger = null; this.snd = 'good'; }
      }
    } else if (this.phase === 'dip') {
      const goal = this.coated ? (now - this.coated > 260 ? DIP.top : DIP.deep) : f ? clamp(f.y, DIP.top, DIP.deep) : DIP.top, was = this.dy, d = goal - was;
      this.dy += clamp(d, -dt * 0.24, dt * 0.36); this.dx += ((f && !this.coated ? clamp((f.x - BALL.x) * 0.3, -22, 22) : 0) - this.dx) * Math.min(1, dt / 120);
      if (was <= touch && this.dy > touch) { this.snd = 'splash'; this.wet = now; }
      this.coat = Math.max(this.coat, clamp((this.dy - touch) / (DIP.deep - 4 - touch)));
      if (this.coat >= 1 && !this.coated) { this.coated = now; this.snd = 'splash'; }
      if (this.coated && this.dy <= DIP.top + 1 && now - this.coated > 260) { if (!this.up) { this.up = now; this.snd = 'good'; } else if (now - this.up > 700) return this.next(now); }
    }
    return '';
  }
  stars() { const n = this.dots.length, m = K().sprinkles; return n >= m ? 3 : n >= m / 2 ? 2 : 1; }
}

// ---- a customer takes one, pays and goes. Glad of any, but pays more for what it asked for, like with a drink
export function popPay(stars, match) { return K().pay + K().starPay * (stars - 1) + (match ? RULES.cafe.matchPay : 0); }
const canMake = (c, id) => (!hasStation(c) ? 'You need the station first' : !knowsPop(c, flavorOf(id)) ? 'You need the recipe' : '');
function made(c, id, stars) { const f = flavorOf(id), best = c.pops[f] > 0 && stars > c.pops[f]; c.pops[f] = Math.max(c.pops[f], stars); return { fresh: false, best }; }
export function servePop(c, purse, guestId, id, stars, now, rand = Math.random) {
  const q = c.guests.find((x) => x.id === guestId), e = !q ? 'It is gone' : !(stars >= 1 && stars <= 3) ? 'No such cake pop' : canMake(c, id);
  if (e) return { error: e };
  const match = q.want === id, money = popPay(stars, match), [a, b] = RULES.cafe.everyMin;
  c.guests.splice(c.guests.indexOf(q), 1);
  if (c.next < now) c.next = now + Math.round((a + rand() * (b - a)) * 60);
  purse.money += money;
  return { ...made(c, id, stars), pop: true, match, money, guest: q };
}
export const popsLeft = (p, now) => (p.popDay === dayOf(now) ? Math.max(0, K().perDay - (p.pops || 0)) : K().perDay);
export function whyNoPop(p, now) { return !p ? 'Nobody is here' : p.isEgg() ? 'It has to hatch first' : p.away ? 'It is exploring' : p.sleeping ? 'It is sleeping' : p.ceremony ? 'Busy right now' : popsLeft(p, now) < 1 ? 'Enough sweets for today' : ''; }
export function givePop(c, p, id, stars, now) {
  const e = whyNoPop(p, now) || canMake(c, id); if (e) return { error: e };
  const left = popsLeft(p, now), was = p.fullness;
  p.popDay = dayOf(now); p.pops = K().perDay - left + 1;
  p.fullness = Math.min(100, p.fullness + K().food); p.addJoy(K().joy[Math.max(1, Math.min(3, stars)) - 1], true); p.registerCare();
  return { ...made(c, id, stars), pop: true, food: Math.round(p.fullness - was), loved: false };
}
