// Equipment used in front of the player (DESIGN.md §10c). Like yardlife.js: pure logic that
// moves the actors and says what each one shows; main.js draws. Who uses what, and what it
// gives, are gear.js's: the same decision once a minute and the same reward as when nobody
// watches, so watching changes nothing about the progress.
//
// A session: reserve a spot -> walk there -> face the thing -> do it for a while -> the reward,
// once, at the end -> the spot is free again. Anything that stops it (the thing is taken away,
// it falls asleep, the screen changes) just ends it: nothing is given and nothing stays reserved.
//
// items (from main.js, for the place on screen): [{ slot, id, x, y, s, flip, spots: [{x, y, face}] }]
//   s: drawing scale (3 habitat, 2 pasture); spots: the walkable places to stand, in screen px.
import { RULES } from './rules.js';
import { walk } from './play.js';
import { route } from './yardlife.js';
import { GEAR, whyNot, decide, begin, finish, canAct } from './gear.js';

// a blow (or a brace) every so many ms at the pieces that are hit; the piece answers after `hit` ms
export const BLOWS = { bag: { every: 2300, hit: 350 }, dummy: { every: 2800, hit: 0 } };
const LEAP = 18.5;  // a jump begins and ends this far from its bar (px at scale 3): half way to the other one, so the
                    // second follows at once, without a flash of walking in between
// running the course: how far into its jump over a bar it is (0..1), or -1 with its feet on the boards
export function jumpAt(item, a, to) {
  const k = item.s / 3, dx = to.x - a.x, dy = to.y - a.y, len = Math.hypot(dx, dy);
  for (const [hx, hy] of len ? GEAR[item.id].hurdles || [] : []) {
    const x = item.x + (item.flip ? -hx : hx) * k - a.x, y = item.y + hy * k - a.y, d = Math.hypot(x, y) / (LEAP * k);
    if (d < 1) return (1 - (x * dx + y * dy >= 0 ? d : -d)) / 2;
  }
  return -1;
}
const between = (r, [a, b]) => a + r() * (b - a);

// how far the piece leans `into` ms after the blow started (radians)
export function tiltOf(id, into, hit = -1) {
  const u = into - (hit >= 0 ? hit : BLOWS[id].hit);
  if (id === 'bag') return u > 0 && u < 1150 ? Math.sin((u / 1150) * Math.PI * 3) * 0.12 * (1 - u / 1150) : 0;
  return u > 0 && u < 900 ? Math.sin((u / 900) * Math.PI * 2) * 0.05 : 0;
}

export class GearLife {
  constructor(place, rand = Math.random, minuteMs = 60000) {
    this.place = place; this.rand = rand; this.minuteMs = minuteMs;
    this.tasks = new Map();   // uid -> { id, slot, spot, path, phase: 'go'|'do'|'watch', t, total, by, laps, n }
    this.rolls = new Map();   // uid -> when it next decides (ms)
  }
  busy(uid) { return this.tasks.has(uid); }
  task(uid) { return this.tasks.get(uid) || null; }
  // leaving the screen: whatever was going on simply ends (nothing given, nothing reserved)
  clear() { this.tasks.clear(); this.rolls.clear(); }
  cancel(uid) { this.tasks.delete(uid); }
  users(slot) { let n = 0; for (const t of this.tasks.values()) if (t.slot === slot && t.phase !== 'watch') n++; return n; }
  // a free place to stand at this item, the nearest to a
  freeSpot(item, a) {
    const taken = new Set([...this.tasks.values()].filter((t) => t.slot === item.slot && t.phase !== 'watch').map((t) => t.spot));
    const free = item.spots.map((s, i) => ({ s, i })).filter((q) => !taken.has(q.i));
    free.sort((u, v) => Math.hypot(u.s.x - a.x, u.s.y - a.y) - Math.hypot(v.s.x - a.x, v.s.y - a.y));
    return free;
  }
  room(item) { return Math.min(GEAR[item.id].cap, item.spots.length) - this.users(item.slot); }

  start(p, a, item, field, epoch, by = 'self') {
    for (const { s, i } of this.freeSpot(item, a)) {
      const path = route(a, [s.x, s.y], field);
      if (!path) continue;
      begin(p, item.id, epoch);
      this.tasks.set(p.uid, { id: item.id, slot: item.slot, spot: i, path, phase: 'go', t: 0, total: 0, by, laps: 0, n: 0 });
      return true;
    }
    return false;
  }
  // The player tapped an item: would p go? '' and it goes, else the reason (gear.js WHY).
  suggest(p, a, item, field, epoch) {
    const t = this.tasks.get(p.uid);
    if (t && t.slot === item.slot && t.phase !== 'watch') return '';  // already on its way there
    const why = whyNot(p, item.id, { place: this.place, epoch });
    if (why) return why;
    if (this.room(item) < 1) return 'full';
    this.tasks.delete(p.uid);
    return this.start(p, a, item, field, epoch, 'player') ? '' : 'full';
  }

