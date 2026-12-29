// Which native animation each activity shows, chosen by hand (DESIGN.md §9f). Data, not code:
// anims.json is what the Animation Studio (studio.html) exports and what the game reads.
// Presentation only: nothing here knows about rewards, costs or how long anything lasts.
//
//   ACTIVITIES   everything that can be given an animation. A new one is one line here, plus
//                its name where the game shows it (`what` in main.js).
//   resolve()    who decides, in this order:
//                  1. this species' own assignment
//                  2. the assignment for all species, if this one has that animation
//                  3. the fallback written down for it: the animations listed as fallback by
//                     hand, then the activity it is `like` (e.g. Petting is like Happiness)
//                  4. its native Idle
//                Nothing else is ever put in its place. With no assignment anywhere the answer
//                is null: the game goes on choosing as it did before (motion.js).
//   Play         where in the chosen animation it is right now: speed, first and last frame,
//                repetitions, pauses, what comes after.
//
// The configuration:
//   { format, version, global: { activity: A }, species: { "25": { activity: A } } }
//   A: { anims: [E, ...], pick: 'random' | 'first', fallback: [name, ...], place: P }
//   E: { anim, dir, speed, from, to, reps, pause, loop, idle, shift }
//      dir    -1: the way it faces in the game; 0-7: always that way (DIRS)
//      from/to  first and last frame, from 0; to -1: the last one there is
//      reps   times in a row · pause: ms standing on the last frame between them
//      loop   goes on until the activity ends (with several: another one after each round)
//      idle   after the last one it stands in its Idle; else it stays on the last frame
//      shift  0-100 %: how much of the movement the game adds by itself (a lunge, a shake) is kept
//   P (equipment): { dx, dy, way, hit, layer }
//      dx, dy sprite pixels; dx away from the piece · way: 'auto' or a name of DIRS
//      hit    ms after a blow starts when the piece answers, -1: as the game has it · layer: 'auto' | 'front' | 'behind'
export const FORMAT = 'tamapoke-anims', VERSION = 1;
export const DIRS = ['down', 'downright', 'right', 'upright', 'up', 'upleft', 'left', 'downleft'];  // the rows of a sheet

