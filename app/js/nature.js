// Personalities (DESIGN.md §14). Every Pokemon has one for life, picked at random when it comes to
// be: it shows in how it moves about, what it does by itself and what is on its mind. It never
// changes needs, joy, XP, points, money or fights, so none is better than another.
//
// The player isn't told at first. After some care (RULES.nature) it is discovered, once.
// Pure logic: main.js draws and tells the habits below what is around.
import { RULES } from './rules.js';
import { canPlay, walk } from './play.js';
import { route } from './yardlife.js';

// move: factors on how its species strolls (motion.js) · mind: the bubble it shows when it is content (express.js)
export const NATURES = {
  playful: { word: 'PLAYFUL', line: 'It always wants to play!', col: '#e8873a', mind: 'wantsPlay', move: { speed: 1.25, roam: 1.3, pause: 0.7, gesture: 1.4 } },
  sleepy: { word: 'SLEEPY', line: 'It loves a cozy nap.', col: '#6d6fc4', mind: 'dreamy', move: { speed: 0.7, roam: 0.6, pause: 1.6, gesture: 0.8 } },
  hungry: { word: 'HUNGRY', line: 'It dreams of berries.', col: '#c8503c', mind: 'foodie', move: { speed: 1, roam: 1, pause: 1, gesture: 1 } },
  cuddly: { word: 'CUDDLY', line: 'It loves to be petted.', col: '#e0527e', mind: 'cuddle', move: { speed: 1.05, roam: 1, pause: 1, gesture: 1.1 } },
  shy: { word: 'SHY', line: 'Be gentle: it warms up.', col: '#3f9c86', mind: 'bashful', move: { speed: 0.9, roam: 0.7, pause: 1.3, gesture: 0.7 } },
  brave: { word: 'BRAVE', line: 'Nothing scares it!', col: '#3f78c0', mind: 'proud', move: { speed: 1.1, roam: 1.1, pause: 0.9, gesture: 1.1 } },
};
export const NATURE_IDS = Object.keys(NATURES);
export const randomNature = (rand = Math.random) => NATURE_IDS[Math.floor(rand() * NATURE_IDS.length)];
export const natureOf = (p) => (p.isEgg() ? null : NATURES[p.nature] || null);
export const knownNature = (p) => (p.natKnown ? natureOf(p) : null);
// a shy one keeps its distance until the bond is strong enough. Then it dares to come a little closer,
// slowly and never all the way: it stays shy, and is never like a cuddly one
export const warm = (p) => p.nature !== 'shy' || p.bond >= RULES.nature.warmBond;
// what is on its mind when it is content
export const mindOf = (p) => (natureOf(p) ? (p.nature === 'shy' && warm(p) ? 'peek' : NATURES[p.nature].mind) : null);
// how its species moves, its own way
const mixed = new Map();
export function movesLike(G, p) {
  const n = natureOf(p); if (!n) return G;
  const key = `${p.speciesId}${p.nature}`;
  if (!mixed.has(key)) mixed.set(key, { ...G, speed: G.speed * n.move.speed, roam: G.roam * n.move.roam, pause: G.pause * n.move.pause, gesture: G.gesture * n.move.gesture });
  return mixed.get(key);
}

// ---- getting to know it: care counts, once in a while (a clock set back counts too)
export function learn(p, epoch) {
  if (p.isEgg() || p.natKnown || p.natCare >= RULES.nature.cares) return;
  if (epoch >= p.natAt && epoch - p.natAt < RULES.nature.gapMin * 60) return;
  p.natCare++; p.natAt = epoch;
}
export const discoverable = (p) => !p.isEgg() && !p.natKnown && p.natCare >= RULES.nature.cares;