  // isFree(uid): not busy with anything else, not being looked at by the player
  update(pets, actors, items, field, now, dt, epoch, isFree = () => true) {
    dt = Math.min(dt, 100);
    const out = [], here = new Map(items.map((it) => [it.slot, it]));
    for (const uid of this.tasks.keys()) if (!pets.some((p) => p.uid === uid)) this.tasks.delete(uid);
    for (const p of pets) {
      const a = actors.get(p.uid), t = this.tasks.get(p.uid);
      if (!a) continue;
      if (t) {
        const item = here.get(t.slot);
        if (!item || item.id !== t.id || !canAct(p)) { this.tasks.delete(p.uid); a.pose = null; a.until = 0; out.push({ kind: 'cancel', p }); continue; }
        if (!isFree(p.uid)) { a.pose = { act: 'idle' }; continue; }  // waits while the player looks at it
        this.step(p, a, t, item, dt, epoch, out);
        continue;
      }
      if (!canAct(p) || !isFree(p.uid)) continue;
      if (!this.rolls.has(p.uid)) this.rolls.set(p.uid, now + this.rand() * this.minuteMs);
      if (now < this.rolls.get(p.uid)) continue;
      this.rolls.set(p.uid, now + this.minuteMs);
      const options = items.filter((it) => this.room(it) > 0 && !whyNot(p, it.id, { place: this.place, epoch })).map((it) => ({ id: it.id, slot: it.slot, users: this.users(it.slot) }));
      const pick = options.length && decide(p, options, this.rand);
      const item = pick && here.get(pick.slot);
      if (item && this.start(p, a, item, field, epoch)) {
        out.push({ kind: 'start', p, id: item.id });
        if (GEAR[item.id].kind === 'train') this.maybeWatch(p, item, pets, actors, field, now, isFree);
      }
    }
    return out;
  }

  // now and then somebody idle comes over to watch a training session (nothing is given for it)
  maybeWatch(trainer, item, pets, actors, field, now, isFree) {
    if (this.place !== 'yard' || this.rand() >= RULES.gear.watchChance) return;
    const idle = pets.filter((q) => q !== trainer && canAct(q) && isFree(q.uid) && !this.tasks.has(q.uid) && actors.has(q.uid));
    const q = idle[Math.floor(this.rand() * idle.length)];
    if (!q) return;
    const a = actors.get(q.uid), side = a.x < item.x ? -1 : 1;
    for (const [dx, dy] of [[side * 74, 22], [-side * 74, 22], [0, 58]]) {
      const x = item.x + dx, y = item.y + dy;
      if (!field.walkable(x, y)) continue;
      const path = route(a, [x, y], field);
      if (path) { this.tasks.set(q.uid, { id: item.id, slot: item.slot, spot: -1, path, phase: 'watch', t: 0, total: between(this.rand, [9000, 14000]), by: 'self', face: dx < 0 ? 'right' : dx > 0 ? 'left' : 'up' }); return; }
    }
  }

  course(item) { return GEAR[item.id].route.map(([x, y]) => ({ x: item.x + ((item.flip ? -x : x) * item.s) / 3, y: item.y + (y * item.s) / 3 })); }
  step(p, a, t, item, dt, epoch, out) {
    const d = GEAR[t.id], speed = RULES.pasture.walkSpeed;
    if (t.path.length) {  // on its way (or running the course)
      if (walk(a, t.path[0], speed * (t.phase === 'do' ? 1.5 : 1), dt)) t.path.shift();
      if (t.phase === 'do' && a.pose) { a.pose.what = `gear.${t.id}`; a.pose.jump = item && t.path.length ? jumpAt(item, a, t.path[0]) : -1; }
      if (t.path.length) return;
      if (t.phase === 'go') {
        t.phase = 'do'; t.t = 0; t.total = between(this.rand, RULES.gear.ms[d.kind]);
        const s = item.spots[t.spot]; a.way = a.way8 = s.face;
        out.push({ kind: 'arrive', p, id: t.id, with: this.partner(p.uid, t.slot) });
        if (d.anim === 'course') t.path = this.course(item);
      } else if (t.phase === 'do' && d.anim === 'course') {  // a lap done: another, or finished
        if (++t.laps < 2) { t.path = this.course(item); return; }
        a.way = a.way8 = item.spots[t.spot].face;
        return this.done(p, a, t, epoch, out);
      }
      if (t.phase === 'watch') { a.way = a.way8 = t.face; t.t = 0; }
      return;
    }
    t.t += dt;
    if (t.phase === 'watch') {
      a.pose = { act: t.t < 1800 ? 'investigate' : 'stand', t: t.t, way: a.way };
      if (t.t >= t.total || !this.someone(t.slot)) { this.tasks.delete(p.uid); a.pose = null; a.until = 0; out.push({ kind: 'watched', p }); }
      return;
    }
    // what: the activity, for an animation assigned by hand (hands.js); blow: it starts over
    a.pose = { ...this.poseOf(p.uid, t, a), what: `gear.${t.id}`, blow: BLOWS[t.id] ? Math.floor(t.t / BLOWS[t.id].every) : 0 };
    if (t.t >= t.total) this.done(p, a, t, epoch, out);
  }
  done(p, a, t, epoch, out) {
    this.tasks.delete(p.uid);
    a.pose = null; a.until = 0;
    const r = finish(p, t.id, this.place, epoch, { going: true });
    out.push({ kind: 'done', p, id: t.id, r });
  }
  someone(slot) { for (const t of this.tasks.values()) if (t.slot === slot && t.phase !== 'watch') return true; return false; }
  // the other one using the same item right now (a shared ball or cushion)
  partner(uid, slot) { for (const [u, t] of this.tasks) if (u !== uid && t.slot === slot && t.phase === 'do') return u; return 0; }