const A = (id, group, name, o = {}) => ({ id, group, name, ...o });
// meaning: what the game asks motion.js for today (the studio shows that as "now") · like: rule 3
// gear: the piece it is done at · battle: drawn from the side · where: when the game shows it
export const ACTIVITIES = [
  A('idle', 'General', 'Idle', { meaning: 'idle', where: 'Standing with nothing to do, everywhere' }),
  A('walk', 'General', 'Walking', { meaning: 'right', where: 'Every walk: habitat, pasture, expeditions' }),
  A('look', 'General', 'Looking', { meaning: 'stand', where: 'Standing turned to something, or after a walk' }),
  A('investigate', 'General', 'Investigating', { meaning: 'investigate', where: 'Watching another one train; also the four expedition ones below that are not set' }),
  A('greet', 'General', 'Greeting', { meaning: 'greet', where: 'A wild Pokemon and the companion say hello' }),
  A('happy', 'General', 'Happiness', { meaning: 'happy', where: 'Playing with the toy ball; also Petting if that is not set' }),
  A('celebrate', 'General', 'Celebration', { meaning: 'celebrate', where: 'After playing together, after the bath; also the other celebrations that are not set' }),
  A('sad', 'General', 'Disappointment', { meaning: 'disappointed', where: 'Nothing was found' }),
  A('refuse', 'General', 'Refusal', { meaning: 'refuse', where: 'It does not want what it is given' }),
  A('tired', 'General', 'Tiredness', { meaning: 'tired', where: 'Idle moments with low energy' }),
  A('sleep', 'General', 'Sleeping', { meaning: 'doze', where: 'Asleep' }),
  A('wake', 'General', 'Waking', { meaning: 'wake', where: 'The moment it wakes up' }),
  A('eat', 'General', 'Eating', { meaning: 'eat', where: 'A snack' }),
  A('bath', 'General', 'Bathing', { meaning: 'wash', where: 'The bath, the pond; also the water basin if that is not set' }),
  A('pet', 'General', 'Petting', { meaning: 'happy', like: 'happy', where: 'Stroked or tapped' }),
  A('social', 'General', 'Socializing', { meaning: 'socialize', where: 'Two in the pasture playing together' }),

  A('gear.bag', 'Equipment', 'Punching bag', { meaning: 'strike', gear: 'bag' }),
  A('gear.dummy', 'Equipment', 'Training dummy', { meaning: 'warn', gear: 'dummy' }),
  A('gear.mat', 'Equipment', 'Exercise mat', { meaning: 'exercise', gear: 'mat' }),
  A('gear.course', 'Equipment', 'Obstacle course', { meaning: 'right', gear: 'course', like: 'walk' }),
  A('gear.ball', 'Equipment', 'Playing with ball', { meaning: 'happy', gear: 'ball' }),
  A('gear.doll', 'Equipment', 'Playing with plush toy', { meaning: 'happy', gear: 'doll' }),
  A('gear.music', 'Equipment', 'Listening to music box', { meaning: 'gesture', gear: 'music' }),
  A('gear.cushion', 'Equipment', 'Resting on cushion', { meaning: 'doze', gear: 'cushion' }),
  A('gear.basin', 'Equipment', 'Washing at water basin', { meaning: 'wash', gear: 'basin', like: 'bath' }),
  A('gear.feeder', 'Equipment', 'Eating from communal feeder', { meaning: 'eat', gear: 'feeder', like: 'eat' }),

  A('trip.grass', 'Expeditions', 'Investigating vegetation', { meaning: 'investigate', like: 'investigate', where: 'Looking into tall or rustling grass' }),
  A('trip.gather', 'Expeditions', 'Gathering resources', { meaning: 'investigate', like: 'investigate', where: 'At a berry bush' }),
  A('trip.found', 'Expeditions', 'Discovering items', { meaning: 'discover', where: 'Just after it found something' }),
  A('trip.path', 'Expeditions', 'Discovering paths', { meaning: 'investigate', like: 'investigate', where: 'Looking at a pathway' }),
  A('trip.meet', 'Expeditions', 'Meeting wild Pokemon', { meaning: 'investigate', like: 'investigate', where: 'In front of a wild Pokemon, before anything else' }),
  A('trip.friend', 'Expeditions', 'Friendly interactions', { meaning: 'socialize', like: 'social', where: 'Playing with a wild Pokemon' }),
  A('trip.warn', 'Expeditions', 'Territorial reactions', { meaning: 'warn', where: 'A territorial one when the companion comes close' }),
  A('trip.join', 'Expeditions', 'Peaceful recruitment', { meaning: 'celebrate', like: 'celebrate', where: 'Both, when a friend joins' }),
  A('trip.capture', 'Expeditions', 'Capture celebration', { meaning: 'celebrate', like: 'celebrate', battle: true, where: 'The companion, once the ball clicks' }),

  A('fight.attack', 'Combat', 'Basic attack', { meaning: 'strike', battle: true }),
  A('fight.windup', 'Combat', 'Charged attack windup', { meaning: 'warn', battle: true }),
  A('fight.charged', 'Combat', 'Charged attack', { meaning: 'strike', battle: true, like: 'fight.attack' }),
  A('fight.hurt', 'Combat', 'Hurt', { battle: true, act: 'Hurt' }),
  A('fight.dodge', 'Combat', 'Dodge', { battle: true, act: 'Hop' }),
  A('fight.faint', 'Combat', 'Faint', { battle: true, act: 'Faint' }),
  A('fight.win', 'Combat', 'Victory celebration', { meaning: 'celebrate', like: 'celebrate', battle: true }),
];
export const GROUPS = [...new Set(ACTIVITIES.map((a) => a.group))];
const BY_ID = new Map(ACTIVITIES.map((a) => [a.id, a]));
export const activity = (id) => BY_ID.get(id) || null;

// ---------------------------------------------------------------- the configuration
export const emptyConfig = () => ({ format: FORMAT, version: VERSION, global: {}, species: {} });
const NEW = { anim: 'Idle', dir: -1, speed: 1, from: 0, to: -1, reps: 1, pause: 0, loop: false, idle: true, shift: 100 };
export const newEntry = (o = {}) => ({ ...NEW, ...o });
export const newPlace = () => ({ dx: 0, dy: 0, way: 'auto', hit: -1, layer: 'auto' });
const num = (v, d, lo, hi, whole = true) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, whole ? Math.round(v) : Math.round(v * 100) / 100)) : d);
const NAME = /^[A-Za-z0-9]{1,24}$/;

