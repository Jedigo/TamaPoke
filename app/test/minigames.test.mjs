import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { PowerStrike, ObstacleCourse, GuardPractice, Endurance, MINIGAMES, ratingOf } = await import('../js/minigames.js');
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

// generic player: act(game) is asked every 16 ms
const run = (g, act) => { let ms = 0; while (!g.done && ms < 120000) { g.update(16); ms += 16; if (g.state !== 'ready') act(g); } return ms; };
const many = (make, act) => { const n = { poor: 0, good: 0, excellent: 0 }; for (let s = 1; s <= 200; s++) { const g = make(s); run(g, act(s)); n[g.rating()]++; } return n; };
const say = (name, n) => process.stdout.write(`# ${name}: ${JSON.stringify(n)}\n`);
const inTime = (ms) => assert.ok(ms > 9000 && ms < 21000, `${ms} ms`);

test('obstacle course: good timing clears everything, idling and mashing do not', () => {
  const lead = (g) => { const h = g.hurdles.find((q) => !q.over); return h && h.x / g.speed < 310 && h.x > 0; };  // take off 310 ms before
  for (let s = 1; s <= 100; s++) { const g = new ObstacleCourse(rng(s)); inTime(run(g, (q) => { if (lead(q)) q.tap(); })); assert.equal(g.score(), 1, `seed ${s}`); }
  const idle = many((s) => new ObstacleCourse(rng(s)), () => () => {}); assert.equal(idle.poor, 200);
  const mash = many((s) => new ObstacleCourse(rng(s)), () => (g) => g.tap()); say('obstacle mashing', mash); assert.ok(mash.excellent === 0 && mash.poor > 140);
  const human = many((s) => new ObstacleCourse(rng(s)), (s) => { const r = rng(s + 999); let w = 310, i = -1; return (g) => { const k = g.hurdles.findIndex((q) => !q.over); if (k !== i) { i = k; w = 310 + (r() + r() + r() - 1.5) * 240; } const h = g.hurdles[k]; if (h && h.x > -5 && h.x / g.speed < w && h.x / g.speed > w - 60) g.tap(); }; });
  say('obstacle 120 ms error', human); assert.ok(human.poor < 40 && human.excellent > 20);
});
test('guard practice: right side at the right time; one side, idling or mashing fails', () => {
  const D = { left: [-50, 0], right: [50, 0], top: [0, -50] };
  const next = (g) => g.balls.find((b) => !b.result);
  for (let s = 1; s <= 100; s++) { const g = new GuardPractice(rng(s)); inTime(run(g, (q) => { const b = next(q); if (b && (1 - q.progress(b)) * b.fly < 180) q.tap(...D[b.side]); })); assert.equal(g.score(), 1, `seed ${s}`); }
  const one = many((s) => new GuardPractice(rng(s)), () => (g) => g.tap(-50, 0)); say('guard one side mashing', one); assert.ok(one.excellent === 0 && one.poor > 190);
  assert.equal(many((s) => new GuardPractice(rng(s)), () => () => {}).poor, 200);
  const human = many((s) => new GuardPractice(rng(s)), (s) => { const r = rng(s + 50); let w = 190, cur = null; return (g) => { const b = next(g); if (b !== cur) { cur = b; w = 190 + (r() + r() + r() - 1.5) * 300; } if (b && (1 - g.progress(b)) * b.fly < w) g.tap(...D[b.side]); }; });
  say('guard 150 ms error', human); assert.ok(human.poor < 60 && human.excellent > 20);
});
test('endurance: steady rhythm wins, fast tapping scores nothing', () => {
  const g = new Endurance(); let i = 0;
  inTime(run(g, (q) => { const b = q.beats.filter((x) => !x.count)[i]; if (b && q.t >= b.at) { q.tap(); i++; } })); assert.equal(g.score(), 1);
  const mash = new Endurance(); run(mash, (q) => { if (Math.floor(q.t / 150) !== Math.floor((q.t - 16) / 150)) q.tap(); }); assert.equal(mash.rating(), 'poor'); assert.equal(mash.score(), 0);
  const none = new Endurance(); run(none, () => {}); assert.equal(none.score(), 0);
  const human = many(() => new Endurance(), (s) => { const r = rng(s); let k = 0, off = 0; return (q) => { const b = q.beats.filter((x) => !x.count)[k]; if (b && q.t >= b.at + off) { q.tap(); k++; off = (r() + r() + r() - 1.5) * 160; } }; });
  say('endurance 80 ms error', human); assert.ok(human.poor < 20 && human.excellent > 40);
});
test('every game starts with a ready moment and pauses when the app freezes', () => {
  for (const [k, m] of Object.entries(MINIGAMES)) { const g = m.make(rng(1)); g.update(600000); assert.equal(g.state, 'ready', k); assert.ok(!g.done); g.tap(0, 0); assert.equal(g.score(), 0); }
});
