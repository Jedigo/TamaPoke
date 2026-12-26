// Draws the bath (bath.js): the Pokemon close up in a tub. Its dirt is drawn in its own pixels.
import { g, W, CX, CY, fillRect, fillRound, fillCircle, strokeCircle, fillEllipse, ctext, line } from './gfx.js';
import { PAL } from './data.js';
import { frameAt, PMD_IDLE } from './sprites.js';

export const BATH_DONE = { x: CX - 56, y: 412, w: 112, h: 34 };
const FEET = 372, DIRT = ['#6b4a2b', '#7d5833', '#543a22'];
const hash = (x, y) => { const n = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return n - Math.floor(n); };

// how the body is placed on the screen: as big as fits, whole screen px per sprite pixel
export function bathBody(m) {
  const a = m.acts[PMD_IDLE], c = a.frames[0].normal, d = c.getContext('2d').getImageData(0, 0, a.w, a.h).data, on = (x, y) => x >= 0 && y >= 0 && x < a.w && y < a.h && d[(y * a.w + x) * 4 + 3] > 0;
  let l = a.w, r = 0, t = a.h, b = 0;
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (on(x, y)) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
  const s = Math.max(2, Math.min(11, Math.floor(Math.min(270 / (b - t), 300 / (r - l)))));
  return { w: a.w, h: a.h, s, x: Math.round(CX - ((l + r) / 2) * s), y: FEET - b * s, solid: on, wide: r - l, area: (r - l) * (b - t) * s * s, top: FEET - (b - t) * s };
}

// A Pokemon with smudges in the normal view: something to draw it on that paints them onto its
// body, in its own pixels, on the way to the screen. (x, y): its feet; s: screen px per sprite pixel; n: how many.
const boxes = new WeakMap(), SMUDGE = [[-0.24, 0.3], [0.2, 0.62], [-0.12, 0.72], [0.27, 0.24], [0.02, 0.45], [-0.3, 0.55]];
let pen = null;
export function smudged(m, x, y, s, n) {
  if (!boxes.has(m)) { const b = bathBody(m); boxes.set(m, [(FEET - b.top) / b.s, b.wide]); }
  const [tall, wide] = boxes.get(m);
  return { drawImage(src, ...q) {
    const [u, v, w, h, dx, dy, dw, dh] = q.length === 8 ? q : [0, 0, src.width, src.height, ...q];
    pen ||= document.createElement('canvas'); pen.width = w; pen.height = h;
    const c = pen.getContext('2d'); c.drawImage(src, u, v, w, h, 0, 0, w, h); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.75;
    const fx = (x - dx) / s, fy = (y - dy) / s, r = Math.max(1.3, Math.min(tall, wide) * 0.075);
    for (const [a, b] of SMUDGE.slice(0, n)) {
      const px = Math.round(fx + a * wide), py = Math.round(fy - b * tall);
      for (let j = Math.floor(-r); j <= r; j++) for (let i = Math.floor(-r - 1); i <= r + 1; i++) if (Math.hypot(i * 0.8, j) + hash(i + a * 50, j) < r + 0.4) { c.fillStyle = DIRT[Math.floor(hash(i, j + b * 50) * 3)]; c.fillRect(px + i, py + j, 1, 1); }
    }
    g.drawImage(pen, dx, dy, dw, dh);
  } };
}

