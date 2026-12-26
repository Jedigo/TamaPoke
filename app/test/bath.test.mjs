// Getting dirty, the bath and droppings (DESIGN.md §5h).
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Bath } = await import('../js/bath.js');
const { Pet, Player } = await import('../js/pet.js');
const { needsOf } = await import('../js/express.js');
const { RULES } = await import('../js/rules.js');
const now = () => Math.floor(Date.now() / 1000);
const pet = (o = {}) => Object.assign(new Pet(new Player()), { uid: 1, speciesId: 4, ageMinutes: 600, lastSeenEpoch: now(), fullness: 80, joy: 80, energy: 100, hygiene: 100, sleeping: false }, o);
const rng = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);
const body = { w: 40, h: 40, s: 6, x: 113, y: 120, solid: (x, y) => x >= 5 && x < 35 && y >= 5 && y < 40 };
const scrub = (b, part = 1) => { b.press(130, 130); for (let y = 130, d = 0; y < 130 + 215 * part; y += 12, d++) { const xs = d % 2 ? [340, 130] : [130, 340]; b.move(xs[0], y); b.move(xs[1], y); b.move(xs[0], y); } b.lift(); };

test('the companion needs one or two baths a day, and it is the same with the app closed', () => {
  const p = pet(); let baths = 0;
  for (let i = 0; i < 3 * 1440; i++) { p.fullness = p.joy = 80; p.tick(); if (needsOf(p, RULES.dirt.shows).includes('dirty')) { p.bathe(); baths++; } }
  assert.ok(baths >= 3 && baths <= 6, `${baths} in three days`);
  const open = pet(), shut = pet({ lastSeenEpoch: now() - 4 * 3600 });
  for (let i = 0; i < 240; i++) { open.fullness = open.joy = 80; open.tick(); } shut.syncClock(now());
  assert.equal(open.hygiene, 84); assert.equal(shut.hygiene, open.hygiene);
});
test('a pile comes a while after a meal, two at most, and only costs a little joy', () => {
  const p = pet(), live = (n) => { for (let i = 0; i < n; i++) { p.fullness = p.energy = 90; p.tick(); } };
  live(600); assert.equal(p.poops, 0, 'no meal, no pile');
  for (let k = 0; k < 4; k++) { p.feedBerry(0); p.feedCandy(); const [a, b] = RULES.poop.afterMin; live(a - 1); assert.equal(p.poops, Math.min(2, k), 'not at once'); live(b - a + 2); assert.equal(p.poops, Math.min(2, k + 1)); }
  const clean = pet({ joy: 100 }), messy = pet({ joy: 100, poops: 2 });
  for (let i = 0; i < 40; i++) { clean.tick(); messy.tick(); }
  assert.equal(messy.hygiene, clean.hygiene, 'it does not get dirty from it'); assert.equal(clean.joy - messy.joy, 10);
  messy.joy = 50; assert.equal(messy.scoop(), true); assert.deepEqual([messy.poops, messy.joy], [1, 53]); messy.scoop(); assert.equal(messy.scoop(), false);
});
test('saves: the wait after a meal is kept; three old piles become two; no pile while exploring', () => {
  const p = pet(); p.feedBerry(0); const q = new Pet(new Player()); q.load(JSON.parse(JSON.stringify({ ...p.toJSON(), poops: 3 })));
  assert.equal(q.mealWait, p.mealWait); assert.ok(q.mealWait > 0); assert.equal(q.poops, 2);
  const old = p.toJSON(); delete old.mealWait; const r = new Pet(new Player()); r.load(old); assert.equal(r.mealWait, 0);
  p.away = true; for (let i = 0; i < 200; i++) p.quietMinute(); assert.equal(p.poops, 0);
});
test('a bath: scrub, rinse, done; no timer', () => {
  const b = new Bath(1, 40, body, 0, rng(5)); assert.equal(b.all, 7);
  assert.equal(new Bath(1, 100, body, 0, rng(1)).all, 3, 'a clean one can have one too');
  for (const q of b.spots) assert.ok(body.solid(q.px, q.py));
  b.tick(3600000); assert.deepEqual([b.phase, b.share()], ['scrub', 0]);
  b.press(20, 20); b.move(60, 20); assert.equal(b.foam.length, 0, 'beside it: nothing');
  scrub(b); assert.ok(b.foam.length > 8 && b.foam.length <= RULES.bath.foam); for (let i = 0; i < 4 && b.scrubbed() < 1; i++) scrub(b);
  let t = 3600100; assert.equal(b.tick(t), 'rinse'); assert.equal(b.share(), 0.8);
  const n = b.foam.length; for (let i = 0; i < 50; i++) b.tick(t += 50); assert.equal(b.foam.length, n, 'no water, the foam stays');
  let news = ''; b.press(120, 100);
  for (let i = 0; i < 400 && !news; i++) { b.move(110 + (i * 6) % 250, 100); news = b.tick(t += 50); }
  assert.equal(news, 'done'); assert.equal(b.share(), 1);
  for (news = ''; !news;) news = b.tick(t += 50); assert.equal(news, 'end');
});
test('stopped early it is partly clean, never dirtier', () => {
  const b = new Bath(1, 20, body, 0, rng(9)); scrub(b, 0.4); const s = b.share(); assert.ok(s > 0.05 && s < 0.8, `${s}`);
  const p = pet({ hygiene: 20 }); p.bathe(s); assert.ok(p.hygiene > 20 && p.hygiene < 85); const h = p.hygiene; p.bathe(0); assert.equal(p.hygiene, h);
  p.poops = 1; p.bathe(1); assert.deepEqual([p.hygiene, p.poops], [100, 1], 'the pile is its own task');
});
