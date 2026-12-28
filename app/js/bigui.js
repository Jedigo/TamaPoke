// Large things to look at and tap (DESIGN.md §13): buttons with a picture, tiles, page arrows and
// cards on top of a screen. No word under 1.9 (16 px); what is tapped is about 7 mm on the device.
import { g, W, CX, fillRect, fillRound, strokeRound, fillCircle, fillTri, text, textW, ctext, drawBall } from './gfx.js';
import { UI } from './data.js';
import { sign, GOOD, BAD } from './signs.js';
import { art } from './icons.js';
import { ITEMS } from './items.js';
import { itemIcon } from './itemicon.js';

export const CREAM = '#e4dccb', BLUE = '#6f7cb8', LEAF = '#3f8a5a', PAPER = '#fffdf6';
const DISC = '#fffdf4', APPS = { battle: 'app_battle', explore: 'app_explore', pasture: 'app_pasture', bag: 'app_bag' };
const fitN = (s, n, w) => Math.min(n, (n * w) / textW(s, n));
// a Poke Ball that stands open: somebody is let go
function openBall(x, y, r) {
  fillCircle(x, y + r * 0.2, r * 0.98, UI.UI_INK); fillCircle(x, y + r * 0.2, r * 0.86, '#fff'); fillRect(x - r, y - r, r * 2, r * 1.25, DISC); fillRound(x - r * 0.98, y + r * 0.16, r * 1.96, r * 0.2, 2, UI.UI_INK);
  g.save(); g.translate(x - r * 0.9, y + r * 0.1); g.rotate(-0.75); g.beginPath(); g.arc(r * 0.92, 0, r * 0.95, Math.PI, 0); g.closePath(); g.fillStyle = '#e0433a'; g.fill(); g.strokeStyle = UI.UI_INK; g.lineWidth = r * 0.16; g.stroke(); g.restore();
  sign('star', x + r * 0.72, y - r * 0.4, r * 0.36, '#ffe27a', true);
}
export function icon(k, x, y, r, c = '#fff') {
  if (k === 'yes' || k === 'no') { fillCircle(x, y, r * 1.15, DISC); sign(k === 'yes' ? 'check' : 'cross', x, y, r * 0.8, k === 'yes' ? GOOD : BAD); }
  else if (ITEMS[k]) { fillCircle(x, y, r * 1.15, DISC); itemIcon(k, x - r * 0.75, y - r * 0.75, r / 8); }
  else if (k === 'pokeball') { fillCircle(x, y, r * 1.15, DISC); drawBall(x, y, 0, r / 7); }
  else if (k === 'openball') { fillCircle(x, y, r * 1.2, DISC); openBall(x, y + r * 0.05, r * 0.78); }
  else if (k === 'swap') for (const d of [-1, 1]) { const yy = y + d * r * 0.42; fillRect(x - r * 0.8, yy - r * 0.13, r * 1.6, r * 0.26, c); fillTri(x - d * r, yy, x - d * r * 0.35, yy - r * 0.45, x - d * r * 0.35, yy + r * 0.45, c); }
  else if (k === 'coin') art('sign_coin', x, y, r * 2);
  else if (k === 'home') { fillCircle(x, y, r * 1.1, '#fff'); sign('home', x, y, r * 0.7, c === '#fff' ? GOOD : c); }
  else if (APPS[k]) art(APPS[k], x, y, r * 2.4);
  else sign(k, x, y, r, c);
}
// b: where; k: its picture ('' none); s: its word ('' none)
export function big(b, k, s, col, ink = '#fff', n = 2.3) {
  fillRound(b.x, b.y + 3, b.w, b.h, 18, 'rgba(0,0,0,0.2)'); fillRound(b.x, b.y, b.w, b.h, 18, col);
  const r = Math.min(20, b.h * 0.3), y = b.y + b.h / 2;
  if (!s) { if (k) icon(k, b.x + b.w / 2, y, r * 1.15, ink); return; }
  const a = k ? r * 2 + 9 : 0, f = fitN(s, n, b.w - a - 20), x = b.x + (b.w - textW(s, f) - a) / 2;
  if (k) icon(k, x + r, y, r, ink);
  text(s, x + a, y - 4.25 * f, f, ink);
}
export function tile(b, col = UI.UI_TRACK, lw = 2, back = '#fff') { fillRound(b.x, b.y, b.w, b.h, 20, back); strokeRound(b.x, b.y, b.w, b.h, 20, col, lw); }
// a page arrow: b is its middle { x, y }, d -1 or 1
export const ARROW_R = 26;
export function arrow(b, d, on, back = '#fff') { fillCircle(b.x, b.y + 2, ARROW_R, 'rgba(0,0,0,0.2)'); fillCircle(b.x, b.y, ARROW_R, on ? back : '#d8d2c4'); fillTri(b.x + d * 13, b.y, b.x - d * 8, b.y - 13, b.x - d * 8, b.y + 13, on ? UI.UI_INK : '#a9a294'); }
export const onArrow = (b, x, y) => Math.hypot(x - b.x, y - b.y) <= ARROW_R + 8;
export function popup(y, h, w = 330, col = UI.UI_INK, lw = 2.5) { fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)'); fillRound(CX - w / 2, y, w, h, 26, PAPER); strokeRound(CX - w / 2, y, w, h, 26, col, lw); }
export const title = (s, y, n = 2.5, col = UI.UI_INK, w = 300) => ctext(s, y, fitN(s, n, w), col);
// how many, in a corner
export function countDot(n, x, y, r = 17) { fillCircle(x, y, r, GOOD); ctext(String(n), y - r * 0.6, r / 8, '#fff', x); }
