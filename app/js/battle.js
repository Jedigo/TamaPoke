// Automatic 1v1 battles (design: app/DESIGN.md §5 / §5a). Pure logic, no
// drawing: simulate() resolves the whole fight up front into a list of events,
// and the UI plays them back. Numbers come from RULES.battle.
import { DEX, R_LEGENDARIO } from './data.js';
import { RULES } from './rules.js';
import { combatStats, noTraining, battleXp } from './growth.js';
import { SPECIES_TYPES, CHART } from './types.js';
import { movesAt, movePower, moveAcc, moveCharge, learnedBetween } from './moves.js';

// Combat V2 (combat.js) puts itself in here; used only while RULES.v2.on (the test version)
let engine2 = null;
export const useEngine = (f) => { engine2 = f; };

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

// ---- types (DESIGN.md §5i). The one place that says how well an attack works: the fight,
// the choice of attacks and the preview before the fight all use these.
export function effectKind(moveType, foeType) {  // 'super' | 'neutral' | 'weak' | 'immune'
  const c = (CHART[moveType] || {})[foeType];
  return c === undefined ? 'neutral' : c === 0 ? 'immune' : c > 1 ? 'super' : 'weak';
}
export const effectMult = (moveType, foeType) => B().effect[effectKind(moveType, foeType)];
export const hasStab = (move, type) => move.type === type;
const pair = (move) => (move.cat === 'special' ? ['spa', 'spd'] : ['atk', 'def']);
// damage of an attack before luck, for power(level) = 1
export function moveForce(move, me, foe) {
  const [a, d] = pair(move);
  return movePower(move) * (me[a] / foe[d]) * effectMult(move.type, foe.type) * (hasStab(move, me.type) ? B().stab : 1);
}
// How likely each basic attack is: the better one (by what can be known beforehand, never
// by luck) is favored, the other keeps a fair chance. Returns one probability per move.
export function basicOdds(basics, me, foe) {
  if (basics.length < 2) return [1];
  const [x, y] = basics.map((m) => moveForce(m, me, foe) * moveAcc(m));
  const p = B().choice.find((c) => Math.max(x, y) / Math.min(x, y) >= c.from - 1e-9).p;
  return x >= y ? [p, 1 - p] : [1 - p, p];
}

// For the preview: how each side's attacks work on the other. Same functions as the fight.
export function matchup(me, foe) {
  const rows = (x, y) => x.moves.map((move) => ({ move, kind: effectKind(move.type, y.type), mult: effectMult(move.type, y.type) }));
  return { mine: rows(me, foe), theirs: rows(foe, me) };
}

