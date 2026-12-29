// Equipment for the habitat and the pasture (DESIGN.md §10). Pure logic, no drawing, no
// storage, no clock: definitions, what the player owns and where it stands, whether a
// Pokemon would use something, what using it does, and the minute rule for when nobody
// watches (the app closed, or another screen). On screen the same decisions and the same
// rewards are played out by gearlife.js.
//
// The player's equipment (game.js keeps it as `gear`, saved as is):
//   { own: {id: n}, home: [id|null] (the habitat's slots), yard: [id|null] (the pasture's) }
// What is not placed is in storage. A piece is in one slot at most: placed <= owned, always.
//
// A Pokemon's own state (pet.js): pt {on, hp, atk, def, spe} passive training allowed (all
// off until the player says otherwise), ptFrac {stat: points below 1 still waiting}, gearCd
// {fun, rest, wash, train}: epoch seconds when that kind may happen again.
import { RULES } from './rules.js';
import { addTraining, trainingFull, STATS } from './growth.js';

// kind: fun | train | rest | wash. anim: how it is played out on screen (gearlife.js).
// spots: where Pokemon stand to use it, [dx, dy, facing] from the point where it stands (in the
// habitat's size; placeSpots). solid: circles [dx, dy, r] that can't be walked through; tall
// things have one more behind them, where a Pokemon would be hidden. Without it, it is walked
// over (flat: drawn under whoever is on it: a mat, a cushion, the course).
// joy/energy/hygiene: what one session gives. stat: what it trains (the existing four trainings).
export const GEAR = {
  ball: {
    name: 'TOY BALL', kind: 'fun', price: 50, cap: 2, joy: 12, anim: 'ball',
    desc: ['A bouncy ball to nudge', 'around. Two can play.'],
    spots: [[-40, 6, 'right'], [40, 6, 'left']],
  },
  doll: {
    name: 'POKE DOLL', kind: 'fun', price: 75, cap: 1, joy: 15, anim: 'doll', solid: [[0, -4, 10], [0, -22, 8]],
    desc: ['A soft doll to play with', 'or sit beside.'],
    spots: [[-48, 4, 'right']],
  },
  music: {
    name: 'MUSIC BOX', kind: 'fun', price: 125, cap: 3, joy: 10, anim: 'music', solid: [[0, -4, 14], [0, -28, 12]],
    desc: ['Plays a little tune.', 'Up to three listen.'],
    spots: [[-52, 6, 'right'], [52, 6, 'left'], [32, 40, 'left']],
  },
  bag: {
    name: 'PUNCHING BAG', kind: 'train', stat: 'atk', price: 150, cap: 1, anim: 'punch', solid: [[-14, -4, 14], [12, -6, 10], [0, -30, 14]],
    desc: ['Attack training', '(Sp. Atk too).'],
    spots: [[54, 2, 'left']],
  },
  dummy: {
    name: 'TRAINING DUMMY', kind: 'train', stat: 'def', price: 150, cap: 1, anim: 'guard', solid: [[0, -4, 14], [0, -30, 14]],
    desc: ['Defense training', '(Sp. Def too).'],
    spots: [[52, 4, 'left']],
  },
  course: {
    name: 'OBSTACLE COURSE', kind: 'train', stat: 'spe', price: 150, cap: 1, anim: 'course', flat: true,
    desc: ['Speed training: low', 'hurdles to cross.'],
    spots: [[-54, 2, 'right']],
    route: [[-31, -6], [-8, -28], [10, -44], [34, -62], [10, -44], [-8, -28], [-31, -6], [-54, 2]],  // up the boards and back; it turns before and after a jump, never in the air
    hurdles: [[-17, -20], [10, -44]],  // where that way crosses the two bars
  },
  mat: {
    name: 'EXERCISE MAT', kind: 'train', stat: 'hp', price: 150, cap: 1, anim: 'mat', flat: true,
    desc: ['HP training: stretches', 'and exercises.'],
    spots: [[0, -14, 'down']],
  },
  cushion: {
    name: 'RESTING CUSHION', kind: 'rest', price: 100, cap: 2, anim: 'rest', flat: true,
    desc: ['A soft spot to rest.', 'Restores some energy.'],
    spots: [[-18, -24, 'right'], [18, -22, 'left']],  // where it steps on; then it settles in the middle
    pad: [1, -36],  // the middle of the soft part
  },
  basin: {
    name: 'WATER BASIN', kind: 'wash', price: 100, cap: 1, anim: 'wash', solid: [[0, -14, 22]],
    desc: ['Fresh water to wash in.', 'Cleans a little.'],
    spots: [[-60, 2, 'right']],
  },
};
export const GEAR_IDS = Object.keys(GEAR);
// Where Pokemon stand to use a piece at (x, y), drawn at scale s (3 = the habitat's size):
// the walkable ones. The piece is turned around if more Pokemon can use it that way, or if that
// side is clearly easier to walk to (from points all over the scene, in a straight line).
const FROM = Array.from({ length: 81 }, (_, i) => [73 + (i % 9) * 40, 73 + Math.floor(i / 9) * 40]);
const TURN = { left: 'right', right: 'left' };
export function placeSpots(id, x, y, s, walkable, clearPath = () => true) {
  // the pasture's pieces are smaller, big Pokemon less so: a step further from the side
  const side = (dx) => (dx * s) / 3 + (GEAR[id].flat ? 0 : Math.sign(dx) * (3 - s) * 6);
  const from = FROM.filter(([u, v]) => walkable(u, v));
  let best = null;
  for (const flip of [false, true]) {
    const spots = GEAR[id].spots.map(([dx, dy, face]) => ({ x: x + side(flip ? -dx : dx), y: y + (dy * s) / 3, face: (flip && TURN[face]) || face }))
      .filter((q) => walkable(q.x, q.y));
    const room = Math.min(...spots.map((q) => from.filter(([u, v]) => clearPath(u, v, q.x, q.y)).length));
    if (!spots.length) continue;
    if (!best || spots.length > best.spots.length || (spots.length === best.spots.length && room > best.room * 1.25)) best = { flip, spots, room };
  }
  return { flip: !!best && best.flip, spots: best ? best.spots : [] };
}
export const solidsOf = (it) => (GEAR[it.id].solid || []).map(([dx, dy, r]) => [it.x + ((it.flip ? -dx : dx) * it.s) / 3, it.y + (dy * it.s) / 3, (r * it.s) / 3]);
export const KINDS = ['fun', 'rest', 'wash', 'train'];
const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const C = () => RULES.gear;
const clamp100 = (v) => Math.max(0, Math.min(100, v));
const dropTo = (v, d, floor) => (v <= floor ? v : Math.max(floor, v - d));

