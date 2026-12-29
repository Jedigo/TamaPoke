// Livelier to watch (RULES.lively): items just for fun, friends more often, visitors, the first ball, training by itself
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { RULES } = await import('../js/rules.js');
const { Pet, Player } = await import('../js/pet.js');
const { Game } = await import('../js/game.js');
const { Playground } = await import('../js/play.js');
const { GearLife } = await import('../js/gearlife.js');
const { Visits } = await import('../js/visit.js');
const G = await import('../js/gear.js');
const { rng } = await import('../js/battle.js');
const L = RULES.lively, pl = new Player(), MIN = 60000, now0 = () => Math.floor(Date.now() / 1000);
const lively = (name, f) => test(name, () => { L.on = true; try { return f(); } finally { L.on = false; } });
const pet = (uid, o = {}) => Object.assign(new Pet(pl), { uid, speciesId: 4, ageMinutes: 600, lastSeenEpoch: now0(), fullness: 80, joy: 60, energy: 70, hygiene: 85, sleeping: false }, o);
const r = rng(11), walkable = (x, y) => Math.hypot(x - 233, y - 233) < 180;
const field = { walkable, clearPath: () => true, randomSpot: () => { for (;;) { const q = [60 + r() * 346, 60 + r() * 346]; if (walkable(...q)) return q; } } };
const itemsOf = (ids, s = 3) => ids.map((id, slot) => ({ slot, id, x: 120 + slot * 105, y: 190, s, flip: false, ...G.placeSpots(id, 120 + slot * 105, 190, s, walkable) }));
const state = (p) => JSON.stringify([p.joy, p.energy, p.fullness, p.hygiene, p.train, p.ptFrac, p.xp, p.gearCd]);

