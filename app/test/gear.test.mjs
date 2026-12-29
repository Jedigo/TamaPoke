// Habitat items, economy and passive training V1 (DESIGN.md §10).
import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { v3 } from './saves.mjs';
const { RULES } = await import('../js/rules.js');
const E = await import('../js/economy.js');
const G = await import('../js/gear.js');
const { GearLife, jumpAt } = await import('../js/gearlife.js');
const { Pet, Player } = await import('../js/pet.js');
const { Game } = await import('../js/game.js');
const { migrateV3, migrateV6 } = await import('../js/migrate.js');
const { addItem, count } = await import('../js/items.js');
const { trainingTotal } = await import('../js/growth.js');
const { PmdMon, PMD_SLEEP } = await import('../js/sprites.js');
const { ART_IDS, SPRITE_IDS, SPRITE_FILES, SPRITE_SCALES, pickScale, artGrid } = await import('../js/gearart.js');
const { gearSlots, SCENES, PASTURE, walkable, clearPath, randomSpot, setSolids } = await import('../js/scenes.js');
const { route } = await import('../js/yardlife.js');
const { existsSync, readFileSync } = await import('node:fs');

const NOW = () => Math.floor(Date.now() / 1000), C = RULES.gear;
beforeEach(() => localStorage.clear());
const pet = (o = {}) => Object.assign(new Pet(new Player()), { uid: 7, speciesId: 4, ageMinutes: 600, lastSeenEpoch: NOW(), fullness: 80, joy: 80, energy: 80, hygiene: 80, sleeping: false }, o);
const yes = { on: true, hp: true, atk: true, def: true, spe: true };
const open = () => { const g = new Game(); g.load(); return g; };
const ctx = (place = 'home', epoch = NOW()) => ({ place, epoch });
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

// ---- money
test('the purse: 250 to start, wild wins 5-15 by level, ladder wins 15-50 by stage', () => {
  assert.deepEqual(E.newPurse(), { money: 250, ladderPaid: 0 });
  assert.equal(E.wildMoney(1), 5); assert.equal(E.wildMoney(15), 15); assert.equal(E.wildMoney(40), 15);
  assert.equal(E.ladderMoney(1), 15); assert.equal(E.ladderMoney(RULES.battle.stages), 50);
  for (let s = 2; s <= RULES.battle.stages; s++) assert.ok(E.ladderMoney(s) >= E.ladderMoney(s - 1));
});
test('first clear of a ladder stage pays +100 once; replays and lower stages never again', () => {
  const p = E.newPurse();
  assert.deepEqual(E.payLadder(p, 1), { money: 15, first: 100 });
  assert.deepEqual(E.payLadder(p, 1), { money: 15, first: 0 });
  assert.equal(E.payLadder(p, 2).first, 100);
  assert.equal(E.payLadder(p, 1).first, 0);
  assert.equal(p.ladderPaid, 2);
});
test('buying: price taken, a copy owned, duplicates allowed; not enough money changes nothing', () => {
  const p = { money: 160, ladderPaid: 0 }, g = G.newGear();
  assert.equal(E.buy(p, g, 'ball'), ''); assert.equal(E.buy(p, g, 'ball'), '');
  assert.deepEqual([p.money, G.owned(g, 'ball')], [60, 2]);
  assert.equal(E.buy(p, g, 'bag'), 'Not enough money');
  assert.deepEqual([p.money, G.owned(g, 'bag')], [60, 0]);
  assert.equal(E.buy(p, g, 'oran'), 'Not for sale'); assert.equal(E.buy(p, g, 'nope'), 'Not for sale');
});
test('selling berries: 3-8 each, only what is in the bag, all or nothing', () => {
  const p = E.newPurse(), bag = {};
  addItem(bag, 'oran', 3); addItem(bag, 'sitrus', 1);
  assert.deepEqual(E.sell(p, bag, 'oran', 2), { n: 2, money: 6 });
  assert.equal(E.sell(p, bag, 'oran', 5).error, 'None left');
  assert.equal(count(bag, 'oran'), 1);
  assert.deepEqual(E.sell(p, bag, 'sitrus', 1), { n: 1, money: 8 });
  assert.equal(p.money, 264);
  for (const id of Object.keys(RULES.economy.sell)) { const v = E.sellPrice(id); assert.ok(v >= 3 && v <= 8, id); }
  assert.equal(E.canSell('ball'), false);
});
test('nine items with the agreed prices and capacities; every one has art', () => {
  const want = { ball: [50, 2], doll: [75, 1], music: [125, 3], bag: [150, 1], dummy: [150, 1], course: [150, 1], mat: [150, 1], cushion: [100, 2], basin: [100, 1] };
  assert.deepEqual(G.GEAR_IDS, Object.keys(want));
  for (const [id, [price, cap]] of Object.entries(want)) {
    assert.deepEqual([G.GEAR[id].price, G.GEAR[id].cap], [price, cap], id);
    assert.ok(G.GEAR[id].spots.length >= cap, `${id}: a place for each user`);
    assert.ok(ART_IDS.includes(id) && artGrid(id).h > 4, id);
  }
  assert.deepEqual(['bag', 'dummy', 'course', 'mat'].map((id) => G.GEAR[id].stat), ['atk', 'def', 'spe', 'hp']);
});

