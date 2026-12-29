// Turning the device on after it was off (js/morning.js)
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { RULES } = await import('../js/rules.js');
const M = await import('../js/morning.js');
const C = await import('../js/cafe.js');
const store = (o = {}) => ({ o, getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = String(v); } });
const at = (d, h, m = 0) => Math.floor(new Date(2026, 11, d, h, m).getTime() / 1000);
const device = () => { const d = { cold: true, set: 0, clock(t) { d.set = t; } }; return d; };

test('off and on again: the next morning, once there was enough play', () => {
  const s = store(), d = device();
  assert.equal(M.wakeUp(d, s, at(28, 20)), true); assert.equal(d.set, at(29, RULES.morning.hour), 'the first time at once');
  d.set = 0; assert.equal(M.wakeUp(d, s, at(29, 8)), false, 'off and on: nothing new'); assert.equal(d.set, 0);
  for (let i = 0; i < 100; i++) M.playedMinute(s, false);
  assert.equal(M.wakeUp(d, s, at(29, 9)), false, 'left lying there is not play');
  for (let i = 0; i < RULES.morning.playMin - 1; i++) M.playedMinute(s, true);
  assert.equal(M.wakeUp(d, s, at(29, 9)), false); M.playedMinute(s, true);
  assert.equal(M.wakeUp(d, s, at(29, 9)), true); assert.equal(d.set, at(30, RULES.morning.hour));
});
test('always another day, also shortly after midnight and at the end of a year; never backwards', () => {
  for (const t of [at(28, 0, 11), at(28, 7), at(28, 23, 59), at(31, 12)]) { const n = M.nextMorning(t); assert.ok(n > t); assert.equal(C.dayOf(n), C.dayOf(t) + 1); }
});
test('a web page, a restart or a new program: the clock is left alone', () => {
  const s = store(), d = device(); d.cold = false;
  assert.equal(M.wakeUp(undefined, s, at(28, 20)), false); assert.equal(M.wakeUp(d, s, at(28, 20)), false); assert.equal(d.set, 0); assert.deepEqual(s.o, {});
});
test('the cafe is full again and its day is a new one', () => {
  const now = at(28, 20), c = C.newCafe(now); C.arrivals(c, now); c.guests = []; c.came = RULES.cafe.perDay;
  C.arrivals(c, now + 3600); assert.equal(c.guests.length, 0, 'that was all for today');
  const d = device(); M.wakeUp(d, store(), now + 3600); C.arrivals(c, d.set); assert.equal(c.guests.length, RULES.cafe.seats);
});
test('nonsense in the save does no harm', () => { for (const v of ['x', '-5', '999', '']) { const n = M.played(store({ 'tp.played': v })); assert.ok(n >= 0 && n <= RULES.morning.playMin); } });
