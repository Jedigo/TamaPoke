// Automatic 1v1 battles (design: app/DESIGN.md §5 / §5a). Pure logic, no
// drawing: simulate() resolves the whole fight up front into a list of events,
// and the UI plays them back. Numbers come from RULES.battle.
import { DEX, R_LEGENDARIO } from './data.js';
import { RULES } from './rules.js';
import { combatStats, noTraining, battleXp } from './growth.js';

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

// ---- fighters
// Care matters: average needs and bond move performance by up to +-conditionMax.
export function condition(p) {
  const needs = (p.fullness + p.joy + p.energy + p.hygiene) / 4;
  const c = ((needs - 50) / 50) * 0.1 + ((p.bond - 50) / 50) * 0.05;
  return clamp(c, -B().conditionMax, B().conditionMax);
}

// A fighter from species + level + training; k scales everything but HP (care),
// boss scales everything. Same species, level and training = same fighter.
export function makeFighter(dex, level, training = noTraining(), { k = 1, boss = 1 } = {}) {
  const s = combatStats(dex, level, training), hp = Math.round(s.hp * boss), q = k * boss;
  return { dex, level, atk: s.atk * q, def: s.def * q, spe: s.spe * q, hp, maxHp: hp };
}
export function fighterFromPet(p) {
  const cond = condition(p);
  return { ...makeFighter(p.speciesId, p.level(), p.train, { k: 1 + cond }), name: p.nick || DEX[p.speciesId].name, shiny: p.shiny, cond };
}

// ---- the challenge ladder
const ALL = Array.from({ length: DEX.length - 1 }, (_, i) => i + 1);  // national dex 1..151
const legendary = (i) => DEX[i].rarity === R_LEGENDARIO;
// what wins fights is the product of the stats (speed counts less), not their sum
const total = (i) => DEX[i].hp * DEX[i].atk * DEX[i].def * Math.sqrt(DEX[i].spe);
// non-legendary species from weakest to strongest; stages walk up this list
const BY_STRENGTH = ALL.filter((i) => !legendary(i)).sort((x, y) => total(x) - total(y));

export function stageLevel(n) {
  const b = B(), f = clamp((n - 1) / (b.stages - 1), 0, 1);
  return 1 + Math.round((RULES.growth.maxLevel - 1) * Math.pow(f, b.levelCurve));
}
// points per stat a wild has on this stage (even build)
export function stageTraining(n) {
  const b = B(), f = clamp((n - b.trainingFrom) / (b.stages - b.trainingFrom), 0, 1);
  return Math.round(b.trainingMax * Math.pow(f, b.trainingCurve));
}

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
  return { n, dex, level: stageLevel(n), boss: boss || last, last };
}

// multiplies a wild's stats: gentle first stages, slightly stronger bosses
function stageStrength(s) {
  const b = B(), ease = b.easeFrom + (1 - b.easeFrom) * clamp((s.n - 1) / (b.easeUntil - 1), 0, 1);
  return ease * (s.last ? b.lastBonus : s.boss ? b.bossBonus : 1);
}
export function wildFighter(n) {
  const s = stageInfo(n), t = stageTraining(n);
  const f = makeFighter(s.dex, s.level, { hp: t, atk: t, def: t, spe: t }, { boss: stageStrength(s) });
  return { ...f, name: DEX[s.dex].name, shiny: false, cond: 0, stage: s };
}

// ---- the fight
// The faster side acts first and now and then gets an extra turn; it also dodges
// more. Damage = power(level) * ATK/DEF, with randomness and the odd critical hit.
// Events: {who: 0|1, kind: 'hit'|'dodge', dmg, crit, hp: [hpA, hpB]}
export function simulate(a, b, rand = Math.random) {
  const cfg = B();
  // form on the day: each fighter is a bit better or worse this time (upsets happen)
  const form = (x) => { const k = 1 - cfg.form + rand() * 2 * cfg.form; return { ...x, atk: x.atk * k, def: x.def * k, spe: x.spe * k }; };
  const f = [form(a), form(b)], g = [0, 0], events = [];
  const act = (i) => {
    const me = f[i], foe = f[1 - i], d = cfg.dodge;
    const dodge = clamp(d.base + ((foe.spe - me.spe) / (foe.spe + me.spe)) * d.bySpeed, d.min, d.max);
    if (rand() < dodge) { events.push({ who: i, kind: 'dodge', dmg: 0, crit: false, hp: [f[0].hp, f[1].hp] }); return; }
    const crit = rand() < cfg.critChance;
    const swing = 1 - cfg.randomness + rand() * 2 * cfg.randomness;
    let dmg = (cfg.power.base + cfg.power.perLevel * me.level) * (me.atk / foe.def) * swing * (crit ? cfg.critMult : 1);
    dmg = Math.max(1, Math.round(Math.min(dmg, foe.maxHp * cfg.maxHitShare)));
    foe.hp = Math.max(0, foe.hp - dmg);
    events.push({ who: i, kind: 'hit', dmg, crit, hp: [f[0].hp, f[1].hp] });
  };
  // each round the faster side gains a full turn, the slower one a bit less
  const order = f[0].spe === f[1].spe ? (rand() < 0.5 ? [0, 1] : [1, 0]) : f[0].spe > f[1].spe ? [0, 1] : [1, 0];
  const [fast, slow] = order, gain = [1, 1];
  gain[slow] = Math.pow(f[slow].spe / f[fast].spe, cfg.extraTurns);
  g[slow] = 1 - gain[slow];  // the first round is always one turn each
  while (events.length < 60 && f[0].hp > 0 && f[1].hp > 0) {
    for (const i of order) {
      g[i] += gain[i];
      if (g[i] >= 1 - 1e-9 && f[0].hp > 0 && f[1].hp > 0) { g[i] -= 1; act(i); }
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
  p.battleWins = (p.battleWins || 0) + (won ? 1 : 0);
  p.battleLosses = (p.battleLosses || 0) + (won ? 0 : 1);
  p.battleReadyAt = nowEpoch() + b.cooldownMin * 60;
  if (won) p.clearStage(stageN);
  if (won && stageN === p.pl.challengeStage) p.pl.challengeStage = Math.min(b.stages + 1, stageN + 1);
  const xp = p.gainXp(battleXp(stageLevel(stageN), won));  // saves
  return { ...xp, bond: r.bond, joy: r.joy };
}
