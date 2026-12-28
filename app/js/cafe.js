// The cafe (DESIGN.md §12): recipes, customers, what they pay, drinks for the player's own Pokemon.
// Pure functions over a plain object (game.js keeps it as `cafe`): no drawing, no storage.
//
// state: { guests: [{ id, seat, dex, want, at }], next, day, came, book: { recipe: best stars }, fav: { dex: 1 }, uid }
//   next  when the next customer comes (epoch s) · day, came: how many came on that day
//   book  the recipes known · fav  species whose favorite drink has been found out
import { RULES } from './rules.js';
import { DEX, R_LEGENDARIO } from './data.js';
import { count, takeItem } from './items.js';

const C = () => RULES.cafe;
const isPop = (id) => String(id).startsWith('pop_') && ['chocolate', 'strawberry', 'vanilla'].includes(id.slice(4));  // cakepop.js
// shot, milk: where to let go, [from, to] of the gauge; no milk: that step is skipped
export const RECIPES = {
  espresso: { name: 'ESPRESSO', shot: [0.42, 0.58], milk: null },
  latte: { name: 'LATTE', shot: [0.52, 0.7], milk: [0.42, 0.62] },
  cappuccino: { name: 'CAPPUCCINO', shot: [0.52, 0.7], milk: [0.72, 0.92] },
  mocha: { name: 'ORAN MOCHA', shot: [0.52, 0.7], milk: [0.5, 0.7], berry: 'oran' },
  coldbrew: { name: 'SITRUS COLD BREW', shot: [0.7, 0.86], milk: null, berry: 'sitrus' },
  pecha: { name: 'PECHA LATTE', shot: [0.46, 0.64], milk: [0.6, 0.8], berry: 'pecha' },
};
export const RECIPE_IDS = Object.keys(RECIPES);
export const BASICS = RECIPE_IDS.filter((id) => !RECIPES[id].berry);
export const withBerry = (item) => RECIPE_IDS.find((id) => RECIPES[id].berry === item) || '';
export const knows = (c, id) => id in c.book;
export const dayOf = (epoch) => { const d = new Date(epoch * 1000); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400e3); };
// every species has its favorite: always the same one
export const favoriteOf = (dex) => RECIPE_IDS[(dex * 5 + Math.floor(dex / 7)) % RECIPE_IDS.length];

// who may come: those that did not evolve from another, no legendary ones, nor one too long for a chair
const EVOLVED = new Set(DEX.map((d) => d && d.evolvesTo).filter(Boolean));
export const GUESTS = DEX.map((_, i) => i).filter((i) => i >= 1 && i <= 151 && !EVOLVED.has(i) && DEX[i].rarity !== R_LEGENDARIO && ![95, 130, 131, 143, 150, 151].includes(i));

const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export const newCafe = (now) => ({ guests: [], next: now, day: dayOf(now), came: 0, book: Object.fromEntries(BASICS.map((id) => [id, 0])), fav: {}, uid: 1 });
export function cleanCafe(o, now) {
  const c = newCafe(now);
  if (!o || typeof o !== 'object') return c;
  for (const id of RECIPE_IDS) if (o.book && id in o.book) c.book[id] = Math.min(3, whole(o.book[id]));
  for (const k of Object.keys(o.fav || {})) if (DEX[k]) c.fav[k] = 1;
  c.uid = Math.max(1, whole(o.uid)); c.day = whole(o.day); c.came = whole(o.came);
  c.next = Math.min(whole(o.next), now + C().everyMin[1] * 60);  // a clock that was set back
  // the Cake Pop Station: kept whatever is switched on; written only once it is there
  if (o.station) { c.station = 1; c.pops = {}; for (const f of Object.keys(o.pops || {})) if (isPop(`pop_${f}`)) c.pops[f] = Math.min(3, whole(o.pops[f])); c.pops.chocolate ||= 0; if (o.popFirst) c.popFirst = 1; }
  const seats = new Set();
  for (const q of Array.isArray(o.guests) ? o.guests : []) {
    if (q && isPop(q.want) && !popWishes(c).includes(q.want)) q.want = 'latte';  // it can't have one here: it takes a coffee
    if (!q || !DEX[q.dex] || !(RECIPES[q.want] || isPop(q.want)) || !(q.seat >= 0 && q.seat < C().seats) || seats.has(q.seat)) continue;
    seats.add(q.seat); c.guests.push({ id: whole(q.id) || c.uid++, seat: Math.floor(q.seat), dex: q.dex, want: q.want, at: whole(q.at) });
  }
  return c;
}

