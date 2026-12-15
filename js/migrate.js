// Save upgrade v3 -> v4: age-based levels become XP levels (DESIGN.md §5c,
// approved 2026-12-12). Pure: takes the parsed old save and returns a new object;
// the input is not modified. game.js keeps the old save in storage untouched.
import { RULES } from './rules.js';
import { addXp, battleXp, trainingXp, noTraining, formLevel } from './growth.js';

const num = (v) => (Number.isFinite(v) ? v : 0);
export const oldLevel = (ageMinutes) => 1 + Math.floor(num(ageMinutes) / 60);

// Level earned by what the pet really did: its battles and its old training.
export function earnedLevel(po) {
  let s = { level: 1, xp: 0 };
  for (let i = 0; i < num(po.battleWins); i++) s = addXp(s.level, s.xp, battleXp(s.level, true));
  for (let i = 0; i < num(po.battleLosses); i++) s = addXp(s.level, s.xp, battleXp(s.level, false));
  const sessions = Math.round((num(po.trAtk) + num(po.trDef) + num(po.trSpe)) / RULES.migration.oldPointsPerSession);
  for (let i = 0; i < sessions; i++) s = addXp(s.level, s.xp, trainingXp(s.level));
  return s;
}

export function migratePet(po) {
  const { trAtk, trDef, trSpe, geneAtk, geneDef, geneSpe, ...p } = po;
  const egg = !(po.speciesId >= 1);
  const was = oldLevel(po.ageMinutes);
  p.lv = 1; p.xp = 0; p.train = noTraining();
  if (!egg) {
    // earned level, at least what its form needs, never above the old level
    const e = earnedLevel(po);
    p.lv = Math.min(RULES.growth.maxLevel, was, Math.max(e.level, formLevel(po.speciesId)));
    p.xp = p.lv === e.level && p.lv < RULES.growth.maxLevel ? e.xp : 0;
    const conv = (v) => Math.min(RULES.migration.maxPerStat, Math.round(num(v) * RULES.migration.trainingScale));
    p.train = { hp: 0, atk: conv(trAtk), def: conv(trDef), spe: conv(trSpe) };
    p.legacy = { level: was, trAtk: num(trAtk), trDef: num(trDef), trSpe: num(trSpe), geneAtk, geneDef, geneSpe };
  }
  p.stages = []; p.marks = {};
  p.act = { from: p.lv, battles: 0, trainings: 0, sec: 0, taps: 0 };  // effort is measured from now on
  // "ask again after level N" was counted in old levels: it would hide the button for ages
  p.evoDeclinedLv = 0;
  return p;
}

export function migrateV3(o) {
  return { ...o, v: 4, migratedFrom: o.v || 2, pets: (o.pets || []).map(migratePet), reserve: (o.reserve || []).map(migratePet) };
}

// Save upgrade v4 -> v5 (DESIGN.md §3b, approved 2026-12-13): habitat + reserve become one
// list, one of them the companion. Pets are copied as they are. Reserve pets were frozen,
// so their clock starts now: the pause is never charged as age or hunger.
export function migrateV4(o, now) {
  const hab = o.pets || [], res = o.reserve || [], hatched = (p) => p.speciesId >= 1;
  const busy = hab.find((p) => p.starterPick || p.ceremony === 3);  // something on screen right now
  const first = busy || hab.find((p) => p.uid && p.uid === (o.player || {}).lastUid && hatched(p)) || hab.find(hatched) || hab[0];
  const { reserve, ...rest } = o;
  return {
    ...rest, v: 5,
    companion: first ? first.uid : 0,
    pets: [...hab.map((p) => ({ ...p })), ...res.map((p) => ({ ...p, lastSeenEpoch: now }))],
    yard: { food: RULES.pasture.meals, seen: now },
  };
}

// Save upgrade v5 -> v6 (DESIGN.md §7, Expeditions V1, approved 2026-12-14): the shared bag
// and the explored world are new. Every pet is copied exactly as it is: level, XP, training,
// records. The top level came down from 100 to 50, but nobody's level is changed here; a
// pet above 50 keeps what it has (growth.js addXp) until the player approves otherwise.
// Running it on its own result changes nothing.
export function migrateV5(o) {
  return { ...o, v: 6, pets: (o.pets || []).map((p) => ({ ...p })), bag: { ...(o.bag || {}) }, explore: o.explore || null };
}
// v6 -> v7 (Habitat Items, Economy and Passive Training V1): the starting money, once; no
// equipment; passive training off for every Pokemon (pet.js fills in its defaults). Ladder
// stages already cleared count as paid, so no money is given for the past. Running it again,
// or on its own result, changes nothing: a v7 save is returned as it is.
export function migrateV6(o) {
  if (o && o.v >= 7) return o;
  const cleared = Math.max(0, ((o.player || {}).challengeStage || 1) - 1);
  return {
    ...o, v: 7, pets: (o.pets || []).map((p) => ({ ...p })),
    purse: { money: RULES.economy.start, ladderPaid: cleared },
    gear: null,  // game.js: an empty set
  };
}
// who is above the top level, for the one-time message: [{dex, name, lv}]
export const aboveCap = (pets) => (pets || []).filter((p) => p.speciesId >= 1 && p.lv > RULES.growth.maxLevel)
  .map((p) => ({ dex: p.speciesId, name: p.nick || '', lv: p.lv }));