function cleanEntry(o) {
  if (!o || typeof o !== 'object' || !NAME.test(o.anim)) return null;
  const e = {
    anim: o.anim, dir: num(o.dir, -1, -1, 7), speed: num(o.speed, 1, 0.1, 4, false), from: num(o.from, 0, 0, 255), to: num(o.to, -1, -1, 255),
    reps: num(o.reps, 1, 1, 99), pause: num(o.pause, 0, 0, 10000), loop: o.loop === true, idle: o.idle !== false, shift: num(o.shift, 100, 0, 100),
  };
  if (e.to >= 0 && e.to < e.from) e.to = e.from;
  return e;
}
function cleanPlace(o) {
  if (!o || typeof o !== 'object') return null;
  const p = { dx: num(o.dx, 0, -60, 60), dy: num(o.dy, 0, -60, 60), way: DIRS.includes(o.way) ? o.way : 'auto', hit: num(o.hit, -1, -1, 1100), layer: ['front', 'behind'].includes(o.layer) ? o.layer : 'auto' };
  return p.dx || p.dy || p.way !== 'auto' || p.hit >= 0 || p.layer !== 'auto' ? p : null;
}
export function cleanAssignment(o) {
  if (!o || typeof o !== 'object') return null;
  const anims = (Array.isArray(o.anims) ? o.anims : []).map(cleanEntry).filter(Boolean).slice(0, 12);
  const out = { anims, pick: o.pick === 'first' ? 'first' : 'random' };
  const fb = (Array.isArray(o.fallback) ? o.fallback : []).filter((n) => NAME.test(n)).slice(0, 6), place = cleanPlace(o.place);
  if (fb.length) out.fallback = fb;
  if (place) out.place = place;
  return anims.length || fb.length || place ? out : null;
}
// Any JSON -> a configuration the game can trust, in a fixed order (so files compare well).
// Throws when it isn't one at all; what it can't use is listed in `problems`.
export function cleanConfig(o, problems = []) {
  if (!o || typeof o !== 'object' || o.format !== FORMAT) throw new Error('This is not an animation configuration');
  if (o.version !== VERSION) throw new Error(`Version ${o.version} of the configuration is not known here (this is ${VERSION})`);
  const table = (t, who) => {
    const out = {};
    for (const id of Object.keys(t || {})) if (!BY_ID.has(id)) problems.push(`${who}: no activity "${id}"`);
    for (const { id, name } of ACTIVITIES) {
      if (!t || t[id] === undefined) continue;
      const a = cleanAssignment(t[id]);
      if (a) out[id] = a;
      if (!a || (Array.isArray(t[id].anims) && t[id].anims.length !== a.anims.length)) problems.push(`${who}: part of ${name} could not be read`);
    }
    return out;
  };
  const cfg = emptyConfig();
  cfg.global = table(o.global, 'All species');
  for (const k of Object.keys(o.species || {}).sort((a, b) => a - b)) {
    if (!(/^\d{1,3}$/.test(k) && +k >= 1 && +k <= 151)) { problems.push(`No species "${k}"`); continue; }
    const t = table(o.species[k], `#${k}`);
    if (Object.keys(t).length) cfg.species[+k] = t;
  }
  return cfg;
}
export const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// ---------------------------------------------------------------- who decides
const slot = (cfg, level, dex, id) => (level === 'species' ? cfg.species[dex] && cfg.species[dex][id] : cfg.global[id]) || null;
export const FALLBACK_IDLE = newEntry({ anim: 'Idle', speed: 0.71, loop: true });  // at the pace the game stands at
// has(name): does this species have that animation? Returns null (nothing assigned by hand) or
//   { level: 'species' | 'global' | 'fallback' | 'idle', from: activity id, entries, pick,
//     missing: [{ level, anim }] }   missing: assigned, but this species has no such animation
export function resolve(cfg, dex, id, has) {
  const missing = [], seen = new Set();
  let assigned = false;
  // from one activity to the one it is like. A loop, not a function that calls itself: the board can't clear such a one away at
  // once, and this runs for every Pokemon in every picture
  for (let which = id, inherited = false; which && !seen.has(which); which = BY_ID.get(which)?.like, inherited = true) {
    seen.add(which);
    const names = [];
    for (const level of ['species', 'global']) {
      const a = slot(cfg, level, dex, which);
      if (!a) continue;
      if (a.anims.length) {
        assigned = true;
        const ok = a.anims.filter((e) => has(e.anim));
        for (const e of a.anims) if (!has(e.anim)) missing.push({ level, anim: e.anim, activity: which });
        if (ok.length) return { level: inherited ? 'fallback' : level, from: which, entries: ok, pick: a.pick, missing };
      }
      if (a.fallback) { assigned = true; names.push(...a.fallback); }
    }
    const fb = names.find(has);
    if (fb) return { level: 'fallback', from: which, entries: [newEntry({ anim: fb })], pick: 'first', missing };
  }
  return assigned ? { level: 'idle', from: id, entries: [FALLBACK_IDLE], pick: 'first', missing } : null;
}
// where it stands at a piece of equipment: the species' own numbers, else the ones for all
export function placeOf(cfg, dex, id) {
  for (const level of ['species', 'global']) { const a = slot(cfg, level, dex, id); if (a && a.place) return a.place; }
  return null;
}

