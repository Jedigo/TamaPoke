// JS port of pet.cpp / pet.h (game logic). Kept deliberately close to the C++
// so the two can be diffed and kept in sync with the firmware fork.
// Differences from the firmware:
//  - millis() is Date.now(); NVS Preferences -> localStorage (JSON).
//  - A browser tab gets frozen in the background, so a big gap between live
//    ticks is applied with the firmware's offline-progression rules (as if the
//    device had been powered off) instead of replaying live minutes.
import { NATURE_IDS, randomNature, learn } from './nature.js';
import { cleanJourney } from './journey.js';
import { DEX, CLASSIC_DEX, DEX_EEVEE, R_COMUN, R_RARO, R_LEGENDARIO } from './data.js';
import { sfx } from './audio.js';
import { RULES } from './rules.js';
import { SPECIES_TYPES } from './types.js';
import { learnedBetween } from './moves.js';
import { addXp, xpToNext, trainingXp, combatStat, addTraining, trainingFull, trainingTotal, noTraining, familyOf, evolveLevel } from './growth.js';
import { noPrefs, noFrac, noCooldowns, cleanPrefs, cleanFrac, cleanCooldowns } from './gear.js';

// Debug speed-up: add ?speed=60 to the URL (1 game minute per real second).
const SPEED = Math.max(1, +new URLSearchParams(location.search).get('speed') || 1);
export const PET_TICK_MS = 60000 / SPEED;
export const EAT_ANIM_MS = 2500, HEART_MS = 1500, EVOLVE_ANIM_MS = 9200, CEREMONY_MS = 10000;
const FAREWELL_AGE_MIN = 3 * 24 * 60;
const RUNAWAY_TICKS = 60;
const OFFLINE_GAP_MS = 3 * PET_TICK_MS;  // a longer hole between frames = the tab was asleep

export const CER_NONE = 0, CER_FAREWELL = 1, CER_RUNAWAY = 2, CER_RELEASE = 3;
export const MOOD_HAPPY = 0, MOOD_SAD = 1, MOOD_EATING = 2, MOOD_SLEEPING = 3;
export const MED_COUNT = 8;
const MED_LV10 = 1, MED_LV25 = 2, MED_LV50 = 4, MED_BERRY = 8, MED_STREAK7 = 16,
  MED_BOND = 32, MED_FINAL = 64, MED_FIT = 128;

