// Battles of teams (DESIGN.md §17)
import test from 'node:test';
import assert from 'node:assert/strict';
import './env.mjs';
const { RULES } = await import('../js/rules.js');
const B = await import('../js/battle.js');
const X = await import('../js/teams.js');
const { Game } = await import('../js/game.js');
const T = await import('../js/testtools.js');
const { SPECIES_TYPES } = await import('../js/types.js');
const { ladderMoney } = await import('../js/economy.js');
const F = (dex, lv = 30, type) => B.makeFighter(dex, lv, undefined, type ? { type } : {});
const game = () => { localStorage.clear(); const g = new Game(); g.load(); T.everything(g); for (const p of g.pets) { p.energy = 100; p.sleeping = false; if (p.needsType()) p.chooseType(p.typeChoices()[0]); } return g; };

test('one against one is exactly the fight from before', () => {
  for (let i = 0; i < 300; i++) { const a = F(1 + (i % 151)), b = F(1 + ((i * 7) % 151)), s = B.simulate(a, b, B.rng(i)), r = X.teamBattle([a], [b], { rand: B.rng(i) }); assert.deepEqual(r.bouts.map((x) => x.sim), [s]); assert.equal(r.winner, s.winner); }
});
test('who stays keeps its HP and charge; who faints is out; it always ends', () => {
  const r = B.rng(4), any = () => F(1 + Math.floor(r() * 151), 20 + Math.floor(r() * 30));
  for (let i = 0; i < 400; i++) {
    const q = X.teamBattle([any(), any(), any()], [any(), any(), any()], { rand: r, pick: X.PICKS[['type', 'any', 'order'][i % 3]] }), hp = [new Map(), new Map()];
    assert.ok(q.bouts.length >= 3 && q.bouts.length <= 5);
    for (const b of q.bouts) {
      const last = b.sim.events[b.sim.events.length - 1];
      [[b.a, b.me], [b.b, b.foe]].forEach(([k, f], s) => { const was = hp[s].get(k) || [f.maxHp, 0]; assert.deepEqual([f.hp, b.start[s]], was); assert.ok(!was[2], 'nobody comes back'); hp[s].set(k, [last.hp[s], last.charge[s], ...(b.sim.winner !== s ? [1] : [])]); });
    }
    assert.equal(q.winner === 0, X.standing(q.mine).length > 0); assert.equal(X.standing(q.theirs).length > 0, q.winner === 1);
  }
});
test('the ladder: as many as the player brings, the stage\'s own one last, always the same, of different types', () => {
  for (let n = 1; n <= RULES.battle.stages; n++) {
    assert.deepEqual(X.wildTeam(n, 1), [B.wildFighter(n)]);
    for (const k of [2, 3]) { const t = X.wildTeam(n, k); assert.deepEqual(t, X.wildTeam(n, k)); assert.equal(t.length, k); assert.deepEqual(t[k - 1], B.wildFighter(n)); assert.equal(new Set(t.map((f) => f.dex)).size, k); assert.equal(new Set(t.map((f) => f.type)).size, k); for (const f of t) assert.ok(SPECIES_TYPES[f.dex].includes(f.type)); }
  }
});
test('sending the right type is worth it, and starting with nobody chosen still works', () => {
  const r = B.rng(9), rate = (pick) => { let w = 0; for (let i = 0; i < 3000; i++) w += X.teamBattle([F(6), F(9), F(3, 30, 'grass')], [F(76, 30, 'rock'), F(59), F(130, 30, 'water')], { rand: r, pick }).winner === 0; return w / 3000; };
  assert.ok(rate(X.PICKS.type) > rate(X.PICKS.any) + 0.05);
});
test('who comes along by itself: as many as can, the companion first; asleep or weak is fine, tired is not', () => {
  const g = game(), [c, a, b] = g.pets; g.pets = [c, a, b]; for (const p of g.pets) p.lv = 30; const ids = () => X.usualTeam(g.pets, g.companion).map((p) => p.uid);
  a.lv = 31; assert.deepEqual(ids(), [c.uid, a.uid, b.uid]); b.lv = 1; a.sleeping = true; assert.deepEqual(ids(), [c.uid, a.uid, b.uid]);
  a.energy = 5; assert.deepEqual(ids(), [c.uid, b.uid]); c.energy = 5; assert.deepEqual(ids(), [b.uid]); b.energy = 5; assert.deepEqual(ids(), [c.uid], 'nobody fit: the companion, and the screen says why');
});
test('whoever never got a type comes along too (the screen asks), but not after LATER', () => {
  const g = game(), [c, a] = g.pets; g.pets = [c, a]; Object.assign(a, { speciesId: 16, ctype: '' }); assert.ok(a.needsType());
  const ids = (later) => X.usualTeam(g.pets, g.companion, later).map((p) => p.uid);
  assert.deepEqual(ids(), [c.uid, a.uid]); assert.deepEqual(ids(new Set([a.uid])), [c.uid]); a.energy = 5; assert.deepEqual(ids(), [c.uid]);
});
test('an arranged team is filled up when somebody cannot come; a smaller one the player wanted stays small', () => {
  const g = game(), [c, a, b] = g.pets, d = Object.assign(Object.create(Object.getPrototypeOf(b)), b, { uid: 991 }), all = [c, a, b, d]; all.forEach((p, i) => { p.lv = 30 - i; }); const pick = (ids, size) => X.pickTeam(all, c, ids, size).map((p) => p.uid);
  assert.deepEqual(pick([b.uid, c.uid], 3), [b.uid, c.uid, a.uid]); assert.deepEqual(pick([b.uid, c.uid], 2), [b.uid, c.uid]); assert.deepEqual(pick(null), [c.uid, a.uid, b.uid]);
  b.energy = 5; assert.deepEqual(pick([b.uid, c.uid], 2), [c.uid, a.uid]); a.energy = 5; assert.deepEqual(pick([a.uid, b.uid, c.uid], 3), [c.uid, d.uid]);
});
test('asleep: woken when it is sent in, and free to doze off again', () => {
  const g = game(), [a, b] = g.pets; a.toggleLight(); b.toggleLight(); assert.ok(a.sleeping && a.lightHold > 0); g.sendIn(a);
  assert.deepEqual([a.sleeping, a.lightHold, a.energy, b.sleeping], [false, 0, 85, true]);
});
test('costs when sent in, once each; the money and the stage once; written at once', () => {
  const g = game(), [a, b, c] = g.pets, n = 4, e = [a, b, c].map((p) => p.energy); g.player.challengeStage = n; g.purse.ladderPaid = 3; const m = g.purse.money;
  g.sendIn(a); g.sendIn(b); assert.deepEqual([a, b, c].map((p, i) => e[i] - p.energy), [15, 15, 0]);
  const r = g.teamResult([a, b], true, n); assert.deepEqual([a.energy, b.energy, c.energy], [e[0] - 15, e[1] - 15, e[2]]);
  assert.equal(g.purse.money, m + ladderMoney(n) + RULES.economy.firstClear); assert.equal(g.player.challengeStage, n + 1); assert.deepEqual(r.list.map((x) => x.uid), [a.uid, b.uid]);
  assert.ok(a.stages.includes(n) && b.stages.includes(n) && !c.stages.includes(n)); const h = new Game(); h.load(); assert.deepEqual([h.purse.money, h.player.challengeStage], [g.purse.money, n + 1]);
  const m2 = g.purse.money, lost = g.teamResult([a], false, n + 1); assert.deepEqual([lost.money, g.purse.money, g.player.challengeStage], [0, m2, n + 1]);
});
