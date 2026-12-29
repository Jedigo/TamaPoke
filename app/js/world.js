// World Expansion V2 (DESIGN.md §19): what counts on a journey besides fights. Pure logic over plain objects.
//
// world.x (in the save, only with the expansion on):
//   marks  landmarks looked at (area ids), for good     items  { find: 1 } things found at least once
//   gifts  ['meadow:marks', ...] pages of the journal that are full and were rewarded
//   share  1: XP Share is switched on (owning it: the bag)
//   leg    { dex: { next, got } } the special ones: when it can be met again, and whether it came along.
//          Nothing about wild Pokemon is kept beyond a meeting: no friendship, no memory of them
// pet.peace { day, n: { kind: times today }, at: { kind: epoch } }: the safeguards of peaceful XP
import { RULES } from './rules.js';
import { DEX } from './data.js';
import { SPECIES_TYPES } from './types.js';
import { AREAS } from './areas.js';
import { REGIONS, REGION_IDS, FIND_IDS, regionOf } from './regions.js';
import { wildXp } from './growth.js';

const K = () => RULES.world, whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export const worldOn = () => K().on;
const dayOf = (epoch) => { const d = new Date(epoch * 1000); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400e3); };

// ---- the save
export const newX = () => ({ marks: [], items: {}, gifts: [], share: 0, leg: {} });
export function cleanX(o) {
  const x = newX();
  if (!o || typeof o !== 'object') return x;
  const texts = (v) => [...new Set((Array.isArray(v) ? v : []).filter((s) => typeof s === 'string'))];
  x.marks = texts(o.marks).filter((id) => AREAS[id]); x.gifts = texts(o.gifts); x.share = o.share ? 1 : 0;
  for (const id of Object.keys(o.items || {})) if (FIND_IDS.includes(id)) x.items[id] = 1;
  for (const [d, l] of Object.entries(o.leg || {})) if (K().legends[d] && l) x.leg[d] = { next: whole(l.next), got: l.got ? 1 : 0, ...(l.signs ? { signs: Math.min(K().trail, whole(l.signs)), day: whole(l.day) } : null) };
  return x;
}

// ---- XP without fighting. 0: not now (its wait, or enough for today)
const levelXp = (lv) => RULES.growth.battleXp.base + RULES.growth.battleXp.perFoeLevel * lv;
export function peaceXp(p, kind, now, lv = 0) {
  const c = K().xp[kind], s = p.peace && p.peace.day === dayOf(now) ? p.peace : { n: {}, at: (p.peace || {}).at || {} };
  if (!c || p.lv >= RULES.growth.maxLevel) return 0;
  if (c.perDay && (s.n[kind] || 0) >= c.perDay) return 0;
  if (c.gapMin && now < (s.at[kind] || 0) + c.gapMin * 60 && now >= (s.at[kind] || 0)) return 0;
  // a wild friend: by its level, like a fight that was won, but never of one much stronger than the companion
  return Math.max(1, Math.round((lv ? wildXp(p.lv, Math.min(lv, p.lv + K().above), true) : levelXp(p.lv)) * c.x));
}
export function notePeace(p, kind, now) {
  const day = dayOf(now), was = p.peace && p.peace.day === day ? p.peace.n : {};
  p.peace = { day, n: { ...was, [kind]: (was[kind] || 0) + 1 }, at: { ...((p.peace || {}).at || {}), ...(K().xp[kind].gapMin ? { [kind]: now } : null) } };
}

// ---- discovery: does this area hide its things?
export const hides = (area) => K().on && K().discover.regions.includes((AREAS[area] || {}).dest);

// ---- landmarks: looked at once, on the map and in the journal for good
export const markSeen = (w, area) => !!w.x && w.x.marks.includes(area);
export const unseenMarks = (w, area) => (w.x && AREAS[area].marks && !markSeen(w, area) ? AREAS[area].marks : []);
export function seeMark(w, id) {
  const t = w.trip, m = t && (AREAS[t.area].marks || []).find((q) => q.id === id);
  if (!m || !w.x) return null;
  const first = !markSeen(w, t.area);
  if (first) w.x.marks.push(t.area);
  return { kind: 'mark', area: t.area, id, first };
}

// ---- the journal: a page for each region; a full one is rewarded once
export function pageOf(w, rid) {
  const R = REGIONS[rid], areas = R.areas.map((a) => a[0]), species = [...new Set(areas.flatMap((id) => AREAS[id].wild.map((e) => e.dex)))];
  return { name: R.name, areas, marks: areas.filter((id) => w.x.marks.includes(id)), items: R.items, found: R.items.filter((i) => w.x.items[i]), species, met: species.filter((d) => w.met.includes(d)), known: areas.some((id) => w.areas.includes(id)),
    legends: Object.keys(K().legends).map(Number).filter((d) => K().legends[d].area && regionOf(K().legends[d].area) === rid) };
}
// new rewards: [{ rid, what: 'marks' | 'items', candy?, money? }]; the caller hands them out
export function dueGifts(w) {
  const out = [];
  for (const rid of REGION_IDS) {
    const q = pageOf(w, rid);
    for (const what of ['marks', 'items']) if (!w.x.gifts.includes(`${rid}:${what}`) && (what === 'marks' ? q.marks.length === q.areas.length : q.found.length === q.items.length)) { w.x.gifts.push(`${rid}:${what}`); out.push({ rid, what, ...K().gift[what] }); }
  }
  return out;
}

