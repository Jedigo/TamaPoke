// The cafe (DESIGN.md §12): customers, recipes, pay, drinks for one's own, making a drink.
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Game } = await import('../js/game.js');
const { Pet, Player } = await import('../js/pet.js');
const { RULES } = await import('../js/rules.js');
const { rng } = await import('../js/battle.js');
const K = await import('../js/cafe.js');
const { Brew, CUP, grade } = await import('../js/brew.js');
const C = RULES.cafe, noon = Math.floor(new Date(2026, 11, 26, 12).getTime() / 1000), epoch = () => Math.floor(Date.now() / 1000);
const pet = (o = {}) => Object.assign(new Pet(new Player()), { uid: 1, speciesId: 4, ageMinutes: 600, lastSeenEpoch: epoch(), fullness: 80, joy: 50, energy: 40, hygiene: 90, sleeping: false }, o);

test('customers: one at once, then every 20 to 40 minutes, three at most; they wait', () => {
  const c = K.newCafe(noon), r = rng(3); K.arrivals(c, noon, r);
  assert.equal(c.guests.length, 1); K.arrivals(c, noon + 19 * 60, r); assert.equal(c.guests.length, 1);
  K.arrivals(c, noon + 80 * 60, r); assert.equal(c.guests.length, 3); const who = JSON.stringify(c.guests);
  K.arrivals(c, noon + 9 * 3600, r); assert.equal(JSON.stringify(c.guests), who, 'nobody leaves, nobody more');
  assert.deepEqual(c.guests.map((q) => q.seat).sort(), [0, 1, 2]);
  for (const q of c.guests) assert.ok(K.BASICS.includes(q.want) && K.GUESTS.includes(q.dex));
  assert.ok(K.GUESTS.length > 50 && !K.GUESTS.includes(150) && !K.GUESTS.includes(5));
  K.serve(c, { money: 0 }, {}, c.guests[0].id, 'latte', 1, noon + 9 * 3600, r); assert.equal(K.arrivals(c, noon + 9 * 3600 + 60, r).length, 0, 'not the next one at once');
});
test('ten customers a day at most, again the next day', () => {
  const c = K.newCafe(noon - 12 * 3600), r = rng(8), purse = { money: 0 }; let n = 0;
  const day = (from) => { let k = 0; for (let m = 0; m < 1439; m++) { K.arrivals(c, from + m * 60, r); while (c.guests.length) { K.serve(c, purse, {}, c.guests[0].id, 'espresso', 3, from + m * 60, r); k++; } } return k; };
  assert.equal(day(noon - 12 * 3600), 10); n = purse.money; assert.ok(n >= 120 && n <= 150, `${n} a day`); assert.equal(day(noon + 12 * 3600), 10);
});
test('pay: 8 to 23, more for stars, berries and what it asked for; the berry is used once', () => {
  assert.equal(K.payFor('espresso', 1, false), 8); assert.equal(K.payFor('coldbrew', 3, true), 23);
  const c = K.newCafe(noon), purse = { money: 5 }, bag = { oran: 1 }; K.arrivals(c, noon, rng(2)); const id = c.guests[0].id;
  assert.equal(K.whyNot(c, bag, 'mocha'), 'Not discovered yet'); assert.deepEqual(K.canTry(c, bag), ['oran']);
  assert.ok(K.serve(c, purse, {}, id, 'mocha', 2, noon).error); assert.deepEqual([purse.money, c.guests.length], [5, 1], 'all or nothing');
  const r = K.serve(c, purse, bag, id, 'mocha', 2, noon);
  assert.deepEqual([r.fresh, r.match, r.money, purse.money, bag.oran || 0, c.book.mocha], [true, false, 14, 19, 0, 2]);
  assert.ok(K.serve(c, purse, bag, id, 'latte', 2, noon).error, 'only once'); assert.deepEqual(K.canTry(c, { oran: 3 }), []);
  assert.equal(K.whyNot(c, {}, 'mocha'), 'You need the berry'); assert.equal(K.withBerry('pecha'), 'pecha');
});
test('own Pokemon: 15 to 25 energy, two a day; the favorite gives joy and is remembered', () => {
  const c = K.newCafe(noon), p = pet(), fav = K.favoriteOf(4), other = K.BASICS.find((x) => x !== fav), bag = { oran: 5, sitrus: 5, pecha: 5 };
  const a = K.drink(c, p, bag, other, 1, noon); assert.deepEqual([a.energy, a.loved, p.energy, p.joy, K.drinksLeft(p, noon)], [15, false, 55, 50, 1]);
  const b = K.drink(c, p, bag, fav, 3, noon); assert.deepEqual([b.energy, b.loved, p.energy, p.joy, c.fav[4]], [25, true, 80, 60, 1]);
  assert.equal(K.drink(c, p, bag, other, 3, noon).error, 'Enough coffee for today'); assert.equal(p.energy, 80); assert.equal(K.drinksLeft(p, noon + 86400), 2);
  assert.equal(K.whyNoDrink(pet({ sleeping: true }), noon), 'It is sleeping'); assert.equal(K.whyNoDrink(pet({ away: true }), noon), 'It is exploring');
  const n = {}; for (let d = 1; d <= 151; d++) n[K.favoriteOf(d)] = (n[K.favoriteOf(d)] || 0) + 1; assert.ok(Object.keys(n).length === 6 && Math.min(...Object.values(n)) > 15);
});
test('saves: a save without a cafe gets one; everything is kept; damage is repaired', () => {
  localStorage.clear(); const g = new Game(); g.load(); assert.equal(g.cafe.guests.length, 0); g.cafe.next = epoch(); g.pets[0].speciesId = 4; g.pets[0].starterPick = false; g.update(0); assert.equal(g.cafe.guests.length, 1);
  g.cafe.book.mocha = 3; const q = { ...g.cafe.guests[0] }, m = g.purse.money; const h = new Game(); g.flush(); h.load(); assert.deepEqual(h.cafe.guests, [q]); assert.equal(h.cafe.book.mocha, 3);
  const r = h.serveGuest(q.id, 'latte', 3); assert.ok(r.money > 0); const k = new Game(); k.load(); assert.equal(k.purse.money, m + r.money, 'written at once'); assert.equal(k.cafe.guests.length, 0);
  const o = JSON.parse(localStorage.getItem('tp.save7')); delete o.cafe; localStorage.setItem('tp.save7', JSON.stringify(o)); const l = new Game(); l.load(); assert.deepEqual(Object.keys(l.cafe.book), K.BASICS); assert.equal(l.purse.money, m + r.money);
  const bad = K.cleanCafe({ guests: [{ seat: 9, dex: 4, want: 'latte' }, { seat: 1, dex: 999, want: 'latte' }, { id: 4, seat: 1, dex: 10, want: 'latte', at: 5 }, { id: 5, seat: 1, dex: 11, want: 'latte' }], book: { latte: 9, x: 1 }, next: 9e12 }, noon);
  assert.deepEqual([bad.guests.length, bad.book.latte, bad.book.x], [1, 3, undefined]); assert.ok(bad.next <= noon + 2400);
});
const turn = (b, n) => { b.press(303, 236); for (let i = 1; i <= n * 24; i++) b.move(233 + 70 * Math.cos(i * Math.PI / 12), 236 + 70 * Math.sin(i * Math.PI / 12)); };
test('making a drink: every step, three stars when it is done well, one is the least', () => {
  let t = 0; const run = (b, ms) => { let e = ''; for (let i = 0; i < ms / 20 && !e; i++) e = b.tick(t += 20); return e; };
  const good = new Brew('latte', 0); run(good, 60000); assert.equal(good.phase, 'grind', 'no timer');
  turn(good, 1); assert.ok(good.grind > 0.3 && good.grind < 0.4); turn(good, 2.1); assert.equal(run(good, 40), 'step'); assert.equal(good.phase, 'shot');
  good.press(233, 300); run(good, 100); good.lift(t); assert.deepEqual([good.phase, good.shot], ['shot', 0], 'a slip of the finger is no shot');
  good.press(233, 300); run(good, C.shotMs * 0.6); good.lift(t); assert.deepEqual([good.phase, good.marks.shot], ['milk', 1]);
  good.press(233, 200); let y = 200; while (good.milk < 0.5) good.move(233, (y = y === 200 ? 260 : 200)); good.lift(t); assert.deepEqual([good.phase, good.marks.milk], ['pour', 1]);
  good.press(CUP.x, CUP.y); assert.equal(run(good, 5000), 'done'); assert.equal(good.stars(), 3);
  const bad = new Brew('espresso', t); turn(bad, 3.1); run(bad, 40); bad.press(1, 1); run(bad, 9000); assert.equal(bad.phase, 'pour', 'no milk in this one; a full cup ends by itself'); bad.lift(t);
  bad.press(5, 5); assert.equal(run(bad, 5000), 'done'); assert.equal(bad.stars(), 1);
  assert.deepEqual([0.5, 0.65, 0.9].map((v) => grade(v, [0.42, 0.58])), [1, 0.5, 0]);
});
test('the room: they walk in, sit, drink, walk out', () => {
  const f = new K.Floor(), q = { id: 1, seat: 1, dex: 10, want: 'latte', at: 0 }; let t = 0; f.step(0); f.sync([q], () => false);
  const a = f.list.get(1); assert.equal(a.phase, 'in'); for (let i = 0; i < 400; i++) f.step(t += 33); assert.deepEqual([a.phase, a.x, a.way], ['sit', K.TABLES[1].x, 'down']);
  f.served(1, 'latte', t); f.sync([], () => true); assert.ok(f.list.has(1)); for (let i = 0; i < 500; i++) f.step(t += 33); assert.equal(f.list.size, 0);
  f.sync([q], () => true); assert.equal(f.list.get(1).phase, 'sit');
});
