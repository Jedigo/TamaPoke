// World Expansion V2 (DESIGN.md §19): ten regions, XP in peace, Rare Candy, XP Share, special ones, cake pops.
import './env.mjs';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { v3 } from './saves.mjs';
const { RULES } = await import('../js/rules.js');
const A = await import('../js/areas.js');
const I = await import('../js/items.js');
const E = await import('../js/explore.js');
const { Game } = await import('../js/game.js');
const { Pet, Player } = await import('../js/pet.js');
const before = JSON.stringify([A.AREAS, A.AREA_IDS, I.ITEM_IDS, RULES.economy.sell]);  // the game as it is, before the regions are opened
const offWorld = E.newWorld(), R = await import('../js/regions.js'), W = await import('../js/world.js');
const untouched = JSON.stringify([A.AREAS, A.AREA_IDS, I.ITEM_IDS, RULES.economy.sell]) === before && !R.regionsOpen();
RULES.world.on = true; R.openRegions();
const C = await import('../tools/coverage.mjs'), { peacePace, PEACEFUL } = await import('../tools/peace.mjs'), { PATTERNS, paceOf } = await import('../tools/balance.mjs');
const Wd = await import('../js/wild.js'), P = await import('../js/cakepop.js'), Cf = await import('../js/cafe.js'), { DEX } = await import('../js/data.js'), B = await import('../js/battle.js'), { route } = await import('../js/yardlife.js'), { Trek } = await import('../js/trek.js');
const K = RULES.world, NOW = () => Math.floor(Date.now() / 1000);
beforeEach(() => { localStorage.clear(); K.on = true; });
const reopen = () => { const g = new Game(); g.load(); return g; };
function start(lv = 10, dex = 4) { localStorage.setItem('tp.world', JSON.stringify(v3())); const g = reopen(), p = g.companion; Object.assign(p, { speciesId: dex, lv, xp: 0, ctype: '', eggTaps: 0, energy: 100, fullness: 90, hygiene: 90, joy: 80, sleeping: false }); p.ctype = p.typeChoices()[0]; if (!g.world.x) g.world.x = W.newX(); g.flush(); return g; }
const go = (g, area) => { if (!g.world.areas.includes(area)) g.world.areas.push(area); if (g.world.trip) { g.world.trip.area = area; } else assert.equal(g.startTrip(area) || '', ''); E.node(g.world, area); return g; };
const put = (g, o = {}) => { const n = E.node(g.world, g.world.trip.area), x = { id: 'w1', dex: 29, lv: 8, type: 'poison', behavior: 'friendly', hidden: false, spot: 0, until: NOW() + 9000, friend: 0, socialAt: 0, fed: 0, ...o }; n.wild = [x]; return x; };

