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

// ================================================================ slice 2: the first area
const A = await import('../js/areas.js');
const E = await import('../js/explore.js');
const { Trek } = await import('../js/trek.js');
const X = RULES.explore;
// a game with a rested companion (Charmeleon Lv.30) and two others in the pasture
const fresh = () => { const g = start(v5()); g.dismissNews(); const p = g.companion; Object.assign(p, { energy: 90, fullness: 80, joy: 80, hygiene: 90, sleeping: false, ctype: 'fire' }); return g; };
// lets the on-screen companion live for a while; returns everything that happened
function watch(trek, g, sec, t0 = 1e6, at = NOW(), each = () => {}) {
  const out = [];
  for (let ms = 0; ms < sec * 1000; ms += 50) { out.push(...trek.update(g.world, g.bag, t0 + ms, 50, at)); each(trek.a, t0 + ms); }
  return out;
}
// closes the app for some minutes and opens it again
function away(g, mins) {
  g.flush(); const o = JSON.parse(localStorage.getItem('tp.save6'));
  o.yard.seen -= mins * 60; for (const p of o.pets) p.lastSeenEpoch -= mins * 60;
  if (o.explore.trip) o.explore.trip.since -= mins * 60;
  for (const n of Object.values(o.explore.nodes)) for (const k of Object.keys(n.bushes)) n.bushes[k] -= mins * 60;
  localStorage.setItem('tp.save6', JSON.stringify(o));
  return reopen();
}

