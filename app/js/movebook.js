// Combat V2 (DESIGN.md §18, only in the test version: RULES.v2.on): what every move does, which ones a
// species learns and when, and which three it has equipped. Data and lookups only; the fight is in
// combat.js. The 134 attacks are those of moves.js with strengths of their own; the others are new.
import { RULES } from './rules.js';
import { DEX } from './data.js';
import { SPECIES_TYPES, SPECIAL } from './types.js';
import { MOVES, MOVESETS, useBook } from './moves.js';
import { POOLS } from './movepools.js';

// role: what a move is for (its picture, and what a personality likes)
export const ROLES = ['steady', 'power', 'quick', 'build', 'status', 'guard', 'focus', 'heal', 'team'];
// kinds of attack: pow (x a plain one), acc (x the chance to hit), pri (goes first in the first round), tempo (its next
// turn comes sooner), gain (charge), crit (extra chance), need (charge it takes), cond: [condition, chance], drain (share of the damage)
const A = {
  steady: {}, sure: { pow: 0.95, sure: true }, power: { role: 'power', pow: 1.32, acc: 0.82, gain: 15 }, quick: { role: 'quick', pow: 0.9, pri: 1, tempo: 0.22 },
  build: { role: 'build', pow: 0.9, gain: 42 }, sharp: { pow: 0.95, crit: 0.25 }, drain: { role: 'heal', pow: 0.82, drain: 0.3 }, venom: { pow: 0.95, preys: 1.6 },
  poison: { pow: 0.88, cond: ['poison', 0.25] }, burn: { pow: 0.92, cond: ['burn', 0.2] }, para: { pow: 0.9, cond: ['para', 0.2] },
  Steady: {}, Light: { role: 'quick', pow: 1.6, need: 70 }, Heavy: { role: 'power', pow: 2.6, acc: 0.8 }, Sharp: { pow: 1.75, crit: 0.4 }, Drain: { role: 'heal', pow: 1.6, drain: 0.5 },
  Poison: { pow: 1.75, cond: ['poison', 0.6] }, Burn: { pow: 1.8, cond: ['burn', 0.5] }, Para: { pow: 1.8, cond: ['para', 0.35] },
};
const IS = {
  power: 'headbutt horn-attack vice-grip rock-smash bone-club rock-throw dragon-tail', quick: 'quick-attack aqua-jet ice-shard mach-punch pursuit',
  build: 'fury-attack fury-swipes echoed-voice flame-charge bubble bullet-seed icy-wind double-kick mud-slap mud-shot fury-cutter struggle-bug rollout twister',
  sure: 'swift magical-leaf aerial-ace feint-attack disarming-voice', sharp: 'karate-chop', drain: 'absorb mega-drain draining-kiss', venom: 'venoshock hex',
  poison: 'poison-sting poison-jab poison-fang smog', burn: 'ember fire-fang fire-punch', para: 'thunder-shock spark lick',
  Light: 'flame-burst flame-wheel water-pulse electroweb dig fly dazzling-gleam twineedle', Drain: 'giga-drain',
  Heavy: 'take-down fire-blast flare-blitz hydro-pump aqua-tail thunder petal-dance solar-beam power-whip blizzard cross-chop dynamic-punch high-jump-kick gunk-shot brave-bird zen-headbutt megahorn stone-edge outrage iron-tail',
  Sharp: 'slash crabhammer razor-leaf leaf-blade drill-run psystrike', Poison: 'sludge sludge-bomb cross-poison', Burn: 'flamethrower', Para: 'body-slam thunderbolt discharge bounce tri-attack',
};
const KIND = {}; for (const [k, ids] of Object.entries(IS)) for (const id of ids.split(' ')) KIND[id] = k;

// moves without damage: they take a basic slot. job: what it does (numbers in RULES.v2)
const JOB_ROLE = { poison: 'status', burn: 'status', para: 'status', sleep: 'status', guard: 'guard', focus: 'focus', heal: 'heal', relay: 'team', cover: 'team', mend: 'team', cheer: 'team', hazard: 'team', jam: 'team',
  endure: 'guard', decoy: 'guard', rest: 'heal', drum: 'focus' };