// ---- ownership and placement
test('placing takes from storage, removing returns it, never more placed than owned', () => {
  const g = G.newGear();
  g.own.ball = 1;
  assert.equal(G.place(g, 'home', 0, 'ball'), '');
  assert.equal(G.stored(g, 'ball'), 0);
  // the only copy moves rather than being duplicated
  assert.equal(G.place(g, 'yard', 2, 'ball'), '');
  assert.deepEqual([g.home[0], g.yard[2], G.placedCount(g, 'ball')], [null, 'ball', 1]);
  assert.ok(G.remove(g, 'yard', 2));
  assert.deepEqual([G.stored(g, 'ball'), G.placedCount(g, 'ball')], [1, 0]);
  assert.notEqual(G.place(g, 'home', 0, 'doll'), '');  // none owned
  assert.equal(G.remove(g, 'home', 1), false);
  assert.deepEqual([G.slotCount('home'), G.slotCount('yard')], [3, 5]);
});
test('replacing an occupied slot sends the old item back to storage', () => {
  const g = G.newGear(); g.own = { ball: 1, doll: 1 };
  G.place(g, 'home', 1, 'ball'); G.place(g, 'home', 1, 'doll');
  assert.deepEqual([g.home[1], G.stored(g, 'ball'), G.stored(g, 'doll')], ['doll', 1, 0]);
});
test('a damaged or edited save never places more than is owned', () => {
  const g = G.cleanGear({ own: { ball: 1, doll: -3, x: 2.7 }, home: ['ball', 'ball', 'doll', 'ball'], yard: ['ball', 'zzz'] });
  assert.equal(G.placedCount(g, 'ball'), 1); assert.equal(G.placedCount(g, 'doll'), 0);
  assert.deepEqual([g.home.length, g.yard.length], [3, 5]);
  assert.deepEqual(G.cleanGear(null), G.newGear());
});
test('every habitat has 3 slots and the pasture 5, all walkable and apart', () => {
  for (const i of [...SCENES.keys(), PASTURE]) {
    const s = gearSlots(i);
    assert.equal(s.length, i === PASTURE ? 5 : 3, `scene ${i}`);
    for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) assert.ok(Math.hypot(s[a][0] - s[b][0], s[a][1] - s[b][1]) >= 80);
  }
});
test('every piece can be walked to and used in every spot of every scene, among tall ones too', () => {
  for (const sc of [...SCENES.keys(), PASTURE]) {
    const s = sc === PASTURE ? 2 : 3, slots = gearSlots(sc), field = { walkable: (x, y) => walkable(sc, x, y), clearPath: (...q) => clearPath(sc, ...q), randomSpot: () => randomSpot(sc) };
    for (const others of [null, 'bag']) for (let k = 0; k < slots.length; k++) for (const id of G.GEAR_IDS) {
      const list = slots.map(([x, y], j) => ({ id: j === k ? id : others, x, y, s, slot: j })).filter((it) => it.id);
      const put = () => setSolids(sc, list.flatMap(G.solidsOf));
      put(); for (const it of list) { Object.assign(it, G.placeSpots(it.id, it.x, it.y, s, field.walkable, field.clearPath)); put(); }
      const it = list.find((q) => q.slot === k), name = `scene ${sc} spot ${k} ${id} (others: ${others})`;
      assert.ok(it.spots.length, `${name}: room to stand`);
      let ok = 0;
      for (let i = 0; i < 12; i++) { const [x, y] = randomSpot(sc); if (it.spots.some((q) => route({ x, y }, [q.x, q.y], field))) ok++; }
      assert.ok(ok >= 11, `${name}: reached from ${ok} of 12 places`);
    }
    setSolids(sc, []);
  }
});
test('no Pokemon is put in a pocket between equipment and rocks it could not leave', () => {
  const sc = 1, list = gearSlots(sc).map(([x, y]) => ({ id: 'bag', x, y, s: 3 }));
  setSolids(sc, list.flatMap(G.solidsOf));
  for (let i = 0; i < 400; i++) { const [x, y] = randomSpot(sc); assert.ok(route({ x, y }, [200, 230], { walkable: (u, v) => walkable(sc, u, v), clearPath: (...q) => clearPath(sc, ...q), randomSpot: () => randomSpot(sc) }), `${x},${y}`); }
  setSolids(sc, []);
});
test('the punching bag is hit from the side the bag hangs on, also when the piece is turned around', () => {
  const at = G.placeSpots('bag', 200, 250, 3, () => true);
  assert.deepEqual([at.flip, at.spots[0].x > 200, at.spots[0].face], [false, true, 'left']);
  const turned = G.placeSpots('bag', 200, 250, 3, (x) => x < 220);
  assert.deepEqual([turned.flip, turned.spots[0].x < 200, turned.spots[0].face], [true, true, 'right']);
});
test('every sprite of the equipment and the feeder is there, and kept for offline', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.deepEqual(G.GEAR_IDS.filter((id) => !SPRITE_IDS.includes(id)), []);
  for (const k of SPRITE_SCALES) for (const f of SPRITE_FILES) {
    assert.ok(existsSync(new URL(`../gear/${k}/${f}.png`, import.meta.url)), `${k}/${f}`);
    assert.ok(sw.includes(`'gear/${k}/${f}.png'`), `${k}/${f} offline`);
  }
});
test('the size of the pictures that fits the screen is drawn: sharp on a phone too', () => {
  assert.deepEqual([2, 3, 4.6, 5.1, 7.5, 8.3, 11].map((px) => pickScale(px, SPRITE_SCALES)), [2, 3, 5, 5, 8, 8, 8]);
  assert.equal(pickScale(7.5, [2, 3]), 3);  // the big ones aren't loaded yet
});
test('Game: buying, placing and selling are written at once', () => {
  const g = open();
  assert.equal(g.buyGear('ball'), '');
  assert.equal(g.placeGear('yard', 0, 'ball'), '');
  addItem(g.bag, 'oran', 2); g.flush();
  assert.equal(g.sellItem('oran', 2).money, 6);
  const h = open();
  assert.deepEqual([h.purse.money, h.gear.own.ball, h.gear.yard[0], count(h.bag, 'oran')], [206, 1, 'ball', 0]);
});

