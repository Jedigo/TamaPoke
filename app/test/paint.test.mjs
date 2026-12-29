// The painted pictures (paint.js, paintlist.js, art/): every name the game asks for is there, and the sheets fit the list
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { LIST, SCENERY } from '../js/paintlist.js';
import { pickArt, paint, shapeOf } from '../js/paint.js';
import { FLAVORS } from '../js/cakepop.js';
import { MARK_ART } from '../js/regionart.js';
import { AREAS } from '../js/areas.js';

const names = new Set(LIST.map((e) => e[0])), root = new URL('..', import.meta.url), code = readdirSync(new URL('js/', root)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(`js/${f}`, root), 'utf8')).join('\n');

test('painted pictures: each name is there once, and every one the code names is known', () => {
  assert.equal(names.size, LIST.length);
  const asked = [...code.matchAll(/\b(?:paint|stand)\(\w+, '([a-z0-9-]+)'/g)].map((m) => m[1]); assert.ok(asked.length > 40);
  assert.deepEqual(asked.filter((n) => !names.has(n)), []);
  for (const f of FLAVORS) for (const n of [`pop-${f}`, `frosted-${f}`, `crumb-${f}`, `ball-${f}-1`, `ball-${f}-2`, `ball-${f}-3`]) assert.ok(names.has(n), n);
  for (const [id, a] of Object.entries(AREAS)) for (const m of a.marks || []) assert.ok(names.has(MARK_ART[m.kind]), `${id}: ${m.kind}`);
});
test('painted pictures: the files are there, in the list for offline use, and as big as the list needs', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of readdirSync(new URL('art/', root))) assert.ok(sw.includes(`'art/${f}'`), f);
  for (const k of [32, 64, 128, 256]) {
    const b = readFileSync(new URL(`art/${k}.webp`, root)), n = k < 256 ? LIST.length : SCENERY; assert.ok(existsSync(new URL(`art/${k}.webp`, root))); assert.equal(b.toString('latin1', 12, 16), 'VP8X');
    assert.deepEqual([b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1], [12 * k, Math.ceil(n / 12) * k]);
  }
});
test('painted pictures: the size that fits, never one that has not come; without any, the caller draws its own', () => {
  const all = new Set([32, 64, 128, 256]);
  assert.equal(pickArt(20, 0, all), 32); assert.equal(pickArt(100, 0, all), 128); assert.equal(pickArt(900, 0, all), 256); assert.equal(pickArt(900, SCENERY, all), 128);
  assert.equal(pickArt(100, 0, new Set([32])), 32); assert.equal(pickArt(100, 0, new Set()), undefined);
  assert.equal(paint({}, 'herb', 0, 0, 10), false); assert.deepEqual(shapeOf('flower-arch'), [1, 1]);
  for (const a of ['blue', 'yellow', 'pink', 'empty']) assert.deepEqual(shapeOf(`berry-bush-${a}`), shapeOf('berry-bush-blue'));  // nothing jumps when it is picked
});
test('the boards have their own version of some files: the same names in both', () => {
  const names = (f) => [...readFileSync(new URL(f, import.meta.url), 'utf8').matchAll(/^(?:.*; )?export (?:const|function) (\w+)/gm)].map((m) => m[1]).sort();
  for (const n of ['paint', 'trainerpic']) assert.deepEqual(names(`../../device/${n}.js`), names(`../js/${n}.js`), n);
});
