// What the buttons of the test version do (test.html, testlab.js): changes to the Game's state,
// no page. Never used by the real game.
import { callLegends, callsNow, pageOf } from './world.js';
import { befriend, newPals, setClose } from './friends.js';
import { stageLevel } from './battle.js';
import { DEX } from './data.js';
import { RULES } from './rules.js';
import { newCafe, arrivals, RECIPE_IDS } from './cafe.js';
import { SPECIES_TYPES } from './types.js';
import { evolveLevel, noTraining } from './growth.js';
import { GEAR_IDS, noCooldowns, place } from './gear.js';
import { ITEM_IDS, ITEMS, addItem } from './items.js';
import { AREAS, AREA_IDS, pathId } from './areas.js';
import { newWorld, node } from './explore.js';
import { refreshWild, wantsToJoin, canBefriend } from './wild.js';
import { REGIONS, skillOf } from './regions.js';
import { friendMax } from './explore.js';

export const HOUR = 3600e3;
const epoch = () => Math.floor(Date.now() / 1000);
const nameOf = (p) => (p.isEgg() ? 'The egg' : p.nick || DEX[p.speciesId].name);
const only = (p) => (!p ? 'Choose a Pokemon first' : p.isEgg() ? 'It is still an egg' : '');

// ---- Pokemon
export function addPokemon(game, dex, lv, shiny = false) {
  if (!(dex >= 1 && dex <= 151)) return 'No such Pokemon';
  if (!game.canTake()) return 'Full: the team and the PC. Remove one first';
  game.updatePasture();
  const p = game.newPet();
  p.joinWild(dex, Math.max(1, Math.min(RULES.growth.maxLevel, Math.round(lv) || 1)));
  p.shiny = !!shiny;
  if (shiny) p.registerSpecies(dex);
  if (!p.ctype) p.chooseType(SPECIES_TYPES[dex][0]);
  p.askType = false;
  const pc = game.takeIn(p);
  game.flush();
  return `${nameOf(p)} is in the ${pc ? 'PC' : 'pasture'}`;
}
// the PC: some of different kinds, or everybody gone
export function fillPc(game, n = 10) {
  let k = 0;
  while (k < n && game.pcRoom()) {
    const p = game.newPet(), dex = 1 + Math.floor(Math.random() * 151);
    p.joinWild(dex, 1 + Math.floor(Math.random() * 40)); if (!p.ctype) p.chooseType(SPECIES_TYPES[dex][0]);
    p.askType = false; game.box.push(p); k++;
  }
  game.flush();
  return k ? `${k} more in the PC: MORE, then PC, in the Apps` : 'The PC is full';
}
export function emptyPc(game) { game.box = []; game.flush(); return 'The PC is empty'; }
export function removePokemon(game, p) {
  if (!p) return 'Choose a Pokemon first';
  if (p.away) game.endTrip('home');
  const name = nameOf(p);
  game.pets = game.pets.filter((q) => q !== p);
  if (game.companionUid === p.uid) { const q = game.pets.find((r) => !r.isEgg()); game.companionUid = q ? q.uid : 0; if (q) q.resumeClock(); }
  if (!game.pets.length) game.nobodyLeft();
  game.flush();
  return `${name} removed`;
}
export function addEgg(game) {
  if (game.roomLeft() < 1) return `Full: ${RULES.maxOwned} is the most. Remove one first`;
  if (game.starterPet()) return 'Choose the first Pokemon first';
  game.player.nestReadyAt = 0;
  game.flush();
  return 'The nest has an egg: tap it in the habitat';
}
export function setLevel(game, p, lv) {
  const e = only(p); if (e) return e;
  p.lv = Math.max(1, Math.min(RULES.growth.maxLevel, lv)); p.xp = 0; p.evoDeclinedLv = 0;
  game.flush();
  return `${nameOf(p)} is level ${p.lv}`;
}
export function readyToEvolve(game, p) {
  const e = only(p); if (e) return e;
  if (!DEX[p.speciesId].evolvesTo) return `${nameOf(p)} does not evolve further`;
  p.lv = Math.max(p.lv, evolveLevel(p.speciesId)); p.evoDeclinedLv = 0;
  Object.assign(p, { sleeping: false });
  game.flush();
  return `${nameOf(p)} can evolve: make it the companion and tap it`;
}
export function askType(game, p) {
  const e = only(p); if (e) return e;
  if (SPECIES_TYPES[p.speciesId].length < 2) return `${nameOf(p)} has only one type`;
  p.ctype = ''; p.askType = true;
  game.flush();
  return 'It will ask for its type again';
}
export function setNature(game, p, id) {
  const e = only(p); if (e) return e;
  Object.assign(p, { nature: id, natCare: 0, natAt: 0, natKnown: false, sleeping: false });
  game.flush();
  return `${nameOf(p)} is ${id} (not discovered yet)`;
}
export function discover(game, p) {
  const e = only(p); if (e) return e;
  Object.assign(p, { natCare: RULES.nature.cares, natKnown: false, sleeping: false });
  game.flush();
  return 'Look at it in the habitat or the pasture';
}
export function setBond(game, p, v) { const e = only(p); if (e) return e; p.bond = v; game.flush(); return `${nameOf(p)}: bond ${v}${p.nature !== 'shy' || !p.natKnown ? '' : v < RULES.nature.warmBond ? ', still wary of you' : ', it trusts you'}`; }
// the chosen one and another, both in the pasture (the companion isn't there)
export function makeBuddies(game, p) {
  const here = game.pasture.filter((q) => !q.isEgg()), a = here.includes(p) ? p : here[0], b = here.find((q) => q !== a);
  if (!b) return 'Two Pokemon have to be in the pasture';
  befriend(game.pals, a.uid, b.uid); for (const q of [a, b]) Object.assign(q, { sleeping: false, energy: Math.max(q.energy, 60) });
  game.flush();
  return `${nameOf(a)} and ${nameOf(b)}: look in the pasture`;
}
export function noBuddies(game) { game.pals = newPals(); game.flush(); return 'Nobody is best friends any more (test only)'; }
const NEEDS = {
  good: { fullness: 100, joy: 100, energy: 100, hygiene: 100, poops: 0, weight: 0, sleeping: false },
  low: { fullness: 15, joy: 15, energy: 20, hygiene: 15, sleeping: false },
  hungry: { fullness: 15, sleeping: false }, bored: { joy: 20, sleeping: false }, tired: { energy: 28, sleeping: false },
  dirty: { hygiene: 25, sleeping: false }, piles: { poops: 2, sleeping: false }, heavy: { weight: 80 }, asleep: { sleeping: true, energy: 30 },
};
export function setNeeds(game, p, kind) {
  const e = only(p); if (e) return e;
  if (kind === 'asleep' && p.away) return 'It is exploring';
  Object.assign(p, NEEDS[kind], { tiredMin: 0, lightHold: 0 });
  game.flush();
  return `${nameOf(p)}: ${kind === 'good' ? 'everything full' : kind === 'low' ? 'everything low' : kind}`;
}
export function setTraining(game, p, full) {
  const e = only(p); if (e) return e;
  p.train = full ? { ...noTraining(), atk: RULES.training.statCap, spe: RULES.training.totalCap - RULES.training.statCap } : noTraining();
  p.ptFrac = { hp: 0, atk: 0, def: 0, spe: 0 };
  game.flush();
  return `${nameOf(p)}: training ${full ? 'full' : 'back to 0'}`;
}

