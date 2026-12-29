// The whole save: one Player and up to RULES.maxOwned pets. One of them may be the
// companion, who has the habitat to itself; all the others live in the shared pasture.
// Persisted as a single JSON blob in localStorage.
//
// Save versions: 1 = 'tp.pet' single pet (first web port), 2 = up to 4 pets all
// in the habitat, 3 = habitat + reserve, 4 = XP levels and training points, 5 = companion
// + pasture, 6 = the bag and the explored world, top level 50, 7 = money, equipment and passive
// training (migrate.js). Older saves are upgraded on load and nothing is deleted: v4 to v7 have
// their own keys, so the save each came from stays in storage as a backup.
import { newPals, cleanPals, keepOnly, together } from './friends.js';
import { Pet, Player, PET_TICK_MS, CER_NONE, CER_RELEASE, millis } from './pet.js';
import { RULES } from './rules.js';
import { migrateV3, migrateV4, migrateV5, migrateV6, aboveCap } from './migrate.js';
import { skillOf, openRegions } from './regions.js';
import { newWorld, cleanWorld, startTrip, endTrip, tripMinute, travel, goThere } from './explore.js';
import { refreshWild, wildMinute, fightWild, useItem, joinable, takeAlong, declineOffer, feed } from './wild.js';
import { pastureMinutes } from './pasture.js';
import { newPurse, cleanPurse, payLadder, payWild, buy, sell } from './economy.js';
import { newGear, cleanGear, place, remove, gearMinute, autoOn, GEAR } from './gear.js';
import { applyResult, payFight } from './battle.js';
import { wonStage } from './journey.js';
import { newCafe, cleanCafe, arrivals, serve, drink } from './cafe.js';
import { worldOn, peaceXp, notePeace, dueGifts, ownedBy, joinLevel, legendGot } from './world.js';
import { servePop, givePop, buyStation, buyRecipe } from './cakepop.js';
import { cleanBag, addItem, takeItem, count, ITEMS } from './items.js';

if (RULES.world.on) openRegions();  // World Expansion V2: off in the game, see rules.js
const SAVE_KEY = 'tp.save7';
const V6_SAVE_KEY = 'tp.save6';  // read once, never written again
const V5_SAVE_KEY = 'tp.save5';  // read once, never written again
const V4_SAVE_KEY = 'tp.save4';  // the same
const V3_SAVE_KEY = 'tp.world';  // v2/v3 save: the same
const OLD_SAVE_KEY = 'tp.pet';  // single-pet save from the first web port
const SAVE_VERSION = 7;
const MAX_AWAY_MIN = 14 * 24 * 60;
const nowEpoch = () => Math.floor(Date.now() / 1000);
// one-time messages wait in a line: `news` goes behind whatever is still waiting
function chain(waiting, news) {
  if (!waiting) return news;
  const copy = JSON.parse(JSON.stringify(waiting));
  let last = copy; while (last.next) last = last.next;
  last.next = news;
  return copy;
}

export class Game {
  constructor() {
    this.player = new Player();
    this.pets = [];      // every owned pet, eggs included
    this.box = [];       // the PC (DESIGN.md §16): they rest there, no clock runs for them. Never in `pets`
    this.companionUid = 0;  // who lives in the habitat (0 = nobody)
    this.yard = { food: RULES.pasture.meals, seen: 0 };  // feeder, and the pasture's clock (epoch s)
    this.bag = {};       // the shared bag: {itemId: quantity} (items.js)
    this.world = newWorld();  // what has been explored, and the expedition in progress (explore.js)
    this.tripVisible = false;  // set by the UI: the expedition is on screen
    this.tripNews = [];  // what the expedition's own minutes did, for the UI to announce
    this.yardVisible = false;  // set by the UI: the pasture is on screen
    this.hatched = [];   // pets that hatched in the pasture, for the UI to announce
    this.dirty = false;
    this.wiped = false;
    this.lastWrite = 0;
    this.notes = [];     // one-off messages for the UI (e.g. what a migration did)
    this.purse = newPurse();  // the player's money (economy.js)
    this.gear = newGear();    // equipment owned, and where it stands (gear.js)
    this.pals = newPals();    // who is friends with whom (friends.js)
    this.cafe = newCafe(nowEpoch());  // customers, recipes (cafe.js); a save from before it gets a new one
    this.homeVisible = false; // set by the UI: the habitat is on screen (its equipment is played out there)
    this.catch = null;        // while catching up on time nobody watched: what they did with the equipment
    this.lastUpdate = 0;
    this.xpNews = [];         // World Expansion V2: XP somebody got in peace, gifts of the journal, for the UI to show
    this.quiet = 0;           // XP that is handed on already (no sharing of shared XP)
    if (worldOn()) ownedBy((dex) => [...this.pets, ...this.box].some((p) => p.speciesId === dex || (p.isEgg() && p.eggTarget === dex)));
  }