const TACTICS = {
  poison: 'poison-powder:poison:0.85 toxic:poison:0.9 poison-gas:poison:0.85', burn: 'will-o-wisp:fire:0.88', para: 'thunder-wave:electric:0.92 stun-spore:grass:0.85 glare:normal:0.9 string-shot:bug:0.9',
  sleep: 'sleep-powder:grass:0.88 hypnosis:psychic:0.85 sing:normal:0.85 lovely-kiss:normal:0.88 spore:grass:0.9 yawn:normal:0.85',
  guard: 'harden:normal withdraw:water defense-curl:normal barrier:psychic iron-defense:steel acid-armor:poison protect:normal growl:normal charm:fairy sand-attack:ground smokescreen:normal',
  focus: 'swords-dance:normal growth:normal focus-energy:normal dragon-dance:dragon nasty-plot:dark calm-mind:psychic bulk-up:fighting work-up:normal howl:normal meditate:psychic sharpen:normal hone-claws:dark leer:normal tail-whip:normal screech:normal',
  heal: 'recover:normal roost:flying soft-boiled:normal synthesis:grass moonlight:fairy morning-sun:normal milk-drink:normal slack-off:normal',
  relay: 'baton-pass:normal', mend: 'wish:normal aromatherapy:grass heal-bell:normal heal-pulse:psychic', cover: 'light-screen:psychic reflect:psychic safeguard:normal', cheer: 'helping-hand:normal',
  hazard: 'stealth-rock:rock spikes:ground toxic-spikes:poison', jam: 'roar:normal whirlwind:normal haze:ice spite:ghost torment:dark disable:normal',
  endure: 'endure:normal', decoy: 'substitute:normal', rest: 'rest:psychic', drum: 'belly-drum:normal',
};
// the last ones: another way to fight, not simply more. recoil: share of the own HP · tired: misses its next turn · last: it faints · brave: stronger the more HP it lost
const MASTER = {
  'hyper-beam': 'normal special charged beam', 'giga-impact': 'normal physical charged impact', 'double-edge': 'normal physical charged impact', explosion: 'normal physical charged fire', reversal: 'fighting physical charged punch',
};
const MASTER_IS = { 'hyper-beam': { role: 'power', pow: 3.2, tired: true }, 'giga-impact': { role: 'power', pow: 3.2, tired: true }, 'double-edge': { role: 'power', pow: 2.7, recoil: 0.12 }, explosion: { role: 'team', pow: 4.8, cap: 0.85, last: true }, reversal: { role: 'guard', pow: 1.5, brave: 1.6 } };
const title = (id) => id.toUpperCase().replace(/-/g, ' ');

export const BOOK = {};
for (const m of Object.values(MOVES)) { const k = A[KIND[m.id] || 'steady']; BOOK[m.id] = { ...m, role: 'steady', pow: m.kind === 'charged' ? 2 : 1, acc: 1, ...k }; }
for (const [job, list] of Object.entries(TACTICS)) for (const s of list.split(' ')) { const [id, type, acc] = s.split(':'); BOOK[id] = { id, name: title(id), type, cat: 'status', kind: 'basic', fx: job, sfx: type, role: JOB_ROLE[job], job, pow: 0, acc: +(acc || 1) }; }
for (const [id, s] of Object.entries(MASTER)) { const [type, cat, kind, fx] = s.split(' '); BOOK[id] = { id, name: title(id), type, cat, kind, fx, sfx: type, acc: 1, ...MASTER_IS[id] }; }
export const moveOf = (id) => BOOK[id] || MOVES[id];

// ---- what a species learns: the three from before, and more at the levels of RULES.v2.learn
const before = DEX.map(() => 0); DEX.forEach((d, i) => { for (const e of [].concat(d.evolvesTo || [])) if (e) before[e] = i; });
if (DEX[133]) for (const e of [134, 135, 136]) before[e] = 133;
export function line(dex) { const out = [dex]; while (before[out[0]]) out.unshift(before[out[0]]); return out; }
export function learnset(dex) {
  const L = RULES.v2.learn, own = MOVESETS[dex], pool = POOLS[dex];
  return [[L.first, own[0]], [L.second, own[1]], [L.trick, pool[0]], [L.charged, own[2]], [L.basic2, pool[1]], [L.charged2, pool[2]], [L.tactic, pool[3]], [L.basic3, pool[4]], [L.charged3, pool[5]], [L.mastery, pool[6]]]
    .filter(([, id]) => id && BOOK[id]).map(([level, id]) => ({ level, move: BOOK[id] }));
}
// everything it knows at a level: its own, and what it learned before it evolved. Nothing to save, nothing gets lost
export function unlocked(dex, level) {
  const out = []; for (const d of line(dex).reverse()) for (const q of learnset(d)) if (q.level <= level && !out.includes(q.move)) out.push(q.move);
  return out;
}
export const learned2 = (dex, from, to) => learnset(dex).filter((q) => q.level > from && q.level <= to).map((q) => q.move);