// that place in screen px at item (x, scale s, flip) for a Pokemon standing at ax
export function shiftAt(place, item, ax) {
  if (!place) return [0, 0];
  const side = ax - item.x > 6 ? 1 : ax - item.x < -6 ? -1 : item.flip ? -1 : 1;
  return [place.dx * side * item.s, place.dy * item.s];
}
// 'left' set by hand for a piece standing the other way round means the other side
const TURNED = { left: 'right', right: 'left', upleft: 'upright', upright: 'upleft', downleft: 'downright', downright: 'downleft' };
export const wayAt = (way, flip) => (flip && TURNED[way]) || way;

// ---------------------------------------------------------------- playback
const TICK = 1000 / 60;
// the frames of one repetition, with their times in ms. ticks: the animation's own (1/60 s)
export function strip(e, ticks) {
  const last = ticks.length - 1, from = Math.min(e.from, last), to = e.to < 0 ? last : Math.min(last, Math.max(from, e.to)), ms = [];
  let len = 0;
  for (let i = from; i <= to; i++) { const t = Math.max(1, ticks[i]) * TICK / e.speed; ms.push(t); len += t; }
  return { from, to, ms, len };
}
// where entry e is t ms after it began: { frame, rep, done }. done: every repetition is over
export function frameOf(e, ticks, t) {
  const s = strip(e, ticks), round = s.len + e.pause, total = round * e.reps - e.pause;
  if (t >= total) return { frame: s.to, rep: e.reps - 1, done: true, over: t - total, total };
  t = Math.max(0, t);
  const rep = Math.floor(t / round);
  let k = t - rep * round, i = 0;
  if (k >= s.len) return { frame: s.to, rep, done: false, total };  // the pause: its last frame
  while (i < s.ms.length - 1 && k >= s.ms[i]) { k -= s.ms[i]; i++; }
  return { frame: s.from + i, rep, done: false, total };
}
// One Pokemon doing one activity. at(ms since it began) -> { anim, frame, dir, entry, done }.
// ticksOf(name): that animation's frame times. Time only moves forward (or start again).
export class Play {
  constructor(r, ticksOf, rand = Math.random) { this.r = r; this.ticksOf = ticksOf; this.rand = rand; this.t0 = 0; this.e = this.next(); }
  next() {
    const { entries, pick } = this.r;
    if (pick === 'first' || entries.length < 2) return entries[0];
    const other = entries.filter((x) => x !== this.e);
    return other.length ? other[Math.floor(this.rand() * other.length)] : entries[0];
  }
  at(t) {
    for (let i = 0; ; i++) {
      const e = this.e, f = frameOf(e, this.ticksOf(e.anim), t - this.t0);
      if (!f.done) return { anim: e.anim, frame: f.frame, dir: e.dir, entry: e, done: false };
      if (e.loop) {
        // a round is over: the pause, then the next (looked away for long: just start there)
        const wait = Math.max(e.pause, f.total + e.pause < 1 ? 16 : 0);
        if (f.over < wait) return { anim: e.anim, frame: f.frame, dir: e.dir, entry: e, done: false };
        this.t0 = i > 50 ? t : this.t0 + f.total + wait;
        this.e = this.next();
        if (i > 50) return { anim: this.e.anim, frame: strip(this.e, this.ticksOf(this.e.anim)).from, dir: this.e.dir, entry: this.e, done: false };
        continue;
      }
      if (!e.idle) return { anim: e.anim, frame: f.frame, dir: e.dir, entry: e, done: true };
      const idle = frameOf({ ...FALLBACK_IDLE, reps: 1 }, this.ticksOf('Idle'), 0), span = Math.max(1, idle.total);
      return { anim: 'Idle', frame: frameOf(FALLBACK_IDLE, this.ticksOf('Idle'), f.over % span).frame, dir: e.dir, entry: e, done: true, idling: true };
    }
  }
}
