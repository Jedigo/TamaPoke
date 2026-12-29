// The scenes of a Pokemon joining (DESIGN.md §8c): a capture after a won fight, and a wild
// friend joining peacefully. Presentation only. By the time a scene starts, the Pokemon is
// already in the pasture and saved (game.recruit / game.recruitGuest): a scene changes
// nothing, and skipping it, tapping through it or closing the app in the middle of it
// changes nothing either. Pure logic, no drawing: main.js draws what the clock says.
//
// A scene is a list of marks (ms from its start). cues() says once which marks were passed,
// so sounds and toasts happen once; skip() jumps ahead, and the marks jumped over stay quiet
// except the one it lands on.

// Battle capture: about 4 s to the card (the approved storyboard, brief §14).
export const CAPTURE = {
  dim: 0,          // the battle is over: no HP or charge bars; the place darkens around it
  throw: 250,      // a ball flies from the companion in an arc
  flash: 780,      // it opens: a flash, the Pokemon turns into a white silhouette...
  pulled: 1150,    // ...which is drawn into the ball
  land: 1480,      // the ball falls and lands, with a little bounce
  shake1: 1750, shake2: 2250, shake3: 2750,
  click: 3250,     // caught: a click, stars
  jingle: 3420,    // a short jingle; the companion celebrates in its own way
  card: 4000,      // its portrait and what happened
};
export const SHAKE_MS = 360;  // one wobble of the ball

// Peaceful joining on an expedition: about 3 s (brief §15). No ball: the two come together,
// show what they feel, celebrate each in its own way, and the new friend heads for the pasture.
export const BEFRIEND = {
  meet: 0,         // they walk up to each other (a short way at most)
  together: 650,   // face to face: both portraits, hearts, a celebration each
  notice: 1150,    // the fact: "X joined! It is in the pasture."
  leave: 2250,     // the new friend walks off toward the edge and fades
  end: 3200,
};
export const MEET_GAP = 44;   // how far apart they stand (screen px between their feet)
export const MEET_REACH = 60; // neither walks farther than this to meet the other

// The wild friend that followed a tired companion home (brief §15): it appears beside the
// companion, the existing yes/no card follows, then a short celebration or a quiet goodbye.
export const GUEST = {
  arrive: 0,       // it is there beside the companion, both pleased
  ask: 1500,       // the card (YES, JOIN US / NOT NOW)
};
export const GUEST_YES = { together: 0, notice: 500, leave: 1900, end: 2900 };
export const GUEST_NO = { leave: 0, end: 1300 };

export class Scene {
  // marks: one of the tables above; t0: when it starts (ms, same clock as now)
  constructor(marks, t0) {
    this.marks = marks; this.t0 = t0; this.fired = new Set();
    this.endAt = Math.max(...Object.values(marks));
  }
  at(now) { return Math.max(0, now - this.t0); }
  // 0..1 through [from, to] (ms marks or names)
  part(now, from, to) {
    const a = typeof from === 'string' ? this.marks[from] : from, b = typeof to === 'string' ? this.marks[to] : to;
    return Math.max(0, Math.min(1, (this.at(now) - a) / (b - a)));
  }
  passed(now, mark) { return this.at(now) >= this.marks[mark]; }
  done(now) { return this.at(now) >= this.endAt; }
  // the marks passed since the last call, in order, each once
  cues(now) {
    const t = this.at(now), out = [];
    for (const [k, v] of Object.entries(this.marks).sort((a, b) => a[1] - b[1])) if (v <= t && !this.fired.has(k)) { this.fired.add(k); out.push(k); }
    return out;
  }
  // Jump ahead to `mark` (never back). The marks jumped over are not cued; the one landed on is.
  skip(now, mark) {
    const to = this.marks[mark];
    if (this.at(now) >= to) return false;
    for (const [k, v] of Object.entries(this.marks)) if (v < to) this.fired.add(k);
    this.t0 = now - to;
    return true;
  }
}

// A tap during a capture: to the click if the ball is still on its way or shaking, then to
// the card. On the card a tap closes it (false: the scene has nothing left to skip).
export function captureTap(s, now) {
  if (!s.passed(now, 'click')) return s.skip(now, 'click');
  if (!s.passed(now, 'card')) return s.skip(now, 'card');
  return false;
}

// Where the two stand to meet: they come toward each other, each at most MEET_REACH, and
// stop MEET_GAP apart side by side (same height as the companion's feet if it can stand there).
// walkable(x, y) says where one can stand. Returns { a: {x, y}, b: {x, y} }.
export function meetSpots(a, b, walkable = () => true) {
  const side = b.x >= a.x ? 1 : -1;  // b is on this side of a
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d <= MEET_GAP + 6 && Math.abs(b.y - a.y) < 16) return { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y } };
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const clampTo = (from, to) => { const dx = to.x - from.x, dy = to.y - from.y, l = Math.hypot(dx, dy); return l <= MEET_REACH ? to : { x: from.x + (dx / l) * MEET_REACH, y: from.y + (dy / l) * MEET_REACH }; };
  let pa = clampTo(a, { x: mid.x - (side * MEET_GAP) / 2, y: mid.y }), pb = clampTo(b, { x: mid.x + (side * MEET_GAP) / 2, y: mid.y });
  if (!walkable(pa.x, pa.y)) pa = { x: a.x, y: a.y };
  if (!walkable(pb.x, pb.y)) pb = { x: b.x, y: b.y };
  return { a: pa, b: pb };
}
// which way something at `from` walks to reach `to`
export function wayTo(from, to, was = 'down') {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.hypot(dx, dy) < 1) return was;
  return Math.abs(dx) >= Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}
// where a new friend leaves for the pasture: off the nearer side of the round screen
export function exitPoint(x, y, cx = 233) {
  const side = x < cx ? -1 : 1;
  return { x: cx + side * 260, y };
}
