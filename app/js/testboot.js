// The test version (test.html) only, before anything else runs. Two things are swapped, so the
// game's own code runs unchanged:
// - its storage: every key gets the prefix "test.", so the real game's save in the same browser
//   is never read, written or wiped from here
// - its clock: the real one plus an offset, so time can be skipped (testlab.js)
(() => {
  const real = window.localStorage, P = 'test.', CLOCK = 'test:clock', RealDate = Date;
  const keys = () => Object.keys(real).filter((k) => k.startsWith(P));
  const store = {
    isTest: true,
    getItem: (k) => real.getItem(P + k), setItem: (k, v) => real.setItem(P + k, String(v)), removeItem: (k) => real.removeItem(P + k),
    clear: () => { for (const k of keys()) real.removeItem(k); },
    key: (i) => { const k = keys()[i]; return k === undefined ? null : k.slice(P.length); },
    get length() { return keys().length; },
  };
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true });
  let offset = Number(real.getItem(CLOCK)) || 0;
  const now = () => RealDate.now() + offset;
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(now()); }
    static now() { return now(); }
  };
  // animations being tried out: put there by the Animation Studio's "Use in the test game"
  window.__studio = {
    config: () => JSON.parse(real.getItem('studio:try') || 'null'),
    changed: (fn) => window.addEventListener('storage', (e) => { if (e.key === 'studio:try') fn(); }),
  };
  window.__testClock = {
    get offset() { return offset; },
    skip(ms) { offset += Math.max(0, ms); real.setItem(CLOCK, String(offset)); },  // never back: the game's clock only goes on
    reset() { offset = 0; real.removeItem(CLOCK); },
  };
})();