// ---- who may use what
test('passive training is off by default, for new Pokemon and those loaded from a save', () => {
  assert.deepEqual(pet().pt, G.noPrefs());
  const p = pet({ train: { hp: 0, atk: 0, def: 0, spe: 0 } });
  assert.equal(G.whyNot(p, 'bag', ctx()), 'off');
  p.pt = { ...G.noPrefs(), on: true };
  assert.equal(G.whyNot(p, 'bag', ctx()), 'notAllowed');
  p.pt.atk = true;
  assert.equal(G.whyNot(p, 'bag', ctx()), '');
  assert.equal(G.whyNot(p, 'dummy', ctx()), 'notAllowed');
  // the master switch off turns all of it off, without forgetting the choices
  p.pt.on = false; assert.equal(G.whyNot(p, 'bag', ctx()), 'off'); assert.equal(p.pt.atk, true);
});
test('eligibility: eggs, sleep, expeditions, energy, needs, cooldowns, caps; comfort only when needed', () => {
  const ok = () => pet({ pt: { ...yes } });
  assert.equal(G.whyNot(ok(), 'ball', ctx()), '');
  assert.equal(G.whyNot(Object.assign(ok(), { sleeping: true }), 'ball', ctx()), 'sleeping');
  assert.equal(G.whyNot(Object.assign(ok(), { away: true }), 'ball', ctx()), 'away');
  assert.equal(G.whyNot(Object.assign(ok(), { energy: 39 }), 'bag', ctx()), 'tired');
  assert.equal(G.whyNot(Object.assign(ok(), { energy: 10 }), 'bag', ctx(), { asked: true }), '', 'asked: no more energy than by hand'); assert.equal(G.whyNot(Object.assign(ok(), { energy: 9 }), 'bag', ctx(), { asked: true }), 'tired');
  assert.equal(G.whyNot(Object.assign(ok(), { hygiene: 20 }), 'bag', ctx()), 'needs');
  assert.equal(G.whyNot(Object.assign(ok(), { train: { hp: 0, atk: 50, def: 0, spe: 0 } }), 'bag', ctx()), 'capped');
  assert.equal(G.whyNot(Object.assign(ok(), { train: { hp: 30, atk: 30, def: 30, spe: 10 } }), 'mat', ctx()), 'capped');
  assert.equal(G.whyNot(ok(), 'cushion', ctx()), 'rested');
  assert.equal(G.whyNot(Object.assign(ok(), { energy: 40 }), 'cushion', ctx()), '');
  assert.equal(G.whyNot(ok(), 'basin', ctx()), 'clean');
  const p = ok(); p.gearCd.train = NOW() + 60;
  assert.equal(G.whyNot(p, 'mat', ctx()), 'later');
  assert.equal(G.whyNot(p, 'ball', ctx()), '');  // a different kind has its own wait
});
test('one session gives one benefit, sets the wait, and the same session cannot pay twice', () => {
  const p = pet({ joy: 50 }), t = NOW();
  const r = G.finish(p, 'ball', 'home', t);
  assert.deepEqual([r.kind, r.joy, p.joy], ['fun', 12, 62]);
  assert.equal(p.gearCd.fun, t + C.cooldownMin.fun * 60);
  assert.equal(G.finish(p, 'ball', 'home', t), null);
  // the cushion: some energy, not a night's sleep
  const q = pet({ energy: 20 });
  assert.equal(G.finish(q, 'cushion', 'home', t).energy, 15);
  assert.ok(C.rest.energy < 30);
});
test('training: the shared pool and caps, energy and food cost, no XP, fractions kept', () => {
  const p = pet({ pt: { ...yes }, train: { hp: 0, atk: 0, def: 0, spe: 0 } }), xp = p.xp;
  let t = NOW();
  const r1 = G.finish(p, 'mat', 'yard', t);
  assert.deepEqual([r1.stat, r1.points, p.train.hp], ['hp', 0, 0]);
  assert.ok(Math.abs(p.ptFrac.hp - C.train.yard) < 1e-9);
  assert.equal(p.energy, 80 - C.train.energy);
  assert.equal(p.fullness, 80 - C.train.fullness);
  assert.equal(p.xp, xp);
  for (let i = 0; i < 2; i++) { t += C.cooldownMin.train * 60; p.energy = 80; G.finish(p, 'mat', 'yard', t); }
  assert.equal(p.train.hp, 1);  // 3 x 0.45 = 1.35
  assert.ok(Math.abs(p.ptFrac.hp - (3 * C.train.yard - 1)) < 1e-9);
  // the companion gets more per session
  const q = pet({ pt: { ...yes }, train: { hp: 0, atk: 0, def: 0, spe: 0 } });
  assert.equal(G.finish(q, 'bag', 'home', NOW()).points, 1);
  assert.ok(C.train.home > C.train.yard);
});
test('the caps: a full stat or the full total stops it, and the fraction is dropped', () => {
  const p = pet({ train: { hp: 0, atk: 49, def: 0, spe: 0 }, ptFrac: { hp: 0, atk: 0.9, def: 0, spe: 0 } });
  assert.equal(G.addPassive(p, 'atk', 0.45), 1);
  assert.deepEqual([p.train.atk, p.ptFrac.atk], [50, 0]);
  assert.equal(G.addPassive(p, 'atk', 5), 0);
  const q = pet({ train: { hp: 50, atk: 50, def: 0, spe: 0 } });
  assert.equal(G.addPassive(q, 'def', 3), 0); assert.equal(trainingTotal(q.train), 100);
});
test('two copies of an item never make it train more often', () => {
  const one = [{ id: 'bag', slot: 0, users: 0 }], two = [...one, { id: 'bag', slot: 1, users: 0 }];
  let a = 0, b = 0;
  for (let i = 0; i < 4000; i++) { const r = Math.random; if (G.decide(pet(), one, r)) a++; if (G.decide(pet(), two, r)) b++; }
  assert.ok(Math.abs(a - b) < 150, `${a} vs ${b}`);
});
test('capacity: one punching bag, two Pokemon wanting it in the same minute, one gets it', () => {
  const g = G.newGear(); g.own.bag = 1; G.place(g, 'yard', 0, 'bag');
  const pets = [pet({ uid: 1, pt: { ...yes } }), pet({ uid: 2, pt: { ...yes } })];
  const r = G.gearMinute(pets, g, 'yard', NOW(), () => 0);
  assert.equal(r.length, 1);
  // a ball has room for two
  const h = G.newGear(); h.own.ball = 1; G.place(h, 'yard', 0, 'ball');
  assert.equal(G.gearMinute([pet({ uid: 1 }), pet({ uid: 2 }), pet({ uid: 3 })], h, 'yard', NOW(), () => 0).length, 2);
});

