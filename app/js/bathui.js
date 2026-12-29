// Draws the bath (bath.js): the Pokemon close up in a tub. Its dirt is drawn in its own pixels.
import { g, W, CX, CY, fillRect, fillRound, ctext, line } from './gfx.js';
import { PAL } from './data.js';
import { signButton } from './signs.js';
import { frameAt, PMD_IDLE } from './sprites.js';
import { paint, paintBig, hasBig, onArt } from './paint.js';

export const BATH_DONE = { x: CX - 70, y: 400, w: 140, h: 48 };
const FEET = 372, DIRT = ['#6b4a2b', '#7d5833', '#543a22'];
const hash = (x, y) => { const n = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return n - Math.floor(n); };

// how the body is placed on the screen: as big as fits, whole screen px per sprite pixel
export function bathBody(m) {
  const a = m.acts[PMD_IDLE], c = a.frames[0].normal, d = c.getContext('2d').getImageData(0, 0, a.w, a.h).data, on = (x, y) => x >= 0 && y >= 0 && x < a.w && y < a.h && d[(y * a.w + x) * 4 + 3] > 0;
  let l = a.w, r = 0, t = a.h, b = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (on(x, y)) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
  const s = Math.max(2, Math.min(11, Math.floor(Math.min(270 / (b - t), 300 / (r - l)))));
  return { w: a.w, h: a.h, s, x: Math.round(CX - ((l + r) / 2) * s), y: FEET - b * s, solid: on, box: [l, t, r - l, b - t], wide: r - l, area: (r - l) * (b - t) * s * s, top: FEET - (b - t) * s };
}

// A Pokemon with smudges in the normal view: something to draw it on that paints them onto its
// body, in its own pixels, on the way to the screen. (x, y): its feet; s: screen px per sprite pixel; n: how many.
const boxes = new WeakMap(), SMUDGE = [[-0.24, 0.3], [0.2, 0.62], [-0.12, 0.72], [0.27, 0.24], [0.02, 0.45], [-0.3, 0.55]];
export function smudged(m, x, y, s, n) {
  if (!boxes.has(m)) { const b = bathBody(m); boxes.set(m, [(FEET - b.top) / b.s, b.wide]); }
  const [tall, wide] = boxes.get(m);
  return { drawImage(src, ...q) {
    const [u, v, w, h, dx, dy, dw, dh] = q.length === 8 ? q : [0, 0, src.width, src.height, ...q];
    const fx = Math.round((x - dx) / s * 4) / 4, fy = Math.round((y - dy) / s * 4) / 4;
    g.drawImage(spoiled(src, u, v, w, h, fx, fy, n, tall, wide), dx, dy, dw, dh);
  } };
}
// that picture with its smudges, kept: an animation comes back to the same few
let kept = new WeakMap(), keptN = 0;
function spoiled(src, u, v, w, h, fx, fy, n, tall, wide) {
  const key = [u, v, w, h, fx, fy, n].join(); let all = kept.get(src); if (all && all.has(key)) return all.get(key);
  if (++keptN > 60) { kept = new WeakMap(); keptN = 1; all = null; }
  if (!all) kept.set(src, all = new Map());
  const pen = document.createElement('canvas'); pen.width = w; pen.height = h;
  const c = pen.getContext('2d'); c.drawImage(src, u, v, w, h, 0, 0, w, h); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.75;
  const r = Math.max(1.3, Math.min(tall, wide) * 0.075);
  for (const [a, b] of SMUDGE.slice(0, n)) {
    const px = Math.round(fx + a * wide), py = Math.round(fy - b * tall);
    for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r - 1); i <= r + 1; i++) if (Math.hypot(i * 0.8, j) + hash(i + a * 50, j) < r + 0.4) { c.fillStyle = DIRT[Math.floor(hash(i, j + b * 50) * 3)]; c.fillRect(px + i, py + j, 1, 1); }
  }
  all.set(key, pen);
  return pen;
}

