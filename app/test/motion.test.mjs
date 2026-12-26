// Species-appropriate movement: the cosmetic profiles, what each species shows for what an
// action means, and that none of it changes what happens in the game or when.
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { PRESETS, MOTION, MEANINGS, profileOf, present, stand, gesturesOf, gestureMs, riseOf, walkAct, APPROVED } = await import('../js/motion.js');
const S = await import('../js/sprites.js');
const { PMD_IDLE, PMD_WALKL, PMD_WALKR, PMD_WALKU, PMD_WALKD, PMD_HURT, PMD_HOP, PMD_POSE, PMD_NOD, PMD_SIT, PMD_BREATH, PMD_EAT, PMD_ATTACK, PMD_SLEEP } = S;
const { sprites, watch, measure } = await import('../tools/motion.mjs');
const { Trek } = await import('../js/trek.js');
const { Playground } = await import('../js/play.js');
const { rng } = await import('../js/battle.js');

const mons = new Map(), mon = (dex) => { if (!mons.has(dex)) mons.set(dex, sprites(dex)); return mons.get(dex); };
const src = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const NAMED = { 25: 'Pikachu', 9: 'Blastoise', 1: 'Bulbasaur', 6: 'Charizard', 143: 'Snorlax', 92: 'Gastly', 17: 'Pidgeotto', 23: 'Ekans' };