// ---- on screen (gearlife.js)
const field = { walkable: () => true, clearPath: () => true, randomSpot: () => [233, 233] };
const item = (id, slot = 0, x = 200, y = 250) => ({ slot, id, x, y, s: 3, spots: G.GEAR[id].spots.map(([dx, dy, face]) => ({ x: x + dx, y: y + dy, face })) });
const actor = (x = 100, y = 250) => ({ x, y, way: 'down', way8: 'down', pose: null, until: 0 });
function run(life, pets, actors, items, ms, epoch = NOW()) {
  const evs = [];
  for (let t = 0; t < ms; t += 100) evs.push(...life.update(pets, actors, items, field, 1e6 + t, 100, epoch));
  return evs;
}
test('on screen: reserve, walk, face, perform 15-30 s, one reward at the end, spot released', () => {
  const life = new GearLife('home', seq(0)), p = pet({ joy: 40 }), a = actor(), it = item('ball');
  const actors = new Map([[p.uid, a]]);
  const evs = run(life, [p], actors, [it], 40000);
  const kinds = evs.map((e) => e.kind);
  assert.deepEqual(kinds.filter((k) => k !== 'watched'), ['start', 'arrive', 'done']);
  assert.equal(evs.find((e) => e.kind === 'done').r.joy, 12);
  assert.equal(life.busy(p.uid), false); assert.equal(life.users(0), 0);
  assert.ok(C.ms.fun[0] >= 15000 && C.ms.fun[1] <= 30000 && C.ms.rest[1] > C.ms.fun[1]);
});
test('on screen: taking the item away or falling asleep ends it safely, nothing given', () => {
  const life = new GearLife('home', seq(0)), p = pet({ joy: 40 }), actors = new Map([[p.uid, actor()]]), it = item('ball');
  run(life, [p], actors, [it], 3000);
  assert.ok(life.busy(p.uid));
  const evs = run(life, [p], actors, [], 200);
  assert.equal(evs[0].kind, 'cancel'); assert.equal(life.busy(p.uid), false); assert.equal(p.joy, 40);
  const q = pet({ joy: 40, uid: 8 }), aq = new Map([[q.uid, actor()]]);
  run(life, [q], aq, [it], 3000); q.sleeping = true;
  assert.equal(run(life, [q], aq, [it], 200)[0].kind, 'cancel');
});
test('a passive-training toggle turned off mid-session: no points', () => {
  const life = new GearLife('home', seq(0)), p = pet({ pt: { ...yes }, train: { hp: 0, atk: 0, def: 0, spe: 0 } }), actors = new Map([[p.uid, actor()]]);
  const evs1 = run(life, [p], actors, [item('bag')], 8000);
  assert.ok(evs1.some((e) => e.kind === 'arrive'));
  p.pt.atk = false;
  const evs = run(life, [p], actors, [item('bag')], 40000);
  assert.equal(evs.find((e) => e.kind === 'done').r, null);
  assert.equal(p.train.atk, 0);
});
test('player suggestions: accepted when it may, refused with the reason, never past the limits', () => {
  const life = new GearLife('yard', seq(0.99)), p = pet({ pt: { ...yes } }), a = actor();
  assert.equal(life.suggest(p, a, item('bag'), field, NOW()), '');
  assert.equal(life.task(p.uid).by, 'player');
  const q = pet({ uid: 9, pt: { ...yes } });
  assert.equal(life.suggest(q, actor(), item('bag'), field, NOW()), 'full');
  assert.equal(life.suggest(pet({ uid: 10 }), actor(), item('bag'), field, NOW()), 'off');
  assert.equal(life.suggest(pet({ uid: 11, pt: { ...yes }, energy: 9 }), actor(), item('bag'), field, NOW()), 'tired');
  assert.equal(life.suggest(pet({ uid: 12 }), actor(), item('basin'), field, NOW()), 'clean');
  // two can share the ball
  const b = item('ball', 3);
  assert.equal(life.suggest(pet({ uid: 13 }), actor(), b, field, NOW()), '');
  assert.equal(life.suggest(pet({ uid: 14 }), actor(), b, field, NOW()), '');
  assert.equal(life.suggest(pet({ uid: 15 }), actor(), b, field, NOW()), 'full');
});
test('shared play: two at the ball arrive together and each gets its own reward once', () => {
  const life = new GearLife('yard', seq(0.5)), p = pet({ uid: 1, joy: 30 }), q = pet({ uid: 2, joy: 30 }), b = item('ball');
  const actors = new Map([[1, actor(100, 250)], [2, actor(300, 250)]]);
  life.suggest(p, actors.get(1), b, field, NOW()); life.suggest(q, actors.get(2), b, field, NOW());
  const evs = run(life, [p, q], actors, [b], 40000);
  assert.ok(evs.some((e) => e.kind === 'arrive' && e.with));
  assert.equal(evs.filter((e) => e.kind === 'done').length, 2);
  assert.deepEqual([p.joy, q.joy], [42, 42]);
});

