// Best friends (DESIGN.md §15). Pokemon that are in the pasture together get closer with every minute,
// app open or closed, and faster by playing. It never goes down, nobody dislikes anybody, and like the
// personalities it is only for show: no joy, XP, points or needs come from it.
// Pure logic: main.js draws. Saved with the game: { min: { 'uid-uid': minutes }, best: { 'uid-uid': told? } }
import { RULES } from './rules.js';
import { canPlay, walk } from './play.js';

const C = () => RULES.friends;
const keyOf = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const both = (key) => key.split('-').map(Number);
export const newPals = () => ({ min: {}, best: {} });
export function cleanPals(o) {
  const out = newPals(), used = new Set();
  for (const [k, v] of Object.entries((o && o.min) || {})) if (/^\d+-\d+$/.test(k) && v > 0) out.min[k] = Math.min(C().needMin, Math.floor(v));
  for (const [k, v] of Object.entries((o && o.best) || {})) if (/^\d+-\d+$/.test(k) && !both(k).some((u) => used.has(u))) { both(k).forEach((u) => used.add(u)); out.best[k] = !!v; }
  return out;
}
// somebody is gone: so is what was between them
export function keepOnly(pals, uids) {
  for (const list of [pals.min, pals.best]) for (const k of Object.keys(list)) if (!both(k).every((u) => uids.includes(u))) delete list[k];
}
export function friendOf(pals, uid) { for (const k of Object.keys(pals.best)) { const q = both(k); if (q.includes(uid)) return q[0] === uid ? q[1] : q[0]; } return 0; }
// each has one best friend at most; of several that are close enough, the closest
function settle(pals, rand) {
  const near = Object.keys(pals.min).filter((k) => pals.min[k] >= C().needMin && !both(k).some((u) => friendOf(pals, u)));
  if (near.length) { pals.best[near[Math.floor(rand() * near.length)]] = false; settle(pals, rand); }
}
export function together(pals, uids, mins, rand = Math.random) {
  for (let i = 0; i < uids.length; i++) for (let j = i + 1; j < uids.length; j++) { const k = keyOf(uids[i], uids[j]); pals.min[k] = Math.min(C().needMin, (pals.min[k] || 0) + mins); }
  settle(pals, rand);
}
export const played = (pals, a, b, rand) => together(pals, [a, b], C().playMin, rand);
export function befriend(pals, a, b) { for (const k of Object.keys(pals.best)) if (both(k).some((u) => u === a || u === b)) delete pals.best[k]; pals.min[keyOf(a, b)] = C().needMin; pals.best[keyOf(a, b)] = false; }
// a pair the player hasn't been told about, both of them here: [uid, uid]
export function news(pals, uids) { const k = Object.keys(pals.best).find((q) => !pals.best[q] && both(q).every((u) => uids.includes(u))); return k ? both(k) : null; }
export function told(pals, a, b) { if (keyOf(a, b) in pals.best) pals.best[keyOf(a, b)] = true; }

// how close two are, 0 to 1; and Combat V2 (combat.js): who of a team is somebody's friend: { uid, best } or null
export const closeness = (pals, a, b) => (keyOf(a, b) in pals.best ? 1 : Math.min(1, (pals.min[keyOf(a, b)] || 0) / C().needMin));
export function setClose(pals, a, b, k) { const key = keyOf(a, b); delete pals.best[key]; pals.min[key] = Math.min(C().needMin - 1, Math.round(k * C().needMin)); }  // tests only
export function friendIn(pals, uid, uids) {
  const others = uids.filter((u) => u !== uid), best = others.find((u) => keyOf(u, uid) in pals.best);
  if (best) return { uid: best, best: true };
  const near = others.filter((u) => closeness(pals, uid, u) >= RULES.v2.friends.close).sort((x, y) => closeness(pals, uid, y) - closeness(pals, uid, x))[0];
  return near ? { uid: near, best: false } : null;
}

