// The buttons of the test version (js/testtools.js): each leaves a game the rules accept.
import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
const T = await import('../js/testtools.js');
const { Game } = await import('../js/game.js');
const { RULES } = await import('../js/rules.js');
const G = await import('../js/gear.js');
const { AREA_IDS } = await import('../js/areas.js');
const { wildOf, wantsToJoin, joinable } = await import('../js/wild.js');
const { trainingTotal } = await import('../js/growth.js');

const open = () => { const g = new Game(); g.load(); return g; };
const full = () => { const g = open(); T.everything(g); return g; };
beforeEach(() => localStorage.clear());

test('everything: three Pokemon, a companion, all equipment placed, all areas; the same after a reload', () => {
  full();
  const g = open();
  assert.equal(g.pets.length, 3); assert.ok(g.companion && !g.starterPet()); assert.equal(g.roomLeft(), 1);
  assert.deepEqual([g.gear.home.every(Boolean), g.gear.yard.every(Boolean)], [true, true]);
  for (const id of G.GEAR_IDS) assert.ok(G.placedCount(g.gear, id) <= G.owned(g.gear, id), id);
  assert.deepEqual([...g.world.areas].sort(), [...AREA_IDS].sort());
  assert.equal(g.player.news, null); assert.ok(g.pets.every((p) => p.ctype && !p.askType));
});
test('every placing set fits, and everyone may use any piece', () => {
  const g = full(), now = Math.floor(Date.now() / 1000), seen = new Set();
  for (let i = 0; i < 4; i++) {
    T.placeSet(g, 'home'); T.placeSet(g, 'yard');
    for (const id of g.gear.yard) seen.add(id);
    assert.ok(g.gear.home.every(Boolean) && g.gear.yard.every(Boolean));
  }
  assert.equal(seen.size, 9);
  T.setTraining(g, g.companion, true); T.readyForGear(g);
  for (const p of g.pets) for (const id of G.GEAR_IDS) assert.equal(G.whyNot(p, id, { place: 'home', epoch: now }), '', id);
});
test('Pokemon: adding up to the limit, removing (the companion too), levels, evolving, training', () => {
  const g = full();
  T.addPokemon(g, 150, 99, true);
  const m = g.pets.at(-1);
  assert.deepEqual([m.speciesId, m.lv, m.shiny], [150, RULES.growth.maxLevel, true]);
  assert.match(T.addPokemon(g, 1, 5), /PC/); assert.deepEqual([g.pets.length, g.box.length], [RULES.maxOwned, 1]); T.fillPc(g, 99); assert.equal(g.box.length, RULES.pc.places); assert.match(T.addPokemon(g, 1, 5), /Full/); T.emptyPc(g); assert.equal(g.box.length, 0);
  const c = g.companion;
  T.removePokemon(g, c); assert.ok(g.companion && g.companion !== c);
  T.addPokemon(g, 1, 5);
  const b = g.pets.at(-1);
  T.readyToEvolve(g, b); assert.ok(b.canEvolveNow());
  T.setLevel(g, b, 80); assert.equal(b.lv, RULES.growth.maxLevel);
  T.setTraining(g, b, true); assert.equal(trainingTotal(b.train), RULES.training.totalCap);
  for (const p of [...g.pets]) T.removePokemon(g, p);
  assert.equal(g.pets.length, 1); assert.ok(g.pets[0].isEgg());
  assert.match(T.setLevel(g, g.pets[0], 5), /egg/); assert.match(T.setLevel(g, null, 5), /Choose/);
});
test('the nest gives its egg at once', () => {
  const g = full(); g.player.nestReadyAt = 9e9;
  T.addEgg(g); assert.ok(g.takeNestEgg()); assert.match(T.addEgg(g), /Full/);
});
test('expeditions: wild Pokemon come, one wants to join and can', () => {
  const g = full();
  assert.match(T.callWild(g), /exploring first/); assert.match(T.makeFriend(g), /exploring first/);
  for (const area of AREA_IDS) {
    T.setNeeds(g, g.companion, 'good');
    assert.equal(g.startTrip(area), '');
    T.callWild(g); assert.ok(wildOf(g.world, area).some((x) => !x.hidden), area);
    T.makeFriend(g);
    const x = wildOf(g.world, area).find((q) => !q.hidden && wantsToJoin(q));
    assert.ok(x && joinable(g.world, x.id), area);
    if (area === AREA_IDS[0]) { assert.ok(!g.recruit(x.id).error); assert.equal(g.pets.length, RULES.maxOwned); }
    T.healTrip(g); assert.equal(g.world.trip.hp, g.companion.stat('hp'));
    g.endTrip();
  }
});
test('money, berries, ladder and feeder stay within the rules', () => {
  const g = full();
  T.noMoney(g); T.giveMoney(g, 1000); assert.equal(g.purse.money, 1000);
  T.setStage(g, 99); assert.equal(g.player.challengeStage, RULES.battle.stages); T.setStage(g, NaN); assert.equal(g.player.challengeStage, 1);
  T.feeder(g, 0); assert.equal(g.yard.food, 0); T.feeder(g, 1); assert.equal(g.yard.food, RULES.pasture.meals);
  T.fillDex(g); assert.equal(g.player.registeredCount(), 151);
});
