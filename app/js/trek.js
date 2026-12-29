// The companion on an expedition, while the player watches (DESIGN.md §7e-7f). Like play.js
// and yardlife.js: pure logic that moves actors and says what they show; main.js draws it.
//
// It explores by itself: wanders, pauses, and now and then walks to something worth a look
// and investigates it. The player can point at a thing by tapping it (point()): the
// companion then goes there next. There is no way to steer it over the ground.
// Pointing never makes anything new: what a thing holds, and which wild Pokemon are around,
// is decided by explore.js and wild.js alone. Here they only get a place on the screen.
//
// What an actor shows is named by its meaning (pose.act: a heading while walking, else
// 'investigate', 'socialize', 'greet', 'gesture', 'stand'); which animation that is for its
// species is decided when it is drawn (motion.js). Nothing here knows the species: every
// companion explores on the same schedule.
// actor a: { x, y, way, pose: {act, t} | null }   goal: { kind, id, x, y, path, by: 'self' | 'player' }
// mobs (the wild Pokemon one can see): id -> { id, dex, behavior, x, y, way, pose, home, hold, greeted, born }
import { RULES } from './rules.js';
import { AREAS, standAt, fieldOf } from './areas.js';
import { walk, heading8 } from './play.js';
import { route } from './yardlife.js';
import { gather, bushReady, canGather, bushesReady, discoverPath, unknownPaths } from './explore.js';
import { ITEMS } from './items.js';
import { hides, unseenMarks, seeMark, isLegend, signAt, seeSign } from './world.js';
import { refreshWild, wildOf, rustlesOf, lookInGrass, whyCantSocial, social } from './wild.js';

const X = () => RULES.explore;
// what looking at each kind of thing is called (anims.js), for animations assigned by hand
const LOOKS = { bush: 'trip.gather', path: 'trip.path', wild: 'trip.meet', mark: 'trip.grass', rustle: 'trip.grass', sight: 'trip.grass', ground: 'trip.grass', sign: 'trip.grass' };
const keyOf = (t) => `${t.kind}:${t.id}`, lying = (b) => !!b.skill || !!ITEMS[b.item].drawn;  // on the ground: hidden, one doesn't see it at all; a bush only hides its berries
const UP = { bush: 14, path: 14, mark: 18, wild: 16, rustle: 4, sign: 8 };  // how far above its feet a thing is tapped

export class Trek {
  constructor(rand = Math.random) { this.rand = rand; this.area = ''; this.a = null; this.mobs = new Map(); this.rustles = []; this.reset(); }
  reset() { this.drop(); this.spot = null; this.state = 'idle'; this.t = 0; this.nextIdea = 0; this.mark = 0; }
  // forget what it was going to: a wild Pokemon that waited for it may move again
  drop() { const m = this.goal && this.goal.kind === 'wild' && this.mobs.get(this.goal.id); if (m) m.hold = 0; this.goal = null; }

