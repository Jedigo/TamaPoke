// What the game expects of a browser, for the ESP32 (and for bench runs on a computer).
// __dev (from the firmware, or from host.mjs) gives: read(path) -> ArrayBuffer | null,
// ctx(canvas) -> a 2D context, ms(), log(text), store / load / drop (the save).
{
  const dev = globalThis.__dev, G = globalThis;
  G.window = G;
  G.location = { search: '', protocol: 'device:', reload() { dev.log('reload'); } };
  G.navigator = {};
  G.devicePixelRatio = 1;
  G.console = { log: (...a) => dev.log(a.join(' ')), error: (...a) => dev.log(a.join(' ')), warn: (...a) => dev.log(a.join(' ')) };
  const listeners = {};
  const target = (o) => Object.assign(o, {
    addEventListener(k, f) { (o.on ||= {})[k] = [...(o.on[k] || []), f]; }, removeEventListener() {},
    dispatch(k, e) { for (const f of (o.on || {})[k] || []) f(e); },
  });
  target(G);
  G.URLSearchParams = class { constructor(s) { this.m = new Map(String(s || '').replace(/^\?/, '').split('&').filter(Boolean).map((p) => p.split('='))); } get(k) { return this.m.has(k) ? this.m.get(k) : null; } has(k) { return this.m.has(k); } };
  G.TextDecoder = class { decode(b) { let s = '', i = 0; while (i < b.length) { let c = b[i++]; if (c > 127) { const n = c > 239 ? 3 : c > 223 ? 2 : 1; c &= 63 >> n; for (let k = 0; k < n; k++) c = (c << 6) | (b[i++] & 63); } s += String.fromCodePoint(c); } return s; } };
  G.localStorage = { getItem: (k) => dev.load(k), setItem: (k, v) => dev.store(k, String(v)), removeItem: (k) => dev.drop(k) };

  // ---- canvases and page elements
  class Canvas {
    constructor(w = 300, h = 150) { this._w = w; this._h = h; this._c = null; }
    get width() { return this._w; } set width(v) { this._w = v | 0; if (this._c) this._c.resize?.(this._w, this._h); }
    get height() { return this._h; } set height(v) { this._h = v | 0; if (this._c) this._c.resize?.(this._w, this._h); }
    getContext() { return this._c || (this._c = dev.ctx(this, this._w, this._h)); }
    getBoundingClientRect() { return { left: 0, top: 0, width: 466, height: 466 }; }
    setPointerCapture() {} releasePointerCapture() {}
  }
  const screen = target(new Canvas(466, 466)), dummy = () => { const e = target({ hidden: true, style: {}, dataset: {}, value: '', focus() {}, querySelector: () => dummy() }); return e; };
  G.HTMLCanvasElement = Canvas;
  const byId = { screen };
  G.document = target({ hidden: false, body: dummy(), createElement: (t) => (t === 'canvas' ? new Canvas() : dummy()), getElementById: (id) => (byId[id] ||= dummy()), querySelector: () => dummy() });
  G.Image = class { constructor() { this.width = this.height = 0; } set src(v) { this._s = v; setTimeout(() => this.onerror && this.onerror(new Error('no pictures yet')), 0); } get src() { return this._s; } };
  G.Blob = class { constructor(p) { this.parts = p; } };
  G.createImageBitmap = () => Promise.reject(new Error('no pictures yet'));

  // ---- files
  G.fetch = (url) => { const b = dev.read(String(url)); return Promise.resolve({ ok: !!b, status: b ? 200 : 404, arrayBuffer: async () => b, text: async () => new TextDecoder().decode(new Uint8Array(b)), json: async () => JSON.parse(new TextDecoder().decode(new Uint8Array(b))) }); };

  // ---- time
  let id = 0, frames = []; const timers = new Map();
  G.setTimeout = (f, ms = 0) => { timers.set(++id, { f, at: dev.ms() + ms }); return id; };
  G.setInterval = (f, ms) => { timers.set(++id, { f, at: dev.ms() + ms, every: Math.max(1, ms) }); return id; };
  G.clearTimeout = G.clearInterval = (i) => { timers.delete(i); };
  G.requestAnimationFrame = (f) => { frames.push(f); return 1; };
  G.__tick = () => {
    const now = dev.ms();
    if (timers.size) for (const [i, t] of [...timers]) if (t.at <= now) { if (t.every) t.at = now + t.every; else timers.delete(i); t.f(); }
    const f = frames; frames = [];
    for (const x of f) x(now);
  };
  G.__touch = (k, x, y) => screen.dispatch(k, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, buttons: k === 'pointerup' ? 0 : 1, preventDefault() {}, stopPropagation() {} });
}
