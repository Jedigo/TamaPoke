import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { RULES } = await import('../js/rules.js');
const { Pet, Player } = await import('../js/pet.js');
const { Playground, heading, walk } = await import('../js/play.js');
const { rng } = await import('../js/battle.js');

const pl = new Player();
const pet = (uid, o = {}) => { const p = new Pet(pl); return Object.assign(p, { uid, speciesId: 4, lastSeenEpoch: Math.floor(Date.now() / 1000), joy: 40 }, o); };
const r = rng(7);
// open field, 300 px wide, with a pond in the middle
const walkable = (x, y) => x >= 80 && x <= 380 && y >= 80 && y <= 380 && Math.hypot(x - 230, y - 230) > 40;
const field = {
  walkable, randomSpot: () => { for (;;) { const q = [80 + r() * 300, 80 + r() * 300]; if (walkable(...q)) return q; } },
  clearPath: (x0, y0, x1, y1) => { for (let i = 0; i <= 30; i++) if (!walkable(x0 + ((x1 - x0) * i) / 30, y0 + ((y1 - y0) * i) / 30)) return false; return true; },
};
const world = (pets) => new Map(pets.map((p, i) => [p.uid, { x: 110 + i * 110, y: 120 }]));
const growth = (p) => JSON.stringify([p.lv, p.xp, p.train]);
function run(pg, pets, actors, ms, start = 0, dt = 33) {
  const ev = [];
  for (let t = 0; t < ms; t += dt) { ev.push(...pg.update(pets, actors, field, start + t, dt)); for (const a of actors.values()) assert.ok(walkable(a.x, a.y), `walked off at ${a.x},${a.y}`); }
  return ev;
}

test('petting: joy once per rest period, always a reaction, no XP', () => {
  const p = pet(1), g = growth(p);
  assert.equal(p.caress(), RULES.joy.pet.joy);
  for (let i = 0; i < 20; i++) { p.heartUntil = 0; assert.equal(p.caress(), 0); assert.ok(p.showHeart()); }
  p.petAgainAt = 1; assert.equal(p.caress(), RULES.joy.pet.joy);
  assert.equal(growth(p), g);
  p.sleeping = true; assert.equal(p.caress(), 0);
});
test('toy: plays alone for a while, restores joy, then puts the ball away; reusable', () => {
  const p = pet(1), pg = new Playground(r), act = world([p]), g = growth(p), e = p.energy;
  for (const joy of [64, 88]) {
    assert.ok(pg.giveToy(p, act.get(1), field));
    let ms = 0; while (pg.toys.size && ms < 60000) { run(pg, [p], act, 33); ms += 33; }
    assert.ok(ms > 6000 && ms < 30000, `${ms} ms`); assert.equal(p.joy, joy);
  }
  assert.equal(growth(p), g); assert.equal(p.energy, e);
});
test('toy: not while asleep, and falling asleep ends it', () => {
  const p = pet(1, { sleeping: true }), pg = new Playground(r), act = world([p]);
  assert.equal(pg.giveToy(p, act.get(1), field), false);
  p.sleeping = false; pg.giveToy(p, act.get(1), field); p.sleeping = true; run(pg, [p], act, 100); assert.equal(pg.toys.size, 0);
});
for (const kind of ['hop', 'chase']) test(`social play (${kind}): both gain joy, no XP, then rest`, () => {
  const a = pet(1), b = pet(2), pg = new Playground(r), act = world([a, b]), g = growth(a);
  assert.ok(pg.startSocial(a, b, act.get(1), act.get(2), field, kind));
  const ev = run(pg, [a, b], act, 45000, 1);
  assert.deepEqual(ev.map((e) => e.kind).slice(0, 2), ['met', 'played']);
  assert.deepEqual([a.joy, b.joy], [46, 46]); assert.equal(growth(a), g);
  assert.ok(pg.rested.get(1) >= RULES.joy.social.restMin * 60000);
});
test('social play stops without a reward if one pet leaves or falls asleep', () => {
  for (const stop of [(a, b, l) => l.pop(), (a, b) => { b.sleeping = true; }]) {
    const a = pet(1), b = pet(2), list = [a, b], pg = new Playground(r), act = world(list);
    pg.startSocial(a, b, act.get(1), act.get(2), field, 'hop'); run(pg, list, act, 1000); stop(a, b, list); run(pg, list, act, 500, 1000);
    assert.equal(pg.social, null); assert.equal(a.joy, 40);
  }
});
test('two hours together: social play is occasional and gives back less than half the joy lost', () => {
  const pets = [pet(1), pet(2), pet(3)], pg = new Playground(r), act = world(pets); let busy = 0, n = 0, joy = 0;
  for (const p of pets) p.addJoy = (j) => { joy += j; };
  for (let t = 0; t < 7200000; t += 50) { pg.update(pets, act, field, t, 50); n++; if (pg.social) busy++; }
  const share = joy / 3 / 120;
  assert.ok(share > 0.1 && share < 0.5, `share ${share}`); assert.ok(busy / n < 0.25, `busy ${busy / n}`);
  process.stdout.write(`# social: ${(share * 100).toFixed(0)}% of joy lost, playing ${(100 * busy / n).toFixed(0)}% of the time\n`);
});

test('walking: the sprite follows the direction, steady on diagonals', () => {
  assert.deepEqual([[9, 1], [-9, 1], [1, 9], [1, -9]].map(([x, y]) => heading(x, y)), ['right', 'left', 'down', 'up']);
  assert.equal(heading(10, 10, 'right'), 'right');
  assert.equal(heading(10, 10, 'down'), 'down');
  const a = { x: 100, y: 300 }, ways = new Set();
  while (!walk(a, { x: 110, y: 100 }, 45, 33)) ways.add(a.pose.act);
  assert.deepEqual([...ways], ['up']);
});
test('every species and shiny has the walk toward and away from the camera', () => {
  for (let d = 1; d <= 151; d++) for (const s of ['w', 'ws']) {
    const b = readFileSync(new URL(`../mons/${s}${String(d).padStart(3, '0')}.bin`, import.meta.url));
    let p = 7 + b.readUInt16LE(5) * 2; const ids = [];
    for (let i = 0; i < b[4]; i++) { const [id, w, h, n] = b.subarray(p, p + 4); ids.push(id); p += 4 + n * 2 + w * h * n; }
    assert.deepEqual([ids, p], [[12, 13], b.length], `${s}${d}`);
  }
});