  // (re)place the companion: at the area's entry, or at the pathway it came through from `from`
  enter(area, from = '') {
    const back = AREAS[area].paths.find((p) => p.to === from), s = back && standAt(back);
    const [x, y] = s ? [s.x, s.y] : AREAS[area].spawn;
    this.area = area; this.field = fieldOf(area);
    this.a = { x, y, way: 'up', pose: null };
    this.mobs = new Map(); this.rustles = []; this.seen = 0; this.first = true; this.shown = ''; this.sign = null; this.tell = false;
    this.hide = hides(area); this.hid = []; this.hints = new Set(); this.noticed = new Set(); this.open = new Set(); this.order = {}; this.list = this.hide ? this.scatter() : null;
    this.reset();
  }
  // a sign of a special one (world.js signAt): in the open, away from everything. Only the player sends the companion there: nobody should miss it
  lookForSign(world, now) {
    const s = signAt(world, this.area, now); if (!s) { this.sign = null; return; }
    if (this.sign && this.sign.id === s.dex && this.sign.n === s.n) return;
    const A = AREAS[this.area], all = [...this.bushes(), ...A.paths, ...(A.marks || [])];
    for (let i = 0; i < 300; i++) {
      const [x, y] = this.field.randomSpot(this.rand), stand = [x - 36, y + 8], gap = i < 200 ? 50 : 30;
      if (y < 190 || y > 315 || Math.hypot(x - 243, y - 240) > 110 || all.some((q) => Math.hypot(q.x - x, q.y - y) < gap) || Math.hypot(x - this.a.x, y - this.a.y) < 60 || !this.field.walkable(...stand) || !route(this.a, stand, this.field)) continue;
      this.sign = { kind: 'sign', id: s.dex, n: s.n, x, y, stand }; this.tell = true; return;
    }
  }
  // ---- discovery (world.js hides). hid: what is still hidden · hints: which of it gives itself away · open: seen on this visit, but still there
  // What lies on the ground is somewhere else on every visit: away from everything and within reach
  scatter() {
    const A = AREAS[this.area], [sx, sy] = A.spawn, taken = [...A.bushes.filter((b) => !lying(b)), ...A.paths, ...(A.marks || []), ...A.grass.map(([x, y]) => ({ x, y }))].map((q) => [q.x, q.y]);
    return A.bushes.map((b) => {
      if (!lying(b)) return b;
      for (let i = 0; i < 60; i++) {
        const [x, y] = this.field.randomSpot(this.rand), s = standAt({ x, y });
        if (y < 125 || y > 345 || Math.hypot(x - 233, y - 233) > 145 || Math.hypot(x - sx, y - sy) < 60 || taken.some((q) => Math.hypot(q[0] - x, q[1] - y) < 46) || !this.field.walkable(s.x, s.y) || !route({ x: sx, y: sy }, [s.x, s.y], this.field)) continue;
        taken.push([x, y]); return { ...b, x, y };
      }
      return b;
    });
  }
  bushes() { return this.list || AREAS[this.area].bushes; }
  // what is hidden right now, and who gives a hint: always the same ones first, the next when one was found
  conceal(world, nowEpoch) {
    if (!this.hide) return;
    this.hid = [...this.bushes().filter((b) => bushReady(world, this.area, b.id, nowEpoch)).map((b) => ({ ...b, kind: 'bush' })), ...unknownPaths(world, this.area).map((p) => ({ ...p, kind: 'path', id: p.to })), ...this.rustles].filter((t) => !this.open.has(keyOf(t)));
    const rank = (t) => (this.order[keyOf(t)] ??= this.rand());
    this.hints = new Set([...this.hid].sort((a, b) => rank(a) - rank(b)).slice(0, RULES.world.discover.hints).map(keyOf)); for (const k of this.noticed) this.hints.add(k);
  }
  // how a thing is to be drawn: 'open' as it is · 'hint' · '' not at all (of a bush: without its berries)
  looks(kind, id) {
    if (!this.hide) return 'open';
    const k = `${kind}:${id}`; if (this.state === 'look' && this.goal && this.goal.kind === kind && this.goal.id === id) return 'open';  // just being found
    if (this.hid.some((t) => keyOf(t) === k)) return this.hints.has(k) ? 'hint' : '';
    const b = kind === 'bush' && this.bushes().find((q) => q.id === id); return b && lying(b) && !this.open.has(k) ? '' : 'open';  // taken: nothing is left there
  }
  // the player tapped the ground: it goes there and searches
  search(x, y, now) {
    if (!this.hide || !this.a || this.state === 'look' || this.state === 'social') return false;
    let tries = 0;  // there, or as near as it can get
    for (let r = 0; r < 130 && tries < 12; r += r < 40 ? 10 : 30) for (let i = 0; i < (r ? 12 : 1); i++) {
      const at = [x + Math.cos(i * 0.524) * r, y + Math.sin(i * 0.524) * r]; if (!this.field.walkable(...at)) continue;
      if (this.go({ kind: 'ground', id: `${Math.round(at[0])},${Math.round(at[1])}`, x: at[0], y: at[1], stand: at }, 'player', now)) return true;
      tries++; if (r) break;
    }
    return false;
  }
  lookMs() { return this.goal && this.goal.kind === 'ground' ? RULES.world.discover.searchMs : X().lookMs; }
  pace() { return X().walkSpeed * (this.hide && this.goal && this.goal.by === 'player' ? RULES.world.discover.pace : 1); }
  between([lo, hi]) { return lo + this.rand() * (hi - lo); }