// The room, the tub, the bubbles and the sponge are drawn once and kept as pictures: while someone
// scrubs, only what changes is drawn anew (the small device needs that).
const pics = {}; onArt(() => { pics.room = pics.tub = null; });
const TUB = { x: CX - 176, y: 292, w: 352, h: 123 }, FINE = Math.min(3, Math.max(1, Math.ceil(window.devicePixelRatio || 1)));
const place = (v) => Math.round(v * FINE) / FINE;
function paper(w, h, k) { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const q = c.getContext('2d'); q.scale(k, k); return [c, q]; }
const rect = (q, x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
const oval = (q, x, y, rx, ry, c) => { q.beginPath(); q.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); q.fillStyle = c; q.fill(); };
const round = (q, x, y, w, h, r, c) => { q.beginPath(); q.roundRect(x, y, w, h, r); q.fillStyle = c; q.fill(); };

// one patch of dirt in the body's own pixels: it goes pixel by pixel, the last ones first in the list
const patches = new WeakMap();
function patch(p, body) {
  let d = patches.get(p);
  if (!d) {
    const r = Math.max(1.6, p.r / body.s), x0 = Math.floor(p.px - r - 1), y0 = Math.floor(p.py - r - 1), dots = [];
    for (let y = y0; y <= p.py + r + 1; y++) for (let x = x0; x <= p.px + r + 1; x++)
      if (Math.hypot(x - p.px, y - p.py) / r + (hash(x, y) - 0.5) * 0.5 <= 1 && body.solid(x, y)) dots.push([hash(y + 7, x) / 1.15, x - x0, y - y0, DIRT[Math.floor(hash(x + 3, y + 5) * 3)]]);
    const c = document.createElement('canvas'); c.width = c.height = Math.ceil(2 * r + 4);
    patches.set(p, d = { x0, y0, c, dots: dots.sort((a, b) => a[0] - b[0]), shown: -1 });
  }
  let n = 0; while (n < d.dots.length && d.dots[n][0] <= p.dirt) n++;
  if (n !== d.shown) {
    const q = d.c.getContext('2d'); q.clearRect(0, 0, d.c.width, d.c.height); q.globalAlpha = 0.85; d.shown = n;
    for (const [, x, y, c] of d.dots.slice(0, n)) rect(q, x, y, 1, 1, c);
  }
  return d;
}
function drawBody(m, b, dx) {
  const { body } = b, { s, box: [l, t, w, h] } = body, x = body.x + dx;
  g.imageSmoothingEnabled = false;
  g.drawImage(m.acts[PMD_IDLE].frames[0].normal, l, t, w, h, x + l * s, body.y + t * s, w * s, h * s);
  for (const p of b.spots) if (p.dirt > 0) { const d = patch(p, body); g.drawImage(d.c, x + d.x0 * s, body.y + d.y0 * s, d.c.width * s, d.c.height * s); }
}
function room() {
  if (pics.room) return pics.room;
  const [c, q] = paper(W, W, 2);
  rect(q, 0, 0, W, W, '#cfe8f0');
  for (let y = 0; y < 330; y += 42) for (let x = (y / 42) % 2 ? -21 : 0; x < W; x += 42) { rect(q, x + 1, y + 1, 40, 40, hash(x, y) > 0.8 ? '#c0dfea' : '#d9eff5'); rect(q, x + 3, y + 3, 36, 2, 'rgba(255,255,255,0.6)'); }
  rect(q, 0, 330, W, W - 330, '#a98a68'); for (let y = 330; y < W; y += 24) rect(q, 0, y, W, 2, '#94765a');
  oval(q, CX, 402, 188, 26, 'rgba(0,0,0,0.18)');
  if (!paintBig(q, 'tub-back', TUB.x, TUB.y, TUB.w, TUB.h)) { oval(q, CX, 344, 176, 30, '#8a552c'); oval(q, CX, 345, 164, 24, '#5aa6d6'); oval(q, CX, 341, 150, 16, '#7cc0e6'); }  // the tub from behind, its water
  pics.room = c;
  return pics.room;
}
const TUB_Y = 292, TUB_H = 124;
function tubPic() {
  if (pics.tub) return pics.tub;
  const [c, q] = paper(W, TUB_H, 2); q.translate(0, -TUB_Y);
  if (hasBig('tub-front')) {  // the feet are under water
    q.beginPath(); q.ellipse(CX, 351, 164, 28, 0, 0, Math.PI); q.fillStyle = 'rgba(70,160,205,0.75)'; q.fill();
    paintBig(q, 'tub-front', TUB.x, TUB.y, TUB.w, TUB.h); return (pics.tub = c);
  }
  q.beginPath(); q.ellipse(CX, 345, 164, 24, 0, 0, Math.PI); q.lineTo(CX - 164, 345); q.fillStyle = 'rgba(110,184,226,0.8)'; q.fill();
  q.beginPath(); q.ellipse(CX, 344, 176, 30, 0, 0, Math.PI); q.lineTo(CX - 156, 384); q.ellipse(CX, 384, 156, 24, 0, Math.PI, 0, true); q.lineTo(CX + 176, 344); q.closePath();
  q.save(); q.clip();
  // staves, seen between the inner rim and the floor
  q.beginPath(); q.rect(0, 340, W, 80); q.ellipse(CX, 344, 164, 24, 0, 0, Math.PI * 2); q.clip('evenodd');
  rect(q, 0, 340, W, 80, '#b67a45');
  for (let x = CX - 176; x < CX + 180; x += 32) { rect(q, x, 340, 3, 80, '#8a552c'); rect(q, x + 3, 340, 3, 80, '#c98d55'); }
  q.strokeStyle = '#6b6e7a'; q.lineWidth = 7; q.beginPath(); q.ellipse(CX, 358, 170, 28, 0, 0, Math.PI); q.stroke();
  q.restore();
  q.strokeStyle = '#7a4a24'; q.lineWidth = 3; q.beginPath(); q.ellipse(CX, 344, 176, 30, 0, 0, Math.PI); q.stroke();
  q.beginPath(); q.ellipse(CX, 384, 156, 24, 0, 0, Math.PI); q.stroke();
  return (pics.tub = c);
}
function tubFront(now) {
  g.imageSmoothingEnabled = true; g.drawImage(tubPic(), 0, TUB_Y, W, TUB_H); g.imageSmoothingEnabled = false;
  for (let i = 0; i < 6; i++) { const x = CX - 125 + i * 50; bubble(x, 345 + 16 * Math.sqrt(1 - ((x - CX) / 164) ** 2) + Math.sin(now / 600 + i), 6 + (i % 3) * 2); }
}
const bubbles = new Map();
function bubble(x, y, r) {
  const z = Math.max(1, Math.round(r * FINE)), n = Math.ceil(z / FINE) + 2; let c = bubbles.get(z);
  if (!c) {
    const [p, q] = paper(n * 2, n * 2, FINE); c = p; r = z / FINE;
    oval(q, n, n, r, r, 'rgba(255,255,255,0.93)'); q.beginPath(); q.arc(n, n, r, 0, Math.PI * 2); q.strokeStyle = PAL.b; q.lineWidth = 1; q.stroke(); oval(q, n - r / 3, n - r / 3, r / 4, r / 4, '#dff2fb');
    bubbles.set(z, c);
  }
  g.drawImage(c, place(x) - n, place(y) - n, n * 2, n * 2);
}
function sponge(x, y) {
  if (paint(g, 'sponge', x, y, 58)) return;
  if (!pics.sponge) { const [c, q] = paper(46, 30, FINE); round(q, 0, 0, 46, 30, 9, '#e8b13c'); round(q, 0, 0, 46, 20, 9, '#f7cf5e'); for (const [a, b] of [[-12, -6], [2, -9], [12, -3], [-3, 0]]) oval(q, 23 + a, 15 + b, 2.6, 2.6, '#d99c2a'); pics.sponge = c; }
  g.drawImage(pics.sponge, place(x - 23), place(y - 15), 46, 30);
}
function shower(x, y, now, reach) {
  for (let i = 0; i < 16; i++) { const k = (now / 420 + hash(i, 1)) % 1, u = x - 21 + (i % 8) * 5.4 + hash(i, 4) * 4, v = y + 10 + k * reach; line(u, v, u, v + 12, 'rgba(70,150,215,0.8)', 2.5); }
  if (paint(g, 'showerhead', x + 21, y - 10, 78, { turn: 0.96, flip: true })) return;  // the holes down, the handle to the right
  line(x, y - 4, x + 26, y - 38, '#8d93a3', 7); fillRound(x - 34, y - 8, 68, 15, 7, '#aeb4c2'); fillRound(x - 34, y - 8, 68, 6, 3, '#d4d8e2');
}