let own = null;  // the sprite with its dirt, at its own size
function dirty(m, b) {
  const a = m.acts[PMD_IDLE];
  own ||= document.createElement('canvas');
  own.width = a.w; own.height = a.h;
  const q = own.getContext('2d'); q.drawImage(a.frames[0].normal, 0, 0);
  for (const p of b.spots) {
    if (p.dirt <= 0) continue;
    const r = Math.max(1.6, p.r / b.body.s);
    for (let y = Math.floor(p.py - r - 1); y <= p.py + r + 1; y++) for (let x = Math.floor(p.px - r - 1); x <= p.px + r + 1; x++) {
      const k = Math.hypot(x - p.px, y - p.py) / r + (hash(x, y) - 0.5) * 0.5;
      if (k > 1 || !b.body.solid(x, y) || hash(y + 7, x) > p.dirt * 1.15) continue;  // it goes pixel by pixel
      q.fillStyle = DIRT[Math.floor(hash(x + 3, y + 5) * 3)]; q.globalAlpha = 0.85; q.fillRect(x, y, 1, 1);
    }
  }
  q.globalAlpha = 1;
  return own;
}
function room() {
  fillRect(0, 0, W, W, '#cfe8f0');
  for (let y = 0; y < 330; y += 42) for (let x = (y / 42) % 2 ? -21 : 0; x < W; x += 42) { fillRect(x + 1, y + 1, 40, 40, hash(x, y) > 0.8 ? '#c0dfea' : '#d9eff5'); fillRect(x + 3, y + 3, 36, 2, 'rgba(255,255,255,0.6)'); }
  fillRect(0, 330, W, W - 330, '#a98a68'); for (let y = 330; y < W; y += 24) fillRect(0, y, W, 2, '#94765a');
  fillEllipse(CX, 402, 188, 26, 'rgba(0,0,0,0.18)');
  fillEllipse(CX, 344, 176, 30, '#8a552c'); fillEllipse(CX, 345, 164, 24, '#5aa6d6'); fillEllipse(CX, 341, 150, 16, '#7cc0e6');  // the tub from behind, its water
}
function tubFront(now) {
  g.save(); g.beginPath(); g.ellipse(CX, 345, 164, 24, 0, 0, Math.PI); g.lineTo(CX - 164, 345); g.fillStyle = 'rgba(110,184,226,0.8)'; g.fill(); g.restore();
  g.beginPath(); g.ellipse(CX, 344, 176, 30, 0, 0, Math.PI); g.lineTo(CX - 156, 384); g.ellipse(CX, 384, 156, 24, 0, Math.PI, 0, true); g.lineTo(CX + 176, 344); g.closePath();
  g.save(); g.clip();
  // staves, seen between the inner rim and the floor
  g.beginPath(); g.rect(0, 340, W, 80); g.ellipse(CX, 344, 164, 24, 0, 0, Math.PI * 2); g.clip('evenodd');
  fillRect(0, 340, W, 80, '#b67a45');
  for (let x = CX - 176; x < CX + 180; x += 32) { fillRect(x, 340, 3, 80, '#8a552c'); fillRect(x + 3, 340, 3, 80, '#c98d55'); }
  g.strokeStyle = '#6b6e7a'; g.lineWidth = 7; g.beginPath(); g.ellipse(CX, 358, 170, 28, 0, 0, Math.PI); g.stroke();
  g.restore();
  g.strokeStyle = '#7a4a24'; g.lineWidth = 3; g.beginPath(); g.ellipse(CX, 344, 176, 30, 0, 0, Math.PI); g.stroke();
  g.beginPath(); g.ellipse(CX, 384, 156, 24, 0, 0, Math.PI); g.stroke();
  for (let i = 0; i < 6; i++) { const x = CX - 125 + i * 50, y = 345 + 16 * Math.sqrt(1 - ((x - CX) / 164) ** 2) + Math.sin(now / 600 + i); fillCircle(x, y, 6 + (i % 3) * 2, '#fff'); strokeCircle(x, y, 6 + (i % 3) * 2, PAL.b, 1); }
}
const bubble = (x, y, r) => { fillCircle(x, y, r, 'rgba(255,255,255,0.93)'); strokeCircle(x, y, r, PAL.b, 1); fillCircle(x - r / 3, y - r / 3, r / 4, '#dff2fb'); };
function sponge(x, y) { fillRound(x - 23, y - 15, 46, 30, 9, '#e8b13c'); fillRound(x - 23, y - 15, 46, 20, 9, '#f7cf5e'); for (const [a, b] of [[-12, -6], [2, -9], [12, -3], [-3, 0]]) fillCircle(x + a, y + b, 2.6, '#d99c2a'); }
function shower(x, y, now, reach) {
  for (let i = 0; i < 16; i++) { const k = (now / 420 + hash(i, 1)) % 1, u = x - 30 + (i % 8) * 8.5 + hash(i, 4) * 4, v = y + 8 + k * reach; line(u, v, u, v + 12, 'rgba(70,150,215,0.8)', 2.5); }
  line(x, y - 4, x + 26, y - 38, '#8d93a3', 7); fillRound(x - 34, y - 8, 68, 15, 7, '#aeb4c2'); fillRound(x - 34, y - 8, 68, 6, 3, '#d4d8e2');
}

// o: { face(kind): draws its portrait at (x, y), mood: how it takes it, show(m, x, y, s): how it is pleased at the end }
export function drawBathScreen(b, m, now, o) {
  const { body, phase, finger: f } = b, t = now - b.t0;
  room();
  const zoom = 1 - 0.35 * Math.max(0, 1 - (now - b.opened) / 260) ** 2, shake = phase === 'scrub' && f && now - (b.rubbedAt || 0) < 120 ? Math.sin(now / 35) * 1.5 : 0;
  g.save(); g.translate(CX, FEET); g.scale(zoom, zoom); g.translate(-CX, -FEET);
  if (phase === 'done') o.show(CX, FEET, body.s, t);
  else { g.imageSmoothingEnabled = false; g.drawImage(dirty(m, b), body.x + shake, body.y, body.w * body.s, body.h * body.s); }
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
  fillRound(BATH_DONE.x, BATH_DONE.y, BATH_DONE.w, BATH_DONE.h, 15, 'rgba(255,253,244,0.95)'); ctext('STOP', BATH_DONE.y + 10, 1.6, '#2a2a36');
}
// one frame of one of its animations, big, standing on (x, y)
export function drawBig(m, pr, x, y, s) {
  const a = m.acts[pr.act] || m.acts[PMD_IDLE], f = pr.frame ?? frameAt(a, pr.t || 0, !!pr.loop), drop = pr.lift !== undefined ? Math.round(a.rise[f] * (1 - pr.lift)) : 0;
  g.imageSmoothingEnabled = false;
  g.drawImage(a.frames[f].normal, Math.round(x - (a.w * s) / 2 + (pr.dx || 0) * s / 2), Math.round(y - ((a.base || a.h) - drop) * s), a.w * s, a.h * s);
}
