// What the game expects of a browser, for the ESP32 (and for bench runs on a computer).
// __dev (from the firmware, or from host.mjs) gives: read(path) -> ArrayBuffer | null,
// ctx(canvas) -> a 2D context, ms(), log(text), store / load / drop (the save).
{
  const dev = globalThis.__dev, G = globalThis;
  G.window = G;
  G.location = { search: '', protocol: 'device:', reload() { dev.restart(); } };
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
  G.TextDecoder = class { decode(b) { return dev.text(b); } };
  G.localStorage = { getItem: (k) => dev.load(k), setItem: (k, v) => dev.store(k, String(v)), removeItem: (k) => dev.drop(k) };

  // ---- canvases and page elements
  class Canvas {
    constructor(w = 300, h = 150) { this._w = w; this._h = h; this._c = null; }
    get width() { return this._w; } set width(v) { this._w = v | 0; if (this._c) this._c.resize?.(this._w, this._h); }
    get height() { return this._h; } set height(v) { this._h = v | 0; if (this._c) this._c.resize?.(this._w, this._h); }
    getContext() { if (!this._c) { if (this !== screen && this._w * this._h > 90000) makeRoom(560); this._c = dev.ctx(this, this._w, this._h, this === screen); } return this._c; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 466, height: 466 }; }
    setPointerCapture() {} releasePointerCapture() {}
  }
  const screen = target(new Canvas(466, 466)), dummy = () => { const e = target({ hidden: true, style: {}, dataset: {}, value: '', focus() {}, querySelector: () => dummy() }); return e; };
  G.HTMLCanvasElement = Canvas;
  const byId = { screen };
  G.document = target({ hidden: false, body: dummy(), createElement: (t) => (t === 'canvas' ? new Canvas() : dummy()), getElementById: (id) => (byId[id] ||= dummy()), querySelector: () => dummy() });
  G.Image = class { constructor() { this.width = this.height = 0; this._c = null; } set src(v) { this._s = v; setTimeout(() => { this._c = dev.picture(v); if (this._c) this.onload?.(); else this.onerror?.(new Error('no such picture')); }, 0); } get src() { return this._s; } };
  // big backgrounds take 0.4 MB each: only the last three are kept, two if memory is short (pack.py puts these calls into the game's files)
  const bigs = [], lrus = []; let frameNo = 0; const look = (v) => { if (v && typeof v === 'object') { v.__t = dev.ms(); v.__f = frameNo; } return v; };
  const dropOldest = (age) => { let from = null, old, t = dev.ms() - age;  // never what is on the screen: looked at in this frame or the last two
    for (const m of lrus) for (const [q, o] of m.entries()) if (o && typeof o === 'object' && o.__t < t && !(o.__f > frameNo - 3)) { t = o.__t; old = q; from = m; } if (from) from.delete(old); return !!from; };
  // before a big picture is made: room for it in one piece. First sprites nobody has looked at for a while, then a background
  // scraps that point at each other (every simulated fight leaves some) only go when they are looked for. The engine would
  // do so by itself once its memory has grown by half, which is more than there is
  let sweptAt = 0, low = 9999; const sweep = (every) => { const t = dev.ms(); if (t - sweptAt < every) return; sweptAt = t; dev.gc(); };
  const keepRoom = () => {
    const free = dev.room(); if (free < low) low = free; if (free > 1000) return;
    sweep(free < 500 ? 500 : 3000); while (dev.room() < 900 && dropOldest(2000)); while (dev.room() < 600 && dropOldest(300)); if (dev.room() < 450 && bigs.length > 1) dropBig();
  };
  const makeRoom = (kb) => { if (dev.room(true) < kb) sweep(3000); while (dev.room(true) < kb) { if (dropOldest(3000)) continue; if (bigs.length > 1) dropBig(); else if (dropOldest(400)) continue; else if (dev.ms() - sweptAt > 300) sweep(0); else if (!dropOldest(-1)) { if (!bigs.length) break; dropBig(); } } };  // the very last one too: it is drawn again if it is still needed
  const dropBig = () => { const [m, k] = bigs.shift(); if (m instanceof Map) m.delete(k); else delete m[k]; };
  // a background there was no room for must not stay (a black screen until the next start): it is forgotten and tried again,
  // at first with every frame, as the picture before it is only given back once the screen no longer shows it
  const lost = []; let tries = 0, again = 0;
  const retry = () => { if (!lost.length) { if (tries && dev.ms() > again + 2000) tries = 0; return; } if (dev.ms() < again) return; while (bigs.length) dropBig(); for (const [m, k] of lost.splice(0)) if (m instanceof Map) m.delete(k); else delete m[k]; };
  G.__big = (all, key, c) => {
    if (c._c && c._c.lost) { lost.push([all, key]); again = dev.ms() + (++tries < 5 ? 0 : 500); return c; }
    bigs.push([all, key]); while (bigs.length > (dev.room() < 1300 ? 2 : 3)) dropBig(); return c;
  };
  // sprites and portraits: the ones not looked at for the longest go when memory is short (they load again in no time)
  G.__Lru = class extends Map {
    constructor() { super(); lrus.push(this); }
    get(k) { return look(super.get(k)); }
    set(k, v) { look(v); super.set(k, v); while (dev.room() < 1500 && dropOldest(8000)); while (dev.room() < 900 && dropOldest(300)); return this; }
  };
  G.__mem = () => `${dev.room()} KB free, least ${low}, ${dev.room(true)} in one piece | ${dev.mem()} | kept ${lrus.map((m) => m.size)}, big ${bigs.map(([, k]) => k)}`;
  const small = new Map();  // the Scenes menu: little copies
  G.__small = (i, make) => { let c = small.get(i); if (!c) { c = new Canvas(116, 116); const g = c.getContext(); g.imageSmoothingEnabled = true; g.drawImage(make(i), 0, 0, 116, 116); small.set(i, c); } return c; };
  // the sprite reader's slow loops, done by the firmware (pack.py puts these calls into sprites.js)
  G.__frame = (idx, off, w, h, pal, sil) => {
    const c = new Canvas(w, h), k = sil ? 'psil' : 'pcol'; pal[k] ||= dev.palette(Uint16Array.from(pal, ([r, q, b]) => ((r & 0xF8) << 8) | ((q & 0xFC) << 3) | (b >> 3)), !!sil);
    c._c = dev.frame(idx, off, w, h, pal[k]); c.bytes = idx; return c;  // bytes: kept as long as the frame is
  };
  G.Blob = class { constructor(p) { this.parts = p; } };
  G.createImageBitmap = () => Promise.reject(new Error('no pictures yet'));

  // ---- files
  G.fetch = (url) => { makeRoom(400); const b = dev.read(String(url)); return Promise.resolve({ ok: !!b, status: b ? 200 : 404, arrayBuffer: async () => b, text: async () => new TextDecoder().decode(new Uint8Array(b)), json: async () => JSON.parse(new TextDecoder().decode(new Uint8Array(b))) }); };

  // ---- sound: only what audio.js uses. A note goes to the firmware when it is told to stop, as its length is known then
  class Osc { constructor() { this.type = 'square'; this.frequency = { value: 440 }; } connect(to) { this.to = to; return to; } start(t) { this.t = t; } stop(t) { dev.tone(this.frequency.value, this.t * 1000, (t - this.t) * 1000, this.to ? this.to.vol : 0.06, this.type !== 'square'); } }
  class Gain { constructor() { this.vol = 0; const me = this; this.gain = { setValueAtTime(v) { me.vol = Math.max(me.vol, v); }, linearRampToValueAtTime() {} }; } connect(to) { return to; } }
  G.AudioContext = class { constructor() { this.state = 'running'; this.destination = {}; } get currentTime() { return dev.ms() / 1000; } resume() {} createOscillator() { return new Osc(); } createGain() { return new Gain(); } };

  // ---- time
  Date.prototype.toLocaleTimeString = function () { const h = this.getHours(), m = this.getMinutes(); return `${String(h % 12 || 12).padStart(2, '0')}:${m < 10 ? '0' : ''}${m} ${h < 12 ? 'AM' : 'PM'}`; };
  let id = 0, bad = 0, frames = []; const timers = new Map();
  G.setTimeout = (f, ms = 0) => { timers.set(++id, { f, at: dev.ms() + ms }); return id; };
  G.setInterval = (f, ms) => { timers.set(++id, { f, at: dev.ms() + ms, every: Math.max(1, ms) }); return id; };
  G.clearTimeout = G.clearInterval = (i) => { timers.delete(i); };
  G.requestAnimationFrame = (f) => { frames.push(f); return 1; };
  G.__tick = () => {
    const now = dev.ms(); frameNo++; retry(); keepRoom();
    if (timers.size) for (const [i, t] of [...timers]) if (t.at <= now) { if (t.every) t.at = now + t.every; else timers.delete(i); t.f(); }
    const f = frames; frames = [];
    for (const x of f) try { x(now); bad = 0; } catch (e) { dev.log(`ERR ${e}\n${e.stack}`); if (++bad > 20) throw e; if (!frames.includes(x)) frames.push(x); }  // one bad frame must not stop the game
  };
  G.__touch = (k, x, y) => screen.dispatch(k, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, buttons: k === 'pointerup' ? 0 : 1, preventDefault() {}, stopPropagation() {} });
}
