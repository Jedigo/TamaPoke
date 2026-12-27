#!/usr/bin/env node
// EXPERIMENT, not in the game: six moves of our own for teams of three (TRICKS in effects.mjs), fights as there.
// Six strong effects, set up on purpose, fights 1.6 times as long. Runs in parts at the same time.
//   node app/tools/tricks.mjs worth <file> | alone <file> | choose <file> | top <file> | style <file>     (worth writes the file, the others read it)
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { DEX } from '../js/data.js';
import { RULES } from '../js/rules.js';
import { SPECIES_TYPES } from '../js/types.js';
import { rng } from '../js/battle.js';
import { FX, STRONG, VARIANTS, TRICKS, STYLES, finals, fighter, one, teams } from './effects.mjs';

const [cmd, file, part] = process.argv.slice(2), PARTS = 14, me = +part;
RULES.battle.power = { base: 3.4 / 1.6, perLevel: 0.34 / 1.6 };
if (process.env.TRY) for (const [k, v] of Object.entries(JSON.parse(process.env.TRY))) Object.assign(TRICKS[k], v);  // other strengths, to even them out
const o = { ...FX, ...VARIANTS.six, ...STRONG, smart: true };
const OURS = process.env.SET ? process.env.SET.split(',') : Object.keys(TRICKS).filter((t) => t !== 'plain'), ALL = ['none', 'plain', ...OURS], STY = ['attack', 'defend', 'tricky'];
const P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], KINDS = finals.flatMap((d) => SPECIES_TYPES[d].map((t) => [d, t]));
let rand = rng(1); const pick = (a) => a[Math.floor(rand() * a.length)], key = (x) => `${x.dex}${x.type}`;
const any = (trick, style) => { const [d, t] = pick(KINDS); return { ...fighter(d, 50, t, style || 'none'), trick: trick || 'none' }; };
const foes = (sty) => [0, 1, 2].map(() => any(pick(OURS), sty && pick(STY)));
const judge = (tm, foe, seed, q) => { const l = rng(seed * 2 + 11), m = rng(seed * 2 + 12); let c = 0; for (let i = 0; i < q; i++) c += teams(tm, foe, l, m, o).winner === 0; return c / q; };
// the best of many: a rough look at all, a closer one at the good ones; what comes out is measured again with other luck
const best = (xs, foe, k) => { let l = xs; for (const [q, keep] of [[14, 60], [60, 12], [240, 1]]) { if (l.length > 1) l = l.map((x) => [judge(x, foe, k * 10 + q, q), x]).sort((a, b) => b[0] - a[0]).slice(0, keep).map((x) => x[1]); } return l[0]; };
const orders = (x) => P.map((p) => p.map((i) => x[i])), give = (x, trick) => ({ ...x, trick });
const three = (f) => f.flatMap((a) => f.flatMap((b) => f.map((c) => [a, b, c])));
const real = (tm, foe, k) => judge(tm, foe, 9e6 + k, 400);
const pct = (x) => `${(100 * x).toFixed(1)}%`, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, err = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2)) / a.length); };
const plus = (a) => `${mean(a) >= 0 ? '+' : ''}${(100 * mean(a)).toFixed(1)} (+-${(200 * err(a)).toFixed(1)})`;
const table = () => JSON.parse(readFileSync(file, 'utf8')), usual = (w, x, set) => set.reduce((a, b) => (w[key(x)][b] > w[key(x)][a] ? b : a));