// ---- equipment
// everyone may use everything at once: no waits, allowed to train, needs that make it want to
export function readyForGear(game) {
  for (const p of game.pets) {
    if (p.isEgg()) continue;
    p.gearCd = noCooldowns(); p.pt = { on: true, hp: true, atk: true, def: true, spe: true };
    Object.assign(p, { sleeping: false, energy: 48, hygiene: 50, joy: 45, fullness: 80 });
    if (Object.values(p.train).reduce((a, b) => a + b, 0) >= RULES.training.totalCap) p.train = noTraining();
  }
  game.flush();
  return 'Everyone may use the equipment now: tap a piece';
}
const SETS = [['bag', 'dummy', 'course', 'mat', 'cushion'], ['music', 'ball', 'doll', 'basin', 'bag'], ['mat', 'cushion', 'basin', 'music', 'ball'], ['doll', 'basin', 'dummy', 'course', 'mat']];
export function placeSet(game, where) {
  const g = game.gear, was = g[where][0], n = SETS.findIndex((s) => s[0] === was), set = SETS[(n + 1) % SETS.length];
  giveGear(game);
  g[where].fill(null);
  g[where].forEach((_, i) => place(g, where, i, set[i]));
  game.flush();
  return `${where === 'home' ? 'Habitat' : 'Pasture'}: set ${((n + 1) % SETS.length) + 1} of ${SETS.length}`;
}
export function giveGear(game) {
  for (const id of GEAR_IDS) game.gear.own[id] = Math.max(game.gear.own[id] || 0, 3);
  game.flush();
  return 'You own 3 of every piece';
}
export function feeder(game, share) { game.yard.food = Math.round(RULES.pasture.meals * share); game.flush(); return share ? 'Feeder changed' : 'The feeder is empty'; }

