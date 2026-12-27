// What a Pokemon shows instead of words (DESIGN.md §8): an emotion portrait with a small
// symbol, in a bubble, now and then. Pure logic, no drawing and no storage:
//   - which face and symbol a situation means (EXPR), with the fallback for species that
//     lack the emotion (faces.js),
//   - which bubbles may be on screen right now (Expressions): normally one portrait, two
//     when two Pokemon do something together; the rest waits or shrinks to a symbol,
//   - where a bubble goes on the round screen (placeBubble).
// Nothing here is gameplay and nothing is saved. Pokemon express themselves; facts are
// told by the game's own text (toasts, cards), which this file never touches.
import { resolveFace } from './faces.js';

// sizes in screen px (466 wide), times in ms: all provisional, for playtesting
export const BUBBLE = { face: 48, symbol: 28, tail: 8, pop: 150, fade: 280 };
export const FEEL = {
  check: 3000,                // how often a Pokemon is asked what it feels
  needCool: 60000,            // the same need is not shown again for this long
  gap: 25000,                 // between two bubbles a Pokemon starts by itself
  content: [50000, 110000],   // a content Pokemon shows it this often
  contentAbove: 50,           // ...if every need is at least this
  low: 25,                    // a need below this is "unmet"
};

// situation -> emotion (a real portrait name), symbol, bubble.
//   sym    on the corner of the portrait (null: the face says it by itself)
//   alone  the symbol used when the face can't say it (Normal fallback, or no portrait)
//   style  'thought' = a need · 'speech' = a reaction
//   rank   who gets the screen: 0 by itself · 1 needs · 2 between Pokemon · 3 an answer to
//          the player or a discovery · 4 joining
const T = 'thought', S = 'speech';
export const EXPR = {
  hungry: { face: 'Worried', sym: 'food', style: T, ms: 3600, rank: 1, need: true },
  dirty: { face: 'Worried', sym: 'bath', style: T, ms: 3600, rank: 1, need: true },
  tired: { face: 'Sigh', sym: 'zz', style: T, ms: 3600, rank: 1, need: true },
  bored: { face: 'Sad', sym: 'toy', style: T, ms: 3600, rank: 1, need: true },
  evolve: { face: 'Inspired', sym: 'bang', style: T, ms: 3600, rank: 1, need: true },
  petted: { face: 'Joyous', sym: 'heart', style: S, ms: 2000, rank: 3 },
  liked: { face: 'Happy', sym: 'heart', style: S, ms: 2000, rank: 3 },       // petted again
  played: { face: 'Joyous', sym: 'heart', style: S, ms: 2200, rank: 3 },
  discover: { face: 'Surprised', sym: 'bang', style: S, ms: 2000, rank: 3 },
  investigate: { face: 'Normal', sym: 'ask', style: S, ms: 1800, rank: 0 },
  nothing: { face: 'Sigh', sym: null, alone: 'dots', style: S, ms: 1800, rank: 1 },
  friendly: { face: 'Happy', sym: 'heart', style: S, ms: 2400, rank: 2 },
  curious: { face: 'Normal', sym: 'ask', style: S, ms: 2400, rank: 2 },
  territorial: { face: 'Angry', sym: 'warn', style: S, ms: 2200, rank: 2 },
  greet: { face: 'Happy', sym: 'note', style: S, ms: 2400, rank: 2 },
  social: { face: 'Joyous', sym: 'heart', style: S, ms: 2600, rank: 2 },
  fed: { face: 'Joyous', sym: 'heart', style: S, ms: 2400, rank: 3 },
  wantsJoin: { face: 'Joyous', sym: 'heart', style: S, ms: 3000, rank: 3 },
  joined: { face: 'Joyous', sym: 'heart', style: S, ms: 3000, rank: 4 },
  hurt: { face: 'Pain', sym: null, alone: 'hurt', style: S, ms: 2000, rank: 3 },
  fainted: { face: 'Dizzy', sym: null, alone: 'dizzy', style: S, ms: 2400, rank: 3 },
  content: { face: 'Happy', sym: null, alone: 'note', style: S, ms: 2200, rank: 0 },
  // what is on its mind, by its personality (nature.js): never a need, always a pleased or shy face
  wantsPlay: { face: 'Joyous', sym: 'toy', style: S, ms: 2400, rank: 0 },
  dreamy: { face: 'Happy', sym: 'zz', style: S, ms: 2600, rank: 0 },
  foodie: { face: 'Happy', sym: 'food', style: S, ms: 2600, rank: 0 },
  cuddle: { face: 'Joyous', sym: 'heart', style: S, ms: 2200, rank: 0 },
  bashful: { face: 'Surprised', sym: 'dots', style: S, ms: 2200, rank: 0 },
  bestie: { face: 'Joyous', sym: 'heart', style: S, ms: 3400, rank: 2 },       // two best friends, both at once
  peek: { face: 'Happy', sym: 'blush', style: S, ms: 2400, rank: 0 },          // a shy one that trusts the player
  proud: { face: 'Determined', sym: 'star', alone: 'star', style: S, ms: 2400, rank: 0 },
  ack: { face: 'Normal', sym: 'bang', style: S, ms: 900, rank: 0 },          // "going there": always just the symbol
  trained: { face: 'Determined', sym: null, alone: 'bang', style: S, ms: 2200, rank: 2 },  // a session on training equipment done
};
export const SYMBOLS = ['food', 'bath', 'zz', 'toy', 'heart', 'bang', 'ask', 'warn', 'note', 'dots', 'hurt', 'dizzy', 'star', 'blush'];

