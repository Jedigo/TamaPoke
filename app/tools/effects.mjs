#!/usr/bin/env node
// EXPERIMENT, not in the game: poison, burn, paralysis and sleep, fighting styles, and teams of three.
// The fight below is battle.js simulate() with those added; `check` proves that without them it is the same.
//   node app/tools/effects.mjs check | effects | styles | species | teams | sweep
import { DEX } from '../js/data.js';
import { RULES } from '../js/rules.js';
import { SPECIES_TYPES } from '../js/types.js';
import { MOVES, moveAcc, moveCharge } from '../js/moves.js';
import { readFileSync } from 'node:fs';
import { makeFighter, simulate, basicOdds, moveForce, effectKind, rng } from '../js/battle.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), T = (n) => ({ hp: n, atk: n, def: n, spe: n });
// which attacks can cause what: by the attack's type
export const CAUSES = { poison: 'poison', fire: 'burn', electric: 'para', psychic: 'sleep', ghost: 'sleep' };
const SAFE = { poison: 'poison', fire: 'burn', electric: 'para', grass: 'seed', water: 'soak', ice: 'chill' };  // a type its own effect doesn't work on
export const FX = {
  chance: { basic: 0.2, charged: 0.6 },
  poison: { first: 0.04, more: 0.02, most: 0.12 },  // of its max HP after each of its turns
  burn: { phys: 0.75, spec: 0.88, hurt: 0.02 },  // hurt: of its max HP after each of its turns
  para: { speed: 0.6, skip: 0 },
  sleep: { turns: [1, 2] },
  seed: { share: 0.035 },                        // of its max HP a turn, and the other side gets it
  soak: { weak: 0.95 },                          // hits a bit softer; electric and ice hit it harder (JOBS)
  chill: { speed: 0.7, weak: 0.95 }, open: { taken: 1.12 }, daze: { miss: 0.15 },  // only to see whether nine are better than six
};
// numbers alone never made the styles beat each other in a circle (tried 72 settings), so the right one gets a bonus
// a job for each of the 18 types: six cause something, six hit harder because of something, the rest turn it around, cure it or resist it
const SIX = { poison: 'poison', fire: 'burn', electric: 'para', psychic: 'sleep', grass: 'seed', water: 'soak' };
const JOBS = { x: 1.4, own: 1.3, tough: 0.5,
  cash: { ghost: 'any', dark: 'any', fighting: ['para', 'sleep', 'open'], ice: ['soak'], electric: ['soak'], bug: ['poison', 'seed'], flying: ['burn', 'seed', 'daze'] },
  turn: ['normal', 'dragon'], cure: ['fairy'], hard: ['rock', 'steel', 'ground'] };
const NINE = { ...SIX, ice: 'chill', fighting: 'open', dark: 'open', ground: 'daze', rock: 'daze' }, KINDS = ['poison', 'burn', 'para', 'sleep', 'seed', 'soak', 'chill', 'open', 'daze'];
export const VARIANTS = { off: { on: null }, four: { on: KINDS }, six: { on: KINDS, causes: { ...SIX, ghost: 'sleep' } }, 'six+jobs': { on: KINDS, causes: SIX, jobs: JOBS },
  nine: { on: KINDS, causes: { ...NINE, ghost: 'sleep' } }, 'nine+jobs': { on: KINDS, causes: NINE, jobs: JOBS } };
// six moves of our own (tricks.mjs): one per Pokemon, x.trick; plain is only the yardstick
export const TRICKS = { plain: { x: 1.15 }, handover: { share: 1 }, spread: {}, holdon: { hp: 1 }, payback: { each: 0.17, most: 0.7 }, burst: { x: 2.4, cap: 0.65 }, opener: { x: 2.2, after: 1 } };
export const STRONG = { chance: { basic: 0.35, charged: 0.9 }, poison: { first: 0.05, more: 0.03, most: 0.17 }, burn: { phys: 0.65, spec: 0.8, hurt: 0.03 }, para: { speed: 0.45, skip: 0.1 }, seed: { share: 0.055 } };
export const EDGE = { x: 1.12, beats: { attack: 'tricky', tricky: 'defend', defend: 'attack' } };
export const STYLES = {
  none: { hit: 1, taken: 1, fx: 1 },
  attack: { hit: 1.12, taken: 1.1, fx: 0.5 },
  defend: { hit: 0.92, taken: 0.9, fx: 1 },
  tricky: { hit: 1, taken: 1.02, fx: 2, crit: 2.5 },  // crit: for those without an attack that causes something
};
export const fighter = (dex, lv, type, style = 'none', train = 15) => ({ ...makeFighter(dex, lv, T(train), { type }), style });

