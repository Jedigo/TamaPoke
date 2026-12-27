import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { v3, oldPet } from './saves.mjs';
const { DEX } = await import('../js/data.js');
const { RULES } = await import('../js/rules.js');
const T = await import('../js/types.js');
const M = await import('../js/moves.js');
const G = await import('../js/growth.js');
const B = await import('../js/battle.js');
const { Pet, Player } = await import('../js/pet.js');
const { Game } = await import('../js/game.js');
const cfg = RULES.battle, NOW = () => Math.floor(Date.now() / 1000);
const pet = (dex, o = {}) => { const p = new Pet(new Player()); p.load({ speciesId: dex, ageMinutes: 500, lastSeenEpoch: NOW(), ...o }); return p; };
const dual = (d) => T.SPECIES_TYPES[d].length === 2, DEXES = Array.from({ length: 151 }, (_, i) => i + 1);
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
// plays simulate() with a fixed list of random numbers, then a neutral one
const script = (list, rest = 0.5) => () => (list.length ? list.shift() : rest);
const load = (save, key = 'tp.save5') => { localStorage.clear(); localStorage.setItem(key, JSON.stringify(save)); const g = new Game(); g.load(); return g; };

// ---- species data
test('canonical types and special stats', () => {
  assert.equal(T.TYPES.length, 18); assert.equal(T.SPECIES_TYPES.length, 152);
  const t = { 1: ['grass', 'poison'], 6: ['fire', 'flying'], 25: ['electric'], 35: ['fairy'], 81: ['electric', 'steel'], 94: ['ghost', 'poison'], 130: ['water', 'flying'], 149: ['dragon', 'flying'] };
  for (const [d, v] of Object.entries(t)) assert.deepEqual(T.SPECIES_TYPES[d], v);
  assert.equal(DEXES.filter(dual).length, 67);
  for (const d of DEXES) for (const x of T.SPECIES_TYPES[d]) assert.ok(T.TYPES.includes(x));
  assert.deepEqual(T.SPECIAL[65], [135, 95]); assert.deepEqual(T.SPECIAL[68], [65, 85]); assert.deepEqual(T.SPECIAL[143], [65, 110]);
});
test('natural strengths: 68 hits harder physically, 65 specially', () => {
  const a = B.makeFighter(68, 50), b = B.makeFighter(65, 50);
  assert.ok(a.atk > a.spa * 1.5 && b.spa > b.atk * 1.5);
});
test('training: four categories feed six attributes, with the same bonus and caps', () => {
  const t = { hp: 10, atk: 50, def: 25, spe: 15 };
  const s = G.combatStats(6, 60, t), base = (k) => G.baseStat(6, k, 60);
  for (const k of G.ATTRS) assert.equal(s[k], Math.round(base(k) * G.trainingMult(t[G.TRAINED_BY[k]])));
  assert.deepEqual([G.TRAINED_BY.spa, G.TRAINED_BY.spd], ['atk', 'def']);
  assert.deepEqual([RULES.training.totalCap, RULES.training.statCap, G.STATS], [100, 50, ['hp', 'atk', 'def', 'spe']]);
  assert.deepEqual(RULES.training.points, { poor: 2, good: 4, excellent: 6 });
});