// What is drawn for a situation: { face: 'Worried' | null, sym: 'food' | null, style, how }
// faceOk false = its portraits could not be loaded: the symbol alone.
export function lookOf(dex, shiny, kind, faceOk = true) {
  const e = EXPR[kind], r = faceOk ? resolveFace(dex, shiny, e.face) : { face: null, how: 'none' };
  const says = r.how === 'exact' || r.how === 'alt';
  return { face: r.face, sym: says ? e.sym : e.sym || e.alone, style: e.style, how: r.how };
}

// the unmet needs of a pet, the worst first, then that it could evolve. dirtyAt: when it asks for a bath
export function needsOf(p, dirtyAt = FEEL.low) {
  const n = [['hungry', p.fullness], ['dirty', p.hygiene], ['tired', p.energy], ['bored', p.joy]]
    .filter(([k, v]) => v < (k === 'dirty' ? dirtyAt : FEEL.low)).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  if (p.wantEvolveButton && p.wantEvolveButton()) n.push('evolve');
  return n;
}

export class Expressions {
  constructor(rand = Math.random) { this.rand = rand; this.list = []; this.cool = new Map(); this.feelAt = new Map(); }
  clear() { this.list = []; }
  prune(now) { this.list = this.list.filter((x) => now < x.until); }
  of(who, now) { return this.list.find((x) => x.who === who && now < x.until) || null; }
  active(now) { this.prune(now); return this.list; }
  ready(who, kind, now) { return now >= (this.cool.get(`${who}:${kind}`) || 0); }

  // Show `kind` for `who` (any key: 'p12', 'w:a3'). Returns the entry, or null if it may
  // not show now. o: { small: only ever the symbol · with: the other one of a pair (their
  // two portraits may show together) · ms · cool: ms before the same one shows again }
  show(who, kind, now, o = {}) {
    const e = EXPR[kind];
    if (!e) throw new Error(`no such expression: ${kind}`);
    this.prune(now);
    if (!this.ready(who, kind, now)) return null;
    const mine = this.list.find((x) => x.who === who);
    if (mine && mine.kind === kind && !mine.cut) return mine;       // already showing it
    if (mine && !mine.cut && e.rank < mine.rank) return null;       // it is showing something that matters more
    let small = !!o.small || kind === 'ack';
    if (!small) {
      // other portraits on screen (not the one fading out, not our partner's)
      const others = this.list.filter((x) => !x.small && !x.cut && x.who !== who);
      const paired = (x) => !!o.with && (x.who === o.with || x.with === who);
      const strangers = others.filter((x) => !paired(x));
      if (strangers.length || others.length > 1) {
        const top = Math.max(...others.map((x) => x.rank));
        if (e.rank > top) { for (const x of others) { x.cut = true; x.until = Math.min(x.until, now + BUBBLE.fade); } }  // it matters more: they make room
        else if (e.need || e.rank === 0) return null;                // waits for its turn (no cooldown used)
        else small = true;                                           // a second reaction: the symbol only
      }
    }
    if (mine) this.list.splice(this.list.indexOf(mine), 1);
    const entry = { who, kind, with: o.with || null, small, style: e.style, rank: e.rank, t0: now, until: now + (o.ms || e.ms) };
    this.list.push(entry);
    const cool = o.cool ?? (e.need ? FEEL.needCool : 0);
    if (cool) this.cool.set(`${who}:${kind}`, now + cool);
    return entry;
  }