// one side of a fight as it goes on: HP, charge and effect stay when the next one jumps in
export const enter = (x, rand) => { const k = 1 - RULES.battle.form + rand() * 2 * RULES.battle.form; return { known: x, hp: x.hp, charge: 0, fx: '', n: 0, slept: false, anger: 0, opened: false, held: false, ...Object.fromEntries(['atk', 'def', 'spa', 'spd', 'spe'].map((s) => [s, x[s] * k])), level: x.level, maxHp: x.maxHp, type: x.type }; };
export function fight(A, B, rand, luck, o) {
  const cfg = RULES.battle, S = [A, B], known = [A.known, B.known]; let turns = 0;
  const basics = known.map((x) => x.moves.filter((m) => m.kind === 'basic')), charged = known.map((x) => x.moves.find((m) => m.kind === 'charged'));
  const odds = [0, 1].map((i) => basicOdds(basics[i], known[i], known[1 - i])), fill = (i, n) => { if (charged[i]) S[i].charge = Math.min(cfg.charge.max, S[i].charge + n); };
  const jobs = o.jobs, causes = o.causes || CAUSES, spe = (x) => x.spe * (x.fx === 'para' ? o.para.speed : x.fx === 'chill' ? o.chill.speed : 1), sty = (i) => STYLES[known[i].style || 'none'];
  const act = (i) => {
    const j = 1 - i, me = S[i], foe = S[j], d = cfg.dodge; turns++;
    if (me.fx === 'sleep') { if (--me.n <= 0) me.fx = ''; return; }
    if (me.fx === 'para' && o.para.skip && luck() < o.para.skip) return;
    let move; if (charged[i] && me.charge >= moveCharge(charged[i])) { move = charged[i]; me.charge = 0; } else move = basics[i].length > 1 && rand() >= odds[i][0] ? basics[i][1] : basics[i][0];
    if (o.smart && basics[i].length > 1 && move.kind === 'basic') {  // set up when there is nothing on the other one, use it when there is
      const c = (m) => jobs && jobs.cash[m.type], good = basics[i].filter((m) => (foe.fx ? c(m) && (c(m) === 'any' || c(m).includes(foe.fx)) : causes[m.type] && SAFE[foe.type] !== causes[m.type]));
      if (good.length === 1 && luck() < 0.85) move = good[0];
    }
    const dodge = clamp(d.base + ((spe(foe) - spe(me)) / (spe(foe) + spe(me))) * d.bySpeed, d.min, d.max);
    if (rand() < 1 - (1 - dodge) * moveAcc(move)) return;
    if (me.fx === 'daze' && luck() < o.daze.miss) return;
    const crit = rand() < cfg.critChance * (sty(i).crit && !known[i].moves.some((m) => CAUSES[m.type]) ? sty(i).crit : 1), swing = 1 - cfg.randomness + rand() * 2 * cfg.randomness, burnt = me.fx === 'burn' ? (move.cat === 'special' ? o.burn.spec : o.burn.phys) : 1;
    let dmg = (cfg.power.base + cfg.power.perLevel * me.level) * moveForce(move, me, foe) * swing * (crit ? cfg.critMult : 1) * burnt * sty(i).hit * sty(j).taken * (EDGE.beats[known[i].style] === known[j].style ? EDGE.x : 1);
    if (me.fx === 'soak') dmg *= o.soak.weak; if (me.fx === 'chill') dmg *= o.chill.weak; if (foe.fx === 'open') dmg *= o.open.taken;
    if (jobs) { const c = jobs.cash[move.type]; if (foe.fx && c && (c === 'any' || c.includes(foe.fx))) { dmg *= jobs.x; if (o.count) o.count.cash = (o.count.cash || 0) + 1; } if (me.fx && jobs.turn.includes(move.type)) dmg *= jobs.own; if (me.fx && jobs.cure.includes(move.type) && luck() < o.chance[move.kind]) me.fx = ''; }
    const t = known[i].trick, burst = t === 'burst' && move.kind === 'charged' && foe.fx;
    if (t === 'plain') dmg *= TRICKS.plain.x; if (burst) dmg *= TRICKS.burst.x;
    if (t === 'payback') { dmg *= 1 + Math.min(TRICKS.payback.most, TRICKS.payback.each * me.anger); me.anger = 0; }
    if (t === 'opener') { dmg *= me.opened ? TRICKS.opener.after : TRICKS.opener.x; me.opened = true; }
    dmg = Math.max(1, Math.round(Math.min(dmg, foe.maxHp * (burst ? TRICKS.burst.cap : cfg.maxHitShare))));
    foe.hp = Math.max(0, foe.hp - dmg); foe.anger++;
    if (!foe.hp && known[j].trick === 'holdon' && !foe.held) { foe.held = true; foe.hp = TRICKS.holdon.hp; }
    if (move.kind === 'basic') fill(i, cfg.charge.hit); fill(j, cfg.charge.taken);
    const e = o.on && causes[move.type];
    if (e && o.on.includes(e) && foe.hp > 0 && !foe.fx && SAFE[foe.type] !== e && !(e === 'sleep' && foe.slept) && luck() < o.chance[move.kind] * sty(i).fx * (jobs && jobs.hard.includes(foe.type) ? jobs.tough : 1)) {
      foe.fx = e; foe.n = 0; o.count && (o.count[e] = (o.count[e] || 0) + 1);
      if (e === 'sleep') { foe.slept = true; foe.n = o.sleep.turns[0] + Math.floor(luck() * (o.sleep.turns[1] - o.sleep.turns[0] + 1)); }
    }
    if (burst) { foe.fx = ''; foe.n = 0; }
  };
  const after = (i) => { const x = S[i]; if (x.hp <= 0) return;
    if (x.fx === 'poison') { const p = o.poison; x.hp = Math.max(0, x.hp - Math.max(1, Math.round(x.maxHp * Math.min(p.most, p.first + p.more * x.n++)))); }
    if (x.fx === 'seed') { const n = Math.min(x.hp, Math.max(1, Math.round(x.maxHp * o.seed.share))), y = S[1 - i]; x.hp -= n; if (y.hp > 0) y.hp = Math.min(y.maxHp, y.hp + n); }
    if (x.fx === 'burn' && o.burn.hurt) x.hp = Math.max(0, x.hp - Math.max(1, Math.round(x.maxHp * o.burn.hurt))); };
  const [a, b] = S, order = a.spe === b.spe ? (rand() < 0.5 ? [0, 1] : [1, 0]) : a.spe > b.spe ? [0, 1] : [1, 0], g = [0, 0];
  const gains = () => { const s = S.map(spe), top = Math.max(...s); return s.map((v) => Math.pow(v / top, cfg.extraTurns)); };
  g[order[1]] = 1 - gains()[order[1]];
  while (turns < 60 && a.hp > 0 && b.hp > 0) for (const i of order) { g[i] += gains()[i]; if (g[i] >= 1 - 1e-9 && a.hp > 0 && b.hp > 0) { g[i] -= 1; act(i); after(i); } }
  return { turns, winner: b.hp <= 0 ? 0 : a.hp <= 0 ? 1 : a.hp / a.maxHp >= b.hp / b.maxHp ? 0 : 1 };
}
export const one = (a, b, rand, luck, o) => fight(enter(a, rand), enter(b, rand), rand, luck, o);
// teams: the one left standing goes on as it is; clean = nothing stays on it between two fights
export function teams(A, B, rand, luck, o, clean = false) {
  const q = [A, B].map((t) => t.map((x) => enter(x, rand))), at = [0, 0]; let turns = 0;
  while (at[0] < A.length && at[1] < B.length) {
    const a = q[0][at[0]], b = q[1][at[1]], r = fight(a, b, rand, luck, o); turns += r.turns;
    at[1 - r.winner]++; const w = r.winner ? b : a; w.slept = false; if (clean) { w.fx = ''; w.n = 0; }
    const l = r.winner ? a : b, next = q[1 - r.winner][at[1 - r.winner]];
    if (next && l.known.trick === 'handover') next.charge = RULES.battle.charge.max * TRICKS.handover.share;
    if (next && l.fx && w.known.trick === 'spread' && (!TRICKS.spread.only || TRICKS.spread.only === l.fx) && SAFE[next.type] !== l.fx) { next.fx = l.fx; if (l.fx === 'sleep') { next.n = 1; next.slept = true; } }
  }
  return { winner: at[0] < A.length ? 0 : 1, turns };
}