  // what it shows while doing it (meanings: motion.js decides the animation for its species)
  poseOf(uid, t, a) {
    const d = GEAR[t.id], k = t.t, way = a.way;
    switch (d.anim) {
      case 'ball': {  // two take turns nudging it; one alone pushes it about and is pleased now and then
        const other = this.partner(uid, t.slot);
        if (other) return { act: 'socialize', t: k, way, turn: t.spot % 2, toward: t.spot === 0 ? 1 : -1 };
        const c = Math.floor(k / 2600), into = k % 2600;
        return c % 2 ? { act: 'happy', t: into, way: 'down', n: c } : { act: 'stand', t: k, way };
      }
      case 'doll': {
        if (k < 3000) return { act: 'investigate', t: k, way };
        const into = (k - 3000) % 5000, c = Math.floor((k - 3000) / 5000);
        return into < 1500 ? { act: 'happy', t: into, way, n: c } : { act: 'rest', t: into - 1500, way };
      }
      case 'music': {  // listens; now and then one of its own gestures
        const into = k % 4200, c = Math.floor(k / 4200);
        return into > 2600 ? { act: 'gesture', t: into - 2600, way, sure: true, pick: (c * 0.37 + t.spot * 0.21) % 1 } : { act: 'stand', t: k, way };
      }
      case 'punch': {  // a blow, then a pause: never a looped attack
        const into = k % 2300;
        return into < 1100 ? { act: 'strike', t: into, way } : { act: 'stand', t: k, way };
      }
      case 'guard': {  // braces itself, steps back, stands ready
        const into = k % 2800;
        return into < 1100 ? { act: 'warn', t: into, way } : { act: 'stand', t: k, way, dx: into < 1500 ? (way === 'left' ? 2 : -2) : 0 };
      }
      case 'mat': {  // stretches and exercises: its own gestures, sitting down between
        const into = k % 3400, c = Math.floor(k / 3400);
        if (c % 3 === 2) return { act: 'tired', t: into, way: 'down' };
        return into < 2200 ? { act: 'gesture', t: into, way: 'down', sure: true, pick: (c * 0.53) % 1 } : { act: 'stand', t: k, way: 'down' };
      }
      case 'rest': return { act: 'doze', t: k, way };
      case 'wash': return { act: 'wash', t: k, way };
      default: return { act: 'stand', t: k, way };
    }
  }

  // how an item itself looks this moment (main.js draws it): the ball rolling between two,
  // the bag swaying from a blow, notes from the box, water splashing
  // hit: ms after a blow starts when the piece answers, if set by hand (anims.js place)
  look(item, now, hit = -1) {
    const users = [...this.tasks.entries()].filter(([, t]) => t.slot === item.slot && t.phase === 'do');
    const o = { busy: users.length > 0 };
    if (!users.length) return o;
    const [, t] = users[0], k = t.t;
    if (item.id === 'ball') {
      if (users.length > 1) {
        const [a, b] = users.map(([, u]) => item.spots[u.spot]), w = (Math.sin((k / 1300) * Math.PI) + 1) / 2;
        o.ball = { x: a.x + (b.x - a.x) * (0.25 + 0.5 * w), y: item.y + 2, roll: k / 180 };
      } else o.ball = { x: item.x + Math.sin(k / 900) * 12, y: item.y, roll: k / 220 };
    }
    if (BLOWS[item.id]) o.tilt = tiltOf(item.id, k % BLOWS[item.id].every, hit);
    if (item.id === 'music') o.notes = true;
    if (item.id === 'basin') o.splash = k;
    if (item.id === 'cushion') o.zz = true;
    o.now = now;
    return o;
  }
}
