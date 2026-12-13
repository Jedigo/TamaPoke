// Energy (DESIGN.md §5g) and sleeping and waking on their own (§5h).
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Pet, Player } = await import('../js/pet.js');
const { RULES } = await import('../js/rules.js');
const now = () => Math.floor(Date.now() / 1000);
const pet = (o = {}) => { const p = new Pet(new Player()); Object.assign(p, { speciesId: 4, ageMinutes: 600, lastSeenEpoch: now() }, o); return p; };
const live = (p, mins) => { for (let i = 0; i < mins; i++) { p.fullness = p.joy = p.hygiene = 80; p.tick(); } };
const away = (p, mins) => { p.lastSeenEpoch = now() - mins * 60; p.syncClock(now()); };

test('awake: 1 energy every 3 minutes, the same with the app open or closed', () => {
  const a = pet({ energy: 80 }), b = pet({ energy: 80 });
  live(a, 60); away(b, 60);
  assert.deepEqual([a.energy, b.energy], [60, 60]);
});
test('overweight: 2 energy every 3 minutes while the app is open', () => {
  const p = pet({ energy: 80, weight: 100 }); live(p, 60);
  assert.equal(p.energy, 40); assert.ok(p.overweight());
  p.weight = 50; assert.equal(p.overweight(), false);
});

// ---- automatic sleep
const C = RULES.sleep;
test('a tired pet dozes off after a few minutes and gets up rested', () => {
  const p = pet({ energy: C.sleepAt });
  live(p, C.tiredMin - 1); assert.equal(p.sleeping, false);
  live(p, 1); assert.equal(p.sleeping, true);
  let mins = 0; while (p.sleeping && mins < 60) { live(p, 1); mins++; }
  assert.ok(p.energy >= C.wakeAt); assert.ok(mins >= 10 && mins <= 16, `slept ${mins} min`);
  live(p, 30); assert.equal(p.sleeping, false);
});
test('training, fighting or playing: no dozing off in the middle, only afterwards', () => {
  const p = pet({ energy: 5, engaged: true });
  live(p, 20); assert.equal(p.sleeping, false);
  p.engaged = false; live(p, C.tiredMin); assert.equal(p.sleeping, true);
});
test('woken by the player: it stays up for a while even if tired', () => {
  const p = pet({ energy: 10, sleeping: true });
  p.toggleLight(); assert.equal(p.sleeping, false);
  live(p, C.awakeHoldMin - 1); assert.equal(p.sleeping, false);
  live(p, C.tiredMin + 1); assert.equal(p.sleeping, true);
});
test('put to bed by the player: it stays in bed for a while even if rested', () => {
  const p = pet({ energy: 100 });
  p.toggleLight();
  live(p, C.sleepHoldMin - 1); assert.equal(p.sleeping, true);
  live(p, 1); assert.equal(p.sleeping, false);
});
test('the player\'s choice also holds after closing the app', () => {
  const p = pet({ energy: 100 }); p.toggleLight();
  const q = pet(); q.load(JSON.parse(JSON.stringify(p.toJSON())));
  q.lastSeenEpoch = now() - 10 * 60; q.syncClock(now()); assert.equal(q.sleeping, true);
  away(q, 15); assert.equal(q.sleeping, false);
});
test('away for any time: never stuck asleep, never drained, like with the app open', () => {
  assert.ok(C.sleepAt >= RULES.energy.offlineFloor, 'the closed-app floor must not keep it from getting tired');
  let naps = 0, asleep = 0; const p = pet({ energy: 80 });
  for (let m = 0, was = false; m < 3 * 1440; m += 2) { away(p, 2); assert.ok(p.energy >= 14 && p.energy <= 100); if (p.sleeping) asleep++; if (p.sleeping && !was) naps++; was = p.sleeping; }
  assert.ok(naps >= 10 && naps <= 20, `${naps} naps in 3 days`);
  assert.ok(asleep / (3 * 720) < 0.1, 'awake most of the time');
  for (const start of [{ sleeping: true, energy: 100 }, { sleeping: true, energy: 0 }, { energy: 15 }, { energy: 100 }]) {
    const a = pet(start), b = pet(start); live(a, 200); away(b, 200);
    assert.equal(a.sleeping, b.sleeping); assert.ok(Math.abs(a.energy - b.energy) <= 1);  // the floor can shift a nap by a point
  }
});
test('eggs and pets that are leaving are left alone', () => {
  const egg = pet({ speciesId: -1, ageMinutes: 0, energy: 5 }); egg.autoSleep(); egg.autoSleep(); egg.autoSleep(); assert.equal(egg.sleeping, false);
  const p = pet({ energy: 5, ceremony: 3 }); for (let i = 0; i < 5; i++) p.autoSleep(); assert.equal(p.sleeping, false);
});
