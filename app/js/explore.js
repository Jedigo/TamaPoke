// Expeditions (DESIGN.md §7d-h): the explored world and the trip the companion is on. Pure
// logic over plain objects: no drawing, no storage. The clock is passed in (epoch seconds),
// so the same rules run with the app open or closed and can be tested.
//
// world (in the save, shared by all pets):
//   areas  ids of the areas found so far: for good, starting points of later trips
//   paths  ids of the pathways found so far (areas.js pathId): for good
//   nodes  what varies in each area, with its own times, so leaving and coming back never
//          makes anything new: { [area]: { bushes: { [bushId]: epoch when it has berries again } } }
//   trip   the expedition in progress, or null:
//          { uid, area, since, hp, found: {item: n}, away: null | {since, items: {item: n}} }
//          `away` collects what happened while nobody watched, for the summary
//   report what the last trip brought, until the player has seen it:
//          { uid, reason: 'home' | 'tired' | 'fainted', area, mins, found, away }
import { RULES } from './rules.js';
import { AREAS, START_AREA } from './areas.js';
import { addItem } from './items.js';

const X = () => RULES.explore;
let MIN = 60;  // seconds in a game minute: 60, less with the ?speed= debug switch
export const setMinuteSeconds = (s) => { MIN = s; };
const between = ([lo, hi], rand) => lo + rand() * (hi - lo);
const pickInt = ([lo, hi], rand) => lo + Math.floor(rand() * (hi - lo + 1));

export const newWorld = () => ({ areas: [START_AREA], paths: [], nodes: {}, trip: null, report: null });
// a world read from a save: unknown areas are dropped, the first area is always there
export function cleanWorld(o) {
  const w = newWorld();
  if (!o || typeof o !== 'object') return w;
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  w.areas = [...new Set([START_AREA, ...list(o.areas).filter((id) => AREAS[id])])];
  w.paths = [...new Set(list(o.paths))];
  for (const [id, n] of Object.entries(o.nodes && typeof o.nodes === 'object' ? o.nodes : {})) {
    if (!AREAS[id] || !n || typeof n !== 'object') continue;
    const bushes = {};
    for (const [b, t] of Object.entries(n.bushes && typeof n.bushes === 'object' ? n.bushes : {})) if (Number.isFinite(t)) bushes[b] = t;
    w.nodes[id] = { bushes };
  }
  const t = o.trip;
  if (t && typeof t === 'object' && AREAS[t.area] && t.uid > 0) {
    w.trip = { uid: t.uid, area: t.area, since: Number.isFinite(t.since) ? t.since : 0, hp: Number.isFinite(t.hp) ? Math.max(0, t.hp) : 0, found: counts(t.found), away: t.away && typeof t.away === 'object' ? { since: t.away.since || 0, items: counts(t.away.items) } : null };
  }
  const r = o.report;
  if (r && typeof r === 'object' && r.uid > 0) w.report = { uid: r.uid, reason: String(r.reason || 'home'), area: AREAS[r.area] ? r.area : START_AREA, mins: r.mins || 0, found: counts(r.found), away: r.away ? { since: r.away.since || 0, items: counts(r.away.items) } : null };
  return w;
}
function counts(o) {
  const out = {};
  for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {})) if (Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
  return out;
}
const node = (w, area) => (w.nodes[area] ??= { bushes: {} });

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
  w.trip = { uid: p.uid, area, since: now, hp: p.stat('hp'), found: {}, away: null };
  w.report = null;
  return '';
}
// The companion is home again. Nothing is lost: the bag and what was found stay.
export function endTrip(w, reason, now) {
  const t = w.trip;
  if (!t) return null;
  w.trip = null;
  w.report = { uid: t.uid, reason, area: t.area, mins: Math.max(0, Math.round((now - t.since) / MIN)), found: t.found, away: t.away };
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

// ---- one minute of an expedition, the same rule with the app open or closed. `watched`:
// the expedition is on screen, where the companion walks to things itself (trek.js), so
// nothing is done for it here. Returns what happened: null, {kind: 'home', ...} or a find.
export function tripMinute(w, p, bag, now, watched = false, rand = Math.random) {
  const t = w.trip;
  if (!t || t.uid !== p.uid) return null;
  if (p.energy <= X().homeAt || p.sleeping) return { kind: 'home', report: endTrip(w, 'tired', now) };
  if (watched) return null;
  const ready = bushesReady(w, t.area, now);
  if (ready.length && rand() < X().auto.gather) {
    const got = gather(w, bag, ready[Math.floor(rand() * ready.length)].id, now, rand);
    if (got) { const a = (t.away ??= { since: now, items: {} }); a.items[got.item] = (a.items[got.item] || 0) + got.n; }
    return got;
  }
  return null;
}
// the player has seen what happened meanwhile
export function clearAway(w) { if (w.trip) w.trip.away = null; }
