import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { PowerStrike, MINIGAMES, ratingOf } = await import('../js/minigames.js');
const { RULES } = await import('../js/rules.js');
const { rng } = await import('../js/battle.js');

// plays a whole session; aim(game) says when to tap. Returns the game and its length.
function play(aim, seed = 1) {
  const g = new PowerStrike(rng(seed)); let ms = 0;
  while (!g.done && ms < 120000) { g.update(16); ms += 16; if (g.state === 'aim' && aim(g)) g.tap(); }
  return [g, ms];
}
test('power strike: exact timing is excellent, never tapping is poor', () => {
  const [a, ms] = play((g) => Math.abs(g.pos - g.zone) < 0.02);
  assert.equal(a.rating(), 'excellent'); assert.equal(a.score(), 1);
  assert.ok(ms > 8000 && ms < 20000, `${ms} ms`);
  const [b] = play(() => false); assert.equal(b.rating(), 'poor'); assert.equal(b.results.length, RULES.training.games.atk.strikes);
});
test('power strike: hitting only the green zone is good; mashing is poor', () => {
  const c = RULES.training.games.atk;
  const [g] = play((x) => { const o = Math.abs(x.pos - x.zone); return o > c.perfect + 0.01 && o < c.zone - 0.01; });
  assert.equal(g.rating(), 'good');
  let poor = 0; for (let s = 1; s <= 50; s++) if (play(() => true, s)[0].rating() === 'poor') poor++;
  assert.equal(poor, 50);
});
test('power strike: typical human error (60 ms) usually earns good or better', () => {
  const r = rng(4), n = { poor: 0, good: 0, excellent: 0 };
  for (let s = 1; s <= 300; s++) {
    let late = 0, prev = -1;
    const [g] = play((x) => { if (x.n !== prev) { prev = x.n; late = (r() + r() + r() - 1.5) * 120 / x.sweepMs; } return x.sweep >= x.zone + late; }, s);
    n[g.rating()]++;
  }
  assert.ok(n.poor < 30 && n.excellent > 30, JSON.stringify(n));
  process.stdout.write(`# 60 ms error: ${JSON.stringify(n)}\n`);
});
test('a frozen app pauses the exercise, and taps between strikes do nothing', () => {
  const g = new PowerStrike(rng(2)); g.update(60000); assert.equal(g.state, 'ready');
  assert.equal(g.tap(), null);
  while (g.state !== 'aim') g.update(16);
  g.tap(); assert.equal(g.tap(), null); assert.equal(g.results.length, 1);
});
test('thresholds and every registered game', () => {
  assert.deepEqual([0.39, 0.4, 0.74, 0.75].map((s) => ratingOf(s, RULES.training.games.atk)), ['poor', 'good', 'good', 'excellent']);
  for (const [k, m] of Object.entries(MINIGAMES)) { assert.ok(RULES.training.games[k]); assert.ok(m.make(rng(1)).update); }
});
