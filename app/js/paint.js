// The painted pictures of the art sweep (DESIGN.md §13b): finds, landmarks, scenery, signs, medals, bath, eggs. They come
// as sheets in several sizes (art/<px>.webp, made by tools/art_sheets.py). Until they are there, or if they can't be
// loaded, paint() says false and the caller draws its simple stand-in in code.
import { LIST, SCENERY } from './paintlist.js';

const SHEETS = [32, 64, 128, 256], COLS = 12, FILL = 0.94, at = new Map(LIST.map((e, i) => [e[0], i])), sheets = new Map(), big = new Map();
const later = []; export const onArt = (fn) => { later.push(fn); };  // what was drawn with stand-ins and kept has to go
if (typeof Image !== 'undefined') {
  for (const k of SHEETS) { const img = new Image(); img.onload = () => { sheets.set(k, img); later.forEach((f) => f()); }; img.src = `art/${k}.webp`; }
  for (const n of ['island', 'tub-back', 'tub-front', 'bowl-back', 'bowl-front', 'frosting-chocolate', 'frosting-strawberry', 'frosting-vanilla', 'case-empty', 'case-glass', 'board']) { const img = new Image(); img.onload = () => { big.set(n, img); later.forEach((f) => f()); }; img.src = `art/${n}.webp`; }
}
const cell = (k, i) => [sheets.get(k), (i % COLS) * k, Math.floor(i / COLS) * k];
const bigOf = (n) => big.get(n);
// the smallest loaded sheet that is big enough for a cell of px real px
export function pickArt(px, i, loaded) { const l = SHEETS.filter((k) => loaded.has(k) && (k < 256 || i < SCENERY)); return l.find((k) => k >= px * 0.88) ?? l[l.length - 1]; }

// the same picture in another mood of light: a colour laid over it, `much` 0..1
const tinted = new Map();
function tint(k, i, src, [col, much]) {
  const key = `${k}:${i}:${col}:${much}`; let c = tinted.get(key); if (c) return c;
  while (tinted.size >= 24) tinted.delete(tinted.keys().next().value);
  c = document.createElement('canvas'); c.width = c.height = k; const q = c.getContext('2d'); q.drawImage(src[0], src[1], src[2], k, k, 0, 0, k, k);
  q.globalCompositeOperation = 'source-atop'; q.globalAlpha = much; q.fillStyle = col; q.fillRect(0, 0, k, k); tinted.set(key, c); return c;
}
// (x, y): its middle, or its foot (o.foot); d: how big, the longer side. o: turn, flip, tint: [colour, 0..1]. True if it was drawn
export function paint(g, name, x, y, d, o = {}) {
  const i = at.get(name); if (i === undefined || !sheets.size) return false;
  const m = g.getTransform(), k = pickArt((d / FILL) * Math.hypot(m.a, m.b), i, sheets); if (!k) return false;
  let src = cell(k, i); if (!src[0]) return false; if (o.tint) src = [tint(k, i, src, o.tint), 0, 0];
  const D = d / FILL, smooth = g.imageSmoothingEnabled; if (o.foot) y -= (LIST[i][2] * d) / 2;
  const put = () => {
    g.imageSmoothingEnabled = true;
    if (o.turn || o.flip) { g.save(); g.translate(x, y); if (o.flip) g.scale(-1, 1); if (o.turn) g.rotate(o.turn); g.drawImage(src[0], src[1], src[2], k, k, -D / 2, -D / 2, D, D); g.restore(); }
    else g.drawImage(src[0], src[1], src[2], k, k, x - D / 2, y - D / 2, D, D);
    g.imageSmoothingEnabled = smooth;
  };
  if (line && o.foot) line.push([y + (LIST[i][2] * d) / 2, put]); else put();
  return true;
}
export const shapeOf = (name) => LIST[at.get(name)].slice(1);
// things that stand in a place, seen from the front: the nearer ones over the farther ones, in whatever order fn draws them
let line = null;
export function inOrder(fn) { if (line) { fn(); return; } line = []; try { fn(); } finally { const l = line; line = null; l.sort((a, b) => a[0] - b[0]).forEach((e) => e[1]()); } }
// a wide picture of its own
export function paintBig(g, name, x, y, w, h) { const c = bigOf(name); if (!c) return false; const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, c.width, c.height, x, y, w, h); g.imageSmoothingEnabled = s; return true; }
export const painted = () => sheets.size > 0;
// everything put in order so far is drawn now: what comes next stands in front of all of it
export function flushOrder() { if (!line) return; const l = line; line = []; l.sort((a, b) => a[0] - b[0]).forEach((e) => e[1]()); }
export const hasBig = (name) => !!bigOf(name);
