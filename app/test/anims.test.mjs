// Animations assigned by hand: every native animation is there for every species, who decides
// (species, all species, fallback, Idle), playback, and the configuration's file.
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ACTIVITIES, activity, cleanConfig, emptyConfig, newEntry, resolve, placeOf, shiftAt, strip, frameOf, Play, VERSION } from '../js/anims.js';
import { NativeSet } from '../js/native.js';
import { Hands, whatOf } from '../js/hands.js';
import { MEANINGS } from '../js/motion.js';
import { GEAR_IDS } from '../js/gear.js';
import { tiltOf } from '../js/gearlife.js';

const mons = new URL('../mons/', import.meta.url);
const pack = (dex, s = '') => new NativeSet(new Uint8Array(readFileSync(new URL(`n${s}${String(dex).padStart(3, '0')}.bin`, mons))));
const index = JSON.parse(readFileSync(new URL('native.json', mons)));
const cfg = (global = {}, species = {}) => cleanConfig({ ...emptyConfig(), global, species });
const one = (anim, o = {}) => ({ anims: [newEntry({ anim, ...o })], pick: 'random' });

test('all 151, normal and shiny: every animation has its picture, its times and its directions', () => {
  const PNG = [0x89, 0x50, 0x4e, 0x47];
  for (let dex = 1; dex <= 151; dex++) for (const s of ['', 's']) {
    const m = pack(dex, s);
    assert.deepEqual([m.dex, m.shiny], [dex, !!s]);
    for (const n of ['Idle', 'Walk', 'Attack', 'Hop', 'Charge', 'Rotate', 'Swing', 'Double', 'Sleep', 'Hurt']) assert.ok(m.has(n), `${dex}${s} ${n}`);
    for (const a of m.list) {
      const b = m.png(a.name), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      assert.deepEqual([...b.subarray(0, 4)], PNG);
      assert.ok(v.getUint32(16) >= a.w * a.ticks.length, `${dex}${s} ${a.name}: frames`); assert.equal(v.getUint32(20), a.h * a.dirs, `${dex}${s} ${a.name}: directions`);
      assert.ok(a.ticks.length > 0 && a.ticks.every((t) => t >= 0)); assert.match(a.src, new RegExp(`^sprite/${String(dex).padStart(4, '0')}/`));
      if (a.of) assert.ok(m.has(a.of));
    }
    if (!s) assert.deepEqual(index[dex], Object.fromEntries(m.list.map((a) => [a.name, a.dirs])));
  }
});
test('the seven sample species have collections of their own', () => {
  const names = [25, 9, 6, 143, 12, 92, 95].map((d) => Object.keys(index[d]));
  assert.ok(names.every((n) => n.length >= 10)); assert.ok(names[0].includes('Shock') && !names[6].includes('Shock')); assert.ok(names[1].includes('Withdraw') && !names[4].includes('Withdraw'));
  assert.ok(new Set(names.map((n) => n.join())).size >= 6);
});
test('the registry: what the brief asks for, each once, with everything it points to', () => {
  assert.equal(new Set(ACTIVITIES.map((a) => a.id)).size, ACTIVITIES.length); assert.equal(ACTIVITIES.length, 16 + 10 + 9 + 7);
  for (const a of ACTIVITIES) { if (a.like) assert.ok(activity(a.like)); if (a.meaning && a.meaning !== 'right') assert.ok(MEANINGS.includes(a.meaning), a.id); }
  for (const id of GEAR_IDS) assert.ok(activity(`gear.${id}`));
  for (const m of [...MEANINGS.filter((x) => x !== 'strike'), 'left', 'up']) assert.ok(activity(whatOf({ act: m })), m);
});
test('who decides: species, then all species, then the written fallback, then Idle; never anything else', () => {
  const has = (...n) => (x) => ['Idle', 'Walk', 'Hop', ...n].includes(x), pick = (r) => r && [r.level, r.entries[0].anim];
  assert.equal(resolve(cfg(), 25, 'celebrate', has()), null, 'nothing assigned: the game chooses as before');
  const g = { celebrate: one('Pose') }, c = cfg(g, { 25: { celebrate: one('Dance') } });
  assert.deepEqual(pick(resolve(c, 25, 'celebrate', has('Pose', 'Dance'))), ['species', 'Dance']);
  assert.deepEqual(pick(resolve(c, 6, 'celebrate', has('Pose', 'Dance'))), ['global', 'Pose']);
  const miss = resolve(c, 25, 'celebrate', has('Pose'));
  assert.deepEqual(pick(miss), ['global', 'Pose']); assert.deepEqual(miss.missing, [{ level: 'species', anim: 'Dance', activity: 'celebrate' }]);
  assert.deepEqual(pick(resolve(c, 25, 'celebrate', has())), ['idle', 'Idle'], 'it can hop, but nobody said so');
  assert.equal(resolve(c, 25, 'celebrate', has()).missing.length, 2);
  const f = cfg({ celebrate: { ...one('Pose'), fallback: ['Twirl', 'Rotate'] } });
  assert.deepEqual(pick(resolve(f, 95, 'celebrate', has('Rotate'))), ['fallback', 'Rotate']); assert.deepEqual(pick(resolve(f, 95, 'celebrate', has())), ['idle', 'Idle']);
  // activities that are like another one
  assert.deepEqual(pick(resolve(c, 6, 'fight.win', has('Pose'))), ['fallback', 'Pose']); assert.equal(resolve(c, 6, 'fight.win', has('Pose')).from, 'celebrate');
  assert.deepEqual(pick(resolve(cfg({ celebrate: one('Pose'), 'fight.win': one('Nod') }), 6, 'fight.win', has('Pose', 'Nod'))), ['global', 'Nod']);
  // several approved: only those it has
  const many = cfg({ idle: { anims: [newEntry({ anim: 'Nod' }), newEntry({ anim: 'Sit' })], pick: 'random' } });
  assert.deepEqual(resolve(many, 1, 'idle', has('Sit')).entries.map((e) => e.anim), ['Sit']);
});
test('playback: speed, first and last frame, repetitions, pauses, loop, back to Idle', () => {
  const ticks = [6, 6, 12, 6], at = (e, t) => { const f = frameOf(newEntry(e), ticks, t); return [f.frame, f.rep, f.done]; };  // 100, 100, 200, 100 ms
  assert.deepEqual([0, 99, 101, 399, 401].map((t) => at({}, t)[0]), [0, 0, 1, 2, 3]); assert.deepEqual(at({}, 501), [3, 0, true]);
  assert.deepEqual(at({ speed: 2 }, 51), [1, 0, false]); assert.deepEqual(at({ speed: 0.5 }, 199), [0, 0, false]);
  assert.deepEqual(at({ from: 1, to: 2 }, 0), [1, 0, false]); assert.deepEqual(at({ from: 1, to: 2 }, 301), [2, 0, true]);
  assert.deepEqual(at({ reps: 2, pause: 300 }, 700), [3, 0, false], 'waiting'); assert.deepEqual(at({ reps: 2, pause: 300 }, 801), [0, 1, false]); assert.deepEqual(at({ reps: 2, pause: 300 }, 1301), [3, 1, true]);
  assert.deepEqual([strip(newEntry({ from: 99, to: 200 }), ticks).from, strip(newEntry({ from: 2, to: 1 }), ticks).to], [3, 2], 'a range it does not have: what there is');
  const T = { Pose: ticks, Idle: [60, 60], Nod: [6, 6] }, play = (e, rand) => new Play({ entries: [].concat(e).map(newEntry), pick: 'random' }, (n) => T[n], rand);
  let p = play({ anim: 'Pose' }); assert.equal(p.at(450).anim, 'Pose'); assert.deepEqual([p.at(600).anim, p.at(600).done], ['Idle', true]);
  p = play({ anim: 'Pose', idle: false }); assert.deepEqual([p.at(9e6).anim, p.at(9e6).frame], ['Pose', 3]);
  p = play({ anim: 'Pose', loop: true, pause: 200 }); assert.deepEqual([p.at(600).frame, p.at(750).frame, p.at(850).frame], [3, 0, 1]); assert.equal(p.at(9e7).anim, 'Pose');
  p = play([{ anim: 'Pose', loop: true }, { anim: 'Nod', loop: true }], () => 0); const first = p.at(0).anim; assert.notEqual(p.at(520).anim, first, 'another approved one after each round');
});
test('the configuration: a file that comes back the same, and nonsense is refused or left out', () => {
  const c = cfg({ 'gear.bag': { ...one('Attack', { from: 2, to: 5, reps: 3, pause: 120, speed: 0.7 }), fallback: ['Strike'], place: { dx: 4, dy: -2, way: 'left', hit: 240, layer: 'front' } } }, { 143: { sleep: one('Sleep', { loop: true }) } });
  assert.deepEqual(cleanConfig(JSON.parse(JSON.stringify(c))), c); assert.deepEqual(placeOf(c, 1, 'gear.bag'), { dx: 4, dy: -2, way: 'left', hit: 240, layer: 'front' });
  assert.throws(() => cleanConfig({ hello: 1 })); assert.throws(() => cleanConfig({ ...emptyConfig(), version: VERSION + 1 })); assert.throws(() => cleanConfig(null));
  const why = [], bad = cleanConfig({ ...emptyConfig(), global: { dance: one('Hop'), idle: { anims: [{ anim: '<b>' }, { anim: 'Nod', speed: 'fast', reps: 1e9, to: -7 }] } }, species: { 999: {}, 25: { nope: 1 } } }, why);
  assert.deepEqual(bad.species, {}); assert.deepEqual(bad.global.idle.anims, [newEntry({ anim: 'Nod', reps: 99 })]); assert.equal(why.length, 4);
  assert.deepEqual(shiftAt({ dx: 5, dy: 1 }, { x: 100, s: 2 }, 60), [-10, 2]); assert.deepEqual(shiftAt({ dx: 5, dy: 1 }, { x: 100, s: 3 }, 160), [15, 3]);
});
test('what is published can be read, and every animation named in it exists', () => {
  const why = [], c = cleanConfig(JSON.parse(readFileSync(new URL('../anims.json', import.meta.url))), why);
  assert.deepEqual(why, []);
  for (const [k, t] of Object.entries(c.species)) for (const a of Object.values(t)) for (const e of a.anims) assert.ok(index[k][e.anim], `${k} ${e.anim}`);
});
test('in the game: nothing assigned costs nothing; assigned ones play, restart per blow, and end held', async () => {
  let asked = 0;
  const set = pack(25), hands = new Hands(async () => { asked++; return set; }, () => 0), who = {};
  assert.equal(hands.get(who, 25, false, 'idle', 0), null); assert.equal(asked, 0);
  hands.use(cfg({ 'gear.bag': one('Attack'), 'fight.faint': one('Faint'), greet: one('Shock', { dir: 3 }) }));
  assert.equal(hands.get(who, 25, false, 'idle', 0), null); assert.equal(asked, 0, 'only for an activity that has one');
  assert.equal(hands.get(who, 25, false, 'gear.bag', 0), null, 'on its way'); assert.equal(asked, 1); await null; await null;
  const at = (t, o) => { const h = hands.get(who, 25, false, 'gear.bag', t, o); return [h.anim, h.frame, h.dir]; };
  assert.deepEqual(at(100, { again: 0, dir: 6 }), ['Attack', 0, 6]); assert.ok(at(250, { again: 0, dir: 6 })[1] > 0);
  assert.deepEqual(at(1000, { again: 1, dir: 6 }), ['Attack', 0, 6], 'the next blow'); at(1900, { again: 1 }); at(2800, { again: 1 }); assert.equal(at(3700, { again: 1 })[0], 'Idle');
  assert.equal(hands.get(who, 25, false, 'greet', 0, { dir: 1 }).dir, 3, 'a direction chosen by hand');
  const last = set.ticks('Faint').length - 1;
  hands.get(who, 25, false, 'fight.faint', 0); for (const t of [900, 1800, 2700, 9000]) if (t < 9000) assert.equal(hands.get(who, 25, false, 'fight.faint', t, { hold: true }).anim, 'Faint');
  assert.equal(hands.get(who, 25, false, 'fight.faint', 2700, { end: true }).frame, last);
});
test('the piece answers a blow when it is told to', () => {
  assert.equal(tiltOf('bag', 300), 0); assert.notEqual(tiltOf('bag', 500), 0); assert.notEqual(tiltOf('bag', 300, 100), 0); assert.equal(tiltOf('dummy', 200, 400), 0);
});
test('presentation only: the module knows nothing of rewards, costs or saving', () => {
  for (const f of ['anims', 'hands', 'native']) assert.doesNotMatch(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), /localStorage|RULES|from '\.\/(rules|gear|game|pet)\.js'/, f);
  assert.ok(existsSync(new URL('../sprite-credits.txt', import.meta.url)));
});