test('it is off in the real game', () => { assert.equal(L.on, false); });
lively('about once a minute it uses something for fun, the training pieces too, and nothing comes of it', () => {
  const p = pet(1), a = { x: 233, y: 250 }, life = new GearLife('home', r), items = itemsOf(['bag', 'course', 'cushion']), used = [], before = state(p);
  for (let t = 1; t < 20 * MIN; t += 50) { a.pose = null; for (const e of life.update([p], new Map([[1, a]]), items, field, t, 50, now0() + t / 1000)) if (e.kind === 'start') { assert.ok(e.fun); used.push(e.id); } }
  assert.ok(used.length >= 10 && used.length <= 24, `${used.length} times in 20 minutes`);
  assert.deepEqual([...new Set(used)].sort(), ['bag', 'course', 'cushion']); for (let i = 1; i < used.length; i++) assert.notEqual(used[i], used[i - 1], 'something else each time');
  assert.equal(state(p), before);
});
lively('not with a need, asleep, or in use; and what gives something still does', () => {
  const run = (p, ids, ms = 5 * MIN) => { const a = { x: 233, y: 250 }, life = new GearLife('home', r), out = []; for (let t = 1; t < ms; t += 50) { a.pose = null; out.push(...life.update([p], new Map([[1, a]]), itemsOf(ids), field, t, 50, now0() + t / 1000)); } return out; };
  for (const o of [{ energy: 10 }, { fullness: 10 }, { sleeping: true }]) assert.deepEqual(run(pet(1, o), ['bag']), []);
  const p = pet(1, { joy: 30 }), got = run(p, ['ball'], 60 * MIN).filter((e) => e.kind === 'done' && e.r); assert.ok(got.length >= 1); assert.ok(p.joy > 30);
});
test('switched off nothing is used for fun', () => {
  const p = pet(1), a = { x: 233, y: 250 }, life = new GearLife('home', r);
  for (let t = 1; t < 10 * MIN; t += 50) { a.pose = null; assert.deepEqual(life.update([p], new Map([[1, a]]), itemsOf(['bag', 'course']), field, t, 50, now0()), []); }
});
lively('the player asks while it plays for fun: it does the real thing', () => {
  const p = pet(1, { pt: { on: true, hp: true, atk: true, def: true, spe: true } }), a = { x: 233, y: 250 }, life = new GearLife('home', r), items = itemsOf(['bag']);
  assert.ok(life.start(p, a, items[0], field, now0(), 'fun')); assert.equal(life.suggest(p, a, items[0], field, now0()), ''); assert.equal(life.task(1).by, 'player');
});
lively('friends in the pasture play every few minutes, two pairs at once; joy no sooner than before', () => {
  const pets = [1, 2, 3, 4].map((u) => pet(u, { joy: 10 })), act = new Map(pets.map((p, i) => [p.uid, { x: 130 + i * 60, y: 200 + (i % 2) * 60 }])), pg = new Playground(r); let n = 0, most = 0, paid = 0;
  for (let t = 1; t < 30 * MIN; t += 50) { for (const e of pg.update(pets, act, field, t, 50)) if (e.kind === 'played') { n++; paid += e.counts; } most = Math.max(most, pg.pairs.length); const u = pg.pairs.flatMap((s) => [s.a, s.b]); assert.equal(new Set(u).size, u.length); }
  assert.ok(n >= 12, `${n} times`); assert.equal(most, 2);
  const c = RULES.joy.social; assert.ok(paid <= 6 && paid < n, `${paid} with joy`); for (const p of pets) assert.ok(p.joy <= 10 + c.joy * 3);
});
lively('a visitor comes in, meets the companion, stays, says goodbye and goes; then another one', () => {
  const c = pet(1), a = { x: 233, y: 240 }, pals = [pet(2), pet(3)], at = new Map(), actor = (p) => { if (!at.has(p.uid)) at.set(p.uid, { x: 0, y: 0 }); return at.get(p.uid); }, v = new Visits(r), log = [], t0 = {};
  for (let t = 1; t < 12 * MIN; t += 50) for (const e of v.update(c, a, pals, actor, field, t, 50, true, () => false)) { log.push(e.kind + e.p.uid); t0[log.length] = t; if (e.kind === 'met') { const b = actor(e.p); assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 62); assert.equal(v.fade(), 1); } }
  assert.deepEqual(log.slice(0, 4).map((k) => k.slice(0, -1)), ['come', 'met', 'bye', 'gone']); assert.ok(t0[1] <= L.visit.firstSec[1] * 1000 + 100);
  assert.ok(log.length >= 8); assert.notEqual(log[0], log[4], 'not the same one twice'); assert.equal(v.is(2) || v.is(3), !!v.v);
});
lively('no visit from who is asleep or unwell, nor to one that is; if it falls asleep it goes', () => {
  const a = { x: 233, y: 240 }, actor = () => ({ x: 0, y: 0 }), go = (c, p) => { const v = new Visits(r), out = []; for (let t = 1; t < 3 * MIN; t += 100) out.push(...v.update(c, a, [p], actor, field, t, 100, true, () => false)); return out; };
  for (const [c, p] of [[pet(1), pet(2, { sleeping: true })], [pet(1), pet(2, { fullness: 5 })], [pet(1, { sleeping: true }), pet(2)]]) assert.deepEqual(go(c, p), []);
  const v = new Visits(r), p = pet(2), b = { x: 0, y: 0 }, seen = []; for (let t = 1; t < 2 * MIN; t += 50) { for (const e of v.update(pet(1), a, [p], () => b, field, t, 50, true, () => false)) { seen.push(e.kind); if (e.kind === 'met') p.sleeping = true; } }
  assert.deepEqual(seen.slice(0, 3), ['come', 'met', 'gone']);
});
const open = () => { const g = new Game(); g.load(); return g; };
lively('the first ball: once, in a free place, never in the way', () => {
  localStorage.clear(); const g = open(); assert.equal(g.gear.own.ball, 1); assert.equal(g.gear.home[0], 'ball'); g.gear.own.ball = 0; g.gear.home[0] = null; g.flush(); assert.equal(open().gear.own.ball || 0, 0, 'sold: no new one');
  localStorage.clear(); L.on = false; const h = open(); h.gear.own = { cushion: 8 }; h.gear.home.fill('cushion'); h.gear.yard.fill('cushion'); h.flush(); L.on = true;
  const k = open(); assert.equal(k.gear.own.ball, 1); assert.ok(![...k.gear.home, ...k.gear.yard].includes('ball')); assert.ok(k.gear.home.every((x) => x === 'cushion'));
  localStorage.clear(); L.on = false; assert.equal(open().gear.own.ball || 0, 0);
});
lively('training by itself: on once a piece stands there, but what the player decided stays', () => {
  const all = { on: true, hp: true, atk: true, def: true, spe: true }, mine = { ...G.noPrefs(), on: true, def: true }, gear = G.newGear(), [a, b, c] = [pet(1), pet(2, { pt: { ...mine } }), pet(3, { ptSet: 1 })];
  gear.home[0] = 'cushion'; assert.equal(G.autoOn([a, b, c], gear), false); assert.deepEqual(a.pt, G.noPrefs());
  gear.yard[1] = 'bag'; assert.equal(G.autoOn([a, b, c], gear), true); assert.deepEqual([a.pt, b.pt, c.pt], [all, mine, G.noPrefs()]); assert.equal(G.autoOn([a, b, c], gear), false);
  a.pt = { ...all, on: false }; G.autoOn([a], gear); assert.equal(a.pt.on, false);
  const g = open(), p = g.pets[0]; p.chooseStarter(4); p.hatch(); g.gear.own.bag = 1; g.placeGear('home', 1, 'bag'); assert.equal(g.pets[0].pt.on, true); g.flush(); const q = open().pets[0]; assert.deepEqual([q.pt, q.ptSet], [all, 1]);
});
lively('a session gives twice the points', () => {
  const p = pet(1, { pt: { on: true, hp: true, atk: true, def: true, spe: true } }), s = G.finish(p, 'bag', 'home', now0()); assert.equal(s.share, 2 * RULES.gear.train.home); assert.equal(s.points, 2); assert.ok(Math.abs(p.ptFrac.atk - 0.4) < 1e-9);
  assert.equal(G.finish(pet(2, { pt: p.pt }), 'bag', 'yard', now0()).share, L.train.yard);
});
