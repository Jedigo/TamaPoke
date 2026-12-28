// Wild Pokemon of the areas (DESIGN.md §7f-7g). Pure logic over the world of explore.js.
//
// They are inhabitants: each area has its own comings and goings, by the clock, whether
// anybody is there or not. Nothing here depends on taps, on entering an area or on
// reloading, so none of that can make a new one appear or bring a rare one back.
//
// In each area's node (explore.js):
//   wild   [{ id, dex, lv, type, behavior, hidden, spot, until, friend, socialAt, fed }]
//          hidden: it sits in the rustling grass at grass spot `spot` until somebody looks.
//          type: one of the species' types, fixed when it arrives (preview = fight).
//   finds  [{ id, item, spot, until }]   something lying in the grass
//   next   when the next one arrives (epoch);  seq: counter for ids
import { RULES } from './rules.js';
import { DEX } from './data.js';
import { AREAS } from './areas.js';
import { SPECIES_TYPES } from './types.js';
import { ITEMS, canUse, takeItem, addItem, count } from './items.js';
import { makeFighter, fighterFromPet, simulate, whyCantFight } from './battle.js';
import { wildXp } from './growth.js';
import { learnedBetween } from './moves.js';
import { node, minuteSeconds, maxHp, awayLog, markMet, friendMax } from './explore.js';
import { worldOn, callLegends, isLegend, legendGot, peacefulPlace } from './world.js';

const X = () => RULES.explore;
const between = ([lo, hi], rand) => lo + rand() * (hi - lo);
const pickInt = ([lo, hi], rand) => lo + Math.floor(rand() * (hi - lo + 1));
const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const c100 = (v) => Math.max(0, Math.min(100, v));
function weighted(list, rand) {
  let r = rand() * list.reduce((n, e) => n + e.weight, 0);
  for (const e of list) { r -= e.weight; if (r < 0) return e; }
  return list[list.length - 1];
}

export const wildOf = (w, area) => node(w, area).wild || [];
export const findsOf = (w, area) => node(w, area).finds || [];
// one of the trip's area
export const wildById = (w, id) => (w.trip ? wildOf(w, w.trip.area).find((x) => x.id === id) || null : null);
// what rustles in the grass of an area: hidden Pokemon and things, not told apart
export const rustlesOf = (w, area) => [...findsOf(w, area), ...wildOf(w, area).filter((x) => x.hidden)].map((x) => ({ id: x.id, spot: x.spot }));

// ---- comings and goings
// Brings an area up to `now`: who left, who arrived. Returns true if anything changed.
// One that is ready to join stays while the expedition is in its area.
export function refreshWild(w, area, now, rand = Math.random) {
  const c = X().wild, A = AREAS[area], n = node(w, area), M = minuteSeconds();
  n.wild ??= []; n.finds ??= [];
  let changed = false;
  const here = !!w.trip && w.trip.area === area;
  const leave = (at) => {
    const a = n.wild.length + n.finds.length;
    n.wild = n.wild.filter((x) => x.until > at || (here && x.friend >= friendMax(x)));
    n.finds = n.finds.filter((f) => f.until > at);
    if (n.wild.length + n.finds.length !== a) changed = true;
  };
  // nobody looked for a long time: only the last stretch matters, the rest has left again
  const from = now - (c.stayMin[1] + c.everyMin[1]) * M;
  if (!(n.next >= from)) { n.next = from + rand() * c.everyMin[0] * M; changed = true; }
  while (n.next <= now) {
    const at = n.next;
    leave(at);
    arrive(n, A, area, at, rand);
    n.next = at + between(c.everyMin, rand) * M;
    changed = true;
  }
  leave(now);
  if (worldOn() && callLegends(w, area, now, M)) changed = true;
  return changed;
}
function arrive(n, A, area, at, rand) {
  const c = X().wild, M = minuteSeconds();
  const free = A.grass.map((_, i) => i).filter((i) => !n.finds.some((f) => f.spot === i) && !n.wild.some((x) => x.hidden && x.spot === i));
  const id = `${area[0]}${(n.seq = (n.seq || 0) + 1)}`, until = Math.round(at + between(c.stayMin, rand) * M);
  if (rand() < c.findShare) {  // something lying in the grass
    if (n.finds.length < c.maxFinds && free.length) n.finds.push({ id, item: weighted(A.finds, rand).item, spot: pick(free, rand), until });
    return;
  }
  if (n.wild.length >= c.max) return;
  const e = weighted(A.wild, rand);
  const hidden = !!e.hidden && free.length > 0 && (!e.visible || rand() < c.hiddenShare);
  if (!hidden && !e.visible) return;
  n.wild.push({
    id, dex: e.dex, lv: pickInt([e.min, e.max], rand), type: pick(SPECIES_TYPES[e.dex], rand), behavior: e.behavior,
    hidden, spot: hidden ? pick(free, rand) : Math.floor(rand() * A.grass.length), until, friend: 0, socialAt: 0, fed: 0,
  });
}

