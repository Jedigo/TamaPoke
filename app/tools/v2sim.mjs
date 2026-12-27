#!/usr/bin/env node
// Simulations of Combat V2 (DESIGN.md §18): node tools/v2sim.mjs <part> (see the bottom)
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location ??= { search: '' };
const { RULES } = await import('../js/rules.js'), { DEX } = await import('../js/data.js'), { SPECIES_TYPES, SPECIAL } = await import('../js/types.js');
const B = await import('../js/battle.js'), T = await import('../js/teams.js'), C = await import('../js/combat.js'), M = await import('../js/movebook.js');
RULES.v2.on = true;
const r = B.rng(+process.env.SEED || 7), any = (a) => a[Math.floor(r() * a.length)], pct = (x) => `${(100 * x).toFixed(1)}%`;
const FIN = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3 && i !== 132), even = (n) => ({ hp: n, atk: n, def: n, spe: n });
const F = (dex, lv, o = {}) => ({ ...B.makeFighter(dex, lv, even(o.tr ?? 10), o), nature: o.nature || '' });
const kitRandom = (dex, lv, type) => { const all = M.unlocked(dex, lv), bs = all.filter((m) => m.kind === 'basic'), hit = any(bs.filter((m) => !m.job)), o = bs.filter((m) => m !== hit), c = all.filter((m) => m.kind === 'charged'); return [hit, ...(o.length ? [any(o)] : []), ...(c.length ? [any(c)] : [])].map((m) => m.id); };
const { MOVESETS } = await import('../js/moves.js'), movesOf = (d) => MOVESETS[d].map((id) => M.BOOK[id]);
const N = +process.env.N || 3000;
const parts = {
  // length of fights, and how often things are used
  shape() {
    for (const lv of [5, 12, 25, 50]) for (const on of [false, true]) {
      RULES.v2.on = on; let ev = 0, up = 0, long = 0, better = 0, bn = 0, roles = {}, most = 0;
      for (let i = 0; i < N; i++) { const a = F(any(FIN), lv), b = F(any(FIN), lv), s = B.simulate(a, b, r); ev += s.events.length; most = Math.max(most, s.events.length); long += s.events.length > 22; for (const e of s.events) if (e.move) { const k = (M.moveOf(e.move).job ? M.moveOf(e.move).role : 'hit'); roles[k] = (roles[k] || 0) + 1; } }
      console.log(`Lv ${lv} ${on ? 'V2 ' : 'old'}: ${(ev / N).toFixed(1)} events a fight, most ${most}, over 22: ${pct(long / N)}  ${Object.entries(roles).map(([k, n]) => `${k} ${(n / N).toFixed(2)}`).join(' ')}`);
    }
    RULES.v2.on = true;
  },
  // every tactic: same Pokemon with it instead of its second attack, against random others
  jobs() {
    const jobs = {}; for (const m of Object.values(M.BOOK)) if (m.job) (jobs[m.job] ??= m.id);
    const run = (kit2, team) => { let w = 0, n = 0; const q = B.rng(5), p = (a) => a[Math.floor(q() * a.length)]; for (let i = 0; i < N; i++) { const d = p(FIN), lv = 40, own = movesOf(d); const mk = (x, k) => { const f = F(x, lv); f.moves = k; return f; }; const kit = (x, second) => { const s = movesOf(x); return [s[0], second ? M.BOOK[second] : s[1], s[2]]; };
      const foes = [0, 1, 2].slice(0, team ? 3 : 1).map(() => { const x = p(FIN); return mk(x, kit(x)); }), mine = [mk(d, kit(d, kit2)), ...(team ? [0, 1].map(() => { const x = p(FIN); return mk(x, kit(x)); }) : [])]; w += T.teamBattle(mine, foes, { rand: q, pick: T.PICKS.type }).winner === 0; n++; } return w / n; };
    const base = [run(null, false), run(null, true)]; console.log(`two attacks: 1v1 ${pct(base[0])}, team ${pct(base[1])}`);
    for (const [j, id] of Object.entries(jobs).filter((_, i) => i % 3 === +(process.argv[3] || 0))) console.log(`${j.padEnd(8)} 1v1 ${(100 * (run(id, false) - base[0])).toFixed(1).padStart(6)}   as the first of three ${(100 * (run(id, true) - base[1])).toFixed(1).padStart(6)}`);
  },
  // every kind of attack, in place of the first / the charged one, same type
  roles() {
    const by = (l) => Object.fromEntries(l.map((id) => [id, (({ cap, pow, acc, gain, crit, pri, tempo, cond, drain, need, tired, recoil, last, brave, sure, preys }) => ({ cap, pow, acc, gain, crit, pri, tempo, cond, drain, need, tired, recoil, last, brave, sure, preys }))(M.BOOK[id])]));
    const kinds = by(['swift', 'headbutt', 'quick-attack', 'bubble', 'karate-chop', 'absorb', 'venoshock', 'poison-jab', 'ember', 'spark']), big = by(['flame-burst', 'blizzard', 'slash', 'giga-drain', 'sludge', 'flamethrower', 'body-slam', 'hyper-beam', 'double-edge', 'explosion', 'reversal']);
    const run = (k, slot) => { const q = B.rng(9); let w = 0; for (let i = 0; i < N * 2; i++) { const p = (a) => a[Math.floor(q() * a.length)], mk = (x, c) => { const f = F(x, 40), s = movesOf(x).map((m) => ({ id: m.id, type: m.type, cat: m.cat, kind: m.kind, role: 'steady', pow: m.kind === 'charged' ? 2 : 1, acc: 1 })); if (c) Object.assign(s[slot], c); f.moves = [s[0], s[2]]; return f; }; w += C.fight2(mk(p(FIN), k), mk(p(FIN)), q).winner === 0; } return w / (N * 2); };
    const b = run(null, 0); for (const [k, c] of Object.entries(kinds)) console.log(`basic ${k.padEnd(8)} ${(100 * (run(c, 0) - b)).toFixed(1)}`);
    for (const [k, c] of Object.entries(big)) console.log(`charged ${k.padEnd(8)} ${(100 * (run(c, 2) - b)).toFixed(1)}`);
  },
  // whole builds (journey.js STYLES) against each other, teams of three of anybody at a level
  async builds() {
    const J = await import('../js/journey.js'), L = Object.keys(J.STYLES), lv = +(process.argv[3] || 40), W = {}, n = Math.round(N / 5);
    const mk = (st) => { const d = any(FIN), type = any(SPECIES_TYPES[d]), f = F(d, lv, { type, nature: J.STYLES[st].nature }); f.moves = J.styleKit(d, lv, type, st).map((id) => M.BOOK[id]); return f; };
    for (const a of L) for (const b of L) { let w = 0; for (let i = 0; i < n; i++) w += T.teamBattle([mk(a), mk(a), mk(a)], [mk(b), mk(b), mk(b)], { rand: r, pick: T.PICKS.any }).winner === 0; W[a + b] = w / n; }
    const v = (a, b) => (W[a + b] + 1 - W[b + a]) / 2;
    console.log(`Lv ${lv}: row beats column\n         ${L.map((x) => x.padStart(7)).join('')}   average`); for (const a of L) console.log(`${a.padEnd(9)}${L.map((b) => pct(v(a, b)).padStart(7)).join('')}   ${pct(L.reduce((q, b) => q + v(a, b), 0) / L.length)}`);
  },
  // a team with something against the same kind of team without it
  matters() {
    const lv = +(process.argv[3] || 40), soft = process.argv[4] === 'soft'; if (soft) Object.assign(RULES.battle.effect, RULES.v2.softTypes); if (process.argv[5] === 'old') RULES.v2.on = false;
    const mk = (o = {}) => { const d = any(o.pool || FIN), type = any(SPECIES_TYPES[d]), f = F(d, lv, { type, ...o, kit: null }); if (o.kits && RULES.v2.on) f.moves = o.kits(d, lv, type).map((id) => M.BOOK[id]); return f; };
    const run = (o, p = {}, pick = 'any') => { let w = 0; for (let i = 0; i < N; i++) { const a = [mk(o), mk(o), mk(o)]; if (o.friend) a.forEach((f) => { f.friend = { best: o.friend > 1, dex: 1 }; }); w += T.teamBattle(a, [mk(p), mk(p), mk(p)], { rand: r, pick: T.PICKS[pick] }).winner === 0; } return pct(w / N); };
    const st = (d) => SPECIAL[d][0] - DEX[d].atk, phys = FIN.filter((d) => st(d) <= -15), spec = FIN.filter((d) => st(d) >= 15);
    console.log(`Lv ${lv}, ${RULES.v2.on ? 'V2' : 'old'}, types ${soft ? '1.5/0.75' : '2/0.5'} (nobody has anything: ${run({})})
  sending by type ${run({}, {}, 'type')} | trained 0 against 10 ${run({ tr: 0 })}, 25 against 10 ${run({ tr: 25 })} | best care (+15%) ${run({ k: 1.15 })} | 3 levels more ${pct((() => { let w = 0; for (let i = 0; i < N; i++) w += T.teamBattle([0, 1, 2].map(() => F(any(FIN), lv + 3)), [0, 1, 2].map(() => F(any(FIN), lv)), { rand: r, pick: T.PICKS.any }).winner === 0; return w / N; })())}
  physical against special ${run({ pool: phys }, { pool: spec })}${RULES.v2.on ? ` | random moves instead of its own choice ${run({ kits: kitRandom })} | friends ${run({ friend: 1 })}, best friends ${run({ friend: 2 })}\n  personality ${Object.keys(C.TENDS).map((n) => `${n} ${run({ nature: n })}`).join(', ')}` : ''}`);
  },
  // the same three against the same three: how much moves chosen for this opponent bring
  choosing() {
    const lv = 40, K = 16; let own = 0, best = 0;
    for (let i = 0; i < K; i++) {
      const p = () => { const d = any(FIN); return [d, any(SPECIES_TYPES[d])]; }, me = [p(), p(), p()], foe = [p(), p(), p()].map(([d, type]) => F(d, lv, { type }));
      const rate = (ks, n) => { const t = me.map(([d, type], j) => { const f = F(d, lv, { type }); if (ks) f.moves = ks[j].map((id) => M.BOOK[id]); return f; }); let w = 0; for (let q = 0; q < n; q++) w += T.teamBattle(t, foe, { rand: r }).winner === 0; return w / n; };
      const top = (l, n, k) => l.map((ks) => [rate(ks, n), ks]).sort((a, b) => b[0] - a[0]).slice(0, k).map(([, ks]) => ks);
      own += rate(null, 900); best += rate(top(top(Array.from({ length: 40 }, () => me.map(([d, type]) => kitRandom(d, lv, type))), 60, 6), 300, 1)[0], 900);
    }
    console.log(`moves by itself ${pct(own / K)}, moves chosen for this opponent ${pct(best / K)}`);
  },
  // who and what wins too much, one against one with random moves
  strong() {
    const lv = 45, W = {}, Q = {};
    for (let i = 0; i < N * 14; i++) { const mk = () => { const d = any(FIN), type = any(SPECIES_TYPES[d]), f = F(d, lv, { type }); f.moves = kitRandom(d, 50, type).map((id) => M.BOOK[id]); return f; }, two = [mk(), mk()], w = C.fight2(two[0], two[1], r).winner; two.forEach((f, k) => { const s = (W[f.dex] ||= [0, 0]); s[0] += w === k; s[1]++; for (const m of f.moves) { const q = (Q[m.id] ||= {}), e = (q[f.dex] ||= [0, 0]); e[0] += w === k; e[1]++; } }); }
    const show = (l) => `${l.slice(0, 12).map(([k, v]) => `${k} ${v}`).join(', ')}\n   ... ${l.slice(-12).map(([k, v]) => `${k} ${v}`).join(', ')}`;
    console.log(`Pokemon: ${show(Object.entries(W).map(([d, s]) => [DEX[d].name, s[0] / s[1]]).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, pct(v)]))}`);
    console.log(`Moves, points more or less than their owners win anyway: ${show(Object.entries(Q).map(([id, by]) => { let d = 0, n = 0; for (const [x, e] of Object.entries(by)) { d += e[0] - (e[1] * W[x][0]) / W[x][1]; n += e[1]; } return [id, (100 * d) / n, n]; }).filter((x) => x[2] > 500).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v.toFixed(1)]))}`);
  },
};
await parts[process.argv[2]]();