const OFF = { ...FX, on: null }, ON = { ...FX, on: ['poison', 'burn', 'para', 'sleep'] };
export const finals = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3);
let rand = rng(1), luck = rng(2); const again = (s = 1) => { rand = rng(s * 7 + 1); luck = rng(s * 7 + 2); };
const pick = (a) => a[Math.floor(rand() * a.length)], pct = (x) => `${(100 * x).toFixed(1)}%`.padStart(6);
const any = (d = pick(finals), style, lv = 50) => fighter(d, lv, pick(SPECIES_TYPES[d]), style);
const has = (d, e) => makeFighter(d, 50).moves.some((m) => CAUSES[m.type] === e), effectOf = (d) => Object.values(CAUSES).find((e) => has(d, e)) || '';
const rate = (n, f) => { let w = 0; for (let i = 0; i < n; i++) w += f() === 0; return w / n; };

const DO = {
  check() {
    let same = 0; const N = 20000;
    for (let i = 0; i < N; i++) { const lv = 1 + (i % 50), a = any(undefined, 'none', lv), b = any(undefined, 'none', lv), x = simulate(a, b, rng(i)), y = one(a, b, rng(i), luck, OFF); same += x.winner === y.winner && x.events.length === y.turns; }
    console.log(`without effects and styles: ${same} of ${N} fights exactly as in the game`); if (same !== N) process.exitCode = 1;
  },
  effects() {  // what each is worth to the one that causes it, and against whom
    const N = 24000, st = (d) => makeFighter(d, 50, T(15)), third = (f) => { const s = [...finals].sort((x, y) => f(st(y)) - f(st(x))); return s.slice(0, Math.floor(s.length / 3)); };
    const foes = { everyone: finals, tough: third((s) => s.hp * (s.def + s.spd)), 'physical hitter': third((s) => (s.moves[2].cat === 'physical' ? s.atk : 0)), fast: third((s) => s.spe) };
    for (const e of ['poison', 'burn', 'para', 'sleep']) {
      const pool = finals.filter((d) => has(d, e)), row = [];
      for (const [k, list] of Object.entries(foes)) { const w = [OFF, { ...FX, on: [e], count: {} }].map((o) => { again(); const r = rate(N, () => one(any(pick(pool)), any(pick(list)), rand, luck, o).winner); return [r, o.count ? o.count[e] / N : 0]; }); row.push(`${k} ${pct(w[0][0])} -> ${pct(w[1][0])} (+${(100 * (w[1][0] - w[0][0])).toFixed(1)})`); if (k === 'everyone') row[0] += ` caused in ${pct(w[1][1]).trim()} of fights`; }
      console.log(`${e.padEnd(7)} ${String(pool.length).padStart(2)} species: ${row.join(' | ')}`);
    }
    for (const [n, o] of [['off', OFF], ['on', ON]]) { again(); let t = 0; for (let i = 0; i < N; i++) t += one(any(), any(), rand, luck, o).turns; console.log(`turns per fight, effects ${n}: ${(t / N).toFixed(1)}`); }
  },
  styles() {  // row against column
    const S = ['attack', 'defend', 'tricky'], w = finals.filter((d) => effectOf(d)), wo = finals.filter((d) => !effectOf(d));
    for (const [n, p] of [[`species with an effect (${w.length})`, w], [`without one (${wo.length})`, wo]]) {
      console.log(`${n}, against everyone:`); for (const s of S) { again(); console.log(`  ${s} ${S.map((t) => `v ${t} ${pct(rate(20000, () => one(any(pick(p), s), any(undefined, t), rand, luck, ON).winner))}`).join('  ')}`); }
    }
    const best = { attack: 0, defend: 0, tricky: 0 }; let gap = 0;
    for (const d of finals) { const r = S.map((s) => { again(d); return rate(1500, () => one(any(d, s), any(undefined, pick(S)), rand, luck, ON).winner); }), m = Math.max(...r); best[S[r.indexOf(m)]]++; gap += m - Math.min(...r); }
    console.log(`best style by species: ${JSON.stringify(best)}; best to worst style is ${pct(gap / finals.length).trim()} on average`);
  },
  species() {  // does somebody beat everything?
    const S = ['attack', 'defend', 'tricky'], out = [];
    for (const d of finals) for (const type of SPECIES_TYPES[d]) { again(d); const base = rate(2000, () => one(fighter(d, 50, type), any(), rand, luck, OFF).winner); for (const s of S) { again(d); out.push({ d, type, s, base, now: rate(2000, () => one(fighter(d, 50, type, s), any(undefined, pick(S)), rand, luck, ON).winner) }); } }
    const show = (x) => `${DEX[x.d].name} (${x.type}, ${x.s}) ${pct(x.base).trim()} -> ${pct(x.now).trim()}`;
    out.sort((x, y) => y.now - x.now); console.log(`strongest: ${out.slice(0, 8).map(show).join('; ')}`); console.log(`weakest: ${out.slice(-5).map(show).join('; ')}`);
    out.sort((x, y) => (y.now - y.base) - (x.now - x.base)); console.log(`won most: ${out.slice(0, 6).map(show).join('; ')}`);
  },
  plain() {  // everything without styles: only types, effects and the order
    const P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], three = () => [any(), any(), any()];
    for (const [n, o] of [['effects off', OFF], ['effects on', ON]]) {
      again(); const all = finals.flatMap((d) => SPECIES_TYPES[d].map((type) => [rate(2500, () => one(fighter(d, 50, type), any(), rand, luck, o).winner), `${DEX[d].name} (${type})`])).sort((x, y) => y[0] - x[0]);
      console.log(`${n}: strongest ${all.slice(0, 5).map((x) => `${x[1]} ${pct(x[0]).trim()}`).join(', ')}; above 80%: ${all.filter((x) => x[0] > 0.8).length}, below 20%: ${all.filter((x) => x[0] < 0.2).length} of ${all.length}`);
      const K = 1500, R = 24, w = [0, 0];
      again(3); for (let k = 0; k < K; k++) {
        const foe = three(), me = three(), best = P.map((p) => { const t = p.map((i) => me[i]), l = rng(k), m = rng(k + 1); let v = 0; for (let q = 0; q < 20; q++) v += teams(t, foe, l, m, o).winner === 0; return [v, t]; }).sort((x, y) => y[0] - x[0])[0][1];
        [me, best].forEach((t, i) => { w[i] += rate(R, () => teams(t, foe, rand, luck, o).winner); });
      }
      console.log(`  teams of three: any order ${pct(w[0] / K).trim()}, the best order against a team one can see ${pct(w[1] / K).trim()}`);
      // three picked out of six as well
      again(4); const v = [0, 0]; for (let k = 0; k < K; k++) {
        const foe = three(), six = [...three(), ...three()], tries = Array.from({ length: 40 }, () => { const b = [...six]; return [0, 1, 2].map(() => b.splice(Math.floor(rand() * b.length), 1)[0]); });
        const best = tries.map((t) => { const l = rng(k), m = rng(k + 1); let c = 0; for (let q = 0; q < 20; q++) c += teams(t, foe, l, m, o).winner === 0; return [c, t]; }).sort((x, y) => y[0] - x[0])[0][1];
        [tries[0], best].forEach((t, i) => { v[i] += rate(R, () => teams(t, foe, rand, luck, o).winner); });
      }
      console.log(`  choosing three of six and their order: ${pct(v[0] / K).trim()} -> ${pct(v[1] / K).trim()}`);
    }
  },
  jobs() {  // one of VARIANTS: who takes part, does planning pay, does anything beat everything. No styles
    const name = process.argv[3] || 'six+jobs', o = { ...FX, ...VARIANTS[name] }, causes = o.causes || CAUSES, types = (d) => makeFighter(d, 50).moves.map((m) => m.type), J = o.jobs;
    const P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], three = () => [any(), any(), any()], n = finals.length;
    const cause = o.on ? finals.filter((d) => types(d).some((t) => causes[t])) : [], part = J ? finals.filter((d) => types(d).some((t) => causes[t] || J.cash[t] || J.turn.includes(t) || J.cure.includes(t))) : cause;
    const solo = {}, all = finals.flatMap((d) => SPECIES_TYPES[d].map((type) => { again(d); const v = rate(1200, () => one(fighter(d, 50, type), any(), rand, luck, o).winner); solo[`${d}${type}`] = v; return [v, d, type]; })).sort((x, y) => y[0] - x[0]);
    again(); o.count = {}; let t = 0; for (let i = 0; i < 8000; i++) t += one(any(), any(), rand, luck, o).turns; const cash = (o.count.cash || 0) / 8000; o.count = null;
    const judge = (tm, foe, seed, q) => { const l = rng(seed), m = rng(seed + 1); let c = 0; for (let i = 0; i < q; i++) c += teams(tm, foe, l, m, o).winner === 0; return c / q; };
    const bestOf = (list, foe, seed) => list.map((x) => [judge(x, foe, seed, 24), x]).sort((x, y) => y[0] - x[0])[0][1], orders = (x) => P.map((p) => p.map((i) => x[i]));
    const trios = []; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) trios.push([a, b, c]);
    again(4); const K = 450, w = [0, 0, 0]; for (let k = 0; k < K; k++) {  // six to choose from: the three strongest anyhow / in the best order / the best three in the best order
      const foe = three(), six = [...three(), ...three()], strong = [...six].sort((x, y) => solo[`${y.dex}${y.type}`] - solo[`${x.dex}${x.type}`]).slice(0, 3);
      [strong, bestOf(orders(strong), foe, k), bestOf(trios.flatMap((q) => orders(q.map((i) => six[i]))), foe, k)].forEach((x, i) => { w[i] += judge(x, foe, 7e5 + k, 40); });
    }
    // set up first, use it after: the same two, both ways round, before the same third one
    let plan = ''; if (J) { const c = [0, 0]; again(6); const G = 700; for (let k = 0; k < G; k++) { let a, b, e; do { a = any(); e = a.moves.map((m) => causes[m.type]).find(Boolean); b = any(); } while (!e || !b.moves.some((m) => J.cash[m.type] && (J.cash[m.type] === 'any' || J.cash[m.type].includes(e))) || b.moves.some((m) => causes[m.type])); const foe = three(), z = any(); [[a, b, z], [b, a, z]].forEach((x, i) => { c[i] += judge(x, foe, k, 50); }); } plan = ` | the one that sets up first ${pct(c[0] / G).trim()}, after ${pct(c[1] / G).trim()}`; }
    // the best team there is, and the best answer to it
    again(8); const top = all.slice(0, 12).map((x) => fighter(x[1], 50, x[2])), foes = Array.from({ length: 60 }, three); let king = [0];
    for (let k = 0; k < 120; k++) { const b = [...top], x = [0, 1, 2].map(() => b.splice(Math.floor(rand() * b.length), 1)[0]), v = foes.reduce((q, f, i) => q + judge(x, f, i, 6), 0) / 60; if (v > king[0]) king = [v, x]; }
    const good = all.slice(0, 55).map((x) => fighter(x[1], 50, x[2])); let ans = [0]; for (let k = 0; k < 500; k++) { const x = [pick(good), pick(good), pick(good)]; let v = judge(x, king[1], k, 16); if (v > ans[0]) { v = judge(x, king[1], 5e5 + k, 250); if (v > ans[0]) ans = [v, x]; } }
    const nm = (x) => x.map((q) => `${DEX[q.dex].name}/${q.type}`).join('+');
    console.log(`${name}\n  cause something ${cause.length}/${n}, take part ${part.length}/${n}; ${(t / 8000).toFixed(1)} turns, used ${cash.toFixed(2)} times per fight; strongest ${all.slice(0, 3).map((x) => `${DEX[x[1]].name} ${pct(x[0]).trim()}`).join(', ')}; above 80%: ${all.filter((x) => x[0] > 0.8).length}, below 20%: ${all.filter((x) => x[0] < 0.2).length}\n  three strongest ${pct(w[0] / K).trim()} -> best order ${pct(w[1] / K).trim()} -> best three ${pct(w[2] / K).trim()} (planning +${(100 * (w[2] - w[0]) / K).toFixed(1)})${plan}\n  best team ${nm(king[1])} ${pct(king[0]).trim()} against any; best answer ${nm(ans[1])} beats it ${pct(ans[0]).trim()}`);
  },
  taught() {  // the player chooses which attacks they know: effects.mjs taught <variant[:strong,smart,long]> <folder with PokeAPI's moves.csv and pokemon_moves.csv>
    const [name, dir] = process.argv.slice(3), [base, flags = ''] = name.split(':'), strong = flags.includes('strong'), o = { ...FX, ...VARIANTS[base], smart: flags.includes('smart') };
    if (!VARIANTS[base]) throw new Error(`no variant ${base}`);
    if (flags.includes('long')) RULES.battle.power = { base: 3.4 / 1.6, perLevel: 0.34 / 1.6 };  // fights 1.6 times as long
    if (strong) Object.assign(o, STRONG, { jobs: o.jobs && { ...o.jobs, x: 1.7 } });
    const id = Object.fromEntries(readFileSync(`${dir}/moves.csv`, 'utf8').split('\n').slice(1).map((l) => l.split(',')).map((c) => [c[0], c[1]])), can = DEX.map(() => new Set());
    for (const l of readFileSync(`${dir}/pokemon_moves.csv`, 'utf8').split('\n').slice(1)) { const c = l.split(','); if (+c[0] && +c[0] < 152 && MOVES[id[c[2]]]) can[c[0]].add(id[c[2]]); }
    const list = (d, k) => { const own = makeFighter(d, 50).moves.map((m) => m.id); return [...new Set([...can[d], ...own])].map((m) => MOVES[m]).filter((m) => m.kind === k); };
    const teach = (x) => { const b = [...list(x.dex, 'basic')], c = list(x.dex, 'charged'), one = pick(b); b.splice(b.indexOf(one), 1); return { ...x, moves: [one, ...(b.length ? [pick(b)] : []), pick(c)] }; };
    const plainBest = (x) => { const v = (m) => (m.type === x.type ? 1.1 : 1) * (m.cat === 'special' ? x.spa : x.atk), top = (k) => list(x.dex, k).sort((p, q) => v(q) - v(p)); const b = top('basic'); return { ...x, moves: [b[0], ...(b[1] ? [b[1]] : []), top('charged')[0]] }; };
    const P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], three = () => [any(), any(), any()];
    const judge = (tm, foe, seed, q) => { const l = rng(seed), m = rng(seed + 1); let c = 0; for (let i = 0; i < q; i++) c += teams(tm, foe, l, m, o).winner === 0; return c / q; };
    const best = (xs, foe, k) => xs.map((x) => [judge(x, foe, k, 20), x]).sort((x, y) => y[0] - x[0]).slice(0, 6).map(([, x]) => [judge(x, foe, 3e5 + k, 90), x]).sort((x, y) => y[0] - x[0])[0][1];
    again(11); const K = 330, w = [0, 0, 0, 0], use = {}; const N = 60;
    for (let k = 0; k < K; k++) {
      const foe = three(), me = three(), a = best(P.map((p) => p.map((i) => me[i])), foe, k), b = best(P.map((p) => p.map((i) => plainBest(me[i]))), foe, k), c = best([b, a, ...Array.from({ length: 110 }, () => pick(P).map((i) => teach(me[i])))], foe, k);
      [me, a, b].forEach((x, i) => { w[i] += judge(x, foe, 7e5 + k, N); }); o.count = use; w[3] += judge(c, foe, 7e5 + k, N); o.count = null;
    }
    const q = w.map((x) => pct(x / K).trim()), team = K * N, fx = Object.entries(use).filter(([n]) => n !== 'cash').reduce((n, x) => n + x[1], 0);
    console.log(`${name.padEnd(27)} as they are ${q[0]}, best order ${q[1]}, simply the strongest attacks ${q[2]}, attacks chosen for this team ${q[3]} (choosing them well +${(100 * (w[3] - w[2]) / K).toFixed(1)}) | in a team fight then: ${(fx / team).toFixed(1)} effects, ${((use.cash || 0) / team).toFixed(1)} combo hits`);
  },
  sweep() {  // how big the bonus should be
    const S = ['attack', 'defend', 'tricky'];
    for (const x of [1, 1.06, 1.12, 1.18, 1.25]) { EDGE.x = x; console.log(`bonus x${x}: ${S.map((a) => { again(); return `${a} beats ${EDGE.beats[a]} ${pct(rate(20000, () => one(any(undefined, a), any(undefined, EDGE.beats[a]), rand, luck, ON).winner)).trim()}`; }).join(', ')}`); }
  },
  teams() {
    const S = ['attack', 'defend', 'tricky'], P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], full = (d) => { const s = pick(S); return any(d, s); };
    for (const [n, o, clean] of [['effects off', OFF, false], ['effects, gone between fights', ON, true], ['effects stay on', ON, false]]) {
      again(5); let gap = 0, t = 0; const K = 250, R = 150;
      for (let k = 0; k < K; k++) { const me = [full(), full(), full()], foe = [full(), full(), full()], r = P.map((p) => rate(R, () => { const x = teams(p.map((i) => me[i]), foe, rand, luck, o, clean); t += x.turns; return x.winner; })); gap += Math.max(...r) - Math.min(...r); }
      const noise = 2.53 * Math.sqrt(0.2 / R); console.log(`${n}: best to worst order ${pct(gap / K).trim()} (chance alone would show up to about ${pct(noise).trim()}), ${(t / K / R / 6).toFixed(1)} turns`);
    }
    // what a player who looks at the other team can gain: the right style for each, then also the right order
    for (const [n, how] of [['anything', 0], ['the right styles', 1], ['the right styles and order', 2]]) {
      again(3); const beat = (s) => S.find((x) => EDGE.beats[x] === s); let w = 0; const K = 700, R = 24;
      for (let k = 0; k < K; k++) {
        const foe = [full(), full(), full()]; let me = [full(), full(), full()];
        if (how) me = me.map((x, i) => ({ ...x, style: beat(foe[i].style) }));
        if (how > 1) me = P.map((p) => p.map((i, at) => ({ ...me[i], style: beat(foe[at].style) }))).map((t) => { const l = rng(k), m = rng(k + 1); let v = 0; for (let q = 0; q < 20; q++) v += teams(t, foe, l, m, ON).winner === 0; return [v, t]; }).sort((x, y) => y[0] - x[0])[0][1];
        w += rate(R, () => teams(me, foe, rand, luck, ON).winner);
      }
      console.log(`choosing ${n}: the team wins ${pct(w / K)}`);
    }
    // a weaker one, 8 levels below: what is it worth as the first of three?
    const pois = finals.filter((d) => has(d, 'poison')), plain = finals.filter((d) => !effectOf(d)), N = 30000;
    for (const [n, pool, style, o] of [['no effect, first', plain, 'attack', ON], ['poisoner (tricky), first', pois, 'tricky', ON], ['the same, effects off', pois, 'tricky', OFF]]) { again(9); console.log(`8 levels below, ${n}: the team wins ${pct(rate(N, () => teams([any(pick(pool), style, 42), full(), full()], [full(), full(), full()], rand, luck, o).winner))}`); }
    for (const at of [0, 1, 2]) { again(9); console.log(`poisoner as number ${at + 1}: ${pct(rate(N, () => { const m = [full(), full()]; m.splice(at, 0, any(pick(pois), 'tricky')); return teams(m, [full(), full(), full()], rand, luck, ON).winner; }))}`); }
  },
};
const run = DO[process.argv[2]]; if (run) run(); else if (process.argv[1]?.endsWith('effects.mjs')) console.log(`usage: effects.mjs ${Object.keys(DO).join('|')}`);
