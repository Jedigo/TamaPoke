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
