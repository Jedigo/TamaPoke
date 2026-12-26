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
  PMD_WALKDR, PMD_WALKUR, PMD_WALKUL, PMD_WALKDL, PMD_IDLEDR, PMD_IDLER, PMD_IDLEUR, PMD_IDLEU, PMD_IDLEUL, PMD_IDLEL, PMD_IDLEDL,
  PMD_CHARGE, PMD_ROTATE, PMD_WAKE, PMD_LAYING, PMD_HOVER, PMD_FLAP, PMD_WITHDRAW, PMD_REARUP, PMD_TWIRL, PMD_DANCE,
  PMD_LICK, PMD_TAILWHIP, PMD_SHAKE, PMD_ATTACK, PMD_SLEEP,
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

// Every species (slice 6, 2026-12-14). [preset, overrides]. The first 27 set were looked at
// one by one and approved; the others were set from their body type and the sprites they
// have, conservatively: most have no gestures of their own besides the Hop, and an
// unreviewed Hop is only ever a small jump to celebrate (hop 1), never a pose with the feet
// on the ground. Heavy, huge, serpent-like and lazy bodies never jump.
export const MOTION = {
  1: ['steady', { gesture: 0.4, hop: 2, lift: 0.5 }],                       // Bulbasaur: nods, sits, small hops
  2: ['steady', { hop: 1, lift: 0.5 }],                                       // Ivysaur
  3: ['heavy', { speed: 0.7 }],                                               // Venusaur: a big plant on its back, no jumping
  4: ['steady', { speed: 1.1, gesture: 0.35, hop: 2, lift: 0.7 }],          // Charmander
  5: ['steady', { speed: 1.1, gesture: 0.3, hop: 1, lift: 0.6 }],             // Charmeleon
  6: ['heavy', { speed: 0.85, hop: 2, lift: 0.25, idleHop: true }],         // Charizard: spreads its wings, barely leaves the ground
  7: ['steady', { speed: 1.05, gesture: 0.35, hop: 2, lift: 0.7 }],         // Squirtle
  8: ['steady', { hop: 1, lift: 0.6 }],                                       // Wartortle
  9: ['heavy', { hop: 1, lift: 0 }],                                        // Blastoise: grounded; a small flex to celebrate
  10: ['steady', { speed: 0.75, stride: 0.9, move: 'crawl' }],              // Caterpie
  11: ['lazy', { speed: 0.4, roam: 0.3, move: 'crawl' }],                   // Metapod: hardly moves
  12: ['floaty', { speed: 1.05, roam: 1.3, move: 'fly', hop: 2, lift: 0.4 }],  // Butterfree: flutters
  13: ['steady', { speed: 0.75, stride: 0.9, move: 'crawl' }],              // Weedle
  14: ['lazy', { speed: 0.4, roam: 0.3, move: 'crawl' }],                     // Kakuna: hardly moves
  15: ['floaty', { speed: 1.15, roam: 1.3, move: 'fly', hop: 1, lift: 0.4 }], // Beedrill: buzzes about
  16: ['steady', { speed: 1.1, hop: 2, lift: 0.6 }],                        // Pidgey: little flutters
  17: ['steady', { hop: 2, lift: 0.4, idleHop: true }],                     // Pidgeotto: walks, flaps its wings now and then
  18: ['steady', { speed: 1.1, hop: 1, lift: 0.4 }],           // Pidgeot: like Pidgeotto, bigger
  19: ['lively', { speed: 1.35 }],                                          // Rattata: scurries
  20: ['lively', { speed: 1.2, hop: 1 }],                                     // Raticate
  21: ['lively', { speed: 1.15, hop: 1, lift: 0.6 }],                         // Spearow: quick, a hop to celebrate
  22: ['steady', { speed: 1.1, hop: 1, lift: 0.3 }],                          // Fearow: big bird, walks
  23: ['serpent', { gesture: 0.4, hop: 2, lift: 0, idleHop: true }],        // Ekans: slithers, raises its head
  24: ['serpent', { speed: 0.85 }],                                           // Arbok
  25: ['lively', { gesture: 0.45 }],                                        // Pikachu: energetic, hops, nods, poses
  26: ['steady', { speed: 1.15, gesture: 0.4, hop: 2, lift: 0.6 }],           // Raichu: like Pikachu, a little heavier
  27: ['steady', { gesture: 0.35, hop: 1, lift: 0.6 }],                       // Sandshrew
  28: ['steady', { gesture: 0.3, hop: 1, lift: 0.4 }],                        // Sandslash
  29: ['lively', {}],                                                         // Nidoran (f)
  30: ['steady', { hop: 1, lift: 0.6 }],                                      // Nidorina
  31: ['heavy', {}],                                                          // Nidoqueen
  32: ['lively', {}],                                                         // Nidoran (m)
  33: ['steady', { speed: 1.1, hop: 1, lift: 0.6 }],                          // Nidorino
  34: ['heavy', { speed: 0.85 }],                                             // Nidoking
  35: ['lively', { speed: 1.05, gesture: 0.35 }],                             // Clefairy: bouncy
  36: ['steady', { hop: 1, lift: 0.5 }],                                      // Clefable
  37: ['steady', { speed: 1.1, gesture: 0.4, hop: 2, lift: 0.6 }],            // Vulpix
  38: ['steady', { speed: 1.15, gesture: 0.35, hop: 1, lift: 0.4 }],          // Ninetales: graceful
  39: ['lively', { speed: 1, gesture: 0.4 }],                                 // Jigglypuff: round and bouncy
  40: ['steady', { speed: 0.9, hop: 1, lift: 0.5 }],                          // Wigglytuff
  41: ['floaty', { speed: 1.2, roam: 1.3, move: 'fly' }],                     // Zubat: always flapping, never lands
  42: ['floaty', { speed: 1.1, roam: 1.2, move: 'fly' }],                     // Golbat
  43: ['steady', { speed: 0.9, hop: 2, lift: 0.6 }],                          // Oddish: little hops
  44: ['lazy', { speed: 0.7, pause: 1.6 }],                                   // Gloom: droopy
  45: ['heavy', { speed: 0.8 }],                                              // Vileplume: a heavy flower on its head
  46: ['steady', { speed: 0.8, stride: 0.9, move: 'crawl' }],                 // Paras
  47: ['heavy', { speed: 0.75, move: 'crawl' }],                              // Parasect
  48: ['steady', { gesture: 0.35, hop: 1, lift: 0.6 }],                       // Venonat
  49: ['floaty', { speed: 1.05, roam: 1.25, move: 'fly', hop: 1, lift: 0.4 }],// Venomoth: flutters
  50: ['steady', { speed: 1.1, move: 'burrow', hop: 2, lift: 1 }],          // Diglett: its own hop never leaves the ground
  51: ['steady', { speed: 1.05, move: 'burrow', hop: 2, lift: 1 }],           // Dugtrio: like Diglett
  52: ['lively', { gesture: 0.4 }],                                           // Meowth: quick, poses
  53: ['steady', { speed: 1.15, stride: 1.05, hop: 1, lift: 0.4 }],           // Persian: sleek
  54: ['lazy', { speed: 0.75, pause: 1.6, gesture: 0.25 }],                   // Psyduck: dazed
  55: ['steady', { speed: 1.05, hop: 1, lift: 0.4 }],                         // Golduck
  56: ['lively', { speed: 1.25 }],                                            // Mankey: restless
  57: ['lively', { speed: 1.2, hop: 1 }],                                     // Primeape: restless, jumps when it wins
  58: ['lively', { speed: 1.2, gesture: 0.35 }],                              // Growlithe: a puppy
  59: ['steady', { speed: 1.3, stride: 1.1, pause: 0.9, hop: 1, lift: 0.6 }],  // Arcanine: big but quick
  60: ['steady', { speed: 0.9, hop: 2, lift: 0.6 }],                          // Poliwag: bounces about
  61: ['steady', { hop: 1, lift: 0.5 }],                                      // Poliwhirl
  62: ['heavy', { speed: 0.9, hop: 1, lift: 0.25 }],                          // Poliwrath: strong, a small jump to celebrate
  63: ['lazy', { speed: 0.6, pause: 2.2, roam: 0.35 }],                       // Abra: sleeps most of the time
  64: ['steady', { speed: 0.95, pause: 1.2 }],                                // Kadabra: calm
  65: ['steady', { speed: 0.9, pause: 1.3 }],                                 // Alakazam: calm, never jumps
  66: ['steady', { gesture: 0.35, hop: 1, lift: 0.6 }],                       // Machop
  67: ['heavy', { speed: 0.9, hop: 1, lift: 0.25 }],                          // Machoke
  68: ['heavy', { speed: 0.9, hop: 1, lift: 0 }],                           // Machamp
  69: ['steady', { speed: 1.05, hop: 2, lift: 0.6 }],                         // Bellsprout: springy
  70: ['steady', { speed: 0.85, hop: 1, lift: 0.5 }],                         // Weepinbell: hops along
  71: ['heavy', { speed: 0.75, hop: 1, lift: 0.3 }],                          // Victreebel
  72: ['floaty', { speed: 0.85 }],                                            // Tentacool: drifts
  73: ['floaty', { speed: 0.75, pause: 1.2 }],                                // Tentacruel: drifts, heavier
  74: ['heavy', { speed: 0.8, move: 'hover' }],                             // Geodude: floats, heavily
  75: ['heavy', { speed: 0.7 }],                                              // Graveler: heavy, never jumps
  76: ['heavy', { speed: 0.55, pause: 1.6 }],                                 // Golem: a boulder
  77: ['lively', { speed: 1.3, stride: 1.1 }],                                // Ponyta: gallops, prances
  78: ['steady', { speed: 1.35, stride: 1.15, pause: 0.9, hop: 1, lift: 0.5 }],// Rapidash: fast
  79: ['lazy', { speed: 0.6, pause: 1.9 }],                                 // Slowpoke
  80: ['lazy', { speed: 0.55, pause: 2 }],                                    // Slowbro
  81: ['floaty', { speed: 0.95 }],                                          // Magnemite
  82: ['floaty', { speed: 0.9 }],                                             // Magneton
  83: ['steady', { hop: 1, lift: 0.5 }],                                      // Farfetch'd
  84: ['lively', { speed: 1.3, stride: 1.1, hop: 1 }],                        // Doduo: runs
  85: ['steady', { speed: 1.3, stride: 1.1, hop: 1, lift: 0.4 }],             // Dodrio: runs
  86: ['steady', { speed: 0.8, move: 'slither', hop: 1, lift: 0.5 }],         // Seel: slides on land
  87: ['heavy', { speed: 0.75, move: 'slither' }],                            // Dewgong
  88: ['lazy', { speed: 0.6, move: 'crawl', hop: 1, lift: 0.4 }],             // Grimer: oozes
  89: ['lazy', { speed: 0.5, move: 'crawl' }],                                // Muk: oozes, heavy
  90: ['steady', { speed: 0.8, hop: 1, lift: 0.6 }],                          // Shellder: a hop and its tongue
  91: ['heavy', { speed: 0.7 }],                                              // Cloyster
  92: ['floaty', { gesture: 0.35, hop: 2, lift: 0.4, idleHop: true }],      // Gastly: drifts, tongue out
  93: ['floaty', { gesture: 0.3, hop: 2, lift: 0.3, idleHop: true }],       // Haunter
  94: ['floaty', { move: 'walk', gesture: 0.35, hop: 1, lift: 0.5 }],         // Gengar: walks, poses
  95: ['serpent', { speed: 0.8, stride: 0.9, pause: 1.3 }],                 // Onix: huge, no jumping
  96: ['steady', { speed: 0.9, pause: 1.2 }],                                 // Drowzee: drowsy
  97: ['steady', { speed: 0.9, pause: 1.2 }],                                 // Hypno
  98: ['steady', { speed: 0.95, hop: 1, lift: 0.5 }],                         // Krabby: scuttles
  99: ['heavy', { speed: 0.85 }],                                             // Kingler: one huge claw
  100: ['steady', { speed: 1.1, gesture: 0.3, hop: 1, lift: 0.6 }],           // Voltorb: rolls
  101: ['steady', { speed: 1.2, hop: 1, lift: 0.6 }],                         // Electrode
  102: ['steady', { speed: 0.8, hop: 1, lift: 0.5 }],                         // Exeggcute: a cluster
  103: ['heavy', { speed: 0.8 }],                                             // Exeggutor: a tall palm, never jumps
  104: ['steady', { gesture: 0.35, hop: 1, lift: 0.6 }],                      // Cubone
  105: ['steady', { hop: 1, lift: 0.4 }],                                     // Marowak
  106: ['steady', { speed: 1.05, hop: 1, lift: 0.5 }],                        // Hitmonlee
  107: ['steady', { hop: 1, lift: 0.4 }],                                     // Hitmonchan
  108: ['heavy', { speed: 0.75, pause: 1.5 }],                                // Lickitung
  109: ['floaty', { speed: 0.85 }],                                           // Koffing: floats
  110: ['floaty', { speed: 0.8 }],                                            // Weezing: floats
  111: ['heavy', { speed: 0.85 }],                                            // Rhyhorn: charges about, never jumps
  112: ['heavy', { speed: 0.75 }],                                            // Rhydon
  113: ['steady', { speed: 0.9, hop: 1, lift: 0.5 }],                         // Chansey: gentle
  114: ['steady', { speed: 0.85, pause: 1.2, hop: 1, lift: 0.4 }],            // Tangela
  115: ['heavy', {}],                                                         // Kangaskhan
  116: ['floaty', { speed: 0.85, hop: 1, lift: 0.4 }],                        // Horsea: bobs
  117: ['floaty', { speed: 0.85 }],                                           // Seadra
  118: ['floaty', { speed: 0.9, hop: 1, lift: 0.4 }],                         // Goldeen: swims in the air, flicks
  119: ['floaty', { speed: 0.85 }],                                           // Seaking
  120: ['steady', { speed: 1.05, hop: 1, lift: 0.5 }],                        // Staryu
  121: ['steady', { speed: 1.05, hop: 1, lift: 0.4 }],                        // Starmie
  122: ['steady', { gesture: 0.35, hop: 1, lift: 0.5 }],                      // Mr. Mime: a mime's flourish
  123: ['steady', { speed: 1.25, stride: 1.1, hop: 1, lift: 0.4 }],           // Scyther: fast
  124: ['steady', { speed: 0.9, hop: 1, lift: 0.4 }],                         // Jynx
  125: ['steady', { hop: 1, lift: 0.4 }],                                     // Electabuzz
  126: ['steady', { hop: 1, lift: 0.4 }],                                     // Magmar
  127: ['heavy', { speed: 0.9 }],                                             // Pinsir
  128: ['heavy', { speed: 1.2, stride: 1.05, pause: 1 }],                     // Tauros: big but quick, never jumps
  129: ['lively', { speed: 0.7, stride: 1, move: 'slither', gesture: 0.3 }], // Magikarp: flops and splashes
  130: ['serpent', { speed: 0.9, pause: 1.2 }],                             // Gyarados
  131: ['heavy', { speed: 0.7, pause: 1.4 }],                               // Lapras
  132: ['steady', { speed: 0.75, move: 'crawl', hop: 1, lift: 0.5 }],         // Ditto: oozes
  133: ['lively', {}],                                                      // Eevee
  134: ['steady', { speed: 1.05, hop: 1, lift: 0.5 }],                        // Vaporeon
  135: ['lively', { speed: 1.35 }],                                           // Jolteon: quick
  136: ['steady', { speed: 1.05, gesture: 0.35, hop: 1, lift: 0.6 }],         // Flareon
  137: ['floaty', { speed: 0.9, hop: 1, lift: 0.4 }],                         // Porygon: glides
  138: ['steady', { speed: 0.7, move: 'crawl', hop: 1, lift: 0.4 }],          // Omanyte
  139: ['heavy', { speed: 0.6, move: 'crawl' }],                              // Omastar
  140: ['steady', { speed: 0.85, move: 'crawl', gesture: 0.3, hop: 1, lift: 0.5 }],// Kabuto
  141: ['steady', { speed: 1.1, hop: 1, lift: 0.4 }],                         // Kabutops
  142: ['floaty', { speed: 1.2, roam: 1.3, move: 'fly' }],                    // Aerodactyl: flies
  143: ['lazy', { hop: 1, lift: 0, idleHop: true }],                        // Snorlax: long pauses, a stretch
  144: ['floaty', { speed: 1, pause: 1.2, move: 'fly' }],                     // Articuno: huge wings, flies
  145: ['floaty', { speed: 1.05, pause: 1.1, move: 'fly' }],                  // Zapdos: flies
  146: ['floaty', { speed: 1, pause: 1.2, move: 'fly' }],                     // Moltres: flies
  147: ['serpent', { gesture: 0.3 }],                                         // Dratini
  148: ['serpent', { speed: 0.95, move: 'hover' }],                           // Dragonair: floats, graceful
  149: ['heavy', { speed: 0.9, hop: 1, lift: 0.3 }],                          // Dragonite: heavy, wings, a small lift to celebrate
  150: ['steady', { speed: 0.9, pause: 1.3, gesture: 0.3 }],                  // Mewtwo: still and calm, never jumps
  151: ['floaty', { speed: 1.05, roam: 1.3, gesture: 0.4, hop: 2, lift: 0.5 }],// Mew: playful, floats
};

