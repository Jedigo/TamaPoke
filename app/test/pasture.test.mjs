// One companion, everyone else in the shared pasture (DESIGN.md §3b).
import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { v3, oldPet } from './saves.mjs';
const { Game } = await import('../js/game.js');
const { Pet, Player } = await import('../js/pet.js');
const { RULES } = await import('../js/rules.js');
const { migrateV3, migrateV4 } = await import('../js/migrate.js');
const { pastureMinutes } = await import('../js/pasture.js');
const { YardLife } = await import('../js/yardlife.js');
const { Playground } = await import('../js/play.js');
const { familyOf } = await import('../js/growth.js');
const { whyCantFight, applyResult } = await import('../js/battle.js');
const { walkable, clearPath, randomSpot, openSpot, PASTURE, PASTURE_SPOTS, depthAt, gearSlots, SCENES } = await import('../js/scenes.js');
const { rng } = await import('../js/battle.js');

const C = RULES.pasture, now = () => Math.floor(Date.now() / 1000);
beforeEach(() => localStorage.clear());
const open = () => { const g = new Game(); g.load(); return g; };
const v4 = (change = () => {}) => { const o = migrateV3(v3()); delete o.player.news; change(o); return o; };
const fromV4 = (o) => { localStorage.setItem('tp.save4', JSON.stringify(o)); return open(); };
const away = (g, mins) => { g.flush(); const o = JSON.parse(localStorage.getItem('tp.save7')); o.yard.seen -= mins * 60; for (const p of o.pets) p.lastSeenEpoch -= mins * 60; localStorage.setItem('tp.save7', JSON.stringify(o)); return open(); };
const pet = (uid, o = {}) => Object.assign(new Pet(new Player()), { uid, speciesId: 4, ageMinutes: 600, lastSeenEpoch: now(), fullness: 80, joy: 80, energy: 80, hygiene: 80 }, o);
const SAME = ['uid', 'speciesId', 'nick', 'shiny', 'lv', 'xp', 'train', 'stages', 'marks', 'act', 'legacy', 'bond', 'medals', 'battleWins', 'battleLosses', 'careMistakes', 'eggTarget', 'eggTaps', 'eggShiny', 'weight', 'berryKnown', 'fullness', 'joy', 'energy', 'hygiene', 'ageMinutes', 'sleeping'];
const look = (p) => JSON.stringify(SAME.map((k) => p[k]));

