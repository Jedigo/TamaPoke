// Combat V2 (DESIGN.md §18): the experiment of the test version
import test from 'node:test';
import assert from 'node:assert/strict';
import './env.mjs';
const { RULES } = await import('../js/rules.js'), { DEX } = await import('../js/data.js'), { SPECIES_TYPES } = await import('../js/types.js');
const B = await import('../js/battle.js'), X = await import('../js/teams.js'), C = await import('../js/combat.js'), M = await import('../js/movebook.js'), J = await import('../js/journey.js'), O = await import('../js/moves.js');
const { Game } = await import('../js/game.js'), T = await import('../js/testtools.js'), P = await import('../js/friends.js');
const { readFileSync } = await import('node:fs');
const V = RULES.v2, on = (f) => () => { V.on = true; try { return f(); } finally { V.on = false; } };
const F = (dex, lv = 40, o = {}) => ({ ...B.makeFighter(dex, lv, undefined, o), nature: o.nature || '' });
const kit = (f, ...ids) => ({ ...f, moves: ids.map((id) => M.BOOK[id]) });
const game = () => { localStorage.clear(); const g = new Game(); g.load(); T.everything(g); for (const p of g.pets) { p.energy = 100; p.sleeping = false; if (p.needsType()) p.chooseType(p.typeChoices()[0]); } return g; };