// ---- money, items, progress
export function giveMoney(game, n) { game.purse.money = Math.max(0, game.purse.money + n); game.flush(); return `Money: ${game.purse.money}`; }
export function noMoney(game) { game.purse.money = 0; game.flush(); return 'Money: 0'; }
export function giveBerries(game) { for (const id of ITEM_IDS) if (!ITEMS[id].drawn) addItem(game.bag, id, 10); game.flush(); return '10 more of each berry'; }
export function fillDex(game) { for (let i = 1; i <= 151; i++) game.player.dexReg[(i - 1) >> 3] |= 1 << ((i - 1) & 7); game.flush(); return 'The Pokedex is full'; }
export function setStage(game, n) {
  const max = RULES.battle.stages;
  game.player.challengeStage = Math.max(1, Math.min(max, Math.round(n) || 1));
  game.flush();
  return `The battle ladder is at stage ${game.player.challengeStage}`;
}

// ---- the cafe
export function callGuests(game) {
  const c = game.cafe; c.came = Math.min(c.came, RULES.cafe.perDay - RULES.cafe.seats);
  for (let i = 0; i < RULES.cafe.seats; i++) { c.next = epoch(); arrivals(c, epoch()); }
  game.flush(); return `${c.guests.length} customers in the cafe`;
}
export function stationMoney(game) { game.purse.money = Math.max(game.purse.money, RULES.world.pop.station); game.flush(); return 'Tap the sign on the counter'; }
export function giveStation(game) { const c = game.cafe; c.station = 1; c.pops = { chocolate: 0, strawberry: 0, vanilla: 0, ...c.pops }; game.flush(); return 'It is on the counter'; }
export function callPops(game) { const c = game.cafe; if (!c.station) giveStation(game); c.guests = []; callGuests(game); const l = Object.keys(c.pops); c.guests.forEach((q, i) => { q.want = `pop_${l[i % l.length]}`; }); game.flush(); return 'Three cake pops, please'; }
export function learnRecipes(game) { for (const id of RECIPE_IDS) game.cafe.book[id] ||= 1; game.flush(); return 'You know all recipes'; }
export function newCafeDay(game) { game.cafe.came = 0; for (const p of game.pets) p.drinks = 0; game.flush(); return 'Customers and drinks: a new day'; }
export function resetCafe(game) { game.cafe = newCafe(epoch()); game.flush(); return 'The cafe is new again'; }