// ---- save upgrade
test('v4 -> v5: one companion, the rest in the pasture, every pet exactly as it was', () => {
  const o = v4(), raw = JSON.stringify(o), g = fromV4(o);
  assert.deepEqual([g.companion.uid, g.pasture.map((p) => p.uid)], [1, [2, 3, 4, 5, 6]]);
  [...o.pets, ...o.reserve].forEach((q, i) => assert.equal(look(g.pets[i]), look(q)));
  for (const k of ['streak', 'bestStreak', 'challengeStage', 'nestReadyAt', 'nextUid', 'scene', 'totalMedals']) assert.deepEqual(g.player[k], o.player[k], k);
  o.player.dexReg.forEach((b, i) => assert.equal(g.player.dexReg[i] & b, b, 'discoveries'));
  assert.equal(localStorage.getItem('tp.save4'), raw, 'the old save is the backup');
  assert.equal(g.yard.food, C.meals); assert.equal(g.player.news.kind, 'pasture');
});
test('the companion is the last pet tapped if it was in the habitat, else the first hatched one', () => {
  const pick = (f) => { localStorage.clear(); return fromV4(v4(f)).companionUid; };
  assert.equal(pick((o) => { o.player.lastUid = 3; }), 3);
  assert.equal(pick((o) => { o.player.lastUid = 5; }), 1);   // was in reserve
  assert.equal(pick((o) => { o.player.lastUid = 99; }), 1);  // is gone
  assert.equal(pick((o) => { o.pets[0].speciesId = -1; o.player.lastUid = 1; }), 2);
});
test('every mix of habitat and reserve sizes upgrades without losing anybody', () => {
  for (let h = 1; h <= 3; h++) for (let r = 0; r <= 3; r++) for (const eggs of [false, true]) {
    localStorage.clear();
    const o = v4((x) => { x.pets.length = h; x.reserve.length = r; if (eggs) for (const p of x.pets) p.speciesId = -1; });
    const g = fromV4(o);
    assert.deepEqual(g.pets.map((p) => p.uid), [...o.pets, ...o.reserve].map((p) => p.uid)); assert.ok(g.companion);
    assert.equal(g.pasture.length, h + r - 1);
  }
});
test('frozen reserve pets are not charged for the pause', () => {
  const g = fromV4(v4((o) => { for (const p of o.reserve) { p.lastSeenEpoch -= 30 * 86400; p.fullness = 55; p.hygiene = 66; p.ageMinutes = 777; } o.reserve[2].ageMinutes = 1; }));
  for (const uid of [4, 5]) { const p = g.pets.find((q) => q.uid === uid); assert.deepEqual([p.fullness, p.hygiene, p.ageMinutes], [55, 66, 777]); }
  assert.ok(g.pets[5].isEgg());
});
test('the upgrade is repeat-safe: again from the backup, or on its own result', () => {
  const o = v4(), a = migrateV4(o, 1000), b = migrateV4(o, 1000);
  assert.deepEqual(a, b);
  const g = fromV4(o); g.player.news = null; g.pets[1].gainXp(9000); g.setCompanion(g.pets[1]); g.yard.food = 5; g.flush();
  const h = open(); assert.deepEqual([h.companionUid, h.yard.food, h.player.news], [2, 5, null]); assert.equal(look(h.pets[1]), look(g.pets[1]));
  localStorage.removeItem('tp.save7'); localStorage.removeItem('tp.save6'); localStorage.removeItem('tp.save5');  // interrupted before they were written: the backup still works
  assert.equal(open().pets.length, 6);
});
test('from v3 straight to the newest save: the messages, one after the other', () => {
  localStorage.setItem('tp.world', JSON.stringify(v3())); const g = open();
  assert.equal(g.player.news.kind, 'growth'); g.dismissNews(); assert.equal(g.player.news.kind, 'pasture'); g.dismissNews(); assert.equal(g.player.news.kind, 'cap'); g.dismissNews(); assert.equal(g.player.news.kind, 'mart'); g.dismissNews(); assert.equal(g.player.news.kind, 'combat'); g.dismissNews(); assert.equal(g.player.news, null);
});

// ---- who lives where
test('never more than one companion, nobody is lost or changed by switching', () => {
  const g = fromV4(v4()), before = g.pets.map(look);
  for (let i = 0; i < 300; i++) {
    g.setCompanion(i % 7 === 0 ? null : g.pets[(i * 5) % 5]);
    assert.equal(g.pasture.length + (g.companion ? 1 : 0), 6);
  }
  assert.deepEqual(g.pets.map(look), before);
  g.setCompanion(null); assert.equal(g.pasture.length, 6);
  g.flush(); const h = open(); assert.equal(h.companion, null); assert.equal(h.pasture.length, 6);  // stays empty
});
test('eggs and busy pets cannot be swapped in or out', () => {
  const g = fromV4(v4());
  assert.ok(g.setCompanion(g.pets[5])); assert.equal(g.companionUid, 1);
  g.pets[1].ceremony = 3; assert.ok(g.setCompanion(g.pets[1])); g.pets[1].ceremony = 0;
  g.pets[0].evolveUntil = Date.now() + 5000; assert.ok(g.setCompanion(g.pets[1])); assert.ok(g.setCompanion(null)); assert.equal(g.companionUid, 1);
});
test('a released companion leaves an empty habitat; the last pet of all is followed by an egg', () => {
  const g = fromV4(v4()); g.pets[0].finished = true; g.update(Date.now());
  assert.deepEqual([g.companion, g.pets.length], [null, 5]);
  g.setCompanion(g.pets[0]); g.pets.length = 1; g.pets[0].finished = true; g.update(Date.now());
  assert.ok(g.pets.length === 1 && g.companion.isEgg());
});

