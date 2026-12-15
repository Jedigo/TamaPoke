// The joining scenes (joinfx.js): timing, cues that fire once, skipping, where the two meet.
// Presentation only: the recruitment itself is tested in expedition.test.mjs and the browser.
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Scene, CAPTURE, BEFRIEND, GUEST, GUEST_YES, GUEST_NO, SHAKE_MS, captureTap, meetSpots, wayTo, exitPoint, MEET_GAP, MEET_REACH } = await import('../js/joinfx.js');

test('capture: the approved order, about four seconds to the card, three shakes that never overlap', () => {
  const order = ['dim', 'throw', 'flash', 'pulled', 'land', 'shake1', 'shake2', 'shake3', 'click', 'jingle', 'card'];
  const times = order.map((k) => CAPTURE[k]);
  assert.deepEqual([...times].sort((a, b) => a - b), times);
  assert.ok(CAPTURE.card >= 3600 && CAPTURE.card <= 4400, `${CAPTURE.card} ms`);
  for (const [a, b] of [['shake1', 'shake2'], ['shake2', 'shake3'], ['shake3', 'click']]) assert.ok(CAPTURE[a] + SHAKE_MS <= CAPTURE[b], `${a} ends before ${b}`);
});
test('peaceful joining: about three seconds, distinct marks, the fact shown while they celebrate', () => {
  assert.ok(BEFRIEND.end >= 2600 && BEFRIEND.end <= 3500);
  assert.ok(BEFRIEND.meet < BEFRIEND.together && BEFRIEND.together < BEFRIEND.notice && BEFRIEND.notice < BEFRIEND.leave && BEFRIEND.leave < BEFRIEND.end);
  assert.ok(!('throw' in BEFRIEND) && !('shake1' in BEFRIEND), 'no ball');
  assert.ok(GUEST.ask > GUEST.arrive && GUEST_YES.notice < GUEST_YES.leave && GUEST_YES.end <= 3200 && GUEST_NO.end <= 1600);
});
test('cues fire once each, in order, however the frames fall', () => {
  const s = new Scene(CAPTURE, 1000), got = [];
  for (let now = 1000; now <= 6000; now += 37) got.push(...s.cues(now));
  assert.deepEqual(got, Object.keys(CAPTURE).sort((a, b) => CAPTURE[a] - CAPTURE[b]));
  assert.deepEqual(s.cues(9000), []);
  const big = new Scene(CAPTURE, 0);
  assert.equal(big.cues(10000).length, Object.keys(CAPTURE).length, 'a long pause: all at once, still once');
});
test('tapping a capture: to the click (no shake sounds skipped over), then to the card, then it closes', () => {
  const s = new Scene(CAPTURE, 0);
  s.cues(900);  // dim, throw, flash
  assert.equal(captureTap(s, 1000), true);
  assert.equal(s.at(1000), CAPTURE.click);
  assert.deepEqual(s.cues(1000), ['click'], 'lands on the click; what was jumped over stays quiet');
  assert.equal(captureTap(s, 1100), true);
  assert.equal(s.at(1100), CAPTURE.card);
  assert.deepEqual(s.cues(1100), ['card']);
  assert.equal(captureTap(s, 1200), false, 'on the card a tap closes it');
  // never backwards
  const late = new Scene(CAPTURE, 0);
  assert.equal(late.skip(5000, 'click'), false); assert.equal(late.at(5000), 5000);
  // repeated taps do nothing more than reach the card
  const r = new Scene(CAPTURE, 0); let n = 0;
  while (captureTap(r, 10)) n++;
  assert.equal(n, 2);
});
test('part() and done()', () => {
  const s = new Scene(BEFRIEND, 100);
  assert.equal(s.part(100, 'meet', 'together'), 0);
  assert.equal(s.part(100 + BEFRIEND.together / 2, 'meet', 'together'), 0.5);
  assert.equal(s.part(99999, 'meet', 'together'), 1);
  assert.equal(s.done(100 + BEFRIEND.end - 1), false); assert.equal(s.done(100 + BEFRIEND.end), true);
});
test('where they meet: side by side, a short walk at most, never onto ground one cannot stand on', () => {
  const a = { x: 150, y: 260 }, b = { x: 320, y: 230 };
  const m = meetSpots(a, b);
  assert.ok(m.a.x < m.b.x, 'the companion stays on its side');
  assert.ok(Math.hypot(m.a.x - a.x, m.a.y - a.y) <= MEET_REACH + 0.01 && Math.hypot(m.b.x - b.x, m.b.y - b.y) <= MEET_REACH + 0.01);
  const near = meetSpots({ x: 200, y: 250 }, { x: 240, y: 250 });
  assert.deepEqual(near, { a: { x: 200, y: 250 }, b: { x: 240, y: 250 } }, 'already close: nobody moves');
  const mid = meetSpots({ x: 200, y: 250 }, { x: 290, y: 250 });
  assert.ok(Math.abs(mid.b.x - mid.a.x - MEET_GAP) < 0.01);
  const blocked = meetSpots(a, b, () => false);
  assert.deepEqual(blocked, { a, b }, 'nowhere to go: they stay and turn to each other');
  assert.equal(wayTo({ x: 0, y: 0 }, { x: -10, y: 2 }), 'left'); assert.equal(wayTo({ x: 0, y: 0 }, { x: 1, y: -20 }), 'up');
  assert.equal(wayTo({ x: 0, y: 0 }, { x: 0, y: 0 }, 'right'), 'right');
  assert.ok(exitPoint(100, 200).x < 0 && exitPoint(300, 200).x > 466);
});
