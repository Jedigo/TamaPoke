// How each species moves and reacts (DESIGN.md §9). Cosmetic only: nothing here changes
// what happens in the game, when it happens, or what it costs. There is no personality
// and nothing is saved: every Pokemon of a species moves the same way.
//
// Two parts:
//   1. MOTION: a few presets and, per species, a preset plus its own overrides. A species
//      is a combination of properties, not one category (Charizard is heavy and winged).
//   2. present(): the game asks for what an action means ("investigate", "celebrate"...),
//      never for an animation. This picks what that species shows: a native sprite
//      animation that fits, else standing (facing what it is doing). Standing still is a
//      fine answer; no movement is made up just because something happened.
//
// The native "Hop" is used in two ways. With lift 1 it is a jump (small, lively species).
// With lift 0 its feet stay on the ground and only the gesture drawn in those frames is
// left: Charizard spreads its wings, Gastly sticks its tongue out, Ekans raises its head,
// Snorlax stretches. Frames are never cut or deformed, only moved up or down as a whole.
import {
  PMD_IDLE, PMD_WALKL, PMD_WALKR, PMD_WALKD, PMD_WALKU, PMD_EAT, PMD_POSE, PMD_HOP, PMD_NOD, PMD_BREATH, PMD_SIT,
} from './sprites.js';

//   speed    walking speed where walking is only for show (strolling in the habitat and pasture)
//   stride   how fast the walking frames play
//   pause    how long it stands between strolls · roam: how readily it strolls
//   gesture  chance that an idle moment shows one of its own gestures
//   move     'walk' | 'hover' | 'fly' | 'slither' | 'crawl' | 'burrow' (how it gets about:
//            one that hovers or flies keeps moving in place when it stands and looks at something)
//   hop      when it uses the Hop animation: 0 never · 1 to celebrate · 2 also when excited or idle
//   lift     how much of the jump's height is shown: 1 a real jump · 0 feet on the ground
//   idleHop  the grounded Hop is one of its idle gestures (a stretch, a flap)
export const PRESETS = {
  // the default: calm, nothing invented. Used for every species nobody has looked at yet.
  steady: { speed: 1, stride: 1, pause: 1, roam: 1, gesture: 0.25, move: 'walk', hop: 0, lift: 0, idleHop: false },
  lively: { speed: 1.25, stride: 1.15, pause: 0.75, roam: 1.25, gesture: 0.4, hop: 2, lift: 1 },   // small and energetic
  heavy: { speed: 0.75, stride: 0.85, pause: 1.35, roam: 0.8, gesture: 0.2, hop: 0 },              // big, deliberate
  lazy: { speed: 0.55, stride: 0.8, pause: 2.2, roam: 0.45, gesture: 0.12, hop: 0 },               // slow, long pauses
  floaty: { speed: 0.9, pause: 0.9, roam: 1.2, move: 'hover', hop: 0 },                            // hovers, drifts about
  serpent: { speed: 0.9, stride: 0.95, move: 'slither', hop: 0 },                                  // no legs to jump with
};