// ---- the three it takes into a fight: [basic, basic, charged]
const stat = (dex, m) => (m.cat === 'special' ? SPECIAL[dex][0] : DEX[dex].atk);
const worth = (dex, m, type) => m.pow * Math.min(1, m.acc) * stat(dex, m) * (m.type === type ? RULES.battle.stab : 1) * (m.kind === 'charged' ? Math.min(1.25, 100 / (m.need || 100)) : 1) * (m.tired ? 0.62 : m.last ? 0.3 : m.recoil ? 0.85 : 1) * (1 + (m.cond ? 0.3 * m.cond[1] : 0));
export const slotsOk = (kit) => kit.some((id) => BOOK[id].kind === 'basic' && !BOOK[id].job);  // one of the two has to do damage
// sensible for its species: its best attack; then something it can use well: a trick for tough ones, another type for the others
export function autoKit(dex, level, type = SPECIES_TYPES[dex][0]) {
  const all = unlocked(dex, level), by = (list) => [...list].sort((x, y) => worth(dex, y, type) - worth(dex, x, type));
  const hits = by(all.filter((m) => m.kind === 'basic' && !m.job)), tricks = all.filter((m) => m.job), big = by(all.filter((m) => m.kind === 'charged')), d = DEX[dex], out = [hits[0]];
  const tough = d.hp + (d.def + SPECIAL[dex][1]) / 2 > d.spe + Math.max(d.atk, SPECIAL[dex][0]) - 5, rank = ['heal', 'poison', 'para', 'burn', 'sleep', 'guard', 'focus', 'hazard', 'cover', 'cheer', 'mend', 'jam', 'relay'];
  const trick = tricks.filter((m) => rank.includes(m.job)).sort((x, y) => rank.indexOf(x.job) - rank.indexOf(y.job))[0];
  const other = hits.slice(1).find((m) => m.type !== hits[0].type) || hits[1];
  if (tough && trick) out.push(trick); else if (other) out.push(other); else if (trick) out.push(trick);
  if (big[0]) out.push(big[0]);
  return out.map((m) => m.id);
}
// a kit chosen by the player, made to fit: what it can't have any more is filled in. null = by itself
export function kitOf(dex, level, type, kit) {
  const auto = autoKit(dex, level, type); if (!Array.isArray(kit)) return auto;
  const all = unlocked(dex, level).map((m) => m.id), basics = [...new Set(kit.filter((id) => all.includes(id) && BOOK[id].kind === 'basic'))].slice(0, 2), big = kit.find((id) => all.includes(id) && BOOK[id].kind === 'charged') || auto.find((id) => BOOK[id].kind === 'charged');
  for (const id of [...auto, ...all]) if (BOOK[id].kind === 'basic' && !basics.includes(id) && basics.length < 2) basics.push(id);
  if (!slotsOk(basics)) basics[basics.length - 1] = auto[0];
  return [...basics, ...(big ? [big] : [])];
}
// one slot changed (0, 1: basic, 2: charged). Returns the new kit, or null if that can't be
export function equip(dex, level, type, kit, slot, id) {
  const now = kitOf(dex, level, type, kit), m = BOOK[id];
  if (!m || !unlocked(dex, level).includes(m) || (slot === 2) !== (m.kind === 'charged')) return null;
  const at = now.indexOf(id); if (at >= 0 && at !== slot) now[at] = now[slot]; now[slot] = id;
  return slotsOk(now.slice(0, 2)) ? now : null;
}
export const kitMoves = (dex, level, type, kit) => kitOf(dex, level, type, kit).map((id) => BOOK[id]);
useBook({ kitMoves, learned2 });
