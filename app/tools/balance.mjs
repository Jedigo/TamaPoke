#!/usr/bin/env node
// Balance lab: runs the real game formulas (js/growth.js, js/battle.js).
//   node app/tools/balance.mjs scaling   linear vs compound training
//   node app/tools/balance.mjs speed     how strong extra turns should be
//   node app/tools/balance.mjs matrix    build vs build win rates (current rules)
//   node app/tools/balance.mjs pace      battles/sessions/time to reach milestones
//   node app/tools/balance.mjs combat    fight length, charged attacks, matchups
//   node app/tools/balance.mjs ladder    win chance per stage for typical pets
import { DEX } from '../js/data.js';
import { RULES } from '../js/rules.js';
import { SPECIES_TYPES } from '../js/types.js';
import { MOVES } from '../js/moves.js';
import { makeFighter, simulate, effectMult, stageInfo, wildFighter, stageLevel, rng } from '../js/battle.js';
import { addXp, battleXp, trainingXp, baseStat, trainingMult, noTraining } from '../js/growth.js';

const rand = rng(20261212);
const T = (hp, atk, def, spe) => ({ hp, atk, def, spe });
export const BUILDS = {
  even: T(25, 25, 25, 25), 'atk+spe': T(0, 50, 0, 50), 'atk+def': T(0, 50, 50, 0), 'atk+hp': T(50, 50, 0, 0),
  'hp+def': T(50, 0, 50, 0), 'hp+spe': T(50, 0, 0, 50), 'def+spe': T(0, 0, 50, 50),
  offense: T(10, 50, 10, 30), defense: T(40, 10, 50, 0),
};
const names = Object.keys(BUILDS);
const finals = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3);
const pick = (a) => a[Math.floor(rand() * a.length)];
const pct = (x) => `${Math.round(100 * x)}%`.padStart(5);
const duel = (a, b, n) => { let w = 0; for (let i = 0; i < n; i++) w += simulate(a, b, rand).winner === 0; return w / n; };
// a fighter with one of its possible types, at random
const any = (d, lv, t) => makeFighter(d, lv, t, { type: pick(SPECIES_TYPES[d]) });
// same species on both sides, averaged over every final species: only the build differs
function mirror(b1, b2, level, reps = 12) {
  let s = 0;
  for (const d of finals) s += duel(makeFighter(d, level, BUILDS[b1]), makeFighter(d, level, BUILDS[b2]), reps);
  return s / finals.length;
}
const table = (level, reps) => names.map((a) => names.map((b) => (a === b ? 0.5 : mirror(a, b, level, reps))));
const avg = (row, i) => row.reduce((n, v, j) => n + (j === i ? 0 : v), 0) / (row.length - 1);

