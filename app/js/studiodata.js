// What the Animation Studio remembers: the draft configuration, how it differs from the
// published one (anims.json), undo, export and import. Its own keys in the browser
// ("studio:..."), never a game's save: the games in the same browser read it from there (followDraft). No page here, so it can be tested.
import { ACTIVITIES, activity, cleanConfig, cleanAssignment, emptyConfig, newEntry, newPlace, same } from './anims.js';

const DRAFT = 'studio:draft', LIVE = 'studio:live', REVIEW = 'studio:review';
export const keyOf = (s) => `${s.dex}:${s.ids[0]}`;
const copy = (o) => JSON.parse(JSON.stringify(o));
export class Draft {
  constructor(store, published = emptyConfig()) {
    this.store = store; this.published = cleanConfig(published); this.undos = [];
    this.cfg = copy(this.published); this.problem = '';
    const saved = store.getItem(DRAFT);
    if (saved) try { this.cfg = cleanConfig(JSON.parse(saved)); } catch { this.problem = 'The saved draft could not be read'; }
  }
  save() {
    try { this.store.setItem(DRAFT, JSON.stringify(this.cfg)); this.problem = ''; } catch { this.problem = 'This browser did not save the draft: export it before you leave'; }
  }
  // every change goes through here: fn changes the configuration, which is then tidied and saved
  change(fn) {
    const was = JSON.stringify(this.cfg);
    fn(this.cfg);
    this.cfg = cleanConfig(this.cfg);
    if (JSON.stringify(this.cfg) !== was) { this.undos.push(was); if (this.undos.length > 100) this.undos.shift(); this.save(); }
  }
  undo() { if (!this.undos.length) return false; this.cfg = cleanConfig(JSON.parse(this.undos.pop())); this.save(); return true; }

  table(level, dex, cfg = this.cfg) { return level === 'species' ? cfg.species[dex] || {} : cfg.global; }
  get(level, dex, id) { return this.table(level, dex)[id] || null; }
  // fn gets the assignment (a new empty one if there is none) and changes it
  edit(level, dex, id, fn) {
    this.change((c) => {
      const t = level === 'species' ? (c.species[dex] ||= {}) : c.global, a = t[id] || { anims: [], pick: 'random' };
      fn(a);
      if (cleanAssignment(a)) t[id] = a; else delete t[id];
    });
  }
  add(level, dex, id, entry) { this.edit(level, dex, id, (a) => a.anims.push(newEntry(entry))); }
  set(level, dex, id, i, o) { this.edit(level, dex, id, (a) => { if (a.anims[i]) Object.assign(a.anims[i], o); }); }
  remove(level, dex, id, i) { this.edit(level, dex, id, (a) => a.anims.splice(i, 1)); }
  place(level, dex, id, o) { this.edit(level, dex, id, (a) => { a.place = { ...newPlace(), ...a.place, ...o }; }); }

  // different from what is published
  modified(level, dex, id) { return !same(this.table(level, dex)[id], this.table(level, dex, this.published)[id]); }
  changes() {
    const out = [], dexes = new Set([...Object.keys(this.cfg.species), ...Object.keys(this.published.species)]);
    for (const { id } of ACTIVITIES) if (this.modified('global', 0, id)) out.push({ level: 'global', dex: 0, id });
    for (const d of [...dexes].map(Number).sort((a, b) => a - b)) for (const { id } of ACTIVITIES) if (this.modified('species', d, id)) out.push({ level: 'species', dex: d, id });
    return out;
  }
  // back to what is published
  resetActivity(level, dex, id) {
    this.change((c) => {
      const was = this.table(level, dex, this.published)[id], t = level === 'species' ? (c.species[dex] ||= {}) : c.global;
      if (was) t[id] = copy(was); else delete t[id];
    });
  }
  resetSpecies(dex) { this.change((c) => { if (this.published.species[dex]) c.species[dex] = copy(this.published.species[dex]); else delete c.species[dex]; }); }
  restore() { this.change((c) => { c.global = copy(this.published.global); c.species = copy(this.published.species); }); }

