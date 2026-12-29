// Signs instead of words (DESIGN.md §13), for players who can't read yet. A word next to them stays
// for everybody else. Most have a drawn picture (icons.js); the rest, and the stand-ins, are code.
import { g, CX, fillRect, fillRound, fillCircle, fillEllipse, fillTri, line, text, textW } from './gfx.js';
import { UI } from './data.js';
import { NATURES } from './nature.js';
import { art, artReady } from './icons.js';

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
  up: (x, y, r, c) => { fillTri(x, y - r * 0.9, x - r * 0.8, y, x + r * 0.8, y, c); fillRect(x - r * 0.3, y - r * 0.1, r * 0.6, r * 0.9, c); },
  down: (x, y, r, c) => { fillTri(x, y + r * 0.9, x - r * 0.8, y, x + r * 0.8, y, c); fillRect(x - r * 0.3, y - r * 0.8, r * 0.6, r * 0.9, c); },
};
const ART = { check: 'sign_yes', cross: 'sign_no', back: 'sign_back', heart: 'sign_heart', bolt: 'sign_energy', star: 'sign_star', berry: 'need_food', bubbles: 'need_bath', ball: 'need_play', moon: 'need_sleep', evolve: 'need_evolve' };
SIGNS.evolve = SIGNS.star;
// c: the color where it is drawn in code. flat: always that way (a star that isn't earned)
export const sign = (name, x, y, r, c, flat) => { if (flat || !ART[name] || !art(ART[name], x, y, r * 2.3)) SIGNS[name](x, y, r, c); };

// a personality (nature.js): a white picture on its color
const FACE = {
  playful: (x, y, r, c) => { fillCircle(x, y, r * 0.62, '#fff'); g.lineWidth = Math.max(1, r * 0.11); g.strokeStyle = c; for (const k of [-1, 1]) { g.beginPath(); g.arc(x + k * r * 0.72, y, r * 0.5, k > 0 ? 2.25 : -0.9, k > 0 ? 4.03 : 0.9); g.stroke(); } },
  sleepy: (x, y, r, c) => { fillCircle(x - r * 0.05, y, r * 0.6, '#fff'); fillCircle(x + r * 0.26, y - r * 0.18, r * 0.5, c); },
  hungry: (x, y, r) => { for (const [k, d] of [[-0.3, 0.26], [0.32, 0.34]]) { line(x + k * r, y + d * r, x + r * 0.08, y - r * 0.6, '#fff', Math.max(1, r * 0.11)); fillCircle(x + k * r, y + d * r, r * 0.29, '#fff'); } fillEllipse(x + r * 0.34, y - r * 0.52, r * 0.28, r * 0.13, '#fff'); },  // cherries
  cuddly: (x, y, r) => SIGNS.heart(x, y + r * 0.06, r * 0.6, '#fff'),
  shy: (x, y, r, c) => { fillCircle(x, y, r * 0.62, '#fff'); for (const k of [-1, 1]) { fillCircle(x + k * r * 0.2, y - r * 0.08, r * 0.1, c); fillCircle(x + k * r * 0.36, y + r * 0.2, r * 0.15, '#f29bb4'); } },
  brave: (x, y, r) => poly([[x, y - r * 0.64], [x + r * 0.54, y - r * 0.42], [x + r * 0.46, y + r * 0.2], [x, y + r * 0.66], [x - r * 0.46, y + r * 0.2], [x - r * 0.54, y - r * 0.42]], '#fff'),
};
export function natureSign(id, x, y, r) { const c = NATURES[id].col; fillCircle(x, y, r + Math.max(1, r * 0.1), '#fff'); fillCircle(x, y, r, c); FACE[id](x, y, r, c); }