// ---- the chosen type
test('one type is set by itself, two wait for the player and then stay', () => {
  for (const d of DEXES) { const p = pet(d); assert.equal(p.ctype, dual(d) ? '' : T.SPECIES_TYPES[d][0]); assert.equal(p.needsType(), dual(d)); }
  const p = pet(94), q = pet(94);
  assert.equal(B.whyCantFight(p), 'Choose its type');
  assert.equal(p.chooseType('fire'), false); assert.ok(p.chooseType('poison')); assert.ok(q.chooseType('ghost'));
  assert.deepEqual([p.ctype, q.ctype, B.whyCantFight(p)], ['poison', 'ghost', '']);
  assert.equal(p.chooseType('ghost'), false); assert.equal(p.ctype, 'poison');  // for good
  assert.ok(p.chooseType('ghost', true));                                        // a later item can
  assert.deepEqual([B.fighterFromPet(p).type, B.fighterFromPet(q).type], ['ghost', 'ghost']);
});
test('hatching: the choice is offered once, or not needed', () => {
  const egg = (d) => { const p = new Pet(new Player()); p.eggTarget = d; p.ageMinutes = 1; p.hatch(); return p; };
  assert.deepEqual([egg(1).askType, egg(1).ctype, egg(4).askType, egg(4).ctype], [true, '', false, 'fire']);
});
test('evolution: same types keep the choice, other types ask again, one type is automatic', () => {
  const evo = (d, type) => { const p = pet(d, { lv: 100 }); if (type) p.chooseType(type); p.evolve(); return p; };
  let p = evo(1, 'poison'); assert.deepEqual([p.speciesId, p.ctype, p.askType], [2, 'poison', false]);
  p = evo(1); assert.deepEqual([p.ctype, p.askType], ['', true]);                 // still open
  p = evo(5); assert.deepEqual([p.speciesId, p.ctype, p.askType], [6, '', true]);  // fire -> fire or flying
  p = evo(7); assert.deepEqual([p.ctype, p.askType], ['water', false]);
  p = evo(133); assert.equal(p.ctype, T.SPECIES_TYPES[p.speciesId][0]);
  p = evo(79, 'psychic'); assert.equal(p.ctype, 'psychic');
  // from two types to one (none of the 151 does it, but the rule is there)
  p = pet(6); p.chooseType('flying'); p.speciesId = 4; p.settleType(); assert.equal(p.ctype, 'fire');
});

// ---- effectiveness
test('type matchups: every category, all 324 pairs valid, nothing is immune', () => {
  const x = (a, b) => [B.effectKind(a, b), B.effectMult(a, b)];
  assert.deepEqual(x('water', 'fire'), ['super', 2]); assert.deepEqual(x('normal', 'water'), ['neutral', 1]);
  assert.deepEqual(x('fire', 'water'), ['weak', 0.5]); assert.deepEqual(x('electric', 'ground'), ['immune', 0.5]);
  for (const [a, b] of [['normal', 'ghost'], ['ghost', 'normal'], ['fighting', 'ghost'], ['poison', 'steel'], ['ground', 'flying'], ['psychic', 'dark'], ['dragon', 'fairy']]) assert.equal(B.effectKind(a, b), 'immune');
  const n = { super: 0, neutral: 0, weak: 0, immune: 0 };
  for (const a of T.TYPES) for (const b of T.TYPES) { n[B.effectKind(a, b)]++; assert.ok(B.effectMult(a, b) >= 0.5); }
  assert.deepEqual(n, { super: 51, neutral: 204, weak: 61, immune: 8 });
});
test('same-type bonus: only when the attack has the chosen type', () => {
  const foe = B.makeFighter(143, 20), as = (type) => B.makeFighter(1, 20, G.noTraining(), { type });
  const whip = M.MOVES['vine-whip'], shock = M.MOVES.venoshock;
  near(B.moveForce(whip, as('grass'), foe) / B.moveForce(whip, as('poison'), foe), 1.25);
  near(B.moveForce(shock, as('poison'), foe) / B.moveForce(shock, as('grass'), foe), 1.25);
});
test('physical attacks use Attack and Defense, special ones the special pair', () => {
  const me = { type: 'dragon', atk: 100, def: 1, spa: 40, spd: 1 }, foe = { type: 'normal', atk: 1, def: 50, spa: 1, spd: 80 };
  near(B.moveForce(M.MOVES.tackle, me, foe), 2); near(B.moveForce(M.MOVES['water-gun'], me, foe), 0.5);
  near(B.moveForce(M.MOVES['body-slam'], me, foe), 4);  // charged: twice the power
});

