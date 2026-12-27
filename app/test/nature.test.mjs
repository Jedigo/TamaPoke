// Personalities (DESIGN.md §14): random, for life, found out by caring, only for show.
import test from 'node:test';
import assert from 'node:assert/strict';
import './env.mjs';
const { NATURES, NATURE_IDS, randomNature, learn, discoverable, warm, mindOf, movesLike, knownNature, Habits } = await import('../js/nature.js');
const { EXPR } = await import('../js/express.js');
const { RULES } = await import('../js/rules.js');
const { Game } = await import('../js/game.js');
const { Pet, Player } = await import('../js/pet.js');
const { profileOf } = await import('../js/motion.js');

const pet = (nature, o = {}) => { const p = new Pet(new Player()); p.joinWild(25, 5); return Object.assign(p, { uid: 1, nature, bond: 0 }, o); };

test('every personality is as likely as the others, and complete', () => {
  assert.equal(NATURE_IDS.length, 6);
  assert.deepEqual(NATURE_IDS.map((_, i) => randomNature(() => (i + 0.5) / 6)), NATURE_IDS);
  for (const n of Object.values(NATURES)) assert.ok(n.word && n.line && n.col && EXPR[n.mind] && !EXPR[n.mind].need, n.word);
});
test('kept in the save and through evolving; one without it, or a broken one, gets one', () => {
  localStorage.clear();
  const game = new Game(); game.load(); game.starterPet().chooseStarter(25);
  const p = game.pets[0]; Object.assign(p, { nature: 'shy', natCare: 3, natAt: 77, lv: 40 }); game.flush();
  const again = new Game(); again.load();
  assert.deepEqual([again.pets[0].nature, again.pets[0].natCare, again.pets[0].natKnown], ['shy', 3, false]);
  again.pets[0].evolve(); assert.equal(again.pets[0].nature, 'shy');
  const key = 'tp.save7', o = JSON.parse(localStorage.getItem(key));
  delete o.pets[0].nature; delete o.pets[0].natCare; delete o.pets[0].natKnown; localStorage.setItem(key, JSON.stringify(o));
  const old = new Game(); old.load(); const got = old.pets[0].nature;
  assert.ok(NATURES[got]); assert.equal(old.pets[0].natKnown, false); assert.equal(old.pets[0].lv, 40);
  const more = new Game(); more.load(); assert.equal(more.pets[0].nature, got, 'it stays the one it got');
  o.pets[0].nature = 'constructor'; localStorage.setItem(key, JSON.stringify(o));
  const odd = new Game(); odd.load(); assert.ok(NATURE_IDS.includes(odd.pets[0].nature));
});
test('found out by caring, at most one step every so often', () => {
  const p = pet('brave'), gap = RULES.nature.gapMin * 60; let t = 1e9;
  for (let i = 0; i < 50; i++) learn(p, t + i);
  assert.equal(p.natCare, 1);
  for (let i = 1; i < RULES.nature.cares; i++) { assert.ok(!discoverable(p)); learn(p, t += gap); }
  assert.ok(discoverable(p)); assert.equal(knownNature(p), null);
  p.natKnown = true; assert.ok(!discoverable(p)); assert.equal(knownNature(p).word, 'BRAVE');
  const q = pet('shy', { natCare: 1, natAt: 2e9 }); learn(q, 1e9); assert.equal(q.natCare, 2, 'a clock set back does not stop it');
  const c = pet('playful'); c.caress(); assert.equal(c.natCare, 1, 'petting is care');
});
test('a shy one warms up', () => {
  const p = pet('shy'); assert.ok(!warm(p)); assert.equal(mindOf(p), 'bashful');
  p.bond = RULES.nature.warmBond; assert.ok(warm(p)); assert.equal(mindOf(p), 'peek', 'still shy, never like a cuddly one');
});
test('it changes the stroll, not the species', () => {
  const G = profileOf(25), was = JSON.stringify(G), m = movesLike(G, pet('sleepy'));
  assert.ok(m.speed < G.speed && m.pause > G.pause && m.hop === G.hop); assert.equal(JSON.stringify(G), was);
});

