import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { DEX } = await import('../js/data.js');
const { RULES } = await import('../js/rules.js');
const G = await import('../js/growth.js');
const B = await import('../js/battle.js');
const { Pet, Player } = await import('../js/pet.js');
const { rng } = B;

const pet = (o = {}) => { const p = new Pet(new Player()); Object.assign(p, { speciesId: 4, ctype: 'fire', ageMinutes: 500, lastSeenEpoch: Math.floor(Date.now() / 1000) }, o); return p; };

test('the XP curve always increases and stops at the top level', () => {
  for (let l = 2; l < 50; l++) assert.ok(G.xpToNext(l) > G.xpToNext(l - 1));
  assert.equal(G.xpToNext(50), 0); assert.equal(RULES.growth.maxLevel, 50);
});
test('one big XP gain resolves several levels and keeps the remainder', () => {
  const r = G.addXp(1, 0, G.xpToNext(1) + G.xpToNext(2) + 7);
  assert.deepEqual(r, { level: 3, xp: 7, gained: 2 });
});
test('level never passes 50', () => {
  assert.deepEqual(G.addXp(48, 0, 1e9), { level: 50, xp: 0, gained: 2 });
  assert.deepEqual(G.addXp(50, 0, 500), { level: 50, xp: 0, gained: 0 });
  const p = pet({ lv: 49, xp: 0 }); p.gainXp(1e9); assert.deepEqual([p.lv, p.xp, p.xpNeeded()], [50, 0, 0]);
});
test('wins pay more than losses, and losses still pay', () => {
  for (const l of [1, 20, 100]) { assert.ok(G.battleXp(l, true) > G.battleXp(l, false)); assert.ok(G.battleXp(l, false) > 0); }
});
test('age does not change the level, live or offline', () => {
  const p = pet({ lv: 7, xp: 3 });
  for (let i = 0; i < 300; i++) p.tick();
  assert.equal(p.ageMinutes, 800);
  p.lastSeenEpoch -= 5 * 86400; p.syncClock(Math.floor(Date.now() / 1000));
  assert.ok(p.ageMinutes > 7000);
  assert.deepEqual([p.level(), p.xp], [7, 3]);
});
test('routine care, petting and toys give no XP and no training', () => {
  const p = pet({ lv: 7, xp: 3 });
  p.feedBerry(0); p.feedCandy(); p.bathe(); p.poops = 1; p.scoop(); p.caress(); p.addJoy(50); p.finishToy(); p.toggleLight(); p.toggleLight();
  for (let i = 0; i < 1500; i++) { p.fullness = p.joy = p.energy = p.hygiene = 100; p.tick(); }  // a day of perfect care
  assert.deepEqual([p.lv, p.xp, p.trainingUsed()], [7, 3, 0]);
});
test('training respects the stat cap and the total cap', () => {
  const t = G.noTraining();
  assert.equal(G.addTraining(t, 'atk', 49), 49);
  assert.equal(G.addTraining(t, 'atk', 3), 1);
  assert.equal(G.trainingFull(t, 'atk'), 'stat');
  assert.equal(G.addTraining(t, 'spe', 49), 49);
  assert.equal(G.addTraining(t, 'hp', 3), 1);
  assert.equal(G.trainingTotal(t), 100);
  assert.equal(G.addTraining(t, 'def', 3), 0);
  assert.equal(G.trainingFull(t, 'def'), 'total');
  assert.deepEqual(t, { hp: 1, atk: 50, def: 0, spe: 49 });
});
test('a session: energy up front, rating sets the points, XP even at full capacity', () => {
  const p = pet({ energy: 35 });
  for (const [rating, pts] of [['poor', 2], ['good', 4], ['excellent', 6]]) {
    const e = p.energy; assert.ok(p.startTraining()); assert.equal(p.energy, e - 10);
    const r = p.finishTraining('atk', rating); assert.equal(r.points, pts); assert.ok(r.amount > 0);
    assert.equal(p.energy, e - 10);
  }
  assert.equal(p.startTraining(), false);  // 5 energy left
  p.energy = 100; p.train = { hp: 0, atk: 50, def: 50, spe: 0 };
  const before = [p.lv, p.xp]; p.startTraining(); const r = p.finishTraining('atk', 'excellent');
  assert.equal(r.points, 0); assert.notDeepEqual([p.lv, p.xp], before);
});
test('the bigger rewards still stop at both caps', () => {
  const p = pet({ energy: 100, train: { hp: 0, atk: 47, def: 0, spe: 0 } });
  p.startTraining(); let r = p.finishTraining('atk', 'excellent');
  assert.deepEqual([r.points, p.train.atk, r.full], [3, 50, 'stat']);
  p.train = { hp: 0, atk: 50, def: 49, spe: 0 };
  p.startTraining(); r = p.finishTraining('spe', 'good');
  assert.deepEqual([r.points, p.train.spe, r.full], [1, 1, 'total']);
});
test('loading a pet never changes the training it already has', () => {
  const p = pet(); p.load({ train: { hp: 3, atk: 11, def: 0, spe: 7 } });
  assert.deepEqual(p.train, { hp: 3, atk: 11, def: 0, spe: 7 });
});
test('an abandoned session costs energy and gives nothing', () => {
  const p = pet({ energy: 50 });
  p.startTraining(); p.startTraining();
  assert.deepEqual([p.energy, p.lv, p.xp, p.trainingUsed()], [30, 1, 0, 0]);
});
test('same species, level and training = identical stats', () => {
  const a = pet({ lv: 30, train: { hp: 5, atk: 20, def: 0, spe: 9 } }), b = pet({ lv: 30, train: { hp: 5, atk: 20, def: 0, spe: 9 }, ageMinutes: 99999 });
  for (const k of G.STATS) assert.equal(a.stat(k), b.stat(k));
});
test('evolution: level only, optional, keeps everything, changes the stats', () => {
  const p = pet({ lv: 15, careMistakes: 9, fullness: 5, joy: 5 });
  assert.equal(p.canEvolveNow(), false);
  p.lv = 16; assert.equal(p.canEvolveNow(), true);
  p.declineEvolve(); assert.equal(p.wantEvolveButton(), false); assert.equal(p.canEvolveNow(), true);
  Object.assign(p, { xp: 11, train: { hp: 1, atk: 30, def: 2, spe: 3 }, battleWins: 4, stages: [1, 2], nick: 'ZED', uid: 77 });
  const atk = p.stat('atk'); p.evolve();
  assert.equal(p.speciesId, 5);
  assert.deepEqual([p.lv, p.xp, p.train, p.battleWins, p.stages, p.nick, p.uid], [16, 11, { hp: 1, atk: 30, def: 2, spe: 3 }, 4, [1, 2], 'ZED', 77]);
  assert.ok(p.stat('atk') > atk);
  p.evolveUntil = 0; assert.equal(p.canEvolveNow(), false);
});
test('every placeholder evolution really exists in the species data', () => {
  for (const i of [...RULES.evolution.stonePlaceholders, ...RULES.evolution.tradePlaceholders]) assert.ok(DEX[i].evolvesTo && DEX[i].evolveLevel);
});
test('battles: XP for both results, shared unlocks, own records, replays', () => {
  const pl = new Player(), a = pet(), b = pet(); a.pl = pl; b.pl = pl;
  const win = B.applyResult(a, true, 1), lose = B.applyResult(b, false, 1);
  assert.ok(win.amount > lose.amount && lose.amount > 0);
  assert.equal(pl.challengeStage, 2);
  assert.deepEqual([a.stages, b.stages, a.battleWins, b.battleLosses], [[1], [], 1, 1]);
  B.applyResult(b, true, 1); B.applyResult(b, true, 1);
  assert.equal(pl.challengeStage, 2); assert.deepEqual(b.stages, [1]);
  assert.equal(a.trainingUsed() + b.trainingUsed(), 0);  // battles never spend training points
  a.energy = 19; assert.equal(B.whyCantFight(a), 'Too tired'); a.energy = 20; assert.equal(B.whyCantFight(a), '');
});
test('species, level and training all change the outcome', () => {
  const r = rng(5), rate = (x, y) => { let w = 0; for (let i = 0; i < 1500; i++) w += B.simulate(x, y, r).winner === 0; return w / 1500; };
  const even = { hp: 25, atk: 25, def: 25, spe: 25 };
  assert.ok(rate(B.makeFighter(6, 50), B.makeFighter(12, 50)) > 0.7);
  assert.ok(rate(B.makeFighter(6, 55), B.makeFighter(6, 50)) > 0.6);
  assert.ok(rate(B.makeFighter(6, 50, even), B.makeFighter(6, 50)) > 0.8);
  const same = rate(B.makeFighter(6, 50), B.makeFighter(6, 50)); assert.ok(same > 0.45 && same < 0.55, `mirror ${same}`);
});
test('no training build clearly beats every other build, at any level there is, in the old and the new battles', async () => {
  const { teamBattle } = await import('../js/teams.js'), r = rng(9), T = (hp, atk, def, spe) => ({ hp, atk, def, spe }), was = RULES.v2.on;
  const builds = [T(25, 25, 25, 25), T(0, 50, 0, 50), T(0, 50, 50, 0), T(50, 50, 0, 0), T(50, 0, 50, 0), T(50, 0, 0, 50), T(0, 0, 50, 50), T(10, 50, 10, 30), T(40, 10, 50, 0)];
  try {
    for (const on of [false, true]) { RULES.v2.on = on; for (const lv of [16, 34, 50]) for (const a of builds) {
      const worst = Math.min(...builds.filter((b) => b !== a).map((b) => { let w = 0, n = 0; for (const d of [6, 9, 59, 65, 94, 112, 143]) for (let i = 0; i < 100; i++, n++) w += teamBattle([B.makeFighter(d, lv, a)], [B.makeFighter(d, lv, b)], { rand: r }).winner === 0; return w / n; }));
      assert.ok(worst < 0.54, `${on ? 'new' : 'old'} battles, Lv${lv}: ${JSON.stringify(a)} wins at least ${Math.round(100 * worst)}% against everyone`);
    } }
  } finally { RULES.v2.on = was; }
});
test('fights always end, and at a watchable length', () => {
  const r = rng(3); let n = 0;
  for (let i = 0; i < 3000; i++) { const lv = 1 + (i % 100); const s = B.simulate(B.makeFighter(1 + (i % 151), lv), B.makeFighter(1 + ((i * 7) % 151), lv), r); assert.ok(s.events.length >= 1 && s.events.length <= 60); n += s.events.length; }
  assert.ok(n / 3000 > 5 && n / 3000 < 25, `average ${n / 3000}`);
});
test('effort milestones are recorded once, from the level the pet started at', () => {
  const p = pet(); p.lv = 16; p.track('battles', 30, 12); p.track('trainings', 9999, 5);
  assert.equal(p.marks[16].battles, 1); assert.equal(p.act.sec, 210); assert.equal(p.act.taps, 17);
  const q = pet({ lv: 40, act: { from: 36, battles: 0, trainings: 0, sec: 0, taps: 0 } }); q.track('battles', 1, 1);
  assert.deepEqual(q.marks, {});
});
test('training: an even build is as strong as ever, the top of one stat is worth more; badges at the top', async () => {
  const { trainingMult, badgesOf } = await import('../js/growth.js'), near = (a, b) => assert.ok(Math.abs(a - b) < 0.005, `${a} ${b}`);
  near(trainingMult(0), 1); near(trainingMult(25), 4 / 3); near(trainingMult(50), 16 / 9); for (let i = 1; i <= 50; i++) assert.ok(trainingMult(i) > trainingMult(i - 1));
  assert.deepEqual(badgesOf({ hp: 49, atk: 50, def: 0, spe: 50 }), ['atk', 'spe']); assert.deepEqual(badgesOf({ hp: 25, atk: 25, def: 25, spe: 25 }), []);
});
