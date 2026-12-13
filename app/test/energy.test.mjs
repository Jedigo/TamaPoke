// Energy while awake (DESIGN.md §5g).
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Pet, Player } = await import('../js/pet.js');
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
