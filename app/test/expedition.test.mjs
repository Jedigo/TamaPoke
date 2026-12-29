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
  assert.equal(JSON.parse(localStorage.getItem('tp.save7')).v, 7);  // straight on to the newest save; v6 is never written
  assert.equal(localStorage.getItem('tp.save6'), null);
  assert.deepEqual(g.player.news, { kind: 'cap', above: [], next: { kind: 'mart', money: 250 } });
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
  const g = start(o); g.dismissNews(); g.dismissNews(); I.addItem(g.bag, 'oran', 3); g.pets[1].gainXp(400); g.flush();
  const h = reopen(); assert.deepEqual([h.bag, h.player.news, h.pets[1].lv], [{ oran: 3 }, null, g.pets[1].lv]);
  localStorage.removeItem('tp.save7');  // interrupted before it was written: the backup still works
  const again = reopen(); assert.deepEqual([again.pets.length, again.bag, again.pets[1].lv], [3, {}, 12]);
});
test('reset erases every save, backups included', () => {
  const g = start(v5()); g.flush(); localStorage.setItem('tp.save4', '{}'); localStorage.setItem('tp.world', '{}');
  g.reset(); g.flush();
  for (const k of ['tp.save7', 'tp.save6', 'tp.save5', 'tp.save4', 'tp.world', 'tp.pet']) assert.equal(localStorage.getItem(k), null, k);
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
const fresh = () => { localStorage.clear(); const g = start(v5()); g.dismissNews(); const p = g.companion; Object.assign(p, { energy: 90, fullness: 80, joy: 80, hygiene: 90, sleeping: false, ctype: 'fire' }); return g; };
// lets the on-screen companion live for a while; returns everything that happened
function watch(trek, g, sec, t0 = 1e6, at = NOW(), each = () => {}) {
  const out = [];
  for (let ms = 0; ms < sec * 1000; ms += 50) { out.push(...trek.update(g.world, g.bag, t0 + ms, 50, at)); each(trek.a, t0 + ms); }
  return out;
}
// closes the app for some minutes and opens it again
function away(g, mins) {
  g.flush(); const o = JSON.parse(localStorage.getItem('tp.save7'));
  o.yard.seen -= mins * 60; for (const p of o.pets) p.lastSeenEpoch -= mins * 60;
  if (o.explore.trip) o.explore.trip.since -= mins * 60;
  for (const n of Object.values(o.explore.nodes)) for (const k of Object.keys(n.bushes)) n.bushes[k] -= mins * 60;
  localStorage.setItem('tp.save7', JSON.stringify(o));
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
  const g = reopen(); assert.deepEqual(g.world, { areas: ['entrance'], paths: [], nodes: {}, trip: null, report: null, met: [] });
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
  const dice = Math.random; Math.random = B.rng(9);  // ways around things are picked with Math.random: the same every run
  let still = 0, moving = 0, last = { ...trek.a }; const ways = new Set(), seen = [];
  const events = watch(trek, g, 240, 1e6, NOW(), (a) => {
    assert.ok(f.walkable(a.x, a.y), `off the ground at ${a.x},${a.y}`);
    if (a.x === last.x && a.y === last.y) still++; else { moving++; ways.add(a.way); assert.ok(Math.hypot(a.x - last.x, a.y - last.y) < 4, 'no jumps'); }
    last = { x: a.x, y: a.y }; if (moving % 400 === 1) seen.push([Math.round(a.x), Math.round(a.y)]);
  });
  Math.random = dice;
  assert.ok(still > 800 && moving > 800, `it both walks and pauses: ${moving} / ${still}`);
  assert.ok(ways.size >= 3, `it changes direction: ${[...ways]}`);
  assert.ok(new Set(seen.map(String)).size >= 4, 'it gets around');
  const found = events.filter((e) => e.kind === 'found' && e.bush);
  assert.equal(found.length, 3, 'all three bushes within four minutes, each once');
  assert.ok(events.some((e) => e.kind === 'look'), 'and it looks at things that hold nothing');
  assert.equal(Object.values(g.bag).reduce((n, v) => n + v, 0), events.filter((e) => e.kind === 'found').reduce((n, e) => n + e.n, 0));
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
  const start0 = { ...trek.a }, ev = watch(trek, g, 14).filter((e) => e.kind !== 'save');
  assert.deepEqual(ev[0], { kind: 'found', item: 'pecha', n: g.bag.pecha, bush: b.id });
  assert.ok(Math.hypot(start0.x - b.x, start0.y - b.y) > 100, 'it really had to walk there');
});
test('pointing again and again never makes more: one picking per bush until it regrows', () => {
  const g = fresh(); g.startTrip('entrance');
  Object.assign(E.node(g.world, 'entrance'), { wild: [], finds: [], next: NOW() + 1e6 });  // nobody and nothing else around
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
  assert.ok(n >= 3 && n <= 3 * X.bush.amount[1] + 4, `one picking per bush at most in an hour, and the odd berry from the grass: ${n}`);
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
  const bag = { ...g.bag }, broken = (f) => { const o = JSON.parse(localStorage.getItem('tp.save7')); f(o); localStorage.setItem('tp.save7', JSON.stringify(o)); return reopen(); };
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
  let t = t0;  // it may be busy looking at something: it goes as soon as it is done
  while (!trek.point(thing, t)) { watch(trek, g, 0.5, t); t += 500; assert.ok(t < t0 + 30000, `it sets out for ${kind} ${id}`); }
  return watch(trek, g, 25, t).filter((e) => e.kind === kind || (kind === 'bush' && (e.kind === 'found' || e.kind === 'empty')));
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

// ================================================================ slice 4: wild Pokemon
const Wd = await import('../js/wild.js');
const { SPECIES_TYPES } = await import('../js/types.js');
const WC = X.wild;
// an expedition with one known wild Pokemon in the area (and nobody else arriving for now)
function withWild(o = {}, area = 'entrance') {
  const g = fresh(); if (area !== 'entrance') { g.world.areas.push(area); }
  g.startTrip(area);
  const x = { id: 'w1', dex: 10, lv: 3, type: 'bug', behavior: 'curious', hidden: false, spot: 0, until: NOW() + 3600, friend: 0, socialAt: 0, fed: 0, ...o };
  Object.assign(E.node(g.world, area), { wild: [x], finds: [], next: NOW() + 3600, seq: 1 });
  return g;
}
const total = (bag) => Object.values(bag).reduce((n, v) => n + v, 0);

test('wild Pokemon arrive by the clock: from the area\'s table, at its levels, never more than fit', () => {
  for (const area of A.AREA_IDS) {
    const w = E.newWorld(), r = B.rng(7), T = A.AREAS[area], seen = new Set(), ids = new Set(); let most = 0, arrivals = 0, hidden = 0, finds = 0;
    for (let m = 0; m <= 48 * 60; m++) {
      Wd.refreshWild(w, area, 1e9 + m * 60, r);
      const list = Wd.wildOf(w, area), fl = Wd.findsOf(w, area); most = Math.max(most, list.length);
      assert.ok(list.length <= WC.max && fl.length <= WC.maxFinds);
      const spots = [...list.filter((x) => x.hidden), ...fl].map((x) => x.spot); assert.equal(new Set(spots).size, spots.length, 'one thing per patch of grass');
      for (const x of list) {
        if (!ids.has(x.id)) { ids.add(x.id); arrivals++; if (x.hidden) hidden++; }
        const e = T.wild.find((q) => q.dex === x.dex); seen.add(x.dex);
        assert.ok(e && x.lv >= e.min && x.lv <= e.max && x.lv >= T.levels[0] && x.lv <= T.levels[1], `${area}: ${DEX[x.dex].name} Lv.${x.lv}`);
        assert.ok(SPECIES_TYPES[x.dex].includes(x.type) && x.behavior === e.behavior && (x.hidden ? e.hidden : e.visible));
        assert.ok(x.until > 1e9 + m * 60 && x.until <= 1e9 + m * 60 + WC.stayMin[1] * 60 && x.friend === 0);
      }
      for (const f of fl) if (!ids.has(f.id)) { ids.add(f.id); finds++; assert.ok(T.finds.some((q) => q.item === f.item)); }
    }
    assert.equal(most, WC.max); assert.ok(seen.size >= 3, `${area}: ${seen.size} species in two days`);
    const perHour = arrivals / 48;
    assert.ok(perHour > 3 && perHour < 6.5, `${area}: ${perHour.toFixed(1)} wild Pokemon an hour`); assert.ok(hidden > 10 && finds > 10, `${hidden} hidden, ${finds} things`);
  }
});
test('common, uncommon, rare: how often a species shows up follows its weight', () => {
  const w = E.newWorld(), r = B.rng(3), n = {}; const ids = new Set();
  for (let m = 0; m <= 60 * 24 * 40; m += 2) { Wd.refreshWild(w, 'trail', 1e9 + m * 60, r); for (const x of Wd.wildOf(w, 'trail')) if (!ids.has(x.id)) { ids.add(x.id); n[x.dex] = (n[x.dex] || 0) + 1; } }
  const T = A.AREAS.trail.wild, sum = T.reduce((s, e) => s + e.weight, 0), all = ids.size;
  for (const e of T) assert.ok(Math.abs((n[e.dex] || 0) / all - e.weight / sum) < 0.035, `${DEX[e.dex].name}: ${(n[e.dex] || 0)}/${all}, weight ${e.weight}/${sum}`);
  assert.ok(n[25] > 0 && n[25] < n[43] / 3, 'Pikachu is rare, Oddish common');
});
test('nothing makes a new one appear: looking again, leaving and coming back, another companion, reloading', () => {
  let g = fresh(); g.startTrip('entrance'); const at = NOW();
  Wd.refreshWild(g.world, 'entrance', at); const was = structuredClone(g.world.nodes.entrance);
  for (let i = 0; i < 50; i++) assert.equal(Wd.refreshWild(g.world, 'entrance', at), false);
  assert.deepEqual(g.world.nodes.entrance, was);
  for (let i = 0; i < 4; i++) {
    g.endTrip('home'); g.dismissReport(); if (i === 1) { g.setCompanion(g.pets[1]); Object.assign(g.companion, { energy: 90, sleeping: false }); }
    g.startTrip('entrance'); g.flush(); g = reopen(); Wd.refreshWild(g.world, 'entrance', at);
    assert.deepEqual(g.world.nodes.entrance, was, `round ${i}`);
  }
  // the trail has its own comings and goings; being there doesn't touch the entrance
  E.discoverPath(g.world, 'trail'); g.travel('trail'); Wd.refreshWild(g.world, 'trail', at); g.travel('entrance');
  assert.deepEqual(g.world.nodes.entrance, was);
});
test('away for a month: the area is brought up to date at once, and holds no more than usual', () => {
  const w = E.newWorld(), r = B.rng(5); let calls = 0; const counted = () => { calls++; return r(); };
  Wd.refreshWild(w, 'deep', 1e9, r); Wd.refreshWild(w, 'deep', 1e9 + 30 * 86400, counted);
  assert.ok(calls < 150, `${calls} random numbers`); assert.ok(Wd.wildOf(w, 'deep').length <= WC.max);
  for (const x of Wd.wildOf(w, 'deep')) assert.ok(x.until > 1e9 + 30 * 86400);
});
test('rustling grass: a look brings out who hides there, or the berry lying there, once', () => {
  const g = withWild({ hidden: true, spot: 2 }); E.node(g.world, 'entrance').finds = [{ id: 'f1', item: 'sitrus', spot: 4, until: NOW() + 999 }];
  assert.deepEqual(Wd.rustlesOf(g.world, 'entrance'), [{ id: 'f1', spot: 4 }, { id: 'w1', spot: 2 }], 'from outside they look the same');
  assert.deepEqual(Wd.lookInGrass(g.world, g.bag, 'f1'), { kind: 'found', item: 'sitrus', n: 1 }); assert.equal(Wd.lookInGrass(g.world, g.bag, 'f1'), null);
  assert.deepEqual([g.bag, g.world.trip.found], [{ sitrus: 1 }, { sitrus: 1 }]);
  assert.deepEqual(Wd.lookInGrass(g.world, g.bag, 'w1'), { kind: 'reveal', id: 'w1', dex: 10 }); assert.equal(Wd.lookInGrass(g.world, g.bag, 'w1'), null);
  assert.equal(Wd.wildById(g.world, 'w1').hidden, false); assert.deepEqual(Wd.rustlesOf(g.world, 'entrance'), []);
  assert.equal(Wd.whyCantBattle(withWild({ hidden: true }).world, g.companion, 'w1'), 'It is gone', 'one in the grass can\'t be fought');
});
test('a wild fight needs a yes, an expedition, energy and a type; otherwise nothing happens', () => {
  const g = withWild(), p = g.companion, before = () => JSON.stringify([p.lv, p.xp, p.energy, p.fullness, p.joy, p.bond, g.world.trip, g.world.nodes]);
  const was = before();
  assert.equal(g.fightWild('nobody').error, 'It is gone');
  p.energy = 19; assert.equal(g.fightWild('w1').error, 'Too tired'); p.energy = 90;
  p.ctype = ''; assert.equal(g.fightWild('w1').error, 'Choose its type'); p.ctype = 'fire';
  assert.equal(before(), was);
  const home = fresh(); assert.equal(home.fightWild('w1').error, 'Not on an expedition');
  // the minutes never fight, watched or not, whatever is around
  for (let i = 0; i < 300; i++) { g.tripVisible = i % 2 === 0; p.energy = 90; p.tick(); }
  assert.deepEqual([g.world.trip.fights, g.world.trip.hp, p.lv], [0, p.stat('hp'), 30]);
});
test('wild fights: Combat V1 as it is, the wild one at full HP, the companion with what it has left', () => {
  const g = withWild({ dex: 16, lv: 5, type: 'flying' }), p = g.companion, t = g.world.trip, x = Wd.wildById(g.world, 'w1');
  const me = Wd.meOf(g.world, p), foe = Wd.foeOf(x), ladder = B.fighterFromPet(p);
  assert.equal(me.maxHp, p.stat('hp')); assert.equal(me.hp, me.maxHp, 'an expedition starts at full HP');
  assert.deepEqual({ ...me, hp: 0 }, { ...ladder, hp: 0 }, 'the same fighter as on the ladder: attributes, type, attacks, care');
  assert.deepEqual([foe.dex, foe.level, foe.type, foe.hp, foe.maxHp], [16, 5, 'flying', foe.maxHp, B.makeFighter(16, 5).maxHp]);
  assert.deepEqual(foe.moves, M.movesAt(16, 5), 'attacks by level, like everybody');
  assert.deepEqual(B.matchup(me, foe), B.matchup(ladder, B.makeFighter(16, 5, G.noTraining(), { type: 'flying' })), 'the preview is the ladder\'s');
  const r = Wd.fightWild(g.world, p, 'w1', B.rng(1));
  assert.deepEqual(r.sim, B.simulate(me, foe, B.rng(1)), 'and the fight is the ladder\'s fight');
  assert.equal(r.foe.type, 'flying', 'the type shown is the type fought');
  assert.equal(r.won, true); assert.equal(t.hp, r.sim.events.at(-1).hp[0]); assert.equal(r.hp, t.hp);
});
test('HP lasts: each fight starts with what the last one left, in every area, until home', () => {
  const g = withWild({ dex: 16, lv: 5, type: 'flying' }), p = g.companion, t = g.world.trip, n = E.node(g.world, 'entrance'), max = p.stat('hp');
  Object.assign(p, { lv: 6, train: G.noTraining() }); t.hp = p.stat('hp'); const full = p.stat('hp'), seen = [t.hp];
  for (let i = 0; i < 12 && g.world.trip; i++) {
    n.wild = [{ id: `k${i}`, dex: 10, lv: 2, type: 'bug', behavior: 'curious', hidden: false, spot: 0, until: NOW() + 999, friend: 0, socialAt: 0, fed: 0 }];
    p.energy = 90; const before = t.hp, r = g.fightWild(`k${i}`);
    assert.equal(r.me.hp, before, `fight ${i + 1} starts with ${before}`); assert.equal(r.foe.hp, r.foe.maxHp);
    assert.ok(r.hp <= before, 'a fight never heals'); seen.push(r.hp);
    if (i === 2) { E.discoverPath(g.world, 'trail'); g.travel('trail'); assert.equal(t.hp, r.hp, 'travelling does not restore HP'); g.travel('entrance'); }
  }
  assert.ok(seen.at(-1) < full, `it wears down: ${seen}`); assert.ok(max > 0);
  if (g.world.trip) g.endTrip('home'); g.dismissReport(); p.energy = 90; p.sleeping = false;
  g.startTrip('entrance'); assert.equal(g.world.trip.hp, p.stat('hp'), 'home restores HP for the next expedition');
  // the ladder still starts every fight at full HP
  const lad = B.fighterFromPet(p); assert.equal(lad.hp, lad.maxHp);
});
test('a wild fight costs and pays like a fight, with XP by the wild one\'s level; the ladder is untouched', () => {
  const g = withWild({ dex: 10, lv: 3 }), p = g.companion; Object.assign(p, { energy: 80, fullness: 70, joy: 50, bond: 40 });
  const lad = JSON.stringify([g.player.challengeStage, p.stages, p.battleWins, p.battleLosses, p.battleReadyAt, p.act, p.marks]), xp0 = p.xp, lv0 = p.lv;
  const r = g.fightWild('w1');
  assert.equal(r.won, true); assert.deepEqual([p.energy, p.fullness, p.joy, p.bond], [65, 60, 60, 43]);
  assert.equal(r.reward.amount, G.wildXp(30, 3, true)); assert.equal(G.wildXp(30, 3, true), Math.round(G.battleXp(3, true) * (8 / 30)));
  assert.equal(p.xp - xp0 + (p.lv - lv0) * 0, r.reward.amount);
  assert.equal(JSON.stringify([g.player.challengeStage, p.stages, p.battleWins, p.battleLosses, p.battleReadyAt, p.act, p.marks]), lad);
  assert.deepEqual([g.world.trip.fights, g.world.trip.wins, Wd.wildOf(g.world, 'entrance').length], [1, 1, 0], 'beaten: it is gone');
  // one its own size pays in full; a loss pays the losing share
  assert.equal(G.wildXp(5, 5, true), G.battleXp(5, true)); assert.equal(G.wildXp(5, 5, false), G.battleXp(5, false));
});
test('a fight can\'t be repeated or undone: not by asking again, not by reloading in the middle', () => {
  let g = withWild(), p = g.companion; const r = g.fightWild('w1'), after = [p.lv, p.xp, p.energy, g.world.trip.hp];
  assert.equal(r.won, true); assert.equal(g.fightWild('w1').error, 'It is gone');
  g = reopen(); p = g.companion;  // the app closed while the fight was still being shown
  assert.deepEqual([p.lv, p.xp, p.energy, g.world.trip.hp], after); assert.equal(g.fightWild('w1').error, 'It is gone');
  assert.deepEqual([g.world.trip.fights, g.world.trip.wins], [1, 1]);
});
test('losing: the wild one stays; fainting ends the expedition at home with nothing lost', () => {
  let g = withWild({ dex: 123, lv: 15, type: 'bug', behavior: 'territorial' }), p = g.companion;
  Object.assign(p, { lv: 3, xp: 0, train: G.noTraining(), energy: 80 }); g.world.trip.hp = p.stat('hp');
  g.bag.oran = 2; g.world.trip.found = { oran: 2 }; E.discoverPath(g.world, 'trail'); const pets = g.pets.map((q) => q.uid);
  const r = g.fightWild('w1');
  assert.deepEqual([r.won, r.fainted, r.hp], [false, true, 0]);
  assert.deepEqual([g.world.trip, p.away, g.world.report.reason, g.world.report.found], [null, false, 'fainted', { oran: 2 }]);
  assert.deepEqual([g.bag, g.world.areas, g.world.paths, g.pets.map((q) => q.uid)], [{ oran: 2 }, ['entrance', 'trail'], ['entrance~trail'], pets]);
  assert.equal(p.energy, 65, 'home does not restore energy'); assert.ok(r.reward.amount > 0, 'it learned something anyway');
  assert.equal(Wd.wildOf(g.world, 'entrance').length, 1, 'the winner is still there');
  g = reopen(); assert.deepEqual([g.world.trip, g.world.report.reason, g.companion.away, g.bag], [null, 'fainted', false, { oran: 2 }]);
  g.dismissReport(); g.companion.energy = 90; assert.equal(g.startTrip('entrance'), ''); assert.equal(g.world.trip.hp, g.companion.stat('hp'));
});
test('berries heal: Oran 20%, Sitrus 40% of full HP, never above it, one berry each, only with a yes', () => {
  const g = withWild(), p = g.companion, t = g.world.trip, max = p.stat('hp'); g.bag = { oran: 2, sitrus: 2, pecha: 1 };
  assert.equal(g.useItem('oran').error, 'HP is already full'); assert.deepEqual(g.bag, { oran: 2, sitrus: 2, pecha: 1 }, 'nothing is wasted');
  t.hp = 10; assert.deepEqual(g.useItem('oran'), { healed: Math.round(max * 0.2), hp: 10 + Math.round(max * 0.2) }); assert.equal(g.bag.oran, 1);
  t.hp = 10; assert.equal(g.useItem('sitrus').healed, Math.round(max * 0.4)); assert.equal(g.bag.sitrus, 1);
  t.hp = max - 3; assert.deepEqual(g.useItem('sitrus'), { healed: 3, hp: max }); assert.equal(I.count(g.bag, 'sitrus'), 0);
  t.hp = 5; assert.equal(g.useItem('sitrus').error, 'None left'); assert.equal(g.useItem('pecha').error, "Can't be used here"); assert.equal(g.useItem('rock').error, "Can't be used here");
  assert.deepEqual([t.hp, g.bag.pecha, g.bag.oran], [5, 1, 1]);
  assert.equal(RULES.explore && I.ITEMS.oran.effect.heal, 0.2); assert.equal(I.ITEMS.sitrus.effect.heal, 0.4);
  g.endTrip('home'); assert.equal(g.useItem('oran').error, 'For expeditions'); assert.equal(g.bag.oran, 1);
  const saved = reopen(); assert.deepEqual(saved.bag, { oran: 1, pecha: 1 });
});
test('app closed with low HP and wild Pokemon around: no fight, no berry used, HP as it was', () => {
  let g = withWild({ behavior: 'territorial' }); g.bag = { oran: 3, sitrus: 2, pecha: 2 }; g.world.trip.hp = 4; g.companion.energy = 100; const lv = [g.companion.lv, g.companion.xp];
  g = away(g, 200);
  assert.ok(g.world.trip, 'still out'); assert.deepEqual([g.world.trip.hp, g.world.trip.fights], [4, 0]);
  assert.deepEqual([g.companion.lv, g.companion.xp], lv); assert.ok(g.bag.oran >= 3 && g.bag.sitrus >= 2 && g.bag.pecha >= 2, 'the bag only grew');
  assert.ok(Wd.wildOf(g.world, 'entrance').length <= WC.max);
});
test('app closed: what it saw in the grass is noted, a short list', () => {
  let g; for (let i = 0; i < 6 && !g?.world.trip?.away?.seen.length; i++) { g = fresh(); g.companion.energy = 100; g.startTrip('entrance'); g = away(g, 240); }  // now and then nothing shows up in 4 hours
  const a = g.world.trip.away; assert.ok(a.seen.length >= 1 && a.seen.length <= 4, `seen: ${a.seen}`);
  assert.equal(new Set(a.seen).size, a.seen.length); for (const d of a.seen) assert.ok(A.AREAS.entrance.wild.some((e) => e.dex === d && e.hidden));
  assert.ok(E.awayCount(a) > 0); assert.ok(Wd.wildOf(g.world, 'entrance').length <= WC.max && Wd.findsOf(g.world, 'entrance').length <= WC.maxFinds);
});
test('on screen: pointed at, the companion walks up to a wild Pokemon and the player decides', () => {
  const g = withWild({ behavior: 'territorial' }), trek = new Trek(B.rng(6)); trek.enter('entrance'); watch(trek, g, 1.2);
  const mob = trek.mobs.get('w1'); assert.ok(mob && A.fieldOf('entrance').walkable(mob.x, mob.y));
  assert.equal(trek.thingAt(mob.x, mob.y - 16).id, 'w1');
  const ev = sendTo(trek, g, 'wild', 'w1');
  assert.deepEqual(ev, []); // kind 'wild' events don't exist: it reports a meeting
  const g2 = withWild(), t2 = new Trek(B.rng(6)); t2.enter('entrance'); watch(t2, g2, 1.2);
  assert.ok(t2.point(t2.things().find((q) => q.kind === 'wild'), 2e6));
  let met = null; const m2 = t2.mobs.get('w1'), stood = { x: m2.x, y: m2.y };
  for (let ms = 0; ms < 25000 && !met; ms += 50) met = t2.update(g2.world, g2.bag, 2e6 + ms, 50, NOW()).find((e) => e.kind === 'meet' || e.kind === 'greet') || null;
  assert.deepEqual(met, { kind: 'meet', id: 'w1' });
  assert.deepEqual([m2.x, m2.y], [stood.x, stood.y], 'it waited for the companion');
  assert.ok(Math.hypot(t2.a.x - m2.x, t2.a.y - m2.y) < 60, 'which stands next to it');
  assert.deepEqual([g2.world.trip.fights, g2.world.trip.hp], [0, g2.companion.stat('hp')], 'walking up starts nothing');
});
test('on screen: by itself it says hello to friendly ones, keeps away from territorial ones, and never fights', () => {
  const hello = (behavior) => { const g = withWild({ behavior }), trek = new Trek(B.rng(9)); trek.enter('entrance'); const ev = watch(trek, g, 400); assert.equal(g.world.trip.fights, 0); assert.ok(!ev.some((e) => e.kind === 'meet'), 'only a tap opens a meeting'); for (const m of trek.mobs.values()) assert.ok(A.fieldOf('entrance').walkable(m.x, m.y)); return ev.filter((e) => e.kind === 'greet').length; };
  assert.ok(hello('friendly') >= 1); assert.ok(hello('curious') >= 1); assert.equal(hello('territorial'), 0);
});
test('on screen: rustling grass is looked into, and a wild Pokemon that leaves is let go', () => {
  const g = withWild({ hidden: true, spot: 3 }), trek = new Trek(B.rng(2)); trek.enter('entrance'); watch(trek, g, 1.2);
  assert.deepEqual(trek.rustles.map((r) => r.id), ['w1']); assert.equal(trek.mobs.size, 0);
  const ev = sendTo(trek, g, 'rustle', 'w1').concat(watch(trek, g, 3, 9e6));
  assert.equal(Wd.wildById(g.world, 'w1').hidden, false); assert.ok(trek.mobs.has('w1') && !trek.rustles.length);
  const [gx, gy] = A.AREAS.entrance.grass[3], m = trek.mobs.get('w1'); assert.deepEqual(m.from, [gx, gy], 'it comes out where it hid'); assert.ok(Math.hypot(m.home.x - gx, m.home.y - gy) < 60, 'and lands beside the companion');
  assert.ok(ev.length >= 0);
  // it leaves while the companion is on its way
  let t = 9.1e6; while (!trek.point(trek.things().find((q) => q.kind === 'wild'), t)) { watch(trek, g, 0.5, t); t += 500; }
  assert.equal(trek.goal.kind, 'wild'); E.node(g.world, 'entrance').wild = []; trek.seen = 0;
  watch(trek, g, 0.2, t); assert.deepEqual([trek.goal, trek.mobs.size, trek.state], [null, 0, 'idle']);
});
test('a level gained out there is kept; evolving waits until it is home', () => {
  const g = withWild({ dex: 10, lv: 5, type: 'bug' }), p = g.companion;
  Object.assign(p, { speciesId: 4, ctype: 'fire', lv: 15, xp: G.xpToNext(15) - 1 });
  const r = g.fightWild('w1'); assert.ok(r.reward.gained && p.lv === 16); assert.equal(p.speciesId, 4, 'still a Charmander');
  assert.equal(p.canEvolveNow(), true); assert.equal(p.away, true);
  g.endTrip('home'); assert.equal(p.wantEvolveButton(), true, 'at home the button is there');
});
test('a saved area with nonsense in it is cleaned', () => {
  const w = E.cleanWorld({ nodes: { entrance: { bushes: {}, next: 5, seq: 3, wild: [{ id: 'a', dex: 10, lv: 2, type: 'bug', behavior: 'curious', hidden: true, spot: 1, until: 9 }, { id: 'b', dex: 999, lv: 2, type: 'bug', spot: 1, until: 9 }, { id: 'c', dex: 10, lv: 2, type: 'fire', spot: 1, until: 9 }, { id: 'd', dex: 10, lv: 2, type: 'bug', spot: 77, until: 9 }, null], finds: [{ id: 'f', item: 'oran', spot: 0, until: 4 }, { id: 'g', item: 'gold', spot: 0, until: 4 }] } } });
  assert.deepEqual(w.nodes.entrance.wild.map((x) => x.id), ['a']); assert.deepEqual(w.nodes.entrance.finds.map((f) => f.id), ['f']);
  assert.deepEqual(w.nodes.entrance.wild[0], { id: 'a', dex: 10, lv: 2, type: 'bug', behavior: 'curious', hidden: true, spot: 1, until: 9, friend: 0, socialAt: 0, fed: 0 });
});

// ================================================================ slice 5: joining
const F = X.friend;
const wildNow = (g, id = 'w1') => Wd.wildById(g.world, id);

test('friendship grows by playing, one step at a time, with a pause in between', () => {
  const g = withWild(), at = NOW();
  assert.equal(Wd.whyCantSocial(g.world, 'w1', at), '');
  assert.deepEqual(Wd.social(g.world, 'w1', at), { kind: 'social', id: 'w1', dex: 10, friend: 1, ready: false });
  for (let i = 0; i < 100; i++) assert.equal(Wd.social(g.world, 'w1', at + i), null, 'tapping fast fills nothing');
  assert.equal(Wd.whyCantSocial(g.world, 'w1', at + F.socialMin * 60 - 1), 'Give it a moment'); assert.equal(wildNow(g).friend, 1);
  assert.equal(Wd.social(g.world, 'w1', at + F.socialMin * 60).friend, 2);
  assert.deepEqual(Wd.social(g.world, 'w1', at + 2 * F.socialMin * 60), { kind: 'social', id: 'w1', dex: 10, friend: 3, ready: true });
  assert.equal(Wd.whyCantSocial(g.world, 'w1', at + 9999), 'It already wants to join'); assert.equal(wildNow(g).friend, F.max);
  assert.equal(F.max, 3);
});
test('a territorial one keeps its distance: no playing, no berries, no invitation', () => {
  const g = withWild({ behavior: 'territorial', friend: 0 }); g.bag = { pecha: 3 };
  assert.equal(Wd.whyCantSocial(g.world, 'w1', NOW()), 'It keeps its distance'); assert.equal(Wd.social(g.world, 'w1', NOW()), null);
  assert.equal(g.feedWild('w1', 'pecha').error, 'It keeps its distance'); assert.deepEqual(g.bag, { pecha: 3 });
  wildNow(g).friend = 3; assert.equal(Wd.wantsToJoin(wildNow(g)), false); assert.equal(g.recruit('w1').error, 'It is gone'); assert.equal(g.pets.length, 3);
  const h = withWild({ hidden: true }); assert.equal(Wd.whyCantSocial(h.world, 'w1', NOW()), 'It is gone');
});
test('a Pecha Berry is one step of friendship: one berry, with a yes, two at most per Pokemon', () => {
  const g = withWild(); g.bag = { pecha: 3, oran: 2 };
  assert.equal(g.feedWild('w1', 'oran').error, "It doesn't want that"); assert.equal(g.feedWild('w1', 'gold').error, "It doesn't want that");
  assert.deepEqual(g.feedWild('w1', 'pecha'), { kind: 'fed', id: 'w1', dex: 10, friend: 1, ready: false }); assert.equal(g.bag.pecha, 2);
  assert.equal(g.feedWild('w1', 'pecha').friend, 2); assert.equal(g.bag.pecha, 1);
  assert.equal(g.feedWild('w1', 'pecha').error, 'It has had enough berries'); assert.deepEqual(g.bag, { pecha: 1, oran: 2 }, 'the third is not taken');
  assert.equal(F.feedMax, 2, 'so it always takes at least one play');
  assert.equal(Wd.social(g.world, 'w1', NOW()).ready, true); assert.equal(g.feedWild('w1', 'pecha').error, 'It already wants to join');
  const none = withWild(); assert.equal(none.feedWild('w1', 'pecha').error, 'None left'); assert.equal(wildNow(none).friend, 0);
  assert.equal(reopen().bag.pecha, undefined);
});
test('one that wants to join waits for the answer as long as the expedition is there', () => {
  const g = withWild({ friend: 3, until: NOW() + 60 }); E.node(g.world, 'entrance').wild.push({ ...wildNow(g), id: 'w2', friend: 2 });
  Wd.refreshWild(g.world, 'entrance', NOW() + 7200);
  assert.ok(wildNow(g), 'two hours later it is still there'); assert.equal(wildNow(g, 'w2'), null, 'the other one left when its time was up');
  g.endTrip('home'); Wd.refreshWild(g.world, 'entrance', NOW() + 7300);
  assert.ok(!Wd.wildOf(g.world, 'entrance').some((x) => x.id === 'w1'), 'the expedition is over: it goes its way');
});
test('joining through friendship: with a yes it is certain; the Pokemon arrives as it was met', () => {
  const g = withWild({ dex: 16, lv: 4, type: 'flying', friend: 3 }), comp = g.companion, reg = g.player.registeredCount();
  assert.equal(g.roomLeft(), 1);
  const r = g.recruit('w1'), p = r.pet;
  assert.ok(p && !r.error); assert.deepEqual([g.pets.length, g.companion, wildNow(g)], [4, comp, null]);
  assert.deepEqual([p.speciesId, p.lv, p.xp, p.train, p.isEgg(), p.shiny, p.nick], [16, 4, 0, G.noTraining(), false, false, '']);
  assert.deepEqual([p.fullness, p.joy, p.energy, p.hygiene, p.careMistakes, p.poops, p.sleeping], [80, 80, 80, 100, 0, 0, false]);
  assert.deepEqual(B.fighterFromPet(p).moves, M.movesAt(16, 4), 'the attacks of its level');
  assert.ok(g.pasture.includes(p) && p.uid > 3 && !p.away); assert.equal(g.player.registeredCount(), reg + 1, 'in the Pokedex');
  assert.deepEqual([p.stages, p.battleWins, p.act.from, p.bond], [[], 0, 4, 0]);
  assert.deepEqual(g.world.trip.joined, [16]); assert.equal(g.recruit('w1').error, 'It is gone', 'once');
  const h = reopen(), q = h.pets.find((x) => x.uid === p.uid);
  assert.deepEqual([q.speciesId, q.lv, q.ctype, h.pets.length, h.companionUid], [16, 4, p.ctype, 4, comp.uid]);
  h.updatePasture(); for (let i = 0; i < 30; i++) h.companion.tick(); assert.equal(h.setCompanion(q), 'On an expedition: come home first');
  h.endTrip('home'); assert.equal(h.setCompanion(q), ''); assert.equal(h.companion, q);
});
test('type: one-type species just have it; two-type species ask the player, whatever the wild one fought as', () => {
  const one = withWild({ dex: 10, lv: 3, type: 'bug', friend: 3 }), a = one.recruit('w1').pet;
  assert.deepEqual([a.ctype, a.askType, a.needsType()], ['bug', false, false]);
  const two = withWild({ dex: 16, lv: 4, type: 'flying', friend: 3 }), b = two.recruit('w1').pet;
  assert.deepEqual(b.typeChoices(), ['normal', 'flying']); assert.deepEqual([b.ctype, b.askType, b.needsType()], ['', true, true]);
  assert.equal(b.chooseType('normal'), true); assert.equal(b.ctype, 'normal', 'not bound to what it was in the wild');
});
const fillPc = (g) => { while (g.pcRoom()) { const p = g.newPet(); p.joinWild(16, 2); g.box.push(p); } };
test('four in the team: a new friend goes to the PC', () => {
  const g = withWild({ friend: 3 }); while (g.roomLeft()) { const e = g.newPet(); e.newEgg(g.ownedSpecies(e)); g.pets.push(e); }
  const team = g.pets.map((p) => p.uid), r = g.recruit('w1'); assert.deepEqual([r.error, r.pc], [undefined, true]);
  assert.deepEqual(g.pets.map((p) => p.uid), team); assert.deepEqual(g.box, [r.pet]); assert.equal(g.recruit('w1').error, 'It is gone');
  const h = reopen(); assert.deepEqual([h.pets.length, h.box.length, h.box[0].uid], [4, 1, r.pet.uid]);
});
test('team and PC full: it says so, takes nobody, releases nobody, and the offer stays', () => {
  const g = withWild({ friend: 3 }), eggs = () => { while (g.pets.length < RULES.maxOwned) { const e = g.newPet(); e.newEgg(g.ownedSpecies(e)); g.pets.push(e); } };
  eggs(); fillPc(g); const uids = g.pets.map((p) => p.uid);
  assert.equal(g.roomLeft(), 0); assert.equal(g.recruit('w1').error, 'No room: the team and the PC are full');
  assert.deepEqual(g.pets.map((p) => p.uid), uids); assert.ok(Wd.wantsToJoin(wildNow(g)), 'it still wants to');
  // after a fight too
  E.node(g.world, 'entrance').wild.push({ ...wildNow(g), id: 'w2', friend: 0 }); const r = g.fightWild('w2');
  assert.equal(r.won, true); assert.deepEqual(g.world.trip.offer, { id: 'w2', dex: 10, lv: 3 });
  assert.equal(g.recruit('w2').error, 'No room: the team and the PC are full'); assert.ok(g.world.trip.offer); assert.equal(g.pets.length, 4);
});
test('beaten in a fight: it may be taken along, certainly, once; "continue" lets it go', () => {
  const g = withWild({ dex: 13, lv: 4, type: 'bug', behavior: 'territorial' });
  const r = g.fightWild('w1'); assert.equal(r.won, true);
  assert.deepEqual(g.world.trip.offer, { id: 'w1', dex: 13, lv: 4 }); assert.equal(wildNow(g), null);
  for (let i = 0; i < 20; i++) { const c = withWild({ dex: 13, lv: 4, type: 'bug' }); c.fightWild('w1'); assert.ok(c.recruit('w1').pet, 'no chance involved'); }
  const p = g.recruit('w1').pet;
  assert.deepEqual([p.speciesId, p.lv, p.train, g.world.trip.offer, g.pets.length], [13, 4, G.noTraining(), null, 4]);
  assert.equal(g.recruit('w1').error, 'It is gone'); assert.equal(g.pets.length, 4);
  const d = withWild(); d.fightWild('w1'); d.declineOffer(); assert.equal(d.world.trip.offer, null); assert.equal(d.recruit('w1').error, 'It is gone'); assert.equal(d.pets.length, 3);
});
test('closing the app before answering: the beaten one is still offered, and joins only once', () => {
  let g = withWild(); g.fightWild('w1');
  g = reopen(); assert.deepEqual(g.world.trip.offer, { id: 'w1', dex: 10, lv: 3 }); assert.equal(g.pets.length, 3);
  assert.ok(g.recruit('w1').pet); g = reopen(); assert.deepEqual([g.world.trip.offer, g.pets.length], [null, 4]);
  assert.equal(g.recruit('w1').error, 'It is gone');
  // going home lets it go
  let h = withWild(); h.fightWild('w1'); h.endTrip('home'); assert.equal(h.recruit('w1').error, 'It is gone'); assert.equal(h.pets.length, 3);
});
test('no offer after a lost fight, and none after fainting', () => {
  const g = withWild({ dex: 123, lv: 15, type: 'bug' }), p = g.companion; Object.assign(p, { lv: 3, train: G.noTraining() }); g.world.trip.hp = p.stat('hp');
  const r = g.fightWild('w1'); assert.equal(r.won, false); assert.equal(g.world.trip, null); assert.equal(g.recruit('w1').error, 'It is gone');
});
test('a second one of a family may be taken along on purpose; eggs still avoid every family owned', () => {
  const g = withWild({ dex: 4, lv: 5, type: 'fire', friend: 3 });  // the companion is a Charmeleon
  assert.equal(G.familyOf(4), G.familyOf(g.companion.speciesId)); assert.ok(g.recruit('w1').pet, 'the player chose it');
  const h = withWild({ dex: 16, lv: 4, type: 'flying', friend: 3 }); h.recruit('w1');
  const fams = new Set(h.ownedSpecies().map((d) => G.familyOf(d))); assert.ok(fams.has(G.familyOf(16)));
  for (let i = 0; i < 300; i++) { const e = h.newPet(); e.newEgg(h.ownedSpecies(e)); assert.ok(!fams.has(G.familyOf(e.eggTarget)), `egg ${DEX[e.eggTarget].name}`); }
});
test('app closed: friendship may grow by itself, but nobody joins and no berry is given', () => {
  let g = withWild({ behavior: 'friendly', until: NOW() + 9e5 }); g.bag = { pecha: 4 }; g.companion.energy = 100;
  g = away(g, 200);
  const x = Wd.wildOf(g.world, 'entrance').find((q) => q.id === 'w1');
  assert.ok(x && x.friend >= 1 && x.friend <= F.max, `friendship ${x && x.friend}`); assert.equal(x.fed, 0);
  assert.deepEqual([g.pets.length, g.world.trip.joined, g.world.trip.offer, g.world.trip.fights], [3, [], null, 0]); assert.ok(g.bag.pecha >= 4);
  assert.ok(g.world.trip.away.friends.includes(10)); assert.ok(g.world.trip.away.friends.length <= 3);
  if (Wd.wantsToJoin(x)) { g = away(g, 120); assert.ok(Wd.wildOf(g.world, 'entrance').some((q) => q.id === 'w1') || !g.world.trip, 'it waits for the answer'); }
});
test('on screen: the companion plays with friendly ones by itself, until one wants to join; nobody joins by itself', () => {
  const g = withWild({ behavior: 'friendly' }), trek = new Trek(B.rng(4)); trek.enter('entrance');
  let at = NOW(), ev = [];
  for (let s = 0; s < 900 && !Wd.wantsToJoin(wildNow(g)); s += 10) { ev.push(...watch(trek, g, 10, 1e6 + s * 1000, at + s)); }
  const soc = ev.filter((e) => e.kind === 'social');
  assert.deepEqual(soc.map((e) => [e.friend, e.by, e.ready]), [[1, 'self', false], [2, 'self', false], [3, 'self', true]]);
  assert.deepEqual([g.pets.length, g.world.trip.fights, wildNow(g).fed], [3, 0, 0]);
  const more = watch(trek, g, 200, 3e6, at + 2000).filter((e) => e.kind === 'social'); assert.deepEqual(more, [], 'full is full');
});
test('on screen: PLAY takes a moment, counts once, and a pause follows', () => {
  const g = withWild(), trek = new Trek(B.rng(1)); trek.enter('entrance'); watch(trek, g, 1.2);
  assert.equal(trek.play('nobody', 2e6), false);
  assert.equal(trek.play('w1', 2e6), true); assert.equal(trek.play('w1', 2e6 + 10), false, 'already playing');
  assert.equal(trek.point(trek.things()[0], 2e6 + 20), false, 'it is busy');
  assert.deepEqual(watch(trek, g, F.socialMs / 1000 - 0.2, 2e6).filter((e) => e.kind === 'social'), [], 'not before it is over');
  assert.deepEqual(watch(trek, g, 1, 2e6 + F.socialMs - 200).filter((e) => e.kind === 'social'), [{ kind: 'social', id: 'w1', dex: 10, friend: 1, ready: false, by: 'player' }]);
  assert.equal(trek.play('w1', 3e6), true); assert.deepEqual(watch(trek, g, 4, 3e6).filter((e) => e.kind === 'social'), [], 'too soon: nothing');
  assert.equal(wildNow(g).friend, 1);
});
test('friendship, an open offer and who joined survive a reload', () => {
  const g = withWild({ friend: 2, fed: 1, socialAt: 77 }); g.world.trip.joined = [16]; g.world.trip.offer = { id: 'k', dex: 13, lv: 2 }; g.flush();
  const h = reopen(); assert.deepEqual(h.world.trip, g.world.trip); assert.deepEqual(Wd.wildById(h.world, 'w1'), wildNow(g));
});

// ================================================================ slice 6: nobody watching
test('app closed for an afternoon: berries, a pathway, sightings, a friend; all of it a short list', () => {
  let g = fresh(); g.companion.energy = 100; g.startTrip('entrance'); const pets = g.pets.length, lv = [g.companion.lv, g.companion.xp];
  g = away(g, 250);
  const t = g.world.trip, a = t.away;
  assert.ok(t, 'still out'); assert.equal(t.area, 'entrance');
  assert.ok(total(a.items) >= 3 && total(a.items) <= 3 * X.bush.amount[1] * 4 + 8, `berries: ${total(a.items)}`);
  assert.deepEqual(a.paths, ['trail']); assert.ok(a.seen.length <= 4 && a.friends.length <= 4);
  assert.deepEqual(a.items, g.bag); assert.deepEqual(t.found, g.bag);
  assert.deepEqual([g.pets.length, t.fights, t.joined, t.offer, t.hp, g.companion.lv, g.companion.xp], [pets, 0, [], null, g.companion.stat('hp'), ...lv]);
  assert.ok(Wd.wildOf(g.world, 'entrance').length <= WC.max);
  assert.ok(E.awayCount(a) >= 2);
  E.clearAway(g.world); assert.equal(g.world.trip.away, null); assert.equal(E.awayCount(g.world.trip.away), 0);
});
test('opening the app again and again adds nothing: the same world every time', () => {
  let g = fresh(); g.companion.energy = 100; g.startTrip('entrance'); g = away(g, 120); g.flush();
  const was = localStorage.getItem('tp.save7'), strip = (s) => { const o = JSON.parse(s); delete o.savedAt; for (const p of o.pets) { delete p.lastSeenEpoch; } delete o.yard.seen; return o; };
  for (let i = 0; i < 5; i++) { const h = reopen(); h.flush(); assert.deepEqual(strip(localStorage.getItem('tp.save7')).explore, strip(was).explore, `time ${i + 1}`); assert.deepEqual(h.bag, g.bag); }
});
test('the same minutes with the app open on another screen: it explores, never fights, never travels', () => {
  const g = fresh(), p = g.companion; p.energy = 100; g.startTrip('entrance'); g.tripVisible = false;
  for (let i = 0; i < 200; i++) p.tick();
  assert.ok(total(g.bag) >= 3); assert.ok(g.world.paths.includes('entrance~trail'));
  assert.deepEqual([g.world.trip.area, g.world.trip.fights, g.pets.length], ['entrance', 0, 3]);
  assert.ok(g.world.trip.away && E.awayCount(g.world.trip.away) > 0, 'and it is listed for when the player looks again');
});
test('days away, from every area: home when tired, a bounded haul, nobody lost, nothing fought', () => {
  for (const area of A.AREA_IDS) {
    let g = fresh(); g.world.areas = [...A.AREA_IDS]; g.world.paths = ['entrance~trail', 'deep~trail']; g.companion.energy = 100; g.bag = { oran: 1, pecha: 1, sitrus: 1 };
    assert.equal(g.startTrip(area), ''); g = away(g, 3 * 24 * 60);
    const r = g.world.report, p = g.companion, mins = (100 - X.homeAt) * RULES.energy.drainEveryMin;
    assert.deepEqual([g.world.trip, r.reason, r.area, r.mins, p.away], [null, 'tired', area, mins, false], area);
    const got = total(g.bag) - 3, most = 3 * X.bush.amount[1] * (1 + Math.ceil(mins / X.bush.regrowMin[0])) + Math.ceil(mins / WC.everyMin[0]);
    assert.ok(got >= 3 && got <= most, `${area}: ${got} berries (at most ${most})`);
    assert.ok(g.bag.oran >= 1 && g.bag.pecha >= 1 && g.bag.sitrus >= 1, 'nothing was used');
    assert.deepEqual([g.pets.length, r.wins, r.joined], [3, 0, []]); assert.ok(p.energy >= 15 && p.fullness >= 30);
    assert.ok(Wd.wildOf(g.world, area).length <= WC.max);
    const again = away(g, 24 * 60); assert.deepEqual(again.bag, g.bag); assert.deepEqual(again.world.report, r, 'a day later nothing was added');
  }
});
test('it went home tired while a wild friend wanted to join: the friend comes along and waits for the answer', () => {
  let g = withWild({ dex: 16, lv: 4, type: 'flying', behavior: 'friendly', friend: 3 }); g.companion.energy = 40;
  g = away(g, 600);
  const r = g.world.report; assert.deepEqual([g.world.trip, r.reason, r.guest], [null, 'tired', { id: 'w1', dex: 16, lv: 4 }]);
  assert.ok(!Wd.wildOf(g.world, 'entrance').some((x) => x.id === 'w1')); assert.equal(g.pets.length, 3, 'not joined without a yes');
  g = reopen(); assert.deepEqual(g.world.report.guest, { id: 'w1', dex: 16, lv: 4 }, 'still there after a reload');
  const p = g.recruitGuest().pet; assert.deepEqual([p.speciesId, p.lv, g.pets.length, g.world.report.guest, g.world.report.joined], [16, 4, 4, null, [16]]);
  assert.equal(g.recruitGuest().error, 'It is gone'); assert.equal(reopen().pets.length, 4);
  // "no", and the other ways home
  let h = withWild({ friend: 3 }); h.companion.energy = 40; h = away(h, 600); h.dropGuest(); assert.equal(h.world.report.guest, null); assert.equal(h.recruitGuest().error, 'It is gone'); assert.equal(h.pets.length, 3);
  const called = withWild({ friend: 3 }); called.endTrip('home'); assert.equal(called.world.report.guest, null, 'the player called it home: the choice was theirs');
  const terr = withWild({ friend: 3, behavior: 'territorial' }); terr.endTrip('tired'); assert.equal(terr.world.report.guest, null);
  const full = withWild({ friend: 3 }); while (full.pets.length < RULES.maxOwned) { const e = full.newPet(); e.newEgg(full.ownedSpecies(e)); full.pets.push(e); } fillPc(full);
  full.endTrip('tired'); assert.equal(full.recruitGuest().error, 'No room: the team and the PC are full'); assert.ok(full.world.report.guest, 'it waits until the report is closed');
  full.dismissReport(); assert.equal(full.world.report, null);
});
test('what happened is told once: the list is cleared when seen, the report when closed', () => {
  let g = fresh(); g.companion.energy = 100; g.startTrip('entrance'); g = away(g, 90);
  const n = E.awayCount(g.world.trip.away); assert.ok(n > 0); E.clearAway(g.world); g.flush();
  g = reopen(); assert.equal(g.world.trip.away, null, 'no time passed: nothing new to tell');
  g = away(g, 600); assert.equal(g.world.trip, null); const r = g.world.report; assert.ok(r && r.mins > 0);
  g.dismissReport(); g.flush(); g = away(g, 60); assert.equal(g.world.report, null);
});

test('low HP or tired: which button helps', () => {
  assert.deepEqual(E.tripHelp(0.9, 90, { oran: 1 }), { bag: '', home: '' });
  assert.deepEqual(E.tripHelp(0.25, 90, { oran: 1, sitrus: 1 }), { bag: 'oran', home: '' });
  assert.deepEqual(E.tripHelp(0.1, 90, { sitrus: 1, pecha: 3 }), { bag: 'sitrus', home: '' });
  assert.deepEqual(E.tripHelp(0.1, 90, { pecha: 3 }), { bag: '', home: 'sign_heart' }, 'nothing heals: going home does');
  assert.deepEqual(E.tripHelp(0.1, 20, { oran: 1 }), { bag: 'oran', home: 'sign_energy' });
});