// ---- what the player owns, and where it stands
export const WHERE = ['home', 'yard'];
export const slotCount = (where) => C().slots[where];
export const newGear = () => ({ own: {}, home: new Array(slotCount('home')).fill(null), yard: new Array(slotCount('yard')).fill(null) });
export const owned = (gear, id) => whole(gear.own[id]);
export const placedCount = (gear, id) => WHERE.reduce((n, w) => n + gear[w].filter((x) => x === id).length, 0);
export const stored = (gear, id) => Math.max(0, owned(gear, id) - placedCount(gear, id));
export const placed = (gear, where) => gear[where].map((id, slot) => ({ id, slot })).filter((s) => s.id && GEAR[s.id]);
// Equipment read from a save: whole numbers; slots of the right length (what doesn't fit goes
// back to storage); never more placed than owned (the extra placements are cleared). Items this
// version doesn't know stay owned and in storage.
export function cleanGear(o) {
  const g = newGear();
  if (!o || typeof o !== 'object') return g;
  for (const [id, n] of Object.entries(o.own && typeof o.own === 'object' ? o.own : {})) if (whole(n)) g.own[id] = whole(n);
  for (const w of WHERE) {
    const src = Array.isArray(o[w]) ? o[w] : [];
    for (let i = 0; i < g[w].length; i++) {
      const id = src[i];
      if (typeof id === 'string' && GEAR[id] && placedCount(g, id) < owned(g, id)) g[w][i] = id;
    }
  }
  return g;
}
// Puts one piece in a slot: from storage, or (if none is stored) moved from another slot.
// What was in the slot goes back to storage. '' on success.
export function place(gear, where, slot, id) {
  if (!WHERE.includes(where) || !(slot >= 0 && slot < gear[where].length)) return 'No such spot';
  if (!GEAR[id] || !owned(gear, id)) return 'You have none';
  if (gear[where][slot] === id) return '';
  if (!stored(gear, id)) {  // all of them are placed: move one (moving is free)
    const from = WHERE.map((w) => ({ w, i: gear[w].indexOf(id) })).sort((a, b) => (a.w === where) - (b.w === where)).find((f) => f.i >= 0);
    if (!from) return 'You have none';
    gear[from.w][from.i] = null;
  }
  gear[where][slot] = id;
  return '';
}
export function remove(gear, where, slot) {
  if (!WHERE.includes(where) || !gear[where][slot]) return false;
  gear[where][slot] = null;
  return true;
}

