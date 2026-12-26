import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { v3 } from './saves.mjs';
const { Game } = await import('../js/game.js');
const { Pet, Player, eggBlocked } = await import('../js/pet.js');
const { DEX } = await import('../js/data.js');
const battle = await import('../js/battle.js');
const { RULES } = await import('../js/rules.js');
const { familyOf } = await import('../js/growth.js');

beforeEach(() => localStorage.clear());
const load = (save) => { localStorage.setItem('tp.world', JSON.stringify(save)); const g = new Game(); g.load(); return g; };

test('families: every member of a line shares one root, branches included', () => {
  for (const line of [[4, 5, 6], [10, 11, 12], [133, 134, 135, 136], [63, 64, 65], [25, 26], [143]]) for (const d of line) assert.equal(familyOf(d), line[0]);
  DEX.forEach((d, i) => { if (i && d.evolvesTo) assert.equal(familyOf(i), familyOf(d.evolvesTo)); });
});
test('owning any member blocks the family, and it returns when the last one is gone', () => {
  const pl = new Player(); pl.dexReg[0] = 1; const p = new Pet(pl);
  const roll = (owned) => { const s = new Set(); for (let i = 0; i < 12000; i++) s.add(p.pickEggSpecies(owned)); return s; };
  for (const [owned, root] of [[6, 4], [135, 133], [134, 133], [12, 10]]) { assert.ok(!roll([owned]).has(root)); assert.ok(roll([]).has(root)); }
});
test('random eggs never repeat a family from habitat, pasture or unhatched eggs', () => {
  const g = load(v3()), owned = g.ownedSpecies();
  assert.deepEqual(owned, [5, 9, 6, 10, 10, 25]);  // the last one is an egg
  const p = new Pet(g.player);
  for (let i = 0; i < 6000; i++) { const d = p.pickEggSpecies(owned); assert.ok(!owned.some((o) => familyOf(o) === familyOf(d))); }
});
test('filling every slot from the nest gives as many different families', () => {
  for (let k = 0; k < 150; k++) {
    localStorage.clear(); const g = new Game(); g.load();
    g.pets[0].chooseStarter(4); g.pets[0].hatch();
    while (g.ownedCount() < RULES.maxOwned) { g.player.nestReadyAt = 0; assert.ok(g.takeNestEgg()); }
    assert.equal(new Set(g.ownedSpecies().map(familyOf)).size, RULES.maxOwned);
  }
});
test('a species can come back once it is gone, even when discovered or everything is', () => {
  const pl = new Player(); pl.dexReg = Array(19).fill(255); pl.dexReg[18] = 127;
  const p = new Pet(pl), seen = new Set();
  for (let i = 0; i < 40000; i++) seen.add(p.pickEggSpecies([]));
  assert.equal(seen.size, DEX.filter((d, i) => i && d.rarity > 0).length);
  const one = new Player(); one.dexReg[1] = 0b110; one.dexReg[2] = 0; one.dexReg[1] |= 0b1000;  // one whole line discovered
  const q = new Pet(one); let again = false;
  for (let i = 0; i < 20000 && !again; i++) again = [10].includes(q.pickEggSpecies([]));
  assert.ok(again);
});
test('existing duplicates stay, and evolving into an owned species is allowed', () => {
  const g = load(v3()); assert.equal(g.pets.filter((p) => p.speciesId === 10).length, 2);
  const p = g.pets[0]; p.lv = 36; p.evolve(); assert.equal(p.speciesId, 6);
  assert.ok(eggBlocked(6, g.ownedSpecies()));
});
test('ladder: a hatchling can start, and difficulty has no walls or gaps', () => {
  const r = battle.rng(11), base = DEX.map((d, i) => i).filter((i) => i && DEX[i].rarity === 1), top = DEX.map((d, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3);
  const win = (n, extra = 0) => {
    const foe = battle.wildFighter(n), lv = foe.level, t = Math.round(25 * Math.min(1, lv / (0.36 * RULES.growth.maxLevel))), pool = lv < 16 ? base : top; let w = 0;
    for (let i = 0; i < 900; i++) w += battle.simulate(battle.makeFighter(pool[i % pool.length], Math.min(RULES.growth.maxLevel, lv + extra), { hp: t, atk: t, def: t, spe: t }), foe, r).winner === 0;
    return w / 900;
  };
  const same = Array.from({ length: RULES.battle.stages }, (_x, i) => win(i + 1));
  assert.ok(same[0] > 0.6, `stage 1: ${same[0]}`); assert.ok(same[29] > 0.1 && same[29] < 0.6, `last: ${same[29]}`);
  for (let n = 1; n <= 24; n++) assert.ok(win(n, 3) > 0.45, `stage ${n} with 3 more levels: ${win(n, 3)}`);
  for (let n = 1; n < 30; n++) assert.ok(battle.stageLevel(n + 1) >= battle.stageLevel(n));
});
test('a new game: Pikachu can be the starter, and the nest has nothing until 12 hours later', () => {
  localStorage.clear(); const g = new Game(); g.load(); const p = g.starterPet(), now = Date.now;
  assert.equal(g.nestReady(), false);
  p.chooseStarter(25); p.hatch();
  assert.equal(p.speciesId, 25); assert.equal(g.nestReady(), false); assert.equal(g.takeNestEgg(), null);
  assert.ok(Math.abs(g.nestWaitS() - 12 * 3600) < 5);
  try { const at = now() + 12 * 3600e3 + 5000; Date.now = () => at; assert.equal(g.nestReady(), true); assert.ok(g.takeNestEgg()); assert.ok(g.nestWaitS() > 11 * 3600); } finally { Date.now = now; }
});