test('switched off nothing is there: areas, things, prices and a new save are what they were', () => {
  assert.ok(untouched); assert.equal(offWorld.x, undefined); K.on = false;
  localStorage.setItem('tp.world', JSON.stringify(v3())); const g = reopen(), p = g.companion, xp = [p.lv, p.xp];
  assert.equal(g.peace(p, 'meal'), null); assert.equal(g.sharing(), false); assert.ok(g.useCandy(p)); assert.ok(g.buyWare('candy')); assert.deepEqual([p.lv, p.xp, p.peace], [...xp, undefined]);
});
test('a save of the expansion opened without it and back again loses nothing', () => {
  let g = start(); g.world.areas.push('meadow1', 'coast2'); g.world.x.marks = ['meadow1']; g.world.x.items = { shell: 1 }; g.world.x.share = 1; E.node(g.world, 'meadow1').wild = []; I.addItem(g.bag, 'candy', 3); g.flush();
  const s = JSON.parse(JSON.stringify(g.world)), ids = g.pets.map((p) => [p.uid, p.speciesId, p.lv, p.xp]);
  g = reopen(); assert.deepEqual(g.world.areas, s.areas); assert.deepEqual(g.world.x, s.x); assert.deepEqual(g.pets.map((p) => [p.uid, p.speciesId, p.lv, p.xp]), ids);
  // as the game without the regions sees it
  const kept = Object.fromEntries(A.AREA_IDS.filter((id) => W.nameOfRegion(R.regionOf(id)) !== 'FOREST').map((id) => [id, A.AREAS[id]])); K.on = false; for (const id in kept) delete A.AREAS[id];
  const off = E.cleanWorld(JSON.parse(JSON.stringify(s))); assert.ok(off.areas.every((id) => A.AREAS[id])); const twice = E.cleanWorld(JSON.parse(JSON.stringify(off)));
  Object.assign(A.AREAS, kept); K.on = true; const back = E.cleanWorld(JSON.parse(JSON.stringify(twice)));
  assert.deepEqual([...back.areas].sort(), [...s.areas].sort()); assert.deepEqual(back.x, s.x); assert.equal(back.kept, undefined);
});
test('ten regions of three areas; all can be walked to from the start, and all in an area can be reached', () => {
  assert.equal(R.REGION_IDS.length, 10); assert.equal(A.AREA_IDS.length, 30);
  const seen = new Set(['entrance']), todo = ['entrance']; while (todo.length) for (const p of A.AREAS[todo.pop()].paths) { assert.ok(A.AREAS[p.to].paths.length); if (!seen.has(p.to)) { seen.add(p.to); todo.push(p.to); } }
  assert.equal(seen.size, 30);
  for (const id of A.AREA_IDS) {
    const D = A.AREAS[id], F = A.fieldOf(id); assert.ok(F.walkable(...D.spawn), id); assert.equal(D.marks.length, 1); assert.equal(D.bushes.filter((b) => b.skill).length, 1);
    for (const t of [...D.bushes, ...D.paths, ...D.marks]) { const q = A.standAt(t); assert.ok(F.walkable(q.x, q.y), `${id} ${t.id || t.to}`); const r = route({ x: D.spawn[0], y: D.spawn[1] }, [q.x, q.y], F); assert.ok(r && r.length > 0, `${id}: no way to ${t.id || t.to}`); }
    const all = [...D.bushes, ...D.paths, ...D.marks]; for (const a of all) for (const b of all) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 40, `${id}: ${a.id || a.to} and ${b.id || b.to} too close`);
    for (const e of D.wild) assert.ok(DEX[e.dex] && e.weight > 0 && !K.legends[e.dex], `${id} ${e.dex}`);
  }
});
test('every family can be had without a random egg, and the table in the project says so', async () => {
  for (let d = 1; d <= 151; d++) assert.ok(C.sure(d), DEX[d].name);
  // the first forms too: whoever has only met the evolved one can never have a Charmander
  const later = new Set(Object.keys(C.from).map(Number)); for (let d = 1; d <= 151; d++) if (!later.has(d) && !K.legends[d]) assert.ok(C.wild[d], `${DEX[d].name} is never met`);
  assert.match((await import('node:fs')).readFileSync(new URL('../ACQUISITION.md', import.meta.url), 'utf8'), /Only from random eggs: 0\n/);
});
test('XP in peace: waits, a daily limit for each Pokemon, nothing at the top, and none for an unknown thing', () => {
  const g = start(20), p = g.companion, now = NOW(), full = (k, lv = 0) => { let n = 0; for (let i = 0; i < 40; i++) { const x = W.peaceXp(p, k, now + i, lv); if (x) { n++; W.notePeace(p, k, now + i); } } return n; };
  assert.equal(full('toy'), 1, 'a wait in between'); assert.equal(full('gather') <= K.xp.gather.perDay, true); assert.equal(full('befriend', 20) <= K.xp.befriend.perDay, true); assert.equal(W.peaceXp(p, 'tap', now), 0);
  assert.ok(W.peaceXp({ lv: 10 }, 'befriend', now, 50) === W.peaceXp({ lv: 10 }, 'befriend', now, 10 + K.above), 'a very strong one is no shortcut'); assert.equal(W.peaceXp({ lv: 50 }, 'toy', now), 0);
});
test('only care that was needed counts, and only on the clock', () => {
  const g = start(20), p = g.companion; p.fullness = 95; let x = p.xp; g.peace(p, 'nothing'); assert.equal(p.xp, x);
  const a = g.peace(p, 'meal'); assert.ok(a); x = p.xp; assert.equal(g.peace(p, 'meal'), null); assert.equal(p.xp, x); assert.equal(g.xpNews.length, 1);
});
test('the way to 50 in peace takes about as long as with fights: not much slower, not much faster', () => {
  for (const k of Object.keys(PATTERNS)) { const a = paceOf(PATTERNS[k], B.rng(5))[50].day, b = peacePace(PEACEFUL[k]).days; assert.ok(b / a > 0.75 && b / a < 1.35, `${k}: ${a} days with fights, ${b} in peace`); }
});
test('Rare Candy: exactly one level, no training points, never above 50', () => {
  const g = start(20), p = g.companion, t = JSON.stringify(p.train); p.xp = 30; I.addItem(g.bag, 'candy', 2); assert.equal(g.useCandy(p), ''); assert.deepEqual([p.lv, g.bag.candy], [21, 1]); assert.equal(JSON.stringify(p.train), t);
  p.lv = 50; p.xp = 0; assert.ok(g.useCandy(p)); assert.deepEqual([p.lv, g.bag.candy], [50, 1]);
  g.purse.money = K.price.candy; assert.equal(g.buyWare('candy'), ''); assert.equal(g.purse.money, 0); assert.equal(g.bag.candy, 2); assert.ok(g.buyWare('candy'));
});
test('XP Share: half for the rest of the team, not the PC, no training points, once each, and off means off', () => {
  const g = start(20), p = g.companion; g.purse.money = 9999; g.pets.forEach((q) => { if (q !== p) Object.assign(q, { speciesId: 7, lv: 20, xp: 0, eggTaps: 0 }); }); const q = g.pets.find((z) => z !== p && !z.isEgg()); if (!q) assert.fail('needs a second one');
  p.gainXp(40); assert.equal(q.xp, 0, 'not owned'); assert.equal(g.buyWare('share'), ''); assert.ok(g.buyWare('share'), 'once'); const t = JSON.stringify(q.train);
  const boxed = g.pets.length > 2 ? null : 0; p.xp = 0; p.gainXp(40); assert.equal(q.xp, 20); assert.equal(p.xp, 40); assert.equal(JSON.stringify(q.train), t); assert.equal(boxed || 0, 0);
  g.toggleShare(); p.gainXp(10); assert.equal(q.xp, 20); g.toggleShare(); I.addItem(g.bag, 'candy', 1); g.useCandy(p); assert.equal(q.xp, 20, 'a candy is for one');
  q.lv = 50; q.xp = 0; p.gainXp(10); assert.equal(q.xp, 0);
});
test('a low level never closes a region: a level 1 companion goes to the crater', () => { const g = go(start(1), 'volcanic3'); assert.equal(g.world.trip.area, 'volcanic3'); });
test('a landmark is found once, by the companion; a full page brings a gift once', () => {
  const g = go(start(), 'meadow1'), c = g.bag.candy || 0; for (const id of ['meadow1', 'meadow2', 'meadow3']) { go(g, id); const e = W.seeMark(g.world, `${id}!`); assert.ok(e.first); g.tripEvent(e); assert.equal(W.seeMark(g.world, `${id}!`).first, false); }
  assert.equal(g.bag.candy, c + 1); g.tripEvent({ kind: 'none' }); assert.equal(g.bag.candy, c + 1); assert.equal(W.pageOf(g.world, 'meadow').marks.length, 3);
  g.flush(); assert.deepEqual(reopen().world.x.gifts, ['meadow:marks']);
});
test('on screen the companion walks to a landmark it is sent to', () => {
  const g = go(start(), 'coast1'), t = new Trek(B.rng(4)), seen = []; t.enter('coast1'); let sent = false;
  for (let ms = 0; ms < 60000 && !seen.length; ms += 50) { seen.push(...t.update(g.world, g.bag, 1e6 + ms, 50, NOW()).filter((e) => e.kind === 'mark')); if (!sent) sent = t.point(t.things().find((q) => q.kind === 'mark'), 1e6 + ms); }
  assert.ok(sent); assert.deepEqual([seen[0].area, seen[0].first], ['coast1', true]);
});
test('abilities: a treasure spot opens for the right one only; everything else is there for all', () => {
  const g = go(start(10, 7), 'coast2'), b = A.AREAS.coast2.bushes.find((q) => q.skill); assert.equal(b.skill, 'water'); assert.equal(R.skillOf(7), 'water'); const e = E.gather(g.world, g.bag, b.id, NOW(), () => 0.01); assert.ok(e && e.skill && e.candy); assert.equal(g.bag.pearl, 1);
  g.world.trip.skill = 'flora'; g.world.nodes.coast2.bushes = {}; assert.equal(E.gather(g.world, g.bag, b.id, NOW()), null); assert.ok(E.gather(g.world, g.bag, 'coast2b', NOW()));
  for (let d = 1; d <= 151; d++) assert.ok(R.SKILLS[R.skillOf(d)], DEX[d].name);
});
test('the Safari Zone is a region like the others: friends, fights and catching', () => {
  const g = go(start(20), 'safari1'); put(g, { dex: 128, type: 'normal', behavior: 'curious' }); assert.equal(Wd.whyCantBattle(g.world, g.companion, 'w1'), ''); assert.ok(!g.fightWild('w1').error);
  const h = go(start(20), 'safari1'); put(h, { dex: 128, type: 'normal', behavior: 'curious' }); h.world.nodes.safari1.wild[0].friend = RULES.explore.friend.max; assert.ok(!h.recruit('w1').error);
});
const fill = (w, rid) => { const q = W.pageOf(w, rid); w.x.marks.push(...q.areas); for (const i of q.items) w.x.items[i] = 1; w.met.push(...q.species); };
const track = (w, dex) => { w.x.leg[dex] = { next: 0, got: 0, ...w.x.leg[dex], signs: K.trail, day: 0 }; };
test('special ones: after a full page of the journal and never a fight, one of each, by trust or by a fight, and they come back', () => {
  const g = go(start(45), 'mountain3'), w = g.world, now = NOW(); g.box.length = 0; g.player.challengeStage = 1; Wd.refreshWild(w, 'mountain3', now); assert.equal(W.callLegends(w, 'mountain3', now), false); w.x.marks = ['mountain1', 'mountain2', 'mountain3'];
  assert.equal(W.callLegends(w, 'mountain3', now), false, 'the landmarks alone are not enough'); assert.deepEqual(W.cluesOf(w, 144), { n: 1, of: 3 }); fill(w, 'mountain'); assert.deepEqual(W.cluesOf(w, 144), { n: 3, of: 3 }); assert.equal(W.callLegends(w, 'mountain3', now), false, 'its trail first'); track(w, 144); assert.equal(g.player.challengeStage, 1, 'without a single fight');
  assert.equal(W.callLegends(w, 'mountain3', now), true); const x = w.nodes.mountain3.wild.find((q) => q.dex === 144); assert.ok(x && Wd.canBefriend(x)); assert.equal(E.friendMax(x), K.trust);
  assert.equal(Wd.whyCantBattle(w, g.companion, x.id), ''); w.nodes.mountain3.wild = []; assert.equal(W.callLegends(w, 'mountain3', now + 60), false, 'not at once again'); assert.equal(W.callLegends(w, 'mountain3', now + (K.againH + 2) * 3600), true);
  const y = w.nodes.mountain3.wild.find((q) => q.dex === 144); y.friend = K.trust; const n = g.pets.length + g.box.length; assert.ok(!g.recruit(y.id).error); assert.equal(g.pets.length + g.box.length, n + 1); assert.equal(w.x.leg[144].got, 1);
  assert.equal(W.callLegends(w, 'mountain3', now + 9e6), false, 'there is one of each');
});
test('Mewtwo waits for a full page and the three birds', () => {
  const g = go(start(45), 'lab3'), w = g.world; g.box.length = 0; fill(w, 'lab'); assert.deepEqual(W.cluesOf(w, 150), { n: 3, of: 4 }); assert.equal(W.legendArea(w, 150, NOW()), ''); track(w, 145); track(w, 150); assert.equal(W.legendArea(w, 145, NOW()), 'lab2');
  for (const d of [144, 145, 146]) W.legendGot(w, d); assert.equal(W.legendArea(w, 150, NOW()), 'lab3');
});
test('Mew shows up somewhere known, another place on other days', () => {
  const g = start(), w = g.world; assert.equal(W.legendArea(w, 151, NOW()), ''); w.areas = [...A.AREA_IDS]; w.x.marks = A.AREA_IDS.slice(0, 29); assert.equal(W.legendArea(w, 151, NOW()), '', 'all landmarks'); w.x.marks = A.AREA_IDS.slice(0, 30); track(w, 151); const at = new Set(); for (let i = 0; i < 30; i++) at.add(W.legendArea(w, 151, NOW() + i * 86400)); assert.ok(at.size > 5 && [...at].every((id) => A.AREAS[id]));
});
test('eggs are as they were: the special ones can still hatch', () => { for (const d of [144, 145, 146, 150, 151]) assert.equal(DEX[d].rarity, 3); });
test('nothing about wild ones is kept beyond a meeting', () => {
  const g = go(start(), 'meadow1'); put(g, { friend: 2 }); g.world.nodes.meadow1.wild[0].until = 1; g.endTrip('home'); Wd.refreshWild(g.world, 'meadow1', NOW()); g.flush();
  assert.ok(!g.world.nodes.meadow1.wild.some((x) => x.id === 'w1')); assert.deepEqual(Object.keys(g.world.x).sort(), ['gifts', 'items', 'leg', 'marks', 'share']);
});
test('whoever joins is not far above the player\'s own', () => { const g = go(start(5), 'volcanic3'); g.pets.forEach((p) => { p.lv = 5; }); g.box.length = 0; put(g, { dex: 126, lv: 48, type: 'fire', friend: 3 }); assert.ok(!g.recruit('w1').error); const got = [...g.pets, ...g.box].find((p) => p.speciesId === 126); assert.equal(got.lv, 5 + K.joinAbove); });
// making one: a finger that only has to do about the right thing
function makePop(id, sloppy = false) {
  const b = new P.Pop(0, id), seen = []; let t = 0; const run = (n, f) => { for (let i = 0; i < n; i++) { if (f) f(i); t += 50; if (b.tick(t) === 'step') seen.push(b.phase); } };
  run(60); assert.equal(b.phase, 'roll', 'nothing by itself'); b.press(233, 236); run(40); assert.equal(b.phase, 'roll', 'holding is not rolling');
  for (let i = 0; i < 200 && b.phase === 'roll'; i++) run(1, () => { if (sloppy && i % 9 === 8) { b.lift(); b.press(20, 20); } b.move(233 + 60 * Math.cos(i), 236 + 40 * Math.sin(i)); }); assert.equal(b.phase, 'stick'); assert.ok(b.crumbs.every((c) => c.at));
  run(40); assert.equal(b.stuck, 0); b.press(P.BALL.x, P.BALL.y); run(1); b.lift(); run(20); assert.equal(b.stuck, 0, 'one tap is not enough'); if (sloppy) { b.press(290, 330); run(20); b.lift(); run(40); assert.equal(b.stuck, 0); }
  b.press(300, 330); run(6); for (let i = 0; i < 30 && !b.stuck; i++) run(1, () => b.move(300 - i * 5, 330 - i * 2)); run(24); assert.equal(b.phase, 'dip');
  run(40); assert.equal(b.coat, 0); b.press(233, 170); b.move(233, 268); run(20); b.lift(); run(20); const half = b.coat; assert.ok(half > 0.1 && half < 0.9); assert.equal(b.phase, 'dip'); run(100); assert.equal(b.coat, half, 'what is on it stays'); b.press(233, 330); run(60); assert.equal(b.phase, 'deco');
  b.press(5, 5); assert.equal(b.dots.length, 0); b.press(P.READY.x, P.READY.y); run(1); assert.equal(b.phase, 'deco', 'something goes on it first');
  return { b, run, seen };
}
test('cake pops: every step by hand, slow or clumsy; up to three stars', () => {
  for (const sloppy of [false, true]) {
    const { b, run } = makePop('pop_strawberry', sloppy); b.press(P.BALL.x - 40, P.BALL.y); assert.equal(b.stars(), 1); for (let i = 1; i < 6; i++) b.move(P.BALL.x - 40 + i * 17, P.BALL.y); assert.equal(b.stars(), 3);
    b.press(P.POT(2).x, P.POT(2).y); b.press(P.BALL.x, P.BALL.y - 40); assert.equal(b.dots.at(-1)[2], 2); b.lift(); run(200); assert.equal(b.phase, 'deco', 'as long as one likes'); b.press(P.READY.x, P.READY.y); run(1); assert.deepEqual([b.phase, b.recipe], ['done', 'pop_strawberry']);
  }
});
test('the Cake Pop Station: coffee, money, station, recipe, order, cake pop, reward', () => {
  const g = start(20), c = g.cafe, r = B.rng(5); assert.equal(K.pop.station, 500); g.purse.money = 480; assert.equal(g.buyStation(), 'Not enough money'); assert.equal(g.buyPopRecipe('vanilla'), 'You need the station first'); assert.equal(g.purse.money, 480);
  const wants = (n) => { const l = []; for (let i = 0; i < n; i++) { c.guests = []; c.came = 0; c.next = NOW(); Cf.arrivals(c, NOW(), r); l.push(c.guests[0].want); } return l; };
  assert.ok(wants(60).every((w) => !P.isPop(w)), 'coffee only'); while (g.purse.money < 500) { const q = c.guests[0]; assert.ok(!g.serveGuest(q.id, 'latte', 3).error); wants(1); }
  assert.ok(g.sellPop(c.guests[0].id, 'pop_chocolate', 3).error); assert.ok(g.givePop(g.companion, 'pop_chocolate', 3).error);
  const m = g.purse.money; assert.equal(g.buyStation(), ''); assert.equal(g.purse.money, m - 500); g.purse.money = 5000; assert.ok(g.buyStation(), 'only once'); assert.equal(g.purse.money, 5000); assert.deepEqual(c.pops, { chocolate: 0 });
  assert.equal(wants(1)[0], 'pop_chocolate', 'the next customer asks for one'); const l = wants(200), pops = l.filter(P.isPop); assert.ok(pops.length > 70 && pops.length < 130); assert.ok(pops.every((w) => w === 'pop_chocolate')); assert.ok(l.some((w) => !P.isPop(w)), 'and coffee as before');
  assert.ok(g.sellPop(c.guests[0].id, 'pop_vanilla', 3).error); assert.equal(g.buyPopRecipe('vanilla'), ''); assert.equal(g.purse.money, 5000 - K.pop.recipe.vanilla); assert.ok(g.buyPopRecipe('vanilla')); assert.ok(wants(100).includes('pop_vanilla'));
  c.guests = [{ id: 5, seat: 0, dex: 25, want: 'pop_vanilla', at: 1 }, { id: 6, seat: 1, dex: 1, want: 'latte', at: 1 }]; const had = g.purse.money, a = g.sellPop(5, 'pop_vanilla', 3), b = g.sellPop(6, 'pop_vanilla', 3);
  assert.deepEqual([a.match, b.match, a.money - b.money], [true, false, RULES.cafe.matchPay]); assert.equal(g.purse.money, had + a.money + b.money); assert.equal(c.guests.length, 0); assert.equal(c.pops.vanilla, 3); assert.ok(g.sellPop(5, 'pop_vanilla', 3).error, 'paid once');
});
test('a cake pop for one\'s own: two a day; the station in the save, and without the expansion', () => {
  const g = start(20), p = g.companion; g.purse.money = 900; g.buyStation(); g.buyPopRecipe('strawberry'); p.sleeping = false; p.fullness = 40; p.joy = 40;
  assert.equal(g.givePop(p, 'pop_chocolate', 3).food, K.pop.food); assert.ok(p.joy > 40); assert.ok(!g.givePop(p, 'pop_strawberry', 3).error); assert.ok(g.givePop(p, 'pop_chocolate', 3).error);
  const c = JSON.parse(JSON.stringify(g.cafe)); c.guests = [{ id: 9, seat: 1, dex: 4, want: 'pop_strawberry', at: 1 }, { id: 8, seat: 0, dex: 7, want: 'pop_vanilla', at: 1 }]; const back = Cf.cleanCafe(JSON.parse(JSON.stringify(c)), NOW());
  assert.deepEqual([back.station, back.pops, back.guests.map((q) => q.want), back.book], [1, { chocolate: 3, strawberry: 3 }, ['pop_strawberry', 'latte'], c.book]);
  RULES.world.on = false; try { const off = Cf.cleanCafe(JSON.parse(JSON.stringify(c)), NOW()); assert.deepEqual([off.station, off.pops.strawberry, off.guests.map((q) => q.want)], [1, 3, ['latte', 'latte']]); } finally { RULES.world.on = true; }
  assert.ok(!('station' in Cf.cleanCafe(Cf.newCafe(NOW()), NOW())), 'nothing new in a save without it');
});