const cache = new Map();
export function profileOf(dex) {
  let p = cache.get(dex);
  if (!p) { const [preset, own] = MOTION[dex] || ['steady', {}]; p = { ...PRESETS.steady, ...PRESETS[preset], ...own, preset }; cache.set(dex, p); }
  return p;
}

// what the game may ask for
export const MEANINGS = ['idle', 'stand', 'investigate', 'discover', 'greet', 'socialize', 'happy', 'celebrate', 'refuse', 'disappointed',
  'tired', 'rest', 'eat', 'wash', 'gesture', 'warn', 'wake', 'strike', 'doze', 'exercise'];
const WALK = { left: PMD_WALKL, right: PMD_WALKR, up: PMD_WALKU, down: PMD_WALKD };
export const isWay = (s) => s in WALK;
// eight directions (dNNN.bin): way8 is drawn only when it agrees with the four-way `way`
// (downleft agrees with left and down), so a Pokemon turned to face something by name
// ('left') is never shown looking the way it walked before
const WALK8 = { ...WALK, downright: PMD_WALKDR, upright: PMD_WALKUR, upleft: PMD_WALKUL, downleft: PMD_WALKDL };
const STAND8 = { down: PMD_IDLE, downright: PMD_IDLEDR, right: PMD_IDLER, upright: PMD_IDLEUR, up: PMD_IDLEU, upleft: PMD_IDLEUL, left: PMD_IDLEL, downleft: PMD_IDLEDL };
export const agrees = (way, way8) => !!way8 && (!way || way8 === way || way8.includes(way));

