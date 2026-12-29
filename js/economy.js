// Money and the Poke Mart (DESIGN.md §10a). Pure functions over plain values: no drawing,
// no storage, no clock. One currency (Poke Dollars), kept in the save as a whole number.
//
// state: { money, ladderPaid } (game.js keeps it as `purse`)
//   money       whole Poke Dollars, never negative
//   ladderPaid  the highest ladder stage whose first-clear bonus was paid. Stages are cleared
//               in order, so "first time" = a stage above this; the v7 upgrade sets it to what
//               was already cleared, so no money is given for the past.
import { RULES } from './rules.js';
import { ITEMS, count, takeItem } from './items.js';
import { GEAR } from './gear.js';

const E = () => RULES.economy;
const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const lerp = (a, b, k) => Math.round(a + (b - a) * Math.max(0, Math.min(1, k)));

export const newPurse = () => ({ money: E().start, ladderPaid: 0 });
// a purse read from a save: whole numbers, nothing negative
export function cleanPurse(o) {
  return o && typeof o === 'object' ? { money: whole(o.money), ladderPaid: whole(o.ladderPaid) } : newPurse();
}

// ---- earning
// a wild Pokemon beaten on an expedition: by its level
export function wildMoney(lv) {
  const w = E().wild;
  return lerp(w.min, w.max, (lv - w.fromLv) / (w.toLv - w.fromLv));
}
// a ladder stage won: by the stage (its opponent gets stronger with it)
export function ladderMoney(stage) {
  const l = E().ladder;
  return lerp(l.min, l.max, (stage - 1) / Math.max(1, RULES.battle.stages - 1));
}
// Pays a ladder win: the stage's money, plus the first-clear bonus once per stage.
// Returns { money, first } (what was added).
export function payLadder(purse, stage) {
  const money = ladderMoney(stage), first = stage > purse.ladderPaid ? E().firstClear : 0;
  if (first) purse.ladderPaid = stage;
  purse.money += money + first;
  return { money, first };
}
export function payWild(purse, lv) {
  const money = wildMoney(lv);
  purse.money += money;
  return { money };
}

// ---- spending. Every transaction is all or nothing.
export const price = (id) => (GEAR[id] ? GEAR[id].price : 0);
export const sellPrice = (id) => whole(E().sell[id]);
export const canSell = (id) => !!ITEMS[id] && sellPrice(id) > 0;
// Buys one piece of equipment: '' on success, else why not (nothing changes then).
export function buy(purse, gear, id) {
  const p = price(id);
  if (!p) return 'Not for sale';
  if (purse.money < p) return 'Not enough money';
  purse.money -= p;
  gear.own[id] = whole(gear.own[id]) + 1;
  return '';
}
// Sells n berries from the bag: { error } or { n, money }.
export function sell(purse, bag, id, n = 1) {
  n = whole(n);
  if (!canSell(id)) return { error: "Can't be sold" };
  if (n < 1 || count(bag, id) < n) return { error: 'None left' };
  if (!takeItem(bag, id, n)) return { error: 'None left' };
  const money = n * sellPrice(id);
  purse.money += money;
  return { n, money };
}