  // the things of the area the companion can go and look at
  things() {
    const A = AREAS[this.area];
    const there = (t) => this.looks(t.kind, t.id) || (t.kind === 'bush' && !lying(t));  // what can't be seen isn't given away by a tap
    return [...[...this.bushes().map((b) => ({ kind: 'bush', ...b })), ...A.paths.map((p) => ({ kind: 'path', id: p.to, ...p })), ...this.rustles].filter(there), ...(A.marks || []).map((m) => ({ ...m, kind: 'mark' })), ...(this.sign ? [this.sign] : []),
      ...[...this.mobs.values()].map((m) => ({ kind: 'wild', id: m.id, x: m.x, y: m.y }))];
  }
  thingAt(x, y, reach = this.hide ? 45 : 70) {  // the nearest one; 70 px are 7 mm on the device
    let best = null, d0 = reach;
    for (const t of this.things()) { const d = Math.hypot(t.x - x, t.y - UP[t.kind] - y); if (d < d0) { best = t; d0 = d; } }
    return best;
  }
  // where it stands to look: below a thing, beside a wild Pokemon
  standFor(thing) {
    if (thing.kind !== 'wild') return standAt(thing);
    const side = this.a.x <= thing.x ? -1 : 1;
    for (const k of [side, -side]) if (this.field.walkable(thing.x + k * 36, thing.y)) return { x: thing.x + k * 36, y: thing.y };
    return { x: thing.x, y: thing.y + 22 };
  }

  // The player tapped a thing. True if the companion will go there (or already is).
  point(thing, now) {
    if (!thing || !this.a) return false;
    if (this.goal && this.goal.kind === thing.kind && this.goal.id === thing.id) { this.goal.by = 'player'; return true; }
    if (this.state === 'look' || this.state === 'social') return false;  // let it finish what it is doing
    return this.go(thing, 'player', now);
  }
  go(thing, by, now) {
    const s = this.standFor(thing), path = route(this.a, [s.x, s.y], this.field);
    if (!path) return false;
    this.drop();
    this.goal = { kind: thing.kind, id: thing.id, x: thing.x, y: thing.y, path, by };
    const m = thing.kind === 'wild' && this.mobs.get(thing.id);
    if (m) { m.hold = now + 30000; m.state = 'idle'; }  // it waits for the companion
    this.spot = null; this.state = 'walk'; this.mark = by === 'player' ? now + 900 : 0;
    return true;
  }

  // The two play together for a moment (wild.js social): by itself when it walked up to a
  // friendly one, or because the player said PLAY on the meeting card.
  play(id, now, by = 'player') {
    const m = this.mobs.get(id), c = X().friend;
    if (!m || !this.a || this.state === 'social') return false;
    this.drop(); this.spot = null;
    this.state = 'social'; this.t = 0; this.pal = { id, by };
    m.hold = now + c.socialMs + 500; m.act = { name: 'socialize', t0: now, until: now + c.socialMs }; m.state = 'idle'; m.greeted = now;
    this.a.way = m.x < this.a.x ? 'left' : 'right';  // they face each other
    return true;
  }