// The species looked at so far (about 25: the ones asked for, odd body types, and the
// ones met first in the game). [preset, overrides]. Everyone else: 'steady'.
export const MOTION = {
  1: ['steady', { gesture: 0.4, hop: 2, lift: 0.5 }],                       // Bulbasaur: nods, sits, small hops
  4: ['steady', { speed: 1.1, gesture: 0.35, hop: 2, lift: 0.7 }],          // Charmander
  6: ['heavy', { speed: 0.85, hop: 2, lift: 0.25, idleHop: true }],         // Charizard: spreads its wings, barely leaves the ground
  7: ['steady', { speed: 1.05, gesture: 0.35, hop: 2, lift: 0.7 }],         // Squirtle
  9: ['heavy', { hop: 1, lift: 0 }],                                        // Blastoise: grounded; a small flex to celebrate
  10: ['steady', { speed: 0.75, stride: 0.9, move: 'crawl' }],              // Caterpie
  11: ['lazy', { speed: 0.4, roam: 0.3, move: 'crawl' }],                   // Metapod: hardly moves
  12: ['floaty', { speed: 1.05, roam: 1.3, move: 'fly', hop: 2, lift: 0.4 }],  // Butterfree: flutters
  13: ['steady', { speed: 0.75, stride: 0.9, move: 'crawl' }],              // Weedle
  16: ['steady', { speed: 1.1, hop: 2, lift: 0.6 }],                        // Pidgey: little flutters
  17: ['steady', { hop: 2, lift: 0.4, idleHop: true }],                     // Pidgeotto: walks, flaps its wings now and then
  19: ['lively', { speed: 1.35 }],                                          // Rattata: scurries
  23: ['serpent', { gesture: 0.4, hop: 2, lift: 0, idleHop: true }],        // Ekans: slithers, raises its head
  25: ['lively', { gesture: 0.45 }],                                        // Pikachu: energetic, hops, nods, poses
  50: ['steady', { speed: 1.1, move: 'burrow', hop: 2, lift: 1 }],          // Diglett: its own hop never leaves the ground
  59: ['steady', { speed: 1.3, stride: 1.1, pause: 0.9, hop: 1, lift: 0.6 }],  // Arcanine: big but quick
  68: ['heavy', { speed: 0.9, hop: 1, lift: 0 }],                           // Machamp
  74: ['heavy', { speed: 0.8, move: 'hover' }],                             // Geodude: floats, heavily
  79: ['lazy', { speed: 0.6, pause: 1.9 }],                                 // Slowpoke
  81: ['floaty', { speed: 0.95 }],                                          // Magnemite
  92: ['floaty', { gesture: 0.35, hop: 2, lift: 0.4, idleHop: true }],      // Gastly: drifts, tongue out
  93: ['floaty', { gesture: 0.3, hop: 2, lift: 0.3, idleHop: true }],       // Haunter
  95: ['serpent', { speed: 0.8, stride: 0.9, pause: 1.3 }],                 // Onix: huge, no jumping
  130: ['serpent', { speed: 0.9, pause: 1.2 }],                             // Gyarados
  131: ['heavy', { speed: 0.7, pause: 1.4 }],                               // Lapras
  133: ['lively', {}],                                                      // Eevee
  143: ['lazy', { hop: 1, lift: 0, idleHop: true }],                        // Snorlax: long pauses, a stretch
};

const cache = new Map();
export function profileOf(dex) {
  let p = cache.get(dex);
  if (!p) { const [preset, own] = MOTION[dex] || ['steady', {}]; p = { ...PRESETS.steady, ...PRESETS[preset], ...own, preset }; cache.set(dex, p); }
  return p;
}

// what the game may ask for
export const MEANINGS = ['idle', 'stand', 'investigate', 'discover', 'greet', 'socialize', 'happy', 'celebrate', 'refuse', 'disappointed',
  'tired', 'rest', 'eat', 'wash', 'gesture'];
const WALK = { left: PMD_WALKL, right: PMD_WALKR, up: PMD_WALKU, down: PMD_WALKD };
export const isWay = (s) => s in WALK;

// the walking sprite for a heading; without up/down sprites, the side ones
export function walkAct(m, way, dx = 0) {
  if (m.has(WALK[way])) return WALK[way];
  const side = way === 'left' || dx < 0 ? PMD_WALKL : PMD_WALKR;
  return m.has(side) ? side : PMD_IDLE;
}
// Standing and looking one way. Toward the camera that is the idle animation. Any other
// way there is no idle sprite: a walking frame held still (one that hovers or flies keeps
// moving in place). Without that sprite: the idle animation.
export function stand(G, m, way, now = 0) {
  const act = way && way !== 'down' ? WALK[way] : undefined;
  if (act === undefined || !m.has(act)) return { act: PMD_IDLE, t: now, loop: true };
  return G.move === 'hover' || G.move === 'fly' ? { act, t: now * G.stride, loop: true } : { act, frame: 0 };
}
const lenOf = (m, act) => (m.has(act) ? m.acts[act].total : 0);
// a native animation played once from its start; null when it is over (or missing)
const once = (m, act, t, extra) => (m.has(act) && t >= 0 && t < m.acts[act].total ? { act, t, loop: false, ...extra } : null);

// the gestures a species can show in an idle moment (native animations it has)
export function gesturesOf(dex, m, sad = false) {
  const G = profileOf(dex);
  if (sad) return [PMD_SIT, PMD_BREATH].filter((a) => m.has(a));   // low: it sits down or sighs, nothing cheerful
  const list = [PMD_NOD, PMD_BREATH, PMD_SIT, PMD_POSE].filter((a) => m.has(a));
  if ((G.hop >= 2 || G.idleHop) && m.has(PMD_HOP)) list.push(PMD_HOP);
  return list;
}
// how long a gesture is shown: once through; sitting down stays seated for a while
export const gestureMs = (m, act, hold = 3000) => lenOf(m, act) + (act === PMD_SIT ? hold : 0);

