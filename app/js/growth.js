// Growth rules: XP, levels, combat stats and training points (DESIGN.md §5b).
// Pure functions over plain values: no DOM, no storage, no clock, so they can be
// tested in Node and ported to the firmware. Every number is in RULES.growth /
// RULES.training (rules.js).
import { DEX } from './data.js';
import { RULES } from './rules.js';
import { SPECIAL } from './types.js';

export const STATS = ['hp', 'atk', 'def', 'spe'];  // what can be trained
export const ATTRS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];  // what fights use
// the training behind each attribute: Attack and Defense training cover the special side too
export const TRAINED_BY = { hp: 'hp', atk: 'atk', spa: 'atk', def: 'def', spd: 'def', spe: 'spe' };
export const speciesStat = (dex, k) => (k === 'spa' ? SPECIAL[dex][0] : k === 'spd' ? SPECIAL[dex][1] : DEX[dex][k]);
export const noTraining = () => ({ hp: 0, atk: 0, def: 0, spe: 0 });
export const trainingTotal = (t) => STATS.reduce((n, k) => n + t[k], 0);

// ---- XP and levels
// XP needed to go from level L to L+1 (0 at the top level).
export function xpToNext(L) {
  const { maxLevel, xpCurve: c } = RULES.growth;
  return L >= maxLevel ? 0 : Math.round(c.base + c.linear * L + c.square * L * L);
}
// Adds XP and resolves every level gained. Returns the new {level, xp, gained}.
export function addXp(level, xp, amount) {
  const start = level, max = RULES.growth.maxLevel;
  xp += Math.max(0, Math.floor(amount));
  while (level < max && xp >= xpToNext(level)) { xp -= xpToNext(level); level++; }
  if (level >= max) { level = max; xp = 0; }
  return { level, xp, gained: level - start };
}
export function battleXp(foeLevel, won) {
  const b = RULES.growth.battleXp, win = b.base + b.perFoeLevel * foeLevel;
  return Math.round(won ? win : win * b.lossShare);
}
export function trainingXp(level) {
  const t = RULES.growth.trainingXp;
  return Math.round(t.base + t.perLevel * level);
}

// ---- combat stats
// What training multiplies a stat by. Both curves pass through x(1 + 25*perPoint)
// at 25 points (an even build); 'compound' keeps accelerating after that.
export function trainingMult(points, t = RULES.training) {
  return t.scaling === 'compound' ? Math.pow(1 + 25 * t.perPoint, points / 25) : 1 + points * t.perPoint;
}
// Species + level only, the traditional formula (no individual values, ever).
export function baseStat(dex, stat, level) {
  const grown = Math.floor((2 * speciesStat(dex, stat) * level) / 100);
  return stat === 'hp' ? grown + level + 10 : grown + 5;
}
export function combatStat(dex, stat, level, training, t = RULES.training) {
  return Math.round(baseStat(dex, stat, level) * trainingMult(training[TRAINED_BY[stat]], t));
}
export function combatStats(dex, level, training, t = RULES.training) {
  return Object.fromEntries(ATTRS.map((k) => [k, combatStat(dex, k, level, training, t)]));
}

// ---- training points
// Adds up to `points` to one stat, respecting both caps. Never moves points
// between stats. Returns how many were really added.
export function addTraining(training, stat, points) {
  const r = RULES.training;
  const room = Math.min(r.statCap - training[stat], r.totalCap - trainingTotal(training));
  const n = Math.max(0, Math.min(Math.floor(points), room));
  training[stat] += n;
  return n;
}
// why a stat can't take more points: 'total', 'stat' or ''
export function trainingFull(training, stat) {
  if (trainingTotal(training) >= RULES.training.totalCap) return 'total';
  return training[stat] >= RULES.training.statCap ? 'stat' : '';
}

// ---- evolution lines
// The level a form needed to exist: the highest requirement on the way to it.
const PREV = {};
DEX.forEach((d, i) => { if (d.evolvesTo) PREV[d.evolvesTo] = i; });
for (const i of RULES.evolution.branches.to) PREV[i] = RULES.evolution.branches.from;
// The first form of the line, branches included: two species with the same root are family.
export function familyOf(dex) {
  for (let guard = 0; PREV[dex] && guard < 4; guard++) dex = PREV[dex];
  return dex;
}
export function formLevel(dex) {
  let lv = 1;
  for (let i = PREV[dex], guard = 0; i && guard < 4; i = PREV[i], guard++) lv = Math.max(lv, DEX[i].evolveLevel);
  return lv;
}
