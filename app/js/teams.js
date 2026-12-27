// Battles of teams (DESIGN.md §17): up to three on each side, one against one at a time. Every
// fight is the automatic one of battle.js; whoever is left standing keeps its HP and its charge.
// When one faints the player picks who fights next, seeing who stands or comes next over there.
// Pure logic: main.js draws it, battlelab.js tries it out.
import { DEX } from './data.js';
import { RULES } from './rules.js';
import { SPECIES_TYPES } from './types.js';
import { simulate, effectMult, makeFighter, wildFighter, stageRoster, whyCantFight, rng } from './battle.js';

export const newTeam = (fighters) => fighters.map((f) => ({ f, hp: f.hp, charge: 0, out: false, sent: false }));
export const standing = (team) => team.filter((x) => !x.out);

// one fight between two of them: simulated at once, HP and charge written back, the loser is out.
// `me` and `foe` are how they were when it began (for showing it)
export function bout(a, b, rand = Math.random) {
  const me = { ...a.f, hp: a.hp }, foe = { ...b.f, hp: b.hp }, start = [a.charge, b.charge], sim = simulate(me, foe, rand, start), last = sim.events[sim.events.length - 1];
  [a, b].forEach((x, i) => { x.sent = true; x.hp = last.hp[i]; x.charge = last.charge[i]; });
  (sim.winner ? a : b).out = true;
  return { me, foe, start, sim };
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
// who comes along when nobody was chosen: the companion first, then the others who can fight and are not far too weak
export function usualTeam(pets, companion, n) {
  const least = wildFighter(n).level - RULES.battle.teamLag, me = companion && !companion.isEgg() ? [companion] : [];
  const rest = pets.filter((p) => p !== companion && !p.away && !whyCantFight(p) && p.level() >= least).sort((x, y) => y.level() - x.level());
  if (rest.length && me.length && whyCantFight(companion) && !companion.needsType()) me.pop();  // it can't: the others go without it
  return [...me, ...rest].slice(0, RULES.battle.team);
}
