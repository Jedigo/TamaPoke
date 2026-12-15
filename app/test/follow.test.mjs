// Walking speed by species on an expedition (follow.js, option B): the shown companion walks
// the real one's paths at its own pace, is always there before something is found or met,
// and the expedition itself is not touched.
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { v3, oldPet } from './saves.mjs';
const { Follower, followTrek, FOLLOW, pathLength } = await import('../js/follow.js');
const { Game } = await import('../js/game.js');
const { Trek } = await import('../js/trek.js');
const { DEX } = await import('../js/data.js');
const { RULES } = await import('../js/rules.js');
const { profileOf } = await import('../js/motion.js');
const { rng } = await import('../js/battle.js');

test('a follower walks the same points at its own speed and ends where the walk ends', () => {
  const f = new Follower();
  f.snap({ x: 0, y: 0 });
  f.start({}, { x: 0, y: 0 }, [{ x: 100, y: 0 }, { x: 100, y: 50 }]);
  assert.equal(f.left(), 150);
  f.update({ x: 0, y: 0 }, 1000, 20); assert.deepEqual(f.pos, { x: 20, y: 0 });
  for (let i = 0; i < 20; i++) f.update({ x: 100, y: 50 }, 1000, 20);
  assert.deepEqual(f.pos, { x: 100, y: 50 }); assert.equal(f.left(), 0); assert.equal(f.moving, false);
  // a deadline: it goes just fast enough
  f.start({}, { x: 100, y: 50 }, [{ x: 100, y: 150 }]);
  f.update({ x: 100, y: 150 }, 500, 10, 1000); assert.ok(Math.abs(f.pos.y - 100) < 0.01, 'half the way in half the time');
  // far behind: it is put where the real one is
  f.update({ x: 400, y: 400 }, 16, 10); assert.deepEqual(f.pos, { x: 400, y: 400 });
  assert.equal(pathLength({ x: 0, y: 0 }, [{ x: 3, y: 4 }, { x: 3, y: 10 }]), 11);
});

// ten watched minutes: the real expedition with the shown companion following it, 50 ms steps
const NOW = () => Math.floor(Date.now() / 1000);
function run(dex, seed) {
  localStorage.clear();
  localStorage.setItem('tp.save5', JSON.stringify({ v: 5, companion: 1, yard: { food: 40, seen: NOW() }, player: { ...v3().player, lastBondDay: 5, combat: 1 },
    pets: [{ ...oldPet({ uid: 1, nick: 'N' }), xp: 12, train: { hp: 1, atk: 30, def: 20, spe: 9 }, stages: [1, 2, 3], speciesId: dex, lv: 36 }] }));
  const g = new Game(); g.load(); g.dismissNews();
  Object.assign(g.companion, { energy: 100, fullness: 80, joy: 80, hygiene: 90, sleeping: false, ctype: 'normal' });
  g.startTrip('entrance');
  const t = new Trek(rng(seed)), f = new Follower(), c = RULES.explore, epoch = NOW(), sp = profileOf(dex).speed;
  t.enter('entrance');
  const r = { events: [], late: 0, behind: 0, walkMs: 0, walked: 0, real: 0 };
  let was = null;
  for (let ms = 0; ms < 600000; ms += 50) {
    const before = { x: t.a.x, y: t.a.y };
    const ev = t.update(g.world, g.bag, 1e6 + ms, 50, epoch + Math.floor(ms / 1000));
    r.real += Math.hypot(t.a.x - before.x, t.a.y - before.y);
    for (const e of ev) {
      r.events.push(`${ms}:${e.kind}`);
      // something is shown now: the companion on screen must already be there
      if (e.kind !== 'save' && (f.left() > 0.5 || Math.hypot(f.pos.x - before.x, f.pos.y - before.y) > 2)) r.late++;
    }
    const p0 = f.pos ? { ...f.pos } : null;
    followTrek(f, t, c, sp, 50);
    if (p0 && f.moving) { r.walkMs += 50; r.walked += Math.hypot(f.pos.x - p0.x, f.pos.y - p0.y); }
    r.behind = Math.max(r.behind, Math.hypot(f.pos.x - t.a.x, f.pos.y - t.a.y));
    was = t.state;
  }
  return r;
}
test('ten minutes out there: the same events at the same times for every species; the shown one is never late and keeps its own pace', () => {
  // the same second and the same dice for each run (detours around things use Math.random)
  const clock = Date.now, dice = Math.random; Date.now = () => 1.8e12;
  const go = (dex, seed) => { Math.random = rng(seed + 100); return run(dex, seed); };
  let slow, mid, fast;
  try { [slow, mid, fast] = [go(143, 3), go(25, 3), go(19, 3)]; } finally { Date.now = clock; Math.random = dice; }
  assert.ok(slow.events.length > 20);
  assert.deepEqual(slow.events, mid.events, 'Snorlax and Pikachu: the same expedition');
  assert.deepEqual(fast.events, mid.events, 'Rattata and Pikachu: the same expedition');
  for (const [r, name] of [[slow, 'Snorlax'], [mid, 'Pikachu'], [fast, 'Rattata']]) {
    assert.equal(r.late, 0, `${name}: shown somewhere else when something happened`);
    assert.ok(r.behind <= FOLLOW.slack + 15, `${name}: ${r.behind.toFixed(0)} px behind`);
  }
  const pace = (r) => r.walked / (r.walkMs / 1000);
  assert.ok(pace(slow) < RULES.explore.walkSpeed * 0.9, `Snorlax walks slower (${pace(slow).toFixed(1)} px/s)`);
  assert.ok(pace(fast) > RULES.explore.walkSpeed * 1.1, `Rattata walks quicker (${pace(fast).toFixed(1)} px/s)`);
  assert.ok(slow.walkMs > fast.walkMs * 1.3, 'so the slow one spends more of the time walking, less pausing');
  // the same ground covered: it walks the real paths
  for (const r of [slow, fast]) assert.ok(Math.abs(r.walked - r.real) / r.real < 0.05, `${r.walked.toFixed(0)} vs ${r.real.toFixed(0)} px`);
});
test('the expedition code does not know about it', () => {
  const src = readFileSync(new URL('../js/trek.js', import.meta.url), 'utf8');
  assert.ok(!/follow|profileOf|speed\b.*motion/.test(src));
  assert.ok(!readFileSync(new URL('../js/follow.js', import.meta.url), 'utf8').includes('import'), 'follow.js reads nothing from the game');
});