// ---- the special ones
export const isLegend = (dex) => K().on && !!K().legends[dex];
let owned = () => false;  // does the player have one? Set by the Game: there is one of each
export const ownedBy = (f) => { owned = f; };
// what is done of what it asks for: { n, of }. A page counts as three: its landmarks, its things, who lives there
export function cluesOf(w, dex) {
  const l = K().legends[dex], done = [];
  if (l.marks) return { n: Math.min(l.marks, w.x.marks.length), of: l.marks };
  const q = pageOf(w, l.page); done.push(q.marks.length === q.areas.length, q.found.length === q.items.length, q.met.length === q.species.length);
  if (l.after) done.push(l.after.every((d) => owned(d) || (w.x.leg[d] || {}).got));
  return { n: done.filter(Boolean).length, of: done.length };
}
// The trail (the user, 2026-12-29): once all that is done it leaves signs, the next one the day after the last was found;
// they wait. Each in another area, the last where it lives. After the last one it is there from the next day on, and
// when it comes back later there is no new trail
export const signsOf = (w, dex) => (w.x.leg[dex] || {}).signs || 0;
const ready = (w, dex, now) => { const q = cluesOf(w, dex), l = w.x.leg[dex]; return q.n >= q.of && !owned(dex) && !(l && l.signs && l.day === dayOf(now)); };
function signArea(w, dex, n) {
  const l = K().legends[dex];
  if (l.area) return [...REGIONS[l.page].areas.map((a) => a[0]).filter((id) => id !== l.area), l.area][n % 3];
  const list = [...w.areas].sort(); return list[(Math.imul(n + 1, 0x9e3779b1) >>> 0) % list.length];
}
// all that can be found today: [{ area, dex, n: which sign }], or without n where one shows itself
export function callsNow(w, now) {
  const out = []; if (!K().on || !w.x) return out;
  for (const d of Object.keys(K().legends)) {
    const dex = +d, n = signsOf(w, dex);
    for (const area of w.areas) if (((w.nodes[area] || {}).wild || []).some((x) => x.dex === dex && x.until > now)) out.push({ area, dex });
    if (out.some((q) => q.dex === dex) || !ready(w, dex, now)) continue;
    if (n < K().trail) out.push({ area: signArea(w, dex, n), dex, n }); else if (now >= w.x.leg[dex].next) out.push({ area: legendArea(w, dex, now), dex });
  }
  return out;
}
export const signAt = (w, area, now) => callsNow(w, now).find((q) => q.area === area && q.n !== undefined) || null;
export function seeSign(w, dex, now) {
  const s = signAt(w, w.trip && w.trip.area, now); if (!s || s.dex !== dex) return null;
  w.x.leg[dex] = { next: 0, got: 0, ...w.x.leg[dex], signs: s.n + 1, day: dayOf(now) };
  return { kind: 'sign', dex, n: s.n };
}
// where it can be met today, or ''. The one without a home is somewhere else every day
export function legendArea(w, dex, now) {
  const l = K().legends[dex];
  if (signsOf(w, dex) < K().trail || !ready(w, dex, now)) return '';
  if (l.area) return l.area;
  const list = [...w.areas].sort(), h = Math.imul(dayOf(now) ^ 0x5bd1, 0x9e3779b1) >>> 0;
  return list[h % list.length];
}
// Is one here now? It comes into the area's list of wild ones like any other, only not by chance. True if it came
export function callLegends(w, area, now, minute = 60, force = 0) {  // force: the test tools: this one, whatever it asks for
  if (!w.x) return false;
  let came = false;
  for (const d of Object.keys(K().legends)) {
    const dex = +d, l = K().legends[d], s = w.x.leg[d] || { next: 0, got: 0 }, n = w.nodes[area];
    if (now < s.next || !n || !n.wild || n.wild.some((x) => x.dex === dex) || (w.trip && w.trip.offer && w.trip.offer.dex === dex) || (force ? dex !== force || owned(dex) : legendArea(w, dex, now) !== area)) continue;
    const until = Math.round(now + K().stayMin * minute);
    n.wild.push({ id: `L${dex}`, dex, lv: l.lv, type: SPECIES_TYPES[dex][0], behavior: 'curious', hidden: false, spot: 0, until, friend: 0, socialAt: 0, fed: 0 });
    w.x.leg[d] = { ...s, next: Math.round(until + K().againH * 60 * minute) }; came = true;
  }
  return came;
}
export const legendGot = (w, dex) => { if (w.x && K().legends[dex]) w.x.leg[dex] = { next: 0, ...w.x.leg[dex], got: 1 }; };
// the level at which somebody joins: its own, but not far above the best of the player's own
export const joinLevel = (lv, best) => (K().on ? Math.max(1, Math.min(lv, best + K().joinAbove)) : lv);
export const nameOfRegion = (rid) => (REGIONS[rid] ? REGIONS[rid].name : '');
export const speciesName = (dex) => DEX[dex].name;
