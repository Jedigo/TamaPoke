// The game's side of the animations assigned by hand (anims.js): holds the configuration,
// fetches the native sprites of the species that need them, and says for one Pokemon doing one
// activity which frame to draw. With an empty configuration it answers null at once and nothing
// is fetched: the game looks exactly as without this file.
import { cleanConfig, emptyConfig, resolve, placeOf, strip, Play } from './anims.js';
import { NativeSet } from './native.js';

// what a pose means (motion.js) -> the activity it is, unless the pose says it itself (`what`)
const OF = {
  left: 'walk', right: 'walk', up: 'walk', down: 'walk', idle: 'idle', stand: 'look', investigate: 'investigate', discover: 'look', greet: 'greet',
  socialize: 'social', happy: 'happy', celebrate: 'celebrate', refuse: 'refuse', disappointed: 'sad', tired: 'tired', rest: 'tired', eat: 'eat',
  wash: 'bath', gesture: 'idle', warn: 'trip.warn', wake: 'wake', doze: 'sleep', exercise: 'gear.mat',
};
export const whatOf = (pose) => (pose ? pose.what || OF[pose.act] : 'idle');

export class Hands {
  constructor(fetchSet = NativeSet.fetch, rand = Math.random) {
    this.cfg = emptyConfig(); this.fetchSet = fetchSet; this.rand = rand;
    this.sets = new Map();     // "25" / "25s" -> NativeSet | { wait } | { failed: when }
    this.any = false;
    this.playing = new WeakMap();  // who (any object that stays the same) -> { key, t0, last, play, r }
  }
  use(cfg) { this.cfg = cfg; this.any = Object.keys(cfg.global).length + Object.keys(cfg.species).length > 0; this.playing = new WeakMap(); }
  // the published configuration; anything wrong with it means none
  async load(url = 'anims.json') {
    try { const r = await fetch(url); if (r.ok) this.use(cleanConfig(await r.json())); } catch { /* offline, or not readable: the game's own choices */ }
  }
  place(dex, what) { return this.any ? placeOf(this.cfg, dex, what) : null; }
  assigned(dex, what) { return this.any && !!resolve(this.cfg, dex, what, () => true); }
  // the jump over a bar of the obstacle course, its own Hop as drawn, u (0..1) of the way through.
  // null: something was chosen by hand for the course itself (that is shown), or it isn't here yet
  jump(dex, shiny, u, now) {
    const set = this.set(dex, shiny, now);  // asked for before the first bar, so it is there in time
    if (set && set.has('Hop')) set.sheet('Hop');  // the picture too
    if (!(u >= 0) || !set || !set.has('Hop') || (this.any && resolve(this.cfg, dex, 'gear.course', set.has)?.from === 'gear.course')) return null;
    const ticks = set.ticks('Hop'); let at = u * ticks.reduce((n, t) => n + t, 0), frame = 0;
    while (frame < ticks.length - 1 && at >= ticks[frame]) at -= ticks[frame++];
    return { set, anim: 'Hop', frame };
  }
  set(dex, shiny, now) {
    const key = `${dex}${shiny ? 's' : ''}`, s = this.sets.get(key);
    if (s instanceof NativeSet || (s && s.anims)) return s;
    if (!s || (s.failed !== undefined && now - s.failed > 30000)) {
      this.sets.set(key, { wait: true });
      this.fetchSet(dex, shiny).then((n) => this.sets.set(key, n), () => this.sets.set(key, { failed: now }));
    }
    return null;
  }
  // who: the object it belongs to · what: activity id · now: any clock that only goes on
  // o: { dir: 0-7 the way it faces, again: changes when the activity starts over (the next blow),
  //      hold: stay on the last frame whatever the assignment says (it fainted), end: that frame now }
  // null: nothing assigned (or its sprites aren't here yet): draw as the game would.
  get(who, dex, shiny, what, now, o = {}) {
    if (!this.any || !this.assigned(dex, what)) return null;
    const set = this.set(dex, shiny, now);
    if (!set) return null;
    const key = `${dex}:${what}`, was = this.playing.get(who);
    if (o.end) {  // how it ended, held still
      const r = resolve(this.cfg, dex, what, set.has), e = was && was.key === key ? was.play.e : r.entries[0];
      return { set, anim: e.anim, frame: strip(e, set.ticks(e.anim)).to, dir: e.dir >= 0 ? e.dir : o.dir || 0, shift: 1, level: r.level, done: true };
    }
    let p = was;
    const goesOn = was && was.key === key && now >= was.last && now - was.last < 1000;
    if (!goesOn || (was.again !== o.again && !was.play.e.loop)) {
      const r = goesOn ? was.r : resolve(this.cfg, dex, what, set.has);
      p = { key, r, t0: now, play: new Play(r, set.ticks, this.rand) };
      if (goesOn && r.entries.length > 1 && r.pick === 'random') { p.play.e = was.play.e; p.play.e = p.play.next(); }
      this.playing.set(who, p);
    }
    p.last = now; p.again = o.again;
    const f = p.play.at(now - p.t0), last = f.idling && o.hold;
    const anim = last ? f.entry.anim : f.anim, frame = last ? strip(f.entry, set.ticks(anim)).to : f.frame;
    return { set, anim, frame, dir: f.dir >= 0 ? f.dir : o.dir || 0, shift: f.entry.shift / 100, level: p.r.level, done: f.done };
  }
}
