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
    getContext() { if (!this._c) { if (this !== screen && this._w * this._h > 90000 && !(this._w === 466 && this._h === 466 && placeFor())) makeRoom(560); const n = dev.places(); this._c = dev.ctx(this, this._w, this._h, this === screen); this.heap = n === dev.places(); } return this._c; }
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
  let sweptAt = 0, left = 9999, low = 9999; const sweep = (every) => { const t = dev.ms(); if (t - sweptAt < every) return; sweptAt = t; dev.gc(); left = dev.room(); };
  const keepRoom = () => {
    const free = dev.room(); if (free < low) low = free; if (free > 1000) return;
    if (free < left - 120 || free < 500) sweep(free < 500 ? 500 : 3000);  // looking takes a fifth of a second: only once something has piled up since the last time
    left = Math.max(left, free); while (dev.room() < 900 && dropOldest(2000)); while (dev.room() < 900 && dropHeap()); while (dev.room() < 600 && dropOldest(300));
  };
  // backgrounds have two places of their own (PokeDevice.ino). With plenty of memory a third is kept elsewhere, else the oldest leaves
  const dropHeap = () => { const i = bigs.findIndex((b) => b[2]); if (i < 0) return false; const [[m, k]] = bigs.splice(i, 1); if (m instanceof Map) m.delete(k); else delete m[k]; return true; };
  const placeFor = () => { if (!dev.places() && dev.room() > 1500 && dev.room(true) > 700) return true; while (!dev.places() && bigs.length) dropBig(); if (!dev.places()) sweep(300); if (dev.room() < 300) { sweep(1000); while (dev.room() < 300 && dropOldest(2000)); } return dev.places() > 0; };
  // a file: a piece as big as it is, and some more for unpacking it
  const fileRoom = (kb) => { let t = 0; const ok = () => dev.room(true) > kb + 8 && dev.room() > kb * 1.4 + 100; while (!ok()) { if (dropOldest(3000)) continue; if (!t++) { sweep(300); continue; } if (dropOldest(400)) continue; break; }
    if (kb > 200 && dev.room(true) <= kb + 8) while (!dev.places(true) && bigs.length) dropBig(); };  // a very big sprite may go into a background's place
  G.__room = (kb) => fileRoom(kb);  // for paint.js
  const makeRoom = (kb) => {
    if (kb > 500 && dev.room() < kb + 340) { sweep(1000); while (dev.room() < kb + 340 && (dropOldest(2000) || (bigs.length > 1 && (dropBig(), true)))); }  // a new background: something must be left beside it too
    if (dev.room(true) < kb) sweep(3000); while (dev.room(true) < kb) { if (dropOldest(3000)) continue; if (bigs.length > 1) dropBig(); else if (dropOldest(400)) continue; else if (dev.ms() - sweptAt > 300) sweep(0); else if (!dropOldest(-1)) { if (!bigs.length) break; dropBig(); } }
  };  // the very last one too: it is drawn again if it is still needed
  const dropBig = () => { const [m, k] = bigs.shift(); if (m instanceof Map) m.delete(k); else delete m[k]; };
  // a background there was no room for must not stay (a black screen until the next start): it is forgotten and tried again,
  // at first with every frame, as the picture before it is only given back once the screen no longer shows it
  const lost = []; let tries = 0, again = 0;
  const retry = () => { if (!lost.length) { if (tries && dev.ms() > again + 2000) tries = 0; return; } if (dev.ms() < again) return; while (bigs.length) dropBig(); for (const [m, k] of lost.splice(0)) if (m instanceof Map) m.delete(k); else delete m[k]; };
  G.__big = (all, key, c) => {
    if (c._c && c._c.lost) { lost.push([all, key]); again = dev.ms() + (++tries < 5 ? 0 : 500); return c; }
    bigs.push([all, key, c.heap]); while (bigs.length > 3) dropBig(); return c;
  };
  // a whole screen that stays the same for as long as key does: drawn once, one of the backgrounds
  const screens = {}; G.__kept = (key, draw) => { if (screens.key === key && screens.c) return screens.c; const was = bigs.findIndex((b) => b[0] === screens); if (was >= 0) bigs.splice(was, 1); screens.c = null;  // else the old one, dropped later, would take the new one with it
    const c = new Canvas(466, 466); draw(c.getContext()); screens.key = key; screens.c = c; return G.__big(screens, 'c', c); };
  // sprites and portraits: the ones not looked at for the longest go when memory is short (they load again in no time)
  G.__Lru = class extends Map {
    constructor() { super(); lrus.push(this); }
    get(k) { return look(super.get(k)); }
    set(k, v) { look(v); super.set(k, v); while (dev.room() < 1500 && dropOldest(8000)); while (dev.room() < 900 && dropOldest(300)); return this; }
  };
  G.__mem = () => `${dev.room()} KB free, least ${low}, ${dev.room(true)} in one piece | ${dev.mem()} | kept ${lrus.map((m) => m.size)}, big ${bigs.map(([, k]) => k)}, ${dev.places()} places free`;
  G.__held = () => dev.held();
  const small = new G.__Lru();  // the Scenes menu: little copies
  const icons = new G.__Lru();  // every icon by itself, read when it is shown (pack.py puts this into icons.js)
  G.__icon = (k, i) => { const n = k * 1000 + i; let c = icons.get(n); if (!c) { c = { width: k, height: k, _c: dev.picture(`icons/${k}/${i}`) }; icons.set(n, c); } return c; };
  let smallAt = 0; const later = new Canvas(1, 1);  // one in a frame: making all nine at once stood still for three seconds
  G.__small = (i, make) => { let c = small.get(i); if (!c && smallAt === frameNo) return later; if (!c) { smallAt = frameNo; c = new Canvas(116, 116); const g = c.getContext(); g.imageSmoothingEnabled = true; g.drawImage(make(i), 0, 0, 116, 116); small.set(i, c); } return c; };
  // the sprite reader's slow loops, done by the firmware (pack.py puts these calls into sprites.js)
  G.__frame = (idx, off, w, h, pal, sil, cut) => {
    const c = new Canvas(w, h), k = sil ? 'psil' : 'pcol'; pal[k] ||= dev.palette(Uint16Array.from(pal, ([r, q, b]) => ((r & 0xF8) << 8) | ((q & 0xFC) << 3) | (b >> 3)), !!sil);
    c._c = cut ? dev.frame(idx, off, w, h, pal[k], ...cut) : dev.frame(idx, off, w, h, pal[k]); c.bytes = idx; return c;  // bytes: kept as long as the frame is
  };
  G.Blob = class { constructor(p) { this.parts = p; } };
  G.createImageBitmap = () => Promise.reject(new Error('no pictures yet'));

  // ---- files
  // a sprite there is no room for comes later: running out would stop whatever the game is doing just then
  // the further files of a Pokemon (other directions, extra animations, faces) one after the other: all in one frame are a quarter of a second
  let laneAt = 0;
  G.fetch = (url) => new Promise((done) => {
    url = String(url); const kb = dev.size(url) / 1024; let n = 0;
    const go = () => {
      if (kb) fileRoom(kb); if (kb > 60 && dev.room() < kb * 1.2 + 220 && !dev.places(true) && n++ < 40) { setTimeout(go, Math.min(4000, 250 * n)); return; }  // less and less often: every try looks for scraps, which takes a third of a second
      let b = dev.read(url); if (!b && kb) { makeRoom(kb + 8); b = dev.read(url); }
      if (!b && kb && n++ < 40) { setTimeout(go, Math.min(4000, 250 * n)); return; }  // it is there, only the room is not
      done({ ok: !!b, status: b ? 200 : 404, arrayBuffer: async () => b, text: async () => new TextDecoder().decode(new Uint8Array(b)), json: async () => JSON.parse(new TextDecoder().decode(new Uint8Array(b))) });
    };
    if (!/mons\/[wdxf]s?\d+\.bin$/.test(url)) { go(); return; }
    laneAt = Math.max(dev.ms() + 20, laneAt + 70); setTimeout(go, laneAt - dev.ms());
  });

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
  // what went wrong stays in the save (tp.err, the last four), to be read over USB later: __errs()
  let noted = '', lastFrame = null;
  const note = (e, where = '') => {
    try {
      const s = `${where}${e}`; if (s === noted) return; noted = s; const st = String((e && e.stack) || '').trim().split('\n').slice(0, 4).map((q) => q.trim()).join(' < '); dev.log(`ERR ${s}\n${st}`);
      let old = []; try { old = JSON.parse(dev.load('tp.err') || '[]'); } catch { old = []; }
      dev.store('tp.err', JSON.stringify([...old, { at: Math.floor(Date.now() / 1000), up: Math.round(dev.ms() / 1000), room: dev.room(), one: dev.room(true), low, on: G.__tp ? G.__tp.ui.screen : '', bad, s: s.slice(0, 160), st: st.slice(0, 300) }].slice(-4)));
    } catch { /* not even room for that */ }
  };
  G.__errs = () => dev.load('tp.err') || '[]';
  const freeAll = () => { try { while (bigs.length) dropBig(); while (dropOldest(-1)); sweep(0); } catch { /* the next try */ } };
  // still wrong after that: away from this screen, back home
  const leave = () => { try { const T = G.__tp; if (!T) return; Object.assign(T.ui, { found: null, bt: null, enc: null, join: null, bath: null, train: null, opening: null, xpPop: null, gains: [], sight: null }); T.goTo('world'); } catch { /* the next try */ } };
  G.__tick = () => {
    const now = dev.ms(); frameNo++; try { retry(); keepRoom(); } catch (e) { note(e); }
    try { if (timers.size) for (const [i, t] of [...timers]) if (t.at <= now) { if (t.every) t.at = now + t.every; else timers.delete(i); try { t.f(); } catch (e) { note(e, 'timer '); } } } catch (e) { note(e, 'timers '); }  // one bad timer must not stop the game
    if (!frames.length && lastFrame) frames = [lastFrame];  // it was lost on the way: without it the picture would stand still
    const f = frames; frames = [];
    for (const x of f) try { lastFrame = x; x(now); bad = 0; } catch (e) {  // one bad frame must not stop the game
      if (!frames.includes(x)) frames.push(x);
      if (++bad === 3) freeAll(); note(e); if (bad === 8) leave(); if (bad > 20) throw e;  // then the board saves and starts again (PokeDevice.ino)
    }
  };
  G.__touch = (k, x, y) => screen.dispatch(k, { clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, buttons: k === 'pointerup' ? 0 : 1, preventDefault() {}, stopPropagation() {} });
}
