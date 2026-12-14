import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { v1, v2, v3, oldPet } from './saves.mjs';
const { Game } = await import('../js/game.js');
const { migratePet } = await import('../js/migrate.js');
const { STATS, trainingTotal } = await import('../js/growth.js');

beforeEach(() => localStorage.clear());
const start = (key, save) => { localStorage.setItem(key, JSON.stringify(save)); const g = new Game(); g.load(); return g; };

test('v3: levels, training and everything else', () => {
  const old = v3(), g = start('tp.world', old), all = g.pets;
  assert.deepEqual(all.map((p) => p.uid), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([g.companion.uid, g.pasture.length], [1, 5]);
  assert.deepEqual(all.map((p) => p.lv), [16, 36, 39, 1, 3, 1]);  // the third: what 80 fights and its training earn with the XP curve of top level 50
  assert.deepEqual(all.slice(0, 3).map((p) => p.train), [{ hp: 0, atk: 15, def: 1, spe: 8 }, { hp: 0, atk: 0, def: 1, spe: 0 }, { hp: 0, atk: 25, def: 25, spe: 25 }]);
  const before = [...old.pets, ...old.reserve];
  all.forEach((p, i) => { for (const k of ['speciesId', 'nick', 'shiny', 'bond', 'medals', 'battleWins', 'battleLosses', 'ageMinutes', 'careMistakes', 'eggTarget', 'berryKnown', 'energy']) assert.deepEqual(p[k], before[i][k], k); });
  assert.deepEqual(all[0].legacy, { level: 41, trAtk: 60, trDef: 3, trSpe: 30, geneAtk: 104, geneDef: 93, geneSpe: 110 });
  assert.equal(all[5].legacy, null);
  for (const k of ['streak', 'bestStreak', 'totalMedals', 'challengeStage', 'scene', 'nextUid', 'gameHi', 'strHi', 'dexReg']) assert.deepEqual(g.player[k], old.player[k], k);
  assert.equal(g.player.news.list.length, 5);
  assert.equal(all.filter((p) => p.speciesId === 10).length, 2);  // duplicates stay
});
test('the old save is left untouched and the upgrade runs once', () => {
  const raw = JSON.stringify(v3()); localStorage.setItem('tp.world', raw);
  const g = new Game(); g.load(); g.pets[0].gainXp(5000); g.player.news = null; g.flush();
  assert.equal(localStorage.getItem('tp.world'), raw);
  const lv = g.pets[0].lv, h = new Game(); h.load();
  assert.equal(h.pets[0].lv, lv); assert.equal(h.player.news, null);
  assert.deepEqual(h.pets[0].legacy, g.pets[0].legacy);
});
test('a declined evolution can be offered again after the upgrade', () => {
  const p = start('tp.world', v3()).pets[0]; p.gainXp(1e5);
  assert.ok(p.wantEvolveButton());
});
test('v2 with four pets and the v1 single pet', () => {
  const g = start('tp.world', v2()); assert.deepEqual([g.companion.uid, g.pasture.length], [1, 3]);
  localStorage.clear();
  const h = start('tp.pet', v1()), p = h.pets[0];
  assert.deepEqual([p.speciesId, p.lv, p.train.atk, p.legacy.level, p.uid, h.player.challengeStage], [2, 16, 10, 26, 1, 12]);
  assert.ok(localStorage.getItem('tp.pet'));
});
test('reset really starts over', () => {
  const g = start('tp.world', v3()); g.reset(); g.save(); g.flush(); g.update(Date.now());  // the page saves again as it unloads
  const h = new Game(); h.load();
  assert.equal(h.ownedCount(), 1); assert.ok(h.pets[0].isEgg());
});
test('thousands of random old pets: limits hold and nothing is lost', () => {
  for (let i = 0; i < 5000; i++) {
    const r = (n) => Math.floor(Math.random() * n);
    const po = oldPet({ speciesId: 1 + r(151), ageMinutes: r(10) ? r(60000) : 1e9, battleWins: r(3000), battleLosses: r(3000), trAtk: r(101), trDef: r(101), trSpe: r(101) });
    const p = migratePet(po);
    assert.ok(p.lv >= 1 && p.lv <= 100 && p.lv <= p.legacy.level && Number.isInteger(p.lv) && Number.isInteger(p.xp));
    assert.ok(STATS.every((k) => p.train[k] >= 0 && p.train[k] <= 25) && trainingTotal(p.train) <= 75);
    assert.equal(p.speciesId, po.speciesId);
  }
  const bare = migratePet({ speciesId: 4 });  // a very old or damaged pet
  assert.deepEqual([bare.lv, bare.xp, bare.train], [1, 0, { hp: 0, atk: 0, def: 0, spe: 0 }]);
});
