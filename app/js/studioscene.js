// The Animation Studio's second view: an activity as the game shows it, with the equipment's
// own art and the game's own code for what happens there (gearlife.js, fightmove.js, hands.js).
// Nothing is decided, given or saved here: there is no game, only one Pokemon and a clock.
import { ACTIVITIES, activity, shiftAt, wayAt, DIRS } from './anims.js';
import { drawNative } from './native.js';
import { Hands, whatOf } from './hands.js';
import { present, profileOf } from './motion.js';
import { frameAt, pmdScale, placeScale } from './sprites.js';
import { GEAR, placeSpots } from './gear.js';
import { GearLife } from './gearlife.js';
import { drawArt, FEEDER_LEVELS } from './gearart.js';
import { sceneCanvas, setSolids, walkable, clearPath, gearSlots, PASTURE, PASTURE_SPOTS, FEEDER } from './scenes.js';
import { walk } from './play.js';
import { moveSlots } from './moves.js';
import { TIMING, TOWARD, CONTACT, lunge, flinch, sidestep } from './fightmove.js';
import { BEFRIEND } from './joinfx.js';
import { RULES } from './rules.js';

// the game's own choices (motion.js) by the names of the sheets: action id -> [name, row]
const SHEET = { 0: ['Idle', 0], 1: ['Walk', 6], 2: ['Walk', 2], 3: ['Sleep', 0], 4: ['Eat', 0], 5: ['Hurt', 0], 6: ['Attack', 0], 7: ['Pose', 0], 8: ['Hop', 0], 9: ['Nod', 0], 10: ['DeepBreath', 0], 11: ['Sit', 0], 12: ['Walk', 0], 13: ['Walk', 4],
  14: ['Walk', 1], 15: ['Walk', 3], 16: ['Walk', 5], 17: ['Walk', 7], 18: ['Idle', 1], 19: ['Idle', 2], 20: ['Idle', 3], 21: ['Idle', 4], 22: ['Idle', 5], 23: ['Idle', 6], 24: ['Idle', 7] };
['Charge', 'Rotate', 'Faint', 'Wake', 'Laying', 'LookUp', 'Hover', 'FlapAround', 'Withdraw', 'RearUp', 'Twirl', 'Dance', 'Lick', 'TailWhip', 'Shake'].forEach((n, i) => { SHEET[25 + i] = [n, 0]; });
export const IN_GAME = new Set(Object.values(SHEET).map(([n]) => n));  // the sheets the game had before the studio

// a stand-in for the game's packed sprites, made from the native ones: same frames, and the
// times those packs have (1.4 times slower, 70 ms at least)
export function packed(set, side = false) {
  const acts = {};
  for (const [id, [name, row]] of Object.entries(SHEET)) {
    const a = set.anims.get(name);
    if (!a || (side ? row !== 0 || a.dirs < 3 : row >= a.dirs)) continue;
    const ms = a.ticks.slice(0, 24).map((t) => Math.max(70, Math.round((t * 1000 / 60) * 1.4)));
    acts[id] = { ms, frames: ms, total: ms.reduce((s, x) => s + x, 0), h: a.h, name, row: side ? 2 : row };
  }
  return { loaded: true, acts, has: (id) => !!acts[id] };
}
// which activities show each animation of this species today, without anything assigned
// (name -> activities; .by: activity -> names, what it mostly shows first)
export function usedNow(dex, set) {
  const m = packed(set), out = new Map(), by = new Map(), hop = profileOf(dex).hop && profileOf(dex).lift > 0;
  const add = (act, id) => { const n = SHEET[act] && set.has(SHEET[act][0]) ? SHEET[act][0] : 'Idle'; (out.get(n) || out.set(n, new Set()).get(n)).add(id); const l = by.get(id) || by.set(id, []).get(id); if (!l.includes(n)) l.push(n); };
  const FIGHT_ACT = { 'fight.attack': 6, 'fight.charged': 6, 'fight.windup': 25, 'fight.hurt': 5, 'fight.dodge': hop ? 8 : 0, 'fight.faint': m.has(27) ? 27 : 5 };
  for (const a of ACTIVITIES) {
    if (a.id in FIGHT_ACT) { add(FIGHT_ACT[a.id], a.id); continue; }
    if (a.id === 'gear.course') add(8, a.id);  // over the bars
    for (const act of [a.meaning]) for (const way of ['down', 'up']) for (const n of [0, 1]) for (const pick of act === 'gesture' || act === 'exercise' ? [0, 0.2, 0.4, 0.6, 0.8, 0.99] : [0]) for (const t of [0, 700, 1400, 2600]) add(present(dex, m, act, t, { now: t, way, n, pick, sure: true }).act, a.id);
  }
  for (const l of by.values()) l.sort((p, q) => (p === 'Idle') - (q === 'Idle'));  // standing in between is not what it is about
  out.by = by;
  return out;
}