// ---- the save
test('v6 -> v7: 250 money once, ladder stages already cleared never pay a first-clear bonus', () => {
  const o = { v: 6, player: { challengeStage: 4 }, pets: [{ uid: 1 }] };
  const n = migrateV6(o);
  assert.deepEqual([n.v, n.purse.money, n.purse.ladderPaid], [7, 250, 3]);
  assert.equal(migrateV6(n), n);  // idempotent
  assert.equal(E.payLadder(n.purse, 3).first, 0);
  assert.equal(E.payLadder(n.purse, 4).first, 100);
});
test('an older save opens with 250, passive training off for everyone, and the backup kept', () => {
  localStorage.setItem('tp.world', JSON.stringify(v3()));
  const g = open();
  assert.equal(g.purse.money, 250);
  for (const p of g.pets) assert.deepEqual(p.pt, G.noPrefs());
  g.purse.money = 40; g.flush();
  const h = open();
  assert.equal(h.purse.money, 40);  // never granted twice
  assert.ok(localStorage.getItem('tp.save7'));
});
test('a v6 save upgrades once: the money and the message come once, the v6 key stays as backup', () => {
  const o = migrateV3(v3());
  localStorage.setItem('tp.save4', JSON.stringify(o));
  const g = open(); g.flush();
  const s7 = JSON.parse(localStorage.getItem('tp.save7'));
  localStorage.removeItem('tp.save7');
  localStorage.setItem('tp.save6', JSON.stringify({ ...s7, v: 6, purse: undefined, gear: undefined }));
  const h = open();
  assert.equal(h.purse.money, 250);
  h.purse.money = 10; h.flush();
  const k = open(); assert.equal(k.purse.money, 10);
  assert.ok(localStorage.getItem('tp.save6'));
});
test('prefs, waits and fractions are saved and follow the Pokemon through evolution', () => {
  const g = open(), p = g.pets[0];
  p.chooseStarter(4); p.hatch();
  p.pt = { ...yes, def: false }; p.ptFrac.atk = 0.9; p.gearCd.train = 12345;
  g.flush();
  const q = open().pets[0];
  assert.deepEqual([q.pt, q.ptFrac.atk, q.gearCd.train], [{ ...yes, def: false }, 0.9, 12345]);
  q.speciesId = 5;  // evolved: same Pokemon, same choices
  assert.deepEqual(q.pt, { ...yes, def: false });
});