  // What a pet shows by itself. Called often; answers rarely: an unmet need (each at most
  // once a minute, and never two bubbles within `gap`), or, when it is fine, now and then
  // that it is content. Returns the entry shown, or null.
  feel(who, p, now, o = {}) {
    const f = this.feelAt.get(who) || { check: 0, next: now + 2500, happy: now + this.between(FEEL.content) * 0.5 };
    this.feelAt.set(who, f);
    if (now < f.check || now < f.next) return null;
    f.check = now + FEEL.check;
    if (p.isEgg() || p.sleeping) return null;
    const needs = needsOf(p, o.dirtyAt);
    let kind = needs.find((k) => this.ready(who, k, now));
    if (!kind && !needs.length && Math.min(p.fullness, p.hygiene, p.energy, p.joy) >= FEEL.contentAbove && now >= f.happy) {
      kind = this.rand() < 0.7 ? (o.mind && this.rand() < 0.6 ? o.mind : 'content') : 'investigate';
    }
    if (!kind) return null;
    const entry = this.show(who, kind, now, o);
    if (!entry) return null;
    f.next = now + FEEL.gap;
    if (!EXPR[kind].need) f.happy = now + this.between(FEEL.content);
    return entry;
  }
  between([lo, hi]) { return lo + this.rand() * (hi - lo); }
}

// how a bubble looks at a moment of its life: it pops in and fades out
export function bubblePhase(entry, now) {
  const t = now - entry.t0, left = entry.until - now;
  const k = Math.min(1, t / BUBBLE.pop), scale = k < 1 ? 0.55 + 0.53 * k - 0.08 * Math.max(0, (k - 0.7) / 0.3) : 1;
  return { scale: k < 1 ? scale : 1, alpha: Math.max(0, Math.min(1, left / BUBBLE.fade)) };
}

// ---- where a bubble goes
// body: { x, top, bottom, w } the Pokemon (x = middle, top = over its head, bottom = feet)
// size: the bubble's side · blocked: [{x, y, w, h}] interface parts and other bubbles
// Above the head if it fits on the round screen and covers nothing; else beside it (the
// side toward the middle of the screen first); else above, pushed back onto the screen.
// Returns { x, y, side: 'above'|'left'|'right' } (x, y = the bubble's top-left corner).
const R = 233;
export function fitsScreen(x, y, size, margin = 5) {
  const r = R - margin;
  return [[x, y], [x + size, y], [x, y + size], [x + size, y + size]].every(([cx, cy]) => Math.hypot(cx - R, cy - R) <= r);
}
const hits = (x, y, size, b) => x < b.x + b.w && x + size > b.x && y < b.y + b.h && y + size > b.y;
// may a bubble be here: on the screen and on top of nothing that is blocked
export const bubbleFree = (x, y, size, blocked = []) => fitsScreen(x, y, size) && !blocked.some((b) => hits(x, y, size, b));
export function placeBubble(body, size, blocked = []) {
  const tail = BUBBLE.tail, free = (c) => bubbleFree(c.x, c.y, size, blocked);
  const above = { x: body.x - size / 2, y: body.top - tail - size, side: 'above' };
  // a little to the side still counts as "above": the tail leans
  const nudged = [-14, 14, -28, 28].map((d) => ({ ...above, x: above.x + d }));
  // beside it: level with its head, or lower when something is in the way up there
  const ys = [Math.max(body.top, Math.min(body.bottom - size, body.top + (body.bottom - body.top) * 0.25 - size / 2 + 6)), body.bottom - size, body.bottom - size / 2];
  const right = ys.map((y) => ({ x: body.x + body.w / 2 + tail, y, side: 'right' })), left = ys.map((y) => ({ x: body.x - body.w / 2 - tail - size, y, side: 'left' }));
  const sides = body.x <= R ? [right, left] : [left, right];
  const beside = ys.flatMap((_, i) => [sides[0][i], sides[1][i]]);
  // or higher up, over whatever sits right above its head (a name tag)
  const raised = [30, 56].map((d) => ({ ...above, y: above.y - d }));
  for (const c of [above, ...nudged, ...beside, ...raised]) if (free(c)) return c;
  // nothing is free: above, pulled toward the middle until it is on the screen
  const c = { ...above };
  for (let i = 0; i < 60 && !fitsScreen(c.x, c.y, size); i++) { c.x += Math.sign(R - (c.x + size / 2)) * 3; c.y += Math.sign(R - (c.y + size / 2)) * 3; }
  return c;
}