// ---- habits: what it does by itself on screen now and then. The lowest of all: anything else
// (a need, a friend, equipment, the player) ends it, and nothing is ever given for it.
const RUN = 78, SLOW = 24, STRIKE = 1600, PEEK = 80;  // px/s, ms, and how near a shy one comes
export class Habits {
  constructor(rand = Math.random) { this.rand = rand; this.tasks = new Map(); this.next = new Map(); }
  busy(uid) { return this.tasks.has(uid); }
  clear() { this.tasks.clear(); this.next.clear(); }
  later(uid, now) { const [lo, hi] = RULES.nature.everySec; this.next.set(uid, now + (lo + this.rand() * (hi - lo)) * 1000); }
  drop(uid, a, now) { if (!this.tasks.delete(uid)) return; if (a) { a.pose = null; a.until = 0; } this.later(uid, now); }

  // of some free places the best one it can walk to. others: where not to stand
  spot(a, field, others, score) {
    let best = null, top = -Infinity;
    for (let i = 0; i < 24; i++) {
      const [x, y] = field.randomSpot();
      if (others.some((o) => Math.hypot(o.x - x, o.y - y) < 46)) continue;
      const v = score(x, y); if (v <= top) continue;
      if (field.clearPath(a.x, a.y, x, y) && (!field.wayIsFree || field.wayIsFree(a, x, y))) { best = [{ x, y }]; top = v; }
    }
    return best;
  }
  front(a, field, others) { return this.spot(a, field, others, (x, y) => y - Math.abs(x - 233) * 0.6); }  // close to the player
  quiet(a, field, others) { return this.spot(a, field, others, (x, y) => Math.min(400, ...others.map((o) => Math.hypot(o.x - x, o.y - y))) + Math.abs(x - 233) * 0.5); }
  // beside one of these pieces of equipment, if nobody uses it: { path, face, id, slot }
  beside(a, field, ids, items, taken) {
    for (const it of items) {
      if (!ids.includes(it.id) || taken(it) || [...this.tasks.values()].some((t) => t.slot === it.slot)) continue;
      for (const s of it.spots) { const path = route(a, [s.x, s.y], field); if (path) return { path, face: s.face, id: it.id, slot: it.slot }; }
    }
    return null;
  }

  // here: { items, taken(item), feeder: [[x, y]...] free places at the feeder }
  start(p, a, field, others, here) {
    const front = () => { const path = this.front(a, field, others); return path && { path }; };
    let t = null;
    switch (p.nature) {
      case 'playful': {
        const legs = []; let at = a;  // a dash here and there, then to the ball if there is one
        for (let i = 0; i < 2; i++) { const path = this.spot(at, field, others, () => this.rand()); if (path) { legs.push(...path); at = path[path.length - 1]; } }
        const ball = this.beside(at, field, ['ball', 'doll'], here.items, here.taken);
        if (legs.length || ball) t = { ...ball, path: [...legs, ...(ball ? ball.path : [])], act: 'happy', ms: 1700, speed: RUN };
        break;
      }
      case 'sleepy': {
        const pad = this.beside(a, field, ['cushion'], here.items, here.taken), path = !pad && this.quiet(a, field, others);
        if (pad || path) t = { ...(pad || { path }), act: 'doze', ms: 7000, speed: SLOW };
        break;
      }
      case 'hungry': {
        const spot = here.feeder[0], path = spot && route(a, spot, field);
        t = path ? { path, face: spot[0] < here.feederX ? 'right' : 'left' } : front();
        if (t) Object.assign(t, { act: 'investigate', ms: 3000 });
        break;
      }
      case 'cuddly': t = front(); if (t) Object.assign(t, { act: 'happy', ms: 2000 }); break;
      case 'shy': { const path = this.quiet(a, field, others); if (path) t = { path, act: 'stand', ms: 5000 }; break; }
      case 'brave': t = this.beside(a, field, ['bag', 'dummy'], here.items, here.taken) || front(); if (t) Object.assign(t, { act: 'strike', ms: STRIKE * 2 }); break;
    }
    if (!t) return false;
    this.tasks.set(p.uid, { mind: mindOf(p), speed: RULES.pasture.walkSpeed, ...t, t: 0, said: false });
    return true;
  }

