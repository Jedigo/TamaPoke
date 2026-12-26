// Signs instead of words (DESIGN.md §13): drawn in code, for players who can't read yet. A word next
// to them stays for everybody else.
import { g, CX, fillRect, fillRound, fillCircle, fillEllipse, fillTri, line, text, textW } from './gfx.js';
import { UI } from './data.js';

export const GOOD = '#2f9a55', BAD = '#d0483a', FAIR = '#e39a1c', INK = UI.UI_INK;
const poly = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = c; g.fill(); };
const stroke = (pts, c, w) => { g.save(); g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.strokeStyle = c; g.lineWidth = w; g.stroke(); g.restore(); };

// (x, y): the middle; r: half its size
const SIGNS = {
  check: (x, y, r, c) => stroke([[x - r * 0.75, y + r * 0.05], [x - r * 0.2, y + r * 0.6], [x + r * 0.8, y - r * 0.6]], c, r * 0.42),
  cross: (x, y, r, c) => { stroke([[x - r * 0.6, y - r * 0.6], [x + r * 0.6, y + r * 0.6]], c, r * 0.42); stroke([[x + r * 0.6, y - r * 0.6], [x - r * 0.6, y + r * 0.6]], c, r * 0.42); },
  back: (x, y, r, c) => { stroke([[x + r * 0.8, y], [x - r * 0.5, y]], c, r * 0.36); stroke([[x - r * 0.1, y - r * 0.65], [x - r * 0.75, y], [x - r * 0.1, y + r * 0.65]], c, r * 0.36); },
  next: (x, y, r, c) => fillTri(x - r * 0.55, y - r * 0.8, x - r * 0.55, y + r * 0.8, x + r * 0.8, y, c),
  home: (x, y, r, c) => { fillTri(x, y - r, x - r, y, x + r, y, c); fillRect(x - r * 0.68, y - r * 0.05, r * 1.36, r * 0.9, c); fillRect(x - r * 0.2, y + r * 0.3, r * 0.4, r * 0.55, '#fff'); },
  dots: (x, y, r, c) => { for (const k of [-0.68, 0, 0.68]) fillCircle(x + k * r, y, r * 0.24, c); },
  heart: (x, y, r, c = '#e0527e') => { fillCircle(x - r * 0.45, y - r * 0.3, r * 0.5, c); fillCircle(x + r * 0.45, y - r * 0.3, r * 0.5, c); fillTri(x - r * 0.91, y - r * 0.08, x + r * 0.91, y - r * 0.08, x, y + r * 0.9, c); },
  bolt: (x, y, r, c = '#eda21b') => poly([[x + r * 0.25, y - r], [x - r * 0.65, y + r * 0.15], [x - r * 0.05, y + r * 0.15], [x - r * 0.25, y + r], [x + r * 0.65, y - r * 0.2], [x + r * 0.05, y - r * 0.2]], c),
  berry: (x, y, r, c = '#d0483a') => { fillCircle(x, y + r * 0.2, r * 0.72, c); fillCircle(x - r * 0.25, y, r * 0.18, 'rgba(255,255,255,0.7)'); fillEllipse(x + r * 0.3, y - r * 0.7, r * 0.38, r * 0.2, '#4f9f3c'); line(x, y - r * 0.4, x + r * 0.1, y - r * 0.8, '#4f7a2c', r * 0.16); },
  bubbles: (x, y, r, c = '#5fb2dc') => { for (const [a, b, q] of [[-0.3, 0.2, 0.62], [0.5, -0.25, 0.42], [0.35, 0.62, 0.26]]) { fillCircle(x + a * r, y + b * r, q * r, c); fillCircle(x + (a - q * 0.3) * r, y + (b - q * 0.3) * r, q * r * 0.28, '#fff'); } },
  ball: (x, y, r) => { fillCircle(x, y, r * 0.85, '#f2c14e'); g.save(); g.beginPath(); g.arc(x, y, r * 0.85, 0, 7); g.clip(); fillRect(x - r, y - r * 0.25, r * 2, r * 0.5, '#3fa58e'); g.restore(); },
  moon: (x, y, r, c = '#6d6fc4') => { fillCircle(x, y, r * 0.85, c); fillCircle(x + r * 0.42, y - r * 0.25, r * 0.7, '#fff'); },
  star: (x, y, r, c = '#ffc93c') => poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c),
  sword: (x, y, r, c = '#6c7a8e') => { stroke([[x - r * 0.25, y + r * 0.25], [x + r * 0.7, y - r * 0.7]], c, r * 0.36); stroke([[x - r * 0.65, y - r * 0.05], [x + r * 0.05, y + r * 0.65]], '#8a552c', r * 0.28); stroke([[x - r * 0.4, y + r * 0.4], [x - r * 0.75, y + r * 0.75]], '#8a552c', r * 0.3); },
  shield: (x, y, r, c = '#4f7fc4') => { g.beginPath(); g.moveTo(x - r * 0.75, y - r * 0.75); g.lineTo(x + r * 0.75, y - r * 0.75); g.lineTo(x + r * 0.75, y); g.quadraticCurveTo(x + r * 0.65, y + r * 0.65, x, y + r); g.quadraticCurveTo(x - r * 0.65, y + r * 0.65, x - r * 0.75, y); g.closePath(); g.fillStyle = c; g.fill(); fillRect(x - r * 0.12, y - r * 0.5, r * 0.24, r * 1, 'rgba(255,255,255,0.75)'); },
  up: (x, y, r, c) => { fillTri(x, y - r * 0.9, x - r * 0.8, y, x + r * 0.8, y, c); fillRect(x - r * 0.3, y - r * 0.1, r * 0.6, r * 0.9, c); },
  down: (x, y, r, c) => { fillTri(x, y + r * 0.9, x - r * 0.8, y, x + r * 0.8, y, c); fillRect(x - r * 0.3, y - r * 0.8, r * 0.6, r * 0.9, c); },
  same: (x, y, r, c) => { fillRect(x - r * 0.65, y - r * 0.45, r * 1.3, r * 0.32, c); fillRect(x - r * 0.65, y + r * 0.13, r * 1.3, r * 0.32, c); },
};
export const sign = (name, x, y, r, c) => SIGNS[name](x, y, r, c);