// o: { face(kind): draws its portrait at (x, y), mood: how it takes it, show(m, x, y, s): how it is pleased at the end }
export function drawBathScreen(b, m, now, o) {
  const { body, phase, finger: f } = b, t = now - b.t0;
  g.imageSmoothingEnabled = true; g.drawImage(room(), 0, 0, W, W); g.imageSmoothingEnabled = false;
  const zoom = 1 - 0.35 * Math.max(0, 1 - (now - b.opened) / 260) ** 2, shake = phase === 'scrub' && f && now - (b.rubbedAt || 0) < 120 ? Math.sin(now / 35) * 1.5 : 0;
  g.save(); g.translate(CX, FEET); g.scale(zoom, zoom); g.translate(-CX, -FEET);
  if (phase === 'done') o.show(CX, FEET, body.s, t);
  else drawBody(m, b, shake);
  g.restore();
  for (const q of b.foam) bubble(q.x + shake + Math.sin(now / 500 + q.ph) * 1.2, q.y, q.r * (0.35 + 0.65 * q.left));
  tubFront(now);
  if (phase === 'done') for (let i = 0; i < 9; i++) {  // it sparkles
    const k = (now / 900 + i / 9) % 1, a = i * 2.4, x = CX + Math.cos(a) * (70 + (i % 3) * 32), y = (body.top + FEET) / 2 + Math.sin(a) * 78, r = 9 * Math.sin(k * Math.PI);
    fillRect(x - r, y - 1.5, r * 2, 3, i % 2 ? '#ffd34d' : '#fff'); fillRect(x - 1.5, y - r, 3, r * 2, i % 2 ? '#ffd34d' : '#fff');
  }
  // what to do, and how far it is: scrubbed, then rinsed
  fillRound(CX - 100, 26, 200, 50, 18, 'rgba(255,255,255,0.88)');
  ctext(phase === 'scrub' ? 'SCRUB' : phase === 'rinse' ? 'RINSE' : 'ALL CLEAN!', 34, 2.2, '#2a2a36');
  fillRound(CX - 70, 60, 140, 8, 4, '#cfd6dc'); const w = 140 * b.share(); if (w > 4) fillRound(CX - 70, 60, w, 8, 4, '#3fa9dc');
  o.face(46, 112, phase === 'done' ? 'Joyous' : phase === 'rinse' ? o.mood : t < 1200 && !b.moved ? 'Normal' : o.mood);
  if (phase === 'done') return;
  // a hand's hint until it has been understood
  const hint = !f && (phase === 'scrub' ? b.moved < 60 || now - (b.rubbedAt || 0) > 5000 : true), k = Math.sin(now / 320);
  const x = f ? f.x : CX + k * 55, y = f ? f.y : (body.top + 330) / 2;
  if (f || hint) { g.globalAlpha = f ? 1 : 0.75; if (phase === 'scrub') sponge(x, y); else { const top = f ? y - 40 : Math.max(118, body.top - 6); shower(x, top, now, Math.max(30, 345 - top)); } g.globalAlpha = 1; }
  signButton(BATH_DONE, 'cross', 'STOP', 'rgba(255,253,244,0.95)', '#2a2a36', 2.1);
}
// one frame of one of its animations, big, standing on (x, y)
export function drawBig(m, pr, x, y, s) {
  const a = m.acts[pr.act] || m.acts[PMD_IDLE], f = pr.frame ?? frameAt(a, pr.t || 0, !!pr.loop), drop = pr.lift !== undefined ? Math.round(a.rise[f] * (1 - pr.lift)) : 0;
  g.imageSmoothingEnabled = false;
  g.drawImage(a.frames[f].normal, Math.round(x - (a.w * s) / 2 + (pr.dx || 0) * s / 2), Math.round(y - ((a.base || a.h) - drop) * s), a.w * s, a.h * s);
}
