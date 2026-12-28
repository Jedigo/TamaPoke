// Expeditions (DESIGN.md §7d-h): the explored world and the trip the companion is on. Pure
// logic over plain objects: no drawing, no storage. The clock is passed in (epoch seconds),
// so the same rules run with the app open or closed and can be tested.
//
// world (in the save, shared by all pets):
//   areas  ids of the areas found so far: for good, starting points of later trips
//   paths  ids of the pathways found so far (areas.js pathId): for good
//   nodes  what varies in each area, with its own times, so leaving and coming back never
//          makes anything new: { [area]: { bushes: { [bushId]: epoch when it has berries again },
//          wild, finds, next, seq } }  (the last four: wild.js)
//   trip   the expedition in progress, or null:
//          { uid, area, since, hp, found: {item: n}, fights, wins, joined: [dex],
//            offer: null | {id, dex, lv}   a beaten wild Pokemon the player may take along
//            away: null | {since, items: {item: n}, paths: [area], seen: [dex], friends: [dex]} }
//          `away` collects what happened while nobody watched, for the summary
//   report what the last trip brought, until the player has seen it:
//          { uid, reason: 'home' | 'tired' | 'fainted', area, mins, found, wins, joined, away,
//            guest: null | {id, dex, lv}   a wild friend that came home with it and may join }
import { RULES } from './rules.js';
import { AREAS, START_AREA, pathId } from './areas.js';
import { addItem, ITEMS } from './items.js';
import { DEX } from './data.js';
import { SPECIES_TYPES } from './types.js';

const X = () => RULES.explore;
let MIN = 60;  // seconds in a game minute: 60, less with the ?speed= debug switch
export const setMinuteSeconds = (s) => { MIN = s; };
export const minuteSeconds = () => MIN;
const between = ([lo, hi], rand) => lo + rand() * (hi - lo);
const pickInt = ([lo, hi], rand) => lo + Math.floor(rand() * (hi - lo + 1));

