// How much does a species jump on an expedition? Runs the real expedition code (trek.js)
// for ten watched minutes with nobody tapping, and looks at what would be drawn each
// 50 ms: with the old rule (every look at something and every bit of social play loops
// the Hop animation) and with the species' own presentation (motion.js).
//   node tools/motion.mjs            the species that were looked at
//   node tools/motion.mjs 9 25 143   only these
import '../test/env.mjs';
import { readFileSync, existsSync } from 'node:fs';
import { v3, oldPet } from '../test/saves.mjs';
const { Game } = await import('../js/game.js');
const { Trek } = await import('../js/trek.js');
const { DEX } = await import('../js/data.js');
const { PmdMon, PMD_HOP, PMD_POSE, PMD_IDLE } = await import('../js/sprites.js');
const { present, riseOf, isWay, MOTION, profileOf } = await import('../js/motion.js');
const B = await import('../js/battle.js');

export function sprites(dex) {
  const m = new PmdMon(), file = (pre) => new URL(`../mons/${pre}${String(dex).padStart(3, '0')}.bin`, import.meta.url);
  m.parse(new Uint8Array(readFileSync(file('p'))));
  for (const k of ['w', 'd', 'x']) if (existsSync(file(k))) m.parse(new Uint8Array(readFileSync(file(k))));
  return m;
}
const NOW = () => Math.floor(Date.now() / 1000);
const save = (dex) => ({ v: 5, companion: 1, yard: { food: 40, seen: NOW() }, player: { ...v3().player, lastBondDay: 5, combat: 1 },
  pets: [{ ...oldPet({ uid: 1, nick: 'N' }), xp: 12, train: { hp: 1, atk: 30, def: 20, spe: 9 }, stages: [1, 2, 3], speciesId: dex, lv: 36 }] });

// one run: what the companion shows, 50 ms at a time. Returns totals in ms and counts.
export function watch(dex, seed, minutes = 10, area = 'entrance') {
  localStorage.clear(); localStorage.setItem('tp.save5', JSON.stringify(save(dex)));
  const g = new Game(); g.load(); g.dismissNews();
  Object.assign(g.companion, { energy: 100, fullness: 80, joy: 80, hygiene: 90, sleeping: false, ctype: DEX[dex].type1 || 'normal' });
  g.startTrip(area);
  const t = new Trek(B.rng(seed)), m = sprites(dex), epoch = NOW(), hop = m.acts[PMD_HOP];
  t.enter(area);
  const r = { oldBouts: 0, oldJumps: 0, oldAir: 0, plays: 0, jumps: 0, air: 0, top: 0, gestures: 0, walk: 0, stand: 0, events: [] };
  let wasOld = false, wasHop = false, wasAct = PMD_IDLE;
  for (let ms = 0; ms < minutes * 60000; ms += 50) {
    for (const e of t.update(g.world, g.bag, 1e6 + ms, 50, epoch + Math.floor(ms / 1000))) r.events.push(`${ms}:${e.kind}`);
    const p = t.a.pose;
    // before: looking and playing looped the Hop, cut at 650 ms
    const old = !!p && (p.act === 'investigate' || p.act === 'socialize');
    if (old) { if (!wasOld) r.oldBouts++; if (hop && riseOf(m, { act: PMD_HOP, t: p.t % 650, loop: true }) > 0) r.oldAir += 50; r.oldJumps += 50 / 650; }
    wasOld = old;
    // now
    const pr = p ? present(dex, m, p.act, p.t || 0, { ...p, now: 1e6 + ms, way: p.way || t.a.way }) : { act: PMD_IDLE };
    const isHop = pr.act === PMD_HOP, rise = isHop ? riseOf(m, pr) : 0;
    if (isHop && !wasHop) { r.plays++; if ((pr.lift ?? 1) > 0 && Math.max(...hop.rise) > 0) r.jumps++; }
    if (rise > 0) { r.air += 50; r.top = Math.max(r.top, rise); }
    if (pr.act !== wasAct && pr.act !== PMD_IDLE && !isHop && !(p && isWay(p.act)) && pr.frame === undefined && !pr.done) r.gestures++;
    if (p && isWay(p.act)) r.walk += 50; else if (!isHop) r.stand += 50;
    wasHop = isHop; wasAct = pr.act;
  }
  return r;
}
export function measure(dex, runs = 20, minutes = 10) {
  const all = []; for (let seed = 1; seed <= runs; seed++) all.push(watch(dex, seed, minutes));
  const avg = (k) => all.reduce((s, o) => s + o[k], 0) / all.length;
  return { dex, name: DEX[dex].name, preset: profileOf(dex).preset, oldBouts: avg('oldBouts'), oldJumps: avg('oldJumps'), oldAir: avg('oldAir') / 1000, plays: avg('plays'), jumps: avg('jumps'),
    air: avg('air') / 1000, top: Math.max(...all.map((o) => o.top)), gestures: avg('gestures'), walk: avg('walk') / (minutes * 600), stand: avg('stand') / (minutes * 600) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const which = process.argv.slice(2).map(Number).filter(Boolean);
  const list = which.length ? which : [9, 25, 1, 6, 143, 92, 17, 23, 133, 19, 95, 50];
  const w = (s) => process.stdout.write(s + '\n');
  w('Ten watched minutes in the Forest Entrance, nobody tapping, 20 runs each (averages).');
  w('BEFORE: every look and every play looped the Hop. NOW: what the species shows.');
  w('');
  w('species       preset   | before: bouts jumps in-air | now: Hop-plays jumps in-air top  gestures  walks stands');
  for (const dex of list) {
    const r = measure(dex), f = (v, n = 1) => v.toFixed(n).padStart(6);
    w(`${r.name.padEnd(13)} ${r.preset.padEnd(8)} | ${f(r.oldBouts)} ${f(r.oldJumps, 0)} ${f(r.oldAir)} s | ${f(r.plays)}     ${f(r.jumps)} ${f(r.air)} s ${String(Math.round(r.top)).padStart(2)}px ${f(r.gestures)}   ${f(r.walk, 0)}% ${f(r.stand, 0)}%`);
  }
  w('');
  w('Hop-plays: times the native Hop animation is played, each once and to its end.');
  w('jumps: those of them that leave the ground. top: highest point, in sprite pixels.');
}