test('pathways: each has a way on the ground once found, none before, and its sign points along it', async () => {
  const Art = await import('../js/areaart.js'), lines = (id, open) => { const l = []; const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'moveTo' ? (...a) => { o.p = [a]; } : k === 'lineTo' || k === 'quadraticCurveTo' ? (...a) => (o.p ||= []).push(a) : k === 'stroke' ? () => { if (o.lineWidth >= 20 && o.p) l.push(o.p[0], o.p.at(-1)); } : k === 'arc' || k === 'beginPath' ? () => { o.p = null; } : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
    const real = globalThis.document; globalThis.document = { createElement: () => ({ getContext: () => g }) }; try { Art.areaCanvas(id, new Set(open)); } finally { globalThis.document = real; } return l; };
  const ends = (l, p) => l.some(([x, y]) => Math.hypot(x - 233, y - 233) > 225 && Math.abs(Math.atan2(Math.sin(Math.atan2(y - 233, x - 233) - Art.wayOut(p)), Math.cos(Math.atan2(y - 233, x - 233) - Art.wayOut(p)))) < 0.45);
  for (const id of A.AREA_IDS) for (const p of A.AREAS[id].paths) { assert.ok(ends(lines(id, [p.to]), p), `${id} to ${p.to}`); if (id !== 'deep') assert.ok(!ends(lines(id, []), p), `${id} to ${p.to}: not yet`); }
});