// ---- expeditions
export function openAreas(game) {
  game.world.areas = [...AREA_IDS];
  game.world.paths = [...new Set(AREA_IDS.flatMap((a) => AREAS[a].paths.map((q) => pathId(a, q.to))))];
  game.flush();
  return 'All areas and pathways are open';
}
export function growBushes(game) { for (const id of AREA_IDS) node(game.world, id).bushes = {}; game.flush(); return 'Every bush has berries'; }
// the area's own rule for arrivals, asked until there are some
export function callWild(game) {
  const t = game.world.trip;
  if (!t) return 'Send the companion exploring first';
  const n = node(game.world, t.area), at = epoch();
  for (let i = 0; i < 60 && (n.wild || []).filter((x) => !x.hidden).length < 2; i++) {
    n.wild = (n.wild || []).filter((x) => !x.hidden);
    n.next = at; refreshWild(game.world, t.area, at);
  }
  game.flush();
  return `${n.wild.filter((x) => !x.hidden).length} wild Pokemon around`;
}
export function makeFriend(game) {
  const t = game.world.trip;
  if (!t) return 'Send the companion exploring first';
  const list = () => (node(game.world, t.area).wild || []).filter((x) => !x.hidden && canBefriend(x));
  for (let i = 0; i < 20 && !list().length; i++) { const n = node(game.world, t.area); n.wild = []; callWild(game); }
  const x = list().find((q) => !wantsToJoin(q)) || list()[0];
  if (!x) return 'Nobody friendly came: try again';
  x.friend = friendMax(x);
  game.flush();
  return `${DEX[x.dex].name} wants to join${game.canTake() ? '' : ' (but you have no room)'}`;
}
export function healTrip(game) {
  const t = game.world.trip, p = game.tripPet();
  if (!t || !p) return 'Send the companion exploring first';
  t.hp = p.stat('hp'); p.energy = 100;
  game.flush();
  return 'Full HP and energy';
}

// ---- a whole game with something of everything, and room for one more
const TEAM = [[5, 36], [25, 22], [95, 25]];  // small, lively and long; room for one more
export function everything(game) {
  game.world = newWorld(); game.pets = []; game.box = []; game.companionUid = 0; game.bag = {};
  Object.assign(game.player, { news: null, combat: 1, nestReadyAt: 0, scene: -1 });
  for (const [dex, lv] of TEAM) addPokemon(game, dex, lv);
  game.companionUid = game.pets[0].uid;
  game.pets[0].resumeClock();
  game.purse.money = 5000; resetCafe(game); callGuests(game);
  game.gear.home.fill(null); game.gear.yard.fill(null);
  giveBerries(game); openAreas(game); placeSet(game, 'home'); placeSet(game, 'yard'); readyForGear(game);
  game.yard.food = RULES.pasture.meals;
  game.flush();
  return 'Ready: three Pokemon, all equipment, all areas';
}

// ---- Combat V2 (DESIGN.md §18)
export function setFriends(game, a, b, k) {
  const e = only(a) || only(b); if (e) return e; if (a === b) return 'Choose two different ones';
  if (k >= 1) befriend(game.pals, a.uid, b.uid); else setClose(game.pals, a.uid, b.uid, k);
  game.flush();
  return `${nameOf(a)} and ${nameOf(b)}: ${k >= 1 ? 'best friends' : k ? 'friends' : 'strangers'}`;
}
// a stage can be played (never back: what was beaten stays beaten)
export function reach(game, n) { game.player.challengeStage = Math.max(game.player.challengeStage, n); game.flush(); }
export function matchLevel(game, n) { const lv = stageLevel(n); for (const p of game.pets) if (!p.isEgg()) { p.lv = lv; p.xp = 0; } game.flush(); return `Everyone is level ${lv}, like stage ${n}`; }