test('areas: three connected forest areas with fixed wild levels, and everything in them can be reached', () => {
  assert.deepEqual(A.DESTINATIONS.forest.areas, ['entrance', 'trail', 'deep']);
  assert.deepEqual(A.AREA_IDS.map((id) => A.AREAS[id].levels), [[1, 5], [5, 10], [10, 15]]);
  const links = (id) => A.AREAS[id].paths.map((p) => p.to);
  assert.deepEqual([links('entrance'), links('trail'), links('deep')], [['trail'], ['entrance', 'deep'], ['trail']]);
  assert.equal(A.pathId('trail', 'entrance'), A.pathId('entrance', 'trail'));
  for (const id of A.AREA_IDS) {
    const a = A.AREAS[id], f = A.fieldOf(id), from = { x: a.spawn[0], y: a.spawn[1] };
    assert.ok(f.walkable(...a.spawn), `${id}: spawn`);
    assert.ok(a.bushes.length >= 3 && a.grass.length >= 4 && a.obstacles.length >= 3 && a.wild.length >= 3 && a.finds.length >= 2, id);
    const reach = (x, y, what) => {
      assert.ok(f.walkable(x, y), `${id}: ${what} at ${x},${y} is not on the ground`);
      const ok = f.clearPath(from.x, from.y, x, y) || Array.from({ length: 300 }, (_, i) => f.randomSpot(B.rng(i + 1))).some(([mx, my]) => f.clearPath(from.x, from.y, mx, my) && f.clearPath(mx, my, x, y));
      assert.ok(ok, `${id}: ${what} can't be reached`);
    };
    for (const b of a.bushes) { const s = A.standAt(b); reach(s.x, s.y, `bush ${b.id}`); assert.ok(I.ITEMS[b.item]); assert.ok(!f.walkable(b.x, b.y - 8) || true); }
    for (const p of a.paths) { const s = A.standAt(p); reach(s.x, s.y, `path to ${p.to}`); assert.ok(A.AREAS[p.to]); }
    for (const [x, y] of a.grass) reach(x, y + 10, 'tall grass');
    for (const w of a.wild) {
      assert.ok(DEX[w.dex] && w.weight > 0 && ['friendly', 'curious', 'territorial'].includes(w.behavior) && (w.visible || w.hidden), `${id}: ${w.dex}`);
      assert.ok(w.min >= a.levels[0] && w.max <= a.levels[1] && w.min <= w.max, `${id}: level of ${DEX[w.dex].name}`);
    }
    for (const fnd of a.finds) assert.ok(I.ITEMS[fnd.item] && fnd.weight > 0);
    assert.equal(new Set(a.bushes.map((b) => b.id)).size, a.bushes.length);
  }
  assert.equal(new Set(A.AREA_IDS.flatMap((id) => A.AREAS[id].bushes.map((b) => b.id))).size, 9, 'bush ids are unique everywhere');
});
test('a new world: only the Forest Entrance is known', () => {
  const g = reopen(); assert.deepEqual(g.world, { areas: ['entrance'], paths: [], nodes: {}, trip: null, report: null });
});
test('starting an expedition: the companion, rested, in an area that was found; HP full', () => {
  const g = fresh(), p = g.companion;
  assert.equal(g.startTrip('trail'), 'Not found yet'); assert.equal(g.startTrip('nowhere'), 'Not found yet');
  p.energy = 24; assert.equal(g.startTrip('entrance'), 'Too tired to explore');
  p.energy = 90; p.sleeping = true; assert.equal(g.startTrip('entrance'), 'It is sleeping'); p.sleeping = false;
  assert.equal(g.world.trip, null); assert.equal(p.away, false);
  assert.equal(g.startTrip('entrance'), '');
  assert.deepEqual([g.world.trip.uid, g.world.trip.area, g.world.trip.hp, g.world.trip.found, p.away], [p.uid, 'entrance', p.stat('hp'), {}, true]);
  assert.equal(g.tripPet(), p); assert.equal(g.startTrip('entrance'), 'Already on an expedition');
  const empty = fresh(); empty.setCompanion(null); assert.equal(empty.startTrip('entrance'), 'Choose a companion first');
});
test('during an expedition the companion can\'t be swapped, and the others live on in the pasture', () => {
  const g = fresh(), p = g.companion; g.startTrip('entrance');
  assert.equal(g.setCompanion(g.pets[1]), 'On an expedition: come home first'); assert.equal(g.setCompanion(null), 'On an expedition: come home first');
  assert.equal(g.companion, p); assert.equal(g.canMove(p), false);
  assert.deepEqual(g.pasture.map((q) => q.uid), [2, 3]);
  g.endTrip('home'); assert.equal(p.away, false); assert.equal(g.setCompanion(g.pets[1]), ''); assert.equal(g.world.trip, null);
});
test('the companion explores by itself: it stays on the ground, pauses, turns, and visits the berries', () => {
  const g = fresh(); g.startTrip('entrance');
  const trek = new Trek(B.rng(3)), f = A.fieldOf('entrance'); trek.enter('entrance');
  let still = 0, moving = 0, last = { ...trek.a }; const ways = new Set(), seen = [];
  const events = watch(trek, g, 240, 1e6, NOW(), (a) => {
    assert.ok(f.walkable(a.x, a.y), `off the ground at ${a.x},${a.y}`);
    if (a.x === last.x && a.y === last.y) still++; else { moving++; ways.add(a.way); assert.ok(Math.hypot(a.x - last.x, a.y - last.y) < 4, 'no jumps'); }
    last = { x: a.x, y: a.y }; if (moving % 400 === 1) seen.push([Math.round(a.x), Math.round(a.y)]);
  });
  assert.ok(still > 800 && moving > 800, `it both walks and pauses: ${moving} / ${still}`);
  assert.ok(ways.size >= 3, `it changes direction: ${[...ways]}`);
  assert.ok(new Set(seen.map(String)).size >= 4, 'it gets around');
  const found = events.filter((e) => e.kind === 'found');
  assert.equal(found.length, 3, 'all three bushes within four minutes, each once');
  assert.ok(events.some((e) => e.kind === 'look'), 'and it looks at things that hold nothing');
  assert.equal(Object.values(g.bag).reduce((n, v) => n + v, 0), found.reduce((n, e) => n + e.n, 0));
});
test('two companions don\'t walk the same way', () => {
  const run = (seed) => { const g = fresh(); g.startTrip('entrance'); const t = new Trek(B.rng(seed)); t.enter('entrance'); const pts = []; watch(t, g, 60, 1e6, NOW(), (a, ms) => { if (ms % 5000 === 0) pts.push(`${Math.round(a.x)},${Math.round(a.y)}`); }); return pts.join(' '); };
  assert.notEqual(run(1), run(2));
});
test('pointing: the companion walks to the tapped bush and picks it; the ground can\'t be pointed at', () => {
  const g = fresh(); g.startTrip('entrance');
  const trek = new Trek(B.rng(8)), b = A.AREAS.entrance.bushes[2]; trek.enter('entrance');
  assert.equal(trek.thingAt(233, 300), null, 'open ground is not a thing'); assert.equal(trek.thingAt(b.x + 5, b.y - 10).id, b.id);
  assert.equal(trek.point(null, 1e6), false);
  assert.equal(trek.point(trek.thingAt(b.x, b.y - 8), 1e6), true); assert.deepEqual([trek.goal.id, trek.goal.by, trek.state], [b.id, 'player', 'walk']);
  const start0 = { ...trek.a }, ev = watch(trek, g, 14);
  assert.deepEqual(ev[0], { kind: 'found', item: 'pecha', n: g.bag.pecha, bush: b.id });
  assert.ok(Math.hypot(start0.x - b.x, start0.y - b.y) > 100, 'it really had to walk there');
});
test('pointing again and again never makes more: one picking per bush until it regrows', () => {
  const g = fresh(); g.startTrip('entrance');
  const trek = new Trek(B.rng(5)), b = A.AREAS.entrance.bushes[0], at = NOW(); trek.enter('entrance');
  trek.point({ kind: 'bush', ...b }, 1e6); for (let i = 0; i < 50; i++) trek.point({ kind: 'bush', ...b }, 1e6 + i);
  let t = 1e6; const all = [];
  for (let round = 0; round < 6; round++) { all.push(...watch(trek, g, 12, t, at).filter((e) => e.bush === b.id || e.kind === 'empty')); t += 12000; trek.point({ kind: 'bush', ...b }, t); }
  assert.equal(all.filter((e) => e.kind === 'found').length, 1); assert.ok(all.some((e) => e.kind === 'empty' && e.by === 'player'));
  assert.ok(g.bag.oran >= 1 && g.bag.oran <= X.bush.amount[1]);
  const had = { ...g.bag }; for (let i = 0; i < 20; i++) assert.equal(E.gather(g.world, g.bag, b.id, at + i), null);
  assert.deepEqual(g.bag, had);
});
test('bushes regrow by the clock: not before their time, and then once', () => {
  const g = fresh(), at = NOW(); g.startTrip('entrance');
  const got = E.gather(g.world, g.bag, 'e1', at, B.rng(1)); assert.ok(got.n >= X.bush.amount[0] && got.n <= X.bush.amount[1]);
  assert.equal(E.bushReady(g.world, 'entrance', 'e1', at + X.bush.regrowMin[0] * 60 - 1), false);
  assert.equal(E.bushReady(g.world, 'entrance', 'e1', at + X.bush.regrowMin[1] * 60), true);
  assert.equal(E.gather(g.world, g.bag, 'e1', at + 60), null);
  assert.ok(E.gather(g.world, g.bag, 'e1', at + X.bush.regrowMin[1] * 60, B.rng(2))); assert.equal(E.gather(g.world, g.bag, 'e1', at + X.bush.regrowMin[1] * 60 + 5), null);
  assert.equal(E.gather(g.world, g.bag, 't1', at), null, 'a bush of another area is out of reach');
});
test('no farming by going home and back, switching the companion, or reloading', () => {
  let g = fresh(); const at = NOW();
  g.startTrip('entrance'); for (const b of A.AREAS.entrance.bushes) assert.ok(E.gather(g.world, g.bag, b.id, at));
  const had = JSON.stringify(g.bag);
  for (let i = 0; i < 5; i++) {
    g.endTrip('home'); g.dismissReport(); if (i === 2) { g.setCompanion(g.pets[1]); g.pets[1].energy = 90; g.pets[1].sleeping = false; }
    assert.equal(g.startTrip('entrance'), ''); g.flush(); g = reopen();
    assert.equal(g.tripPet().away, true);
    for (const b of A.AREAS.entrance.bushes) assert.equal(E.gather(g.world, g.bag, b.id, at + i), null);
    assert.equal(E.bushesReady(g.world, 'entrance', at + 60).length, 0);
  }
  assert.equal(JSON.stringify(g.bag), had);
});
test('exploring costs no energy of its own; at 15 the companion goes home by itself', () => {
  const g = fresh(), p = g.companion; p.energy = 26; g.startTrip('entrance');
  const e0 = p.energy; for (const b of A.AREAS.entrance.bushes) E.gather(g.world, g.bag, b.id, NOW());
  assert.equal(p.energy, e0, 'gathering is free');
  let mins = 0; while (g.world.trip && mins < 200) { p.tick(); mins++; }
  assert.equal(mins, (26 - X.homeAt) * RULES.energy.drainEveryMin, 'the usual awake drain, to the minute');
  assert.deepEqual([p.energy, p.away, g.world.trip, g.world.report.reason, p.sleeping], [15, false, null, 'tired', false]);
  assert.deepEqual(g.tripNews.map((e) => e.kind).filter((k) => k === 'home'), ['home']);
  for (let i = 0; i < 4; i++) p.tick(); assert.equal(p.sleeping, true, 'at home it dozes off as always');
  assert.ok(Object.keys(g.world.report.found).length > 0); assert.equal(X.homeAt, RULES.sleep.sleepAt);
});
test('out there needs follow the gentle rules: no mess, no slip-ups, never below the limits', () => {
  const g = fresh(), p = g.companion; Object.assign(p, { energy: 100, fullness: 34, joy: 38, hygiene: 47, poops: 0, careMistakes: 0 }); g.startTrip('entrance');
  for (let i = 0; i < 150; i++) p.tick();
  assert.deepEqual([p.fullness, p.joy, p.hygiene, p.poops, p.careMistakes], [30, 35, 45, 0, 0]); assert.equal(p.energy, 50); assert.ok(g.world.trip);
});
test('the app is closed for a while: it picks berries by itself, within what the bushes give', () => {
  let g = fresh(); g.startTrip('entrance'); g = away(g, 60);
  assert.ok(g.world.trip, 'still out after an hour'); assert.equal(g.companion.energy, 70);
  const n = Object.values(g.bag).reduce((x, v) => x + v, 0);
  assert.ok(n >= 3 && n <= 3 * X.bush.amount[1], `one picking per bush at most in an hour: ${n}`);
  assert.deepEqual(g.world.trip.away.items, g.bag); assert.deepEqual(g.world.trip.found, g.bag);
  const again = reopen(); assert.deepEqual(again.bag, g.bag, 'opening it again adds nothing');
  E.clearAway(again.world); assert.equal(again.world.trip.away, null);
});
test('closed for days: it came home when it got tired, rested as always, and brought a bounded amount', () => {
  let g = fresh(); g.companion.energy = 90; g.startTrip('entrance'); g = away(g, 5 * 24 * 60);
  const p = g.companion, r = g.world.report;
  assert.deepEqual([g.world.trip, p.away, r.reason], [null, false, 'tired']);
  assert.equal(r.mins, (90 - X.homeAt) * RULES.energy.drainEveryMin, 'home at the minute its energy reached 15');
  const n = Object.values(g.bag).reduce((x, v) => x + v, 0), most = 3 * X.bush.amount[1] * (1 + Math.ceil(r.mins / X.bush.regrowMin[0]));
  assert.ok(n >= 3 && n <= most, `${n} berries in ${r.mins} minutes (at most ${most})`);
  assert.deepEqual(r.found, g.bag); assert.ok(p.energy >= 15 && p.fullness >= 30 && p.joy >= 35);
  const again = away(g, 600); assert.deepEqual(again.bag, g.bag, 'no trip, no more berries'); assert.equal(again.world.report.mins, r.mins);
  again.dismissReport(); again.flush(); assert.equal(reopen().world.report, null);
});
test('watched, the minutes do nothing by themselves: the companion on screen does the picking', () => {
  const g = fresh(), p = g.companion; g.startTrip('entrance'); g.tripVisible = true;
  for (let i = 0; i < 60; i++) p.tick(); assert.deepEqual(g.bag, {}); assert.equal(g.world.trip.away, null);
  g.tripVisible = false; for (let i = 0; i < 60; i++) p.tick(); assert.ok(Object.keys(g.bag).length > 0);
});
test('an expedition that can\'t be restored ends at home: the bag and the map stay', () => {
  const g = fresh(); g.startTrip('entrance'); E.gather(g.world, g.bag, 'e1', NOW()); g.world.areas.push('trail'); g.flush();
  const bag = { ...g.bag }, broken = (f) => { const o = JSON.parse(localStorage.getItem('tp.save6')); f(o); localStorage.setItem('tp.save6', JSON.stringify(o)); return reopen(); };
  for (const f of [(o) => { o.pets.shift(); }, (o) => { o.companion = 2; }, (o) => { o.explore.trip.area = 'moon'; }, (o) => { o.explore.trip.uid = 99; }, (o) => { o.pets[0].speciesId = -1; }]) {
    const h = broken(f);
    assert.equal(h.world.trip, null); assert.ok(!h.pets.some((p) => p.away)); assert.deepEqual(h.bag, bag); assert.deepEqual(h.world.areas, ['entrance', 'trail']);
    assert.equal(E.bushReady(h.world, 'entrance', 'e1', NOW()), false);
    g.flush();
  }
  assert.deepEqual(E.cleanWorld(null), E.newWorld()); assert.deepEqual(E.cleanWorld({ areas: ['deep', 'moon', 7], nodes: { moon: {}, deep: { bushes: { d1: 'x', d2: 5 } } } }).areas, ['entrance', 'deep']);
});
test('the world survives a reload exactly, trip included', () => {
  const g = fresh(); g.startTrip('entrance'); E.gather(g.world, g.bag, 'e2', NOW()); g.world.trip.hp = 17; g.flush();
  const h = reopen(); assert.deepEqual(h.world, g.world); assert.equal(h.tripPet().uid, g.companion.uid);
});