function scaling() {
  const t = RULES.training, keep = { ...t };
  for (const [label, o] of [['linear 1/75', { scaling: 'linear', perPoint: 1 / 75 }], ['compound (x1.33 at 25)', { scaling: 'compound', perPoint: 1 / 75 }],
    ['linear 1/100', { scaling: 'linear', perPoint: 1 / 100 }]]) {
    Object.assign(t, o);
    console.log(`\n== ${label}: 25 pts x${trainingMult(25).toFixed(2)}, 50 pts x${trainingMult(50).toFixed(2)}`);
    for (const lv of [16, 36, 100]) console.log(`  Lv${String(lv).padEnd(4)}`, table(lv, 6).map((r, i) => `${names[i]} ${pct(avg(r, i)).trim()}`).join('  '));
    // species identity: how often does training overturn the natural order?
    let flips = 0, pairs = 0, over = 0;
    for (const a of finals) for (const b of finals) for (const k of ['atk', 'def', 'spe', 'hp']) {
      const x = baseStat(a, k, 100), y = baseStat(b, k, 100);
      if (x <= y) continue;
      pairs++;
      if (y * trainingMult(50) > x) flips++;
      if (y * trainingMult(50) > x * trainingMult(25)) over++;
    }
    console.log(`  a lower stat with 50 pts beats a higher untrained one in ${pct(flips / pairs).trim()} of species pairs, one with 25 pts in ${pct(over / pairs).trim()}`);
    const even = finals.map((d) => [d, finals.filter((e) => e !== d).reduce((n, e) => n + duel(makeFighter(d, 100, BUILDS.even), makeFighter(e, 100, BUILDS.even), 3), 0) / (finals.length - 1)]).sort((p, q) => p[1] - q[1]);
    const weak = even.slice(0, 15).map((e) => e[0]), strong = even.slice(-15).map((e) => e[0]);
    let best = 0, bestB = '';
    for (const b of names) { let s = 0; for (let i = 0; i < 1500; i++) s += duel(makeFighter(pick(weak), 100, BUILDS[b]), makeFighter(pick(strong), 100, BUILDS.even), 1); if (s / 1500 > best) { best = s / 1500; bestB = b; } }
    console.log(`  15 weakest species, best build (${bestB}) vs 15 strongest (even): ${pct(best).trim()}`);
  }
  Object.assign(t, keep);
}
function speed() {
  const b = RULES.battle, keep = [b.extraTurns, b.dodge.bySpeed];
  for (const e of [0, 0.2, 0.35, 0.5]) for (const d of [0.15, 0.3]) {
    b.extraTurns = e; b.dodge.bySpeed = d;
    console.log(`extraTurns ${e} dodge.bySpeed ${d}  `, table(60, 8).map((r, i) => `${names[i]} ${pct(avg(r, i)).trim()}`).join('  '));
  }
  [b.extraTurns, b.dodge.bySpeed] = keep;
}
function matrix() {
  for (const lv of [16, 100]) {
    console.log(`\nLv${lv}: row build's win rate vs column build (same species)`);
    console.log(' '.repeat(9) + names.map((n) => n.slice(0, 7).padStart(8)).join('') + '     avg  worst');
    table(lv, 25).forEach((r, i) => console.log(names[i].padEnd(9) + r.map((v, j) => (i === j ? '-' : pct(v).trim()).padStart(8)).join('') + `   ${pct(avg(r, i))}  ${pct(Math.min(...r.filter((_, j) => j !== i)))}`));
  }
}
function pace() {
  const t = RULES.training, SEC = { battle: 25, train: 20 };  // rough seconds each, including menus
  for (const [label, B, S] of [['light', 5, 8], ['middle', 8, 12], ['active', 14, 16]]) {
    let s = { level: 1, xp: 0 }, b = 0, n = 0, pts = 0; const hit = {};
    for (let i = 0; s.level < RULES.growth.maxLevel && i < 5000; i++) {
      const day = ((i + 1) / (B + S)).toFixed(1), isB = ((i % (B + S)) * B) % (B + S) < B, was = s.level;
      if (isB) { b++; s = addXp(s.level, s.xp, battleXp(s.level, b % 10 < 7)); } else { n++; s = addXp(s.level, s.xp, trainingXp(s.level)); pts += t.points.good; }
      const note = `day ${day}, ${b}b+${n}t, ~${Math.round((b * SEC.battle + n * SEC.train) / 60)} min`;
      if (pts >= t.totalCap && !hit.full) hit.full = note;
      for (const m of RULES.growth.milestones) if (was < m && s.level >= m) hit[`Lv${m}`] = note;
    }
    console.log(`${label} (${B} battles + ${S} sessions/day, 70% wins):`); for (const k in hit) console.log(`   ${k.padEnd(6)} ${hit[k]}`);
  }
}
function ladder() {
  const s = RULES.training.totalCap / 4;
  console.log('stage  wild                 even-level pet, same training | pet 3 levels above | untrained at same level');
  for (let n = 1; n <= RULES.battle.stages; n++) {
    const i = stageInfo(n), foe = wildFighter(n), t = Math.round(s * Math.min(1, i.level / 36)), lv = i.level;
    const pool = lv < 16 ? DEX.map((_, d) => d).filter((d) => d && DEX[d].rarity === 1) : finals;
    const win = (l, tr) => { let w = 0; for (let k = 0; k < 600; k++) w += duel(any(pick(pool), Math.min(100, l), tr), foe, 1); return pct(w / 600); };
    console.log(`${String(n).padStart(3)}${i.boss ? '*' : ' '}  #${String(i.dex).padStart(3)} Lv${String(lv).padEnd(4)}        ${win(lv, T(t, t, t, t))}   |   ${win(lv + 3, T(t, t, t, t))}   |   ${win(lv, noTraining())}`);
  }
}
// fight length, how often charged attacks happen, and what types and categories are worth
function combat() {
  const even = T(15, 15, 15, 15);
  for (const lv of [3, 7, 10, 15, 30, 50, 75, 100]) {
    let ev = 0, ch = 0, some = 0, dmg = 0, cd = 0; const N = 4000;
    for (let i = 0; i < N; i++) {
      const s = simulate(any(pick(finals), lv, even), any(pick(finals), lv, even), rand), c = s.events.filter((e) => MOVES[e.move].kind === 'charged');
      ev += s.events.length; ch += c.length; some += c.length > 0; for (const e of s.events) dmg += e.dmg; for (const e of c) cd += e.dmg;
    }
    console.log(`Lv${String(lv).padEnd(4)} ${(ev / N).toFixed(1)} attacks per fight, ${(ch / N).toFixed(2)} of them charged; ${pct(some / N).trim()} of fights have one; ${pct(cd / dmg).trim()} of the damage`);
  }
  // what the matchup is worth: the same two species, only the defender's chosen type differs
  const bins = {};
  for (let i = 0; i < 1500; i++) {
    const a = pick(finals), b = pick(finals), me = any(a, 50, even);
    for (const type of SPECIES_TYPES[b]) {
      const foe = makeFighter(b, 50, even, { type }), best = (x, y) => Math.max(...x.moves.map((m) => effectMult(m.type, y.type)));
      const k = `my best attack x${best(me, foe)}, its best x${best(foe, me)}`, w = duel(me, foe, 20); (bins[k] ??= []).push(w);
    }
  }
  console.log('\nwin rate at Lv50 by matchup'); for (const k of Object.keys(bins).sort()) if (bins[k].length > 25) console.log(`  ${k}: ${pct(bins[k].reduce((n, x) => n + x, 0) / bins[k].length)} (${bins[k].length})`);
  const rate = (pool) => { let w = 0; for (let i = 0; i < 6000; i++) w += duel(any(pick(pool), 50, even), any(pick(finals), 50, even), 1); return pct(w / 6000); };
  const phys = finals.filter((d) => MOVES_OF(d) === 'physical'), spec = finals.filter((d) => MOVES_OF(d) === 'special');
  console.log(`\nwith a physical charged attack (${phys.length} species) ${rate(phys)}, special (${spec.length}) ${rate(spec)}`);
  const each = finals.map((d) => [d, rate([d])]).sort((x, y) => parseInt(x[1]) - parseInt(y[1]));
  console.log('weakest', each.slice(0, 6).map((e) => `#${e[0]}${e[1]}`).join(' '), ' strongest', each.slice(-6).map((e) => `#${e[0]}${e[1]}`).join(' '));
}
const MOVES_OF = (d) => makeFighter(d, 10).moves[2].cat;
const run = { combat, scaling, speed, matrix, pace, ladder }[process.argv[2]];
if (run) run(); else console.log('usage: balance.mjs combat|scaling|speed|matrix|pace|ladder');