test('the edited idle of Blastoise: eight directions, normal and shiny, on the same ground, no original replaced', () => {
  for (const s of ['', 's']) {
    const set = pack(9, s), a = set.anims.get('CalmIdle'), idle = set.anims.get('Idle');
    assert.equal(a.edit, 'Idle'); assert.equal(a.dirs, 8); assert.equal(a.ticks.length, 14); assert.equal(idle.ticks.length, 8);
    assert.equal((a.h - idle.h) % 2, 0, 'the same middle'); assert.equal(set.list.at(-1).name, 'CalmIdle');
  }
  assert.equal(pack(25).list.some((a) => a.edit), false);
});

test('the suggestions name animations the species have, and fit the time a charged attack is shown', () => {
  const { items } = JSON.parse(readFileSync(new URL('../suggest.json', import.meta.url)));
  assert.equal(new Set(items.map((s) => `${s.dex}:${s.ids[0]}`)).size, items.length);
  for (const s of items) {
    const a = pack(s.dex).anims.get(s.entry.anim), name = `#${s.dex} ${s.entry.anim}`;
    assert.ok(a, name); assert.ok(pack(s.dex, 's').has(s.entry.anim), `${name} shiny`);
    if (s.ids[0] === 'fight.charged') { const ms = a.ticks.reduce((x, y) => x + y, 0) * 1000 / 60 / s.entry.speed; assert.ok(ms <= 1270, `${name}: ${ms}`); } else assert.equal(a.dirs, 8);
  }
});
test('who decides is found without a function that calls itself: the board would have to stop and clear up', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../js/anims.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('export function resolve'), src.indexOf('export function placeOf'));
  assert.ok(!/const at = /.test(body) && /BY_ID\.get\(which\)\?\.like/.test(body));
});