// a button with a sign, and the word small beside it
export function signButton(b, name, word, col, ink = '#fff') {
  fillRound(b.x, b.y + 2, b.w, b.h, 13, 'rgba(0,0,0,0.2)'); fillRound(b.x, b.y, b.w, b.h, 13, col);
  const r = Math.min(b.h * 0.3, 15), room = b.w - r * 2 - 26, n = word ? Math.min(1.5, (1.5 * room) / textW(word, 1.5)) : 0, w = r * 2 + (word ? 8 + textW(word, n) : 0), x = b.x + (b.w - w) / 2, y = b.y + b.h / 2;
  sign(name, x + r, y, r, ink);
  if (word) text(word, x + r * 2 + 8, y - 4.25 * n, n, ink);
}
export const yesButton = (b, word = 'YES') => signButton(b, 'check', word, GOOD);
export const noButton = (b, word = 'NO') => signButton(b, 'cross', word, BAD);
// the way back, at the bottom of a screen
export function backSign(y, word = 'BACK') {
  const w = 104, h = 32;
  fillRound(CX - w / 2, y - h / 2, w, h, h / 2, '#e4dccb'); sign('back', CX - 26, y, 11, INK); text(word, CX - 8, y - 6, 1.4, INK);
}
export function goOn(y) { sign('next', CX, y, 9, '#a9a294'); }  // "tap to continue"
// a need or a store of something: a sign and a thick bar
export function meter(name, x, y, w, v, h = 18, col = v >= 50 ? GOOD : v >= 25 ? FAIR : BAD) {
  sign(name, x, y, h * 0.75);
  fillRound(x + 22, y - h / 2, w, h, h / 2, '#ddd5c3');
  if (v > 0) fillRound(x + 22, y - h / 2, Math.max(h, (w * Math.min(100, v)) / 100), h, h / 2, col);
}
// signs with a number each, in one centered row: [{ s: sign, t: text, c: color of the text, draw(x, y): instead of the sign }]
export function signRow(list, y, n = 1.7, r = 10) {
  const wide = list.map((q) => r * 2 + 5 + textW(q.t, n)), gap = 16; let x = CX - (wide.reduce((a, b) => a + b, 0) + gap * (list.length - 1)) / 2;
  list.forEach((q, i) => { if (q.draw) q.draw(x + r, y); else sign(q.s, x + r, y, r); text(q.t, x + r * 2 + 5, y - 4.25 * n, n, q.c || INK); x += wide[i] + gap; });
}
// how a type works on another, as arrows. onMe: seen from the one that is hit
export const ARROWS = { super: ['up'], neutral: ['same'], weak: ['down'], immune: ['down', 'down'] };
export function strength(kind, x, y, r, onMe = false) {
  const good = onMe ? { super: BAD, neutral: '#6c6a72', weak: GOOD, immune: GOOD } : { super: GOOD, neutral: '#6c6a72', weak: BAD, immune: BAD };
  fillCircle(x, y, r, good[kind]); const l = ARROWS[kind];
  l.forEach((s, i) => sign(s, x + (i - (l.length - 1) / 2) * r * 0.8, y, r * (l.length > 1 ? 0.45 : 0.62), '#fff'));
}
// how a fight will probably go: stars and a word
export const EASE = { easy: { word: 'EASY', stars: 3, col: GOOD }, fair: { word: 'FAIR', stars: 2, col: FAIR }, hard: { word: 'HARD', stars: 1, col: BAD } };
export function easeSign(ease, cx, y, w = 220, h = 48, n = 2.3) {
  const e = EASE[ease], r = h * 0.27;
  fillRound(cx - w / 2, y, w, h, h / 2, e.col);
  for (let i = 0; i < 3; i++) sign('star', cx - w / 2 + h * 0.5 + i * r * 2.3, y + h / 2 + 1, r, i < e.stars ? '#ffe27a' : 'rgba(0,0,0,0.22)');
  const x0 = cx - w / 2 + h * 0.5 + r * 6, x1 = cx + w / 2 - h * 0.2;
  text(e.word, (x0 + x1 - textW(e.word, n)) / 2, y + h / 2 - 4.25 * n, n, '#fff');
}
