// Canvas drawing helpers shared by every screen (466x466 logical space).
import { PAL, MAPS } from './data.js';
import { sharpness } from './stamp.js';

export const W = 466, CX = 233, CY = 233;
export const canvas = document.getElementById('screen');
export let g = canvas.getContext('2d');
// everything fn draws goes into a picture of w x h (its top left corner at x, y) instead of on the screen: for
// what doesn't change, so it isn't drawn piece by piece every frame. As sharp as the screen, at most 3 times
export function pictureOf(x, y, w, h, fn) {
  const k = Math.max(1, Math.min(3, Math.ceil((canvas.width || W) / W - 0.05))), c = document.createElement('canvas'), screen = g;
  c.width = w * k; c.height = h * k; g = c.getContext('2d'); g.scale(k, k); g.translate(-x, -y);
  try { fn(g); } finally { g = screen; }
  return c;
}
// parts of a screen that stay the same while key does. Here they are simply drawn; the devices draw them once and keep
// the picture (device/pack.py). still: the whole screen, from its background up. piece: a part, x y w h
export const CALM = false;  // the devices: what is behind stands still
export function still(key, fn) { fn(); }
export function piece(key, x, y, w, h, fn) { fn(); }
export const INK_K = PAL.k;

export function resize() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const size = canvas.getBoundingClientRect().width;
  canvas.width = canvas.height = Math.round(size * dpr);
  sharpness(Math.max(1, Math.min(3, Math.ceil((canvas.width || W) / W - 0.05))));
  g.setTransform(canvas.width / W, 0, 0, canvas.height / W, 0, 0);
  g.imageSmoothingEnabled = false;
}

export const toHex = (r, gg, b) => '#' + [r, gg, b].map((v) => v.toString(16).padStart(2, '0')).join('');
export const C = toHex;
const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export function lerpCol(a, b, i, n) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return toHex(...A.map((v, k) => Math.round(v + ((B[k] - v) * i) / n)));
}

export function fillRect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function fillRound(x, y, w, h, r, c) { rr(x, y, w, h, r); g.fillStyle = c; g.fill(); }
export function strokeRound(x, y, w, h, r, c, lw = 2) { rr(x + 0.5, y + 0.5, w - 1, h - 1, r); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
export function fillCircle(x, y, r, c) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
export function strokeCircle(x, y, r, c, lw = 2) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
export function fillEllipse(x, y, rx, ry, c) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
export function fillTri(x0, y0, x1, y1, x2, y2, c) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fillStyle = c; g.fill(); }
export function line(x0, y0, x1, y1, c, lw = 2) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }

// text: size n ~ the firmware's GFX textsize
export const font = (n) => `bold ${Math.round(8.5 * n)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
export function textW(s, n) { g.font = font(n); return g.measureText(s).width; }
export function text(s, x, y, n, c) { g.font = font(n); g.fillStyle = c; g.textBaseline = 'top'; g.fillText(s, x, y); }
export function ctext(s, y, n, c, cx = CX) { text(s, cx - textW(s, n) / 2, y, n, c); }
export function fmt(s, ...a) { let i = 0; return s.replace(/%(?:l?u|d|s)/g, () => String(a[i++])); }
export function emoji(s, x, y, px) {
  g.font = `${px}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(s, x, y); g.textAlign = 'left';
}

// pixel-art maps (species.h) prerendered to canvases
const mapCache = {};
function mapCanvas(name, sil) {
  const key = name + (sil ? '#s' : '');
  if (mapCache[key]) return mapCache[key];
  const rows = MAPS[name], n = rows.length, c = document.createElement('canvas');
  c.width = c.height = n;
  const cg = c.getContext('2d');
  for (let r = 0; r < n; r++) for (let x = 0; x < n; x++) {
    const ch = rows[r][x];
    if (ch === '.') continue;
    cg.fillStyle = sil ? INK_K : PAL[ch] || INK_K;
    cg.fillRect(x, r, 1, 1);
  }
  return (mapCache[key] = c);
}
export function drawMap(name, x, y, s, sil = false) {
  const c = mapCanvas(name, sil);
  g.drawImage(c, Math.round(x), Math.round(y), c.width * s, c.height * s);
}
// a small pixel icon given as rows of palette letters (items.js), s screen px per pixel
const iconCache = new Map();
export function drawIcon(rows, x, y, s) {
  let c = iconCache.get(rows);
  if (!c) {
    c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    const cg = c.getContext('2d');
    rows.forEach((row, r) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') { cg.fillStyle = PAL[row[i]] || INK_K; cg.fillRect(i, r, 1, 1); } });
    iconCache.set(rows, c);
  }
  g.drawImage(c, Math.round(x), Math.round(y), c.width * s, c.height * s);
}
// the Pokeball of the capture scene and of guard practice: 12x12 pixels, painted once
const BALL = ['....KKKK....', '..KKRRRRKK..', '.KRRRRRRHHK.', '.KRRRRRRRHK.', 'KRRRRRRRRRRK', 'KKKKKWWKKKKK',
  'KWWWKWWKWWWK', 'KWWWWKKWWWWK', '.KWWWWWWWWK.', '.KWWWWWWWSK.', '..KKSSSSKK..', '....KKKK....'];
const BALL_COL = { K: '#22222c', R: '#e0433a', H: '#ff9a8a', W: '#f4f4f0', S: '#c9c9cf' }, balls = [];
export function drawBall(x, y, ang = 0, s = 2, glow = 0) {  // x, y: its centre
  const k = glow ? 1 : 0;
  if (!balls[k]) {
    const c = balls[k] = document.createElement('canvas'); c.width = c.height = 12; const q = c.getContext('2d');
    BALL.forEach((row, j) => { for (let i = 0; i < 12; i++) if (row[i] !== '.') { q.fillStyle = k && row[i] === 'W' && j >= 5 && j <= 7 && i >= 5 && i <= 6 ? '#fff27a' : BALL_COL[row[i]]; q.fillRect(i, j, 1, 1); } });
  }
  g.save(); g.translate(x, y); if (ang) g.rotate(ang); g.drawImage(balls[k], -6 * s, -6 * s, 12 * s, 12 * s); g.restore();
}
export function drawThumb(t, x, y, s, sil, cell = 80) {
  g.drawImage(sil ? t.sil : t.normal, x + (cell - t.w * s) / 2, y + (cell - t.h * s) / 2, t.w * s, t.h * s);
}

// pixel art at a size that isn't a whole number of device pixels per pixel: at least it
// starts and ends on whole device pixels (no half-blended edge rows)
export function drawPixels(c, x, y, w, h) {
  const k = canvas.width / W || 1;
  g.drawImage(c, Math.round(x * k) / k, Math.round(y * k) / k, Math.round(w * k) / k, Math.round(h * k) / k);
}