// ---- what best friends do together on screen: a walk, a nap side by side, or just being happy
const GAP = 56, WALK = 34;
export class Buddies {
  constructor(rand = Math.random) { this.rand = rand; this.task = null; this.next = 0; }
  busy(uid) { return !!this.task && (this.task.a === uid || this.task.b === uid); }
  later(now) { const [lo, hi] = C().everySec; this.next = now + (lo + this.rand() * (hi - lo)) * 1000; }
  clear(actors) { const t = this.task; this.task = null; this.next = 0; if (t && actors) for (const u of [t.a, t.b]) { const a = actors.get(u); if (a) { a.pose = null; a.until = 0; } } }

  start(a, b, A, B, field, kind) {
    for (const side of A.x <= B.x ? [-1, 1] : [1, -1]) {  // a free place next to the other one
      const x = B.x + side * GAP, y = B.y;
      if (!field.walkable(x, y) || !field.clearPath(A.x, A.y, x, y)) continue;
      this.task = { a, b, kind, phase: 'meet', meet: { x, y }, t: 0, legs: 0, goal: null, said: false };
      return true;
    }
    return false;
  }
  // isFree(uid): nothing else is going on with it. Returns [{ a, b, mind }]: both show it, together
  update(pals, pets, actors, field, now, dt, isFree) {
    dt = Math.min(dt, 100);
    const out = [], fit = (u) => { const p = pets.find((q) => q.uid === u); return !!p && actors.has(u) && canPlay(p) && isFree(u); };
    if (!this.next) this.later(now);
    const t = this.task;
    if (t) {
      if (!fit(t.a) || !fit(t.b)) { this.clear(actors); this.later(now); return out; }
      this.step(t, actors.get(t.a), actors.get(t.b), field, dt, out);
      if (t.over) { this.clear(actors); this.later(now); }
      return out;
    }
    if (now < this.next) return out;
    this.later(now);
    const pairs = Object.keys(pals.best).map(both).filter((q) => q.every(fit));
    if (!pairs.length) return out;
    let [a, b] = pairs[Math.floor(this.rand() * pairs.length)]; if (this.rand() < 0.5) [a, b] = [b, a];
    this.start(a, b, actors.get(a), actors.get(b), field, ['walk', 'walk', 'nap', 'share'][Math.floor(this.rand() * 4)]);
    return out;
  }
  say(t, mind, out) { if (!t.said) { t.said = true; out.push({ a: t.a, b: t.b, mind }); } }
  step(t, A, B, field, dt, out) {
    t.t += dt;
    A.pose = { act: 'idle' }; B.pose = { act: 'idle' };
    if (t.phase === 'meet') {
      if (walk(A, t.meet, WALK * 1.3, dt)) { t.phase = t.kind; t.t = 0; } else if (t.t > 15000) t.over = true;
    } else if (t.phase === 'walk') {  // side by side, both the same way
      if (!t.goal && t.legs < 3) {
        t.legs++; const dx = A.x - B.x, dy = A.y - B.y;
        for (let i = 0; i < 40 && !t.goal; i++) {
          const [x, y] = field.randomSpot(), d = Math.hypot(x - B.x, y - B.y);
          if (d > 60 && d < 190 && field.walkable(x + dx, y + dy) && field.clearPath(B.x, B.y, x, y) && field.clearPath(A.x, A.y, x + dx, y + dy)) t.goal = [{ x: x + dx, y: y + dy }, { x, y }];
        }
      }
      if (t.goal) { const one = walk(A, t.goal[0], WALK, dt), two = walk(B, t.goal[1], WALK, dt); if (one && two) t.goal = null; }
      if ((!t.goal && t.legs >= 3) || t.t > 25000) { t.phase = 'share'; t.t = 0; }
    } else if (t.phase === 'nap') {
      A.pose = { act: 'doze', t: t.t, way: 'down' }; B.pose = { act: 'doze', t: t.t, way: 'down' };
      if (t.t > 9000) { t.phase = 'share'; t.t = 0; }
    } else {  // pleased with each other: a hop each, then their faces with a heart (not at once: the bubble would hide the hop)
      const turn = t.t < 2000 ? Math.floor(t.t / 1000) : -1;
      if (turn < 0) this.say(t, 'bestie', out);
      [A, B].forEach((a, i) => { a.way = a.way8 = 'down'; a.pose = { act: turn === i ? 'happy' : 'stand', t: t.t % 1000, way: 'down', n: 0 }; });
      if (t.t > 5400) t.over = true;
    }
  }
}