// ---- passive training preferences: everything off until the player turns it on
export const noPrefs = () => ({ on: false, hp: false, atk: false, def: false, spe: false });
export function cleanPrefs(o) {
  const p = noPrefs();
  if (o && typeof o === 'object') for (const k of Object.keys(p)) p[k] = o[k] === true;
  return p;
}
// Lively: on by itself for everyone whose switches the player never touched (p.ptSet), as soon as a piece to train with stands
// somewhere. Saves from before: whoever has anything on was decided for. True if something changed
export function autoOn(pets, gear) {
  if (!RULES.lively.on || !WHERE.some((w) => gear[w].some((id) => id && GEAR[id] && GEAR[id].kind === 'train'))) return false;
  let n = 0;
  for (const p of pets) {
    if (p.ptSet || p.isEgg()) continue;
    if (!Object.values(p.pt).some(Boolean)) p.pt = { on: true, hp: true, atk: true, def: true, spe: true };
    p.ptSet = 1; n++;
  }
  return n > 0;
}
export const noFrac = () => ({ hp: 0, atk: 0, def: 0, spe: 0 });
export function cleanFrac(o) {
  const f = noFrac();
  if (o && typeof o === 'object') for (const k of STATS) f[k] = Number.isFinite(o[k]) ? Math.max(0, Math.min(0.999, o[k])) : 0;
  return f;
}
export const noCooldowns = () => ({ fun: 0, rest: 0, wash: 0, train: 0 });
export function cleanCooldowns(o) {
  const c = noCooldowns();
  if (o && typeof o === 'object') for (const k of KINDS) c[k] = Number.isFinite(o[k]) && o[k] > 0 ? Math.floor(o[k]) : 0;
  return c;
}
// may it train this stat by itself? (the player's choice; caps are checked separately)
// one switch for each stat, none for all of them: off everywhere is off. Those of before with the big switch off show all four off
export function flipStat(p, stat) {
  const on = !allowed(p, stat), was = p.pt; p.ptSet = 1;
  p.pt = { ...was }; for (const s of ['hp', 'atk', 'def', 'spe']) p.pt[s] = s === stat ? on : !!was.on && was[s] === true;
  p.pt.on = ['hp', 'atk', 'def', 'spe'].some((s) => p.pt[s]);
}
export const allowed = (p, stat) => !!p.pt && p.pt.on && p.pt[stat] === true;

// ---- would it use this? '' = yes, else the reason (a code; WHY says it in words).
// opt.going: it already started (on screen), so only what can change underneath is checked:
// the player's choices, the caps, sleep. opt.asked: the player wants it, so it takes no more
// energy than training by hand. ctx: { place: 'home' | 'yard', epoch }
export const WHY = {
  egg: 'Still an egg', sleeping: 'It is sleeping', busy: 'Busy right now', away: 'It is exploring',
  off: 'Passive training is off', notAllowed: 'Not allowed to train that', capped: 'Training is full',
  tired: 'Too tired', needs: 'It needs care first', later: 'It did that a moment ago',
  rested: 'Not tired', clean: 'Already clean', full: 'No room right now',
};
export function whyNot(p, id, ctx, opt = {}) {
  const d = GEAR[id];
  if (!d) return 'busy';
  if (p.isEgg()) return 'egg';
  if (p.sleeping) return 'sleeping';
  if (p.away) return 'away';
  if (p.ceremony || p.evolving()) return 'busy';
  const c = C();
  if (d.kind === 'train') {
    if (!p.pt || !p.pt.on) return 'off';
    if (!allowed(p, d.stat)) return 'notAllowed';
    if (trainingFull(p.train, d.stat)) return 'capped';
  }
  if (opt.going) return '';
  if (((p.gearCd || {})[d.kind] || 0) > ctx.epoch) return 'later';
  if (d.kind === 'train') {
    if (p.energy < (opt.asked ? RULES.training.minEnergy : c.train.minEnergy)) return 'tired';
    if (Math.min(p.fullness, p.joy, p.hygiene) < c.train.minNeeds) return 'needs';
  }
  if (d.kind === 'rest' && p.energy > c.rest.below) return 'rested';
  if (d.kind === 'wash' && p.hygiene > c.wash.below) return 'clean';
  return '';
}

