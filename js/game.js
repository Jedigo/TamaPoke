// The whole save: one Player, the pets living in the habitat (`pets`, max
// RULES.maxActive) and the pets kept in reserve (`reserve`, max RULES.maxReserve).
// Persisted as a single JSON blob in localStorage.
//
// Save versions: 1 = 'tp.pet' single pet (first web port), 2 = up to 4 pets all
// in the habitat, 3 = habitat + reserve, 4 = XP levels and training points
// (migrate.js). Older saves are upgraded on load and nothing is deleted: v4 lives
// under its own key, so the save it came from stays in storage as a backup.
import { Pet, Player, CER_NONE, CER_RELEASE, millis } from './pet.js';
import { RULES } from './rules.js';
import { migrateV3 } from './migrate.js';
import { reserveUpdate, leaveReserve } from './reserve.js';

const SAVE_KEY = 'tp.save4';
const V3_SAVE_KEY = 'tp.world';  // v2/v3 save: read once, never written again
const OLD_SAVE_KEY = 'tp.pet';  // single-pet save from the first web port
const SAVE_VERSION = 4;
const NEST_COOLDOWN_S = 12 * 3600;
const nowEpoch = () => Math.floor(Date.now() / 1000);

export class Game {
  constructor() {
    this.player = new Player();
    this.pets = [];      // in the habitat
    this.reserve = [];   // off-screen
    this.dirty = false;
    this.wiped = false;
    this.lastWrite = 0;
    this.notes = [];     // one-off messages for the UI (e.g. what a migration did)
  }

  newPet() {
    const p = new Pet(this.player, () => this.save());
    p.uid = this.player.nextUid++;
    return p;
  }

  get owned() { return [...this.pets, ...this.reserve]; }
  // species of every owned pet, unhatched eggs included (they will become that species)
  ownedSpecies(except = null) {
    return this.owned.filter((p) => p !== except).map((p) => (p.isEgg() ? p.eggTarget : p.speciesId));
  }
  ownedCount() { return this.pets.length + this.reserve.length; }

  load() {
    const read = (k) => JSON.parse(localStorage.getItem(k) || 'null');
    let o = read(SAVE_KEY);
    if (!o) {
      const old = read(V3_SAVE_KEY), first = old ? null : read(OLD_SAVE_KEY);
      o = old || (first && this.migrateV1(first));
      if (o) o = this.upgradeToV4(o);
    }
    if (o) {
      this.player.load(o.player || {});
      const mk = (po) => {
        const p = new Pet(this.player, () => this.save());
        p.load(po);
        if (!p.uid) p.uid = this.player.nextUid++;
        return p;
      };
      this.pets = (o.pets || []).map(mk);
      this.reserve = (o.reserve || []).map(mk);
    }
    this.normalize();
    for (const p of this.pets) p.begin();
    for (const p of this.reserve) reserveUpdate(p);
    if (!this.pets.length) this.refillHabitat();
    this.flush();
  }