const DO = {
  worth: {  // what a move is worth to each Pokemon on average, anywhere in a random team
    part() { const out = {}; KINDS.forEach(([d, t], i) => { if (i % PARTS !== me) return; const r = out[`${d}${t}`] = {};
      for (const [set, sty] of [[ALL, false], [STY, true]]) for (const s of set) { rand = rng(500 + i); const l = rng(i + 1), m = rng(i + 2); let c = 0; const N = +process.env.N || 2400; for (let n = 0; n < N; n++) { const a = [any(pick(OURS), sty && pick(STY)), any(pick(OURS), sty && pick(STY))]; a.splice(n % 3, 0, { ...fighter(d, 50, t, sty ? s : 'none'), trick: sty ? 'none' : s }); c += teams(a, foes(sty), l, m, o).winner === 0; } r[s] = c / N; } }); return out; },
    all(ps) { const w = Object.assign({}, ...ps), v = Object.values(w); writeFileSync(file, JSON.stringify(w));
      for (const t of ALL.slice(1)) console.log(`${t.padEnd(9)} worth ${plus(v.map((r) => r[t] - r.none))}; the best of our six for ${v.filter((r) => OURS.every((x) => r[t] >= r[x])).length} of ${v.length}`);
      for (const s of STY) console.log(`style ${s}: ${pct(mean(v.map((r) => r[s])))}, best for ${v.filter((r) => STY.every((x) => r[s] >= r[x])).length}`); } },
  alone: {  // one such move in the team: who gets it and where? Against: the best order without it, given to whom it usually suits best
    part() { const w = table(), out = []; for (let k = me; k < 224; k += PARTS) { rand = rng(k + 77); const foe = foes(), tm = [any(), any(), any()], line = best(orders(tm), foe, k), r = { base: real(line, foe, k) };
      for (const t of ALL.slice(1)) { const g = (x) => w[key(x)][t] - w[key(x)].none, who = line.reduce((a, b) => (g(b) > g(a) ? b : a)), usualOne = line.map((x) => (x === who ? give(x, t) : x)), b = best([usualOne, ...orders(tm).flatMap((l) => [0, 1, 2].map((i) => l.map((x, q) => (q === i ? give(x, t) : x))))], foe, k);
        r[t] = [real(usualOne, foe, k), real(b, foe, k), b.findIndex((x) => x.trick === t), [0, 1, 2].map((i) => real(line.map((x, q) => (q === i ? give(x, t) : x)), foe, k))]; } out.push(r); } return out; },
    all(ps) { const a = ps.flat(); console.log(`${a.length} pairs of teams; best order without any: ${pct(mean(a.map((r) => r.base)))}`);
      for (const t of ALL.slice(1)) console.log(`${t.padEnd(9)} has it ${plus(a.map((r) => r[t][0] - r.base))}, thinking about who and where ${plus(a.map((r) => r[t][1] - r[t][0]))}; best place first/second/last ${[0, 1, 2].map((i) => a.filter((r) => r[t][2] === i).length).join('/')}; worth there ${[0, 1, 2].map((i) => plus(a.map((r) => r[t][3][i] - r.base))).join(', ')}`); } },
  choose: {  // everyone has one of the six: always the usual one in the best order, against choosing for this team
    part() { const w = table(), out = []; for (let k = me; k < 196; k += PARTS) { rand = rng(k + 990); const foe = foes(), tm = [any(), any(), any()];
      const lazy = best(orders(tm.map((x) => give(x, usual(w, x, OURS)))), foe, k), every = three(OURS).flatMap((c) => orders(tm.map((x, i) => give(x, c[i])))), b = best([lazy, ...every], foe, k), r = { none: real(best(orders(tm), foe, k), foe, k), lazy: real(lazy, foe, k), best: real(b, foe, k), use: b.map((x) => x.trick), without: {} };
      if (!process.env.SET) for (const t of OURS) { const l2 = best(orders(tm.map((x) => give(x, usual(w, x, OURS.filter((q) => q !== t))))), foe, k); r.without[t] = b.some((x) => x.trick === t) ? real(best([l2, ...every.filter((x) => x.every((q) => q.trick !== t))], foe, k), foe, k) : r.best; } out.push(r); } return out; },
    all(ps) { const a = ps.flat(), use = a.flatMap((r) => r.use); console.log(`${a.length} pairs of teams, best order always: no such moves ${pct(mean(a.map((r) => r.none)))}, the usual one for each ${pct(mean(a.map((r) => r.lazy)))}, chosen for this team ${pct(mean(a.map((r) => r.best)))}: choosing ${plus(a.map((r) => r.best - r.lazy))}`);
      if (!process.env.SET) for (const t of OURS) console.log(`${t.padEnd(9)} chosen ${pct(use.filter((x) => x === t).length / use.length)}; first/second/last ${[0, 1, 2].map((i) => a.filter((r) => r.use[i] === t).length).join('/')}; without it in the game ${plus(a.map((r) => r.without[t] - r.best))}`); } },
  top: {  // does anyone or any team beat everything?
    part() { const w = table(), solo = []; KINDS.forEach(([d, t], i) => { if (i % PARTS !== me) return; const x = fighter(d, 50, t), v = {}; for (const s of ['none', ...OURS]) { rand = rng(i); const l = rng(i + 1), m = rng(i + 2); let c = 0; for (let n = 0; n < 3000; n++) c += one(give(x, s), any(pick(OURS)), l, m, o).winner === 0; v[s] = c / 3000; } solo.push([DEX[d].name, t, v]); });
      const good = KINDS.map(([d, t]) => fighter(d, 50, t)).sort((a, b) => Math.max(...OURS.map((s) => w[key(b)][s])) - Math.max(...OURS.map((s) => w[key(a)][s]))); rand = rng(me + 4000);
      const field = Array.from({ length: 60 }, () => foes()), draw = (n) => { const b = good.slice(0, n); return [0, 1, 2].map(() => give(b.splice(Math.floor(rand() * b.length), 1)[0], pick(OURS))); }, avg = (x, q) => mean(field.map((f, i) => judge(x, f, i, q)));
      let king = [0]; for (let n = 0; n < 260; n++) { const x = draw(14), v = avg(x, 5); if (v > king[0]) king = [v, x]; } king[0] = mean(Array.from({ length: 200 }, (_, i) => judge(king[1], foes(), 7000 + i, 20)));
      const answer = best(Array.from({ length: 1500 }, () => draw(60)), king[1], me), nm = (x) => x.map((q) => `${DEX[q.dex].name} ${q.trick}`).join(', '); return { solo, king: [king[0], nm(king[1])], answer: [real(answer, king[1], me), nm(answer)] }; },
    all(ps) { const s = ps.flatMap((p) => p.solo).map(([n, t, v]) => { const b = Object.entries(v).sort((x, y) => y[1] - x[1])[0]; return [n, t, b[0], b[1], v.none]; }).sort((a, b) => b[3] - a[3]); console.log(`one against one, strongest: ${s.slice(0, 6).map((x) => `${x[0]} (${x[1]}, ${x[2]}) ${pct(x[3])}, without ${pct(x[4])}`).join('; ')}\nabove 90%: ${s.filter((x) => x[3] > 0.9).length}, below 20%: ${s.filter((x) => x[3] < 0.2).length} of ${s.length}`);
      for (const p of ps.sort((a, b) => b.king[0] - a.king[0]).slice(0, 4)) console.log(`strong team: ${p.king[1]} ${pct(p.king[0])} against any; an answer that wins ${pct(p.answer[0])}: ${p.answer[1]}`); } },
  style: {  // both sides have styles; own moves and order chosen for this team. How much more by choosing the styles too?
    part() { const w = table(), out = []; for (let k = me; k < 140; k += PARTS) { rand = rng(k + 5500); const foe = foes(true), tm = [any(), any(), any()].map((x) => ({ ...x, style: usual(w, x, STY) })), tr = (t) => three(OURS).flatMap((c) => orders(t.map((x, i) => give(x, c[i])))), st = (t) => three(STY).flatMap((c) => orders(t.map((x, i) => ({ ...x, style: c[i] }))));
      const a = best(tr(tm), foe, k), b = best([a, ...st(a)], foe, k), c = best([b, ...tr(b)], foe, k), d = best([c, ...st(c)], foe, k); out.push([real(a, foe, k), real(d, foe, k)]); } return out; },
    all(ps) { const a = ps.flat(); console.log(`${a.length} pairs of teams: moves and order chosen, each in its usual style ${pct(mean(a.map((r) => r[0])))}; styles chosen too ${pct(mean(a.map((r) => r[1])))}: ${plus(a.map((r) => r[1] - r[0]))}`); } },
};
if (!DO[cmd] || !file) console.log(`usage: tricks.mjs ${Object.keys(DO).join('|')} <file>`);
else if (part !== undefined) process.send(DO[cmd].part(), () => process.exit(0));
else Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((ok, no) => { let got; fork(process.argv[1], [cmd, file, i]).on('message', (x) => { got = x; }).on('exit', (c) => (got ? ok(got) : no(new Error(`part ${i} ended with ${c}`)))); }))).then((ps) => DO[cmd].all(ps));