  newPet() {
    const p = this.blankPet();
    p.uid = this.player.nextUid++;
    return p;
  }
  blankPet() {
    const p = new Pet(this.player, () => this.save());
    p.onMinute = (pet, epoch, live) => { this.tripMinute(pet, epoch, live); this.homeMinute(pet, epoch, live); };
    if (worldOn()) { p.onXp = (pet, n) => this.shareXp([pet], n); p.onCare = (pet, kind) => this.peace(pet, kind); }
    return p;
  }

  get companion() { return this.pets.find((p) => p.uid === this.companionUid) || null; }
  get pasture() { return this.pets.filter((p) => p.uid !== this.companionUid); }
  // species of every owned pet, unhatched eggs included (they will become that species)
  ownedSpecies(except = null) {
    return [...this.pets, ...this.box].filter((p) => p !== except).map((p) => (p.isEgg() ? p.eggTarget : p.speciesId));
  }
  ownedCount() { return this.pets.length; }

  load() {
    const read = (k) => JSON.parse(localStorage.getItem(k) || 'null');
    let o = read(SAVE_KEY);
    if (!o) {
      o = read(V6_SAVE_KEY);
      if (!o) {
      o = read(V5_SAVE_KEY);
      if (!o) {
        o = read(V4_SAVE_KEY);
        if (!o) {
          const old = read(V3_SAVE_KEY), first = old ? null : read(OLD_SAVE_KEY);
          o = old || (first && this.migrateV1(first));
          if (o) o = this.upgradeToV4(o);
        }
        if (o) o = this.upgradeToV5(o);
      }
      if (o) o = this.upgradeToV6(o);
      }
      if (o) o = this.upgradeToV7(o);
    }
    if (o) {
      this.player.load(o.player || {});
      const read = (po) => {
        const p = this.blankPet();
        p.load(po);
        if (!p.uid) p.uid = this.player.nextUid++;
        return p;
      };
      this.pets = (o.pets || []).map(read);
      this.box = (Array.isArray(o.box) ? o.box : []).map(read).filter((p) => !this.pets.some((q) => q.uid === p.uid));
      this.pets.push(...this.box.filter((p) => p.isEgg())); this.box = this.box.filter((p) => !p.isEgg());  // an egg never rests in there
      this.companionUid = this.pets.some((p) => p.uid === o.companion) ? o.companion : 0;
      const y = o.yard || {};
      this.yard = { food: Number.isFinite(y.food) ? Math.max(0, Math.min(RULES.pasture.meals, y.food)) : RULES.pasture.meals, seen: y.seen || nowEpoch() };
      this.bag = cleanBag(o.bag);
      this.world = cleanWorld(o.explore);
      // a v7 save without a purse (damaged) gets none: the starting money is given only once
      this.purse = o.purse ? cleanPurse(o.purse) : { money: 0, ladderPaid: Math.max(0, this.player.challengeStage - 1) };
      this.gear = cleanGear(o.gear);
      this.cafe = cleanCafe(o.cafe, nowEpoch());
      this.pals = cleanPals(o.pals); keepOnly(this.pals, this.allUids());
    }
    this.firstBall(); autoOn(this.pets, this.gear);
    this.explainCombat();
    this.normalize();
    if (!this.pets.length) this.nobodyLeft();
    this.restoreTrip();
    // the time nobody watched: the companion's minutes and the pasture's, with the equipment
    const c = this.companion, away = Math.max(c ? nowEpoch() - (c.lastSeenEpoch || nowEpoch()) : 0, nowEpoch() - (this.yard.seen || nowEpoch()));
    this.startCatch(away / 60);
    if (c) c.begin();
    this.updatePasture();
    this.endCatch();
    this.lastUpdate = nowEpoch();
    this.flush();
  }