// ---- away from the app
function homeGame(prefs = yes) {
  const g = open(), p = g.pets[0];
  p.chooseStarter(4); p.hatch(); p.pt = { ...prefs };
  Object.assign(p, { energy: 90, joy: 90, fullness: 90, hygiene: 90, train: { hp: 0, atk: 0, def: 0, spe: 0 } });
  g.purse.money = 1e4;
  for (const id of ['bag', 'dummy', 'mat']) g.buyGear(id);
  ['bag', 'dummy', 'mat'].forEach((id, i) => g.placeGear('home', i, id));
  g.flush();
  return g;
}
const goAway = (mins) => { const o = JSON.parse(localStorage.getItem('tp.save7')); for (const p of o.pets) p.lastSeenEpoch -= mins * 60; o.yard.seen -= mins * 60; localStorage.setItem('tp.save7', JSON.stringify(o)); return open(); };
test('offline: the companion trains while the app is closed, once, with a short summary', () => {
  homeGame();
  const g = goAway(24 * 60), p = g.companion;
  const got = trainingTotal(p.train) + Object.values(p.ptFrac).reduce((a, b) => a + b, 0);
  assert.ok(got > 0.5, `got ${got}`);
  assert.ok(trainingTotal(p.train) <= 100);
  let n = g.player.news; while (n && n.kind !== 'gearAway') n = n.next;
  assert.ok(n && n.mins >= 24 * 60 - 1);
  // opening again right away: nothing more
  const was = JSON.stringify(p.train), h = open();
  assert.equal(JSON.stringify(h.companion.train), was);
});
test('offline: nothing for stats that are not allowed, nothing at all when it is off', () => {
  homeGame({ ...G.noPrefs(), on: true, def: true });
  let p = goAway(24 * 60).companion;
  assert.deepEqual([p.train.atk, p.train.hp, p.ptFrac.atk, p.ptFrac.hp], [0, 0, 0, 0]);
  localStorage.clear();
  homeGame(G.noPrefs());
  p = goAway(24 * 60).companion;
  assert.equal(trainingTotal(p.train) + p.ptFrac.atk + p.ptFrac.def + p.ptFrac.hp, 0);
});
test('changing the prefs after coming back does not change what happened while away', () => {
  homeGame();
  const g = goAway(12 * 60), before = JSON.stringify([g.companion.train, g.companion.ptFrac]);
  g.companion.pt = G.noPrefs(); g.flush();
  assert.equal(JSON.stringify([open().companion.train, open().companion.ptFrac]), before);
});
test('online and offline follow the same rule: the same minutes give about the same', () => {
  // the per-minute rule is gearMinute either way; the screen plays it out with walking
  const a = pet({ pt: { ...yes }, train: { hp: 0, atk: 0, def: 0, spe: 0 } }), g = G.newGear();
  g.own.mat = 1; G.place(g, 'home', 0, 'mat');
  let t = NOW();
  for (let m = 0; m < 24 * 60; m++, t += 60) { G.gearMinute([a], g, 'home', t); a.energy = 90; a.fullness = 90; }
  const sessions = Math.round((a.train.hp + a.ptFrac.hp) / C.train.home);
  assert.ok(sessions >= 3 && sessions <= Math.ceil(1440 / C.cooldownMin.train), `${sessions}`);  // never more often than the wait allows
});

