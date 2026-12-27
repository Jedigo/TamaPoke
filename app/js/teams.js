// Battles of teams (DESIGN.md §17): up to three on each side, one against one at a time. Every
// fight is the automatic one of battle.js; whoever is left standing keeps its HP and its charge.
// When one faints the player picks who fights next, seeing who stands or comes next over there.
// Pure logic: main.js draws it, battlelab.js tries it out.
import { DEX } from './data.js';
import { RULES } from './rules.js';
import { SPECIES_TYPES } from './types.js';
import './movebook.js';
import { fight2, arrive, calm, fresh } from './combat.js';
import { simulate, effectMult, makeFighter, wildFighter, stageRoster, whyCantFight, rng } from './battle.js';

export const newTeam = (fighters) => {
  const t = fighters.map((f) => ({ f, hp: f.hp, charge: 0, out: false, sent: false }));
  if (RULES.v2.on) for (const x of t) Object.assign(x, { st: fresh(), side: t });
  return t;
};
export const standing = (team) => team.filter((x) => !x.out);

// one fight between two of them: simulated at once, HP and charge written back, the loser is out.
// `me` and `foe` are how they were when it began (for showing it)
export function bout(a, b, rand = Math.random) {
  if (RULES.v2.on) return bout2(a, b, rand);
  const me = { ...a.f, hp: a.hp }, foe = { ...b.f, hp: b.hp }, start = [a.charge, b.charge], sim = simulate(me, foe, rand, start), last = sim.events[sim.events.length - 1];
  [a, b].forEach((x, i) => { x.sent = true; x.hp = last.hp[i]; x.charge = last.charge[i]; });
  (sim.winner ? a : b).out = true;
  return { me, foe, start, sim };
}

// Combat V2: what was left for whoever comes in (arrive), then the fight with everybody's condition.
// `came`: what happened to each of the two on coming in
function bout2(a, b, rand) {
  const two = [a, b], teams = two.map((x) => x.side || [x]), came = two.map((x, i) => { const t = teams[i], from = t.cur || null; t.cur = x; return from === x ? [] : arrive(x, from, t); });
  const me = { ...a.f, hp: a.hp }, foe = { ...b.f, hp: b.hp }, start = [a.charge, b.charge], left = teams.map((t) => standing(t).length);
  const st = two.map((x) => (x.st ||= fresh())), had = st.map((s) => s.cond), sim = fight2(me, foe, rand, start, { st, next: left.map((n) => n > 1), ahead: [left[0] > left[1], left[1] > left[0]], team: teams }), last = sim.events[sim.events.length - 1];
  two.forEach((x, i) => { x.sent = true; x.hp = last.hp[i]; x.charge = sim.charge[i]; calm(x.st); });
  (sim.winner ? a : b).out = true;
  return { me, foe, start, sim, came, had };
}

// ways to pick the next one: by type alone (what one can see), or anybody
export const PICKS = {
  type: (team, foe, rand = Math.random) => {
    const v = (x) => effectMult(x.f.type, foe.f.type) - effectMult(foe.f.type, x.f.type) + (0.3 * x.hp) / x.f.maxHp + rand() * 0.01;
    return team.map((x) => [v(x), x]).reduce((a, b) => (b[0] > a[0] ? b : a))[1];
  },
  any: (team, foe, rand = Math.random) => team[Math.floor(rand() * team.length)],
  // the one standing stays; else the next in line
  order: (team, foe, rand, cur) => (cur && !cur.out ? cur : team[0]),
};
// a whole battle, nobody watching. Returns the winner (0 or 1), the fights, both teams as they ended
export function teamBattle(mine, theirs, { rand = Math.random, pick = PICKS.type, first = null } = {}) {
  const a = newTeam(mine), b = newTeam(theirs), bouts = []; let k = 0, cur = first === null ? null : a[first];
  while (true) {
    const live = standing(a); if (!live.length || k >= b.length) return { winner: live.length ? 0 : 1, bouts, mine: a, theirs: b };
    if (!cur || bouts.length) cur = live.length > 1 ? pick(live, b[k], rand, cur) : live[0];
    const r = bout(cur, b[k], rand); bouts.push({ ...r, a: a.indexOf(cur), b: k }); if (r.sim.winner === 0) k++;
  }
}

// ---- the ladder: as many opponents as the player brings; the stage's own one comes last
export function wildTeam(n, size) {
  const ace = wildFighter(n), out = [], r = rng(n * 104729 + 5), pool = stageRoster(n), b = RULES.battle, used = [ace.type], t = ace.stage;
  for (let tries = 0; out.length < size - 1; tries++) {
    const dex = pool[Math.floor(r() * pool.length)], type = SPECIES_TYPES[dex][Math.floor(r() * SPECIES_TYPES[dex].length)];
    if (dex === t.dex || out.some((x) => x.dex === dex) || (tries < 40 && used.includes(type))) continue;  // different types: something to pick for
    used.push(type);
    const p = ace.trained;
    out.push({ ...makeFighter(dex, t.level, { hp: p, atk: p, def: p, spe: p }, { boss: b.mateTune[n], type }), name: DEX[dex].name, shiny: false, cond: 0, stage: { ...t, dex, boss: false, last: false } });
  }
  return [...out, ace];
}
// can it join a team? Asleep is fine (it is woken when it is sent in), and so is a type that was
// never chosen (the screen asks for it), unless the player said LATER: `later`, uids
export function whyCantJoin(p, later = null) {
  const e = whyCantFight(p, true);
  return e === 'Choose its type' && p.needsType() && !(later && later.has(p.uid)) ? (p.energy < RULES.battle.minEnergy ? 'Too tired' : '') : e;
}
// who comes along by itself: as many as can. The companion first, then the strongest
export function usualTeam(pets, companion, later = null, n = RULES.battle.team) {
  const me = companion && !companion.isEgg() ? [companion] : [];
  const rest = pets.filter((p) => p !== companion && !p.isEgg() && !p.away && !whyCantJoin(p, later)).sort((x, y) => y.level() - x.level());
  if (rest.length && me.length && whyCantJoin(companion, later)) me.pop();  // it can't: the others go without it
  return [...me, ...rest].slice(0, n);
}
// the team the player arranged (uids in order), filled up to `size` with whoever can come
export function pickTeam(pets, companion, ids, size = RULES.battle.team, later = null) {
  const mine = (ids || []).map((u) => pets.find((p) => p.uid === u)).filter((p) => p && !p.isEgg() && !p.away && !whyCantJoin(p, later));
  if (!mine.length) return usualTeam(pets, companion, later, size);
  const more = usualTeam(pets, companion, later, pets.length).filter((p) => !mine.includes(p) && !whyCantJoin(p, later));
  return [...mine, ...more].slice(0, Math.max(mine.length, size));
}
