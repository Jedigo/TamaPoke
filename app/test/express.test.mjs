// Expressions: what a situation shows, how often, who gets the screen, and where the
// bubble goes on the round display. No drawing here: express.js is pure logic.
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { EXPR, SYMBOLS, BUBBLE, FEEL, Expressions, lookOf, needsOf, placeBubble, fitsScreen, bubblePhase } = await import('../js/express.js');
const { FACES, hasFace } = await import('../js/faces.js');
const { rng } = await import('../js/battle.js');

const pet = (o = {}) => ({ fullness: 80, hygiene: 80, energy: 80, joy: 80, sleeping: false, isEgg: () => false, wantEvolveButton: () => false, ...o });
const overlap = (a, b, s, t) => a.x < b.x + t && a.x + s > b.x && a.y < b.y + t && a.y + s > b.y;

test('the mapping uses real portraits and known symbols; needs think, reactions speak', () => {
  const want = { hungry: ['Worried', 'food'], dirty: ['Worried', 'bath'], tired: ['Sigh', 'zz'], bored: ['Sad', 'toy'], petted: ['Joyous', 'heart'], liked: ['Happy', 'heart'],
    played: ['Joyous', 'heart'], discover: ['Surprised', 'bang'], investigate: ['Normal', 'ask'], nothing: ['Sigh', null], friendly: ['Happy', 'heart'], curious: ['Normal', 'ask'],
    territorial: ['Angry', 'warn'], wantsJoin: ['Joyous', 'heart'], hurt: ['Pain', null], fainted: ['Dizzy', null], evolve: ['Inspired', 'bang'], content: ['Happy', null] };
  for (const [k, [face, sym]] of Object.entries(want)) { assert.equal(EXPR[k].face, face, k); assert.equal(EXPR[k].sym, sym, k); }
  for (const [k, e] of Object.entries(EXPR)) {
    assert.ok(FACES.includes(e.face), `${k}: ${e.face} is not a portrait`);
    assert.ok(e.sym || e.alone, `${k} has no symbol to fall back on`);
    for (const s of [e.sym, e.alone]) if (s) assert.ok(SYMBOLS.includes(s), `${k}: ${s}`);
    assert.equal(e.style, e.need ? 'thought' : 'speech', k);
    assert.ok(e.ms >= 900 && e.ms <= 4000, `${k}: ${e.ms} ms`);
  }
  for (const k of ['hungry', 'dirty', 'tired', 'bored']) assert.ok(EXPR[k].ms >= 3000 && EXPR[k].ms <= 4000);
  for (const k of ['petted', 'discover', 'investigate', 'nothing']) assert.ok(EXPR[k].ms >= 1800 && EXPR[k].ms <= 2200);
});
test('a species without the emotion: an emotion of the same kind, or its Normal face and the symbol; unloaded: the symbol alone', () => {
  assert.deepEqual(lookOf(25, false, 'hungry'), { face: 'Worried', sym: 'food', style: 'thought', how: 'exact' });
  assert.deepEqual(lookOf(17, false, 'tired'), { face: 'Worried', sym: 'zz', style: 'thought', how: 'alt' });        // Pidgeotto has no Sigh
  assert.deepEqual(lookOf(17, false, 'petted'), { face: 'Normal', sym: 'heart', style: 'speech', how: 'normal' });  // nor anything pleased
  assert.deepEqual(lookOf(25, false, 'content'), { face: 'Happy', sym: null, style: 'speech', how: 'exact' });      // the face says it
  assert.deepEqual(lookOf(68, false, 'content'), { face: 'Normal', sym: 'note', style: 'speech', how: 'normal' });  // Machamp: the symbol must
  assert.deepEqual(lookOf(68, false, 'fainted'), { face: 'Normal', sym: 'dizzy', style: 'speech', how: 'normal' });
  assert.deepEqual(lookOf(25, false, 'petted', false), { face: null, sym: 'heart', style: 'speech', how: 'none' });
  // for every species and every situation there is something that tells what is meant
  for (let dex = 1; dex <= 151; dex++) for (const shiny of [false, true]) for (const k of Object.keys(EXPR)) {
    const l = lookOf(dex, shiny, k);
    assert.ok(l.face && hasFace(dex, shiny, l.face));
    if (l.how === 'normal') assert.ok(l.sym, `#${dex} ${k}: a Normal face with no symbol says nothing`);
  }
});
test('needs: the worst first, each shown at most once a minute, with a pause between any two', () => {
  assert.deepEqual(needsOf(pet()), []);
  assert.deepEqual(needsOf(pet({ fullness: 10, joy: 20, energy: 24, hygiene: 25 })), ['hungry', 'bored', 'tired']);
  assert.deepEqual(needsOf(pet({ wantEvolveButton: () => true, hygiene: 5 })), ['dirty', 'evolve']);
  const ex = new Expressions(rng(3)), p = pet({ fullness: 10, joy: 12 }), shown = [];
  for (let now = 0; now <= 10 * 60000; now += 250) { const e = ex.feel('p1', p, now); if (e && e.t0 === now) shown.push([e.kind, now]); }
  const hungry = shown.filter(([k]) => k === 'hungry').map(([, t]) => t), all = shown.map(([, t]) => t);
  assert.ok(hungry.length >= 6 && hungry.length <= 10, `${hungry.length} hungry bubbles in 10 minutes`);
  for (let i = 1; i < hungry.length; i++) assert.ok(hungry[i] - hungry[i - 1] >= FEEL.needCool);
  for (let i = 1; i < all.length; i++) assert.ok(all[i] - all[i - 1] >= FEEL.gap);
  assert.deepEqual([...new Set(shown.map(([k]) => k))].sort(), ['bored', 'hungry']);
  assert.ok(shown.length <= 21, `${shown.length} bubbles in 10 minutes`);  // the old text chatter: one every 12-32 s, about 27
});
test('a content Pokemon shows it now and then, not all the time; a sleeping one and an egg show nothing', () => {
  const ex = new Expressions(rng(5)), p = pet(), shown = [];
  for (let now = 0; now <= 30 * 60000; now += 250) { const e = ex.feel('p1', p, now); if (e && e.t0 === now) shown.push(e.kind); }
  assert.ok(shown.length >= 14 && shown.length <= 40, `${shown.length} in 30 minutes`);  // about one every 50-110 s
  assert.ok(shown.includes('content') && shown.every((k) => k === 'content' || k === 'investigate'));
  for (const q of [pet({ sleeping: true, fullness: 5 }), pet({ isEgg: () => true }), pet({ fullness: 40 })]) {
    const e2 = new Expressions(rng(1)); let n = 0;
    for (let now = 0; now <= 5 * 60000; now += 250) if (e2.feel('x', q, now)) n++;
    assert.equal(n, 0);  // asleep, an egg, or neither in need nor really content
  }
});
test('one portrait at a time: a need waits, a second reaction shrinks to its symbol, what matters more takes over', () => {
  const ex = new Expressions(rng(1));
  const a = ex.show('p1', 'discover', 0);
  assert.ok(a && !a.small);
  assert.equal(ex.show('w1', 'hungry', 100), null);          // a need waits...
  assert.ok(ex.ready('w1', 'hungry', 200));                  // ...and its minute has not started
  assert.equal(ex.show('w1', 'content', 100), null);
  const b = ex.show('w1', 'friendly', 100);                  // a reaction of no higher rank: just the symbol
  assert.ok(b && b.small);
  assert.equal(ex.active(150).filter((x) => !x.small).length, 1);
  const c = ex.show('w2', 'joined', 200);                    // joining matters more: the other one makes room
  assert.ok(c && !c.small && a.cut && a.until <= 200 + BUBBLE.fade);
  assert.equal(ex.active(200 + BUBBLE.fade + 1).filter((x) => !x.small).length, 1);
  // its own: something that matters less never replaces what it shows; the same thing isn't started again
  assert.equal(ex.show('w2', 'curious', 300), null);
  assert.equal(ex.show('w2', 'joined', 300), c);
  assert.equal(ex.of('w2', 200 + EXPR.joined.ms), null);     // and it ends
});
test('two Pokemon doing something together may both show their portraits; a third one may not', () => {
  const ex = new Expressions(rng(1));
  const a = ex.show('p1', 'social', 0, { with: 'w1' }), b = ex.show('w1', 'social', 0, { with: 'p1' });
  assert.ok(a && b && !a.small && !b.small);
  const c = ex.show('w2', 'curious', 50);
  assert.ok(c && c.small);
  assert.equal(ex.active(60).filter((x) => !x.small).length, 2);
  assert.equal(ex.show('w3', 'tired', 60), null);
  // greeting: a pair too, each with its own face
  const e2 = new Expressions(rng(1));
  assert.ok(!e2.show('p1', 'greet', 0, { with: 'w1' }).small && !e2.show('w1', 'friendly', 0, { with: 'p1' }).small);
});
test('some are only ever a symbol: "going there", and whatever is asked for small', () => {
  const ex = new Expressions(rng(1));
  assert.ok(ex.show('p1', 'ack', 0).small);
  assert.ok(ex.show('w1', 'curious', 0, { small: true }).small);
  assert.ok(!ex.show('w2', 'territorial', 0, { cool: 45000 }).small);
  assert.equal(ex.show('w2', 'territorial', 30000, { cool: 45000 }), null);  // not again so soon
  assert.ok(ex.show('w2', 'territorial', 46000, { cool: 45000 }));
});
test('bubbles pop in and fade out', () => {
  const e = { t0: 1000, until: 3000 };
  assert.ok(bubblePhase(e, 1000).scale < 0.7); assert.equal(bubblePhase(e, 1000 + BUBBLE.pop).scale, 1);
  assert.equal(bubblePhase(e, 2000).alpha, 1); assert.ok(bubblePhase(e, 2900).alpha < 0.5); assert.equal(bubblePhase(e, 3000).alpha, 0);
});
test('placing: above the head when there is room, beside it near the top, the edge or the interface, never off the round screen', () => {
  const size = BUBBLE.face, hud = [{ x: 233 - 108, y: 44, w: 216, h: 48 }];
  const mid = placeBubble({ x: 233, top: 250, bottom: 300, w: 40 }, size);
  assert.equal(mid.side, 'above'); assert.equal(mid.x, 233 - size / 2); assert.ok(mid.y + size <= 250);
  // right under the bars: beside it, on the screen, not on the bars and not on the Pokemon
  const body = { x: 233, top: 96, bottom: 150, w: 40 }, top = placeBubble(body, size, hud);
  assert.notEqual(top.side, 'above');
  assert.ok(fitsScreen(top.x, top.y, size)); assert.ok(top.y >= 92 || top.x >= 233 + 108 || top.x + size <= 233 - 108, "on the bars");
  assert.ok(top.x >= body.x + body.w / 2 || top.x + size <= body.x - body.w / 2);
  // near the left edge it goes to the right, and the other way round
  assert.equal(placeBubble({ x: 60, top: 150, bottom: 200, w: 40 }, size).side !== 'left', true);
  assert.equal(placeBubble({ x: 410, top: 150, bottom: 200, w: 40 }, size).side !== 'right', true);
  // anywhere a Pokemon can stand: always wholly on the round screen
  const r = rng(11);
  for (let i = 0; i < 4000; i++) {
    const an = r() * Math.PI * 2, d = r() * 205, x = 233 + Math.cos(an) * d, y = 233 + Math.sin(an) * d, h = 30 + r() * 70;
    for (const s of [BUBBLE.face, BUBBLE.symbol]) { const c = placeBubble({ x, top: y - h, bottom: y, w: 30 + r() * 40 }, s, hud); assert.ok(fitsScreen(c.x, c.y, s, 2), `off screen at ${x | 0},${y | 0}`); }
  }
});
test('placing: two bubbles of a pair standing side by side do not overlap, nor cover the other Pokemon', () => {
  const size = BUBBLE.face, r = rng(4);
  for (let i = 0; i < 500; i++) {
    const x = 120 + r() * 220, y = 190 + r() * 150, gap = 36 + r() * 20;
    const A = { x, top: y - 50, bottom: y, w: 34 }, B = { x: x + gap, top: y - 44, bottom: y, w: 30 };
    const bodies = [A, B].map((q) => ({ x: q.x - q.w / 2, y: q.top, w: q.w, h: q.bottom - q.top }));
    const a = placeBubble(A, size, [...bodies]), b = placeBubble(B, size, [...bodies, { x: a.x - 3, y: a.y - 3, w: size + 6, h: size + 6 }]);
    assert.ok(!overlap(a, b, size, size), `bubbles overlap at gap ${gap | 0}`);
    for (const c of [a, b]) for (const q of bodies) assert.ok(!(c.x < q.x + q.w && c.x + size > q.x && c.y < q.y + q.h && c.y + size > q.y), 'a bubble covers a Pokemon');
  }
});
test('Pokemon do not talk: no sentence is left where the habitat and the expedition made them speak; facts stay', () => {
  const src = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  for (const s of ["'That was fun!'", "'Hm?'", "'*sniff*'", "'Oh!'", 'tripSay', 'It seems happy to see you', 'It watches you with interest', 'It loved the berry']) assert.ok(!src.includes(s), `${s} is still there`);
  // the game still tells facts in words
  for (const s of ['found ${itemPhrase', 'A path to the', 'A wild ${DEX[e.dex].name}!', 'No berries here yet', 'wants to join you!', "'FRIENDLY'", "'CURIOUS'", "'TERRITORIAL'", 'Only a fight wins it over.', "joined! It is in the ${boxed(pet) ? 'PC' : 'pasture'}.", 'homes(game.ownedCount(), RULES.maxOwned'])
    assert.ok(src.includes(s), `${s} is gone`);
  // nowhere picks a line any more: the pasture shows feelings the same way (slice 7)
  for (const s of ['chatter', "'La la la~'", "'Play with me!'", "'I feel strange!'", 'a.say', 'nextSay', "'THANKS! Farewell'"]) assert.ok(!src.includes(s), `${s} is still there`);
  assert.ok(!/STR\.(FAREWELL|GOODBYE)\b/.test(src), 'a ceremony still speaks');
  assert.ok(!readFileSync(new URL('../js/gfx.js', import.meta.url), 'utf8').includes('export function bubble'), 'the speech bubble is gone');
  assert.match(src, /if \(!held\(p\) && !a\.pose && !p\.eating\(\)\) expr\.feel/);
});
