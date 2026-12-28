// Draws cake pops and making one (cakepop.js). Temporary art, in the cafe's colours.
import { g, W, CX, fillRect, fillRound, strokeRound, fillCircle, fillEllipse, fillTri, line, ctext, textW } from './gfx.js';
import { BALL, FLAVORS, PICK, READY, popId } from './cakepop.js';
import { signButton, sign, GOOD } from './signs.js';

const INK = '#3a2a24', LOOK = { chocolate: ['#7a4a2a', '#5a3218', '#9a6238'], strawberry: ['#f0a0b4', '#ee7fa0', '#ffc4d4'], vanilla: ['#f2dca0', '#fff4dc', '#fffdf4'] };  // cake, frosting, its shine
const SPRINKLE = ['#ffd34d', '#5fb4f0', '#6fd080', '#ff7a8a', '#b48cff', '#fff'];
const of = (id) => LOOK[id.slice(4)] || LOOK.vanilla;
function sprinkles(dots, x, y, r) { dots.forEach(([u, v], i) => { g.save(); g.translate(x + u * r, y + v * r); g.rotate(i * 1.3); fillRound(-r * 0.1, -r * 0.045, r * 0.2, r * 0.09, r * 0.04, SPRINKLE[i % 6]); g.restore(); }); }
const SOME = [[-0.4, -0.3], [0.1, -0.55], [0.45, -0.15], [-0.1, 0], [-0.5, 0.25], [0.3, 0.35], [-0.05, 0.55]];
// standing on (x, y), like a drink: s 1 = about 30 high
export function drawPopArt(id, x, y, s) {
  const [, frost, shine] = of(id), r = 9.5 * s; line(x, y - r, x, y, '#f4ead2', 2.6 * s); fillEllipse(x, y, 6 * s, 1.8 * s, 'rgba(60,30,15,0.3)');
  fillCircle(x, y - 19 * s, r + 1.2 * s, INK); fillCircle(x, y - 19 * s, r, frost); fillCircle(x - 3 * s, y - 22.5 * s, 2.6 * s, shine); sprinkles(SOME, x, y - 19 * s, r);
}
function hint(s) { const w = textW(s, 2.2) + 32; fillRound(CX - w / 2, 68, w, 34, 17, 'rgba(255,255,255,0.94)'); ctext(s, 76, 2.2, INK); }
function arrowDown(x, y, now) { const b = 5 * Math.sin(now / 200); fillTri(x - 16, y + b, x + 16, y + b, x, y + 22 + b, '#e8912d'); }
export function drawPop(b, now) {
  fillRect(0, 0, W, W, '#ffe9d6'); for (let x = 0; x < W; x += 48) fillRect(x, 0, 24, W, '#ffe1c8'); fillRect(0, 330, W, 136, '#d6a16d'); fillRect(0, 330, W, 6, '#b98457');
  const { x, y, r } = BALL, t = now - b.t0;
  if (b.phase === 'flavor') {
    FLAVORS.forEach((f, i) => { const q = PICK(i); fillRound(q.x, q.y + 4, q.w, q.h, 22, 'rgba(0,0,0,0.2)'); fillRound(q.x, q.y, q.w, q.h, 22, '#fffdf4'); strokeRound(q.x, q.y, q.w, q.h, 22, LOOK[f][1], 4); drawPopArt(popId(f), q.x + q.w / 2, q.y + 132, 4); });
  } else {
    const [cake, frost, shine] = of(b.recipe), sticky = b.phase === 'dip' || b.phase === 'deco' || b.phase === 'done';
    if (b.phase === 'roll') {  // crumbs come together to a ball
      const k = b.rolled; fillEllipse(x, y + r * 0.95, r, 13, 'rgba(60,30,15,0.2)');
      for (let i = 0; i < 26; i++) { const a = i * 2.4 + b.turn * 0.4, d = r * 1.25 * Math.sqrt((i + 0.5) / 26) * (1.3 - 0.75 * k); fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, r * (0.2 + 0.13 * k), i % 3 ? cake : shine); }
      if (k > 0.55) { g.save(); g.globalAlpha = (k - 0.55) / 0.45; fillCircle(x, y, r * 0.96, cake); g.restore(); for (let i = 0; i < 12; i++) { const a = i * 2.4 + b.turn, d = r * 0.12 * (i % 7); fillCircle(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, shine); } }
      if (!b.finger) { const a = now / 420; fillCircle(x + Math.cos(a) * 96, y + Math.sin(a) * 84, 15, '#fff'); fillCircle(x + Math.cos(a) * 96, y + Math.sin(a) * 84, 11, '#e8912d'); }
      hint('ROLL IT ROUND');
    } else if (b.phase === 'stick') {
      const k = b.stuck ? Math.min(1, (now - b.stuck) / 450) : 0, down = 1 - (1 - k) ** 3; line(x, y + r + 118 - 100 * down, x, y + r + 24 - 100 * down + 4, '#fff6e4', 14); fillCircle(x, y, r, cake);
      for (let i = 0; i < 12; i++) fillCircle(x + Math.cos(i * 2.4) * r * 0.12 * (i % 7), y + Math.sin(i * 2.4) * r * 0.12 * (i % 7), 3, shine); if (!b.stuck) { g.save(); g.translate(0, 0); arrowDown(x, 112, now); g.restore(); } hint('TAP: STICK IN');
    } else if (b.phase === 'dip') {
      const k = b.dip, lift = b.finger ? 0 : Math.sin(now / 300) * 4, by = 138 + k * 78 + lift; line(x, by - r - 54, x, by, '#fff6e4', 14);  // upside down, into the bowl
      fillCircle(x, by, r * 0.8, cake); g.save(); g.beginPath(); g.rect(0, by + r * 0.8 - r * 1.6 * k, W, W); g.clip(); fillCircle(x, by, r * 0.84, frost); g.restore();
      fillEllipse(x, 322, 128, 26, INK); fillEllipse(x, 318, 122, 24, frost); fillRound(x - 128, 318, 256, 66, 40, '#fff'); fillRound(x - 128, 318, 256, 20, 10, '#5f9a94'); if (!b.finger) arrowDown(x + 122, 208, now); hint(b.finger ? 'IN IT GOES...' : 'HOLD TO DIP');
    }
    if (sticky && b.phase !== 'dip') {
      line(x, y + r - 6, x, y + r + 66, '#fff6e4', 14); fillCircle(x, y, r + 4, INK); fillCircle(x, y, r, frost); fillEllipse(x - r * 0.35, y - r * 0.42, r * 0.24, r * 0.15, shine); sprinkles(b.dots, x, y, r * 0.92);
      if (b.phase === 'deco') { if (!b.dots.length) { hint('TAP ON IT!'); const a = Math.floor(now / 700) % 3; fillCircle(x + [-30, 24, 0][a], y + [-20, 6, 34][a], 12 + 4 * Math.sin(now / 110), 'rgba(255,255,255,0.7)'); } else signButton(READY, 'check', 'READY', GOOD, '#fff', 2.4); }
    }
  }
  if (b.phase === 'done') return;
  fillRound(CX - 74, 26, 148, 34, 17, 'rgba(255,255,255,0.94)'); b.steps.forEach((s, i) => { const q = CX + (i - 2) * 26, done = b.steps.indexOf(b.phase) > i; fillCircle(q, 43, 8, done ? '#3fae62' : s === b.phase ? '#e8912d' : '#d9d2c4'); });
  if (t < 0) sign('star', 0, 0, 1);
}
// it is ready: turning a little, with stars around
export function drawPopDone(b, now) {
  const k = Math.min(1, (now - b.t0) / 300); fillRect(0, 0, W, W, '#ffe9d6'); for (let x = 0; x < W; x += 48) fillRect(x, 0, 24, W, '#ffe1c8');
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + now / 1500; sign('star', CX + Math.cos(a) * 128, 212 + Math.sin(a) * 112, 9 + (i % 3) * 3); }
  const [, frost, shine] = of(b.recipe), r = 72 * (0.7 + 0.3 * k), y = 200 + Math.sin(now / 400) * 3; line(CX, y + r - 6, CX, y + r + 70, '#fff6e4', 13); fillCircle(CX, y, r + 4, INK); fillCircle(CX, y, r, frost); fillEllipse(CX - r * 0.35, y - r * 0.42, r * 0.24, r * 0.15, shine); sprinkles(b.dots, CX, y, r * 0.92);
  for (let i = 0; i < 3; i++) sign('star', CX + (i - 1) * 40, 362, 17, i < b.stars() ? '#ffc93c' : '#d9d2c4', i >= b.stars());
}
