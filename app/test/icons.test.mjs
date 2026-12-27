// The drawn pictures (js/icons.js): every name has its source and its place, every sheet is there and kept for offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

globalThis.document ??= { getElementById: () => ({ getContext: () => ({}) }), createElement: () => ({ getContext: () => ({}) }) };
const { NAMES, SHEETS, DRINKS, COLS, pickSheet, art } = await import('../js/icons.js');
const { RECIPES } = await import('../js/cafe.js'), { ITEM_IDS } = await import('../js/items.js');
const file = (p) => new URL(`../${p}`, import.meta.url), text = (p) => readFileSync(file(p), 'utf8');

test('the list of pictures is the one the sheets are made from, and each has its source', () => {
  assert.deepEqual(text('tools/icon_sheets.py').match(/NAMES = """([^"]*)"""/)[1].split(/\s+/), NAMES);
  assert.deepEqual(readdirSync(file('tools/icon_src/')).sort(), NAMES.map((n) => `${n}.png`).sort());
});
test('every sheet is there in its size, and kept for offline', () => {
  const sw = text('sw.js');
  for (const k of SHEETS) {
    const b = readFileSync(file(`icons/${k}.png`)), n = k < 256 ? NAMES.length : DRINKS;
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [COLS * k, Math.ceil(n / COLS) * k]); assert.ok(sw.includes(`'icons/${k}.png'`), `${k}`);
  }
  for (const f of ['icons', 'itemicon']) assert.ok(sw.includes(`'js/${f}.js'`));
});
test('every drink, bag item and app has a picture', () => {  // MORE and the PC are drawn in code
  assert.deepEqual(NAMES.slice(0, DRINKS), Object.keys(RECIPES).map((id) => `drink_${id}`));
  for (const id of ITEM_IDS) assert.ok(NAMES.includes(`berry_${id}`), id);
  const src = text('js/main.js'), apps = [...src.slice(src.indexOf('const APPS = ['), src.indexOf('const APP_PAGES')).matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
  for (const id of apps) if (id !== 'more' && id !== 'pc') assert.ok(NAMES.includes(`app_${{ gallery: 'pokedex', card: 'stats' }[id] || id}`), id);
});
test('the smallest sheet that is big enough is drawn; the biggest only has drinks', () => {
  const all = new Set(SHEETS);
  assert.deepEqual([20, 34, 60, 100, 200].map((px) => pickSheet(px, 9, all)), [32, 32, 64, 144, 144]);
  assert.equal(pickSheet(200, 0, all), 256); assert.equal(pickSheet(200, 0, new Set([32])), 32); assert.equal(pickSheet(20, 0, new Set()), undefined);
});
test('without the pictures nothing breaks: art says no and the stand-in is drawn', () => { assert.equal(art('need_food', 0, 0, 20), false); assert.equal(art('nothing', 0, 0, 20), false); });