// what a customer may ask for: the drinks known, and with the station also the cake pops known
const popWishes = (c) => (RULES.world.on && c.station ? Object.keys(c.pops).map((f) => `pop_${f}`) : []);
function wish(c, pick, rand) {
  const pops = popWishes(c), first = pops.length && c.popFirst;
  if (first) delete c.popFirst;
  return pops.length && (first || rand() < RULES.world.pop.orders) ? pick(pops) : pick(Object.keys(c.book));
}
// Customers who came until now, watched or not. Returns the new ones. They wait for as long as it takes.
export function arrivals(c, now, rand = Math.random) {
  const out = [], pick = (l) => l[Math.min(l.length - 1, Math.floor(rand() * l.length))], [a, b] = C().everyMin;
  for (let i = 0; i < 50 && c.next <= now; i++) {
    const day = dayOf(now);
    if (day !== c.day) { c.day = day; c.came = 0; }
    if (c.guests.length >= C().seats || c.came >= C().perDay) { c.next = Math.max(c.next, now - 1); break; }  // as soon as there is room
    const free = [...Array(C().seats).keys()].filter((s) => !c.guests.some((q) => q.seat === s));
    const guest = { id: c.uid++, seat: pick(free), dex: pick(GUESTS.filter((d) => !c.guests.some((q) => q.dex === d))), want: wish(c, pick, rand), at: Math.max(c.next, 1) };
    c.guests.push(guest); c.came++; out.push(guest);
    c.next += Math.round((a + rand() * (b - a)) * 60);
  }
  return out;
}

// why this drink can't be made now, or ''
export function whyNot(c, bag, id) {
  const r = RECIPES[id];
  return !r || !knows(c, id) ? 'Not discovered yet' : r.berry && count(bag, r.berry) < 1 ? 'You need the berry' : '';
}
// berries in the bag that would turn a basic drink into something not known yet
export const canTry = (c, bag) => RECIPE_IDS.filter((id) => RECIPES[id].berry && !knows(c, id) && count(bag, RECIPES[id].berry) > 0).map((id) => RECIPES[id].berry);
export const payFor = (id, stars, match) => C().pay[id] + C().starPay * (stars - 1) + (match ? C().matchPay : 0);
// the drink is ready: the berry is used, the book remembers. { error } or { fresh: a new recipe, best }
function made(c, bag, id, stars) {
  const r = RECIPES[id];
  if (!r || !(stars >= 1 && stars <= 3)) return { error: 'No such drink' };
  if (r.berry && !takeItem(bag, r.berry, 1)) return { error: 'You need the berry' };
  const fresh = !knows(c, id), best = !fresh && stars > c.book[id];
  c.book[id] = Math.max(c.book[id] || 0, stars);
  return { fresh, best };
}
// a customer gets a drink, pays and goes
export function serve(c, purse, bag, guestId, id, stars, now, rand = Math.random) {
  const q = c.guests.find((x) => x.id === guestId);
  if (!q) return { error: 'It is gone' };
  const m = made(c, bag, id, stars);
  if (m.error) return m;
  const match = q.want === id, money = payFor(id, stars, match), [a, b] = C().everyMin;
  c.guests.splice(c.guests.indexOf(q), 1);
  if (c.next < now) c.next = now + Math.round((a + rand() * (b - a)) * 60);  // it was full: the chair is not taken at once
  purse.money += money;
  return { ...m, match, money, guest: q };
}