// the chance this minute that it starts something of a kind (needs make it likelier)
export function kindChance(p, kind) {
  const c = C(), k = c.chance;
  if (kind === 'fun') return p.joy < c.bored ? k.funBored : k.fun;
  if (kind === 'rest') return p.energy < c.tired ? k.restTired : k.rest;
  if (kind === 'wash') return p.hygiene < c.dirty ? k.washDirty : k.wash;
  return k.train;
}
// One decision a minute: options are the placed items it could use right now (eligible, with
// room): [{id, slot, users}]. Each kind is tried once with its chance, so owning two of a kind
// never makes it likelier; then one item of that kind is picked at random (one somebody else is
// already using is likelier: they do it together). Returns {id, slot} or null.
export function decide(p, options, rand = Math.random) {
  const kinds = KINDS.filter((k) => options.some((o) => GEAR[o.id].kind === k));
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  for (const k of kinds) {
    if (rand() >= kindChance(p, k)) continue;
    const list = options.filter((o) => GEAR[o.id].kind === k), w = list.map((o) => 1 + 2 * (o.users || 0));
    let r = rand() * w.reduce((a, b) => a + b, 0);
    for (let n = 0; n < list.length; n++) { r -= w[n]; if (r < 0) return { id: list[n].id, slot: list[n].slot }; }
    return { id: list[list.length - 1].id, slot: list[list.length - 1].slot };
  }
  return null;
}

// Starting (on screen): a short hold so it can't start the same kind again at once. The full
// wait comes with the reward, so an interrupted session costs nothing but gives nothing.
export function begin(p, id, epoch) {
  const kind = GEAR[id].kind;
  p.gearCd = { ...noCooldowns(), ...(p.gearCd || {}) };
  p.gearCd[kind] = Math.max(p.gearCd[kind] || 0, epoch + 120);
}
// Passive training points: whole points go into the existing training (caps respected);
// the rest waits as a fraction. Returns the whole points really added.
export function addPassive(p, stat, pts) {
  const f = (p.ptFrac = { ...noFrac(), ...(p.ptFrac || {}) });
  if (trainingFull(p.train, stat)) { f[stat] = 0; return 0; }
  f[stat] += pts;
  const n = Math.floor(f[stat] + 1e-9);
  let added = 0;
  if (n > 0) { added = addTraining(p.train, stat, n); f[stat] = Math.max(0, f[stat] - n); }
  if (trainingFull(p.train, stat)) f[stat] = 0;
  return added;
}
// One session's reward, applied once. Checks again that it may (the player may have changed
// something meanwhile); null = nothing given. Sets the kind's wait.
export function finish(p, id, place, epoch, opt = {}) {
  const d = GEAR[id];
  if (!d || whyNot(p, id, { place, epoch }, opt)) return null;
  const c = C(), r = { id, kind: d.kind };
  p.gearCd = { ...noCooldowns(), ...(p.gearCd || {}) };
  p.gearCd[d.kind] = epoch + c.cooldownMin[d.kind] * 60;
  if (d.kind === 'fun') { const b = p.joy; p.joy = clamp100(p.joy + d.joy); r.joy = p.joy - b; }
  if (d.kind === 'rest') { const b = p.energy; p.energy = clamp100(p.energy + c.rest.energy); r.energy = p.energy - b; }
  if (d.kind === 'wash') { const b = p.hygiene; p.hygiene = clamp100(p.hygiene + c.wash.hygiene); r.hygiene = p.hygiene - b; }
  if (d.kind === 'train') {
    p.energy = clamp100(p.energy - c.train.energy);
    p.fullness = dropTo(p.fullness, c.train.fullness, 5);
    r.stat = d.stat; r.share = (RULES.lively.on ? RULES.lively : c).train[place] || 0;
    r.points = addPassive(p, d.stat, r.share);
  }
  return r;
}

// can it do anything at all right now
export const canAct = (p) => !p.isEgg() && !p.sleeping && !p.away && !p.ceremony && !p.evolving();

// ---- one minute nobody watches: each Pokemon of the place may use something (applied at once:
// no walking or animation is simulated). Capacity counts within the minute. log (optional):
// {uid: {fun, rest, wash, train, pts: {stat: n}}}. Returns the results.
export function gearMinute(pets, gear, where, epoch, rand = Math.random, log = null) {
  const items = placed(gear, where), users = new Map(), out = [];
  if (!items.length) return out;
  for (const p of pets) {
    if (!canAct(p)) continue;
    const ctx = { place: where, epoch };
    const options = items.filter((s) => (users.get(s.slot) || 0) < GEAR[s.id].cap && !whyNot(p, s.id, ctx))
      .map((s) => ({ ...s, users: users.get(s.slot) || 0 }));
    if (!options.length) continue;
    const pick = decide(p, options, rand);
    if (!pick) continue;
    const r = finish(p, pick.id, where, epoch);
    if (!r) continue;
    users.set(pick.slot, (users.get(pick.slot) || 0) + 1);
    out.push({ p, ...r });
    if (log) {
      const l = (log[p.uid] = log[p.uid] || { fun: 0, rest: 0, wash: 0, train: 0, pts: {} });
      l[r.kind]++;
      if (r.points) l.pts[r.stat] = (l.pts[r.stat] || 0) + r.points;
    }
  }
  return out;
}
