#!/usr/bin/env node
// EXPERIMENT, not in the game: poison, burn, paralysis and sleep, fighting styles, and teams of three.
// The fight below is battle.js simulate() with those added; `check` proves that without them it is the same.
//   node app/tools/effects.mjs check | effects | styles | species | teams | sweep
import { DEX } from '../js/data.js';
import { RULES } from '../js/rules.js';
import { SPECIES_TYPES } from '../js/types.js';
import { moveAcc, moveCharge } from '../js/moves.js';
import { makeFighter, simulate, basicOdds, moveForce, effectKind, rng } from '../js/battle.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), T = (n) => ({ hp: n, atk: n, def: n, spe: n });
// which attacks can cause what: by the attack's type
export const CAUSES = { poison: 'poison', fire: 'burn', electric: 'para', psychic: 'sleep', ghost: 'sleep' };
const SAFE = { poison: 'poison', fire: 'burn', electric: 'para' };  // a type its own effect doesn't work on
export const FX = {
  chance: { basic: 0.2, charged: 0.6 },
  poison: { first: 0.04, more: 0.02, most: 0.12 },  // of its max HP after each of its turns
  burn: { phys: 0.75, spec: 0.88, hurt: 0.02 },  // hurt: of its max HP after each of its turns
  para: { speed: 0.6, skip: 0 },
  sleep: { turns: [1, 2] },
};
// numbers alone never made the styles beat each other in a circle (tried 72 settings), so the right one gets a bonus
export const EDGE = { x: 1.12, beats: { attack: 'tricky', tricky: 'defend', defend: 'attack' } };
export const STYLES = {
  none: { hit: 1, taken: 1, fx: 1 },
  attack: { hit: 1.12, taken: 1.1, fx: 0.5 },
  defend: { hit: 0.92, taken: 0.9, fx: 1 },
  tricky: { hit: 1, taken: 1.02, fx: 2, crit: 2.5 },  // crit: for those without an attack that causes something
};
export const fighter = (dex, lv, type, style = 'none', train = 15) => ({ ...makeFighter(dex, lv, T(train), { type }), style });

// one side of a fight as it goes on: HP, charge and effect stay when the next one jumps in
const enter = (x, rand) => { const k = 1 - RULES.battle.form + rand() * 2 * RULES.battle.form; return { known: x, hp: x.hp, charge: 0, fx: '', n: 0, slept: false, ...Object.fromEntries(['atk', 'def', 'spa', 'spd', 'spe'].map((s) => [s, x[s] * k])), level: x.level, maxHp: x.maxHp, type: x.type }; };
export function fight(A, B, rand, luck, o) {
  const cfg = RULES.battle, S = [A, B], known = [A.known, B.known]; let turns = 0;
  const basics = known.map((x) => x.moves.filter((m) => m.kind === 'basic')), charged = known.map((x) => x.moves.find((m) => m.kind === 'charged'));
  const odds = [0, 1].map((i) => basicOdds(basics[i], known[i], known[1 - i])), fill = (i, n) => { if (charged[i]) S[i].charge = Math.min(cfg.charge.max, S[i].charge + n); };
  const spe = (x) => x.spe * (x.fx === 'para' ? o.para.speed : 1), sty = (i) => STYLES[known[i].style || 'none'];
  const act = (i) => {
    const j = 1 - i, me = S[i], foe = S[j], d = cfg.dodge; turns++;
    if (me.fx === 'sleep') { if (--me.n <= 0) me.fx = ''; return; }
    if (me.fx === 'para' && o.para.skip && luck() < o.para.skip) return;
    let move; if (charged[i] && me.charge >= moveCharge(charged[i])) { move = charged[i]; me.charge = 0; } else move = basics[i].length > 1 && rand() >= odds[i][0] ? basics[i][1] : basics[i][0];
    const dodge = clamp(d.base + ((spe(foe) - spe(me)) / (spe(foe) + spe(me))) * d.bySpeed, d.min, d.max);
    if (rand() < 1 - (1 - dodge) * moveAcc(move)) return;
    const crit = rand() < cfg.critChance * (sty(i).crit && !known[i].moves.some((m) => CAUSES[m.type]) ? sty(i).crit : 1), swing = 1 - cfg.randomness + rand() * 2 * cfg.randomness, burnt = me.fx === 'burn' ? (move.cat === 'special' ? o.burn.spec : o.burn.phys) : 1;
    let dmg = (cfg.power.base + cfg.power.perLevel * me.level) * moveForce(move, me, foe) * swing * (crit ? cfg.critMult : 1) * burnt * sty(i).hit * sty(j).taken * (EDGE.beats[known[i].style] === known[j].style ? EDGE.x : 1);
    dmg = Math.max(1, Math.round(Math.min(dmg, foe.maxHp * cfg.maxHitShare)));
    foe.hp = Math.max(0, foe.hp - dmg);
    if (move.kind === 'basic') fill(i, cfg.charge.hit); fill(j, cfg.charge.taken);
    const e = o.on && CAUSES[move.type];
    if (e && o.on.includes(e) && foe.hp > 0 && !foe.fx && SAFE[foe.type] !== e && !(e === 'sleep' && foe.slept) && luck() < o.chance[move.kind] * sty(i).fx) {
      foe.fx = e; foe.n = 0; o.count && (o.count[e] = (o.count[e] || 0) + 1);
      if (e === 'sleep') { foe.slept = true; foe.n = o.sleep.turns[0] + Math.floor(luck() * (o.sleep.turns[1] - o.sleep.turns[0] + 1)); }
    }
  };
  const after = (i) => { const x = S[i]; if (x.hp <= 0) return;
    if (x.fx === 'poison') { const p = o.poison; x.hp = Math.max(0, x.hp - Math.max(1, Math.round(x.maxHp * Math.min(p.most, p.first + p.more * x.n++)))); }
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
  }
  return { winner: at[0] < A.length ? 0 : 1, turns };
}

const OFF = { ...FX, on: null }, ON = { ...FX, on: ['poison', 'burn', 'para', 'sleep'] };
const finals = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3);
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