// ---- drinks for one's own Pokemon: some energy, a few a day
export const drinksLeft = (p, now) => (p.drinkDay === dayOf(now) ? Math.max(0, C().ownPerDay - p.drinks) : C().ownPerDay);
export function whyNoDrink(p, now) {
  return !p ? 'Nobody is here' : p.isEgg() ? 'It has to hatch first' : p.away ? 'It is exploring' : p.sleeping ? 'It is sleeping' : p.ceremony ? 'Busy right now' : drinksLeft(p, now) < 1 ? 'Enough coffee for today' : '';
}
export function drink(c, p, bag, id, stars, now) {
  const e = whyNoDrink(p, now);
  if (e) return { error: e };
  const m = made(c, bag, id, stars);
  if (m.error) return m;
  const left = drinksLeft(p, now), loved = favoriteOf(p.speciesId) === id, was = p.energy;
  p.drinkDay = dayOf(now); p.drinks = C().ownPerDay - left + 1;
  p.energy = Math.min(100, p.energy + C().energy[stars - 1]);
  if (loved) { c.fav[p.speciesId] = 1; p.addJoy(C().favJoy, true); }
  p.tiredMin = 0;
  p.registerCare();
  return { ...m, loved, energy: Math.round(p.energy - was) };
}

// ---- the room: where the tables are, and customers walking to them and out again (screen px)
export const DOOR = { x: 78, y: 188 }, AISLE = 204;
export const TABLES = [{ x: 112, y: 268 }, { x: 354, y: 268 }, { x: 233, y: 326 }];
const chair = (seat) => ({ x: TABLES[seat].x, y: TABLES[seat].y - 20 });
export class Floor {
  constructor() { this.list = new Map(); this.last = 0; }
  // seen: customers who were here already when the player came in sit at their table
  sync(guests, seen) {
    for (const q of guests) if (!this.list.has(q.id)) {
      const c = chair(q.seat), here = seen(q);
      this.list.set(q.id, { ...q, ...(here ? c : DOOR), way: 'down', to: here ? [] : [{ x: DOOR.x, y: AISLE }, { x: c.x, y: AISLE }, c], fade: here ? 1 : 0, phase: here ? 'sit' : 'in' });
    }
    for (const [id, a] of this.list) if (a.phase !== 'drink' && a.phase !== 'out' && !guests.some((q) => q.id === id)) this.list.delete(id);
  }
  served(id, recipe, now) { const a = this.list.get(id); if (a) Object.assign(a, { ...chair(a.seat), to: [], way: 'down', phase: 'drink', cup: recipe, t0: now, fade: 1 }); }
  step(now) {
    const dt = Math.min(100, Math.max(0, now - this.last)); this.last = now;
    for (const [id, a] of this.list) {
      if (a.phase === 'drink' && now - a.t0 > C().drinkMs) { a.phase = 'out'; a.cup = ''; a.to = [{ x: a.x, y: AISLE }, { x: DOOR.x, y: AISLE }, { ...DOOR }]; }
      a.moving = a.to.length > 0;
      let left = (dt / 1000) * C().walkPx;
      while (left > 0 && a.to.length) {
        const t = a.to[0], dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0.01) a.way = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        if (d <= left) { a.x = t.x; a.y = t.y; left -= d; a.to.shift(); } else { a.x += (dx / d) * left; a.y += (dy / d) * left; left = 0; }
      }
      if (a.phase === 'in' && !a.to.length) { a.phase = 'sit'; a.way = 'down'; }
      a.fade = a.phase === 'out' && a.to.length < 2 ? Math.max(0, a.fade - dt / 350) : Math.min(1, a.fade + dt / 350);
      if (a.phase === 'out' && !a.to.length) this.list.delete(id);
    }
  }
}