// a button with a sign, and the word small beside it
export function signButton(b, name, word, col, ink = '#fff', big = 1.5) {
  fillRound(b.x, b.y + 2, b.w, b.h, 13, 'rgba(0,0,0,0.2)'); fillRound(b.x, b.y, b.w, b.h, 13, col);
  const r = Math.min(b.h * 0.3, 15), room = b.w - r * 2 - 26, n = word ? Math.min(big, (big * room) / textW(word, big)) : 0, w = r * 2 + (word ? 8 + textW(word, n) : 0), x = b.x + (b.w - w) / 2, y = b.y + b.h / 2;
  if ((name === 'check' || name === 'cross') && artReady()) { fillCircle(x + r, y, r * 1.2, '#fffdf4'); sign(name, x + r, y, r * 0.78, ink); }  // green on green, red on red: on a white disc
  else sign(name, x + r, y, r, ink);
  if (word) text(word, x + r * 2 + 8, y - 4.25 * n, n, ink);
}
export const yesButton = (b, word = 'YES') => signButton(b, 'check', word, GOOD);
export const noButton = (b, word = 'NO') => signButton(b, 'cross', word, BAD);
// the way back, at the bottom of a screen
export function backSign(y, word = 'BACK') {
  const w = 124, h = 36;
  fillRound(CX - w / 2, y - h / 2, w, h, h / 2, '#e4dccb'); sign('back', CX - 36, y, 13, INK); text(word, CX - 14, y - 8, 1.9, INK);
}
export function okSign(y, w = 116, h = 42) { fillRound(CX - w / 2, y - h / 2 + 2, w, h, 15, 'rgba(0,0,0,0.2)'); fillRound(CX - w / 2, y - h / 2, w, h, 15, GOOD); fillCircle(CX, y, h * 0.4, '#fffdf4'); sign('check', CX, y, h * 0.27, GOOD); }  // seen it: a tap closes it
// a need or a store of something: a sign and a thick bar
export function meter(name, x, y, w, v, h = 18, col = v >= 50 ? GOOD : v >= 25 ? FAIR : BAD) {
  sign(name, x, y, h * 0.66);
  fillRound(x + 22, y - h / 2, w, h, h / 2, '#ddd5c3');
  if (v > 0) fillRound(x + 22, y - h / 2, Math.max(h, (w * Math.min(100, v)) / 100), h, h / 2, col);
}
// signs with a number each, in one centered row: [{ s: sign, t: text, c: color of the text, draw(x, y): instead of the sign }]
export function signRow(list, y, n = 1.7, r = 10) {
  const wide = list.map((q) => r * 2 + 5 + textW(q.t, n)), gap = 16; let x = CX - (wide.reduce((a, b) => a + b, 0) + gap * (list.length - 1)) / 2;
  list.forEach((q, i) => { if (q.draw) q.draw(x + r, y); else sign(q.s, x + r, y, r); text(q.t, x + r * 2 + 5, y - 4.25 * n, n, q.c || INK); x += wide[i] + gap; });
}
// how a fight will probably go: stars and a word
export const EASE = { easy: { word: 'EASY', stars: 3, col: GOOD }, fair: { word: 'FAIR', stars: 2, col: FAIR }, hard: { word: 'HARD', stars: 1, col: BAD } };
export function easeSign(ease, cx, y, w = 220, h = 48, n = 2.3) {
  const e = EASE[ease], r = h * 0.27;
  fillRound(cx - w / 2, y, w, h, h / 2, e.col);
  for (let i = 0; i < 3; i++) sign('star', cx - w / 2 + h * 0.5 + i * r * 2.3, y + h / 2 + 1, r, i < e.stars ? '#ffe27a' : 'rgba(0,0,0,0.22)', i >= e.stars);
  const x0 = cx - w / 2 + h * 0.5 + r * 6, x1 = cx + w / 2 - h * 0.2;
  text(e.word, (x0 + x1 - textW(e.word, n)) / 2, y + h / 2 - 4.25 * n, n, '#fff');
}

// a training badge (growth.js badgesOf): a gold medal with the stat's picture on its color
export const BADGE = { hp: ['HEALTHY', '#e0527e'], atk: ['STRONG', '#d8572a'], def: ['TOUGH', '#3f74c9'], spe: ['FAST', '#7a5cf0'] };
const ON_BADGE = {
  hp: (x, y, r) => SIGNS.heart(x, y + r * 0.08, r * 0.68, '#fff'),
  atk: (x, y, r) => { for (const k of [-0.42, 0, 0.42]) poly([[x + (k + 0.26) * r, y - r * 0.6], [x + (k + 0.1) * r, y + r * 0.1], [x + (k - 0.24) * r, y + r * 0.62], [x + (k - 0.06) * r, y - r * 0.05]], '#fff'); },
  def: (x, y, r) => poly([[x, y - r * 0.66], [x + r * 0.56, y - r * 0.44], [x + r * 0.48, y + r * 0.2], [x, y + r * 0.7], [x - r * 0.48, y + r * 0.2], [x - r * 0.56, y - r * 0.44]], '#fff'),
  spe: (x, y, r) => {  // a running shoe (the bolt is energy)
    const X = (a) => x + a * r, Y = (b) => y + b * r;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X(-0.3), Y(-0.52)); g.lineTo(X(0.08), Y(-0.52)); g.quadraticCurveTo(X(0.16), Y(-0.1), X(0.5), Y(0)); g.quadraticCurveTo(X(0.8), Y(0.08), X(0.76), Y(0.32));
    g.lineTo(X(-0.42), Y(0.32)); g.quadraticCurveTo(X(-0.3), Y(-0.1), X(-0.3), Y(-0.52)); g.fill();
    fillRound(X(-0.44), Y(0.38), r * 1.22, r * 0.16, r * 0.07, '#fff'); for (const [b, w] of [[-0.34, 0.26], [-0.04, 0.34], [0.26, 0.24]]) fillRound(X(-0.5 - w), Y(b), r * w, r * 0.11, r * 0.05, '#fff');
    line(X(0.02), Y(-0.12), X(0.2), Y(-0.24), BADGE.spe[1], r * 0.09); line(X(0.14), Y(0.03), X(0.32), Y(-0.1), BADGE.spe[1], r * 0.09);
  },
};
export function badge(stat, x, y, r) { fillCircle(x, y, r * 1.24, UI.UI_INK); fillCircle(x, y, r * 1.16, '#ffc93c'); fillCircle(x, y, r * 0.96, BADGE[stat][1]); ON_BADGE[stat](x, y, r); }