  // Who is around: brings the area's wild Pokemon up to the clock and gives the ones one can
  // see a place. True if the area changed (somebody came or left).
  look(world, now, nowEpoch) {
    const A = AREAS[this.area], changed = refreshWild(world, this.area, nowEpoch, this.rand);
    this.rustles = rustlesOf(world, this.area).map((r) => ({ kind: 'rustle', id: r.id, x: A.grass[r.spot][0], y: A.grass[r.spot][1], stand: [A.grass[r.spot][0], A.grass[r.spot][1] + 12] }));
    const seen = wildOf(world, this.area).filter((x) => !x.hidden);
    for (const id of [...this.mobs.keys()]) if (!seen.some((x) => x.id === id)) this.mobs.delete(id);
    for (const x of seen) {
      if (this.mobs.has(x.id)) continue;
      // out of the grass where it hid; else somewhere around, or from the edge if it just arrived
      let [px, py] = A.grass[x.spot];
      const special = isLegend(x.dex);  // it stands where everybody sees it, and stays there
      const [gx, gy] = [px, py];
      if (this.shown === x.id) { py += 4; const beside = [46, -46].find((d) => this.field.walkable(px + d, py)); if (beside) px += beside; }  // it lands beside the companion, not behind it
      else if (special) for (let i = 0; i < 200; i++) { const [rx, ry] = this.field.randomSpot(this.rand); if (ry > 190 && ry < 320 && Math.hypot(rx - 233, ry - 240) < 115 && Math.hypot(rx - this.a.x, ry - this.a.y) > 55) { px = rx; py = ry; break; } }
      else for (let i = 0; i < 30; i++) {
        const [rx, ry] = this.field.randomSpot(this.rand), edge = Math.hypot(rx - 233, ry - 233) > 130;
        if (Math.hypot(rx - this.a.x, ry - this.a.y) > 70 && (this.first || edge)) { px = rx; py = ry; break; }
      }
      if (!this.field.walkable(px, py)) [px, py] = this.field.randomSpot(this.rand);
      this.mobs.set(x.id, { from: [gx, gy], id: x.id, dex: x.dex, behavior: x.behavior, special, x: px, y: py, way: 'down', pose: null, home: { x: px, y: py }, state: 'idle', until: now + this.between([500, 2500]), hold: this.shown === x.id ? now + 2500 : 0, greeted: 0, born: now });
    }
    this.first = false; this.shown = ''; this.conceal(world, nowEpoch); this.lookForSign(world, nowEpoch);
    return changed;
  }
  // a wild Pokemon one can see: it strolls about. Friendly and curious ones drift toward the
  // companion now and then; a territorial one keeps to its own patch.
  moveMob(m, now, dt) {
    const c = X(), a = this.a;
    m.pose = null;
    if (now < m.hold) {  // it waits for the companion, facing it; what the two do together is named, not animated here
      m.way = Math.abs(a.x - m.x) > Math.abs(a.y - m.y) ? (a.x < m.x ? 'left' : 'right') : a.y < m.y ? 'up' : 'down';
      m.way8 = heading8(a.x - m.x, a.y - m.y, m.way8);  // drawn turned toward it, diagonals too
      const doing = m.act && now < m.act.until;
      m.pose = { act: doing ? m.act.name : 'stand', ...(doing && m.act.name === 'socialize' ? { what: 'trip.friend' } : null), t: doing ? now - m.act.t0 : 0, turn: 1, total: doing ? m.act.until - m.act.t0 : 0, toward: Math.sign(a.x - m.x) };
      return;
    }
    if (m.state === 'walk') {
      if (walk(m, m.spot, c.wild.speed, dt)) { m.state = 'idle'; m.until = now + this.between(c.pauseSec) * 1600; }
      return;
    }
    if (now < m.until) return;
    const own = m.behavior === 'territorial' || m.special, near = own ? m.home : this.rand() < 0.3 ? a : m, far = m.special ? 30 : own ? 55 : 95;
    for (let i = 0; i < 8; i++) {
      const ang = this.rand() * Math.PI * 2, r = 30 + this.rand() * far, x = near.x + Math.cos(ang) * r, y = near.y + Math.sin(ang) * r * 0.7;
      if (this.field.walkable(x, y) && this.field.clearPath(m.x, m.y, x, y) && Math.hypot(x - a.x, y - a.y) > 38) { m.spot = { x, y }; m.state = 'walk'; return; }
    }
    m.until = now + 800;
  }

