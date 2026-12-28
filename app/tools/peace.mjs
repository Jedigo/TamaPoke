#!/usr/bin/env node
// How long to the top level without a fight, compared with fighting (js/world.js):  node app/tools/peace.mjs
import { RULES } from '../js/rules.js';
import { PATTERNS, paceOf } from './balance.mjs';
import { addXp, wildXp, trainingXp } from '../js/growth.js';
import { peaceXp, notePeace } from '../js/world.js';
import { openRegions, REGION_IDS } from '../js/regions.js';
import { AREAS, AREA_IDS } from '../js/areas.js';
import { rng } from '../js/battle.js';

RULES.world.on = true; openRegions();
// what somebody does on a day without any fight or training: how often, spread over the day by the hour
export const PEACEFUL = {
  'casual check-ins': { meal: 2, bath: 1, clean: 1, toy: 1, gather: 4, find: 1, treasure: 1, befriend: 1, guest: 1, treat: 1, once: 0.6 },
  'regular play': { meal: 3, bath: 1, clean: 2, toy: 3, gather: 10, find: 3, treasure: 2, befriend: 3, guest: 4, treat: 2, once: 1.5 },
  'very active': { meal: 4, bath: 2, clean: 4, toy: 4, gather: 24, find: 8, treasure: 4, befriend: 7, guest: 9, treat: 4, once: 5 },
};
export function peacePace(day, rnd = rng(7)) {
  const p = { lv: 1, xp: 0 }, T0 = 1.8e9, hit = {}, kinds = {}; let d = 0, once = 0, seen = 0;
  const add = (n, k) => { kinds[k] = (kinds[k] || 0) + n; const r = addXp(p.lv, p.xp, n); p.lv = r.level; p.xp = r.xp; };
  const best = () => { const l = AREA_IDS.map((id) => AREAS[id].levels).filter(([lo]) => lo <= p.lv + 3); return l[l.length - 1 - Math.floor(rnd() * Math.min(3, l.length))]; };
  for (; p.lv < RULES.growth.maxLevel && d < 1000; d++) {
    for (const [k, n] of Object.entries(day)) if (k !== 'once') for (let i = 0; i < n; i++) {
      const now = T0 + d * 86400 + Math.round((8 + (12 * (i + 0.5)) / n) * 3600), [lo, hi] = best(), x = peaceXp(p, k, now, k === 'befriend' ? lo + Math.floor(rnd() * (hi - lo + 1)) : 0);
      if (x) { notePeace(p, k, now); add(x, k); }
    }
    // landmarks, areas and species: each only once, 30 + 29 + about 120 in all
    for (once += day.once; once >= 1 && seen < 179; once--, seen++) { const k = ['mark', 'area', 'species', 'species', 'species', 'species'][seen % 6]; add(peaceXp(p, k, T0 + d * 86400), k); }
    for (const m of RULES.growth.milestones) if (p.lv >= m && !hit[m]) hit[m] = d + 1;
  }
  return { days: d, hit, kinds };
}
if (process.argv[1].endsWith('peace.mjs')) {
  console.log('Days to reach a level: fighting and training (as before) | only in peace');
  for (const k of Object.keys(PATTERNS)) {
    const a = paceOf(PATTERNS[k], rng(5)), b = peacePace(PEACEFUL[k]), all = Object.values(b.kinds).reduce((n, v) => n + v, 0);
    console.log(`${k.padEnd(18)} ${RULES.growth.milestones.map((m) => `Lv${m}: ${a[m].day} | ${b.hit[m]}`).join('   ')}`);
    console.log(`${''.padEnd(18)} peaceful XP from ${Object.entries(b.kinds).sort((x, y) => y[1] - x[1]).map(([q, n]) => `${q} ${Math.round((100 * n) / all)}%`).join(', ')}`);
  }
}