test('releasing from the pasture: that one leaves, the companion stays, room and family are free again', () => {
  const g = fromV4(v4((o) => { o.player.nestReadyAt = 0; o.reserve.length = 1; })), p = g.pets[1], others = g.pets.filter((q) => q !== p), before = others.map(look), uids = others.map((q) => q.uid);
  assert.equal(g.pets.length, 4); assert.equal(g.nestReady(), false); assert.ok(g.ownedSpecies().some((d) => familyOf(d) === 7));
  p.release(); assert.equal(g.activeCeremony(), p); assert.equal(g.companionUid, 1);
  g.update(Date.now()); assert.equal(g.pets.length, 4);  // still saying goodbye
  p.ceremonyUntil = Date.now() - 1; g.update(Date.now());
  assert.deepEqual([g.pets.length, g.companionUid, g.activeCeremony()], [3, 1, null]); assert.deepEqual(others.map(look), before);
  assert.ok(!g.ownedSpecies().some((d) => familyOf(d) === 7)); assert.equal(g.nestReady(), true);
  g.flush(); assert.deepEqual(open().pets.map((q) => q.uid), uids);
});
test('closing the app during a pasture goodbye: it still leaves, and the companion is the same', () => {
  const g = fromV4(v4()); g.pets[2].release(); g.pets[2].ceremonyUntil = Date.now() - 1; g.flush();
  const h = open(); assert.equal(h.companionUid, 1); h.update(Date.now());
  assert.deepEqual([h.companionUid, h.pets.map((q) => q.uid)], [1, [1, 2, 4, 5, 6]]);
});
test('releasing one of two relatives keeps the family blocked', () => {
  const g = fromV4(v4()), p = g.pets[3]; p.release(); p.ceremonyUntil = Date.now() - 1; g.update(Date.now());
  assert.ok(g.ownedSpecies().some((d) => familyOf(d) === 10));  // the other 10 is still here
});

// ---- eggs
test('new eggs go to the pasture, even with an empty habitat, and never replace the companion', () => {
  for (const empty of [false, true]) {
    localStorage.clear(); const g = fromV4(v4((o) => { o.reserve.length = 0; o.player.nestReadyAt = 0; }));
    if (empty) g.setCompanion(null);
    const was = g.companionUid, egg = g.takeNestEgg();
    assert.ok(g.pasture.includes(egg)); assert.equal(g.companionUid, was);
    assert.ok(!g.ownedSpecies(egg).some((d) => familyOf(d) === familyOf(egg.eggTarget)));
    const h = away(g, 4), p = h.pets.find((q) => q.uid === egg.uid);  // same timer as always: 3 minutes
    assert.equal(p.isEgg(), false); assert.equal(h.companionUid, was); assert.deepEqual(h.hatched, [p]);
    assert.equal(h.setCompanion(p), ''); assert.equal(h.companion, p);
  }
});
test('a save from when six was the limit keeps all six; nobody new until fewer than four are left', () => {
  const g = fromV4(v4((o) => { o.player.nestReadyAt = 0; })), uids = g.pets.map((p) => p.uid);
  assert.equal(RULES.maxOwned, 4); assert.equal(uids.length, 6); assert.equal(g.roomLeft(), 0); assert.match(g.noRoom(), /you have 6 Pokemon \(the most is 4\)/);
  const closed = () => { assert.equal(g.nestReady(), false); assert.equal(g.takeNestEgg(), null); };
  closed(); g.setCompanion(null); closed(); assert.equal(g.pasture.length, 6);
  assert.deepEqual(away(g, 60).pets.map((p) => p.uid), uids, 'and after closing the app');
  // switching works as ever with the extra ones there
  const p = g.pets.find((q) => !q.isEgg()); assert.equal(g.setCompanion(p), ''); assert.equal(g.pasture.length, 5);
  for (const n of [5, 4]) { g.pets.pop(); assert.equal(g.pets.length, n); g.player.nestReadyAt = 0; closed(); }
  g.pets.pop(); assert.equal(g.roomLeft(), 1); g.player.nestReadyAt = 0; assert.ok(g.takeNestEgg()); assert.equal(g.roomLeft(), 0); g.player.nestReadyAt = 0; closed();
});
test('egg families are checked against the companion and the pasture', () => {
  const g = fromV4(v4()), owned = g.ownedSpecies();
  for (const c of [g.pets[2], null]) { g.setCompanion(c); assert.deepEqual(g.ownedSpecies(), owned); }
});

