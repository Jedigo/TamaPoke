// The whole save: one Player plus up to MAX_PETS pets living in the world.
// Persisted as a single JSON blob in localStorage.
import { Pet, Player, MAX_PETS, CER_NONE, millis } from './pet.js';

const SAVE_KEY = 'tp.world';
const OLD_SAVE_KEY = 'tp.pet';  // single-pet save from the first web port
const NEST_COOLDOWN_S = 12 * 3600;
const nowEpoch = () => Math.floor(Date.now() / 1000);

export class Game {
  constructor() {
    this.player = new Player();
    this.pets = [];
    this.dirty = false;
    this.lastWrite = 0;
  }

  newPet() {
    const p = new Pet(this.player, () => this.save());
    p.uid = this.player.nextUid++;
    return p;
  }

  load() {
    let raw = localStorage.getItem(SAVE_KEY);
    if (!raw && localStorage.getItem(OLD_SAVE_KEY)) raw = this.migrate(JSON.parse(localStorage.getItem(OLD_SAVE_KEY)));
    if (raw) {
      const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
      this.player.load(o.player || {});
      this.pets = (o.pets || []).map((po) => {
        const p = new Pet(this.player, () => this.save());
        p.load(po);
        if (!p.uid) p.uid = this.player.nextUid++;
        return p;
      });
    }
    if (!this.pets.length) {
      const p = this.newPet();
      this.pets.push(p);
      p.newEgg();
    }
    for (const p of this.pets) p.begin();
    this.flush();
  }

  // first web port stored everything on one object: split it into player + pet
  migrate(old) {
    const player = new Player();
    player.load(old);
    const pet = new Pet(player);
    pet.load(old);
    pet.uid = player.nextUid++;
    localStorage.removeItem(OLD_SAVE_KEY);
    return { player: player.toJSON(), pets: [pet.toJSON()] };
  }

  // pets call this on every change; writes are coalesced to once per frame
  save() { this.dirty = true; }
  flush() {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 2, player: this.player.toJSON(), pets: this.pets.map((p) => p.toJSON()) }));
    this.dirty = false;
    this.lastWrite = millis();
  }

  update(now) {
    for (const p of this.pets) p.update(now);
    // a finished ceremony frees the slot; the last pet is always replaced by an egg
    const done = this.pets.filter((p) => p.finished);
    if (done.length) {
      this.pets = this.pets.filter((p) => !p.finished);
      if (!this.pets.length) {
        const egg = this.newPet();
        this.pets.push(egg);
        egg.newEgg();
        egg.begin();
      }
      this.save();
    }
    if (this.dirty) this.flush();
  }

  // ---- the nest: a free egg every 12 h while there's room (the shop comes in phase 2)
  nestReady() {
    return this.pets.length < MAX_PETS && !this.pets.some((p) => p.awaitingStarter()) &&
      this.player.registeredCount() > 0 && nowEpoch() >= this.player.nestReadyAt;
  }
  nestWaitS() { return Math.max(0, this.player.nestReadyAt - nowEpoch()); }
  takeNestEgg() {
    if (!this.nestReady()) return null;
    const egg = this.newPet();
    this.pets.push(egg);
    egg.newEgg();
    egg.begin();
    this.player.nestReadyAt = nowEpoch() + NEST_COOLDOWN_S;
    this.save();
    return egg;
  }

  activeCeremony() { return this.pets.find((p) => p.ceremony !== CER_NONE) || null; }
  starterPet() { return this.pets.find((p) => p.awaitingStarter()) || null; }

  reset() {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(OLD_SAVE_KEY);
  }
}
