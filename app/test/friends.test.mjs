// Best friends (DESIGN.md §15): time together in the pasture, one each, only for show.
import test from 'node:test';
import assert from 'node:assert/strict';
import './env.mjs';
const F = await import('../js/friends.js');
const { RULES } = await import('../js/rules.js');
const { Game } = await import('../js/game.js');
const T = await import('../js/testtools.js');
const N = RULES.friends.needMin, seq = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('time together makes two best friends; playing is faster; one best friend each', () => {
  const p = F.newPals(); F.together(p, [1, 2, 3], N - 60); assert.equal(F.friendOf(p, 1), 0);
  F.played(p, 2, 3); F.played(p, 2, 3); assert.equal(F.friendOf(p, 2), 3); assert.equal(F.friendOf(p, 3), 2);
  F.together(p, [1, 2, 3], 5000); assert.equal(F.friendOf(p, 1), 0, 'the others already have one'); assert.equal(Object.keys(p.best).length, 1);
  F.together(p, [1, 4], N); assert.equal(F.friendOf(p, 1), 4);
  F.keepOnly(p, [1, 2, 3]); assert.equal(F.friendOf(p, 1), 0); assert.equal(F.friendOf(p, 2), 3);
});
test('told once, and only when both are there', () => {
  const p = F.newPals(); F.befriend(p, 5, 2); assert.equal(F.news(p, [5, 9]), null); assert.deepEqual(F.news(p, [5, 2, 9]), [2, 5]); F.told(p, 5, 2); assert.equal(F.news(p, [5, 2]), null);
});
test('a damaged save: only what makes sense stays', () => {
  assert.deepEqual(F.cleanPals(null), F.newPals());
  assert.deepEqual(F.cleanPals({ min: { '1-2': 99999, x: 4, '2-3': -1, '3-4': 'a' }, best: { '1-2': 1, '2-3': false, y: true } }), { min: { '1-2': N }, best: { '1-2': true } });
});
test('in the game: only the pasture counts, also with the app closed; kept in the save; nothing else changes', () => {
  localStorage.clear(); const real = Date.now;
  try {
    let at = 1.8e12; Date.now = () => at;
    const g = new Game(); g.load(); T.everything(g); const [home, a, b] = g.pets.map((p) => p.uid); g.pals = F.newPals(); g.updatePasture(); g.flush();
    at += (N + 5) * 60000; const h = new Game(); h.load();
    assert.equal(F.friendOf(h.pals, a), b); assert.equal(F.friendOf(h.pals, home), 0); assert.deepEqual(F.news(h.pals, [a, b]).sort(), [a, b].sort());
    const i = new Game(); i.load(); assert.equal(F.friendOf(i.pals, a), b);
    T.removePokemon(i, i.pets.find((p) => p.uid === b)); const j = new Game(); j.load(); assert.equal(F.friendOf(j.pals, a), 0);
    const o = JSON.parse(localStorage.getItem('tp.save7')); delete o.pals; localStorage.setItem('tp.save7', JSON.stringify(o)); const k = new Game(); k.load(); assert.equal(k.pets.length, 2, 'a save from before');
  } finally { Date.now = real; }
});
const pets = () => [1, 2].map((uid) => ({ uid, isEgg: () => false, sleeping: false, ceremony: 0, evolving: () => false, eating: () => false }));
const field = (r) => ({ randomSpot: () => [100 + r() * 260, 200 + r() * 140], walkable: () => true, clearPath: () => true });
test('they walk together, nap side by side and show it both at once; anything else ends it', () => {
  for (const kind of ['walk', 'nap', 'share']) {
    const B = new F.Buddies(seq()), act = new Map([[1, { x: 120, y: 300 }], [2, { x: 300, y: 250 }]]), list = pets(), f = field(seq(4)), acts = new Set(), out = []; let far = 0, moved = 0;
    assert.ok(B.start(1, 2, act.get(1), act.get(2), f, kind)); B.next = 1e12;
    for (let now = 1; now < 60000 && B.task; now += 40) {
      const was = act.get(2).x; out.push(...B.update(F.newPals(), list, act, f, now, 40, () => true)); moved += Math.abs(act.get(2).x - was);
      if (B.task && B.task.phase !== 'meet') { far = Math.max(far, Math.hypot(act.get(1).x - act.get(2).x, act.get(1).y - act.get(2).y)); acts.add(act.get(1).pose.act); }
    }
    assert.equal(B.task, null, kind); assert.deepEqual(out.map((e) => e.mind), ['bestie'], kind); assert.ok(far < 80, `${kind}: they stay close (${far})`);
    assert.equal(acts.has('doze'), kind === 'nap'); assert.equal(moved > 50, kind === 'walk', `${kind} ${moved}`);
  }
  const B = new F.Buddies(seq()), act = new Map([[1, { x: 120, y: 300 }], [2, { x: 300, y: 250 }]]), list = pets(); B.start(1, 2, act.get(1), act.get(2), field(seq()), 'nap');
  B.update(F.newPals(), list, act, field(seq()), 100, 40, () => true); list[1].sleeping = true; B.update(F.newPals(), list, act, field(seq()), 140, 40, () => true); assert.equal(B.task, null); assert.equal(act.get(1).pose, null);
});
test('only best friends do it', () => {
  const p = F.newPals(), B = new F.Buddies(seq()), act = new Map([[1, { x: 120, y: 300 }], [2, { x: 300, y: 250 }]]); let n = 0;
  const run = () => { n = 0; for (let now = 1; now < 200000; now += 50) n += B.update(p, pets(), act, field(seq(now)), now, 50, () => true).length; };
  run(); assert.equal(n, 0); F.befriend(p, 1, 2); B.next = 0; run(); assert.ok(n >= 2 && n <= 7, `${n}`);
});