// ---- World Expansion V2 (DESIGN.md §19)
export function goRegion(game, rid) {
  const p = game.companion, ids = REGIONS[rid].areas.map((a) => a[0]);
  if (!p || p.isEgg()) return 'Choose a companion first';
  for (const id of ids) if (!game.world.areas.includes(id)) game.world.areas.push(id);
  if (game.world.trip) Object.assign(game.world.trip, { area: ids[0], offer: null, away: null, skill: skillOf(p.speciesId) }); else { p.sleeping = false; const e = game.startTrip(ids[0]); if (e) return e; }
  game.flush();
  return '';
}
export function newMap(game) { if (game.world.trip) game.endTrip('home'); game.world = newWorld(); game.flush(); return 'Only the Forest Entrance is known'; }
export function allMarks(game) { openAreas(game); game.world.x.marks = [...AREA_IDS]; for (const l of Object.values(game.world.x.leg)) l.next = 0; game.tripEvent({ kind: 'none' }); game.flush(); return 'All landmarks are in the journal'; }
export function callLegend(game) {
  const t = game.world.trip, d = Object.keys(RULES.world.legends).find((k) => t && RULES.world.legends[k].area === t.area);
  if (!t) return 'Send the companion exploring first'; if (!d) return 'None lives here: try Frozen Summit, Volcanic Crater, Research Wing or Restricted Chamber';
  allMarks(game); game.world.x.leg[d] = { next: 0, got: 0 }; refreshWild(game.world, t.area, epoch()); callLegends(game.world, t.area, epoch(), 60, +d); game.flush();
  return (node(game.world, t.area).wild || []).some((x) => x.dex === +d) ? `${DEX[d].name} is here` : `You have ${DEX[d].name} already: there is one of each`;
}
// the trail of a special one from its first sign (world.js signAt): everything it asks for is done. Then a day further each time
export function startTrail(game, dex) {
  const l = RULES.world.legends[dex], w = game.world; openAreas(game); if ([...game.pets, ...game.box].some((p) => p.speciesId === dex)) return `You have ${DEX[dex].name} already: there is one of each`;
  if (l.marks) w.x.marks = [...AREA_IDS]; else { const q = pageOf(w, l.page), add = (list, more) => { for (const v of more) if (!list.includes(v)) list.push(v); }; add(w.x.marks, q.areas); add(w.met, q.species); for (const i of q.items) w.x.items[i] = 1; }
  for (const d of l.after || []) w.x.leg[d] = { signs: RULES.world.trail, day: 0, got: 1, next: epoch() + 30 * 86400 };  // had, and far away: their own trails would lie in its way
  w.x.leg[dex] = { next: 0, got: 0 }; for (const n of Object.values(w.nodes)) if (n.wild) n.wild = n.wild.filter((x) => x.dex !== dex);
  return toTrail(game, dex);
}
export function trailDay(game) {  // as if it were tomorrow, for the trails only
  const legs = Object.entries(game.world.x.leg).filter(([, l]) => l.signs && !l.got); if (!legs.length) return 'Start a trail first';
  for (const [, l] of legs) { l.day = 0; l.next = 0; } return toTrail(game, +legs[legs.length - 1][0]);
}
function toTrail(game, dex) {
  const q = callsNow(game.world, epoch()).find((c) => c.dex === dex); if (!q) return 'Nothing to be found now';
  const e = goRegion(game, AREAS[q.area].dest); if (e) return e; game.world.trip.area = q.area; node(game.world, q.area); refreshWild(game.world, q.area, epoch()); game.flush();
  return q.n === undefined ? `${DEX[dex].name} is here` : `Sign ${q.n + 1} of ${RULES.world.trail}: tap what glows`;
}
export function giveCandy(game) { addItem(game.bag, 'candy', 5); game.flush(); return 'In the bag'; }
export function giveShare(game) { if (!game.bag.share) addItem(game.bag, 'share', 1); game.world.x.share = 1; game.flush(); return 'In the bag, switched on'; }
export function freshPeace(game) { for (const p of game.pets) { p.peace = undefined; p.pops = 0; p.drinks = 0; } game.flush(); return 'It counts again'; }