// how long the game shows an activity, in ms (null: for as long as it goes on)
const X = RULES.explore;
export const LASTS = { happy: 850, pet: 1100, celebrate: 1200, refuse: 1200, wake: 1400, greet: 2500, sad: 1600, eat: 2500, 'gear.feeder': 2500, 'trip.grass': X.lookMs, 'trip.gather': X.lookMs, 'trip.path': X.lookMs, 'trip.meet': X.lookMs, 'trip.found': 1600, 'trip.friend': X.friend.socialMs, 'trip.join': BEFRIEND.leave - BEFRIEND.together, 'trip.warn': 2500, 'trip.capture': 2500,
  'fight.attack': TIMING.basic.end, 'fight.windup': TIMING.charged.start, 'fight.charged': TIMING.charged.end - TIMING.charged.start, 'fight.hurt': TIMING.basic.end - TIMING.basic.hit, 'fight.dodge': TIMING.basic.end - TIMING.basic.hit, 'fight.win': 2500, 'fight.faint': 3000 };

const lows = new WeakMap();  // set -> "Hop:0" -> { base, rise }: where the feet are in each frame
function feet(set, name, row) {
  const sh = set.sheet(name), key = `${name}:${row}`;
  if (!sh) return null;
  if (!lows.has(set)) lows.set(set, new Map());
  const had = lows.get(set).get(key);
  if (had) return had;
  const a = set.anims.get(name), c = document.createElement('canvas'); c.width = a.w * a.ticks.length; c.height = a.h;
  const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(sh.img, 0, -row * a.h);
  const low = a.ticks.map((_, f) => { const d = q.getImageData(f * a.w, 0, a.w, a.h).data; for (let i = d.length - 1; i >= 0; i -= 4) if (d[i]) return Math.floor(i / 4 / a.w) + 1; return 0; });
  const base = Math.max(...low), out = { base, rise: low.map((v) => (v ? base - v : 0)) };
  lows.get(set).set(key, out);
  return out;
}

// the middle of the sleeping body, as in sprites.js (mid)
const mids = new WeakMap();
function asleep(set) {
  if (mids.has(set)) return mids.get(set);
  const sh = set.sheet('Sleep'), a = set.anims.get('Sleep');
  if (!sh) return null;
  const c = document.createElement('canvas'); c.width = a.w * a.ticks.length; c.height = a.h;
  const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(sh.img, 0, 0);
  const d = q.getImageData(0, 0, c.width, a.h).data; let l = a.w, r = 0, t = a.h, u = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i]) { const p = (i - 3) / 4, x = p % c.width % a.w, y = Math.floor(p / c.width); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); u = Math.max(u, y); }
  mids.set(set, [(l + r + 1 - a.w) / 2, (u + 1 - t) / 2]);
  return mids.get(set);
}

