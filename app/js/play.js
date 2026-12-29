// Joy in the habitat: toys and pets playing together (DESIGN.md §5d). Pure logic,
// no drawing and no storage. It moves the actors ({x, y}) and says which action each
// one shows; the UI draws that. Numbers: RULES.joy (rules.js).
//
// field: { walkable(x, y), clearPath(x0, y0, x1, y1), randomSpot() } for the scene.
import { RULES } from './rules.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// after each hit of the ball the pet shows it is pleased: long enough for a whole native
// animation and a short pause (which animation, if any, depends on the species: motion.js)
const PLEASED_MS = 850;

// can this pet play right now? Social play also wants it in reasonable shape.
export const canPlay = (p) => !p.isEgg() && !p.sleeping && !p.ceremony && !p.evolving() && !p.eating();
const feelsSocial = (p) => canPlay(p) && p.fullness >= RULES.joy.social.minNeeds && p.hygiene >= RULES.joy.social.minNeeds && p.energy >= RULES.joy.social.minNeeds;

// a reachable spot about `min`..`max` away
function spotFrom(a, field, min, max) {
  for (let i = 0; i < 30; i++) {
    const [x, y] = field.randomSpot(), d = Math.hypot(x - a.x, y - a.y);
    if (d >= min && d <= max && field.clearPath(a.x, a.y, x, y)) return { x, y };
  }
  return null;
}
// which of the 4 ways a pet faces while moving by (dx, dy). It keeps its last way on
// near-diagonals, so it doesn't flicker between two when the path wiggles.
export function heading(dx, dy, last) {
  const v = Math.abs(dy) * (last === 'up' || last === 'down' ? 1.25 : 0.8) > Math.abs(dx);
  return v ? (dy < 0 ? 'up' : 'down') : dx < 0 ? 'left' : 'right';
}
// The same in eight directions, for drawing only: 'down', 'downright', 'right', 'upright',
// 'up', 'upleft', 'left', 'downleft'. It keeps the last one until the way is clearly
// (10 degrees) past the edge between two, so it doesn't flicker on a shallow slant.
export const WAYS8 = ['right', 'downright', 'down', 'downleft', 'left', 'upleft', 'up', 'upright'];
export function heading8(dx, dy, last) {
  if (!dx && !dy) return last || 'down';
  const ang = Math.atan2(dy, dx), k = WAYS8.indexOf(last);
  if (k >= 0) { const off = Math.abs(((ang - (k * Math.PI) / 4 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI); if (off <= Math.PI / 8 + 0.175) return last; }
  return WAYS8[((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
}
// walk straight to t; true when there
export function walk(a, t, speed, dt) {
  const d = dist(a, t), step = (speed * dt) / 1000;
  // still walking the moment it is there: the poses are cleared every frame, so without one it would
  // stand still for a single frame at every corner of its way
  if (d <= Math.max(2, step)) { a.x = t.x; a.y = t.y; a.pose ||= { act: a.way || 'down' }; return true; }
  a.way = heading(t.x - a.x, t.y - a.y, a.way); a.way8 = heading8(t.x - a.x, t.y - a.y, a.way8);
  a.pose = { act: a.way };
  a.x += ((t.x - a.x) / d) * step; a.y += ((t.y - a.y) / d) * step;
  return false;
}

export class Playground {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.toys = new Map();   // uid -> toy session
    this.pairs = [];         // who plays together: one pair at a time, more when it is lively
    this.joyAt = new Map();  // uid -> when playing together counts again
    this.nextTry = 0;
    this.isFree = () => true;  // set by the UI: pets doing something else aren't invited
    this.rested = new Map();  // uid -> when it may start social play again
  }
  busy(uid) { return this.toys.has(uid) || this.pairs.some((s) => s.a === uid || s.b === uid); }
  get social() { return this.pairs[0] || null; }
  // call when the scene changes: everybody is placed somewhere else
  clear() { this.toys.clear(); this.pairs = []; }

  // ---- toy: the pet chases the ball and bats it around, on its own
  giveToy(p, actor, field) {
    if (!canPlay(p)) return false;
    this.pairs = this.pairs.filter((s) => s.a !== p.uid && s.b !== p.uid);
    const s = spotFrom(actor, field, 40, 130) || { x: actor.x, y: actor.y };
    this.toys.set(p.uid, { ball: { x: s.x, y: s.y, roll: 0 }, goal: null, hits: 0, wait: 500, hop: 0, scene: 0 });
    return true;
  }
  stepToy(p, a, t, field, dt) {
    const c = RULES.joy.toy;
    if (t.goal) {  // the ball rolls to where it was knocked
      const d = dist(t.ball, t.goal), step = (c.ballSpeed * dt) / 1000;
      if (d <= step) { t.ball.x = t.goal.x; t.ball.y = t.goal.y; t.goal = null; }
      else { const k = step / d, dx = t.goal.x - t.ball.x; t.ball.x += dx * k; t.ball.y += (t.goal.y - t.ball.y) * k; t.ball.roll += (Math.sign(dx) || 1) * step / 9; }
    }
    if (t.wait > 0) { t.wait -= dt; a.pose = t.hop ? { act: 'happy', t: t.hop += dt, n: t.hits - 1, way: 'down' } : { act: 'idle' }; return false; }  // pleased with its hit
    t.hop = 0;
    if (t.hits >= c.hits) return true;
    if (!walk(a, t.ball, c.speed, dt)) return false;
    t.hits++; t.hop = 1; t.wait = PLEASED_MS;
    t.goal = spotFrom(t.ball, field, 50, 140);
    p.addJoy(c.joyPerHit);
    return false;
  }

  // ---- social play: one pet walks up to another, then they hop together or chase
  trySocial(pets, actors, field, now) {
    const L = RULES.lively, c = L.on ? L.friends : RULES.joy.social;
    if (now < this.nextTry) return;
    const first = !this.nextTry;
    this.nextTry = now + c.checkSec * 1000;
    if (first || this.pairs.length >= (c.pairs || 1) || this.rand() > c.chance) return;
    const free = pets.filter((p) => feelsSocial(p) && !this.busy(p.uid) && this.isFree(p.uid) && now >= (this.rested.get(p.uid) || 0));
    if (free.length < 2) return;
    const i = Math.floor(this.rand() * free.length), a = free.splice(i, 1)[0], b = free[Math.floor(this.rand() * free.length)];
    const A = actors.get(a.uid), B = actors.get(b.uid);
    if (A && B) this.startSocial(a, b, A, B, field, this.rand() < 0.5 ? 'hop' : 'chase');
  }
  startSocial(a, b, A, B, field, kind) {
    for (const side of A.x <= B.x ? [-1, 1] : [1, -1]) {  // a free place next to the other one
      const t = { x: B.x + side * RULES.joy.social.gap, y: B.y };
      if (!field.walkable(t.x, t.y) || !field.clearPath(A.x, A.y, t.x, t.y)) continue;
      this.pairs.push({ a: a.uid, b: b.uid, kind, phase: 'meet', meet: t, time: 0, legs: 0, trail: [], goal: null });
      return true;
    }
    return false;
  }
  endSocial(s = this.pairs[0]) { this.pairs = this.pairs.filter((q) => q !== s); }
  stepSocial(pets, actors, field, now, dt, s = this.pairs[0]) {
    const c = RULES.joy.social;
    const a = pets.find((p) => p.uid === s.a), b = pets.find((p) => p.uid === s.b), A = actors.get(s.a), B = actors.get(s.b);
    if (!a || !b || !A || !B || !canPlay(a) || !canPlay(b)) { this.endSocial(s); return null; }
    s.time += dt;
    A.pose = { act: 'idle' }; B.pose = { act: 'idle' };
    if (s.phase === 'meet') {
      if (walk(A, s.meet, c.walkSpeed, dt)) { s.phase = s.kind; s.time = 0; return { kind: 'met', a, b }; }
      if (s.time > 15000) this.endSocial(s);
    } else if (s.phase === 'hop') {  // side by side, taking turns at whatever their kind does when it is pleased
      const total = c.hops * 600;
      A.way = B.x < A.x ? 'left' : 'right'; B.way = A.x < B.x ? 'left' : 'right';
      A.pose = { act: 'socialize', t: s.time, turn: 0, total, toward: Math.sign(B.x - A.x) };
      B.pose = { act: 'socialize', t: s.time, turn: 1, total, toward: Math.sign(A.x - B.x) };
      if (s.time >= total) s.phase = 'finish', s.time = 0;
    } else if (s.phase === 'chase') {  // B runs away, A follows the same path
      if (!s.goal) {
        s.goal = s.legs < c.legs ? spotFrom(B, field, 60, 170) : null;
        s.legs++;
        if (s.goal) s.trail.push({ x: B.x, y: B.y });
      }
      if (s.goal) { if (walk(B, s.goal, c.runSpeed, dt)) s.goal = null; }
      const next = s.trail[0] || B;
      if (s.time > 500 && (s.trail.length || dist(A, B) > c.gap) && walk(A, next, c.runSpeed * 0.95, dt)) s.trail.shift();
      if ((!s.goal && s.legs > c.legs && !s.trail.length && dist(A, B) <= c.gap) || s.time > 20000) { s.phase = 'finish'; s.time = 0; }
    } else {  // both are happy; only now do they get the joy
      A.pose = { act: 'celebrate', t: s.time, way: 'down' }; B.pose = { act: 'celebrate', t: s.time, way: 'down' };
      if (s.time >= 1200) {
        const rest = (q) => now + (q.restMin + this.rand() * q.restExtraMin) * 60000, counts = [a, b].every((p) => now >= (this.joyAt.get(p.uid) || 0));
        for (const p of [a, b]) {
          if (counts) { p.addJoy(c.joy, true); this.joyAt.set(p.uid, rest(c)); }  // no sooner than it always did
          this.rested.set(p.uid, RULES.lively.on ? rest(RULES.lively.friends) : this.joyAt.get(p.uid));
        }
        this.endSocial(s);
        return { kind: 'played', a, b, counts };
      }
    }
    return null;
  }

  // Advance everything. Returns events for the UI: {kind: 'toyDone'|'met'|'played', ...}
  update(pets, actors, field, now, dt) {
    const out = [];
    dt = Math.min(dt, 100);  // the app was in the background: don't jump
    for (const a of actors.values()) a.pose = null;
    for (const [uid, t] of this.toys) {
      const p = pets.find((q) => q.uid === uid), a = actors.get(uid);
      if (!p || !a || !canPlay(p)) { this.toys.delete(uid); continue; }
      a.pose = { act: 'idle' };
      if (this.stepToy(p, a, t, field, dt)) { this.toys.delete(uid); p.finishToy(); out.push({ kind: 'toyDone', a: p }); }
    }
    this.trySocial(pets, actors, field, now);
    for (const s of [...this.pairs]) { const e = this.stepSocial(pets, actors, field, now, dt, s); if (e) out.push(e); }
    return out;
  }
}