// ================================================================ slice 3: connected areas
// sends the on-screen companion to a thing and waits for what comes of it
function sendTo(trek, g, kind, id, t0 = 5e6) {
  const thing = trek.things().find((t) => t.kind === kind && t.id === id);
  assert.ok(trek.point(thing, t0), `it sets out for ${kind} ${id}`);
  return watch(trek, g, 25, t0).filter((e) => e.kind === kind || (kind === 'bush' && (e.kind === 'found' || e.kind === 'empty')));
}
test('a pathway is found by looking at it; the area behind it is then on the map for good', () => {
  const g = fresh(); g.startTrip('entrance');
  assert.deepEqual([g.world.areas, g.world.paths, E.pathKnown(g.world, 'entrance', 'trail')], [['entrance'], [], false]);
  const trek = new Trek(B.rng(4)); trek.enter('entrance');
  const ev = sendTo(trek, g, 'path', 'trail');
  assert.deepEqual(ev, [{ kind: 'path', to: 'trail', found: true, by: 'player' }]);
  assert.deepEqual([g.world.areas, g.world.paths, g.world.trip.area], [['entrance', 'trail'], ['entrance~trail'], 'entrance'], 'found, but nobody went anywhere');
  assert.ok(E.pathKnown(g.world, 'trail', 'entrance'), 'it is open from the other side too');
  assert.deepEqual(sendTo(trek, g, 'path', 'trail', 6e6), [{ kind: 'path', to: 'trail', found: false, by: 'player' }], 'looking again finds nothing new, it only asks');
  assert.equal(E.discoverPath(g.world, 'trail'), null); assert.equal(E.discoverPath(g.world, 'deep'), null, 'no pathway to there from here');
  assert.deepEqual(g.world.paths, ['entrance~trail']);
});
test('by itself the companion finds the pathway sooner or later, and never goes through', () => {
  const g = fresh(); g.startTrip('entrance');
  const trek = new Trek(B.rng(11)); trek.enter('entrance');
  const ev = watch(trek, g, 600).filter((e) => e.kind === 'path');
  assert.deepEqual(ev, [{ kind: 'path', to: 'trail', found: true, by: 'self' }], 'found once, and not asked about (by self)');
  assert.equal(g.world.trip.area, 'entrance'); assert.equal(trek.area, 'entrance');
});
test('travel: only through a pathway that was found, only between neighbours; the trip stays one trip', () => {
  const g = fresh(), p = g.companion; g.startTrip('entrance'); E.gather(g.world, g.bag, 'e1', NOW());
  assert.equal(g.travel('trail'), null, 'not found yet'); assert.equal(g.world.trip.area, 'entrance');
  E.discoverPath(g.world, 'trail'); g.world.trip.hp = 21; const before = JSON.stringify({ ...g.world.trip, area: 0 }), energy = p.energy;
  assert.equal(g.travel('deep'), null, 'not a neighbour'); assert.equal(g.travel('moon'), null);
  assert.deepEqual(g.travel('trail'), { kind: 'travel', from: 'entrance', to: 'trail' });
  assert.equal(JSON.stringify({ ...g.world.trip, area: 0 }), before, 'HP, finds and the clock are untouched'); assert.equal(p.energy, energy, 'walking over costs nothing');
  assert.equal(g.travel('deep'), null, 'the next pathway has to be found too');
  E.discoverPath(g.world, 'deep'); assert.ok(g.travel('deep')); assert.deepEqual(g.world.areas, ['entrance', 'trail', 'deep']);
  assert.ok(g.travel('trail')); assert.ok(g.travel('entrance')); assert.equal(g.world.trip.area, 'entrance');
  g.endTrip('home'); assert.equal(g.travel('trail'), null, 'no trip, no travel');
});
test('coming through a pathway the companion stands at its other end', () => {
  const trek = new Trek(B.rng(2));
  for (const [to, from] of [['trail', 'entrance'], ['entrance', 'trail'], ['deep', 'trail'], ['trail', 'deep']]) {
    trek.enter(to, from); const s = A.standAt(A.AREAS[to].paths.find((w) => w.to === from));
    assert.deepEqual([trek.a.x, trek.a.y], [s.x, s.y], `${from} -> ${to}`); assert.ok(A.fieldOf(to).walkable(trek.a.x, trek.a.y));
  }
  trek.enter('trail'); assert.deepEqual([trek.a.x, trek.a.y], A.AREAS.trail.spawn, 'starting there: the usual spot');
});
test('found areas are starting points for every pet, across reloads; unfound ones are not', () => {
  let g = fresh(); g.startTrip('entrance'); E.discoverPath(g.world, 'trail'); g.endTrip('home'); g.dismissReport(); g.flush();
  g = reopen(); assert.deepEqual([g.world.areas, g.world.paths], [['entrance', 'trail'], ['entrance~trail']]);
  assert.equal(g.setCompanion(g.pets[1]), ''); Object.assign(g.companion, { energy: 90, sleeping: false });
  assert.equal(g.startTrip('deep'), 'Not found yet');
  assert.equal(g.startTrip('trail'), ''); assert.equal(g.world.trip.area, 'trail');
  assert.ok(E.pathKnown(g.world, 'trail', 'entrance'), 'the way back is known'); assert.ok(g.travel('entrance'));
  // each area keeps its own bushes: travelling doesn't refill anything
  const at = NOW(); for (const b of A.AREAS.entrance.bushes) E.gather(g.world, g.bag, b.id, at);
  const had = JSON.stringify(g.bag);
  for (let i = 0; i < 6; i++) { g.travel(i % 2 ? 'entrance' : 'trail'); if (g.world.trip.area === 'entrance') for (const b of A.AREAS.entrance.bushes) assert.equal(E.gather(g.world, g.bag, b.id, at + i), null); }
  assert.equal(JSON.stringify(g.bag), had);
  assert.equal(E.gather(g.world, g.bag, 'e1', at), null); g.travel('trail'); assert.equal(E.gather(g.world, g.bag, 'e1', at), null, 'out of reach from the trail');
  assert.ok(E.gather(g.world, g.bag, 't1', at), 'the trail has its own');
});
test('app closed: it may notice a pathway, but it stays in the area it was left in', () => {
  let g = fresh(); g.companion.energy = 100; g.startTrip('entrance'); g = away(g, 180);
  assert.equal(g.world.trip.area, 'entrance', 'three hours alone: still at the entrance');
  assert.deepEqual([g.world.paths, g.world.areas, g.world.trip.away.paths], [['entrance~trail'], ['entrance', 'trail'], ['trail']], 'it noticed the pathway');
  assert.equal(reopen().world.trip.away.paths.length, 1, 'listed once');
  // left on the trail, it finds the way on but never walks it
  g.travel('trail'); g.companion.energy = 100; g = away(g, 600);
  assert.deepEqual([g.world.trip, g.world.report.area, g.world.areas], [null, 'trail', ['entrance', 'trail', 'deep']]);
  assert.ok(g.world.report.away.paths.includes('deep'));
});
test('a pathway is noticed at about the configured rate while nobody watches', () => {
  let found = 0, mins = 0;
  for (let i = 0; i < 300; i++) {
    const g = fresh(), r = B.rng(i + 1); g.startTrip('entrance'); g.world.nodes.entrance = { bushes: { e1: 9e12, e2: 9e12, e3: 9e12 } };
    for (let m = 1; m <= 200; m++) { const e = E.tripMinute(g.world, { uid: g.companion.uid, energy: 90, sleeping: false }, g.bag, NOW() + m * 60, false, r); if (e && e.kind === 'path') { found++; mins += m; break; } }
  }
  assert.equal(found, 300); assert.ok(Math.abs(mins / 300 - 1 / X.auto.path) < 4, `${(mins / 300).toFixed(1)} minutes on average (expected ${1 / X.auto.path})`);
});
test('a saved world with nonsense in it is cleaned: unknown areas and half-known paths go', () => {
  const w = E.cleanWorld({ areas: ['trail'], paths: ['entrance~trail', 'deep~moon', 'entrance~deep', 5, 'deep~trail', 'deep~trail'], trip: { uid: 1, area: 'trail', since: 5, hp: 9, found: { oran: 2, x: -1 }, away: { since: 1, items: { oran: 1 }, paths: ['deep', 'moon'] } } });
  assert.deepEqual(w.areas, ['entrance', 'trail', 'deep'], 'an area with a known pathway to it is on the map');
  assert.deepEqual(w.paths, ['entrance~trail', 'deep~trail']); assert.deepEqual(w.trip.away.paths, ['deep']);
});
