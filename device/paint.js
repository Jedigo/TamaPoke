// The board's own js/paint.js (pack.py puts it in): the same painted pictures, but each one is a file on the flash drive
// (artpack.py), read when it is shown and let go when memory is short. Without them everything is drawn in code, as before.
import { LIST } from './paintlist.js';

const SIZES = [32, 64, 128, 192], FILL = 0.94, at = new Map(LIST.map((e, i) => [e[0], i])), kept = new __Lru(), none = new Set(), dev = globalThis.__dev;
let there = null;
export const onArt = () => {};  // nothing comes later here
export const painted = () => (there ??= !!load('ap1000', 3));
// what is held here has a limit: pictures as they are in their files (srcs, the newest few) and copies of the size shown (kept).
// LOW: with less memory than that nothing is loaded, the drawing in code does instead. Running out would restart the board.
const srcs = new Map(), size = (c) => (c.width * c.height * 3) >> 10, sum = (m) => { let s = 0; for (const c of m.values()) s += size(c); return s; }, LOW = 420;
const cut = (m, most) => { let s = sum(m); for (const [k, c] of m.entries()) { if (s <= most) break; s -= size(c); m.delete(k); } };
const keep = (k, c) => { cut(kept, 300 - size(c)); kept.set(k, c); };
const roomy = (kb) => { if (dev.room() >= LOW + kb) return true; cut(srcs, 0); if (dev.room() < LOW + kb) __room(kb); if (dev.room() < LOW + kb) cut(kept, 0); return dev.room() >= LOW + kb; };
const ONCE = /^aw(board|bowl-back|f-)/;  // drawn into a still picture (gfx.js still), so not kept beside it
function load(n, kb) {
  let c = srcs.get(n); if (c) { srcs.delete(n); srcs.set(n, c); return c; }
  if (none.has(n)) return null; if (!dev.size('mons/' + n)) { none.add(n); return null; }
  if (!roomy(kb)) return null; const _c = dev.picture('mons/' + n); if (!_c) return null;  // the stand-in, and another try next time
  const [w, h] = dev.dims(_c); c = { width: w, height: h, _c }; if (ONCE.test(n)) return c; cut(srcs, 240 - size(c)); srcs.set(n, c); return c;
}
const num = (i) => String(i).padStart(3, '0');
function pic(i, px) {
  let s = SIZES.findIndex((k) => k >= px * 0.88); if (s < 0) s = 3;
  for (; s >= 0; s--) { const c = load(`ap${s + 1}${num(i)}`, (SIZES[s] ** 2 * 5) >> 10); if (c) return c; }
  return null;
}
function copy(c, w, h, tint) {
  if (!roomy((w * h * 3) >> 10)) return null; const o = document.createElement('canvas'); o.width = w; o.height = h; const q = o.getContext('2d'); if (q.lost) return null;
  q.imageSmoothingEnabled = true; q.drawImage(c, 0, 0, c.width, c.height, 0, 0, w, h);
  if (tint) { q.globalCompositeOperation = 'source-atop'; q.globalAlpha = tint[1]; q.fillStyle = tint[0]; q.fillRect(0, 0, w, h); }
  return o;
}
const last = new Map();  // the size each was shown at the last time
export function paint(g, name, x, y, d, o = {}) {
  const i = at.get(name); if (i === undefined || !painted()) return false;
  const [, lw, lh] = LIST[i], w = lw * d, h = lh * d, m = g.getTransform(), z = Math.hypot(m.a, m.b), W = Math.max(1, Math.round(w * z)), H = Math.max(1, Math.round(h * z));
  let c = null, own = false; if (o.foot) y -= h / 2;
  // shown at the same size again: a copy of just that size, as shrinking it with every frame is slow
  const same = !o.turn && !o.flip && W * H < 40000, key = `${i}:${W}`; if (same && !o.tint) { if (last.get(i) === W) { c = kept.get(key); own = !!c; } else last.set(i, W); }
  if (!c) {
    const src = pic(i, (d / FILL) * z); if (!src) return false; c = src;
    if (o.tint) { const k = `${i}:${src.width}:${o.tint}`; c = kept.get(k); if (!c) { c = copy(src, src.width, src.height, o.tint); if (!c) return false; keep(k, c); } }
    else if (same && last.get(i) === W && again.has(key)) { const q = copy(src, W, H); if (q) { keep(key, q); c = q; own = true; } }
    else if (same) { if (again.size > 300) again.clear(); again.add(key); }
  }
  const smooth = g.imageSmoothingEnabled, put = () => {
    g.imageSmoothingEnabled = !own;
    if (o.turn || o.flip) { g.save(); g.translate(x, y); if (o.flip) g.scale(-1, 1); if (o.turn) g.rotate(o.turn); g.drawImage(c, 0, 0, c.width, c.height, -w / 2, -h / 2, w, h); g.restore(); }
    else if (own) g.drawImage(c, 0, 0, W, H, x - W / z / 2, y - H / z / 2, W / z, H / z);
    else g.drawImage(c, 0, 0, c.width, c.height, x - w / 2, y - h / 2, w, h);
    g.imageSmoothingEnabled = smooth;
  };
  if (line && o.foot) line.push([y + h / 2, put]); else put();
  return true;
}
const again = new Set();
export const shapeOf = (name) => LIST[at.get(name)].slice(1);
let line = null; const flush = (l) => l.sort((a, b) => a[0] - b[0]).forEach((e) => e[1]());
export function inOrder(fn) { if (line) { fn(); return; } line = []; try { fn(); } finally { const l = line; line = null; flush(l); } }
export function flushOrder() { if (!line) return; const l = line; line = []; flush(l); }
export const hasBig = () => painted();
export function paintBig(g, name, x, y, w, h) {
  if (!painted()) return false; const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
  if (name === 'island') {  // the whole screen: four strips one after the other, put together once
    let ok = true; const c = __kept('island', (q) => { for (let i = 0; i < 4 && ok; i++) { const _c = roomy(280) ? dev.picture('mons/awisland' + i) : null; if (!_c) ok = false; else { const [a, b] = dev.dims(_c); q.drawImage({ width: a, height: b, _c }, 0, i * 117); } } });
    if (!ok) __kept('', () => {}); else g.drawImage(c, 0, 0); g.imageSmoothingEnabled = s; return ok;
  }
  const c = load('aw' + name.replace('frosting', 'f').slice(0, 10), Math.min(320, (w * h * 4) >> 10)); if (c) g.drawImage(c, 0, 0, c.width, c.height, x, y, w, h); g.imageSmoothingEnabled = s; return !!c;
}
export const pickArt = () => 0;