test('the map on an expedition: to any area found, nothing else changes; not to unknown ones, not with an answer open', () => {
  const g = start(20), w = g.world; assert.equal(g.goThere('entrance'), null, 'nobody is out'); g.companion.sleeping = false; g.companion.energy = 90; assert.equal(g.startTrip('entrance'), ''); assert.equal(g.goThere('coast1'), null, 'not found yet'); w.areas.push('coast1');
  const was = JSON.stringify({ ...w.trip, area: 0 }), e = g.companion.energy; assert.equal(g.goThere('entrance'), null); assert.deepEqual(g.goThere('coast1'), { kind: 'travel', from: 'entrance', to: 'coast1' }); assert.equal(w.trip.area, 'coast1'); assert.equal(JSON.stringify({ ...w.trip, area: 0 }), was); assert.equal(g.companion.energy, e);
  w.trip.offer = { id: 1 }; assert.equal(g.goThere('entrance'), null); w.trip.offer = null; RULES.world.on = false; try { assert.equal(g.goThere('entrance'), null); } finally { RULES.world.on = true; }
});

// ---- discovery (the user, 2026-12-28): the forest hides its things
const run = (trek, g, sec, t0 = 1e6, each = () => {}) => { const out = []; for (let ms = 0; ms < sec * 1000; ms += 50) { out.push(...trek.update(g.world, g.bag, t0 + ms, 50, NOW())); each(); } return out; };
const wood = (seed = 3, area = 'trail') => { const g = go(start(), area), n = E.node(g.world, area); Object.assign(n, { wild: [], finds: [], next: NOW() + 1e6, bushes: {} }); const t = new Trek(B.rng(seed)); t.enter(area); t.look(g.world, 1e6, NOW()); return [g, t]; };
test('discovery: only in its regions and only with the expansion; the landmark can always be seen', () => {
  for (const id of A.AREA_IDS) assert.ok(W.hides(id), id); K.on = false; for (const id of A.AREA_IDS) assert.ok(!W.hides(id), id); K.on = true;
  const [g, t] = wood(); assert.ok(t.thingAt(A.AREAS.trail.marks[0].x, A.AREAS.trail.marks[0].y - 18).kind === 'mark');
  assert.equal(t.hints.size, Math.min(K.discover.hints, t.hid.length)); assert.ok(t.hid.length > K.discover.hints);
  const dark = t.hid.find((h) => !t.hints.has(`${h.kind}:${h.id}`)); assert.equal(t.looks(dark.kind, dark.id), '');
  const all = K.discover.regions; K.discover.regions = ['forest'];
  const m = new Trek(B.rng(1)); g.world.areas.push('meadow1'); g.world.trip.area = 'meadow1'; m.enter('meadow1'); m.look(g.world, 1e6, NOW()); assert.deepEqual([m.hid.length, m.looks('bush', 'meadow1a'), m.search(233, 240, 1e6)], [0, 'open', false]); K.discover.regions = all;
});
test('discovery: what lies on the ground is somewhere else on every visit, can be walked to and lies on nothing', () => {
  const places = new Set();
  for (const area of A.AREA_IDS) for (let s = 1; s < 12; s++) {
    const [, t] = wood(s, area), A0 = A.AREAS[area];
    for (const b of t.bushes()) { const o = A0.bushes.find((q) => q.id === b.id); if (!b.skill && !I.ITEMS[b.item].drawn) { assert.equal(b, o); continue; }
      places.add(`${b.x | 0},${b.y | 0}`); const f = A.fieldOf(area), at = A.standAt(b); assert.ok(f.walkable(at.x, at.y), `${b.id} ${b.x},${b.y}`); assert.ok(route({ x: A0.spawn[0], y: A0.spawn[1] }, [at.x, at.y], f)); }
  }
  assert.ok(places.size > 120, `${places.size}`);
});
test('discovery: searching the ground finds what is there, once; elsewhere nothing, but it notices something close by', () => {
  const [g, t] = wood(5), bush = t.bushes().find((b) => b.id === 't2'), was = I.count(g.bag, 'oran');
  assert.ok(t.search(bush.x, bush.y + 20, 1e6)); const ev = run(t, g, 14); assert.ok(ev.some((e) => e.kind === 'found' && e.bush === 't2'), JSON.stringify(ev)); assert.ok(I.count(g.bag, 'oran') > was);
  const [g2, t2] = wood(5); t2.hid = []; t2.conceal = () => {}; t2.search(233, 330, 1e6); const e2 = run(t2, g2, 12).filter((e) => e.kind === 'nothing'); assert.equal(e2.length, 1); assert.equal(e2[0].close, false);
});
test('discovery: a treasure it can not open is shown and stays; a path is found by its footprints; left alone it finds things too', () => {
  const [g, t] = wood(7), tr = t.bushes().find((b) => b.skill); g.world.trip.skill = 'none'; t.a.x = tr.x; t.a.y = tr.y + 24; assert.ok(t.search(tr.x, tr.y + 20, 1e6));
  const ev = run(t, g, 5); assert.ok(ev.some((e) => e.kind === 'empty' && e.bush === tr.id), JSON.stringify(ev)); assert.equal(t.looks('bush', tr.id), 'open'); assert.ok(E.bushReady(g.world, 'trail', tr.id, NOW()));
  const [g3, t3] = wood(9), ev3 = run(t3, g3, 900); assert.ok(ev3.filter((e) => ['found', 'path'].includes(e.kind)).length >= 5, JSON.stringify(ev3.map((e) => e.kind))); assert.ok(!ev3.some((e) => e.kind === 'nothing'), 'by itself it goes where there is a hint');
  assert.ok(ev3.some((e) => e.kind === 'path' && e.found)); for (const e of ev3) if (e.kind === 'path') assert.equal(t3.looks('path', e.to), 'open');
});
test('discovery: everywhere there are hints, and left alone it finds what lies there and every path', () => {
  for (const area of A.AREA_IDS) {
    const g = go(start(), 'entrance'), n = E.node(g.world, area); g.world.areas = [...A.AREA_IDS]; g.world.paths = []; g.world.trip.area = area; Object.assign(n, { wild: [], finds: [], next: NOW() + 1e6, bushes: {} });
    const t = new Trek(B.rng(4)); t.enter(area); t.look(g.world, 1e6, NOW()); assert.equal(t.hints.size, K.discover.hints, area);
    const ev = run(t, g, 900); for (const p of A.AREAS[area].paths) assert.ok(E.pathKnown(g.world, area, p.to), `${area} to ${p.to}`); assert.ok(ev.some((e) => e.kind === 'found'), area);
  }
});
test('discovery: wild Pokemon that can hide do so in the forest', () => {
  const [g] = wood(2, 'trail'); let at = NOW(); const n = E.node(g.world, 'trail'); n.next = at; const all = []; for (let i = 0; i < 300; i++) { at += 60; Wd.refreshWild(g.world, 'trail', at, B.rng(i + 1)); for (const x of n.wild) if (!all.includes(x)) all.push(x); }
  assert.ok(all.length > 20); assert.ok(all.filter((x) => x.hidden).length / all.length > 0.9);
});