// ---- attacks
test('every move is complete and every species has basic, basic, charged', () => {
  for (const m of Object.values(M.MOVES)) {
    assert.ok(T.TYPES.includes(m.type) && ['physical', 'special'].includes(m.cat) && ['basic', 'charged'].includes(m.kind) && m.fx && m.name, m.id);
    assert.equal(M.movePower(m), m.kind === 'basic' ? 1 : 2); assert.equal(M.moveAcc(m), 1);
  }
  assert.equal(M.MOVESETS.length, 152);
  for (const d of DEXES) {
    const ms = M.MOVESETS[d].map((id) => M.MOVES[id]);
    assert.deepEqual(ms.map((m) => m.kind), ['basic', 'basic', 'charged'], `#${d}`); assert.notEqual(ms[0], ms[1]);
    if (dual(d)) for (const t of T.SPECIES_TYPES[d]) assert.ok(ms.some((m) => m.type === t), `#${d} has no ${t} attack`);
  }
});
test('attacks unlock at levels 1, 5 and 10, for old pets too', () => {
  const n = (lv) => M.movesAt(4, lv).length;
  assert.deepEqual([1, 4, 5, 9, 10, 100].map(n), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual(M.learnedBetween(4, 4, 10).map((m) => m.id), ['ember', 'flame-burst']); assert.deepEqual(M.learnedBetween(4, 10, 50), []);
  assert.equal(B.fighterFromPet(pet(5, { lv: 30 })).moves.length, 3);
  const p = pet(4, { lv: 4, xp: G.xpToNext(4) - 1, energy: 100 }); p.startTraining(); assert.deepEqual(p.finishTraining('atk', 'good').learned, ['EMBER']);
  const q = pet(4, { lv: 9, xp: G.xpToNext(9) - 1 }); assert.deepEqual(B.applyResult(q, true, 3).learned, ['FLAME BURST']);
});
test('the choice of basic attack: 50, 60 or 75%, by what is known before the hit', () => {
  const mv = (type, cat = 'physical', o = {}) => ({ id: type, type, cat, kind: 'basic', ...o });
  const me = { type: 'dragon', atk: 100, spa: 100 }, foe = (type) => ({ type, def: 100, spd: 100 });
  assert.deepEqual(B.basicOdds([mv('normal')], me, foe('water')), [1]);
  assert.deepEqual(B.basicOdds([mv('normal'), mv('poison')], me, foe('water')), [0.5, 0.5]);
  assert.deepEqual(B.basicOdds([mv('normal'), mv('electric')], me, foe('water')), [0.25, 0.75]);             // x2
  assert.deepEqual(B.basicOdds([mv('electric'), mv('fire')], me, foe('water')), [0.75, 0.25]);             // 2 / 0.5
  assert.deepEqual(B.basicOdds([mv('normal'), mv('poison')], { ...me, type: 'poison' }, foe('water')), [0.4, 0.6]);  // same-type bonus
  assert.deepEqual(B.basicOdds([mv('normal'), mv('poison', 'special')], { ...me, spa: 200 }, foe('water')), [0.25, 0.75]);
  assert.deepEqual(B.basicOdds([mv('normal'), mv('poison', 'physical', { acc: 0.7 })], me, foe('water')), [0.75, 0.25]);
  // and the fight really uses them that way
  const a = B.makeFighter(54, 9), b = B.makeFighter(76, 9), odds = B.basicOdds(a.moves, a, b), r = B.rng(4); let n = 0, w = 0;
  for (let i = 0; i < 4000; i++) for (const e of B.simulate(a, b, r).events) if (e.who === 0) { n++; w += e.move === 'water-gun'; }
  assert.ok(odds[1] >= 0.6); near(w / n, odds[1], 0.02);
});

// ---- charged attacks
const tough = (dex, level, o = {}) => ({ ...B.makeFighter(dex, level), hp: 99999, maxHp: 99999, ...o });
test('charge: +20 for a hit, +15 for being hit, whatever the damage; then the charged attack comes next', () => {
  const a = tough(143, 50, { spe: 100 }), b = tough(143, 50, { spe: 100 });
  const s = B.simulate(a, b, () => 0.5), ev = s.events;  // no misses, no critical hits, strict turns
  assert.equal(ev.filter((e) => e.kind === 'dodge').length, 0);
  let c = [0, 0], used = 0;
  for (const e of ev) {
    const i = e.who, j = 1 - i, full = c[i] >= 100, kind = M.MOVES[e.move].kind;
    assert.equal(kind === 'charged', full, 'a full meter always goes first, and only then');
    if (full) { c[i] = 0; used++; } else c[i] = Math.min(100, c[i] + 20);
    c[j] = Math.min(100, c[j] + 15);
    assert.deepEqual(e.charge, c);
  }
  assert.ok(used >= 10); assert.ok(ev.length <= 60);
});
test('a miss charges nobody, and a missed charged attack still empties the meter', () => {
  const a = tough(143, 50, { spe: 100 }), b = tough(143, 50, { spe: 100 });
  // numbers used: form, form, who starts; then per turn: which attack, dodge, crit, swing
  const s = B.simulate(a, b, script([0.5, 0.5, 0.1, 0.1, 0.0]));
  assert.deepEqual([s.events[0].kind, s.events[0].charge], ['dodge', [0, 0]]);
  // always miss when charged: find one in many fights
  let seen = 0; const r = B.rng(8);
  for (let i = 0; i < 200; i++) for (const e of B.simulate(a, b, r).events) if (e.kind === 'dodge' && M.MOVES[e.move].kind === 'charged') { seen++; assert.equal(e.charge[e.who], 0); }
  assert.ok(seen > 20);
});
test('below level 10 there is no meter and no charged attack; each fight starts empty', () => {
  const r = B.rng(6);
  for (let i = 0; i < 200; i++) {
    const s = B.simulate(B.makeFighter(1 + (i % 151), 9), B.makeFighter(50, 12), r);
    for (const e of s.events) { assert.equal(e.charge[0], 0); if (e.who === 0) assert.equal(M.MOVES[e.move].kind, 'basic'); }
    assert.ok(s.events[0].charge[1] <= 20);
  }
});
test('charged attacks matter without deciding everything', () => {
  const finals = DEXES.filter((d) => !DEX[d].evolvesTo && DEX[d].rarity !== 3), any = () => finals[Math.floor(r() * finals.length)];
  const r = B.rng(12); let with1 = 0, all = 0, ch = 0, n = 0, len = 0;
  for (let i = 0; i < 1500; i++) { const s = B.simulate(B.makeFighter(any(), 50), B.makeFighter(any(), 50), r); n++; len += s.events.length; let c = 0; for (const e of s.events) { all += e.dmg; if (M.MOVES[e.move].kind === 'charged') { c++; ch += e.dmg; } } with1 += c > 0; }
  assert.ok(with1 / n > 0.55, `${with1 / n}`); assert.ok(ch / all > 0.15 && ch / all < 0.4, `${ch / all}`); assert.ok(len / n > 7 && len / n < 13, `${len / n}`);
});

// ---- opponents, preview
test('ladder opponents: fixed, known type, same rules, same species as before', () => {
  const was = [63, 50, 120, 147, 43, 93, 93, 46, 90, 17, 147, 88, 108, 61, 70, 106, 135, 77, 105, 134, 125, 45, 107, 80, 6, 87, 142, 127, 141, 146];
  for (let n = 1; n <= cfg.stages; n++) {
    const i = B.stageInfo(n), f = B.wildFighter(n);
    assert.equal(i.dex, was[n - 1]); assert.equal(i.type, f.type); assert.ok(T.SPECIES_TYPES[i.dex].includes(i.type));
    if (dual(i.dex)) assert.ok(cfg.stageTypes[n], `stage ${n} needs a configured type`);
    assert.deepEqual(f.moves, M.movesAt(i.dex, i.level)); assert.deepEqual(B.wildFighter(n), f);
    for (const k of G.ATTRS) assert.ok(f[k] > 0);
  }
});
test('what the preview shows is what the fight does', () => {
  const r = B.rng(31);
  for (let n = 1; n <= 30; n++) {
    const p = pet(6, { lv: 40 }); p.chooseType(n % 2 ? 'fire' : 'flying');
    const me = B.fighterFromPet(p), foe = B.wildFighter(n), m = B.matchup(me, foe);
    for (const e of B.simulate(me, foe, r).events) { const row = (e.who ? m.theirs : m.mine).find((x) => x.move.id === e.move); assert.deepEqual([row.kind, row.mult], [e.eff, B.effectMult(row.move.type, (e.who ? me : foe).type)]); }
  }
});
test('a bad matchup one way is hard, not hopeless; both ways it is close to lost (types count x2 since 2026-12-27)', () => {
  const r = B.rng(3), rate = (a, b) => { let w = 0; for (let i = 0; i < 600; i++) w += B.simulate(a, b, r).winner === 0; return w / 600; };
  // the same fighter against itself; the types of the attacks differ
  const foe = B.makeFighter(134, 50), good = { ...foe, moves: foe.moves.map((m) => ({ ...m, type: 'normal' })) };
  const as = (t) => good.moves.map((m) => ({ ...m, type: t })), one = rate({ ...good, type: 'fighting', moves: as('normal') }, { ...good, type: 'ground', moves: as('psychic') }), both = rate({ ...good, type: 'fighting', moves: as('fire') }, { ...good, moves: as('psychic') });
  assert.ok(one > 0.04 && one < 0.35, `${one}`); assert.ok(both < 0.1, `${both}`);
});

// ---- saves
const v5 = () => ({ v: 5, companion: 1, yard: { food: 10, seen: NOW() }, player: { ...v3().player, lastBondDay: 5 }, pets: [5, 1, 94, 25].map((speciesId, i) => ({ ...oldPet({ uid: i + 1, speciesId, nick: `N${i}`, battleWins: 3 + i }), lv: 30, xp: 12, train: { hp: 1, atk: 30, def: 20, spe: 9 }, stages: [1, 2, i + 3], act: { from: 1, battles: 5, trainings: 2, sec: 9, taps: 4 }, marks: {} })) });
test('old saves: types appear, nothing else changes, and loading again changes nothing', () => {
  const s = v5(), g = load(s);
  assert.deepEqual(g.pets.map((p) => p.ctype), ['fire', '', '', 'electric']);
  for (const [i, p] of g.pets.entries()) for (const k of ['uid', 'speciesId', 'nick', 'lv', 'xp', 'train', 'stages', 'battleWins', 'bond', 'medals', 'ageMinutes', 'act']) assert.deepEqual(p[k], s.pets[i][k], k);
  assert.deepEqual([g.companionUid, g.player.challengeStage, g.player.bestStreak], [1, 12, 6]);
  assert.deepEqual(g.player.news, { kind: 'cap', above: [], next: { kind: 'mart', money: 250, next: { kind: 'combat' } } }); assert.ok(!g.pets.some((p) => p.askType));  // nobody is pushed into choosing
  g.pets[1].chooseType('poison'); g.dismissNews(); g.dismissNews(); g.dismissNews(); g.flush();
  const h = new Game(); h.load();
  assert.deepEqual(h.pets.map((p) => p.ctype), ['fire', 'poison', '', 'electric']); assert.equal(h.player.news, null);
});
test('a much older save gets every message in order, and its backup stays', () => {
  const raw = JSON.stringify(v3()); localStorage.clear(); localStorage.setItem('tp.world', raw);
  const g = new Game(); g.load(); const kinds = []; while (g.player.news) { kinds.push(g.player.news.kind); g.dismissNews(); }
  assert.deepEqual(kinds, ['growth', 'pasture', 'cap', 'mart', 'combat']); assert.equal(localStorage.getItem('tp.world'), raw);
});
test('a new game explains nothing, and a broken type in a save is repaired', () => {
  localStorage.clear(); const g = new Game(); g.load(); assert.equal(g.player.news, null);
  assert.equal(pet(4, { ctype: 'water' }).ctype, 'fire'); assert.equal(pet(1, { ctype: 'water' }).ctype, '');
});
test('offline: the service worker keeps every script of the app', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(new URL('../js', import.meta.url))) assert.ok(sw.includes(`'js/${f}'`), `${f} is missing in sw.js`);
});
