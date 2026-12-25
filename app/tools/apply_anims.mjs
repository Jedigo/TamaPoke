#!/usr/bin/env node
// Makes a configuration exported from the Animation Studio the published one: checks it and
// writes app/anims.json. Then commit and deploy as usual.
//   node app/tools/apply_anims.mjs ~/Downloads/anims.json          # check and write
//   node app/tools/apply_anims.mjs ~/Downloads/anims.json --check  # only check
import { readFileSync, writeFileSync } from 'node:fs';
import { ACTIVITIES, cleanConfig, resolve } from '../js/anims.js';

const [file, flag] = process.argv.slice(2);
if (!file) { console.error('Which file? node app/tools/apply_anims.mjs anims.json'); process.exit(2); }
const index = JSON.parse(readFileSync(new URL('../mons/native.json', import.meta.url))), problems = [];
let cfg;
try { cfg = cleanConfig(JSON.parse(readFileSync(file, 'utf8')), problems); } catch (e) { console.error(`Not used: ${e.message}`); process.exit(1); }
for (const p of problems) console.log(`left out: ${p}`);
const known = new Set(Object.values(index).flatMap((t) => Object.keys(t)));
for (const [who, t] of [['all species', cfg.global], ...Object.entries(cfg.species).map(([k, t]) => [`#${k}`, t])]) for (const [id, a] of Object.entries(t)) {
  for (const n of [...a.anims.map((e) => e.anim), ...(a.fallback || [])]) if (!known.has(n)) console.log(`${who}, ${id}: no species has an animation "${n}"`);
}
for (const { id, name } of ACTIVITIES) {
  const idle = Object.keys(index).filter((d) => resolve(cfg, +d, id, (n) => !!index[d][n])?.level === 'idle');
  if (idle.length) console.log(`${name}: ${idle.length} species have none of the assigned animations and stand in Idle`);
}
const own = Object.values(cfg.species).reduce((n, t) => n + Object.keys(t).length, 0);
console.log(`${Object.keys(cfg.global).length} activities for all species, ${own} for single species`);
if (flag === '--check') process.exit(0);
writeFileSync(new URL('../anims.json', import.meta.url), `${JSON.stringify(cfg, null, 1)}\n`);
console.log('Written to app/anims.json');