  // Make any loaded save fit the current rules without losing a pet.
  normalize() {
    // endings that are switched off: cancel ones caught mid-way (a release stays)
    for (const p of this.owned) {
      if (p.ceremony !== CER_NONE && p.ceremony !== CER_RELEASE) {
        p.ceremony = CER_NONE; p.ceremonyUntil = 0; p.heartUntil = 0;
      }
    }
    // too many in the habitat (v2 allowed 4): the newest extras move to reserve.
    // Pets busy with something on screen (starter pick, release) stay.
    if (this.pets.length > RULES.maxActive) {
      const busy = (p) => p.awaitingStarter() || p.ceremony !== CER_NONE;
      const keep = [...this.pets.filter(busy), ...this.pets.filter((p) => !busy(p))].slice(0, RULES.maxActive);
      const moved = this.pets.filter((p) => !keep.includes(p));
      this.pets = this.pets.filter((p) => keep.includes(p));
      for (const p of moved) p.lastSeenEpoch = p.lastSeenEpoch || nowEpoch();
      this.reserve.push(...moved);
      this.notes.push(`${moved.length} moved to reserve (habitat holds ${RULES.maxActive})`);
    }
    // never delete: if reserve overflows (rules changed), keep them all and let the
    // nest stay closed until there is room again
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

  // pets call this on every change; writes are coalesced to once per frame
  save() { this.dirty = true; }
  flush() {
    if (this.wiped) return;  // reset: the page saves once more while it reloads
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: SAVE_VERSION, player: this.player.toJSON(),
      pets: this.pets.map((p) => p.toJSON()), reserve: this.reserve.map((p) => p.toJSON()),
    }));
    this.dirty = false;
    this.lastWrite = millis();
  }

  update(now) {
    for (const p of this.pets) p.update(now);
    for (const p of this.reserve) reserveUpdate(p);
    // a finished release frees the slot
    if (this.pets.some((p) => p.finished)) {
      this.pets = this.pets.filter((p) => !p.finished);
      if (!this.pets.length) this.refillHabitat();
      this.save();
    }
    if (this.dirty) this.flush();
  }

  // the habitat is never empty: bring someone back from reserve, else a new egg
  refillHabitat() {
    if (this.reserve.length) {
      const p = this.reserve.shift();
      leaveReserve(p);
      this.pets.push(p);
      return;
    }
    const egg = this.newPet();
    this.pets.push(egg);
    egg.newEgg(this.ownedSpecies(egg));
    egg.begin();
  }

  // ---- habitat <-> reserve
  canMove(p) { return !!p && !p.awaitingStarter() && p.ceremony === CER_NONE && !p.evolving(); }

  // Move one pet to the other group, or swap it with `other` (from the other group).
  // Returns an error string, or '' on success.
  transfer(p, other = null) {
    const inHab = this.pets.includes(p);
    if (!this.canMove(p) || (other && !this.canMove(other))) return 'Busy right now';
    if (other) {
      if (this.pets.includes(other) === inHab) return 'Pick one from each group';
      const [h, r] = inHab ? [p, other] : [other, p];
      this.pets[this.pets.indexOf(h)] = r;
      this.reserve[this.reserve.indexOf(r)] = h;
      leaveReserve(r);
      h.lastSeenEpoch = nowEpoch();
    } else if (inHab) {
      if (this.reserve.length >= RULES.maxReserve) return 'Reserve is full';
      if (this.pets.length <= 1) return 'The habitat needs someone';
      this.pets.splice(this.pets.indexOf(p), 1);
      this.reserve.push(p);
      p.lastSeenEpoch = nowEpoch();
    } else {
      if (this.pets.length >= RULES.maxActive) return 'Habitat is full';
      this.reserve.splice(this.reserve.indexOf(p), 1);
      this.pets.push(p);
      leaveReserve(p);
    }
    this.save();
    return '';
  }

  // ---- the nest: a free egg every 12 h while there's room (placeholder until
  // eggs get a real source: economy / catching are later phases)
  nestReady() {
    return this.ownedCount() < RULES.maxOwned && !this.pets.some((p) => p.awaitingStarter()) &&
      this.player.registeredCount() > 0 && nowEpoch() >= this.player.nestReadyAt;
  }
  nestWaitS() { return Math.max(0, this.player.nestReadyAt - nowEpoch()); }
  // the egg goes to the habitat if there's room, otherwise to reserve
  takeNestEgg() {
    if (!this.nestReady()) return null;
    const egg = this.newPet();
    egg.newEgg(this.ownedSpecies(egg));
    if (this.pets.length < RULES.maxActive) { this.pets.push(egg); egg.begin(); }
    else { this.reserve.push(egg); egg.lastSeenEpoch = nowEpoch(); }
    this.player.nestReadyAt = nowEpoch() + NEST_COOLDOWN_S;
    this.save();
    return egg;
  }

  activeCeremony() { return this.pets.find((p) => p.ceremony !== CER_NONE) || null; }
  starterPet() { return this.pets.find((p) => p.awaitingStarter()) || null; }

  reset() {
    this.wiped = true;
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(V3_SAVE_KEY);  // or the old save would be upgraded again
    localStorage.removeItem(OLD_SAVE_KEY);
  }
}
