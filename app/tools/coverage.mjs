#!/usr/bin/env node
// Where each of the 151 can be got with the World Expansion on (js/regions.js):  node app/tools/coverage.mjs > app/ACQUISITION.md
import { DEX, DEX_EEVEE } from '../js/data.js';
import { RULES } from '../js/rules.js';
import { AREAS, AREA_IDS } from '../js/areas.js';
import { openRegions, REGIONS, regionOf } from '../js/regions.js';

RULES.world.on = true; openRegions();
const nice = (s) => s.toLowerCase().replace(/(^|[\s-])\w/g, (c) => c.toUpperCase());
export const wild = {}, from = {};
for (const id of AREA_IDS) { const all = AREAS[id].wild.reduce((n, e) => n + e.weight, 0); for (const e of AREAS[id].wild) (wild[e.dex] ??= []).push({ area: id, share: e.weight / all }); }
DEX.forEach((d, i) => { if (i && d.evolvesTo) from[d.evolvesTo] = i; }); for (const d of [DEX_EEVEE, 134, 135, 136].flat().filter((n) => n > 133)) from[d] = 133;
const legend = (d) => RULES.world.legends[d];
export const ways = (d) => ({ wild: wild[d] || [], evolve: from[d] || 0, legend: legend(d) || null, egg: DEX[d].rarity > 0 });
// can it be had without a random egg: met, special, or raised from one that can
export const sure = (d) => !!(wild[d] || legend(d) || (from[d] && sure(from[d])));
if (process.argv[1] && process.argv[1].endsWith('coverage.mjs')) {
  const all = DEX.map((_, i) => i).filter((i) => i > 0), eggOnly = all.filter((d) => !sure(d)), only = all.filter((d) => !wild[d] && !legend(d) && sure(d));
  const o = ['# Where to get all 151 (World Expansion V2, test version)', '', 'Made by `node app/tools/coverage.mjs > app/ACQUISITION.md` from js/regions.js: do not edit by hand. Provisional.', '',
    `- Met in the wild: ${all.filter((d) => wild[d]).length}`, `- Special encounters: ${all.filter(legend).length} (${all.filter(legend).map((d) => nice(DEX[d].name)).join(', ')})`, `- Only by evolving one that can be met: ${only.length}`, `- Only from random eggs: ${eggOnly.length}${eggOnly.length ? ` (${eggOnly.map((d) => DEX[d].name).join(', ')})` : ''}`, '',
    'Percent: how much of what shows up in that area is this one. Eggs stay as they are and can still hold everything marked.', '', '| # | Pokemon | In the wild | By evolving | Special | Eggs |', '|---|---|---|---|---|---|'];
  for (const d of all) {
    const w = ways(d), l = w.legend;
    o.push(`| ${d} | ${nice(DEX[d].name)} | ${w.wild.map((q) => `${nice(REGIONS[regionOf(q.area)].name)}: ${nice(AREAS[q.area].name)} ${Math.round(q.share * 100)}%`).join('; ') || '-'} | ${w.evolve ? `${nice(DEX[w.evolve].name)}${from[d] === 133 ? '' : ` at Lv ${DEX[w.evolve].evolveLevel}`}` : '-'} | ${l ? (l.area ? `${nice(AREAS[l.area].name)}, after a full journal page${l.after ? ' and the three birds' : ''}` : `A different place each day, after all ${l.marks} landmarks`) : '-'} | ${w.egg ? 'yes' : '-'} |`);
  }
  console.log(o.join('\n'));
}