  // ---- suggestions (suggest.json): offered one by one, used only once kept
  // open: not answered yet, and something it is for has nothing set by hand (for all species or its own)
  get answers() { try { return JSON.parse(this.store.getItem(REVIEW)) || {}; } catch { return {}; } }
  answer(s, no) { const a = this.answers; if (no) a[keyOf(s)] = 'no'; else delete a[keyOf(s)]; try { this.store.setItem(REVIEW, JSON.stringify(a)); } catch { this.problem = 'This browser could not save that'; } }
  free(s) { return s.ids.filter((id) => !this.get('species', s.dex, id)?.anims.length && !this.get('global', 0, id)?.anims.length); }
  open(list) { const a = this.answers; return list.filter((s) => !a[keyOf(s)] && this.free(s).length); }
  // all of them in one step, so one Undo takes it back. What was set by hand stays.
  keep(list) {
    const todo = list.map((s) => [s, this.free(s)]);
    this.change((c) => { for (const [s, ids] of todo) for (const id of ids) { const t = (c.species[s.dex] ||= {}); t[id] = { ...t[id], anims: [newEntry(s.entry)], pick: 'random' }; } });
  }
  // offers taken back: removed once where they were kept just as offered (a choice made by hand stays),
  // and a "keep old" said to one does not count for what is offered instead. Returns how many it removed.
  withdraw(list) {
    const a = this.answers, todo = list.filter((s) => !a[`${keyOf(s)}:${s.entry.anim}`]);
    if (!todo.length) return 0;
    let n = 0;
    this.change((c) => { for (const s of todo) for (const id of s.ids) { const t = c.species[s.dex], had = t?.[id]; if (had?.anims.length === 1 && same(had.anims[0], newEntry(s.entry))) { n++; had.anims = []; if (!cleanAssignment(had)) delete t[id]; } } });
    for (const s of todo) { delete a[keyOf(s)]; a[`${keyOf(s)}:${s.entry.anim}`] = 'gone'; }
    try { this.store.setItem(REVIEW, JSON.stringify(a)); } catch { this.problem = 'This browser could not save that'; }
    return n;
  }
  // what the player asked to have set for them: put in once, whatever was there. Returns those it set.
  asked(list) {
    const a = this.answers, todo = list.filter((s) => !a[`${keyOf(s)}:${s.entry.anim}`]);
    if (!todo.length) return [];
    this.change((c) => { for (const s of todo) for (const id of s.ids) { const t = (c.species[s.dex] ||= {}); t[id] = { ...t[id], anims: [newEntry(s.entry)], pick: 'random' }; } });
    for (const s of todo) a[`${keyOf(s)}:${s.entry.anim}`] = 'set';
    try { this.store.setItem(REVIEW, JSON.stringify(a)); } catch { this.problem = 'This browser could not save that'; }
    return todo;
  }
  // the configuration as it would be with this one, to look at
  withThis(s) { const c = copy(this.cfg); for (const id of s.ids) (c.species[s.dex] ||= {})[id] = { anims: [newEntry(s.entry)], pick: 'random' }; return cleanConfig(c); }

  export() { return `${JSON.stringify(this.cfg, null, 1)}\n`; }
  // returns what could not be used; throws (and changes nothing) if it isn't a configuration
  import(text) {
    const problems = [];
    let o;
    try { o = JSON.parse(text); } catch { throw new Error('This file is not JSON'); }
    const cfg = cleanConfig(o, problems);
    this.change((c) => { c.global = cfg.global; c.species = cfg.species; });
    return problems;
  }
  // the test version always plays with the draft; the real game only once this is switched on
  get live() { return this.store.getItem(LIVE) === '1'; }
  set live(on) { try { if (on) this.store.setItem(LIVE, '1'); else this.store.removeItem(LIVE); } catch { this.problem = 'This browser could not save that'; } }
}
// What a game in this browser should play with: the text of the draft, or null (the published one)
export const draftFor = (store, real) => (!real || store.getItem(LIVE) === '1' ? store.getItem(DRAFT) : null);
// and again whenever it may have changed: at once from another tab, else when the game is looked at again
export function followDraft(store, real, use) {
  let was;
  const look = () => { let t = null; try { t = draftFor(store, real); } catch { /* the published one */ } if (t !== was) { was = t; let c = null; try { c = t && cleanConfig(JSON.parse(t)); } catch { /* not readable: the published one */ } use(c); } };
  look();
  window.addEventListener('storage', look); window.addEventListener('focus', look); document.addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
}
export const nameOf = (id) => activity(id)?.name || id;