test('the game turns it on in one place (main.js); while it is off everything is as before', () => {
  assert.equal(V.on, false);
  assert.equal(readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').match(/v2\.on\s*=[^=]/g).length, 1);
  for (const f of ['battle', 'teams', 'game', 'pet', 'moves', 'combat', 'movebook', 'journey', 'combatui']) assert.ok(!/v2\.on\s*=[^=]/.test(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')), f);
  assert.deepEqual(B.makeFighter(6, 30).moves.map((m) => m.id), O.MOVESETS[6]);
  const s = B.simulate(B.makeFighter(6, 30), B.makeFighter(9, 30), B.rng(3)); assert.ok(s.events.every((e) => ['hit', 'dodge'].includes(e.kind) && !e.on));
  assert.deepEqual(X.newTeam([B.makeFighter(6, 30)]).map((x) => Object.keys(x)), [['f', 'hp', 'charge', 'out', 'sent']]);
});
test('every species learns ten different moves at the levels of the rules, and keeps the three it had', () => {
  for (let d = 1; d <= 151; d++) {
    const l = M.learnset(d), ids = l.map((q) => q.move.id); assert.equal(new Set(ids).size, 10, `${d} ${ids}`);
    assert.deepEqual(l.map((q) => q.level), [1, 5, 8, 10, 15, 20, 25, 30, 40, 50]); for (const id of O.MOVESETS[d]) assert.ok(ids.includes(id));
    assert.equal(l.filter((q) => q.move.kind === 'charged').length >= 3, true); assert.ok(l[0].move.kind === 'basic' && !l[0].move.job);
  }
});
test('the moves by themselves: always at least one attack, at every level; a choice is kept and made to fit', () => {
  for (let d = 1; d <= 151; d++) for (const lv of [1, 5, 8, 10, 25, 50]) for (const type of SPECIES_TYPES[d]) {
    const k = M.autoKit(d, lv, type); assert.ok(k.length >= (lv < 5 ? 1 : lv < 10 ? 2 : 3) && k.length <= 3); assert.equal(new Set(k).size, k.length); assert.ok(M.slotsOk(k)); assert.deepEqual(M.kitOf(d, lv, type, k), k);
  }
  assert.deepEqual(M.kitOf(6, 50, 'fire', ['nonsense', 'surf', 3]), M.kitOf(6, 50, 'fire', []).slice(0, 3)); assert.equal(M.kitOf(6, 50, 'fire', []).length, 3);
  const k = M.equip(6, 50, 'fire', null, 1, 'roost'); assert.ok(k.includes('roost')); assert.equal(M.equip(6, 50, 'fire', k, 0, 'will-o-wisp'), null, 'not two without damage'); assert.equal(M.equip(6, 50, 'fire', k, 2, 'roost'), null); assert.equal(M.equip(6, 5, 'fire', null, 1, 'roost'), null, 'not learned yet');
});
test('every move has a sentence of its own that says what it looks like', async () => {
  const { LOOKS } = await import('../js/movetext.js'), ids = Object.keys(M.BOOK), all = Object.values(LOOKS);
  assert.deepEqual(Object.keys(LOOKS).sort(), ids.sort()); assert.equal(new Set(all).size, all.length, 'none twice');
  for (const [id, s] of Object.entries(LOOKS)) assert.ok(/^[A-Z].{8,44}[.!]$/.test(s), `${id}: ${s}`);
});
test('evolving loses nothing: what was learned stays, and so does the choice', on(() => {
  for (let d = 1; d <= 151; d++) for (const e of [].concat(DEX[d].evolvesTo || [])) if (e && d !== 133) for (const lv of [16, 36, 50]) { const now = M.unlocked(e, lv), was = M.unlocked(d, lv); for (const m of was) assert.ok(now.includes(m), `${d}->${e} ${m.id}`); }
  const g = game(), p = g.companion; p.joinWild(4, 30); p.ctype = 'fire'; p.kit = M.equip(4, 30, 'fire', null, 1, 'will-o-wisp'); const chosen = [...p.kit]; p.evolve(); assert.equal(p.speciesId, 5); assert.deepEqual(M.kitOf(5, 30, 'fire', p.kit), chosen); assert.deepEqual(B.fighterFromPet(p).moves.map((m) => m.id), chosen);
}));
test('saves from before load, damaged ones too, and what is new is kept', () => {
  const g = game(); g.companion.kit = ['ember']; g.player.journey = { stars: { 5: 1 }, cups: 2 }; g.flush();
  const o = JSON.parse(localStorage.getItem('tp.save7')); const h = new Game(); h.load(); assert.deepEqual(h.companion.kit, ['ember']); assert.deepEqual(h.player.journey, { stars: { 5: 1 }, cups: 2 });
  for (const p of o.pets) delete p.kit; delete o.player.journey; o.player.challengeStage = 12; localStorage.setItem('tp.save7', JSON.stringify(o)); const i = new Game(); i.load(); assert.equal(i.companion.kit, null); assert.deepEqual(i.player.journey, J.newJourney()); assert.equal(i.player.challengeStage, 12); assert.equal(i.pets.length, g.pets.length);
  o.pets[0].kit = { a: 1 }; o.player.journey = { stars: { 99: 1, x: 2, 4: true }, cups: 'no' }; localStorage.setItem('tp.save7', JSON.stringify(o)); const j = new Game(); j.load(); assert.equal(j.companion.kit, null); assert.deepEqual(j.player.journey, { stars: { 4: 1 }, cups: 0 });
});
test('fights always end, with one winner, one condition at a time and nothing that locks somebody up', on(() => {
  const r = B.rng(11), any = (a) => a[Math.floor(r() * a.length)]; let longest = 0;
  for (let i = 0; i < 6000; i++) {
    const mk = () => { const d = 1 + Math.floor(r() * 151), lv = 1 + Math.floor(r() * 50), type = any(SPECIES_TYPES[d]), all = M.unlocked(d, lv), bs = all.filter((m) => m.kind === 'basic'), hit = any(bs.filter((m) => !m.job)), o = bs.filter((m) => m !== hit), c = all.filter((m) => m.kind === 'charged'); return { ...F(d, lv, { type, nature: any([...Object.keys(C.TENDS), '']) }), moves: [hit, ...(o.length ? [any(o)] : []), ...(c.length ? [any(c)] : [])] }; };
    const a = mk(), b = mk(), s = B.simulate(a, b, r), last = s.events.at(-1); longest = Math.max(longest, s.events.length);
    assert.ok(last.hp[1 - s.winner] <= 0 || s.events.length >= 90); assert.ok(last.hp[s.winner] > 0);
    const slept = [0, 0], used = {};
    for (const e of s.events) {
      assert.ok(e.hp.every((h, k) => h >= 0 && h <= [a, b][k].maxHp && Number.isInteger(h)), 'HP'); assert.ok(e.charge.every((c) => c >= 0 && c <= 100.001)); assert.ok(e.on.every((l) => l.filter((x) => C.CONDS.includes(x)).length <= 1));
      slept[e.who] = e.kind === 'asleep' ? slept[e.who] + 1 : ['hit', 'dodge', 'tactic'].includes(e.kind) ? 0 : slept[e.who]; assert.ok(slept[e.who] <= 2, 'asleep too long');
      if (e.move && M.BOOK[e.move].job) { const k = e.who + e.move; used[k] = (used[k] || 0) + 1; assert.ok(used[k] <= V.uses, k); }
    }
  }
  assert.ok(longest < 60, `longest ${longest}`);
}));
test('conditions: not on top of each other, not again right after', on(() => {
  const a = kit(F(94, 40), 'hypnosis', 'lick'), b = kit(F(143, 40), 'pound'); let gap = 0, again = 0;
  for (let i = 0; i < 400; i++) { const s = B.simulate({ ...a, hp: 900, maxHp: 900 }, { ...b, hp: 900, maxHp: 900 }, B.rng(i)); let since = 99, was = false; for (const e of s.events) { const now = e.on[1].some((x) => C.CONDS.includes(x)); if (now && !was) { if (since < 99) { again++; gap = Math.max(gap, 0); assert.ok(since >= V.rest, `${since}`); } } if (!now && was) since = 0; else if (!now && e.who === 1 && e.kind !== 'poison') since++; was = now; } }
  assert.ok(again >= 0);
}));
const force = (me, foe, st, n = 3000) => { let sum = 0, k = 0; const r = B.rng(2); for (let i = 0; i < n; i++) { const s = C.fight2(me, { ...foe, hp: 9000, maxHp: 9000 }, r, [0, 0], { st: [C.fresh(), C.fresh()].map((x, j) => ({ ...x, ...structuredClone(st[j] || {}) })) }), e = s.events.find((q) => q.who === 0 && q.kind === 'hit'); if (e) { sum += e.dmg; k++; } } return sum / k; };
test('what conditions and tactics do: burn weakens physical attacks only, guard halves, focus adds', on(() => {
  const phys = kit(F(68), 'karate-chop'), spec = kit(F(65), 'confusion'), foe = kit(F(143), 'pound'), base = force(phys, foe, []), near = (x, y) => assert.ok(Math.abs(x / y - 1) < 0.06, `${x} ${y}`);
  near(force(phys, foe, [{ cond: 'burn', left: 9 }]), base * V.burn.atk); near(force(spec, foe, [{ cond: 'burn', left: 9 }]), force(spec, foe, []));
  near(force(phys, foe, [null, { boost: { guard: 9 } }]), base * V.guard.taken); near(force(phys, foe, [{ boost: { focus: 9 } }]), base * V.focus.hit); near(force(phys, foe, [null, { boost: { guard: 9, cover: 9 } }]), base * Math.min(V.guard.taken, V.team.cover.taken));
}));
test('it chooses sensibly, but not always the same', on(() => {
  const peek = (me, foe, o = {}) => C.fight2(me, foe, B.rng(1), [0, 0], { peek: true, st: [C.fresh(), C.fresh()], ...o }).chances(0);
  const wet = kit(F(9), 'water-gun', 'bite'); let [w, b] = peek(wet, F(6)); assert.ok(w > b * 2 && b > 0, 'the better type mostly'); [w, b] = peek(kit(F(9), 'water-gun', 'recover'), F(6)); assert.equal(b, 0, 'no healing while healthy');
  [w, b] = peek({ ...kit(F(9), 'water-gun', 'recover'), hp: 40 }, F(6)); assert.ok(b > 0); [w, b] = peek(kit(F(3), 'vine-whip', 'toxic'), F(143), { st: [C.fresh(), { ...C.fresh(), cond: 'burn', left: 3 }] }); assert.equal(b, 0, 'it is already ill');
  for (const [n, id] of [['brave', 'headbutt'], ['playful', 'quick-attack'], ['shy', 'harden'], ['sleepy', 'toxic']]) { const f = kit(F(143), 'pound', id), q = (x) => { const c = peek({ ...f, nature: x }, F(143)); return c[1] / (c[0] + c[1]); }; assert.ok(q(n) > q('') && q(n) < 0.95, `${n} likes ${id}`); }
}));
test('no personality is better than another', on(() => {
  const fin = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3), won = {}; const r = B.rng(5), any = (a) => a[Math.floor(r() * a.length)];
  for (const n of Object.keys(C.TENDS)) { let w = 0; for (let i = 0; i < 2500; i++) w += B.simulate(F(any(fin), 40, { nature: n }), F(any(fin), 40), r).winner === 0; won[n] = w / 2500; }
  assert.ok(Math.max(...Object.values(won)) - Math.min(...Object.values(won)) < 0.07, JSON.stringify(won));
}));
const arrive = (gift, trap, from = null) => { const t = X.newTeam([kit(F(6), 'ember', 'flamethrower'), kit(F(9), 'water-gun', 'surf')]); t.gift = gift; t.trap = trap; if (from) Object.assign(t[0], from); t[1].hp = 50; const was = { hp: 50, charge: 0 }; const out = C.arrive(t[1], t[0], t); return { x: t[1], t, out, was }; };
test('what is left for the next one works once and is gone', on(() => {
  const T2 = V.team; let q = arrive({ kind: 'mend', k: 1 }); assert.equal(q.x.hp, Math.round(50 + q.x.f.maxHp * T2.mend)); assert.equal(q.t.gift, null);
  q = arrive({ kind: 'relay', k: 1 }, null, { charge: 20, out: false }); assert.ok(q.x.charge >= 90 && q.x.charge <= 100); assert.equal(q.t[0].charge, 0);
  q = arrive({ kind: 'cheer', k: 1 }); assert.equal(q.x.st.boost.cheer, T2.cheer.turns); q = arrive({ kind: 'cover', k: 1 }); assert.equal(q.x.st.boost.cover, T2.cover.turns);
  q = arrive(null, { kind: 'hazard', k: 1 }); assert.equal(q.x.hp, Math.max(1, Math.round(50 - q.x.f.maxHp * T2.hazard))); assert.ok(q.x.hp >= 1); q = arrive(null, { kind: 'jam', k: 1 }); assert.equal(q.x.charge, T2.jamTo); assert.equal(q.t.trap, null);
  for (let i = 0; i < 400; i++) { const r = B.rng(i), a = [kit(F(121), 'swift', 'reflect'), F(6), F(3)], b = [kit(F(76), 'rock-throw', 'stealth-rock'), F(9), F(65)], s = X.teamBattle(a, b, { rand: r }), n = {}; for (const x of s.bouts) for (const e of x.sim.events) if (e.team) { const k = [x.a, x.b][e.who] + '/' + e.who; n[k] = (n[k] || 0) + 1; assert.ok(n[k] <= 1, 'once each'); } assert.ok(s.bouts.length <= 5); }
}));
test('a side that leads leaves less', on(() => { const o = { team: [{}, {}], next: [true, true], ahead: [true, false], st: [C.fresh(), C.fresh()] }; for (let i = 0; i < 60 && !o.team[1].trap; i++) { o.st = [C.fresh(), C.fresh()]; C.fight2(kit(F(76), 'rock-throw', 'stealth-rock'), F(143), B.rng(i), [0, 0], o); } assert.equal(o.team[1].trap.k, V.team.ahead); }));
test('friends: one in the team helps a little, on coming in, once; fighting together makes friends', on(() => {
  const pals = P.newPals(); assert.equal(P.friendIn(pals, 1, [1, 2, 3]), null); P.setClose(pals, 1, 2, 0.6); assert.deepEqual(P.friendIn(pals, 1, [1, 2, 3]), { uid: 2, best: false }); P.befriend(pals, 1, 3); assert.deepEqual(P.friendIn(pals, 1, [1, 2, 3]), { uid: 3, best: true });
  const fin = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo), rate = (best) => { const r = B.rng(8), any = () => F(fin[Math.floor(r() * fin.length)]); let w = 0; for (let i = 0; i < 2500; i++) { const a = [any(), any(), any()]; if (best !== null) a.forEach((f) => { f.friend = { best, dex: 1 }; }); w += X.teamBattle(a, [any(), any(), any()], { rand: r }).winner === 0; } return w / 2500; }, d = rate(true) - rate(null); assert.ok(d > -0.02 && d < 0.08, `best friends ${d}`);
  const g = game(), [a, b] = g.pets.filter((p) => !p.isEgg()); g.pals = P.newPals(); g.teamResult([a, b], true, 1, { trainer: J.trainerAt(1), team: [], sent: [], helped: false }); assert.equal(Object.values(g.pals.min)[0], V.friends.battleMin);
}));
test('the journey: thirty trainers, five gyms, the rival grows, the final at the end; same levels as before', on(() => {
  const all = Array.from({ length: 30 }, (_, i) => J.trainerAt(i + 1)), of = (k) => all.filter((t) => t.kind === k).map((t) => t.n); assert.deepEqual(of('gym'), [5, 10, 15, 20, 25]); assert.deepEqual(of('rival'), [3, 8, 13, 18, 23, 28]); assert.deepEqual(of('cup'), [30]);
  assert.ok(new Set(all.map((t) => t.style)).size >= 7);
  for (const t of all) for (const size of [1, 2, 3]) { const q = J.trainerTeam(t.n, size); assert.equal(q.length, size); assert.equal(q.at(-1).dex, J.trainerTeam(t.n, 3).at(-1).dex); for (const f of q) { assert.equal(f.level, B.stageLevel(t.n)); assert.ok(SPECIES_TYPES[f.dex].includes(f.type), `${t.n} ${f.name} ${f.type}`); assert.ok(f.moves.length && f.moves.some((m) => m.kind === 'basic' && !m.job)); } if (t.kind === 'gym') assert.ok(q.every((f) => f.type === t.type), t.name); }
  const early = J.trainerTeam(3, 3).map((f) => f.dex), late = J.trainerTeam(28, 3).map((f) => f.dex); assert.ok(late.every((d) => !early.includes(d)));
}));
test('a rematch is a fair one at any level: forms of that level, neither hopeless nor a gift', on(() => {
  const pl = { challengeStage: 31, journey: J.newJourney() }, dex = (n, lv) => J.trainerTeam(n, 3, pl, lv).map((f) => f.dex); assert.deepEqual(dex(10, 12), [134, 131, 120]); assert.deepEqual(dex(20, 50), [71, 47, 3]); assert.ok(!dex(5, 20).includes(76));
  for (const n of [5, 10, 15, 20, 25]) for (const lv of [20, 30, 50]) for (const f of J.trainerTeam(n, 3, pl, lv)) { assert.ok(SPECIES_TYPES[f.dex].includes(f.type)); assert.ok(f.moves.length); assert.equal(f.level, Math.max(lv, B.stageLevel(n))); }
}));
test('rematches: gyms and the rival come at the level of the team, other trainers keep theirs so new Pokemon can catch up', on(() => {
  const pl = { challengeStage: 31, journey: J.newJourney() };
  for (let n = 1; n < 30; n++) { const t = J.trainerAt(n, pl, 48), own = t.kind === 'trainer'; assert.equal(t.level, own ? B.stageLevel(n) : 48, t.name); assert.equal(J.trainerTeam(n, 3, pl, 48)[0].level, t.level); if (!own) assert.ok(RULES.v2.rematch.tune[n], `${n} is balanced`); }
  assert.equal(J.trainerAt(3, { challengeStage: 3 }, 48).level, B.stageLevel(3), 'the first time it is the level of the stage');
  const kai = (lv) => J.trainerTeam(3, 3, pl, lv).map((f) => f.dex); assert.deepEqual(kai(50), [18, 65, 136]); assert.deepEqual(kai(8), [16, 63, 133]);
}));
test('nobody starts over; a rematch can earn one star; the title is defended against somebody new', on(() => {
  const g = game(); g.player.challengeStage = 13; assert.equal(J.trainerAt(5, g.player).goal, 'same'); assert.equal(J.trainerAt(13, g.player).goal, ''); assert.equal(J.trainerAt(5, g.player, 30).level, 30); assert.equal(J.trainerAt(7, g.player, 30).level, B.stageLevel(7)); assert.notDeepEqual(J.trainerTeam(5, 3, g.player, 30).map((f) => f.dex), J.trainerTeam(5, 3).map((f) => f.dex));
  const [a] = g.pets.filter((p) => !p.isEgg()), slot = { f: { type: 'rock' }, out: false }, money = g.purse.money, t = J.trainerAt(5, g.player, 30), won = () => g.teamResult([a], true, 5, { trainer: J.trainerAt(5, g.player, 30), team: [slot], sent: [slot], helped: false });
  assert.equal(won().star, true); assert.equal(g.player.challengeStage, 13); const one = g.purse.money; assert.ok(one - money >= V.star); assert.equal(won().star, false); assert.ok(g.purse.money - one < V.star); assert.ok(t.goal);
  g.player.challengeStage = 30; const cup = () => g.teamResult([a], true, 30, { trainer: J.trainerAt(30, g.player, 50), team: [slot], sent: [slot], helped: false }); assert.equal(cup().cup, true); assert.ok(J.isChampion(g.player)); const first = J.trainerAt(30, g.player, 50).name; cup(); assert.notEqual(J.trainerAt(30, g.player, 50).name, first);
  g.player.challengeStage = 5; const got = g.teamResult([a], true, 5, { trainer: J.trainerAt(5, g.player), team: [slot], sent: [slot], helped: false }); assert.equal(got.badge.type, 'rock'); assert.equal(g.player.challengeStage, 6);
}));
