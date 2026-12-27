// The PC (DESIGN.md §16): nobody is ever lost, doubled or changed by it
import test from 'node:test';
import assert from 'node:assert/strict';
import './env.mjs';
const { RULES } = await import('../js/rules.js');
const { Game } = await import('../js/game.js');
const F = await import('../js/friends.js');
const T = await import('../js/testtools.js');
const KEY = 'tp.save7', open = () => { const g = new Game(); g.load(); return g; };
const ready = (n = 5) => { localStorage.clear(); const g = open(); T.everything(g); T.fillPc(g, n); return g; };
const all = (g) => [...g.pets, ...g.box].map((p) => p.uid).sort((a, b) => a - b), look = (p) => { const { lastSeenEpoch, ...o } = p.toJSON(); return JSON.stringify(o); };

test('in and out: nothing about it changes, and both lists are in the save', () => {
  const g = ready(0), p = g.pasture[0], was = look(p);
  assert.equal(g.store(p), ''); assert.deepEqual([g.pets.includes(p), g.box.includes(p), g.roomLeft()], [false, true, 2]);
  const h = open(); assert.deepEqual(all(h), all(g)); const q = h.box[0]; assert.equal(look(q), was);
  assert.equal(h.takeOut(q), ''); assert.equal(look(q), was); assert.deepEqual([h.box.length, h.pasture.includes(q)], [0, true]);
});
test('no time passes in the PC, also with the app closed', () => {
  const real = Date.now; try {
    let at = 1.8e12; Date.now = () => at;
    const g = ready(0), p = g.pasture[0]; g.store(p); const was = look(p), age = g.pasture[0].ageMinutes;
    at += 9 * 86400e3; const h = open(), q = h.box[0]; assert.equal(look(q), was); assert.ok(h.pasture[0].ageMinutes > age + 5000);
    h.takeOut(q); at += 1000; h.update(at); assert.equal(look(q), was, 'and nothing to catch up on'); at += 60 * 60000; h.update(at); assert.ok(q.ageMinutes > 50);
    const c = h.companion, x = h.pasture[0]; h.store(x); at += 86400e3; assert.equal(h.swapPc(x, c), ''); const b = look(x); at += 1000; h.update(at); assert.equal(look(x), b, 'the same for a new companion');
  } finally { Date.now = real; }
});
test('who can not go in, and when', () => {
  const g = ready(2), [c, a, b] = g.pets, x = g.box[0];
  assert.equal(g.store(x), 'Not in your team'); assert.equal(g.takeOut(a), 'Not in the PC'); assert.match(g.setCompanion(x), /PC/);
  g.player.nestReadyAt = 0; const egg = g.takeNestEgg(); assert.equal(g.store(egg), 'Eggs stay with you'); assert.equal(g.swapPc(x, egg), 'Eggs stay with you'); assert.equal(g.takeOut(x), 'Your team is full');
  assert.equal(g.store(a), ''); assert.equal(g.store(b), ''); assert.equal(g.store(c), 'One has to stay with you'); assert.equal(g.swapPc(a, c), ''); assert.equal(g.companion, a);
  Object.assign(a, { energy: 90, sleeping: false }); assert.equal(g.startTrip('entrance'), ''); assert.match(g.takeOut(c), /come home/); assert.match(g.swapPc(c, a), /come home/); assert.match(g.store(a), /come home/); g.endTrip();
  a.evolveUntil = Date.now() + 5000; assert.equal(g.swapPc(c, a), 'Busy right now'); a.evolveUntil = 0;
  T.fillPc(g, 99); g.takeOut(c); assert.equal(g.pcRoom(), 1); T.fillPc(g, 9); assert.equal(g.store(c), 'The PC is full'); assert.equal(g.swapPc(g.box[0], c), '', 'a swap always fits');
});
test('the companion goes in: the habitat is empty, or the one it changed places with is the companion', () => {
  const g = ready(1), c = g.companion; g.store(c); assert.deepEqual([g.companion, g.companionUid], [null, 0]); assert.equal(open().companion, null);
  const a = g.pets[0]; g.setCompanion(a); g.swapPc(c, a); assert.equal(g.companion, c); assert.equal(open().companionUid, c.uid);
});
test('two thousand random moves with reloads: always the same ones, each once', () => {
  let g = ready(12), s = 5; const r = (n) => (s = (s * 16807) % 2147483647) % n, uids = all(g);
  for (let i = 0; i < 2000; i++) {
    const p = g.pets[r(g.pets.length)], x = g.box[r(g.box.length)];
    [() => g.store(p), () => g.takeOut(x), () => g.swapPc(x, p), () => g.setCompanion(p)][r(4)]();
    assert.deepEqual(all(g), uids); assert.ok(g.pets.length >= 1 && g.pets.length <= RULES.maxOwned); if (i % 100 === 0) g = open();
  }
});
test('releasing: from the PC for good; the last of the team is followed by one from the PC, never by an egg', () => {
  const g = ready(3), x = g.box[1]; x.release(); assert.equal(g.activeCeremony(), x); assert.equal(g.takeOut(x), 'Not in the PC');
  x.ceremonyUntil = Date.now() - 1; g.update(Date.now()); assert.deepEqual([g.box.length, g.pets.length, g.activeCeremony()], [2, 3, null]); assert.ok(!all(open()).includes(x.uid));
  const next = g.box[0]; for (const p of g.pets) p.finished = true; g.update(Date.now()); assert.deepEqual(g.pets, [next]);
});
test('best friends stay best friends; an egg never repeats a family that rests in the PC', () => {
  const g = ready(0), [, a, b] = g.pets; F.befriend(g.pals, a.uid, b.uid); g.store(a); const real = Date.now; const at = real() + 3600e3; try { Date.now = () => at; g.update(at); } finally { Date.now = real; }
  assert.equal(F.friendOf(g.pals, b.uid), a.uid); assert.equal(F.friendOf(open().pals, b.uid), a.uid); assert.ok(g.ownedSpecies().includes(a.speciesId));
  a.release(); a.ceremonyUntil = Date.now() - 1; g.update(Date.now()); assert.equal(F.friendOf(g.pals, b.uid), 0);
});
test('a save from before the PC, and a damaged one', () => {
  const g = ready(2); let o = JSON.parse(localStorage.getItem(KEY)); delete o.box; localStorage.setItem(KEY, JSON.stringify(o)); assert.deepEqual([open().box, open().pets.length], [[], 3]);
  g.flush(); o = JSON.parse(localStorage.getItem(KEY)); o.box.push(o.pets[1]); localStorage.setItem(KEY, JSON.stringify(o)); assert.deepEqual(all(open()), all(g), 'nobody twice');
  o.box = 'x'; localStorage.setItem(KEY, JSON.stringify(o)); assert.deepEqual(open().box, []);
  o = JSON.parse(JSON.stringify(o)); o.box = [{ ...o.pets[1], uid: 77, speciesId: -1 }]; localStorage.setItem(KEY, JSON.stringify(o)); const h = open(); assert.deepEqual([h.box.length, h.pets.length], [0, 4], 'an egg is with the team');
});