export const newWorld = () => ({ areas: [START_AREA], paths: [], nodes: {}, trip: null, report: null, met: [] });
// a world read from a save: unknown areas are dropped, the first area is always there
export function cleanWorld(o) {
  const w = newWorld();
  if (!o || typeof o !== 'object') return w;
  w.met = [...new Set(dexes(o.met))];  // species seen on an expedition (Explore shows their picture)
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  w.areas = [...new Set([START_AREA, ...list(o.areas).filter((id) => AREAS[id])])];
  // only pathways that exist; both ends of a known one are on the map
  const real = new Set(Object.keys(AREAS).flatMap((id) => AREAS[id].paths.map((q) => pathId(id, q.to))));
  w.paths = [...new Set(list(o.paths))].filter((id) => real.has(id));
  for (const id of Object.keys(AREAS)) if (!w.areas.includes(id) && AREAS[id].paths.some((q) => w.paths.includes(pathId(id, q.to)))) w.areas.push(id);
  for (const [id, n] of Object.entries(o.nodes && typeof o.nodes === 'object' ? o.nodes : {})) {
    if (!AREAS[id] || !n || typeof n !== 'object') continue;
    const bushes = {};
    for (const [b, t] of Object.entries(n.bushes && typeof n.bushes === 'object' ? n.bushes : {})) if (Number.isFinite(t)) bushes[b] = t;
    w.nodes[id] = { bushes };
    const spot = (v) => Number.isInteger(v) && v >= 0 && v < AREAS[id].grass.length, fin = Number.isFinite;
    if (fin(n.next)) w.nodes[id].next = n.next;
    if (fin(n.seq)) w.nodes[id].seq = n.seq;
    if (Array.isArray(n.wild)) w.nodes[id].wild = n.wild.filter((x) => x && typeof x.id === 'string' && DEX[x.dex] && x.dex > 0 && x.lv >= 1 && SPECIES_TYPES[x.dex].includes(x.type) && spot(x.spot) && fin(x.until))
      .map((x) => ({ id: x.id, dex: x.dex, lv: Math.floor(x.lv), type: x.type, behavior: String(x.behavior), hidden: !!x.hidden, spot: x.spot, until: x.until, friend: Math.max(0, Math.floor(x.friend) || 0), socialAt: fin(x.socialAt) ? x.socialAt : 0, fed: Math.max(0, Math.floor(x.fed) || 0) }));
    if (Array.isArray(n.finds)) w.nodes[id].finds = n.finds.filter((f) => f && typeof f.id === 'string' && ITEMS[f.item] && spot(f.spot) && fin(f.until)).map((f) => ({ id: f.id, item: f.item, spot: f.spot, until: f.until }));
  }
  const t = o.trip;
  if (t && typeof t === 'object' && AREAS[t.area] && t.uid > 0) {
    w.trip = { uid: t.uid, area: t.area, since: Number.isFinite(t.since) ? t.since : 0, hp: Number.isFinite(t.hp) ? Math.max(0, t.hp) : 0, found: counts(t.found), fights: Math.max(0, Math.floor(t.fights) || 0), wins: Math.max(0, Math.floor(t.wins) || 0), joined: dexes(t.joined), offer: t.offer && typeof t.offer.id === 'string' && DEX[t.offer.dex] && t.offer.dex > 0 && t.offer.lv >= 1 ? { id: t.offer.id, dex: t.offer.dex, lv: Math.floor(t.offer.lv) } : null, away: cleanAway(t.away) };
  }
  const r = o.report;
  if (r && typeof r === 'object' && r.uid > 0) w.report = { uid: r.uid, reason: String(r.reason || 'home'), area: AREAS[r.area] ? r.area : START_AREA, mins: r.mins || 0, found: counts(r.found), wins: Math.max(0, Math.floor(r.wins) || 0), joined: dexes(r.joined), guest: r.guest && DEX[r.guest.dex] && r.guest.dex > 0 && r.guest.lv >= 1 ? { id: String(r.guest.id), dex: r.guest.dex, lv: Math.floor(r.guest.lv) } : null, away: cleanAway(r.away) };
  return w;
}
const dexes = (v) => (Array.isArray(v) ? v : []).filter((d) => d > 0 && DEX[d]);
const cleanAway = (a) => (a && typeof a === 'object' ? { since: a.since || 0, items: counts(a.items), paths: (Array.isArray(a.paths) ? a.paths : []).filter((id) => AREAS[id]), seen: dexes(a.seen), friends: dexes(a.friends) } : null);
function counts(o) {
  const out = {};
  for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {})) if (Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
  return out;
}
export const node = (w, area) => (w.nodes[area] ??= { bushes: {} });

// a wild one was seen. True the first time
export function markMet(w, dex) { if (w.met.includes(dex)) return false; w.met.push(dex); return true; }

// ---- setting out and coming home
export function whyCantExplore(p) {
  if (!p || p.isEgg()) return 'Still an egg';
  if (p.sleeping) return 'It is sleeping';
  if (p.ceremony || p.evolving()) return 'Busy';
  return p.energy < X().startEnergy ? 'Too tired to explore' : '';
}
// Starts an expedition in an area that has been found. Returns an error text, or ''.
export function startTrip(w, p, area, now) {
  if (w.trip) return 'Already on an expedition';
  if (!AREAS[area] || !w.areas.includes(area)) return 'Not found yet';
  const why = whyCantExplore(p);
  if (why) return why;
  w.trip = { uid: p.uid, area, since: now, hp: p.stat('hp'), found: {}, fights: 0, wins: 0, joined: [], offer: null, away: null };
  w.report = null;
  return '';
}
// The companion is home again. Nothing is lost: the bag and what was found stay.
export function endTrip(w, reason, now) {
  const t = w.trip;
  if (!t) return null;
  w.trip = null;
  // It went home by itself while a wild Pokemon wanted to join: that one comes along, so
  // the player still gets to answer. Called home or fainted, the chance is gone.
  const n = w.nodes[t.area], max = RULES.explore.friend.max;
  const pal = reason === 'tired' && n && Array.isArray(n.wild) ? n.wild.find((x) => !x.hidden && x.behavior !== 'territorial' && x.friend >= max) : null;
  if (pal) n.wild = n.wild.filter((x) => x !== pal);
  w.report = { uid: t.uid, reason, area: t.area, mins: Math.max(0, Math.round((now - t.since) / MIN)), found: t.found, wins: t.wins || 0, joined: t.joined || [], guest: pal ? { id: pal.id, dex: pal.dex, lv: pal.lv } : null, away: t.away };
  return w.report;
}
export const maxHp = (p) => p.stat('hp');