test('obstacle course: two jumps up and two back each lap, the bar in the middle of each; mirrored and small ones too', () => {
  for (const s of [2, 3]) for (const flip of [false, true]) {
    const it = { id: 'course', slot: 0, x: 200, y: 300, s, flip, spots: [{ x: 200 + (flip ? 18 : -18) * s, y: 300, face: 'right' }] };
    const life = new GearLife('home', seq(0.5)), a = { x: it.spots[0].x, y: 300, way: 'right', way8: 'right', pose: null }, path = life.course(it);
    const t = { id: 'course', slot: 0, spot: 0, path, phase: 'do', t: 0, laps: 0 }, jumps = [], runs = []; let was = -1;
    for (let i = 0; i < 4000 && !t.laps; i++) {
      a.pose = null;  // as the game does before every frame
      life.step({ uid: 1 }, a, t, it, 10, 0, []);
      assert.ok(a.pose, 'never a frame without a pose');
      const u = a.pose.jump, kind = u >= 0 ? 'jump' : 'walk', r = runs.at(-1);
      if (r && r[0] === kind && r[1] === a.way8 && !(u >= 0 && u < was)) r[2] += 10; else runs.push([kind, a.way8, 10]);
      if (u >= 0 && (was < 0 || u < was - 0.5)) { jumps.push([]); was = -1; }
      if (u >= 0) { assert.ok(was < 0 || u > was, 'only forward'); jumps.at(-1).push(u); }
      was = u;
    }
    assert.equal(jumps.length, 4, `${s} ${flip}`);
    for (const [i, [kind, way, ms]] of runs.entries()) assert.ok(ms >= (kind === 'jump' ? 300 : 90) || (runs[i - 1]?.[0] === 'walk' && runs[i + 1]?.[1] === way), `no flash: ${runs.join(' | ')}`);
    assert.equal(runs.filter((r) => r[0] === 'jump').length, 4, 'it does not turn in the air');
    for (const j of jumps) assert.ok(j[0] < 0.1 && j.at(-1) > 0.9, 'a whole jump');
  }
  assert.equal(jumpAt({ id: 'mat', x: 0, y: 0, s: 3 }, { x: 0, y: 0 }, { x: 9, y: 0 }), -1);
});
const sleeper = (dex) => { const m = new PmdMon(); m.parse(new Uint8Array(readFileSync(new URL(`../mons/p${String(dex).padStart(3, '0')}.bin`, import.meta.url)))); return m.acts[PMD_SLEEP].mid; };
// plays one item on screen; every(ms, look, actors) each 20 ms while it is used
function play(id, uids, ms, every, s = 3) {
  const it = { ...item(id), s }, life = new GearLife('yard', seq(0.5)), actors = new Map();
  uids.forEach((uid, i) => { const q = it.spots[i]; actors.set(uid, { x: q.x, y: q.y, way: q.face, pose: null }); life.tasks.set(uid, { id, slot: 0, spot: i, path: [], phase: 'do', t: i * 700, total: Infinity, laps: 0, n: 0 }); });
  for (let t = 0; t < ms; t += 20) {
    for (const [uid, a] of actors) { a.pose = null; if (life.tasks.has(uid)) life.step({ uid }, a, life.tasks.get(uid), it, 20, 0, []); }
    every(t, life.look(it, 5000 + t), actors, life, it);
  }
}
test('the ball rolls: it turns exactly as far as it goes, never jumps, and is back on its spot when left alone', () => {
  for (const uids of [[1], [1, 2]]) for (const s of [2, 3]) {
    let was = null, lo = Infinity, hi = -Infinity;
    play('ball', uids, 24000, (t, { ball }, actors, life, it) => {
      if (was) {
        assert.ok(Math.abs(ball.x - was.x) <= 130 * (s / 3) * 0.02 + 1e-6, 'no jump');
        assert.ok(Math.abs((ball.roll - was.roll) * 18 * (s / 3) - (ball.x - was.x)) < 1e-6, 'no sliding');
      }
      was = ball; lo = Math.min(lo, ball.x); hi = Math.max(hi, ball.x);
      if (t === 14000) life.tasks.delete(uids[0]);
      if (t === 18000) life.tasks.clear();
      if (t >= 23000) assert.ok(Math.abs(ball.x - it.x) < 0.01, 'back');
    }, s);
    assert.ok(hi - lo > 30 * (s / 3), `it goes somewhere: ${hi - lo}`);
  }
});
test('the doll rocks when it is pushed, and comes to rest', () => {
  const tilts = []; play('doll', [1], 4200, (t, l) => tilts.push(l.tilt));
  assert.ok(Math.max(...tilts) > 0.08 && Math.min(...tilts) < -0.05 && Math.max(...tilts) < 0.2);
  assert.ok(tilts.slice(-40).every((v) => v === 0) && tilts.every((v, i) => !i || Math.abs(v - tilts[i - 1]) < 0.05));
});
test('the cushion: one lies in its middle, two side by side, and it gets there without a jump', () => {
  for (const uids of [[1], [1, 2]]) {
    let was = null, end = [];
    play('cushion', uids, 3000, (t, l, actors, life, it) => {
      const xs = uids.map((u) => actors.get(u).x);
      if (was) xs.forEach((x, i) => assert.ok(Math.abs(x - was[i]) < 6));
      was = xs; end = uids.map((u) => { const a = actors.get(u); assert.ok(a.pose.lie > 0 && a.pose.lie <= 1); return [Math.round(a.x - it.x), Math.round(a.y - it.y)]; });
    });
    assert.deepEqual(end, uids.length > 1 ? [[-23, -36], [25, -36]] : [[1, -36]]);
  }
  // where the middle of the sleeping body is, is known for every species
  for (let dex = 1; dex <= 151; dex++) { const mid = sleeper(dex); assert.ok(mid && Math.abs(mid[0]) < 14 && mid[1] > 3 && mid[1] < 30, `#${dex} ${mid}`); }
});
test('a Pokemon that has not walked yet and is already at its spot has a pose too', () => {
  const life = new GearLife('home', seq(0.5)), it = item('ball'), p = pet({ joy: 40 }), a = { x: it.spots[0].x, y: it.spots[0].y, pose: null };
  assert.equal(life.suggest(p, a, it, field, NOW()), '');
  for (let t = 0; t < 400; t += 20) { a.pose = null; life.update([p], new Map([[p.uid, a]]), [it], field, 1e6 + t, 20, NOW()); assert.ok(a.pose?.act, `${t}`); }
});
test('a switch for each stat: what was chosen stays, and the big switch follows them', () => {
  const p = { pt: { on: true, hp: true, atk: true, def: false, spe: true } }, is = () => ['hp', 'atk', 'def', 'spe'].map((s) => +G.allowed(p, s)).join('') + +p.pt.on;
  G.flipStat(p, 'hp'); assert.equal(is(), '01011'); G.flipStat(p, 'def'); assert.equal(is(), '01111'); assert.equal(p.ptSet, 1);
  for (const s of ['atk', 'def', 'spe']) G.flipStat(p, s); assert.equal(is(), '00000');
  p.pt = { on: false, hp: true, atk: true, def: true, spe: true }; assert.equal(is(), '00000', 'the big one was off: all grey');
  G.flipStat(p, 'atk'); assert.equal(is(), '01001', 'only what was tapped comes on');
});
test('free places are remembered only as long as nothing in the place moves', () => {
  const none = []; setSolids(0, none); for (let i = 0; i < 90; i++) randomSpot(0);
  const seen = new Set(Array.from({ length: 200 }, () => randomSpot(0).join())); assert.ok(seen.size < 80 && seen.size > 25, `${seen.size}`);
  const a = randomSpot(0); a[0] = -99; for (let i = 0; i < 200; i++) assert.ok(randomSpot(0)[0] > 0, 'whoever gets one may change it');
  const [x, y] = randomSpot(0); setSolids(0, [[x, y, 30]]);
  for (let i = 0; i < 300; i++) { const q = randomSpot(0); assert.ok(walkable(0, ...q), 'none inside what was just put there'); }
  setSolids(0, none);
});