// ---- shared care
test('needs drop 1 every 6 minutes', () => {
  const p = pet(1), yard = { food: 72 }; pastureMinutes([p], yard, 60);
  assert.deepEqual([p.fullness, p.hygiene, p.joy, p.ageMinutes, yard.food], [70, 70, 70, 660, 72]);
});
test('at 40 hunger they eat one meal, worth 40', () => {
  const p = pet(1, { fullness: 41 }), yard = { food: 3 }; pastureMinutes([p], yard, 6);
  assert.deepEqual([p.fullness, yard.food], [80, 2]);
});
test('a full feeder lasts about two days for six', () => {
  const pets = [1, 2, 3, 4, 5, 6].map((i) => pet(i)), yard = { food: C.meals }; let h = 0;
  while (yard.food > 0 && h < 200) { pastureMinutes(pets, yard, 60); h++; }
  assert.ok(h >= 44 && h <= 60, `${h} hours`);
});
test('with an empty feeder they are fine: never under 30, no mistakes, no mess, for two weeks', () => {
  const pets = [pet(1), pet(2, { fullness: 5, joy: 0, hygiene: 0, energy: 0 }), pet(3, { speciesId: 143, weight: 100 })], yard = { food: 0 };
  pastureMinutes(pets, yard, 60);
  for (let d = 0; d < 14; d++) {
    pastureMinutes(pets, yard, 1440);
    for (const p of pets) { assert.ok(p.fullness >= 30 && p.hygiene >= 35 && p.joy >= 40 - 1 && p.energy >= 14, look(p)); assert.deepEqual([p.careMistakes, p.poops, p.lv, p.xp, p.trainingUsed(), p.ceremony], [0, 0, 1, 0, 0, 0]); }
  }
  assert.equal(yard.food, 0); assert.equal(pets[0].ageMinutes, 600 + 60 + 14 * 1440);
});
test('they wash at 40 and nap on their own', () => {
  const p = pet(1, { hygiene: 41, poops: 2 }), yard = { food: 72 }; pastureMinutes([p], yard, 6);
  assert.deepEqual([p.hygiene, p.poops], [100, 0]); p.energy = 16;
  let slept = false; for (let i = 0; i < 60; i++) { pastureMinutes([p], yard, 1); slept ||= p.sleeping; } assert.ok(slept && !p.sleeping && p.energy >= 70);
});
test('closing the app gives the same result as leaving it open', () => {
  const a = [1, 2, 3].map((i) => pet(i, { fullness: 40 + i * 9, hygiene: 40 + i * 7 })), b = [1, 2, 3].map((i) => pet(i, { fullness: 40 + i * 9, hygiene: 40 + i * 7 })), ya = { food: 5 }, yb = { food: 5 };
  pastureMinutes(a, ya, 2000); for (let i = 0; i < 2000; i++) pastureMinutes(b, yb, 1);
  assert.deepEqual(a.map(look), b.map(look)); assert.deepEqual(ya, yb);
});
test('away for a week: the whole game catches up quickly and everybody is well', () => {
  let g = fromV4(v4()); const t = Date.now(); g = away(g, 7 * 1440); assert.ok(Date.now() - t < 1500);
  for (const p of g.pasture) assert.ok(!p.isEgg() && p.fullness >= 30 && p.hygiene >= 35 && p.energy >= 14);
  assert.equal(g.yard.food, 0);
});
test('refilling: fills it, counts once for the streak, and a full feeder gives nothing', () => {
  const g = fromV4(v4((o) => { o.player.streak = 4; o.player.lastCareDay = Math.floor(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) / 86400000) - 1; }));
  const bond = g.pets.map((p) => p.bond);
  for (let i = 0; i < 5; i++) assert.equal(g.refillFeeder(), 0);
  assert.equal(g.player.streak, 4, 'a full feeder is not care');
  g.yard.food = 10; assert.equal(g.refillFeeder(), 62); assert.deepEqual([g.yard.food, g.player.streak], [72, 5]);
  for (let i = 0; i < 5; i++) { g.yard.food--; g.refillFeeder(); } assert.equal(g.player.streak, 5);
  assert.deepEqual(g.pets.map((p) => p.bond), bond);
  g.companion.feedBerry(0); assert.ok(g.companion.bond >= bond[0] + 4, 'the daily bond gift still goes to the first pet cared for'); assert.equal(g.player.streak, 5);
});

