// Minimal browser stand-ins so the game logic runs in Node.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k), clear: () => store.clear(),
};
globalThis.location = { search: '' };
globalThis.window = globalThis;
console.log = () => {};