// the 27 looked at one by one at the first checkpoint (approved); the rest were set in slice 6
const REVIEWED = [1, 4, 6, 7, 9, 10, 11, 12, 13, 16, 17, 19, 23, 25, 50, 59, 68, 74, 79, 81, 92, 93, 95, 130, 131, 133, 143];
test('profiles: presets plus overrides for all 151 species, the eight asked for among them', () => {
  const set = Object.keys(MOTION).map(Number);
  assert.deepEqual(set.sort((a, b) => a - b), Array.from({ length: 151 }, (_, i) => i + 1));
  for (const dex of Object.keys(NAMED)) assert.ok(MOTION[dex], `${NAMED[dex]} is not set`);
  for (const [dex, [preset, own]] of Object.entries(MOTION)) {
    assert.ok(PRESETS[preset], `#${dex}: ${preset}`);
    for (const k of Object.keys(own)) assert.ok(k in PRESETS.steady, `#${dex}: unknown property ${k}`);
  }
  for (let dex = 1; dex <= 151; dex++) {
    const G = profileOf(dex);
    assert.ok(G.speed >= 0.4 && G.speed <= 1.4 && G.stride >= 0.75 && G.stride <= 1.25 && G.pause >= 0.7 && G.pause <= 2.5 && G.gesture >= 0 && G.gesture <= 0.5, `#${dex}`);
    assert.ok([0, 1, 2].includes(G.hop) && G.lift >= 0 && G.lift <= 1 && ['walk', 'hover', 'fly', 'slither', 'crawl', 'burrow'].includes(G.move), `#${dex}`);
  }
  assert.equal(PRESETS.steady.hop, 0);  // the default never jumps
});
test('species differ: a species is a combination of properties, not one category', () => {
  const [pika, blast, char, snor, gas, ekans, bulba] = [25, 9, 6, 143, 92, 23, 1].map(profileOf);
  assert.ok(pika.hop === 2 && pika.lift === 1 && pika.speed > 1 && pika.pause < 1);          // energetic, really jumps
  assert.ok(blast.hop <= 1 && blast.lift === 0 && blast.speed < 1 && blast.pause > 1);        // grounded, deliberate
  assert.ok(char.speed < 1 && char.lift > 0 && char.lift < 0.5 && char.idleHop);               // heavy AND winged
  assert.ok(snor.pause >= 2 && snor.speed <= 0.6 && snor.lift === 0);                           // long pauses, never off the ground
  assert.ok(gas.move === 'hover' && gas.hop === 2 && gas.lift < 0.5);                           // floats AND playful
  assert.ok(ekans.move === 'slither' && ekans.lift === 0);
  assert.ok(bulba.hop === 2 && bulba.lift <= 0.5);                                               // small hops
  assert.notEqual(pika.preset, blast.preset);
});
test('native animations first: each species shows what it has for what the action means', () => {
  const pika = mon(25), blast = mon(9), onix = mon(95), char = mon(6);
  assert.equal(present(25, pika, 'celebrate', 100).act, PMD_POSE);
  assert.equal(present(25, pika, 'tired', 100).act, PMD_BREATH);
  assert.equal(present(25, pika, 'investigate', 100, { way: 'down' }).act, PMD_NOD);
  assert.equal(present(25, pika, 'disappointed', 100).act, PMD_BREATH);
  assert.equal(present(25, pika, 'eat', 0, { now: 500 }).act, PMD_EAT);
  assert.equal(present(25, pika, 'happy', 100, { n: 0 }).act, PMD_HOP); assert.equal(present(25, pika, 'happy', 100, { n: 1 }).act, PMD_POSE);  // not every time
  // Blastoise has none of those: to celebrate it flexes with its feet on the ground; for the rest it stands
  const flex = present(9, blast, 'celebrate', 300);
  assert.equal(flex.act, PMD_HOP); assert.equal(flex.lift, 0); assert.equal(riseOf(blast, flex), 0);
  for (const k of ['happy', 'investigate', 'discover', 'greet', 'tired', 'disappointed', 'socialize']) assert.notEqual(present(9, blast, k, 300, { way: 'left', n: 0 }).act, PMD_HOP, k);
  // Charizard spreads its wings and barely leaves the ground; Onix never uses the hop at all
  const wings = present(6, char, 'celebrate', 350);
  assert.equal(wings.act, PMD_HOP); assert.ok(riseOf(char, wings) > 0 && riseOf(char, wings) <= 6);
  for (const k of MEANINGS) for (let t = 0; t < 4000; t += 90) assert.notEqual(present(95, onix, k, t, { way: 'left', n: 0, pick: 0.5, sure: 1 }).act, PMD_HOP);
  // eating without an eating sprite: the idle animation, moved by one pixel at most; nothing is squashed
  const eat = [0, 100, 210, 300, 420].map((now) => present(9, blast, 'eat', 0, { now }));
  assert.ok(eat.every((p) => p.act === PMD_IDLE && (p.dy === 0 || p.dy === 1)) && eat.some((p) => p.dy === 1));
  assert.ok(!src('main.js').includes('g.scale(1 + 0.06'), 'the eating squash is still in main.js');
});
test('every species, every meaning: a sprite it has, never the hurt animation, never invented movement of more than a few pixels', () => {
  for (let dex = 1; dex <= 151; dex++) {
    const m = mon(dex);
    for (const k of MEANINGS) for (const way of ['left', 'up', 'down']) for (let t = 0; t < 3600; t += 170) {
      const p = present(dex, m, k, t, { way, now: 5000 + t, n: 0, turn: t % 2, total: 2600, pick: (t / 3600), toward: 1 });
      assert.ok(m.has(p.act), `#${dex} ${k}: action ${p.act}`);
      // attacking and sleeping only where they are the point: a punching bag, a cushion (equipment)
      assert.ok(p.act !== PMD_HURT && (p.act !== PMD_ATTACK || k === 'strike') && (p.act !== PMD_SLEEP || k === 'doze'), `#${dex} ${k}`);
      assert.ok(Math.abs(p.dx || 0) <= 3 && Math.abs(p.dy || 0) <= 1, `#${dex} ${k}`);
      if (p.frame !== undefined) assert.ok([PMD_WALKL, PMD_WALKR, PMD_WALKU, PMD_WALKD].includes(p.act));
    }
  }
});
test('the species set in slice 6 are conservative: no grounded hop poses, heavy bodies never jump, the default still never does', () => {
  assert.equal(PRESETS.steady.hop, 0);
  const never = ['heavy', 'lazy', 'serpent'];
  for (let dex = 1; dex <= 151; dex++) {
    if (REVIEWED.includes(dex)) continue;
    const G = profileOf(dex), m = mon(dex);
    if (G.hop) assert.ok(G.lift > 0, `#${dex}: a hop with its feet on the ground was only ever approved after looking at it`);
    assert.equal(G.idleHop, false, `#${dex}: no hop as an idle gesture without a review`);
    if (never.includes(G.preset) && !G.hop) for (const k of MEANINGS) for (let t = 0; t < 3600; t += 130) {
      const p = present(dex, m, k, t, { way: 'right', now: t, n: 0, turn: 0, total: 3600, pick: t / 3600, sure: 1 });
      assert.notEqual(p.act, PMD_HOP, `#${dex} ${k}`);
    }
    if (G.hop === 1) for (const k of MEANINGS.filter((x) => x !== 'celebrate' && x !== 'exercise')) for (let t = 0; t < 3600; t += 130) {
      const p = present(dex, m, k, t, { way: 'right', now: t, n: 0, turn: 0, total: 3600, pick: t / 3600, sure: 1 });
      assert.notEqual(p.act, PMD_HOP, `#${dex} ${k}: hop 1 is only to celebrate (and, small, on the mat: user, 2026-12-26)`);
    }
  }
  // huge bodies never leave the ground
  for (const dex of [3, 31, 34, 75, 76, 103, 108, 111, 112, 115, 128, 144, 145, 146]) assert.equal(profileOf(dex).hop, 0, `#${dex}`);
  // things that fly keep flapping when they stand; slime and shells crawl
  for (const dex of [15, 41, 42, 49, 142, 144, 145, 146]) assert.equal(profileOf(dex).move, 'fly', `#${dex}`);
  for (const dex of [14, 46, 88, 89, 132, 138, 139, 140]) assert.equal(profileOf(dex).move, 'crawl', `#${dex}`);
});
test('the extra native animations: each meaning uses one only where the species has it', () => {
  const fake = (acts) => ({ has: (a) => a === PMD_IDLE || acts.includes(a), acts: Object.fromEntries([PMD_IDLE, ...acts].map((a) => [a, { total: 600, w: 32, h: 32 }])) });
  const none = fake([]);
  // a territorial one braces itself: Charge for a moment, then it stands its ground
  assert.equal(present(150, fake([S.PMD_CHARGE]), 'warn', 300).act, S.PMD_CHARGE);
  assert.equal(present(150, fake([S.PMD_CHARGE]), 'warn', 1500).act, PMD_IDLE);
  assert.equal(present(150, none, 'warn', 300).act, PMD_IDLE);
  // celebrating: its own pose first, then a dance, then a hop where allowed, a turn on the spot last
  assert.equal(present(150, fake([S.PMD_ROTATE, S.PMD_DANCE]), 'celebrate', 100).act, S.PMD_DANCE);
  assert.equal(present(150, fake([S.PMD_ROTATE]), 'celebrate', 100).act, S.PMD_ROTATE);
  assert.equal(present(9, fake([S.PMD_ROTATE, PMD_HOP]), 'celebrate', 100).act, PMD_HOP, 'Blastoise keeps its approved flex');
  assert.equal(present(143, fake([S.PMD_TWIRL, S.PMD_ROTATE]), 'celebrate', 100).act, PMD_IDLE, 'a reviewed species keeps its approved celebration');
  assert.deepEqual([...APPROVED].sort((a, b) => a - b), REVIEWED);
  // waking up, lying down when tired, shaking the water off, a wag to greet, shells pull in
  assert.equal(present(150, fake([S.PMD_WAKE]), 'wake', 100).act, S.PMD_WAKE);
  assert.equal(present(150, fake([S.PMD_LAYING]), 'tired', 100).act, S.PMD_LAYING);
  assert.equal(present(150, fake([S.PMD_LAYING, PMD_SIT]), 'tired', 100).act, PMD_IDLE);
  assert.equal(present(150, fake([S.PMD_SHAKE]), 'wash', 100).act, S.PMD_SHAKE);
  assert.equal(present(150, fake([S.PMD_TAILWHIP]), 'greet', 100).act, S.PMD_TAILWHIP);
  assert.equal(present(150, fake([S.PMD_WITHDRAW]), 'refuse', 100).act, S.PMD_WITHDRAW);
  // its own gestures join the idle ones; a low one may lie down, nothing cheerful
  assert.ok(gesturesOf(150, fake([S.PMD_FLAP, S.PMD_LICK])).includes(S.PMD_FLAP));
  assert.deepEqual(gesturesOf(150, fake([S.PMD_LAYING, S.PMD_FLAP]), true), [S.PMD_LAYING]);
  for (const k of ['warn', 'wake', 'celebrate', 'tired', 'greet', 'refuse']) assert.equal(present(150, none, k, 100, { way: 'down', now: 5 }).act, PMD_IDLE, k);
});
test('no species is ever shown with the drawings from behind (Sit, LookUp), whatever it does', () => {
  for (let dex = 1; dex <= 151; dex++) {
    const m = mon(dex);
    for (const sad of [false, true]) assert.ok(!gesturesOf(dex, m, sad).some((a) => a === PMD_SIT || a === S.PMD_LOOKUP), `${dex}`);
    for (const k of MEANINGS) for (const way of ['down', 'up', 'left']) for (const pick of [0, 0.3, 0.6, 0.99]) for (const n of [0, 1]) for (const t of [0, 400, 1500]) {
      const { act } = present(dex, m, k, t, { way, pick, n, sure: true, now: t });
      assert.ok(act !== PMD_SIT && act !== S.PMD_LOOKUP, `#${dex} ${k} ${way}`);
    }
  }
});
test('the exercise mat: every species moves, in both halves of the routine; those that never jump stay on the ground', () => {
  for (let dex = 1; dex <= 151; dex++) {
    const m = mon(dex), own = gesturesOf(dex, m).length;
    for (const n of [0, 1]) {
      let moving = 0;
      for (let t = 0; t < 2200; t += 50) {
        const pr = present(dex, m, 'exercise', t, { way: 'down', now: t, n, pick: n * 0.53 });
        if (pr.act !== PMD_IDLE) moving += 50;
        if (!own && !profileOf(dex).hop) assert.notEqual(pr.act, PMD_HOP, `#${dex}`);
        assert.ok(m.has(pr.act));
        if (!own && pr.act === PMD_HOP) assert.ok(pr.lift <= 0.5, 'a small hop');
      }
      assert.ok(moving >= (own ? 200 : 700), `#${dex} ${n}: ${moving}`);
    }
  }
});
test('a hop is played once, to its end, with a pause after it; never looped', () => {
  const pika = mon(25), len = pika.acts[PMD_HOP].total;
  // pleased with a toy hit: 850 ms to show it
  const seen = []; for (let t = 0; t < 850; t += 10) seen.push(present(25, pika, 'happy', t, { n: 0 }));
  const hops = seen.filter((p) => p.act === PMD_HOP);
  assert.ok(Math.abs(hops.length * 10 - len) <= 10, 'the whole animation');
  assert.ok(hops.every((p, i) => !i || p.t > hops[i - 1].t) && !hops[0].loop);
  assert.ok(seen.length - hops.length >= 9 && seen.slice(hops.length).every((p) => p.act !== PMD_HOP), 'then it stands');
  // playing together: for the whole time, for both of the pair, every hop finishes and is followed by a pause
  for (const [dex, total] of [[25, 2600], [25, 3600], [19, 2600], [1, 3600], [92, 2600], [6, 3600]]) for (const turn of [0, 1]) {
    const m = mon(dex), L = m.acts[PMD_HOP].total; let run = 0, gap = 1e9, plays = 0;
    for (let t = 0; t <= total; t += 10) {
      const p = present(dex, m, 'socialize', t, { turn, total, way: 'left', toward: -1 });
      if (p.act === PMD_HOP) { if (!run) { plays++; assert.ok(gap >= 600, `#${dex}: only ${gap} ms between two hops`); } run += 10; gap = 0; }
      else { if (run) assert.ok(Math.abs(run - L) <= 10, `#${dex}: a hop was cut after ${run} of ${L} ms`); run = 0; gap += 10; }
    }
    assert.equal(run, 0, `#${dex}: still hopping when the play ends`);
    assert.ok(plays <= 2, `#${dex}: ${plays} hops in ${total} ms`);
  }
  // nothing asks for a hop by name any more: the game says what an action means
  for (const f of ['trek.js', 'play.js', 'yardlife.js']) assert.ok(!/act: 'hop'/.test(src(f)), `${f} still asks for a hop`);
  assert.ok(!src('main.js').includes('playPose'));
});
test('scale: a species is drawn at one size whatever it does', () => {
  const calls = [], g = { drawImage: (img, x, y, w, h) => calls.push([w, h]) };
  let fixed = 0;
  for (let dex = 1; dex <= 151; dex++) {
    const m = mon(dex);
    for (const a of m.acts) if (a) a.frames = a.frames.map(() => ({ normal: {}, sil: {} }));
    for (const maxS of [2, 3, 4]) {
      const sizes = new Set();
      for (const act of [PMD_IDLE, PMD_HOP, PMD_ATTACK, PMD_WALKL, PMD_HURT, PMD_SLEEP]) {
        if (!m.has(act)) continue;
        calls.length = 0; S.drawPmd(g, m, act, 100, 100, 0, true, false, maxS);
        sizes.add(calls[0][0] / m.acts[act].w); assert.equal(calls[0][0] / m.acts[act].w, calls[0][1] / m.acts[act].h);
      }
      assert.equal(sizes.size, 1, `#${dex} at ${maxS}: ${[...sizes]}`);
      assert.equal([...sizes][0], S.pmdScale(m, maxS));
    }
    if (m.acts[PMD_HOP] && m.acts[PMD_HOP].h * S.pmdScale(m, 3) > 250) fixed++;  // these used to shrink while jumping
  }
  assert.ok(fixed >= 15, `${fixed} species`);
  // a hop shown lower than drawn: the frame is moved down as a whole, by whole pixels
  const m = mon(9), a = m.acts[PMD_HOP], ys = [];
  for (const lift of [1, 0]) { calls.length = 0; const gg = { drawImage: (i, x, y) => ys.push(y) }; S.drawPmd(gg, m, PMD_HOP, 100, 300, 300, false, false, 3, { lift }); }
  const f = S.frameAt(a, 300, false);
  assert.equal(ys[1] - ys[0], a.rise[f] * S.pmdScale(m, 3)); assert.ok(a.rise[f] > 10);
});
test('facing: after walking it keeps looking that way; toward the camera it is the idle animation; floaters keep moving in place', () => {
  const blast = mon(9), gas = mon(92);
  // with the eight-direction file: its own standing pose that way, animated (not a frozen walking frame)
  assert.deepEqual(stand(profileOf(9), blast, 'left', 7), { act: S.PMD_IDLEL, t: 7, loop: true });
  assert.deepEqual(stand(profileOf(9), blast, 'up', 7), { act: S.PMD_IDLEU, t: 7, loop: true });
  assert.deepEqual(stand(profileOf(9), blast, 'left', 7, 'downleft'), { act: S.PMD_IDLEDL, t: 7, loop: true });
  assert.deepEqual(stand(profileOf(9), blast, 'left', 7, 'upright'), { act: S.PMD_IDLEL, t: 7, loop: true }, 'a diagonal that does not agree with the way it was turned is not used');
  assert.equal(walkAct(blast, 'right', 1, 'downright'), S.PMD_WALKDR); assert.equal(walkAct(blast, 'right', 1, 'upleft'), PMD_WALKR);
  // without it (older files): four directions, a walking frame held still, as before
  const four = { has: (a) => a <= PMD_WALKU, acts: blast.acts };
  assert.deepEqual(stand(profileOf(9), four, 'left', 7, 'downleft'), { act: PMD_WALKL, frame: 0 });
  assert.deepEqual(stand(profileOf(9), four, 'up'), { act: PMD_WALKU, frame: 0 });
  assert.equal(walkAct(four, 'right', 1, 'downright'), PMD_WALKR);
  assert.deepEqual(stand(profileOf(9), blast, 'down', 7), { act: PMD_IDLE, t: 7, loop: true });
  assert.deepEqual(stand(profileOf(9), blast, undefined, 7), { act: PMD_IDLE, t: 7, loop: true });
  const hov = stand(profileOf(92), gas, 'right', 1000);
  assert.equal(hov.act, S.PMD_IDLER); assert.equal(hov.loop, true); assert.equal(hov.frame, undefined);  // its own floating pose that way
  const hov4 = stand(profileOf(92), { has: (a) => a <= PMD_WALKU, acts: gas.acts }, 'right', 1000);
  assert.equal(hov4.act, PMD_WALKR); assert.equal(hov4.loop, true); assert.equal(hov4.frame, undefined);  // four directions: the walk keeps running in place
  const noUp = { has: (a) => a === PMD_IDLE || a === PMD_WALKL || a === PMD_WALKR, acts: [] };
  assert.equal(stand(profileOf(9), noUp, 'up').act, PMD_IDLE); assert.equal(walkAct(noUp, 'up', -1), PMD_WALKL);
  // looking at a bush it stands below: its back to the camera, not a jump toward it
  assert.deepEqual({ ...present(9, blast, 'investigate', 400, { way: 'up', now: 9 }), done: undefined }, { act: S.PMD_IDLEU, t: 9, loop: true, done: undefined });
  // on an expedition the companion turns to a wild Pokemon it plays with, and that one turns to it
  const src2 = src('trek.js');
  assert.match(src2, /this\.a\.way = m\.x < this\.a\.x \? 'left' : 'right'/);
  // in the pasture two that play face each other
  const pg = new Playground(rng(2)), pet = (uid) => ({ uid, isEgg: () => false, sleeping: false, ceremony: 0, evolving: () => false, eating: () => false, fullness: 90, hygiene: 90, energy: 90, addJoy() {} });
  const A = { x: 100, y: 200 }, B = { x: 200, y: 200 }, field = { walkable: () => true, clearPath: () => true, randomSpot: () => [150, 150] };
  assert.ok(pg.startSocial(pet(1), pet(2), A, B, field, 'hop'));
  for (let t = 0; t < 4000 && pg.social && pg.social.phase !== 'hop'; t += 33) pg.stepSocial([pet(1), pet(2)], new Map([[1, A], [2, B]]), field, t, 33);
  pg.stepSocial([pet(1), pet(2)], new Map([[1, A], [2, B]]), field, 5000, 33);
  assert.deepEqual([A.way, B.way, A.pose.act, B.pose.act, A.pose.turn, B.pose.turn], ['right', 'left', 'socialize', 'socialize', 0, 1]);
});
test('an unmet need is not shown with the hurt animation; a low Pokemon only sighs', () => {
  const main = src('main.js');
  assert.ok(!/MOOD_SAD[^\n]*return PMD_HURT/.test(main));
  assert.deepEqual(gesturesOf(25, mon(25), true), [PMD_BREATH]);
  assert.deepEqual(gesturesOf(9, mon(9), true), []);
  assert.ok(gestureMs(mon(147), S.PMD_LAYING) >= 3000 && gestureMs(mon(25), PMD_NOD) === mon(25).acts[PMD_NOD].total);
});
test('cosmetic only: the expedition runs on the same schedule whatever the species; motion reads no rules', () => {
  // the same second and the same dice for each run (detours around things use Math.random)
  const clock = Date.now, dice = Math.random; Date.now = () => 1.8e12;
  const run = (dex, seed) => { Math.random = rng(seed + 100); return watch(dex, seed, 6); };
  for (const seed of [3, 11]) {
    const a = run(9, seed), b = run(25, seed), c = run(143, seed);
    assert.ok(a.events.length > 10);
    assert.deepEqual(b.events, a.events); assert.deepEqual(c.events, a.events);   // same things at the same moments
    assert.equal(b.walk, a.walk); assert.equal(c.walk, a.walk);                  // and the same walking
  }
  Date.now = clock; Math.random = dice;
  assert.ok(!/from '\.\/(rules|pet|game|battle|explore|wild|growth|items)\.js'/.test(src('motion.js')));
  assert.ok(!/profileOf\(|from '\.\/motion\.js'/.test(src('trek.js') + src('play.js') + src('yardlife.js') + src('explore.js') + src('wild.js') + src('pet.js') + src('battle.js')), 'game logic must not know how a species moves');
  assert.ok(!/RULES/.test(src('motion.js')) && !/RULES/.test(src('express.js')));
});
test('ten minutes on an expedition: Blastoise never leaves the ground; Pikachu hops now and then (it was about 123 jumps for everybody)', () => {
  const blast = measure(9, 6), pika = measure(25, 6), snor = measure(143, 6);
  assert.ok(blast.oldJumps > 100 && blast.oldBouts > 40 && blast.oldAir > 50, `before: ${blast.oldJumps} jumps`);
  assert.equal(blast.jumps, 0); assert.equal(blast.air, 0); assert.equal(blast.plays, 0);
  assert.equal(snor.jumps, 0); assert.equal(snor.air, 0);
  assert.ok(pika.jumps >= 2 && pika.jumps <= 12, `Pikachu: ${pika.jumps} jumps`);
  assert.ok(pika.air < blast.oldAir / 8);
  assert.ok(pika.gestures >= 2, 'Pikachu shows its own gestures');
});
