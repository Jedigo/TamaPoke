// Expeditions V1 (DESIGN.md §7): top level 50, the shared bag, the save upgrade to v6.
import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { v3, oldPet } from './saves.mjs';
const { DEX } = await import('../js/data.js');
const { RULES } = await import('../js/rules.js');
const G = await import('../js/growth.js');
const B = await import('../js/battle.js');
const M = await import('../js/moves.js');
const I = await import('../js/items.js');
const { Pet, Player } = await import('../js/pet.js');
const { Game } = await import('../js/game.js');
const { migrateV5 } = await import('../js/migrate.js');

const NOW = () => Math.floor(Date.now() / 1000), TOP = RULES.growth.maxLevel;
beforeEach(() => localStorage.clear());
const pet = (o = {}) => { const p = new Pet(new Player()); Object.assign(p, { speciesId: 4, ctype: 'fire', ageMinutes: 500, lastSeenEpoch: NOW() }, o); return p; };
// a save as the version before this milestone wrote it
const v5 = (pets = [{ speciesId: 5, lv: 30 }, { speciesId: 1, lv: 12 }, { speciesId: 148, lv: 44 }]) => ({
  v: 5, companion: 1, yard: { food: 40, seen: NOW() }, player: { ...v3().player, lastBondDay: 5, combat: 1 },
  pets: pets.map((o, i) => ({ ...oldPet({ uid: i + 1, nick: `N${i}`, battleWins: 3 + i }), xp: 12, train: { hp: 1, atk: 30, def: 20, spe: 9 }, stages: [1, 2, i + 3], marks: { 16: { age: 9, battles: 2, trainings: 1, sec: 5, taps: 3 } }, act: { from: 1, battles: 5, trainings: 2, sec: 9, taps: 4 }, legacy: null, ctype: '', ...o })),
});
const start = (save, key = 'tp.save5') => { localStorage.setItem(key, JSON.stringify(save)); const g = new Game(); g.load(); return g; };
const reopen = () => { const g = new Game(); g.load(); return g; };
const KEPT = ['uid', 'speciesId', 'nick', 'shiny', 'lv', 'xp', 'train', 'stages', 'marks', 'act', 'bond', 'medals', 'battleWins', 'battleLosses', 'ageMinutes', 'careMistakes', 'fullness', 'joy', 'energy', 'hygiene', 'weight'];

