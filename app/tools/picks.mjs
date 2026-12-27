#!/usr/bin/env node
// EXPERIMENT, not in the game: three against three; whoever faints is replaced by one the player picks, seeing what stands there or comes next, with its type.
//   node app/tools/picks.mjs
import { fork } from 'node:child_process';
import { SPECIES_TYPES, CHART } from '../js/types.js';
import { RULES } from '../js/rules.js';
import { rng } from '../js/battle.js';
import { FX, STRONG, VARIANTS, finals, fighter, enter, fight } from './effects.mjs';

const SETS = { 'no effects': { ...FX, on: null }, 'six strong effects': { ...FX, ...VARIANTS.six, ...STRONG } };
if (process.env.TYPES) { const [up, down, own, cap] = process.env.TYPES.split(',').map(Number); Object.assign(RULES.battle.effect, { super: up, weak: down }); RULES.battle.stab = own; RULES.battle.maxHitShare = cap; }  // how much types count: strong, weak, own type, most one hit takes
const PARTS = 12, me = process.argv[2], N = 1500;
const copy = (x) => ({ ...x });
const typeMult = (a, b) => CHART[a]?.[b] ?? 1;
// how the player picks: any / by type alone (what a child could do from the pictures) / knowing how each fight would go
const HOW = {
  any: (team, foe, r) => team[Math.floor(r() * team.length)],
  type: (team, foe, r) => { const v = (x) => typeMult(x.type, foe.type) - typeMult(foe.type, x.type) + x.hp / x.maxHp * 0.3 + r() * 0.01; return team.reduce((a, b) => (v(b) > v(a) ? b : a)); },
  knows: (team, foe, r, o) => { const v = (x) => { let c = 0; for (let i = 0; i < 24; i++) c += fight(copy(x), copy(foe), r, r, o).winner === 0; return c + x.hp / x.maxHp; }; return team.map((x) => [v(x), x]).sort((a, b) => b[0] - a[0])[0][1]; },
};
// when: 'faint' only when one's own faints; 'both' also when the other side's does (the one standing may stay or go)
function battle(A, B, how, lead, when, r, o) {
  const mine = A.map((x) => enter(x, r)), foes = B.map((x) => enter(x, r)); let cur = HOW[lead ? how : 'any'](mine, foes[0], r, o), picks = 0, k = 0;
  while (true) {
    const w = fight(cur, foes[k], r, r, o).winner; (w ? foes[k] : cur).slept = false;
    if (w === 0) { if (++k === foes.length) return [1, picks]; if (when === 'both' && mine.length > 1) { cur = HOW[how](mine, foes[k], r, o); picks++; } }
    else { mine.splice(mine.indexOf(cur), 1); if (!mine.length) return [0, picks]; if (mine.length > 1) picks++; cur = HOW[how](mine, foes[k], r, o); }
  }
}
const CASES = [['any', 0, 'faint'], ['type', 0, 'faint'], ['knows', 0, 'faint'], ['type', 0, 'both'], ['knows', 0, 'both'], ['type', 1, 'faint'], ['knows', 1, 'faint'], ['type', 1, 'both'], ['knows', 1, 'both']];
if (me !== undefined) {
  const out = {}; for (const [s, o] of Object.entries(SETS)) out[s] = CASES.map(([how, lead, when]) => { const t = rng(+me * 31 + 5), r = rng(+me * 31 + 6), one = () => { const d = finals[Math.floor(t() * finals.length)], y = SPECIES_TYPES[d]; return fighter(d, 50, y[Math.floor(t() * y.length)]); }; let w = 0, p = 0; for (let i = 0; i < N; i++) { const x = battle([one(), one(), one()], [one(), one(), one()], how, lead, when, r, o); w += x[0]; p += x[1]; } return [w / N, p / N]; });
  process.send(out, () => process.exit(0));
} else Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((ok, no) => { let got; fork(process.argv[1], [i]).on('message', (x) => { got = x; }).on('exit', () => (got ? ok(got) : no(new Error('part failed')))); }))).then((ps) => {
  for (const s of Object.keys(SETS)) { console.log(`${s} (${PARTS * N} battles each, +-0.7)`); CASES.forEach(([how, lead, when], i) => { const m = (j) => ps.reduce((a, p) => a + p[s][i][j], 0) / PARTS; console.log(`  picks: ${how.padEnd(5)} | first one: ${lead ? 'picked the same way' : 'any                '} | pick when ${when === 'both' ? 'either faints' : 'own faints   '} | wins ${(100 * m(0)).toFixed(1)}% | ${m(1).toFixed(1)} real picks`); }); }
});