  // Advance. Returns what happened: [{kind: 'found', item, n} | {kind: 'empty', by} | {kind: 'look'}
  // | {kind: 'path', to, found, by} | {kind: 'reveal', id, dex, by} | {kind: 'meet', id} | {kind: 'greet', id}
  // | {kind: 'social', id, dex, friend, ready, by} | {kind: 'save'}]. by 'player' on a path or a wild Pokemon
  // means: ask the player what to do.
  update(world, bag, now, dt, nowEpoch) {
    const out = [], a = this.a, c = X();
    if (!a || !world.trip) return out;
    dt = Math.min(dt, 100);  // the app was in the background: don't jump
    if (now >= this.seen) { this.seen = now + 1000; if (this.look(world, now, nowEpoch)) out.push({ kind: 'save' }); }
    if (this.tell && this.state === 'idle') { this.tell = false; out.push({ kind: 'sense', id: 'sign' }); }
    for (const m of this.mobs.values()) this.moveMob(m, now, dt);
    a.pose = null;
    // what it was going to is gone (a wild Pokemon left): never mind
    if (this.goal && ((this.goal.kind === 'wild' && !this.mobs.has(this.goal.id)) || (this.goal.kind === 'rustle' && !this.rustles.some((r) => r.id === this.goal.id)))) { this.drop(); this.rest(now); return out; }
    if (this.state === 'social') {
      this.t += dt;
      const pal = this.mobs.get(this.pal.id);
      a.pose = { act: 'socialize', what: 'trip.friend', t: this.t, turn: 0, total: c.friend.socialMs, toward: pal ? Math.sign(pal.x - a.x) : 0 };
      if (pal && this.t < c.friend.socialMs) return out;
      const e = social(world, this.pal.id, nowEpoch);
      if (e) out.push({ ...e, by: this.pal.by });
      this.rest(now);
      return out;
    }
    if (this.state === 'look') {
      this.t += dt;
      a.pose = { act: 'investigate', what: LOOKS[this.goal.kind], t: this.t };
      if (this.t < this.lookMs()) return out;
      if (this.goal.kind === 'ground') {  // is something here? Then it shows itself, and is looked at like anything else
        const D = RULES.world.discover, far = (t) => Math.hypot(t.x - a.x, t.y - a.y), by = this.goal.by; this.conceal(world, nowEpoch);
        const t = [...this.hid].sort((p, q) => far(p) - far(q))[0];
        if (t && far(t) < D.find) { this.goal = { kind: t.kind, id: t.id, x: t.x, y: t.y, path: [], by }; this.t = 0; return out; }
        const close = !!t && far(t) < D.near; if (close) { this.noticed.add(keyOf(t)); this.hints.add(keyOf(t)); }
        this.goal = null; out.push({ kind: 'nothing', close, by }); this.rest(now); return out;
      }
      const g = this.goal, m = g.kind === 'wild' && this.mobs.get(g.id);
      this.goal = null;
      if (g.kind === 'bush') out.push(gather(world, bag, g.id, nowEpoch, this.rand) || { kind: 'empty', by: g.by, bush: g.id }), this.hide && this.open.add(keyOf(g));
      else if (g.kind === 'sign') { const e = seeSign(world, g.id, nowEpoch); this.sign = null; if (e) out.push({ ...e, x: g.x, y: g.y, by: g.by }); }
      else if (g.kind === 'mark') { const e = seeMark(world, g.id); if (e) out.push({ ...e, by: g.by }); }
      // a pathway: found now, or one the player sent it to. Going through is asked, never done here.
      else if (g.kind === 'path') { const e = discoverPath(world, g.id); if (e) out.push({ ...e, found: true, by: g.by }); else if (g.by === 'player') out.push({ kind: 'path', to: g.id, found: false, by: g.by }); }
      else if (g.kind === 'rustle') {
        const e = lookInGrass(world, bag, g.id);
        if (e && e.kind === 'reveal') { this.shown = e.id; this.seen = 0; }
        out.push(e ? { ...e, by: g.by } : { kind: 'look' });
      } else if (m) {  // a wild Pokemon: sent by the player, the player decides what happens; by itself it just says hello
        m.hold = now + 2500; m.greeted = now;
        if (g.by === 'player') out.push({ kind: 'meet', id: g.id });
        else if (!whyCantSocial(world, g.id, nowEpoch)) { this.play(g.id, now, 'self'); return out; }  // they play
        else { m.act = { name: 'greet', t0: now, until: now + 2500 }; out.push({ kind: 'greet', id: g.id }); }
      } else out.push({ kind: 'look' });
      this.conceal(world, nowEpoch); this.rest(now);
      return out;
    }
    if (this.state === 'walk') {
      const next = this.goal ? this.goal.path[0] : this.spot;
      if (!next) { this.rest(now); return out; }
      const there = walk(a, next, this.pace(), dt);
      if (this.hide) for (const t of this.hid) {  // it comes past something: it notices, and by itself it goes to look
        const k = keyOf(t); if (this.hints.has(k) || Math.hypot(t.x - a.x, t.y - a.y) > RULES.world.discover.sense || (this.goal && keyOf(this.goal) === k)) continue;
        this.noticed.add(k); this.hints.add(k); out.push({ kind: 'sense', id: t.id });
        if (!(this.goal && this.goal.by === 'player') && (t.kind !== 'bush' || canGather(world, t)) && this.go(t, 'self', now)) return out;
      }
      if (!there) return out;
      if (!this.goal) { this.rest(now); return out; }
      this.goal.path.shift();
      if (!this.goal.path.length) {
        this.state = 'look'; this.t = 0;
        a.way = this.goal.kind === 'wild' ? (this.goal.x < a.x ? 'left' : 'right') : this.goal.y < a.y ? 'up' : a.way;
      }
      return out;
    }
    // idle: a little pause, then an idea, a stroll, or standing around a bit longer
    if (now < this.until) { if (this.posing) a.pose = { act: 'gesture', t: now - this.t0, pick: (this.t0 * 0.61803) % 1 }; return out; }
    this.posing = false;
    if (!this.nextIdea) this.nextIdea = now + this.between(c.ideaSec) * 500;
    if (now >= this.nextIdea) {
      this.nextIdea = now + this.between(c.ideaSec) * 1000;
      // a pathway nobody found, rustling grass, somebody friendly, a bush with berries, or
      // just a patch of tall grass that looks interesting
      const A = AREAS[this.area], all = this.things();
      const told = (t) => !this.hide || this.hints.has(keyOf(t)), rustles = this.rustles.filter(told);  // by itself only where there is a hint
      const hidden = unknownPaths(world, this.area).map((p) => ({ kind: 'path', id: p.to, ...p })).filter(told);
      const pals = all.filter((t) => t.kind === 'wild' && this.mobs.get(t.id).behavior !== 'territorial' && now - this.mobs.get(t.id).greeted > c.wild.greetGapSec * 1000 && now - this.mobs.get(t.id).born > 3000);
      const ready = bushesReady(world, this.area, nowEpoch).map((b) => ({ kind: 'bush', ...(this.hide ? this.bushes().find((q) => q.id === b.id) : b) })).filter(told);
      const marks = unseenMarks(world, this.area).map((m) => ({ ...m, kind: 'mark' }));
      const pool = marks.length && this.rand() < RULES.world.markIdea ? marks : hidden.length && this.rand() < c.pathIdea ? hidden : rustles.length && this.rand() < c.wild.rustleIdea ? rustles
        : pals.length && this.rand() < c.wild.wildIdea ? pals : ready.length && this.rand() < c.berryIdea ? ready
          : A.grass.map(([x, y], i) => ({ kind: 'sight', id: `g${i}`, x, y: y - 14 }));
      if (pool.length && this.go(pool[Math.floor(this.rand() * pool.length)], 'self', now)) return out;
    }
    if (this.rand() < c.wanderChance) {
      for (let i = 0; i < 12; i++) {
        const [x, y] = this.field.randomSpot(this.rand), d = Math.hypot(x - a.x, y - a.y);
        if (d > 45 && d < 230 && this.field.clearPath(a.x, a.y, x, y)) { this.spot = { x, y }; this.state = 'walk'; return out; }
      }
    }
    this.rest(now, this.rand() < 0.5);
    return out;
  }
  // stand still for a moment; sometimes with a little pose
  rest(now, pose = false) {
    this.state = 'idle'; this.spot = null; this.posing = pose; this.t0 = now;
    this.until = now + this.between(X().pauseSec) * 1000;
  }
}