const seq = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const world = (r) => ({ randomSpot: () => [100 + r() * 260, 220 + r() * 130], walkable: () => true, clearPath: () => true });
const items = [{ id: 'ball', slot: 0, x: 150, y: 300, spots: [{ x: 120, y: 300, face: 'right' }] }, { id: 'cushion', slot: 1, x: 300, y: 300, spots: [{ x: 270, y: 300, face: 'right' }] }, { id: 'bag', slot: 2, x: 230, y: 250, spots: [{ x: 200, y: 250, face: 'right' }] }];
function live(p, here, ms, H = new Habits(seq())) {
  const r = seq(3), a = { x: 233, y: 280 }, minds = new Set(), acts = new Set(), field = world(r); let x = 0, n = 0;
  for (let now = 1; now < ms; now += 40) {
    a.pose = null;
    for (const e of H.update([p], new Map([[1, a]]), field, here, now, 40, () => true)) { minds.add(e.mind); n++; }
    if (a.pose) acts.add(a.pose.act); x = Math.max(x, Math.abs(a.x - 233));
  }
  return { minds: [...minds], acts, n, a };
}
test('each does its own thing by itself, and gets nothing for it', () => {
  const want = { playful: 'happy', sleepy: 'doze', hungry: 'investigate', cuddly: 'happy', shy: 'stand', brave: 'strike' };
  for (const id of NATURE_IDS) for (const list of [items, []]) {
    const p = pet(id), was = JSON.stringify(p.toJSON());
    const r = live(p, { items: list, taken: () => false, feeder: list.length ? [[180, 260]] : [], feederX: 220 }, 300000);
    assert.deepEqual(r.minds, [NATURES[id].mind], id); assert.ok(r.acts.has(want[id]), `${id}: ${[...r.acts]}`);
    assert.ok(r.n >= 4 && r.n <= 15, `${id}: ${r.n} times in 5 minutes`);
    assert.equal(JSON.stringify(p.toJSON()), was, `${id}: nothing about it changed`);
  }
});
test('a piece somebody uses, a need, sleep or anything else going on comes first', () => {
  const here = { items, taken: () => false, feeder: [], feederX: 0 }, H = new Habits(seq()), a = { x: 233, y: 280 }, p = pet('brave'), f = world(seq(3));
  assert.ok(H.start(p, a, f, [], here)); assert.equal(H.tasks.get(1).slot, 2);
  H.update([p], new Map([[1, a]]), f, { ...here, taken: () => true }, 1000, 40, () => true); assert.ok(!H.busy(1));
  H.start(p, a, f, [], here); H.update([p], new Map([[1, a]]), f, here, 1000, 40, () => false); assert.ok(!H.busy(1));
  H.start(p, a, f, [], here); p.sleeping = true; H.update([p], new Map([[1, a]]), f, here, 1000, 40, () => true); assert.ok(!H.busy(1));
  assert.equal(live(pet('brave', { fullness: 10 }), here, 120000).n, 0, 'hungry: it has no time for that');
});
test('a touch on the ground: cuddly comes, shy steps back and later only comes closer, the others do not mind', () => {
  const go = (p, x = 200) => { const H = new Habits(seq()), a = { x: 233, y: 280 }; const did = H.touched(p, a, x, 300, world(seq(5)), []), t = H.tasks.get(1); return did ? Math.hypot(t.path[0].x - x, t.path[0].y - 300) : -1; };
  assert.ok(go(pet('cuddly')) < 40); assert.ok(go(pet('shy')) > 90); for (const x of [130, 200, 330]) { const d = go(pet('shy', { bond: 60 }), x); assert.ok(d > 50 && d < 120, `it stops at a distance: ${d}`); }
  for (const id of ['playful', 'sleepy', 'hungry', 'brave']) assert.equal(go(pet(id)), -1);
});