// the walking sprite for a heading; without up/down sprites, the side ones
export function walkAct(m, way, dx = 0, way8) {
  if (agrees(way, way8) && m.has(WALK8[way8])) return WALK8[way8];
  if (m.has(WALK[way])) return WALK[way];
  const side = way === 'left' || dx < 0 ? PMD_WALKL : PMD_WALKR;
  return m.has(side) ? side : PMD_IDLE;
}
// Standing and looking one way. Toward the camera that is the idle animation. Any other
// way there is no idle sprite: a walking frame held still (one that hovers or flies keeps
// moving in place). Without that sprite: the idle animation.
export function stand(G, m, way, now = 0, way8) {
  // its own standing pose that way, if it has one (eight directions)
  const w8 = agrees(way, way8) ? way8 : way;
  if (w8 && w8 !== 'down' && m.has(STAND8[w8])) return { act: STAND8[w8], t: now, loop: true };
  const act = way && way !== 'down' ? WALK[way] : undefined;
  if (act === undefined || !m.has(act)) return { act: PMD_IDLE, t: now, loop: true };
  return G.move === 'hover' || G.move === 'fly' ? { act, t: now * G.stride, loop: true } : { act, frame: 0 };
}
// "Sit" and "LookUp" are drawn from behind, slumping down, for all 28 species that have them: the
// game never picks them by itself (user, 2026-12-26). Lying down only for one that has no Sit
// (Dratini, curled up): in the others it looks like fainting.
const lies = (m) => m.has(PMD_LAYING) && !m.has(PMD_SIT);
const lenOf = (m, act) => (m.has(act) ? m.acts[act].total : 0);
// a native animation played once from its start; null when it is over (or missing)
// the species whose motion was reviewed and approved one by one (Expression V1)
export const APPROVED = new Set([1, 4, 6, 7, 9, 10, 11, 12, 13, 16, 17, 19, 23, 25, 50, 59, 68, 74, 79, 81, 92, 93, 95, 130, 131, 133, 143]);
const once = (m, act, t, extra) => (m.has(act) && t >= 0 && t < m.acts[act].total ? { act, t, loop: false, ...extra } : null);