// A fighter from species + level + training + chosen type; k scales everything but HP
// (care), boss scales everything. The same of all these = the same fighter.
export function makeFighter(dex, level, training = noTraining(), { k = 1, boss = 1, type = SPECIES_TYPES[dex][0], kit = null } = {}) {
  const s = combatStats(dex, level, training), hp = Math.round(s.hp * boss), q = k * boss;
  return { dex, level, type, moves: movesAt(dex, level, type, kit), atk: s.atk * q, def: s.def * q, spa: s.spa * q, spd: s.spd * q, spe: s.spe * q, hp, maxHp: hp };
}
export function fighterFromPet(p) {
  const cond = condition(p);
  return { ...makeFighter(p.speciesId, p.level(), p.train, { k: 1 + cond, type: p.ctype, kit: p.kit }), name: p.nick || DEX[p.speciesId].name, shiny: p.shiny, cond, ...(RULES.v2.on ? { nature: p.nature } : {}) };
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

// the species around a stage's place in the strength list (bosses: its top end)
export function stageRoster(n, boss = false) {
  const f = (n - 1) / (B().stages - 1), len = BY_STRENGTH.length, win = Math.round(len * 0.12), center = Math.round(f * (len - 1));
  return BY_STRENGTH.slice(Math.max(0, center - (boss ? 0 : win)), Math.min(len - 1, center + win) + 1);
}
export function stageInfo(n) {
  const r = rng(n * 7919 + 17), b = B();
  const boss = n % b.bossEvery === 0, last = n >= b.stages;
  let dex;
  if (last) { const leg = ALL.filter(legendary); dex = leg[Math.floor(r() * leg.length)]; }
  else {
    const pool = stageRoster(n, boss);
    dex = pool[Math.floor(r() * pool.length)];
  }
  return { n, dex, level: stageLevel(n), boss: boss || last, last, type: b.stageTypes[n] || SPECIES_TYPES[dex][0] };
}

// multiplies a wild's stats: gentle first stages, slightly stronger bosses
function stageStrength(s) {
  const b = B(), ease = b.easeFrom + (1 - b.easeFrom) * clamp((s.n - 1) / (b.easeUntil - 1), 0, 1);
  return ease * (b.stageTune[s.n] || 1) * (s.last ? b.lastBonus : s.boss ? b.bossBonus : 1);
}
export function wildFighter(n) {
  const s = stageInfo(n), t = stageTraining(n);
  const f = makeFighter(s.dex, s.level, { hp: t, atk: t, def: t, spe: t }, { boss: stageStrength(s), type: s.type });
  return { ...f, name: DEX[s.dex].name, shiny: false, cond: 0, stage: s, trained: t };
}

// ---- the fight
// The faster side acts first and now and then gets an extra turn; it also dodges more.
// Every turn the attacker picks an attack by itself: the charged one if its meter is full,
// else one of its basic ones (basicOdds). Hits fill the meters, misses don't.
// Events: {who: 0|1, kind: 'hit'|'dodge', move, eff, stab, dmg, crit, hp: [a, b], charge: [a, b]}
// start: how full the meters are (somebody who already fought keeps its charge)
export function simulate(a, b, rand = Math.random, start = [0, 0]) {
  if (RULES.v2.on && engine2) return engine2(a, b, rand, start);
  const cfg = B(), known = [a, b];
  // form on the day: each fighter is a bit better or worse this time (upsets happen)
  const form = (x) => { const k = 1 - cfg.form + rand() * 2 * cfg.form; return { ...x, atk: x.atk * k, def: x.def * k, spa: x.spa * k, spd: x.spd * k, spe: x.spe * k }; };
  const f = [form(a), form(b)], g = [0, 0], events = [], charge = [...start];
  const basics = known.map((x) => x.moves.filter((m) => m.kind === 'basic')), charged = known.map((x) => x.moves.find((m) => m.kind === 'charged') || null);
  const odds = [0, 1].map((i) => basicOdds(basics[i], known[i], known[1 - i]));
  const fill = (i, n) => { if (charged[i]) charge[i] = Math.min(cfg.charge.max, charge[i] + n); };
  const act = (i) => {
    const j = 1 - i, me = f[i], foe = f[j], d = cfg.dodge;
    let move;
    if (charged[i] && charge[i] >= moveCharge(charged[i])) { move = charged[i]; charge[i] = 0; } else move = basics[i].length > 1 && rand() >= odds[i][0] ? basics[i][1] : basics[i][0];
    const ev = { who: i, move: move.id, eff: effectKind(move.type, foe.type), stab: hasStab(move, me.type) };
    const push = (o) => events.push({ ...ev, ...o, hp: [f[0].hp, f[1].hp], charge: [...charge] });
    const dodge = clamp(d.base + ((foe.spe - me.spe) / (foe.spe + me.spe)) * d.bySpeed, d.min, d.max);
    if (rand() < 1 - (1 - dodge) * moveAcc(move)) { push({ kind: 'dodge', dmg: 0, crit: false }); return; }
    const crit = rand() < cfg.critChance;
    const swing = 1 - cfg.randomness + rand() * 2 * cfg.randomness;
    let dmg = (cfg.power.base + cfg.power.perLevel * me.level) * moveForce(move, me, foe) * swing * (crit ? cfg.critMult : 1);
    dmg = Math.max(1, Math.round(Math.min(dmg, foe.maxHp * cfg.maxHitShare)));
    foe.hp = Math.max(0, foe.hp - dmg);
    if (move.kind === 'basic') fill(i, cfg.charge.hit);
    fill(j, cfg.charge.taken);
    push({ kind: 'hit', dmg, crit });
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
export function whyCantFight(p, wake = false) {  // wake: it may be asleep, it is woken up for this
  if (p.isEgg()) return 'Still an egg';
  if (p.sleeping && !wake) return 'Sleeping';
  if (p.ceremony || p.evolving()) return 'Busy';
  if (!p.ctype) return 'Choose its type';
  if (p.energy < B().minEnergy) return 'Too tired';
  if (RULES.battle.cooldownMin > 0 && cooldownLeftS(p) > 0) return 'Resting';
  return '';
}

// ---- results: costs always, rewards by outcome; returns what changed for the UI
const c100 = (v) => clamp(v, 0, 100);
export function payFight(p) { const c = B().cost; p.energy = c100(p.energy - c.energy); p.fullness = c100(p.fullness - c.fullness); }
export function applyResult(p, won, stageN, paid = false, foeLevel = stageLevel(stageN)) {  // paid: the costs were taken when it was sent in
  const b = B(), r = won ? b.win : b.lose;
  if (!paid) payFight(p);
  p.joy = c100(p.joy + r.joy);
  p.bond = c100(p.bond + r.bond);
  p.battleWins = (p.battleWins || 0) + (won ? 1 : 0);
  p.battleLosses = (p.battleLosses || 0) + (won ? 0 : 1);
  p.battleReadyAt = nowEpoch() + b.cooldownMin * 60;
  if (won) p.clearStage(stageN);
  if (won && stageN === p.pl.challengeStage) p.pl.challengeStage = Math.min(b.stages + 1, stageN + 1);
  const from = p.lv, xp = p.gainXp(battleXp(foeLevel, won));  // saves
  return { ...xp, learned: learnedBetween(p.speciesId, from, p.lv).map((m) => m.name), bond: r.bond, joy: r.joy };
}