// What `dex` shows for a meaning. m: its sprites ({ has(act), acts[act].total }).
//   t    ms since this action began (never wrapped: an animation is played, not looped)
//   o    { way: which way it faces · now: clock for animations that just run · turn: 0|1 of a
//          pair (they take turns) · total: how long the action lasts · n: how many times
//          it happened in a row · pick: 0..1 chosen once per idle gesture · toward: -1|1 }
// Returns { act, t, loop, frame?, lift?, dx?, dy?, done? }: the sprite action, where in it,
// how much of a hop's height to show, and a small shift of the whole sprite.
export function present(dex, m, meaning, t = 0, o = {}) {
  const G = profileOf(dex), now = o.now ?? t, st = () => ({ ...stand(G, m, o.way, now), done: true });
  const hop = (at = 0, min = 2) => (G.hop >= min ? once(m, PMD_HOP, t - at, { lift: G.lift }) : null);
  switch (meaning) {
    case 'left': case 'right': case 'up': case 'down':
      return { act: walkAct(m, meaning, o.dx), t: now * G.stride, loop: true };
    case 'idle': return { act: PMD_IDLE, t: now, loop: true };
    case 'stand': case 'discover': case 'greet': case 'refuse': return st();
    // it looks at the thing. Facing the camera a nod reads as peering at it.
    case 'investigate': return ((!o.way || o.way === 'down') && once(m, PMD_NOD, t)) || st();
    case 'disappointed': return once(m, PMD_BREATH, t) || st();
    case 'socialize': {
      // the two take turns, each with a pause after its own: a hop for the lively, a pose or
      // a nod for those that have one, else it just stays close (a small lean toward the other)
      const cycle = 1500 + 600 * G.pause, k = (t - (o.turn ? cycle / 2 : 0)), at = Math.floor(k / cycle) * cycle, into = k - at;
      const act = G.hop >= 2 && m.has(PMD_HOP) ? PMD_HOP : m.has(PMD_POSE) ? PMD_POSE : m.has(PMD_NOD) ? PMD_NOD : -1;
      if (k < 0) return st();
      if (act >= 0) {
        const fits = !o.total || (o.turn ? cycle / 2 : 0) + at + lenOf(m, act) <= o.total;  // never started if it can't finish
        return (fits && once(m, act, into, act === PMD_HOP ? { lift: G.lift } : null)) || st();
      }
      return { ...st(), dx: into < 600 ? (o.toward || 0) * 3 * Math.sin((into / 600) * Math.PI) : 0 };
    }
    // pleased with something (a toy, a stroke): lively ones hop every other time, others
    // pose if they can; the rest show it with their face only
    case 'happy': return ((o.n | 0) % 2 === 0 && hop()) || once(m, PMD_POSE, t) || st();
    case 'celebrate': return once(m, PMD_POSE, t) || hop(0, 1) || st();
    case 'tired': return m.has(PMD_SIT) ? { act: PMD_SIT, t, loop: false } : once(m, PMD_BREATH, t) || st();
    case 'rest': return m.has(PMD_SIT) ? { act: PMD_SIT, t, loop: false } : st();
    // eating: its own eating animation, or it just dips its head a pixel at every bite
    case 'eat': return m.has(PMD_EAT) ? { act: PMD_EAT, t: now, loop: true } : { act: PMD_IDLE, t: now, loop: true, dy: Math.sin((now * Math.PI) / 420) ** 2 > 0.75 ? 1 : 0 };
    // washing: it stands in the water and shakes itself a little now and then
    case 'wash': { const k = t % 1300; return { act: PMD_IDLE, t: now, loop: true, dx: k < 420 ? Math.round(1.5 * Math.sin((k / 70) * Math.PI)) : 0 }; }
    case 'gesture': {
      // asked for at about every other pause: how often it really shows one is the species' own
      if (!o.sure && ((o.pick || 0) * 7.919) % 1 >= G.gesture * 2) return st();
      const list = gesturesOf(dex, m, !!o.sad), act = list.length ? list[Math.min(list.length - 1, Math.floor((o.pick || 0) * list.length))] : -1;
      if (act === PMD_SIT) return { act, t, loop: false };
      return (act >= 0 && once(m, act, t, act === PMD_HOP ? { lift: G.lift } : null)) || st();
    }
    default: throw new Error(`no such meaning: ${meaning}`);
  }
}
// how high (in sprite pixels) the animation shown is off the ground right now; for tests and measurements
export function riseOf(m, pres) {
  const a = m.acts[pres.act];
  if (!a || !a.rise || pres.frame !== undefined) return 0;
  const f = frameIndex(a, pres.t, pres.loop);
  return a.rise[f] * (pres.lift ?? 1);
}
function frameIndex(a, t, loop) {
  if (!loop && t >= a.total) return a.ms.length - 1;
  t %= a.total;
  let i = 0;
  while (i < a.ms.length - 1 && t >= a.ms[i]) { t -= a.ms[i]; i++; }
  return i;
}