  // The player touched the ground at (x, y). A cuddly one runs to the finger. A shy one moves
  // away from it; once it trusts the player it waits, tiptoes closer and stops at a distance. True if it does something.
  touched(p, a, x, y, field, others) {
    if (!canPlay(p)) return false;
    const comes = p.nature === 'cuddly', peeks = p.nature === 'shy' && warm(p);
    if (!comes && !peeks && !(p.nature === 'shy' && Math.hypot(a.x - x, a.y - y) < 120)) return false;
    const path = this.spot(a, field, others, (u, v) => { const d = Math.hypot(u - x, v - y); return comes ? -d : peeks ? -Math.abs(d - PEEK) : d; });
    if (!path) return false;
    if (peeks) { this.tasks.set(p.uid, { path, act: 'stand', ms: 2600, speed: SLOW, wait: 1000, face: x < path[0].x ? 'left' : 'right', mind: 'peek', t: 0, said: false }); return true; }
    this.tasks.set(p.uid, { path, act: comes ? 'happy' : 'stand', ms: comes ? 1700 : 1500, speed: RULES.pasture.walkSpeed * 1.3, mind: comes ? 'cuddle' : 'bashful', t: 0, said: false });
    return true;
  }

  // isFree(uid): nothing else is going on with it. Returns [{ p, mind }]: a bubble to show
  update(pets, actors, field, here, now, dt, isFree) {
    dt = Math.min(dt, 100);
    const out = [];
    for (const uid of this.tasks.keys()) if (!pets.some((p) => p.uid === uid)) this.tasks.delete(uid);
    for (const p of pets) {
      const a = actors.get(p.uid), t = this.tasks.get(p.uid);
      if (!a || !natureOf(p)) continue;
      if (!canPlay(p) || !isFree(p.uid) || (t && t.slot !== undefined && here.items.every((it) => it.slot !== t.slot || it.id !== t.id || here.taken(it)))) {
        if (t) { this.tasks.delete(p.uid); this.later(p.uid, now); a.until = 0; }
        continue;
      }
      if (t) { this.step(p, a, t, now, dt, out); continue; }
      if (!this.next.has(p.uid)) this.later(p.uid, now);
      if (now < this.next.get(p.uid) || Math.min(p.fullness, p.hygiene, p.energy, p.joy) < RULES.nature.minNeeds) continue;  // a need comes first
      const others = [...actors].filter(([uid]) => uid !== p.uid).map(([, b]) => b);
      if (!this.start(p, a, field, others, here)) this.later(p.uid, now);
    }
    return out;
  }
  step(p, a, t, now, dt, out) {
    if (t.wait > 0) { t.wait -= dt; a.pose = { act: 'stand', t: 0, way: a.way || 'down' }; return; }  // does it dare?
    if (t.path.length) { if (walk(a, t.path[0], t.speed, dt)) t.path.shift(); return; }
    if (!t.said) { t.said = true; out.push({ p, mind: t.mind }); }
    t.t += dt;
    const way = t.face || 'down'; a.way = a.way8 = way;
    a.pose = t.act === 'strike' ? { act: t.t % STRIKE < 1100 ? 'strike' : 'stand', t: t.t % STRIKE, way, blow: Math.floor(t.t / STRIKE), ...(t.id ? { what: `gear.${t.id}` } : {}) } : { act: t.act, t: t.t, way, n: 0 };
    if (t.t >= t.ms) this.drop(p.uid, a, now);
  }
  // how far into a blow the one at this piece is (ms), or -1: the piece answers
  blowAt(slot) { for (const t of this.tasks.values()) if (t.slot === slot && t.act === 'strike' && !t.path.length) return t.t % STRIKE; return -1; }
}
