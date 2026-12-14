// Emotion portraits: the packed files, which emotions each species really has, and what
// is shown when one is missing (never a made-up portrait, never another species' face).
import './env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const { FACES, FACE_ALT, FACE_PX, parseFaces, resolveFace, faceMask, hasFace, usesShinyFaces } = await import('../js/faces.js');
const { FACE_MASK, FACE_MASK_SHINY } = await import('../js/facedata.js');

const file = (dex, shiny) => new URL(`../mons/f${shiny ? 's' : ''}${String(dex).padStart(3, '0')}.bin`, import.meta.url);
const bits = (m) => FACES.filter((_, i) => (m >> i) & 1);
const ALL = (1 << FACES.length) - 1;

test('every species has a file for normal and shiny, 40x40, holding exactly the emotions of the table', () => {
  for (let dex = 1; dex <= 151; dex++) for (const shiny of [false, true]) {
    const set = parseFaces(new Uint8Array(readFileSync(file(dex, shiny))));
    assert.equal(set.w, FACE_PX); assert.equal(set.h, FACE_PX);
    assert.deepEqual(Object.keys(set.faces).sort(), bits((shiny ? FACE_MASK_SHINY : FACE_MASK)[dex]).sort(), `#${dex}${shiny ? ' shiny' : ''}`);
    for (const [name, f] of Object.entries(set.faces)) {
      assert.equal(f.idx.length, 1600);
      const n = f.pal.length / 3;
      assert.ok(n >= 2 && n <= 255 && f.idx.every((v) => v < n), `#${dex} ${name}: ${n} colours`);
    }
  }
});
test('coverage as found upstream: a Normal face for all, all 16 for 110 species, only Normal for 22', () => {
  const one = [], part = [];
  let full = 0;
  for (let dex = 1; dex <= 151; dex++) {
    assert.ok(FACE_MASK[dex] & 1, `#${dex} has no Normal face`); assert.ok(FACE_MASK_SHINY[dex] & 1, `#${dex} has no shiny Normal face`);
    if (FACE_MASK[dex] === ALL) full++; else if (FACE_MASK[dex] === 1) one.push(dex); else part.push(dex);
  }
  assert.equal(full, 110); assert.equal(one.length, 22); assert.equal(part.length, 19);
  assert.deepEqual(bits(FACE_MASK[17]), ['Normal', 'Worried']);  // Pidgeotto
  assert.ok(one.includes(68) && one.includes(144));              // Machamp, Articuno
  assert.equal(FACE_MASK_SHINY.filter((m) => m === ALL).length, 108);
});
test('a missing emotion: the nearest in meaning, then Normal (the symbol must tell), never nothing while a face exists', () => {
  assert.deepEqual(resolveFace(25, false, 'Joyous'), { face: 'Joyous', how: 'exact' });
  assert.deepEqual(resolveFace(17, false, 'Worried'), { face: 'Worried', how: 'exact' });
  assert.deepEqual(resolveFace(17, false, 'Sigh'), { face: 'Worried', how: 'alt' });     // tired Pidgeotto: troubled, not blank
  assert.deepEqual(resolveFace(17, false, 'Sad'), { face: 'Worried', how: 'alt' });
  assert.deepEqual(resolveFace(17, false, 'Joyous'), { face: 'Normal', how: 'normal' });  // nothing pleased to show
  assert.deepEqual(resolveFace(17, false, 'Angry'), { face: 'Normal', how: 'normal' });
  for (const want of FACES.slice(1)) assert.deepEqual(resolveFace(68, false, want), { face: 'Normal', how: 'normal' });  // Machamp: Normal only
  assert.deepEqual(resolveFace(68, false, 'Normal'), { face: 'Normal', how: 'exact' });
  assert.deepEqual(resolveFace(25, false, 'Happy', 0), { face: null, how: 'none' });
  assert.throws(() => resolveFace(25, false, 'Curious'));  // no such portrait upstream: not invented
  // for every species and every emotion: what is shown exists in its own file
  for (let dex = 1; dex <= 151; dex++) for (const shiny of [false, true]) for (const want of FACES) {
    const r = resolveFace(dex, shiny, want);
    assert.ok(r.face && hasFace(dex, shiny, r.face), `#${dex} ${want}`);
    if (r.how === 'exact') assert.equal(r.face, want);
    if (r.how === 'alt') assert.ok(FACE_ALT[want].includes(r.face));
  }
});
test('a fallback never says the opposite: pleased stays pleased, troubled stays troubled', () => {
  const side = { Happy: '+', Joyous: '+', Inspired: '+', Worried: '-', Sad: '-', Sigh: '-', Crying: '-', 'Teary-Eyed': '-', Angry: 'x', Determined: 'x', Pain: 'h', Dizzy: 'h' };
  for (const [want, alts] of Object.entries(FACE_ALT)) {
    assert.ok(!alts.includes(want) && !alts.includes('Normal'));
    for (const a of alts) { assert.ok(FACES.includes(a)); if (side[want] && side[a]) assert.equal(side[a], side[want], `${want} -> ${a}`); }
  }
});
test('shiny Pokemon keep their colours: the shiny set is used, with its own coverage', () => {
  assert.ok(usesShinyFaces(25, true)); assert.ok(!usesShinyFaces(25, false));
  assert.equal(faceMask(25, true), FACE_MASK_SHINY[25]);
  const dex = FACE_MASK_SHINY.findIndex((m, i) => i && m !== FACE_MASK[i]);  // a species whose shiny set differs
  assert.ok(dex > 0);
  const lost = bits(FACE_MASK[dex] & ~FACE_MASK_SHINY[dex])[0];
  if (lost) assert.notEqual(resolveFace(dex, true, lost).how, 'exact');
  const a = parseFaces(new Uint8Array(readFileSync(file(25, false)))).faces.Normal, b = parseFaces(new Uint8Array(readFileSync(file(25, true)))).faces.Normal;
  assert.notDeepEqual([...a.pal], [...b.pal]);
});
test('offline: every module the page loads is in the service worker shell; portraits are cached like sprites; credits ship with the app', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(new URL('../js/', import.meta.url))) assert.ok(sw.includes(`'js/${f}'`), `${f} is not precached`);
  assert.match(sw, /includes\('\/mons\/'\)/);
  const credits = readFileSync(new URL('../portrait-credits.txt', import.meta.url), 'utf8');
  assert.match(credits, /CC BY-NC 4\.0/); assert.match(credits, /^025: CHUNSOFT/m); assert.match(credits, /^151: /m);
  assert.ok(existsSync(new URL('../../CREDITS.md', import.meta.url)));
});
