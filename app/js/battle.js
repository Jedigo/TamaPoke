// Automatic 1v1 battles (design: app/DESIGN.md §5 / §5a). Pure logic, no
// drawing: simulate() resolves the whole fight up front into a list of events,
// and the UI plays them back. Numbers come from RULES.battle.
import { DEX, R_LEGENDARIO } from './data.js';
import { RULES } from './rules.js';

const B = () => RULES.battle;
const nowEpoch = () => Math.floor(Date.now() / 1000);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// small seeded RNG (mulberry32) so a stage always has the same opponent
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// HP grows with the stats so a fight lasts a similar number of hits at any level
const hpOf = (base, level, def) => Math.round(def * 1.1 + level * 0.8 + base * 0.6 + 20);

// ---- fighters
// Care matters: average needs and bond move performance by up to +-conditionMax.
export function condition(p) {
  const needs = (p.fullness + p.joy + p.energy + p.hygiene) / 4;
  const c = ((needs - 50) / 50) * 0.1 + ((p.bond - 50) / 50) * 0.05;
  return clamp(c, -B().conditionMax, B().conditionMax);
}

export function fighterFromPet(p) {
  const d = DEX[p.speciesId], cond = condition(p), k = 1 + cond;
  const atk = Math.round(p.atkStat() * k), def = Math.round(p.defStat() * k), spe = Math.round(p.speStat() * k);
  const hp = hpOf(d.hp, p.level(), def);
  return { name: p.nick || d.name, dex: p.speciesId, shiny: p.shiny, level: p.level(), atk, def, spe, hp, maxHp: hp, cond };
}

// ---- the challenge ladder
const ALL = Array.from({ length: DEX.length - 1 }, (_, i) => i + 1);  // national dex 1..151
const legendary = (i) => DEX[i].rarity === R_LEGENDARIO;
const total = (i) => DEX[i].hp + DEX[i].atk + DEX[i].def + DEX[i].spe;
// non-legendary species from weakest to strongest; stages walk up this list
const BY_STRENGTH = ALL.filter((i) => !legendary(i)).sort((x, y) => total(x) - total(y));

export function stageInfo(n) {
  const r = rng(n * 7919 + 17), b = B();
  const boss = n % b.bossEvery === 0, last = n >= b.stages;
  let dex;
  if (last) { const leg = ALL.filter(legendary); dex = leg[Math.floor(r() * leg.length)]; }
  else {
    // a window around this stage's place in the strength list (bosses: its top end)
    const f = (n - 1) / (b.stages - 1), len = BY_STRENGTH.length, win = Math.round(len * 0.12);
    const center = Math.round(f * (len - 1));
    const lo = Math.max(0, center - (boss ? 0 : win)), hi = Math.min(len - 1, center + win);
    dex = BY_STRENGTH[lo + Math.floor(r() * (hi - lo + 1))];
  }
  return { n, dex, level: n * b.levelPerStage, boss: boss || last, last };
}

export function wildFighter(n) {
  const s = stageInfo(n), d = DEX[s.dex], b = B();
  const tr = Math.min(100, n * b.trainingPerStage), k = s.boss ? 1.1 : 1;
  const atk = Math.round((d.atk + s.level + tr) * k), def = Math.round((d.def + s.level + tr) * k);
  const spe = Math.round((d.spe + s.level + tr) * k);
  const hp = hpOf(d.hp, s.level, def);
  return { name: d.name, dex: s.dex, shiny: false, level: s.level, atk, def, spe, hp, maxHp: hp, cond: 0, stage: s };
}

// ---- the fight
// Speed fills an action gauge (faster pets act more often and dodge more).
// Damage ~ ATK vs DEF with randomness and the odd critical hit.
// Events: {who: 0|1, kind: 'hit'|'dodge', dmg, crit, hp: [hpA, hpB]}
export function simulate(a, b, rand = Math.random) {
  const cfg = B();
  // form on the day: each fighter is a bit better or worse this time (upsets happen)
  const form = (x) => { const k = 1 - cfg.form + rand() * 2 * cfg.form; return { ...x, atk: x.atk * k, def: x.def * k, spe: x.spe * k }; };
  const f = [form(a), form(b)], g = [0, 0], events = [];
  const act = (i) => {
    const me = f[i], foe = f[1 - i];
    const dodge = clamp(0.08 + ((foe.spe - me.spe) / (foe.spe + me.spe)) * 0.3, 0.03, 0.3);
    if (rand() < dodge) { events.push({ who: i, kind: 'dodge', dmg: 0, crit: false, hp: [f[0].hp, f[1].hp] }); return; }
    const crit = rand() < cfg.critChance;
    const swing = 1 - cfg.randomness + rand() * 2 * cfg.randomness;
    let dmg = 0.22 * me.atk * Math.sqrt(me.atk / foe.def) * swing * (crit ? cfg.critMult : 1);
    dmg = Math.max(1, Math.round(Math.min(dmg, foe.maxHp * cfg.maxHitShare)));
    foe.hp = Math.max(0, foe.hp - dmg);
    events.push({ who: i, kind: 'hit', dmg, crit, hp: [f[0].hp, f[1].hp] });
  };
  for (let step = 0; step < 2000 && events.length < 40 && f[0].hp > 0 && f[1].hp > 0; step++) {
    for (const i of f[0].spe >= f[1].spe ? [0, 1] : [1, 0]) {
      g[i] += f[i].spe;
      if (g[i] >= 200 && f[0].hp > 0 && f[1].hp > 0) { g[i] -= 200; act(i); }
    }
  }
  // out of time: whoever has more HP left (as a share of max) wins
  const share = (i) => f[i].hp / f[i].maxHp;
  const winner = f[1].hp <= 0 ? 0 : f[0].hp <= 0 ? 1 : share(0) >= share(1) ? 0 : 1;
  return { events, winner };
}

// ---- who can fight
export function cooldownLeftS(p) { return Math.max(0, (p.battleReadyAt || 0) - nowEpoch()); }
export function whyCantFight(p) {
  if (p.isEgg()) return 'Still an egg';
  if (p.sleeping) return 'Sleeping';
  if (p.ceremony || p.evolving()) return 'Busy';
  if (p.energy < B().minEnergy) return 'Too tired';
  if (RULES.battle.cooldownMin > 0 && cooldownLeftS(p) > 0) return 'Resting';
  return '';
}

// ---- results: costs always, rewards by outcome; returns what changed for the UI
export function applyResult(p, won, stageN) {
  const b = B(), r = won ? b.win : b.lose;
  const c100 = (v) => clamp(v, 0, 100);
  p.energy = c100(p.energy - b.cost.energy);
  p.fullness = c100(p.fullness - b.cost.fullness);
  p.joy = c100(p.joy + r.joy);
  p.bond = c100(p.bond + r.bond);
  const stat = ['trAtk', 'trDef', 'trSpe'][Math.floor(Math.random() * 3)];
  const before = p[stat];
  p[stat] = Math.min(100, p[stat] + r.training);
  p.battleWins = (p.battleWins || 0) + (won ? 1 : 0);
  p.battleLosses = (p.battleLosses || 0) + (won ? 0 : 1);
  p.battleReadyAt = nowEpoch() + b.cooldownMin * 60;
  if (won && stageN === p.pl.challengeStage) p.pl.challengeStage = Math.min(b.stages + 1, stageN + 1);
  p.save();
  return { stat: { trAtk: 'ATK', trDef: 'DEF', trSpe: 'SPE' }[stat], gain: p[stat] - before, bond: r.bond, joy: r.joy };
}