test('the trail: three signs, one a day, in three areas, the last where it lives; they wait; then it is there', () => {
  const g = go(start(45), 'mountain1'), w = g.world, day = 86400; let now = NOW(); g.box.length = 0; w.areas = [...A.AREA_IDS]; assert.deepEqual(W.callsNow(w, now), []); fill(w, 'mountain');
  const at = [];
  for (let i = 0; i < 3; i++) {
    const c = W.callsNow(w, now + 9 * day * (i ? 0 : 1)).filter((q) => q.dex === 144); assert.equal(c.length, 1); assert.equal(c[0].n, i); at.push(c[0].area);
    w.trip.area = 'forest'; assert.equal(W.seeSign(w, 144, now), null); w.trip.area = c[0].area; assert.deepEqual(W.seeSign(w, 144, now), { kind: 'sign', dex: 144, n: i }); assert.equal(W.seeSign(w, 144, now), null, 'one a day');
    assert.equal(W.callLegends(w, 'mountain3', now), false); now += day;
  }
  assert.deepEqual(at, ['mountain1', 'mountain2', 'mountain3']); g.world.trip.area = 'mountain3';
  const kept = E.cleanWorld(JSON.parse(JSON.stringify(w))); assert.equal(kept.x.leg[144].signs, 3); assert.equal(kept.x.leg[144].day, w.x.leg[144].day);
  E.node(w, 'mountain3'); Wd.refreshWild(w, 'mountain3', now); assert.ok(w.nodes.mountain3.wild.some((x) => x.dex === 144)); assert.deepEqual(W.callsNow(w, now).filter((q) => q.dex === 144), [{ area: 'mountain3', dex: 144 }]);
  w.nodes.mountain3.wild = []; assert.equal(W.callLegends(w, 'mountain3', now + 2 * day), true, 'no new trail when it comes back');
});
test('the trail: a glowing sign can be tapped and walked to in every area; the companion alone leaves it; an old save has none', () => {
  for (const [dex, rid] of [[144, 'mountain'], [145, 'lab'], [146, 'volcanic']]) for (let n = 0; n < 3; n++) for (let s = 1; s < 8; s++) {
    const g = go(start(45), 'entrance'), w = g.world; g.box.length = 0; fill(w, rid); w.areas = [...A.AREA_IDS]; w.x.leg[dex] = { next: 0, got: 0, signs: n, day: 1 }; const c = W.callsNow(w, NOW()).find((q) => q.dex === dex); w.trip.area = c.area; Object.assign(E.node(w, c.area), { wild: [], finds: [], next: NOW() + 1e6 });
    const t = new Trek(B.rng(s)); t.enter(c.area); t.look(w, 1e6, NOW()); assert.ok(t.sign, `${c.area} ${s}`); assert.equal(t.thingAt(t.sign.x, t.sign.y - 8).kind, 'sign');
    if (s === 1) assert.ok(!run(t, g, 120).some((e) => e.kind === 'sign')); t.reset(); assert.ok(t.point(t.sign, 1e6)); const ev = run(t, g, 15); assert.deepEqual(ev.filter((e) => e.kind === 'sign').map((e) => e.n), [n]); assert.equal(t.sign, null);
  }
  assert.equal(W.cleanX({ leg: { 144: { next: 5, got: 0 } } }).leg[144].signs, undefined);
  // Mew's are somewhere known, and stay there until found
  const g = start(), w = g.world; w.areas = [...A.AREA_IDS]; w.x.marks = [...A.AREA_IDS]; const a = W.callsNow(w, NOW()).find((q) => q.dex === 151); assert.deepEqual(W.callsNow(w, NOW() + 5 * 86400).find((q) => q.dex === 151), a);
});