// ---- the companion
test('companion: hunger 1 per minute, and gentle limits while the app is closed', () => {
  const p = pet(1); for (let i = 0; i < 20; i++) p.tick(); assert.equal(p.fullness, 60);
  for (const sleeping of [true, false]) {
    const q = pet(1, { sleeping }); q.lastSeenEpoch -= 5 * 86400; q.syncClock(now());
    assert.deepEqual([q.fullness, q.joy, q.hygiene], [30, 35, 45]);
  }
  const low = pet(1, { fullness: 12, joy: 20, hygiene: 9 }); low.lastSeenEpoch -= 86400; low.syncClock(now());
  assert.deepEqual([low.fullness, low.joy, low.hygiene], [12, 20, 9], 'limits are not recovery');
});
test('battles, training and evolution work right after leaving the pasture', () => {
  const g = fromV4(v4()), p = g.pets[0]; g.setCompanion(g.pets[1]); g.setCompanion(p);
  p.energy = 100; assert.equal(whyCantFight(p), ''); const xp = [p.lv, p.xp]; applyResult(p, true, 5); assert.notDeepEqual([p.lv, p.xp], xp);
  assert.ok(p.startTraining()); p.finishTraining('hp', 'good'); assert.equal(p.train.hp, 4);
  p.lv = 36; p.evolve(); assert.equal(p.speciesId, 6);
});

// ---- on screen
const r = rng(5), field = { walkable: (x, y) => walkable(PASTURE, x, y), clearPath: (...q) => clearPath(PASTURE, ...q), randomSpot: () => randomSpot(PASTURE, r), ...PASTURE_SPOTS };
const place = (pets) => { const m = new Map(); for (const p of pets) { const [x, y] = openSpot(PASTURE, [...m.values()], C.minGap, r); m.set(p.uid, { x, y }); } return m; };
function watch(life, meadow, pets, actors, yard, ms) {
  for (let t = 0; t < ms; t += 33) { meadow.update(pets, actors, field, 1e6 + t, 33); life.update(pets, actors, field, yard, 1e6 + t, 33, (u) => !meadow.busy(u)); }
}
test('places to stand at the feeder and the pond are reachable and apart', () => {
  for (const l of [PASTURE_SPOTS.feeder, PASTURE_SPOTS.pond]) l.forEach((a, i) => { assert.ok(walkable(PASTURE, ...a), a.join()); l.forEach((b, j) => { if (j < i) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 50); }); });
});
test('six hungry, dirty pets all get to eat and wash by walking there, one per place', () => {
  const pets = [1, 2, 3, 4, 5, 6].map((i) => pet(i, { fullness: 35, hygiene: 35 })), actors = place(pets), yard = { food: 20 }, life = new YardLife(r), meadow = new Playground(r);
  meadow.isFree = (u) => !life.busy(u);
  for (let k = 0; k < 120 && pets.some((p) => p.fullness < 40 || p.hygiene < 40); k++) {
    watch(life, meadow, pets, actors, yard, 1000); for (const p of pets) p.eatUntil = 0;
    for (const kind of [['eat'], ['wash', 'drink']]) { const s = [...life.tasks.values()].filter((t) => kind.includes(t.kind)).map((t) => t.slot); assert.equal(new Set(s).size, s.length); }
  }
  assert.deepEqual(pets.map((p) => [p.fullness, p.hygiene]), Array(6).fill([75, 100])); assert.equal(yard.food, 14);
});
test('on screen nothing happens by magic, unless the pet cannot get there', () => {
  const p = pet(1, { fullness: 40 }), yard = { food: 5 };
  pastureMinutes([p], yard, 3, { visible: true }); assert.equal(yard.food, 5);
  pastureMinutes([p], yard, 5, { visible: true }); assert.equal(yard.food, 4);
});
test('six pets play together now and then, gaining joy but no XP', () => {
  const pets = [1, 2, 3, 4, 5, 6].map((i) => pet(i, { joy: 50 })), actors = place(pets), life = new YardLife(r), meadow = new Playground(r); meadow.isFree = (u) => !life.busy(u);
  watch(life, meadow, pets, actors, { food: 5 }, 15 * 60000);
  const played = pets.filter((p) => p.joy > 50).length; assert.ok(played >= 2, `${played} played`);
  for (const p of pets) assert.deepEqual([p.lv, p.xp, p.trainingUsed()], [1, 0, 0]);
});
test('new arrivals settle apart from the others', () => {
  for (let k = 0; k < 200; k++) { const a = [...place([1, 2, 3, 4, 5, 6].map((i) => pet(i))).values()]; a.forEach((p, i) => a.forEach((q, j) => { if (j < i) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 50); })); }
});