// ---- progression
test('top level 50: the curve grows, early levels cost what they did, later ones more', () => {
  assert.equal(TOP, 50);
  for (let l = 2; l < TOP; l++) assert.ok(G.xpToNext(l) > G.xpToNext(l - 1));
  const was = (L) => Math.round(20 + 5 * L + 0.03 * L * L);
  for (let l = 1; l <= 9; l++) assert.ok(Math.abs(G.xpToNext(l) - was(l)) <= 8, `level ${l}`);
  assert.ok(G.xpToNext(40) > 1.5 * was(40));
  // not the old 1-100 total squeezed into 50 levels
  let total = 0, old = 0; for (let l = 1; l < TOP; l++) total += G.xpToNext(l); for (let l = 1; l < 100; l++) old += was(l);
  assert.ok(total < old / 2 && total > 9000, `total ${total}`);
});
test('pace to the top: about 6-8 weeks of check-ins, 3-4 of regular play, 1-2 of very active play', async () => {
  const { paceOf, PATTERNS } = await import('../tools/balance.mjs');
  const weeks = (k) => paceOf(PATTERNS[k], B.rng(5))[TOP].day / 7;
  const c = weeks('casual check-ins'), r = weeks('regular play'), a = weeks('very active');
  assert.ok(c >= 6 && c <= 8.5, `casual ${c}`); assert.ok(r >= 3 && r <= 4, `regular ${r}`); assert.ok(a >= 1 && a <= 2, `active ${a}`);
  // the first attacks still come quickly
  const hit = paceOf(PATTERNS['regular play'], B.rng(5)); assert.ok(hit[16].day <= 5);
});
test('wild fights: full XP near the pet\'s level, a share for much weaker ones, never nothing', () => {
  assert.equal(G.wildXp(3, 3, true), G.battleXp(3, true)); assert.equal(G.wildXp(8, 3, true), G.battleXp(3, true));
  assert.equal(G.wildXp(40, 12, true), Math.round(G.battleXp(12, true) * 17 / 40));
  assert.equal(G.wildXp(50, 1, true), Math.round(G.battleXp(1, true) * 0.25)); assert.ok(G.wildXp(50, 1, false) >= 1);
  assert.ok(G.wildXp(2, 15, true) === G.battleXp(15, true) && G.wildXp(10, 5, false) < G.wildXp(10, 5, true));
  // a level-40 pet earns far less from the forest's weakest than from its own ladder stage
  assert.ok(G.wildXp(40, 3, true) * 8 < G.battleXp(40, true));
});
test('at the top XP changes nothing; a pet below it keeps its level and its XP', () => {
  const p = pet({ lv: 50, xp: 0 }); assert.equal(p.gainXp(900).gained, 0); assert.deepEqual([p.lv, p.xp, p.xpNeeded()], [50, 0, 0]);
  const q = pet({ lv: 30, xp: 150 }); q.gainXp(1); assert.deepEqual([q.lv, q.xp], [30, 151]);
});
test('a pet above the new top level loses nothing: level, XP, stats and training stay', () => {
  const p = pet({ speciesId: 6, lv: 72, xp: 310, train: { hp: 5, atk: 40, def: 5, spe: 30 } }), atk = p.stat('atk');
  const r = p.gainXp(5000); assert.deepEqual([r.gained, p.lv, p.xp, p.xpNeeded()], [0, 72, 310, 0]);
  p.finishTraining('atk', 'good'); assert.deepEqual([p.lv, p.xp, p.train.atk], [72, 310, 44]);
  assert.ok(p.stat('atk') > atk);
  assert.ok(B.fighterFromPet(p).level === 72 && B.applyResult(p, true, 1).gained === 0 && p.lv === 72);
});
test('attacks still unlock at 1, 5 and 10; training caps are the same', () => {
  assert.deepEqual(RULES.battle.moveLevels, [1, 5, 10]);
  for (const d of [1, 4, 25, 149]) assert.deepEqual([1, 4, 5, 9, 10, 50].map((l) => M.movesAt(d, l).length), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual([RULES.training.totalCap, RULES.training.statCap], [100, 50]);
  const t = G.noTraining(); for (let i = 0; i < 40; i++) for (const k of G.STATS) G.addTraining(t, k, 6);
  assert.equal(G.trainingTotal(t), 100); assert.ok(Math.max(...Object.values(t)) <= 50);
});
test('every evolution is within reach: canonical levels, Dragonair moved from 55 to 45', () => {
  let moved = 0;
  for (let d = 1; d <= 151; d++) {
    const lv = G.evolveLevel(d);
    if (!DEX[d].evolvesTo) { assert.equal(lv, 0); continue; }
    assert.ok(lv >= 1 && lv <= TOP, `${DEX[d].name} at ${lv}`);
    if (lv !== DEX[d].evolveLevel) { moved++; assert.equal(d, 148); }
    assert.ok(G.formLevel(DEX[d].evolvesTo) <= TOP);
  }
  assert.equal(moved, 1); assert.equal(G.evolveLevel(148), 45); assert.equal(G.evolveLevel(111), 42); assert.equal(G.evolveLevel(5), 36);
  const p = pet({ speciesId: 148, ctype: 'dragon', lv: 44 }); assert.equal(p.canEvolveNow(), false);
  p.lv = 45; assert.equal(p.canEvolveNow(), true); p.evolve(); assert.equal(p.speciesId, 149);
});
test('the ladder: 30 stages, the same opponents, levels from 1 to 50, never going down', () => {
  const was = [63, 50, 120, 147, 43, 93, 93, 46, 90, 17, 147, 88, 108, 61, 70, 106, 135, 77, 105, 134, 125, 45, 107, 80, 6, 87, 142, 127, 141, 146];
  assert.equal(RULES.battle.stages, 30);
  assert.deepEqual(Array.from({ length: 30 }, (_, i) => B.stageInfo(i + 1).dex), was);
  assert.deepEqual([B.stageLevel(1), B.stageLevel(30)], [1, TOP]);
  for (let n = 1; n < 30; n++) assert.ok(B.stageLevel(n + 1) >= B.stageLevel(n));
  // each stage is met after the same share of the way to the top as before (within 3 levels)
  for (let n = 1; n <= 30; n++) assert.ok(Math.abs(B.stageLevel(n) / TOP - (1 + Math.round(99 * ((n - 1) / 29) ** 1.6)) / 100) <= 0.06, `stage ${n}`);
  assert.ok(B.wildFighter(30).level === TOP && B.wildFighter(30).stage.last);
});
test('ladder progress and records survive: shared unlocks, stages each pet has beaten', () => {
  const g = start(v5());
  assert.equal(g.player.challengeStage, 12);
  assert.deepEqual(g.pets.map((p) => p.stages), [[1, 2, 3], [1, 2, 4], [1, 2, 5]]);
  const p = g.companion; p.ctype = 'fire'; p.energy = 100;
  B.applyResult(p, true, 12); assert.equal(g.player.challengeStage, 13); assert.ok(p.stages.includes(12));
});

// ---- save upgrade v5 -> v6
test('v5 -> v6: every pet exactly as it was, an empty bag, and the old save stays as a backup', () => {
  const o = v5(), raw = JSON.stringify(o), g = start(o);
  o.pets.forEach((q, i) => { for (const k of KEPT) assert.deepEqual(g.pets[i][k], q[k], k); });
  assert.deepEqual([g.companionUid, g.yard.food, g.bag], [1, 40, {}]);
  for (const k of ['streak', 'bestStreak', 'challengeStage', 'nestReadyAt', 'nextUid', 'scene', 'totalMedals']) assert.deepEqual(g.player[k], o.player[k], k);
  o.player.dexReg.forEach((b, i) => assert.equal(g.player.dexReg[i] & b, b, 'discoveries'));
  assert.equal(localStorage.getItem('tp.save5'), raw);
  assert.equal(JSON.parse(localStorage.getItem('tp.save6')).v, 6);
  assert.deepEqual(g.player.news, { kind: 'cap', above: [] });
});
test('v5 -> v6 with pets above level 50: they are listed, and not changed', () => {
  const g = start(v5([{ speciesId: 6, lv: 72, xp: 310 }, { speciesId: 9, lv: 50, xp: 20 }, { speciesId: 3, lv: 51, xp: 0 }, { speciesId: -1, lv: 1, eggTarget: 25 }]));
  assert.deepEqual(g.pets.map((p) => [p.lv, p.xp]), [[72, 310], [50, 20], [51, 0], [1, 0]].map(([l, x], i) => [l, i === 3 ? 12 : x]));
  assert.deepEqual(g.player.news.above, [{ dex: 6, name: 'N0', lv: 72 }, { dex: 3, name: 'N2', lv: 51 }]);
  g.flush(); const h = reopen(); assert.deepEqual(h.pets.map((p) => p.lv), [72, 50, 51, 1]);
});
test('the upgrade is repeat-safe: on its own result, from the backup again, and after a reload', () => {
  const o = v5(), a = migrateV5(o);
  assert.deepEqual(migrateV5(a), a); assert.deepEqual(migrateV5(o), a); assert.notEqual(a.pets[0], o.pets[0]);
  const g = start(o); g.dismissNews(); I.addItem(g.bag, 'oran', 3); g.pets[1].gainXp(400); g.flush();
  const h = reopen(); assert.deepEqual([h.bag, h.player.news, h.pets[1].lv], [{ oran: 3 }, null, g.pets[1].lv]);
  localStorage.removeItem('tp.save6');  // interrupted before it was written: the backup still works
  const again = reopen(); assert.deepEqual([again.pets.length, again.bag, again.pets[1].lv], [3, {}, 12]);
});
test('reset erases every save, backups included', () => {
  const g = start(v5()); g.flush(); localStorage.setItem('tp.save4', '{}'); localStorage.setItem('tp.world', '{}');
  g.reset(); g.flush();
  for (const k of ['tp.save6', 'tp.save5', 'tp.save4', 'tp.world', 'tp.pet']) assert.equal(localStorage.getItem(k), null, k);
});
test('a new game: level 1, an empty bag, nothing to explain', () => {
  const g = reopen(); assert.deepEqual([g.bag, g.player.news, g.pets.length], [{}, null, 1]);
});

// ---- the bag
test('items: each has a name, a text, an icon, a category, where it is used and what it does', () => {
  assert.deepEqual(I.ITEM_IDS, ['oran', 'sitrus', 'pecha']);
  for (const id of I.ITEM_IDS) {
    const it = I.ITEMS[id];
    assert.ok(it.name && it.desc.length && it.category && it.use.length && Object.keys(it.effect).length, id);
    assert.equal(it.icon.length, 12); for (const row of it.icon) assert.equal(row.length, 12, `${id}: ${row}`);
  }
  assert.deepEqual([I.ITEMS.oran.effect.heal, I.ITEMS.sitrus.effect.heal, I.ITEMS.pecha.effect.friendship], [0.2, 0.4, 1]);
  assert.ok(I.canUse('oran', 'trip') && !I.canUse('oran', 'encounter') && I.canUse('pecha', 'encounter') && !I.canUse('pecha', 'trip') && !I.canUse('nothing', 'trip'));
});
test('the bag: adding, taking, never below zero, never half an item', () => {
  const bag = {};
  assert.equal(I.addItem(bag, 'oran', 2), 2); assert.equal(I.addItem(bag, 'pecha'), 1); assert.equal(I.addItem(bag, 'rock', 5), 0);
  assert.equal(I.addItem(bag, 'oran', -4), 0); assert.equal(I.addItem(bag, 'oran', 1.9), 1);
  assert.deepEqual(bag, { oran: 3, pecha: 1 });
  assert.equal(I.takeItem(bag, 'oran', 5), false); assert.equal(I.takeItem(bag, 'sitrus'), false); assert.equal(I.takeItem(bag, 'oran', 0), false);
  assert.deepEqual(bag, { oran: 3, pecha: 1 }, 'a refused use changes nothing');
  assert.equal(I.takeItem(bag, 'pecha'), true); assert.equal(I.takeItem(bag, 'pecha'), false, 'the second tap finds none');
  assert.deepEqual(bag, { oran: 3 }); assert.equal(I.count(bag, 'pecha'), 0);
  assert.deepEqual(I.contents(bag).map((x) => [x.id, x.n, x.name]), [['oran', 3, 'ORAN BERRY']]);
  assert.deepEqual(I.cleanBag({ oran: -2, sitrus: 2.7, pecha: 'x', later: 4 }), { sitrus: 2, later: 4 });
  assert.deepEqual(I.cleanBag(null), {});
});
test('the bag is the player\'s: it survives reloads and changing companions', () => {
  const g = start(v5()); g.dismissNews(); I.addItem(g.bag, 'sitrus', 2); I.addItem(g.bag, 'pecha', 1);
  g.setCompanion(g.pets[1]); g.flush();
  const h = reopen(); assert.deepEqual([h.companionUid, h.bag], [2, { sitrus: 2, pecha: 1 }]);
  h.setCompanion(null); h.flush(); assert.deepEqual(reopen().bag, { sitrus: 2, pecha: 1 });
});
test('the food of the habitat and the feeder never comes from the bag', () => {
  const g = start(v5()); const p = g.companion; p.fullness = 20; g.yard.food = 3;
  p.feedBerry(0); p.feedBerry(1); p.feedCandy(); g.refillFeeder();
  assert.deepEqual(g.bag, {}); assert.ok(p.fullness > 20); assert.equal(g.yard.food, RULES.pasture.meals);
});