const W = 466, RING = Array.from({ length: 8 }, (_, i) => ({ x: 250 + 78 * Math.cos((i * Math.PI) / 4), y: 262 + 62 * Math.sin((i * Math.PI) / 4) }));
const FIGHT = [{ x: 160, y: 350 }, { x: 306, y: 214 }];  // where the two stand (main.js)
export class SceneView {
  constructor() { this.hands = new Hands(); this.key = ''; }
  // o: { dex, shiny, set, cfg, id, yard, spot (any whole number: another place), dir (it faces), moves (the piece's or the game's own movement) }
  setup(o) {
    const key = [o.dex, o.shiny, o.id, o.yard, o.spot].join();
    this.o = o; this.a = activity(o.id);
    if (this.cfg !== o.cfg) { this.cfg = o.cfg; this.hands.use(o.cfg); }
    this.hands.sets.set(`${o.dex}${o.shiny ? 's' : ''}`, o.set);
    if (key !== this.key) { this.key = key; this.restart(); }
  }
  restart() {
    const { o, a } = this, gear = a.gear, yard = gear === 'feeder' || !gear || o.yard;
    this.t = 0; this.who = {}; this.sc = yard ? PASTURE : 0; this.item = this.life = this.task = null;
    this.actor = { x: 240, y: 265, way: 'down', way8: 'down', pose: null };
    if (gear === 'feeder') {
      const s = PASTURE_SPOTS.feeder, [x, y] = s[o.spot % s.length];
      this.item = { id: 'feeder', x: FEEDER.x, y: FEEDER.y, s: 2 }; Object.assign(this.actor, { x, y });
    } else if (gear) {
      const s = yard ? 2 : 3, slots = gearSlots(this.sc);
      setSolids(this.sc, []);
      const all = slots.flatMap(([x, y], slot) => { const it = { slot, id: gear, x, y, s, ...placeSpots(gear, x, y, s, (...q) => walkable(this.sc, ...q), (...q) => clearPath(this.sc, ...q)) }; return it.spots.map((_, i) => ({ it, i })); });
      const { it, i } = all[o.spot % all.length], spot = it.spots[i];
      this.item = it; this.places = all.length;
      this.life = new GearLife(yard ? 'yard' : 'home', () => 0.5);
      this.task = { id: gear, slot: it.slot, spot: i, path: gear === 'course' ? this.life.course(it) : [], phase: 'do', t: 0, total: Infinity, by: 'self', laps: 0, n: 0 };
      this.life.tasks.set(1, this.task);
      Object.assign(this.actor, { x: spot.x, y: spot.y, way: spot.face, way8: spot.face });
    } else if (o.id === 'walk') Object.assign(this.actor, RING[0], { next: 1 });
  }
  // draws it, dt ms later. Returns what is seen: { by: 'hand' | 'auto', name, frame, level, added: [...] }, or null while loading
  draw(g, dt) {
    const { o, a, actor } = this;
    this.t += dt;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, W);
    if (a.battle) return this.fight(g);
    const far = this.sc === PASTURE || !a.gear, lasts = LASTS[o.id], pause = 900, cycle = lasts ? this.t % (lasts + pause) : this.t, on = !lasts || cycle < lasts, n = lasts ? Math.floor(this.t / (lasts + pause)) : 0;
    if (this.life) { this.task.laps = 0; for (let left = Math.min(dt, 1000); left > 0; left -= 50) this.life.step({ uid: 1 }, actor, this.task, this.item, Math.min(50, left), 0, []); }
    else if (o.id === 'walk') { for (let left = Math.min(dt, 1000); left > 0; left -= 50) if (walk(actor, RING[actor.next], 32 * profileOf(o.dex).speed, Math.min(50, left))) actor.next = (actor.next + 1) % 8; }
    else {
      const way = DIRS[o.dir] || 'down';
      actor.way = actor.way8 = way;
      actor.pose = on ? { act: a.meaning, t: cycle, way, n: 0, what: o.id, sure: true, blow: n } : { act: 'idle' };
      if (actor.pose.act === 'idle') actor.way = actor.way8 = 'down';
    }
    const it = this.item, pl = it && this.hands.place(o.dex, o.id), pose = actor.pose || { act: 'idle' }, still = it && !(this.task && this.task.path.length);
    let { x, y } = actor;
    x += pose.lean || 0;
    if (pose.lie) { const m = asleep(o.set), s = pmdScale({ acts: [{ h: o.set.idleH }] }, placeScale({ h: o.set.idleH }, this.sc === PASTURE)); if (m) { x -= m[0] * s * pose.lie; y += m[1] * s * pose.lie; } }
    let z = y, way = pose.way8 || pose.way || actor.way8 || actor.way;
    const added = [];
    if (pl && still) {
      const [dx, dy] = shiftAt(pl, it, x); x += dx; y += dy;
      z = pl.layer === 'front' ? Math.max(y, it.y + 0.5) : pl.layer === 'behind' ? Math.min(y, it.y - 0.5) : y;
      if (pl.way !== 'auto') way = wayAt(pl.way, it.flip);
    }
    // close enough to see: the piece or the Pokemon in the middle
    const k = it ? (far ? 2.4 : 1.7) : 1.8, cx = it ? (it.x + actor.x) / 2 : 250, cy = (it ? it.y : 262) - 24;
    g.setTransform(k, 0, 0, k, W / 2 - cx * k, W / 2 - cy * k);
    g.drawImage(sceneCanvas(this.sc), 0, 0);
    const piece = () => {
      if (!it) return;
      if (it.id === 'feeder') { drawArt(g, 'feeder', it.x, it.y, it.s, { level: FEEDER_LEVELS - 2 }); return; }
      const look = o.moves ? this.life.look(it, this.t, pl ? pl.hit : -1) : {};
      if (look.ball) drawArt(g, 'ball', look.ball.x, look.ball.y, it.s, { roll: look.ball.roll });
      else drawArt(g, it.id, it.x, it.y, it.s, { tilt: look.tilt || 0, flip: it.flip });
    };
    const under = !it || (it.id !== 'feeder' && GEAR[it.id].flat ? it.y - 60 : it.y) <= z;
    if (under) piece();
    g.beginPath(); g.ellipse(x, y, 18, 6, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fill();
    const what = on ? (it ? o.id : whatOf(pose)) : 'idle';
    const size = placeScale({ h: o.set.idleH }, far), leap = o.id === 'gear.course' ? this.hands.jump(o.dex, o.shiny, pose.jump, this.t) : null;
    const seen = leap && drawNative(g, leap.set, leap.anim, Math.max(0, DIRS.indexOf(way)), leap.frame, x, y, pmdScale({ acts: [{ h: o.set.idleH }] }, size)) ? { by: 'auto', name: leap.anim, frame: leap.frame } : this.sprite(g, x, y, size, what, { dir: Math.max(0, DIRS.indexOf(way)), again: pose.blow }, () => {
      const m = packed(o.set), dir = { ...pose, way, way8: way, now: this.t };
      return it && it.id === 'feeder' ? present(o.dex, m, 'eat', this.t, { now: this.t }) : pose.act === 'idle' ? { act: 0, t: this.t, loop: true } : present(o.dex, m, pose.act, pose.t || 0, dir);
    }, added);
    if (!under) piece();
    if (pl && still && (pl.dx || pl.dy)) added.push('your position');
    return seen && { ...seen, added, resting: !on };
  }
  // the frame the game would draw at (x, y); auto(): what it chooses by itself
  sprite(g, x, y, max, what, opt, auto, added, extra = {}) {
    const { o } = this, s = pmdScale({ acts: [{ h: o.set.idleH }] }, max), [dx, dy] = extra.move || [0, 0];
    const h = this.hands.get(this.who, o.dex, o.shiny, what, this.t, opt);
    if (h) {
      if (dx || dy) added.push(`the game's movement (${Math.round(h.shift * 100)}%)`);
      return drawNative(g, h.set, h.anim, h.dir, h.frame, x + dx * h.shift, y + dy * h.shift, s) && { by: 'hand', level: h.level, name: h.anim, frame: h.frame };
    }
    const pr = auto(), m = packed(o.set, extra.side), act = m.acts[pr.act] || m.acts[0], f = pr.frame ?? frameAt(act, pr.t || 0, !!pr.loop), row = extra.left && extra.side ? 6 : act.row, ft = feet(o.set, act.name, row);
    if (!ft) return null;
    const native = o.set.anims.get(act.name), drop = pr.lift !== undefined ? Math.round(ft.rise[f] * (1 - pr.lift)) : 0;
    if (pr.lift !== undefined && pr.lift < 1) added.push(`jump height ${Math.round(pr.lift * 100)}%`);
    if (pr.dx || pr.dy) added.push('a small sway');
    if (dx || dy) added.push("the game's movement");
    // the game stands every animation on its own lowest pixel
    const ground = (native.h / 2 + o.set.ground - ft.base + drop) * s;
    return drawNative(g, o.set, act.name, row, f, x + dx + (pr.dx || 0), y + dy + (pr.dy || 0) * s + ground, s) && { by: 'auto', name: act.name, frame: f };
  }
  fight(g) {
    const { o, a } = this, foe = o.spot % 2, at = FIGHT[foe], id = o.id, len = LASTS[id], pause = 700, charged = id === 'fight.charged', before = charged ? TIMING.charged.start : 0;
    const whole = before + len + pause, k = this.t % whole, n = Math.floor(this.t / whole), go = k - before, on = go >= 0 && go < len, winding = charged && go < 0;
    g.drawImage(sceneCanvas(1), 0, 0); g.fillStyle = 'rgba(20,20,40,0.25)'; g.fillRect(0, 0, W, W);
    for (const [i, q] of FIGHT.entries()) { g.beginPath(); g.ellipse(q.x, q.y, i ? 46 : 52, i ? 12 : 14, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill(); }
    const m = packed(o.set, true), G = profileOf(o.dex), added = [], dir = TOWARD[foe];
    let move = [0, 0];
    if (on && o.moves) {
      if (id === 'fight.attack' || charged) { const r = lunge(charged ? 'charged' : 'basic', go, CONTACT.has(moveSlots(o.dex)[charged ? 2 : 0].move.fx)); move = [dir[0] * r, dir[1] * r]; }
      if (id === 'fight.hurt') move = [flinch(go), 0];
      if (id === 'fight.dodge') move = [-dir[0] * (G.hop && G.lift > 0 ? 18 : 14) * sidestep(go), 0];
    }
    const idle = { act: 0, t: this.t, loop: true };
    const auto = () => {
      if (winding || (on && id === 'fight.windup')) return { act: 25, t: k, loop: true };
      if (!on) return idle;
      if (id === 'fight.attack' || charged) return { act: 6, t: go, loop: false };
      if (id === 'fight.hurt') return { act: 5, t: go, loop: false };
      if (id === 'fight.dodge') return G.hop && G.lift > 0 ? { act: 8, t: go, loop: false, lift: G.lift } : idle;
      if (id === 'fight.faint') return m.has(27) ? { act: 27, t: go, loop: false } : { act: 5, t: 9999, loop: false };
      return present(o.dex, m, 'celebrate', go, { now: this.t, way: 'down' });
    };
    const seen = this.sprite(g, at.x, at.y, 3, winding ? 'fight.windup' : on ? id : 'idle', { dir: foe ? 6 : 2, again: n, hold: id === 'fight.faint' }, auto, added, { side: true, left: !!foe, move });
    return seen && { ...seen, added, resting: !on };
  }
}