// the gestures a species can show in an idle moment (native animations it has)
export function gesturesOf(dex, m, sad = false) {
  const G = profileOf(dex);
  if (sad) return [PMD_BREATH, ...(lies(m) ? [PMD_LAYING] : [])].filter((a) => m.has(a));   // low: it sighs or lies down, nothing cheerful
  // its own gestures (xNNN.bin): a flap of the wings, a lick, a wag of the tail, a shake, hovering
  const list = [PMD_NOD, PMD_BREATH, PMD_POSE, PMD_HOVER, PMD_FLAP, PMD_LICK, PMD_TAILWHIP, PMD_SHAKE].filter((a) => m.has(a));
  if ((G.hop >= 2 || G.idleHop) && m.has(PMD_HOP)) list.push(PMD_HOP);
  return list;
}
// how long a gesture is shown: once through; lying down lasts a while
export const gestureMs = (m, act, hold = 3000) => lenOf(m, act) + (act === PMD_LAYING ? hold : 0);

// What `dex` shows for a meaning. m: its sprites ({ has(act), acts[act].total }).
//   t    ms since this action began (never wrapped: an animation is played, not looped)
//   o    { way: which way it faces · now: clock for animations that just run · turn: 0|1 of a
//          pair (they take turns) · total: how long the action lasts · n: how many times
//          it happened in a row · pick: 0..1 chosen once per idle gesture · toward: -1|1 }
// Returns { act, t, loop, frame?, lift?, dx?, dy?, done? }: the sprite action, where in it,
// how much of a hop's height to show, and a small shift of the whole sprite.
export function present(dex, m, meaning, t = 0, o = {}) {
  const G = profileOf(dex), now = o.now ?? t, st = () => ({ ...stand(G, m, o.way, now, o.way8), done: true });
  const hop = (at = 0, min = 2) => (G.hop >= min ? once(m, PMD_HOP, t - at, { lift: G.lift }) : null);
  switch (meaning) {
    case 'left': case 'right': case 'up': case 'down':
      return { act: walkAct(m, meaning, o.dx, o.way8), t: now * G.stride, loop: true };
    case 'idle': return { act: PMD_IDLE, t: now, loop: true };
    case 'stand': case 'discover': return st();
    case 'greet': return once(m, PMD_TAILWHIP, t) || st();          // a wag of the tail, if that is its own
    case 'refuse': return once(m, PMD_WITHDRAW, t) || st();         // shells pull back in
    // a territorial one braces itself (Charge, every species): a moment, then it stands its ground
    case 'warn': return (m.has(PMD_CHARGE) && t >= 0 && t < 1100 ? { act: PMD_CHARGE, t, loop: true } : null) || st();
    case 'wake': return once(m, PMD_WAKE, t) || st();
    // equipment (gearlife.js): one blow at a punching bag; dozing on a cushion (its sleeping
    // animation, else lying down)
    case 'strike': return once(m, PMD_ATTACK, t) || st();
    case 'doze': return m.has(PMD_SLEEP) ? { act: PMD_SLEEP, t: now, loop: true } : lies(m) ? { act: PMD_LAYING, t, loop: false } : st();
    // it looks at the thing. Facing the camera a nod reads as peering at it; 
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
    // its own way: a pose, a dance, a twirl, rearing up, its hop, else a turn on the spot
    // (the 27 reviewed in Expression V1 keep the celebration that was approved for them)
    case 'celebrate': {
      if (APPROVED.has(dex)) return once(m, PMD_POSE, t) || hop(0, 1) || st();
      return once(m, PMD_POSE, t) || once(m, PMD_DANCE, t) || once(m, PMD_TWIRL, t) || once(m, PMD_REARUP, t) || hop(0, 1) || once(m, PMD_ROTATE, t) || st();
    }
    case 'tired': return lies(m) ? { act: PMD_LAYING, t, loop: false } : once(m, PMD_BREATH, t) || st();
    case 'rest': return lies(m) ? { act: PMD_LAYING, t, loop: false } : st();
    // eating: its own eating animation, or it just dips its head a pixel at every bite
    case 'eat': return m.has(PMD_EAT) ? { act: PMD_EAT, t: now, loop: true } : { act: PMD_IDLE, t: now, loop: true, dy: Math.sin((now * Math.PI) / 420) ** 2 > 0.75 ? 1 : 0 };
    // washing: it stands in the water and shakes itself a little now and then
    case 'wash': {
      const k = t % 1300;
      if (m.has(PMD_SHAKE) && k < m.acts[PMD_SHAKE].total) return { act: PMD_SHAKE, t: k, loop: false };  // shakes the water off, its own way
      return { act: PMD_IDLE, t: now, loop: true, dx: k < 420 ? Math.round(1.5 * Math.sin((k / 70) * Math.PI)) : 0 };
    }
    case 'gesture': {
      // asked for at about every other pause: how often it really shows one is the species' own
      if (!o.sure && ((o.pick || 0) * 7.919) % 1 >= G.gesture * 2) return st();
      const list = gesturesOf(dex, m, !!o.sad), act = list.length ? list[Math.min(list.length - 1, Math.floor((o.pick || 0) * list.length))] : -1;
      return (act >= 0 && once(m, act, t, act === PMD_HOP ? { lift: G.lift } : null)) || st();
    }
    // on the exercise mat: its own gestures; one that has none does two small hops or marches on the
    // spot, and those that never jump march and brace themselves (n: they take turns)
    case 'exercise': {
      if (gesturesOf(dex, m).length) return present(dex, m, 'gesture', t, { ...o, sure: true });
      const odd = (o.n | 0) % 2 === 1, len = lenOf(m, PMD_HOP);
      if (t < 0 || t >= 2200) return st();
      if (G.hop && len && !odd) return t < 2 * (len + 200) && t % (len + 200) < len ? { act: PMD_HOP, t: t % (len + 200), loop: false, lift: Math.min(G.lift, 0.5) } : st();
      if (!G.hop && odd && m.has(PMD_CHARGE)) return t < 1300 ? { act: PMD_CHARGE, t, loop: true } : st();
      return m.has(PMD_WALKD) ? { act: PMD_WALKD, t: t * G.stride, loop: true } : st();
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