// The companion looked into rustling grass of the trip's area: a thing goes into the bag, a
// Pokemon comes out. Null if there was nothing (anymore).
export function lookInGrass(w, bag, id) {
  const t = w.trip;
  if (!t) return null;
  const n = node(w, t.area), f = (n.finds || []).find((x) => x.id === id);
  if (f) {
    n.finds = n.finds.filter((x) => x !== f);
    const got = addItem(bag, f.item, 1);
    t.found[f.item] = (t.found[f.item] || 0) + got;
    return { kind: 'found', item: f.item, n: got };
  }
  const x = (n.wild || []).find((y) => y.id === id && y.hidden);
  if (!x) return null;
  x.hidden = false;
  return { kind: 'reveal', id, dex: x.dex };
}
// The player is looking at one: it won't wander off in the middle of that.
export function meet(w, id, now) {
  const x = wildById(w, id);
  if (!x || x.hidden) return null;
  x.until = Math.max(x.until, Math.round(now + X().wild.meetHoldMin * minuteSeconds()));
  return x;
}

// ---- fights (DESIGN.md §7f): Combat V1 as it is; only the companion's HP carries over
const wildTraining = () => { const t = X().wild.training; return { hp: t, atk: t, def: t, spe: t }; };
export const foeOf = (x) => ({ ...makeFighter(x.dex, x.lv, wildTraining(), { type: x.type }), name: DEX[x.dex].name, shiny: false, cond: 0, stage: { boss: false, last: false }, wild: true });
export function meOf(w, p) {
  const f = fighterFromPet(p);
  return { ...f, hp: Math.max(1, Math.min(f.maxHp, Math.round(w.trip.hp))) };
}
export function whyCantBattle(w, p, id) {
  const x = wildById(w, id);
  if (!w.trip || w.trip.uid !== p.uid) return 'Not on an expedition';
  if (!x || x.hidden) return 'It is gone';
  if (peacefulPlace(w.trip.area)) return 'No fights here';
  return whyCantFight(p);
}
// Only ever called when the player said FIGHT. Resolved and applied at once, like a ladder
// fight: showing it again or closing the app can't change or repeat anything. The ladder,
// its stages and records are not touched. Returns {error} or what the screen plays back.
export function fightWild(w, p, id, rand = Math.random) {
  const error = whyCantBattle(w, p, id);
  if (error) return { error };
  const t = w.trip, x = wildById(w, id), b = RULES.battle;
  const me = meOf(w, p), foe = foeOf(x), sim = simulate(me, foe, rand), won = sim.winner === 0;
  t.hp = sim.events.length ? sim.events[sim.events.length - 1].hp[0] : me.hp;
  const r = won ? b.win : b.lose;
  p.energy = c100(p.energy - b.cost.energy);
  p.fullness = c100(p.fullness - b.cost.fullness);
  p.joy = c100(p.joy + r.joy);
  p.bond = c100(p.bond + r.bond);
  t.fights = (t.fights || 0) + 1;
  if (won) {  // it is beaten: gone from the area, and the player may take it along (see offer)
    t.wins = (t.wins || 0) + 1;
    const n = node(w, t.area);
    n.wild = n.wild.filter((y) => y !== x);
    t.offer = { id: x.id, dex: x.dex, lv: x.lv };
  }
  const from = p.lv, xp = p.gainXp(wildXp(from, x.lv, won));
  return {
    me, foe, sim, won, fainted: t.hp <= 0, wild: { ...x }, hp: t.hp, maxHp: maxHp(p),
    reward: { ...xp, learned: learnedBetween(p.speciesId, from, p.lv).map((m) => m.name), bond: r.bond, joy: r.joy },
  };
}

// ---- healing: only when the player says so, never by itself
export const healOf = (p, id) => (ITEMS[id] && ITEMS[id].effect.heal ? Math.max(1, Math.round(maxHp(p) * ITEMS[id].effect.heal)) : 0);
export function whyCantUse(w, p, bag, id) {
  const t = w.trip;
  if (!t || !p || t.uid !== p.uid) return 'For expeditions';
  if (!canUse(id, 'trip') || !healOf(p, id)) return "Can't be used here";
  if (t.hp >= maxHp(p)) return 'HP is already full';
  return '';
}
// Returns {error} or {healed, hp}. One berry, taken only if it helps.
export function useItem(w, p, bag, id) {
  const error = whyCantUse(w, p, bag, id);
  if (error) return { error };
  if (!takeItem(bag, id, 1)) return { error: 'None left' };
  const t = w.trip, before = t.hp;
  t.hp = Math.min(maxHp(p), t.hp + healOf(p, id));
  return { healed: t.hp - before, hp: t.hp };
}