  // Make any loaded save fit the current rules without losing a pet. More pets than
  // allowed (if the rules ever shrink) all stay; the nest is closed until there is room.
  normalize() {
    for (const p of [...this.pets, ...this.box]) {
      // endings that are switched off: cancel ones caught mid-way (a release stays)
      if (p.ceremony !== CER_NONE && p.ceremony !== CER_RELEASE) {
        p.ceremony = CER_NONE; p.ceremonyUntil = 0; p.heartUntil = 0;
      }
    }
    // the starter pick happens in the habitat
    const starter = this.starterPet();
    if (starter) this.companionUid = starter.uid;
  }

  // first web port stored everything on one object: split it into player + pet
  migrateV1(old) {
    const player = new Player();
    player.load(old);
    const pet = { ...old, uid: player.nextUid++ };  // raw: the v4 upgrade needs the old fields
    return { v: 2, player: player.toJSON(), pets: [pet] };
  }

  // v2/v3 -> v4, plus the one-time message about what changed
  upgradeToV4(old) {
    const o = migrateV3(old);
    const list = [...o.pets, ...o.reserve].filter((p) => p.legacy)
      .map((p) => ({ dex: p.speciesId, name: p.nick || '', was: p.legacy.level, now: p.lv }));
    o.player = { ...o.player, news: list.length ? { kind: 'growth', list } : null };
    return o;
  }

  // v4 -> v5, plus the one-time message (after the v4 one, if that is still waiting)
  upgradeToV5(old) {
    const o = migrateV4(old, nowEpoch()), news = { kind: 'pasture' };
    const before = (old.player || {}).news;
    o.player = { ...o.player, news: before ? { ...before, next: news } : news };
    return o;
  }
  // v6 -> v7, plus the one-time message about the Mart, after any that are still waiting
  upgradeToV7(old) {
    const o = migrateV6(old);
    o.player = { ...o.player, news: chain((old.player || {}).news, { kind: 'mart', money: o.purse.money }) };
    return o;
  }
  // v5 -> v6, plus the one-time message, after any that are still waiting
  upgradeToV6(old) {
    const o = migrateV5(old);
    o.player = { ...o.player, news: chain((old.player || {}).news, { kind: 'cap', above: aboveCap(o.pets) }) };
    return o;
  }
  // Types and attacks came without a new save version: every pet only gained `ctype`, which
  // Pet.load fills in (or leaves open for the player). Here: the one-time message, last in line.
  explainCombat() {
    if (this.player.combat) return;
    this.player.combat = 1;
    if (!this.pets.some((p) => !p.isEgg())) return;
    this.player.news = chain(this.player.news, { kind: 'combat' });
  }
  dismissNews() { this.player.news = (this.player.news && this.player.news.next) || null; this.save(); }