// ---- berry bushes
export const bushReady = (w, area, bushId, now) => now >= (node(w, area).bushes[bushId] || 0);
export const bushesReady = (w, area, now) => AREAS[area].bushes.filter((b) => bushReady(w, area, b.id, now));
// Picks a bush of the trip's area: the berries go straight into the bag. Null if it has
// none: asking again (a second tap, a reload) never gives more.
export function gather(w, bag, bushId, now, rand = Math.random) {
  const t = w.trip, b = t && AREAS[t.area].bushes.find((x) => x.id === bushId);
  if (!b || !bushReady(w, t.area, bushId, now)) return null;
  const c = X().bush, n = pickInt(c.amount, rand);
  node(w, t.area).bushes[bushId] = now + Math.round(between(c.regrowMin, rand) * MIN);
  addItem(bag, b.item, n);
  t.found[b.item] = (t.found[b.item] || 0) + n;
  return { kind: 'found', item: b.item, n, bush: bushId };
}

// ---- pathways: found by looking at them, then open for good, in both directions and for
// every pet. Finding one also puts the area behind it on the map, as a place to start from.
export const pathKnown = (w, a, b) => w.paths.includes(pathId(a, b));
export const unknownPaths = (w, area) => AREAS[area].paths.filter((p) => !pathKnown(w, area, p.to));
// The companion looked at a pathway of the trip's area. Null if there is none or it was known.
export function discoverPath(w, to) {
  const t = w.trip;
  if (!t || !AREAS[t.area].paths.some((p) => p.to === to) || pathKnown(w, t.area, to)) return null;
  w.paths.push(pathId(t.area, to));
  if (!w.areas.includes(to)) w.areas.push(to);
  return { kind: 'path', to };
}
// Moves the expedition through a pathway that was found. Only ever called when the player
// said yes. HP, what was found and everything else of the trip stay as they are.
export function travel(w, to) {
  const t = w.trip;
  if (!t || !AREAS[t.area].paths.some((p) => p.to === to) || !pathKnown(w, t.area, to)) return null;
  const from = t.area;
  t.area = to;
  return { kind: 'travel', from, to };
}
// what happened while nobody watched, for the summary
export const awayLog = (t, now) => (t.away ??= { since: now, items: {}, paths: [], seen: [], friends: [] });
export const awayCount = (a) => (a ? Object.keys(a.items).length + a.paths.length + a.seen.length + a.friends.length : 0);

// ---- one minute of an expedition, the same rule with the app open or closed. `watched`:
// the expedition is on screen, where the companion walks to things itself (trek.js), so
// nothing is done for it here. Returns what happened: null, {kind: 'home', ...}, a find or
// a pathway it noticed.
export function tripMinute(w, p, bag, now, watched = false, rand = Math.random) {
  const t = w.trip;
  if (!t || t.uid !== p.uid) return null;
  if (p.energy <= X().homeAt || p.sleeping) return { kind: 'home', report: endTrip(w, 'tired', now) };
  if (watched) return null;
  const ready = bushesReady(w, t.area, now);
  if (ready.length && rand() < X().auto.gather) {
    const got = gather(w, bag, ready[Math.floor(rand() * ready.length)].id, now, rand);
    if (got) { const a = awayLog(t, now); a.items[got.item] = (a.items[got.item] || 0) + got.n; }
    return got;
  }
  // it may notice a pathway. It never goes through one by itself.
  const hidden = unknownPaths(w, t.area);
  if (hidden.length && rand() < X().auto.path) {
    const e = discoverPath(w, hidden[Math.floor(rand() * hidden.length)].to);
    if (e) awayLog(t, now).paths.push(e.to);
    return e;
  }
  return null;
}
// the player has seen what happened meanwhile
export function clearAway(w) { if (w.trip) w.trip.away = null; }