export const millis = () => Date.now();
export const timeLeft = (deadline) => (deadline ? Math.max(0, deadline - millis()) : 0);
const random = (a, b) => (b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a)));
const clamp100 = (v) => (v < 0 ? 0 : v > 100 ? 100 : v);
const dropTo = (v, d, fl) => (v <= fl ? v : v - fl > d ? v - d : fl);
const localDay = (epoch) => {  // days since 1970 in local time (clockLocalDay)
  if (!epoch) return 0;
  const d = new Date(epoch * 1000);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
const nowEpoch = () => Math.floor(Date.now() / 1000);

// Player-wide state: survives across pets (the firmware keeps these on the one Pet object).
const PLAYER_FIELDS = ['dexReg', 'dexShinyReg', 'streak', 'bestStreak', 'lastCareDay', 'lastMilestone',
  'gameHi', 'strHi', 'totalMedals', 'lastEnd', 'scene', 'nestReadyAt', 'nextUid', 'challengeStage', 'gift', 'news', 'lastUid', 'lastBondDay', 'combat', 'journey'];
export class Player {
  constructor() {
    this.dexReg = new Array(19).fill(0); this.dexShinyReg = new Array(19).fill(0);
    this.streak = 0; this.bestStreak = 0; this.lastCareDay = 0; this.lastMilestone = 0;
    this.gameHi = 0; this.strHi = 0; this.totalMedals = 0; this.lastEnd = CER_NONE;
    this.journey = { stars: {}, cups: 0 };  // Combat V2 (journey.js): rematches; the stages themselves are challengeStage
    this.challengeStage = 1;  // next battle-ladder stage to beat
    this.scene = -1;        // background scene (-1 = follow the first pet's biome)
    this.nestReadyAt = 0;   // epoch when the nest offers its next free egg
    this.nextUid = 1;
    this.news = null;       // one-time message after a save upgrade, until dismissed
    this.lastUid = 0;       // the pet the player tapped last (v4 only: the v5 upgrade made it the companion)
    this.lastBondDay = 0;   // day the once-a-day bond gift was last given
    this.gift = 0;          // the first ball was given (game.js firstBall)
    this.combat = 1;        // this save knows about types and attacks (0 = explain them once)
    this.milestoneUntil = 0;
  }
  isRegistered(dex) { return dex >= 1 && dex <= 151 && !!(this.dexReg[(dex - 1) >> 3] & (1 << ((dex - 1) & 7))); }
  isShinyRegistered(dex) { return dex >= 1 && dex <= 151 && !!(this.dexShinyReg[(dex - 1) >> 3] & (1 << ((dex - 1) & 7))); }
  registeredCount() { let n = 0; for (let b of this.dexReg) for (; b; b &= b - 1) n++; return n; }  // asked for every frame: one step per species that is in it
  toJSON() { const o = {}; for (const k of PLAYER_FIELDS) o[k] = this[k]; return o; }
  load(o) {
    for (const k of PLAYER_FIELDS) if (k in o) this[k] = o[k];
    if (!('combat' in o)) this.combat = 0;
    this.journey = cleanJourney(o.journey);
    if (!('lastBondDay' in o)) this.lastBondDay = this.lastCareDay;
  }
  // Any care counts for the daily streak, once per day. Returns the day (0 = no valid clock).
  careToday() {
    const d = localDay(nowEpoch());
    if (d === 0 || d === this.lastCareDay || d + 1 === this.lastCareDay) return d;
    if (this.lastCareDay === 0 || d === this.lastCareDay + 1) this.streak++;
    else { this.streak = 1; this.lastMilestone = 0; }
    this.lastCareDay = d;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;
    const ms = this.streak >= 100 ? 100 : this.streak >= 30 ? 30 : this.streak >= 7 ? 7 : this.streak >= 3 ? 3 : 0;
    if (ms > this.lastMilestone) { this.lastMilestone = ms; this.milestoneUntil = millis() + 4500; }
    return d;
  }
  showMilestone() { return timeLeft(this.milestoneUntil) > 0; }
}

// per-pet fields persisted to localStorage
const PET_FIELDS = ['uid', 'fullness', 'joy', 'energy', 'hygiene', 'poops', 'weight', 'lv', 'xp', 'train',
  'stages', 'act', 'marks', 'legacy', 'berryKnown', 'shiny', 'eggShiny', 'starterPick', 'ageMinutes',
  'speciesId', 'eggTarget', 'eggTaps', 'careMistakes', 'sleeping', 'lastSeenEpoch',
  'bond', 'medals', 'nick', 'mistakeCooldown', 'neglectTicks', 'bondToday', 'evoDeclinedLv',
  'farDeclinedAge', 'ceremony', 'ceremonyUntil', 'battleWins', 'battleLosses', 'battleReadyAt', 'lightHold', 'bondDay', 'ctype',
  'pt', 'ptSet', 'ptFrac', 'gearCd', 'mealWait', 'drinks', 'drinkDay',
  'nature', 'natCare', 'natAt', 'natKnown', 'kit', 'peace', 'pops', 'popDay'];  // personality (nature.js). pt, ptFrac, gearCd: passive training: the player's choices, points below 1 waiting, and the waits (gear.js)

// is this species ruled out for a random egg? owned: species of every pet and unhatched egg
export function eggBlocked(dex, owned) {
  return RULES.eggs.unique === 'family' ? owned.some((o) => familyOf(o) === familyOf(dex)) : owned.includes(dex);
}

export class Pet {
  // player: shared Player; onSave: called whenever the pet wants to persist
  constructor(player, onSave = () => {}) {
    this.pl = player;
    this.onSave = onSave;
    this.uid = 0;
    this.kit = null;  // Combat V2 (movebook.js): the moves the player chose, by id; null: by itself
    this.finished = false;  // ceremony over: the Game removes it
    this.fullness = 80; this.joy = 80; this.energy = 80; this.hygiene = 100;
    this.poops = 0; this.mealWait = 0; this.weight = 0; this.drinks = 0; this.drinkDay = 0;  // coffee (cafe.js)
    this.resetGrowth();
    this.legacy = null;  // what the pet had before the v4 save upgrade (kept, not used)
    this.berryKnown = false; this.shiny = false;
    this.ageMinutes = 0; this.speciesId = -1; this.prevSpeciesId = -1;
    this.careMistakes = 0; this.sleeping = false; this.lastSeenEpoch = 0;
    this.ceremony = CER_NONE;
    this.bond = 0; this.nick = '';
    this.newNature();        // a save from before personalities gets one this way too
    this.battleWins = 0; this.battleLosses = 0; this.battleReadyAt = 0;
    this.ctype = '';         // the one type it fights with; '' = egg, or two types and not chosen yet
    this.askType = false;    // it just got a choice of types: the UI offers it once
    this.medals = 0; this.newMedal = 0;
    // private
    this.lastTick = 0; this.eatUntil = 0; this.heartUntil = 0; this.evolveUntil = 0;
    this.eggTarget = 1; this.eggShiny = false; this.eggTaps = 0; this.mistakeCooldown = 0;
    this.evoDeclinedLv = 0; this.farDeclinedAge = 0; this.starterPick = false;
    this.neglectTicks = 0; this.ceremonyUntil = 0; this.bondToday = 0; this.bondDay = 0;
    this.medalUntil = 0; this.petAgainAt = 0;
    this.lightHold = 0;      // age (minutes) until which the player's sleep/wake choice holds
    this.tiredMin = 0;       // quiet minutes spent tired, so far
    this.waited = 0;         // pasture: minutes wanting the feeder or the pond
    this.engaged = false;    // set by the UI: training, fighting, playing... no dozing off
    this.away = false;       // set by the Game: it is on an expedition, not in the habitat
    // equipment (gear.js): passive training is off until the player allows it, per stat; it
    // stays with the Pokemon wherever it lives and through evolving
    this.pt = noPrefs(); this.ptSet = 0; this.ptFrac = noFrac(); this.gearCd = noCooldowns();
    this.onMinute = null;    // set by the Game: (pet, epoch, live) after each minute of its own clock
  }

  // one for life, evolving included; not known to the player yet
  newNature() { this.nature = randomNature(); this.natCare = 0; this.natAt = 0; this.natKnown = false; }

  // level and XP, training points (see growth.js), ladder stages this pet has beaten,
  // and the effort spent so far (to balance the pace: seconds and taps are measured)
  resetGrowth() {
    this.lv = 1; this.xp = 0; this.train = noTraining();
    this.ptFrac = noFrac();  // passive training's points below 1 belong to these points
    this.stages = []; this.marks = {};
    this.act = { from: 1, battles: 0, trainings: 0, sec: 0, taps: 0 };
  }

  // after load (or creation): apply the time that passed while the app was closed
  begin() {
    this.lastTick = millis();
    this.syncClock(nowEpoch());
  }

  // pasture pets run on the pasture's clock (pasture.js); this starts the habitat's
  // clock for a new companion, with no time to catch up on
  resumeClock() {
    this.lastTick = millis();
    this.lastSeenEpoch = nowEpoch();
    this.save();
  }

  // owned: species the egg must not repeat (Game.ownedSpecies)
  newEgg(owned = []) {
    this.ceremony = CER_NONE;
    this.neglectTicks = 0;
    this.weight = 0;
    this.speciesId = -1;
    this.prevSpeciesId = -1;
    this.eggTarget = this.pickEggSpecies(owned);
    this.starterPick = this.pl.registeredCount() === 0;
    this.newNature();
    let shinyBase = (this.pl.lastEnd === CER_FAREWELL ? 24 : 48) - this.careBonus();
    if (shinyBase < 8) shinyBase = 8;
    this.eggShiny = random(shinyBase) === 0;
    this.eggTaps = 0;
    this.fullness = 80; this.joy = 80; this.energy = 80; this.hygiene = 100;
    this.poops = 0; this.mealWait = 0; this.ageMinutes = 0; this.careMistakes = 0; this.mistakeCooldown = 0;
    this.sleeping = false; this.lightHold = 0; this.tiredMin = 0;
    this.save();
  }

  // Doze off when tired, get up when rested (DESIGN.md §5h). Called once per minute,
  // live and offline, after the minute's energy change.
  autoSleep() {
    const c = RULES.sleep;
    if (!c.auto || this.isEgg() || this.ceremony !== CER_NONE || this.evolving()) return;
    const held = this.ageMinutes < this.lightHold;
    if (this.sleeping) {
      if (this.energy >= c.wakeAt && !held) { this.sleeping = false; this.tiredMin = 0; }
      return;
    }
    if (this.energy > c.sleepAt || this.engaged || held) { this.tiredMin = 0; return; }
    if (++this.tiredMin >= c.tiredMin) { this.sleeping = true; this.tiredMin = 0; }
  }

  // One minute by the gentle rules: needs stop at RULES.needs.offlineFloor, no mess, no
  // slip-ups. Every minute the app was closed, and every minute of an expedition, with the
  // app open too (DESIGN.md §7e). True if the pet was awake.
  quietMinute() {
    const E = RULES.energy, F = RULES.needs.offlineFloor;
    this.ageMinutes++;
    if (this.isEgg()) {
      if (this.ageMinutes >= 3) this.hatch();
      return false;
    }
    if (this.sleeping) {
      this.energy = clamp100(this.energy + E.sleepPerMin);
      if (this.ageMinutes % 2 === 0) {
        this.fullness = dropTo(this.fullness, 1, F.fullness);
        this.joy = dropTo(this.joy, 1, F.joy);
      }
      if (this.ageMinutes % RULES.dirt.asleepEveryMin === 0) this.hygiene = dropTo(this.hygiene, 1, F.hygiene);
      this.autoSleep();
      return false;
    }
    this.fullness = dropTo(this.fullness, RULES.needs.hungerPerMin, F.fullness);
    if (this.ageMinutes % E.drainEveryMin === 0) this.energy = dropTo(this.energy, E.drain, E.offlineFloor);
    if (this.ageMinutes % RULES.dirt.everyMin === 0) this.hygiene = dropTo(this.hygiene, 1, F.hygiene);
    if (!this.away) this.digest();
    this.joy = dropTo(this.joy, 1, F.joy);
    this.autoSleep();
    return true;
  }

  // offline progression: time passed but with mercy - needs stop at RULES.needs.offlineFloor,
  // no slip-ups or runaways while away (Pet::syncClock)
  syncClock(epoch) {
    const seen = this.lastSeenEpoch;
    this.lastSeenEpoch = epoch;
    if (!seen || epoch <= seen) { this.save(); return; }
    let mins = Math.floor((epoch - seen) / 60);
    if (mins < 2 || this.ceremony !== CER_NONE || this.starterPick) { this.save(); return; }
    if (mins > 14 * 24 * 60) mins = 14 * 24 * 60;
    this.engaged = false;
    for (let i = 0; i < mins; i++) {
      this.quietMinute();
      if (this.onMinute) this.onMinute(this, seen + (i + 1) * 60, false);
    }
    console.log(`offline: ${mins} min applied (lv.${this.level()})`);
    this.save();
  }

  update(nowMs) {
    if (this.ceremony !== CER_NONE && !timeLeft(this.ceremonyUntil)) {
      this.finished = true;  // the Game removes it (or replaces it with a fresh egg)
      return;
    }
    if (nowMs - this.lastTick > OFFLINE_GAP_MS) {
      // tab was frozen/backgrounded: treat the gap like a powered-off device
      this.syncClock(nowEpoch());
      this.lastTick = nowMs;
      return;
    }
    while (nowMs - this.lastTick >= PET_TICK_MS) {
      this.lastTick += PET_TICK_MS;
      this.tick();
    }
  }

  tick() {
    if (this.ceremony !== CER_NONE) return;
    if (this.starterPick) return;
    this.lastSeenEpoch = nowEpoch();
    if (this.away && !this.isEgg()) {  // out exploring: the gentle rules, and the trip's own minute
      this.quietMinute();
      if (this.weight > 0 && this.ageMinutes % 3 === 0) this.weight--;
      this.checkMedals();
      if (this.onMinute) this.onMinute(this, this.lastSeenEpoch, true);
      this.save();
      return;
    }
    this.ageMinutes++;
    if (this.isEgg()) {
      if (this.ageMinutes >= 3) this.hatch();
      this.save();
      return;
    }
    const E = RULES.energy;
    if (this.sleeping) {
      this.energy = clamp100(this.energy + E.sleepPerMin);
      if (this.weight > 0 && this.ageMinutes % 3 === 0) this.weight--;
      if (this.ageMinutes % 2 === 0) {
        this.fullness = dropTo(this.fullness, 1, 30);
        this.joy = dropTo(this.joy, 1, 35);
      }
      if (this.ageMinutes % RULES.dirt.asleepEveryMin === 0) this.hygiene = dropTo(this.hygiene, 1, 45);
      this.autoSleep();
      this.checkMedals();
      this.save();
      return;
    }
    this.fullness = clamp100(this.fullness - RULES.needs.hungerPerMin);
    if (this.ageMinutes % E.drainEveryMin === 0) this.energy = clamp100(this.energy - E.drain - (this.overweight() ? E.overweightDrain : 0));
    this.digest();
    if (this.ageMinutes % RULES.dirt.everyMin === 0) this.hygiene = clamp100(this.hygiene - 1);
    if (this.weight > 0 && this.ageMinutes % 3 === 0) this.weight--;

    let dJoy = -1;
    if (this.fullness < 30) dJoy -= 2;
    if (this.hygiene < 30) dJoy -= 2;
    if (this.poops && this.ageMinutes % RULES.poop.joyEveryMin === 0) dJoy--;
    this.joy = clamp100(this.joy + dJoy);

    if (this.mistakeCooldown > 0) this.mistakeCooldown--;
    if (this.lowestStat() <= 10 && this.mistakeCooldown === 0) {
      if (this.careMistakes < 255) this.careMistakes++;
      this.mistakeCooldown = 60;
      if (this.bond > 1) this.bond--;
    }

    this.checkMedals();

    if (this.fullness === 0 && this.joy === 0 && this.energy === 0 && this.hygiene === 0) {
      if (this.neglectTicks < RUNAWAY_TICKS) this.neglectTicks++;
    } else {
      this.neglectTicks = 0;
    }
    this.autoSleep();
    if (this.onMinute) this.onMinute(this, this.lastSeenEpoch, true);  // the equipment, when nobody watches the habitat
    this.save();  // localStorage is cheap: no deferred flush needed
  }

  lineHasUnregistered(base) {
    let cur = base;
    for (let guard = 0; cur >= 1 && cur <= 151 && guard < 6; guard++) {
      if (!this.pl.isRegistered(cur)) return true;
      if (cur === DEX_EEVEE) {
        for (let b = 134; b <= 136; b++) if (!this.pl.isRegistered(b)) return true;
        return false;
      }
      cur = DEX[cur].evolvesTo;
    }
    return false;
  }

  eggRarity() {
    return this.eggTarget >= 1 && this.eggTarget <= 151 ? DEX[this.eggTarget].rarity : R_COMUN;
  }

  pickEggSpecies(owned = []) {
    const classics = CLASSIC_DEX.filter((d) => !eggBlocked(d, owned));
    if (this.pl.registeredCount() === 0 && classics.length) return classics[random(classics.length)];
    let tier = R_COMUN;
    if (this.pl.lastEnd !== CER_RUNAWAY) {
      const blessed = this.pl.lastEnd === CER_FAREWELL;
      const rare = (blessed ? 45 : 27) + this.careBonus();
      const leg = this.pl.registeredCount() >= 25 ? (blessed ? 10 : 3) + Math.floor(this.careBonus() / 3) : 0;
      const r = random(100);
      if (r < leg) tier = R_LEGENDARIO;
      else if (r < leg + rare) tier = R_RARO;
    }
    for (let pass = Math.random() < RULES.eggs.preferNew ? 0 : 1; pass < 2; pass++) {
      for (let t = tier; t >= R_COMUN; t--) {
        const cand = [];
        for (let d = 1; d <= 151; d++) {
          if (DEX[d].rarity !== t || eggBlocked(d, owned)) continue;
          if (pass === 0 && !this.lineHasUnregistered(d)) continue;
          cand.push(d);
        }
        if (cand.length) return cand[random(cand.length)];
      }
    }
    return classics.length ? classics[random(classics.length)] : CLASSIC_DEX[0];  // unreachable with 6 slots
  }

  registerSpecies(dex) {
    if (dex < 1 || dex > 151) return;
    this.pl.dexReg[(dex - 1) >> 3] |= 1 << ((dex - 1) & 7);
    if (this.shiny) this.pl.dexShinyReg[(dex - 1) >> 3] |= 1 << ((dex - 1) & 7);
  }

  careBonus() {
    const s = this.pl.streak > 30 ? 30 : this.pl.streak;
    return Math.floor(s / 3) + Math.floor(this.bond / 25);
  }

  today() { return localDay(this.lastSeenEpoch); }

  registerCare() {
    if (this.isEgg() || this.ceremony !== CER_NONE) return;
    this.lastSeenEpoch = nowEpoch();
    learn(this, this.lastSeenEpoch);
    const d = this.pl.careToday();
    if (d > this.pl.lastBondDay) {  // the first pet cared for each day gets a little extra
      this.pl.lastBondDay = d;
      this.newBondDay();
      this.bond = clamp100(this.bond + 4);
    }
    this.checkMedals();
    this.save();
  }

  // the daily bond limit is per pet
  newBondDay() { const d = this.today(); if (d > this.bondDay) { this.bondDay = d; this.bondToday = 0; } }
  addBond(amt) {
    this.newBondDay();
    if (this.bondToday >= 20) return;
    this.bond = clamp100(this.bond + amt);
    this.bondToday += amt;
  }

  checkMedals() {
    if (this.isEgg()) return;
    const before = this.medals;
    const lv = this.level();
    if (lv >= 10) this.medals |= MED_LV10;
    if (lv >= 25) this.medals |= MED_LV25;
    if (lv >= 50) this.medals |= MED_LV50;
    if (this.berryKnown) this.medals |= MED_BERRY;
    if (this.pl.streak >= 7) this.medals |= MED_STREAK7;
    if (this.bond >= 100) this.medals |= MED_BOND;
    if (DEX[this.speciesId].evolvesTo === 0) this.medals |= MED_FINAL;
    if (this.weight === 0 && lv >= 5 && this.careMistakes === 0) this.medals |= MED_FIT;
    const gained = this.medals & ~before;
    if (gained) {
      for (let m = gained; m; m &= m - 1) this.pl.totalMedals++;
      this.newMedal = gained;
      this.medalUntil = millis() + 4000;
      if (!this.sleeping) sfx('medal');
      this.save();
    }
  }

  rename(name) { this.nick = name.slice(0, 11); this.save(); }

  // ---- combat type: one per pet, out of its species' types
  typeChoices() { return this.isEgg() ? [] : SPECIES_TYPES[this.speciesId]; }
  // One possible type is set by itself. Two wait for the player (chooseType); until then
  // ctype stays empty, whatever happens. True if it is waiting.
  settleType() {
    const t = this.typeChoices();
    if (!t.includes(this.ctype)) this.ctype = t.length === 1 ? t[0] : '';
    return t.length > 1 && !this.ctype;
  }
  needsType() { return !this.isEgg() && !this.ctype; }
  // force: for a later way of changing it; choosing is for good otherwise
  chooseType(t, force = false) {
    if (!this.typeChoices().includes(t) || (this.ctype && !force)) return false;
    this.ctype = t; this.askType = false;
    this.save();
    return true;
  }

  // ---- growth
  level() { return this.lv; }
  xpNeeded() { return xpToNext(this.lv); }
  stat(k) { return this.isEgg() ? 0 : combatStat(this.speciesId, k, this.lv, this.train); }
  trainingUsed() { return trainingTotal(this.train); }
  trainingFull(k) { return trainingFull(this.train, k); }

  // the only way to level up; callers are battles and finished training sessions, and with the
  // expansion on what it does in peace (game.js peace), XP Share and a Rare Candy
  gainXp(amount) {
    const r = addXp(this.lv, this.xp, amount);
    this.lv = r.level; this.xp = r.xp;
    if (r.gained) { sfx('level'); this.checkMedals(); }
    this.save();
    if (this.onXp) this.onXp(this, amount, r.gained);
    return { amount, gained: r.gained, level: r.level };
  }
  clearStage(n) { if (!this.stages.includes(n)) this.stages = [...this.stages, n].sort((a, b) => a - b); }

  // effort log: called when a battle or session is over
  track(kind, sec, taps) {
    const a = this.act;
    a[kind]++; a.sec += Math.min(180, Math.round(sec)); a.taps += taps;
    for (const m of RULES.growth.milestones) {
      if (a.from < m && this.lv >= m && !this.marks[m])
        this.marks[m] = { age: this.ageMinutes, battles: a.battles, trainings: a.trainings, sec: a.sec, taps: a.taps };
    }
    this.save();
  }

  whyCantTrain() {
    if (this.isEgg()) return 'Still an egg';
    if (this.sleeping) return 'It is sleeping';
    if (this.ceremony !== CER_NONE || this.evolving()) return 'Busy';
    return this.energy < RULES.training.minEnergy ? 'Too tired to train' : '';
  }
  // Energy is paid up front, so an abandoned or restarted session is never free
  // and gives nothing: rewards only come from finishTraining().
  startTraining() {
    if (this.whyCantTrain()) return false;
    this.energy = clamp100(this.energy - RULES.training.energy);
    this.save();
    return true;
  }
  // rating: 'poor' | 'good' | 'excellent'
  finishTraining(stat, rating) {
    const points = addTraining(this.train, stat, RULES.training.points[rating]);
    this.fullness = dropTo(this.fullness, RULES.training.fullness, 5);
    this.weight = Math.max(0, this.weight - RULES.training.weightLoss);
    if (rating !== 'poor') this.heartUntil = millis() + HEART_MS;
    this.addBond(2);
    this.registerCare();
    const from = this.lv, xp = this.gainXp(trainingXp(this.lv));
    return { learned: learnedBetween(this.speciesId, from, this.lv).map((m) => m.name), stat, rating, points, full: this.trainingFull(stat), ...xp };
  }

  // the firmware's endings are switched off by RULES (approved: no mandatory endings)
  canFarewellNow() {
    return RULES.farewellEnding && !this.isEgg() && !this.sleeping && this.ceremony === CER_NONE &&
      DEX[this.speciesId].evolvesTo === 0 && this.ageMinutes >= FAREWELL_AGE_MIN;
  }
  canRunawayNow() {
    return RULES.runawayEnding && !this.isEgg() && !this.sleeping && this.ceremony === CER_NONE && this.neglectTicks >= RUNAWAY_TICKS;
  }

  #startCeremony(kind, hearts) {
    if (this.isEgg() || this.ceremony !== CER_NONE) return;
    this.pl.lastEnd = kind;
    this.ceremony = kind;
    this.ceremonyUntil = millis() + CEREMONY_MS;
    if (hearts) this.heartUntil = this.ceremonyUntil;
    sfx('bye');
    this.save();
  }
  startFarewell() { this.#startCeremony(CER_FAREWELL, true); }
  startRunaway() { this.#startCeremony(CER_RUNAWAY, false); }
  release() { this.#startCeremony(CER_RELEASE, true); }

  hatch() {
    this.speciesId = this.eggTarget;
    this.shiny = this.eggShiny;
    this.resetGrowth();
    this.battleWins = 0; this.battleLosses = 0;
    this.berryKnown = false;
    this.bond = 0; this.bondToday = 0;
    this.medals = 0; this.newMedal = 0;
    this.nick = '';
    this.evoDeclinedLv = 0; this.farDeclinedAge = 0;
    this.ctype = ''; this.askType = this.settleType();
    this.registerSpecies(this.speciesId);
    this.checkMedals();
    sfx('hatch');
    this.save();
  }

  // A wild Pokemon that joined on an expedition (DESIGN.md §7h): its species and level, the
  // attacks of that level, nothing trained, well looked after. For a fresh pet (Game.newPet).
  joinWild(dex, lv) {
    this.speciesId = dex; this.prevSpeciesId = -1; this.shiny = false;
    this.resetGrowth();
    this.lv = lv; this.act.from = lv;
    this.fullness = 80; this.joy = 80; this.energy = 80; this.hygiene = 100;
    this.ctype = ''; this.askType = this.settleType();
    this.lastSeenEpoch = nowEpoch();
    this.registerSpecies(dex);
    this.checkMedals();
    this.save();
  }

  // Level is the only condition (approved). Stone and trade evolutions use
  // placeholder levels for now: RULES.evolution.
  canEvolveNow() {
    if (this.isEgg() || this.ceremony !== CER_NONE || this.evolving()) return false;
    const d = DEX[this.speciesId];
    return d.evolvesTo !== 0 && this.lv >= evolveLevel(this.speciesId);
  }

  evolve() {
    if (!this.canEvolveNow()) return;
    const d = DEX[this.speciesId];
    this.prevSpeciesId = this.speciesId;
    let next = d.evolvesTo;
    if (this.speciesId === DEX_EEVEE) {
      const opts = [];
      for (let b = 134; b <= 136; b++) if (!this.pl.isRegistered(b)) opts.push(b);
      next = opts.length ? opts[random(opts.length)] : 134 + random(3);
    }
    const before = this.typeChoices();
    this.speciesId = next;
    // other types to choose from now: choose again (the same ones: nothing changes)
    if ([...before].sort().join() !== [...this.typeChoices()].sort().join()) this.ctype = '';
    if (!this.ctype) this.askType = this.settleType();
    this.registerSpecies(next);
    this.evolveUntil = millis() + EVOLVE_ANIM_MS;
    this.save();
  }

  lovesBerry(color) { return !this.isEgg() && this.speciesId % 3 === color; }

  feedBerry(color) {
    if (this.ceremony !== CER_NONE || this.isEgg() || this.sleeping) return;
    const hungry = this.fullness < 80;
    if (this.lovesBerry(color)) {
      this.fullness = clamp100(this.fullness + 35);
      this.joy = clamp100(this.joy + 10);
      this.heartUntil = millis() + HEART_MS;
      this.berryKnown = true;
      this.addBond(2);
    } else {
      this.fullness = clamp100(this.fullness + 25);
    }
    this.eatUntil = millis() + EAT_ANIM_MS;
    this.ate();
    this.registerCare();
    if (hungry && this.onCare) this.onCare(this, 'meal');
    this.save();
  }

  feedCandy() {
    if (this.ceremony !== CER_NONE || this.isEgg() || this.sleeping) return;
    this.fullness = clamp100(this.fullness + 10);
    this.joy = clamp100(this.joy + 12);
    this.weight = clamp100(this.weight + 12);
    this.eatUntil = millis() + EAT_ANIM_MS;
    this.ate();
    this.registerCare();
    this.save();
  }

  // ---- joy (never XP or training points): toys and social play call these (play.js)
  addJoy(n, heart = false) {
    this.joy = clamp100(this.joy + n);
    if (heart) this.heartUntil = millis() + HEART_MS;
    this.save();
  }
  finishToy() {  // the player gave the toy, so it counts as care
    this.addJoy(0, true);
    this.addBond(RULES.joy.toy.bond);
    this.registerCare();
    if (this.onCare) this.onCare(this, 'toy');
    this.save();
  }

  toggleLight() {
    if (this.ceremony !== CER_NONE || this.isEgg()) return;
    this.sleeping = !this.sleeping;
    this.lightHold = this.ageMinutes + (this.sleeping ? RULES.sleep.sleepHoldMin : RULES.sleep.awakeHoldMin);
    this.tiredMin = 0;
    this.save();
  }

  // woken for a battle: no holding awake, so when tired it dozes off again soon
  wakeUp() { if (this.sleeping) { this.sleeping = false; this.lightHold = 0; this.tiredMin = 0; } }

  // a while after a meal it leaves a pile (one per meal waiting, never while exploring)
  ate() { const [a, b] = RULES.poop.afterMin; if (!this.mealWait) this.mealWait = a + random(b - a + 1); }
  digest() { if (this.mealWait > 0 && --this.mealWait === 0) this.poops = Math.min(RULES.poop.max, this.poops + 1); }
  // the player clears one pile away
  scoop() {
    if (this.poops < 1) return false;
    this.poops--;
    this.addJoy(this.isEgg() ? 0 : RULES.poop.cleanJoy);
    this.registerCare();
    if (this.onCare) this.onCare(this, 'clean');
    return true;
  }
  // a bath, or part of one (share 0..1, bath.js). Piles on the ground are not part of it.
  bathe(share = 1) {
    if (this.ceremony !== CER_NONE || this.isEgg() || share < 0.05) return;
    const was = this.hygiene;
    this.hygiene = share >= 1 ? 100 : clamp100(Math.round(was + (100 - was) * share));
    if (share >= 1) { if (was < 90) this.addJoy(RULES.bath.joy); this.addBond(1); }
    this.registerCare();
    if (this.hygiene === 100 && was < 80 && this.onCare) this.onCare(this, 'bath');
    this.save();
  }

  // Petting: always a happy reaction; joy once per restSec. Returns the joy gained.
  caress() {
    if (this.ceremony !== CER_NONE || this.isEgg() || this.sleeping) return 0;
    const c = RULES.joy.pet;
    this.heartUntil = millis() + HEART_MS;
    if (timeLeft(this.petAgainAt)) return 0;
    this.petAgainAt = millis() + c.restSec * 1000;
    const before = this.joy;
    this.addJoy(c.joy, true);
    this.addBond(c.bond);
    this.registerCare();
    return this.joy - before;
  }

  eggTap() {
    if (!this.isEgg()) return;
    if (++this.eggTaps >= 3) this.hatch();
    else this.save();
  }

  // ---- simple accessors (pet.h inlines) ----
  isEgg() { return this.speciesId < 0; }
  eggCracks() { return this.eggTaps; }
  startEating(ms = EAT_ANIM_MS) { this.eatUntil = millis() + ms; }
  eating() { return timeLeft(this.eatUntil) > 0; }
  showHeart() { return timeLeft(this.heartUntil) > 0; }
  evolving() { return timeLeft(this.evolveUntil) > 0; }
  evolveT() { return 1 - timeLeft(this.evolveUntil) / EVOLVE_ANIM_MS; }
  wantEvolveButton() { return this.canEvolveNow() && this.level() > this.evoDeclinedLv; }
  wantFarewellButton() { return this.canFarewellNow() && this.ageMinutes >= this.farDeclinedAge; }
  declineEvolve() { this.evoDeclinedLv = this.level(); this.save(); }
  declineFarewell() { this.farDeclinedAge = this.ageMinutes + 1440; this.save(); }
  awaitingStarter() { return this.starterPick; }
  chooseStarter(dex) { this.eggTarget = dex; this.starterPick = false; this.pl.nestReadyAt = nowEpoch() + RULES.nestHours * 3600; this.save(); }  // time with the first one before a second egg
  isRegistered(dex) { return this.pl.isRegistered(dex); }
  isShinyRegistered(dex) { return this.pl.isShinyRegistered(dex); }
  registeredCount() { return this.pl.registeredCount(); }
  get streak() { return this.pl.streak; }
  get bestStreak() { return this.pl.bestStreak; }
  overweight() { return !this.isEgg() && this.weight > RULES.energy.overweight; }
  lowestStat() { return Math.min(this.fullness, this.joy, this.energy, this.hygiene); }
  mood() {
    if (this.sleeping) return MOOD_SLEEPING;
    if (this.eating()) return MOOD_EATING;
    if (this.lowestStat() < 25) return MOOD_SAD;
    return MOOD_HAPPY;
  }
  ceremonyT() { return this.ceremony === CER_NONE ? 0 : 1 - timeLeft(this.ceremonyUntil) / CEREMONY_MS; }
  hasMedal(m) { return !!(this.medals & m); }
  showMedal() { return timeLeft(this.medalUntil) > 0; }
  showMilestone() { return this.pl.showMilestone(); }

  // ---- persistence ----
  save() { this.onSave(); }
  toJSON() { const o = {}; for (const k of PET_FIELDS) o[k] = this[k]; return o; }
  load(o) {
    for (const k of PET_FIELDS) if (k in o) this[k] = o[k];
    this.poops = Math.min(RULES.poop.max, this.poops || 0);  // it was 3 at most before 2026-12-26
    this.pt = cleanPrefs(o.pt); this.ptFrac = cleanFrac(o.ptFrac); this.gearCd = cleanCooldowns(o.gearCd);
    if (this.speciesId >= 1) this.registerSpecies(this.speciesId);
    if (!NATURE_IDS.includes(this.nature)) this.newNature();
    if (!Array.isArray(this.kit) || !this.kit.every((x) => typeof x === 'string')) this.kit = null;  // what no longer fits is filled in by movebook.js
    this.settleType();  // saves from before types, and never a type the species doesn't have
  }
}