// ---- friendship (DESIGN.md §7h): of one wild Pokemon, for as long as it is around. Playing
// takes a while and then needs a pause, so tapping fast fills nothing; a berry is the
// player's to give. A territorial one can only be won over in a fight.
export const canBefriend = (x) => x.behavior !== 'territorial';
export const wantsToJoin = (x) => canBefriend(x) && x.friend >= friendMax(x);
const around = (w, id) => { const x = wildById(w, id); return x && !x.hidden ? x : null; };
export function whyCantSocial(w, id, now) {
  const x = around(w, id);
  if (!x) return 'It is gone';
  if (!canBefriend(x)) return 'It keeps its distance';
  if (wantsToJoin(x)) return 'It already wants to join';
  if (now < x.socialAt + (isLegend(x.dex) ? RULES.world.trustMin : X().friend.socialMin) * minuteSeconds()) return 'Give it a moment';
  return '';
}
// The two played together. Returns null or {kind: 'social', id, dex, friend, ready}.
export function social(w, id, now) {
  if (whyCantSocial(w, id, now)) return null;
  const x = around(w, id);
  x.friend++; x.socialAt = now;
  return { kind: 'social', id, dex: x.dex, ...(worldOn() && { lv: x.lv }), friend: x.friend, ready: wantsToJoin(x) };
}
export function whyCantFeed(w, bag, id, item) {
  const x = around(w, id);
  if (!x) return 'It is gone';
  if (!canBefriend(x)) return 'It keeps its distance';
  if (!canUse(item, 'encounter') || !ITEMS[item].effect.friendship) return "It doesn't want that";
  if (wantsToJoin(x)) return 'It already wants to join';
  if (x.fed >= X().friend.feedMax) return 'It has had enough berries';
  if (count(bag, item) < 1) return 'None left';
  return '';
}
// Only ever called when the player said so: one berry from the bag, one step of friendship.
export function feed(w, bag, id, item) {
  const error = whyCantFeed(w, bag, id, item);
  if (error) return { error };
  if (!takeItem(bag, item, 1)) return { error: 'None left' };
  const x = around(w, id);
  x.friend = Math.min(friendMax(x), x.friend + ITEMS[item].effect.friendship); x.fed++;
  return { kind: 'fed', id, dex: x.dex, ...(worldOn() && { lv: x.lv }), friend: x.friend, ready: wantsToJoin(x) };
}

// ---- joining (DESIGN.md §7h). Two ways, the same result: one beaten in a fight (the
// trip's `offer`, until the player has decided) or one whose friendship is full. Always the
// player's yes, always certain if there is room. Returns {dex, lv} and takes it out of the
// area, or null: the Game makes the pet.
export const joinable = (w, id) => {
  const t = w.trip;
  if (!t) return null;
  if (t.offer && t.offer.id === id) return t.offer;
  const x = around(w, id);
  return x && wantsToJoin(x) ? x : null;
};
export function takeAlong(w, id) {
  const t = w.trip, x = joinable(w, id);
  if (!x) return null;
  if (t.offer && t.offer.id === id) t.offer = null;
  else { const n = node(w, t.area); n.wild = n.wild.filter((y) => y.id !== id); }
  t.joined = [...(t.joined || []), x.dex]; legendGot(w, x.dex);
  return { dex: x.dex, lv: x.lv };
}
// "Continue" after a fight: it runs off for good
export function declineOffer(w) { if (w.trip) w.trip.offer = null; }

// ---- a minute nobody watched: it may look into rustling grass or make friends. It never
// fights, never uses anything from the bag, never takes anybody along, never goes anywhere.
export function wildMinute(w, p, bag, now, rand = Math.random) {
  const t = w.trip;
  if (!t || t.uid !== p.uid) return null;
  const c = X().auto, rustles = rustlesOf(w, t.area);
  if (rustles.length && rand() < c.rustle) {
    const e = lookInGrass(w, bag, pick(rustles, rand).id);
    if (!e) return null;
    const a = awayLog(t, now);
    if (e.kind === 'found') a.items[e.item] = (a.items[e.item] || 0) + e.n;
    else { markMet(w, e.dex); if (!a.seen.includes(e.dex)) a.seen.push(e.dex); }
    return e;
  }
  const pals = wildOf(w, t.area).filter((x) => !whyCantSocial(w, x.id, now));
  if (pals.length && rand() < c.social) {
    const e = social(w, pick(pals, rand).id, now), a = awayLog(t, now);
    if (!a.friends.includes(e.dex)) a.friends.push(e.dex);
    return e;
  }
  return null;
}