test('to wash they wade into the pond and come out the same way, walking all the time; interrupted, they are back on land', () => {
  PASTURE_SPOTS.water.forEach(([x, y], i) => { assert.ok(depthAt(x, y) > 0.8, 'in the water'); assert.equal(depthAt(...PASTURE_SPOTS.pond[i]), 0, 'on land'); assert.ok(!walkable(PASTURE, x, y)); });
  for (let k = 0; k < 30; k++) {
    const p = pet(1, { hygiene: 30 }), actors = place([p]), a = actors.get(1), life = new YardLife(r), yard = { food: 0 }; let deepest = 0, washed = -1, was = { ...a };
    for (let t = 0; t < 60000 && (!t || life.busy(1)); t += 16) {
      life.update([p], actors, field, yard, 1e6, 16);
      const d = depthAt(a.x, a.y); deepest = Math.max(deepest, d);
      assert.ok(Math.hypot(a.x - was.x, a.y - was.y) < 3, 'no jumps'); was = { x: a.x, y: a.y };
      if (life.busy(1) && !life.washing(1)) assert.notEqual(a.pose?.act, 'idle', 'no standing still on the way');
      if (d > 0) assert.ok(life.wet(1)); if (life.washing(1)) assert.ok(d > 0.8, 'it washes in the water');
      if (washed < 0 && p.hygiene === 100) washed = d;
    }
    assert.ok(deepest > 0.8 && washed > 0.8); assert.ok(!life.busy(1) && walkable(PASTURE, a.x, a.y), 'out again');
  }
  for (const stop of [(l, p) => { p.sleeping = true; }, (l) => l.clear(), (l, p, pets) => { pets.length = 0; }]) {
    const p = pet(1, { hygiene: 30 }), pets = [p], actors = place([p]), a = actors.get(1), life = new YardLife(r);
    for (let t = 0; t < 60000 && !life.washing(1); t += 16) life.update(pets, actors, field, { food: 0 }, 1e6, 16);
    stop(life, p, pets); life.update(pets, actors, field, { food: 0 }, 1e6, 16);
    assert.ok(walkable(PASTURE, a.x, a.y));
  }
});
test('the middle of every scene is open: equipment stands in the same three places everywhere', () => {
  for (let i = 0; i < SCENES.length; i++) assert.deepEqual(gearSlots(i), [[128, 296], [338, 286], [236, 170]], SCENES[i].name);
});