  // pets call this on every change; writes are coalesced to once per frame
  save() { this.dirty = true; }
  flush() {
    if (this.wiped) return;  // reset: the page saves once more while it reloads
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: SAVE_VERSION, player: this.player.toJSON(),
      companion: this.companionUid, pets: this.pets.map((p) => p.toJSON()), box: this.box.map((p) => p.toJSON()), yard: this.yard, bag: this.bag, explore: this.world,
      purse: this.purse, gear: this.gear, cafe: this.cafe, pals: this.pals,
    }));
    this.dirty = false;
    this.lastWrite = millis();
  }

  update(now) {
    // back after a while (the tab slept): what happened meanwhile is summed up once
    const at = nowEpoch(), gap = this.lastUpdate ? at - this.lastUpdate : 0;
    this.lastUpdate = at;
    if (gap >= 180) this.startCatch(gap / 60);
    if (this.companion) this.companion.update(now);
    this.updatePasture();
    if (at >= this.cafe.next && !this.starterPet() && arrivals(this.cafe, at).length) this.save();
    if (this.catch) this.endCatch();
    for (const p of [...this.pasture, ...this.box]) if (p.ceremony !== CER_NONE) p.update(now);  // a goodbye
    // a finished release frees the slot
    if (this.pets.some((p) => p.finished) || this.box.some((p) => p.finished)) {
      this.pets = this.pets.filter((p) => !p.finished); this.box = this.box.filter((p) => !p.finished);
      keepOnly(this.pals, this.allUids());
      if (!this.companion) this.companionUid = 0;
      if (!this.pets.length) this.nobodyLeft();
      this.save();
    }
    if (this.dirty) this.flush();
  }

  // the team is empty: somebody from the PC comes out, else an egg
  nobodyLeft() { const p = this.box.shift(); if (p) { this.pets.push(p); p.resumeClock(); } else this.firstEgg(); }
  allUids() { return [...this.pets, ...this.box].map((p) => p.uid); }
  // nobody left at all (or a new game): an egg in the habitat, so there is always something to do
  firstEgg() {
    const egg = this.newPet();
    this.pets.push(egg);
    this.companionUid = egg.uid;
    egg.newEgg(this.ownedSpecies(egg));
    egg.begin();
  }

  // Everybody gets one ball, once, so that there is always something to play with. It takes a free place, nothing moves for it
  firstBall() {
    if (!RULES.lively.on || this.player.gift) return;
    this.player.gift = 1; if (this.gear.own.ball) return;
    this.gear.own.ball = 1;
    for (const w of ['home', 'yard']) { const i = this.gear[w].indexOf(null); if (i >= 0) { this.gear[w][i] = 'ball'; return; } }
  }

  // ---- the pasture: one clock and one feeder for everyone there. The same minutes are
  // applied whether the app was open or closed.
  updatePasture() {
    const now = nowEpoch(), step = PET_TICK_MS / 1000, pets = this.pasture;
    if (!this.yard.seen || this.yard.seen > now) this.yard.seen = now;
    const mins = Math.floor((now - this.yard.seen) / step);
    if (mins < 1) return;
    if (autoOn(this.pets, this.gear)) this.save();  // somebody new
    this.yard.seen += mins * step;
    const eggs = pets.filter((p) => p.isEgg()), watching = this.yardVisible && mins < 3;
    if (!watching) for (const p of pets) p.engaged = false;
    const n = Math.min(mins, MAX_AWAY_MIN), from = this.yard.seen - n * step;
    if (this.catch) this.catch.mins = Math.max(this.catch.mins, n);
    for (let i = 0; i < n; i++) {
      pastureMinutes(pets, this.yard, 1, { visible: watching });
      // on screen the equipment is used in front of the player (gearlife.js); else by this rule
      if (!watching) gearMinute(pets, this.gear, 'yard', Math.round(from + (i + 1) * step), Math.random, this.catch && this.catch.log);
    }
    keepOnly(this.pals, this.allUids());
    together(this.pals, pets.filter((p) => !p.isEgg() && !p.ceremony).map((p) => p.uid), n);
    for (const p of pets) { p.lastSeenEpoch = now; if (mins < 3) p.checkMedals(); }
    this.hatched.push(...eggs.filter((p) => !p.isEgg()));
    this.save();
  }
  // The companion's minute with the equipment, when the habitat isn't on screen (there it is
  // played out in front of the player) or the app was closed. Same rule as the pasture's.
  homeMinute(p, epoch, live) {
    if (p.uid !== this.companionUid || p.away || (live && this.homeVisible)) return;
    if (gearMinute([p], this.gear, 'home', epoch, Math.random, this.catch && this.catch.log).length) this.save();
  }
  // Catching up on time nobody watched: what they did with the equipment is collected, and if
  // it was a while and something worth telling happened, it is told once (a one-time message).
  startCatch(mins) { this.catch = { log: {}, mins: Math.max(0, Math.floor(mins)) }; }
  endCatch() {
    const c = this.catch;
    this.catch = null;
    if (!c || c.mins < RULES.gear.summaryMin) return;
    const list = Object.entries(c.log).map(([uid, l]) => ({ uid: +uid, ...l })).filter((l) => this.pets.some((p) => p.uid === l.uid));
    const points = list.some((l) => Object.values(l.pts).some((n) => n > 0)), sessions = list.reduce((n, l) => n + l.fun + l.rest + l.wash + l.train, 0);
    if (!points && sessions < 2) return;
    const named = list.map((l) => { const p = this.pets.find((q) => q.uid === l.uid); return { ...l, dex: p.speciesId, name: p.nick || '' }; });
    this.player.news = chain(this.player.news, { kind: 'gearAway', mins: c.mins, list: named });
    this.save();
  }

  // ---- money and equipment (economy.js, gear.js): every change is written at once
  buyGear(id) { const e = buy(this.purse, this.gear, id); if (!e) this.flush(); return e; }
  sellItem(id, n) { const r = sell(this.purse, this.bag, id, n); if (!r.error) this.flush(); return r; }
  placeGear(where, slot, id) { const e = place(this.gear, where, slot, id); if (!e) { autoOn(this.pets, this.gear); this.flush(); } return e; }
  removeGear(where, slot) { const ok = remove(this.gear, where, slot); if (ok) this.flush(); return ok; }
  // a ladder battle (teams.js): everyone pays when it is sent in; at the end all who fought get their share, the money comes once
  sendIn(p) { p.wakeUp(); payFight(p); this.flush(); }
  // v2 (Combat V2 only): { trainer, team, sent, helped }: a rematch can earn a star, and fighting side by side makes friends
  teamResult(pets, won, stage, v2 = null) {
    this.quiet++;
    const list = pets.map((p) => ({ uid: p.uid, ...applyResult(p, won, stage, true, v2 ? v2.trainer.level : undefined) })), pay = won ? payLadder(this.purse, stage) : { money: 0, first: 0 }, more = v2 && won ? wonStage(this.player, stage, v2.trainer, v2) : {};
    this.quiet--; this.shareXp(pets, Math.max(0, ...list.map((l) => l.amount)));  // once, not for each who fought
    if (more.star) { this.purse.money += RULES.v2.star; pay.money += RULES.v2.star; }
    if (v2 && pets.length > 1) together(this.pals, pets.map((p) => p.uid), RULES.v2.friends.battleMin);
    this.flush();
    return { list, ...pay, ...more };
  }

  // ---- the cafe: a drink for a customer (it pays), or for one of the player's own
  serveGuest(id, recipe, stars) { const r = serve(this.cafe, this.purse, this.bag, id, recipe, stars, nowEpoch()); if (!r.error) { this.peace(this.cook(), 'guest'); this.flush(); } return r; }
  giveDrink(p, recipe, stars) { const r = drink(this.cafe, p, this.bag, recipe, stars, nowEpoch()); if (!r.error) { this.peace(p, 'treat'); this.flush(); } return r; }
  cook() { const p = this.companion; return p && !p.isEgg() && !p.away ? p : null; }
  buyStation() { const e = buyStation(this.cafe, this.purse); if (!e) this.flush(); return e; }
  buyPopRecipe(f) { const e = buyRecipe(this.cafe, this.purse, f); if (!e) this.flush(); return e; }
  sellPop(id, recipe, stars) { const r = servePop(this.cafe, this.purse, id, recipe, stars, nowEpoch()); if (!r.error) { this.peace(this.cook(), 'guest'); this.flush(); } return r; }
  givePop(p, recipe, stars) { const r = givePop(this.cafe, p, recipe, stars, nowEpoch()); if (!r.error) { this.peace(p, 'treat'); this.flush(); } return r; }

  // ---- World Expansion V2 (world.js): XP without fighting. Null with the expansion off, or if it doesn't count now
  peace(p, kind, lv = 0) {
    if (!worldOn() || !p || p.isEgg() || p.ceremony) return null;
    const now = nowEpoch(), n = peaceXp(p, kind, now, lv);
    if (!n) return null;
    notePeace(p, kind, now);
    const r = p.gainXp(n);
    this.xpNews.push({ uid: p.uid, n, gained: r.gained, level: r.level });
    return r;
  }
  // XP Share: the rest of the team gets a part, each as its own. Not eggs, not the PC, and training points are nobody else's
  sharing() { return worldOn() && count(this.bag, 'share') > 0 && !!this.world.x && !!this.world.x.share; }
  shareXp(who, amount) {
    if (this.quiet || !(amount > 0) || !this.sharing()) return;
    const n = Math.floor(amount * RULES.world.share); if (n < 1) return;
    this.quiet++;
    for (const p of this.pets) if (!who.includes(p) && !p.isEgg() && !p.ceremony && p.lv < RULES.growth.maxLevel) p.gainXp(n);
    this.quiet--;
  }
  toggleShare() { if (!worldOn() || !count(this.bag, 'share')) return false; this.world.x.share = this.world.x.share ? 0 : 1; this.flush(); return true; }
  // a Rare Candy: exactly the next level, nothing of the training. An error text, or ''
  whyNoCandy(p) { return !worldOn() ? 'Not for this' : !p || p.isEgg() ? 'It must hatch first' : p.ceremony || p.evolving() ? 'Busy right now' : p.lv >= RULES.growth.maxLevel ? 'It is at the top level' : count(this.bag, 'candy') < 1 ? 'None left' : ''; }
  useCandy(p) {
    const e = this.whyNoCandy(p); if (e) return e;
    if (!takeItem(this.bag, 'candy', 1)) return 'None left';
    this.quiet++; p.gainXp(p.xpNeeded() - p.xp); this.quiet--;  // nobody else learns from it
    this.flush();
    return '';
  }
  // the two things of the expansion the Mart has: { candy, share }. An error text, or ''
  buyWare(id) {
    const cost = worldOn() ? RULES.world.price[id] : 0;
    if (!cost || !ITEMS[id]) return 'Not for sale';
    if (id === 'share' && count(this.bag, 'share')) return 'You have it already';
    if (this.purse.money < cost) return 'Not enough money';
    this.purse.money -= cost; addItem(this.bag, id, 1); if (id === 'share') this.world.x.share = 1;
    this.flush();
    return '';
  }
  // something happened out there (explore.js, wild.js, trek.js): what it is worth, and what goes into the journal
  tripEvent(e) {
    const p = this.tripPet(), x = this.world.x;
    if (!worldOn() || !e || !p || !x) return;
    if (e.kind === 'found') { if (ITEMS[e.item].drawn && e.item !== 'candy') { e.first = !x.items[e.item]; x.items[e.item] = 1; } this.peace(p, e.skill ? 'treasure' : e.bush ? 'gather' : 'find'); }
    else if (e.kind === 'path' && e.found !== false) this.peace(p, 'area');
    else if (e.kind === 'mark' && e.first) this.peace(p, 'mark');
    else if ((e.kind === 'social' || e.kind === 'fed') && e.ready) this.peace(p, 'befriend', e.lv);
    else if (e.kind === 'met') this.peace(p, 'species');
    for (const q of dueGifts(this.world)) {
      if (q.candy) addItem(this.bag, 'candy', q.candy); if (q.money) this.purse.money += q.money;
      this.xpNews.push({ gift: q });
    }
    this.save();
  }
  bestLevel() { return Math.max(1, ...[...this.pets, ...this.box].filter((p) => !p.isEgg()).map((p) => p.lv)); }

  // Fill the feeder. Counts as care for the streak, but only if something was missing.
  refillFeeder() {
    const added = RULES.pasture.meals - this.yard.food;
    if (added <= 0) return 0;
    this.yard.food = RULES.pasture.meals;
    this.player.careToday();
    this.save();
    return added;
  }

  // ---- expeditions: only the companion goes, and it stays the companion until it is home
  tripPet() { return this.world.trip ? this.pets.find((p) => p.uid === this.world.trip.uid) || null : null; }
  // After loading: an expedition that can't go on (its pet is gone, or isn't the companion)
  // simply ends at home. The bag and everything found stay.
  restoreTrip() {
    const t = this.world.trip;
    if (!t) return;
    const p = this.tripPet();
    if (!p || p.uid !== this.companionUid || p.isEgg()) { this.world.trip = null; return; }
    p.away = true;
    if (worldOn()) t.skill = skillOf(p.speciesId);
  }
  // Returns an error text, or '' when the companion has set out.
  startTrip(area) {
    const p = this.companion;
    if (!p) return 'Choose a companion first';
    const err = startTrip(this.world, p, area, nowEpoch());
    if (err) return err;
    p.away = true; p.waited = 0;
    this.save();
    return '';
  }
  // reason: 'home' (the player called it), 'tired', 'fainted'. Returns the report.
  endTrip(reason = 'home', at = nowEpoch()) {
    const p = this.tripPet(), r = endTrip(this.world, reason, at);
    if (p) { p.away = false; p.tiredMin = 0; }
    this.save();
    return r;
  }
  dismissReport() { this.world.report = null; this.save(); }
  // through a pathway that was found: only when the player said yes
  goThere(to) { const e = worldOn() ? goThere(this.world, to) : null; if (e) this.save(); return e; }
  travel(to) { const e = travel(this.world, to); if (e) this.save(); return e; }
  // called by the trip's pet after each minute of its clock (live: not a catch-up)
  tripMinute(p, epoch, live) {
    if (!this.world.trip || this.world.trip.uid !== p.uid) return;
    const watched = live && this.tripVisible;
    let e = tripMinute(this.world, p, this.bag, epoch, watched);
    const t = this.world.trip;
    // the area's wild Pokemon come and go by the same clock; unwatched, it may look into the grass
    if (t && refreshWild(this.world, t.area, epoch)) this.save();
    if (t && !e && !watched) e = wildMinute(this.world, p, this.bag, epoch);
    if (!e) return;
    if (e.kind === 'home') { p.away = false; p.tiredMin = 0; }
    this.tripEvent(e);
    this.tripNews.push(e);
    this.save();
  }
  // A fight with a wild Pokemon: only when the player said so. Applied and written at once.
  // A companion that fainted is home when this returns; the screen still plays the fight.
  fightWild(id) {
    const p = this.tripPet();
    if (!p) return { error: 'Not on an expedition' };
    const r = fightWild(this.world, p, id);
    if (r.error) return r;
    if (r.fainted) this.endTrip('fainted');
    r.reward.money = r.won ? payWild(this.purse, r.wild.lv).money : 0;
    this.flush();
    return r;
  }
  // A wild Pokemon joins: one beaten in a fight, or one that became a friend (wild.js). Only
  // when the player said yes; certain if there is room. It goes to the pasture at its level (to the
  // PC if the team is full)
  // and the companion stays the companion. Nobody is ever released to make room.
  // An older save may hold more than the limit (it was six): they all stay, and there is no
  // room until fewer than maxOwned are left.
  roomLeft() { return Math.max(0, RULES.maxOwned - this.ownedCount()); }
  pcRoom() { return Math.max(0, RULES.pc.places - this.box.length); }
  canTake() { return this.roomLeft() > 0 || this.pcRoom() > 0; }
  noRoom() { return 'No room: the team and the PC are full'; }
  // somebody new: into the pasture, or the PC if the team is full. True if it went to the PC
  takeIn(p) { const pc = this.roomLeft() < 1; (pc ? this.box : this.pets).push(p); return pc; }
  recruit(id) {
    if (!joinable(this.world, id)) return { error: 'It is gone' };
    if (!this.canTake()) return { error: this.noRoom() };
    this.updatePasture();  // the pasture's clock is up to date before anybody joins
    const x = takeAlong(this.world, id), p = this.newPet();
    p.joinWild(x.dex, joinLevel(x.lv, this.bestLevel()));
    const pc = this.takeIn(p);
    this.flush();
    return { pet: p, pc };
  }
  declineOffer() { declineOffer(this.world); this.save(); }
  // the wild friend that came home with a tired companion (explore.js endTrip): yes or no
  recruitGuest() {
    const r = this.world.report, x = r && r.guest;
    if (!x) return { error: 'It is gone' };
    if (!this.canTake()) return { error: this.noRoom() };
    this.updatePasture();
    const p = this.newPet();
    p.joinWild(x.dex, joinLevel(x.lv, this.bestLevel())); legendGot(this.world, x.dex);
    const pc = this.takeIn(p);
    r.guest = null; r.joined = [...r.joined, x.dex];
    this.flush();
    return { pet: p, pc };
  }
  dropGuest() { if (this.world.report) this.world.report.guest = null; this.save(); }
  // a berry for a wild Pokemon: only when the player said so
  feedWild(id, item) {
    const r = feed(this.world, this.bag, id, item);
    if (!r.error) { this.tripEvent(r); this.flush(); }
    return r;
  }
  // a berry from the bag for the companion out there: only when the player said so
  useItem(id) {
    const p = this.tripPet();
    if (!p) return { error: 'For expeditions' };
    const r = useItem(this.world, p, this.bag, id);
    if (!r.error) this.flush();
    return r;
  }

  // ---- habitat <-> pasture
  canMove(p) { return !!p && !p.away && !p.awaitingStarter() && p.ceremony === CER_NONE && !p.evolving(); }

  // Make `p` the companion (null = leave the habitat empty); the previous one goes to the
  // pasture. Nothing about the pets changes. Returns an error string, or '' on success.
  setCompanion(p) {
    const old = this.companion;
    if (p === old) return '';
    if (this.world.trip) return 'On an expedition: come home first';
    if (p && this.box.includes(p)) return 'Take it out of the PC first';
    if (p && (p.isEgg() || !this.pets.includes(p))) return 'Wait until it hatches';
    if ((p && !this.canMove(p)) || (old && !this.canMove(old))) return 'Busy right now';
    this.updatePasture();  // the pasture's clock is up to date before anybody joins or leaves
    this.companionUid = p ? p.uid : 0;
    for (const q of [p, old]) if (q) { q.waited = 0; q.engaged = false; q.resumeClock(); }
    this.save();
    return '';
  }

  // ---- team <-> PC (DESIGN.md §16). Nothing about the Pokemon changes, and in the PC no time passes
  // for it. Only at home. Everything is checked before anything moves, and one save has both lists, so
  // nobody can be lost or be there twice. Each returns an error text, or ''.
  whyNotStore(p, swap = false) {
    if (this.world.trip) return 'On an expedition: come home first';
    if (!p || !this.pets.includes(p)) return 'Not in your team';
    if (p.isEgg()) return 'Eggs stay with you';
    if (!this.canMove(p)) return 'Busy right now';
    if (!swap && !this.pets.some((q) => q !== p && !q.isEgg())) return 'One has to stay with you';
    if (!swap && this.pcRoom() < 1) return 'The PC is full';
    return '';
  }
  whyNotTakeOut(p) {
    if (this.world.trip) return 'On an expedition: come home first';
    return !p || !this.box.includes(p) || p.ceremony !== CER_NONE ? 'Not in the PC' : '';
  }
  store(p) {
    const e = this.whyNotStore(p); if (e) return e;
    this.updatePasture();
    this.pets = this.pets.filter((q) => q !== p); this.box.push(p);
    if (this.companionUid === p.uid) this.companionUid = 0;
    p.waited = 0; p.engaged = false;
    this.flush();
    return '';
  }
  takeOut(p) {
    const e = this.whyNotTakeOut(p) || (this.roomLeft() < 1 ? 'Your team is full' : ''); if (e) return e;
    this.updatePasture();
    this.box = this.box.filter((q) => q !== p); this.pets.push(p);
    p.waited = 0; p.engaged = false; p.resumeClock();
    this.flush();
    return '';
  }
  // `p` comes out and `old` takes its place in the PC; if that was the companion, `p` is now
  swapPc(p, old) {
    const e = this.whyNotTakeOut(p) || this.whyNotStore(old, true); if (e) return e;
    this.updatePasture();
    this.pets[this.pets.indexOf(old)] = p; this.box[this.box.indexOf(p)] = old;
    if (this.companionUid === old.uid) this.companionUid = p.uid;
    for (const q of [p, old]) { q.waited = 0; q.engaged = false; }
    p.resumeClock();
    this.flush();
    return '';
  }

  // ---- the nest: a free egg every 12 h while there's room (placeholder until
  // eggs get a real source: economy / catching are later phases)
  nestReady() {
    return this.ownedCount() < RULES.maxOwned && !this.starterPet() &&
      nowEpoch() >= this.player.nestReadyAt && this.player.registeredCount() > 0;
  }
  nestWaitS() { return Math.max(0, this.player.nestReadyAt - nowEpoch()); }
  // new eggs always go to the pasture, even when the habitat is empty
  takeNestEgg() {
    if (!this.nestReady()) return null;
    const egg = this.newPet();
    egg.newEgg(this.ownedSpecies(egg));
    egg.lastSeenEpoch = nowEpoch();
    this.pets.push(egg);
    this.player.nestReadyAt = nowEpoch() + RULES.nestHours * 3600;
    this.save();
    return egg;
  }

  activeCeremony() { return [...this.pets, ...this.box].find((p) => p.ceremony !== CER_NONE) || null; }
  starterPet() { return this.pets.find((p) => p.awaitingStarter()) || null; }

  reset() {
    this.wiped = true;
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(V6_SAVE_KEY);
    localStorage.removeItem(V5_SAVE_KEY);
    localStorage.removeItem(V4_SAVE_KEY);
    localStorage.removeItem(V3_SAVE_KEY);  // or the old save would be upgraded again
    localStorage.removeItem(OLD_SAVE_KEY);
  }
}
