// Draws the cafe (DESIGN.md §12): the room, the drinks, and making one close up (brew.js).
// Only drawing: what happens is in cafe.js, brew.js and main.js. The drinks and signs are pictures
// (icons.js); the rest is drawn in code.
import { g, pictureOf, W, CX, CY, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, line, text, textW, ctext } from './gfx.js';
import { ITEMS } from './items.js';
import { RECIPES } from './cafe.js';
import { STEPS, CUP } from './brew.js';
import { sign, signButton, GOOD } from './signs.js';
import { art, drinkArt } from './icons.js';
import { itemIcon } from './itemicon.js';
import { drawPopArt, drawPop, drawPopDone } from './cakepopui.js';
import { paintBig, hasBig } from './paint.js';

const INK = '#3a2a24', WOOD = '#a56d3f', WOOD_D = '#84532d', WOOD_L = '#c58c58', CREAM = '#fff6e4', GREY = '#6c6a72';
const hash = (x, y) => { const n = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return n - Math.floor(n); };
export const MACHINE = { x: 262, y: 96, w: 62, h: 56 }, BARISTA = { x: 200, y: 150 };

// ---- a drink from the side: (x, y) is the middle of its foot, s its size (1 = about 26 px high)
// (the stand-ins; the cup's color is also the one seen from above while making it)
const LOOK = {
  espresso: { cup: '#f0dcb8', small: true, top: '#7a4a26' }, latte: { cup: '#5f9a94', top: '#e9cfa6' }, cappuccino: { cup: '#b9512f', top: '#fffaf0', foam: true },
  mocha: { cup: '#34457f', top: '#a9743f', foam: true, dot: '#3f63c0' }, coldbrew: { glass: true, body: '#6b3d1f', dot: '#ffd34d' }, pecha: { cup: '#e88ca0', top: '#ffe0ea', foam: true, dot: '#ee6f9d' },
};
function steamOver(x, y, s, now) {
  g.save(); g.globalAlpha *= 0.6; g.strokeStyle = '#fff'; g.lineWidth = 1.4 * s;
  for (const q of [-3, 3]) { g.beginPath(); for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](x + (q + Math.sin(now / 350 + i * 0.9 + q) * 1.6) * s, y - i * 2.2 * s); g.stroke(); }
  g.restore();
}
export function drawDrink(id, x, y, s = 1, now = 0) {
  if (id.startsWith('pop_')) { drawPopArt(id, x, y, s); return; }
  const k = LOOK[id], p = (v) => v * s;
  if (drinkArt(id, x, y, s)) { if (now && !k.glass) steamOver(x, y - p(k.small ? 24 : 31), s, now); return; }
  g.save(); g.translate(x, y);
  if (k.glass) {
    fillRound(p(-8), p(-26), p(16), p(26), p(3), 'rgba(225,240,248,0.95)'); fillRound(p(-6.5), p(-20), p(13), p(18.5), p(2), k.body);
    fillRect(p(-5), p(-19), p(5), p(5), 'rgba(255,255,255,0.75)'); fillRect(p(0.5), p(-15), p(5), p(5), 'rgba(255,255,255,0.55)');
    line(p(2), p(-20), p(6), p(-33), '#e0574a', p(2)); fillCircle(p(-8), p(-26), p(4.5), k.dot); fillCircle(p(-8), p(-26), p(2.6), '#fff3b0');
    strokeRound(p(-8), p(-26), p(16), p(26), p(3), INK, Math.max(1, p(1.3)));
  } else {
    const w = k.small ? 8 : 11, h = k.small ? 12 : 17;
    fillEllipse(0, p(-1), p(w + 5), p(3), INK); fillEllipse(0, p(-1.8), p(w + 4), p(2.4), '#fff');
    strokeCircle(p(w + 1), p(-h * 0.6), p(h * 0.24), INK, p(3.6)); strokeCircle(p(w + 1), p(-h * 0.6), p(h * 0.24), k.cup, p(1.6));
    g.beginPath(); g.moveTo(p(-w), p(-h)); g.lineTo(p(w), p(-h)); g.quadraticCurveTo(p(w), p(-2), p(w * 0.5), p(-2)); g.lineTo(p(-w * 0.5), p(-2)); g.quadraticCurveTo(p(-w), p(-2), p(-w), p(-h)); g.closePath();
    g.fillStyle = k.cup; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1, p(1.3)); g.stroke();
    fillRect(p(-w + 2), p(-h + 3), p(2), p(h * 0.45), 'rgba(255,255,255,0.55)');
    if (k.foam) { for (const q of [-0.55, 0, 0.55]) fillCircle(p(w * q), p(-h - 1), p(w * 0.42), k.top); }
    fillEllipse(0, p(-h), p(w - 0.5), p(3), k.top); g.strokeStyle = INK; g.lineWidth = Math.max(0.8, p(0.8)); g.beginPath(); g.ellipse(0, p(-h), p(w), p(3.2), 0, 0, Math.PI); g.stroke();
    if (k.dot) for (const q of [-4, 1, 5]) fillCircle(p(q), p(-h - (k.foam ? 1.5 : 0)), p(1.5), k.dot);
    if (now) for (const q of [-3, 3]) { g.globalAlpha = 0.5; g.beginPath(); for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](p(q + Math.sin(now / 350 + i * 0.9 + q) * 1.6), p(-h - 5 - i * 2.4)); g.strokeStyle = '#fff'; g.lineWidth = p(1.3); g.stroke(); g.globalAlpha = 1; }
  }
  g.restore();
}
export function drawStars(n, x, y, r, of = 3) {
  for (let i = 0; i < of; i++) {
    const cx = x + (i - (of - 1) / 2) * r * 2.4;
    if (i < n && art('sign_star', cx, y, r * 2.3)) continue;
    g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath();
    g.fillStyle = i < n ? '#ffc93c' : '#d9d2c4'; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1, r / 7); g.stroke();
  }
}

// ---- the room
const period = (h) => (h >= 20 || h < 6 ? 'night' : h >= 18 ? 'evening' : h < 8 ? 'morning' : 'day');
const SKY = { night: ['#1d2550', '#2d3a70'], evening: ['#f0935a', '#f8c27a'], morning: ['#f7c6b0', '#cfe6f2'], day: ['#8fd0ee', '#cdeefa'] };
function windowAt(x, y, w, h, when) {
  fillRound(x - 5, y - 5, w + 10, h + 10, 5, WOOD_D); fillRect(x, y, w, h, SKY[when][0]); fillRect(x, y + h * 0.5, w, h * 0.5, SKY[when][1]);
  if (when === 'night') for (let i = 0; i < 7; i++) fillRect(x + hash(i, 1) * (w - 3), y + hash(i, 2) * h * 0.6, 2, 2, '#fff8d0'); else fillEllipse(x + w * 0.3, y + h * 0.3, 11, 4, 'rgba(255,255,255,0.85)');
  fillEllipse(x + w * 0.75, y + h, w * 0.38, h * 0.32, when === 'night' ? '#1c4038' : '#6cb070'); fillRect(x + w / 2 - 1.5, y, 3, h, WOOD_D); fillRect(x, y + h / 2 - 1.5, w, 3, WOOD_D);
  fillRound(x - 9, y + h + 3, w + 18, 6, 2, WOOD_L);
}
function plant(x, y, s = 1) {
  for (const [a, b, r] of [[-9, -24, 9], [9, -25, 9], [0, -33, 11], [-3, -22, 9], [7, -36, 6]]) fillCircle(x + a * s, y + b * s, r * s, '#3f8a56');
  for (const [a, b, r] of [[-10, -27, 5], [6, -30, 5], [-1, -38, 6]]) fillCircle(x + a * s, y + b * s, r * s, '#62b06d');
  fillRound(x - 9 * s, y - 17 * s, 18 * s, 17 * s, 3, '#c96f4a'); fillRect(x - 11 * s, y - 18 * s, 22 * s, 5 * s, '#dd8660');
}
const roomCache = {};
// lv: how far the cafe has come: 0 coffee, 1 the station, 2 and 3 with more flavours
function room(when, lv = 0) {
  const key = lv ? when + lv : when; if (roomCache[key]) return roomCache[key];
  const c = pictureOf(0, 0, W, W, (q) => {  // all that never moves
  const R = (x, y, w, h, col) => { q.fillStyle = col; q.fillRect(x, y, w, h); };
  R(0, 0, W, 172, '#ecd3ad'); for (let x = 0; x < W; x += 24) R(x, 0, 12, 172, '#f1dcbb');
  R(0, 118, W, 54, '#b98457'); for (let x = 0; x < W; x += 20) R(x, 121, 2, 48, '#a06d42'); R(0, 116, W, 5, '#d2a071'); R(0, 168, W, 5, '#7d4f2c');
  for (let y = 173, r = 0; y < W; y += 21, r++) for (let x = -(r % 3) * 40; x < W; x += 118) { R(x, y, 118, 21, ['#d5a672', '#cd9c67', '#dbae7c'][Math.floor(hash(x, y) * 3)]); R(x, y, 118, 1.5, '#b98853'); R(x, y, 1.5, 21, '#b98853'); if (hash(y, x) > 0.5) R(x + 20 + hash(x, y) * 60, y + 9, 22, 1.5, '#c09059'); }
  windowAt(116, 82, 36, 34, when); windowAt(352, 84, 40, 36, when);
  // the door the customers use, with its bell and mat
  fillRound(50, 90, 50, 84, 6, WOOD_D); fillRound(55, 95, 40, 79, 4, '#5f9a86'); fillRect(62, 103, 26, 28, SKY[when][1]); fillRect(74, 103, 2, 28, '#4c7f6e'); fillCircle(88, 140, 3, '#ffd34d');
  fillRound(48, 176, 58, 15, 4, '#8d4a3c'); fillRound(52, 179, 50, 9, 3, '#b0604c');
  // a shelf with jars over the counter, and the board
  fillRect(166, 104, 84, 5, WOOD_D); for (const [i, col] of ['#7a4a26', '#e9cfa6', '#5b7fd0', '#f2a0bd', '#ffd34d'].entries()) { fillRound(170 + i * 16, 88, 12, 16, 3, 'rgba(255,255,255,0.75)'); fillRect(172 + i * 16, 94, 8, 9, col); fillRect(171 + i * 16, 86, 10, 3, WOOD); }
  // a rug in the middle
  fillEllipse(CX, 262, 74, 26, '#a94f45'); fillEllipse(CX, 262, 66, 21, '#cf7a5f'); fillEllipse(CX, 262, 50, 14, '#dd9777');
  if (lv) cozy(lv);
  plant(412, 214, 1.05); plant(60, 326, 1.1); plant(404, 330, 1.1);
  });
  return (roomCache[key] = c);
}
const put = (c, x, y, w, h) => { const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(c, x, y, w, h); g.imageSmoothingEnabled = s; };
export function drawRoom(now, hour, lv) { put(room(period(hour), lv), 0, 0, W, W); }
// small things on the wall: a chalk board, then warm lights
function cozy(lv) {
  fillRound(286, 54, 56, 38, 4, WOOD_D); fillRound(289, 57, 50, 32, 3, '#3d4a43'); drawPopArt('pop_chocolate', 302, 87, 0.8); for (const [y, w] of [[64, 18], [71, 14], [78, 18]]) fillRound(316, y, w, 2.6, 1, '#e9e2cf');
  if (lv > 1) for (const [a, b] of [[46, 180], [346, 424]]) { let px = a, py = 62; for (let i = 1; i <= 16; i++) { const x = a + ((b - a) * i) / 16, y = 62 + 15 * Math.sin((i / 16) * Math.PI); line(px, py, x, y, '#6b4a30', 1.6); px = x; py = y; } for (let i = 0; i < 6; i++) { const k = (i + 0.5) / 6, x = a + (b - a) * k, y = 66 + 15 * Math.sin(k * Math.PI); fillCircle(x, y + 2, 8, 'rgba(255,214,120,0.35)'); fillCircle(x, y + 2, 4.2, '#ffd873'); fillCircle(x - 1, y + 1, 1.5, '#fff6d8'); } }
}
// the counter's front is a glass case: every flavour one can make has its place in it
export function drawForSale(price, lock, coin) {  // not bought yet: a sign on the counter
  fillRound(166, 154, 134, 36, 9, INK); fillRound(169, 157, 128, 30, 7, CREAM); drawPopArt('pop_chocolate', 186, 185, 0.88); lock(212, 172, 1); coin(238, 172, 24); ctext(String(price), 162.5, 2.3, INK, 272);
}
export function drawCase(have) {
  if (hasBig('case-empty') && hasBig('case-glass')) {
    paintBig(g, 'case-empty', 130, 152, 206, 40); ['chocolate', 'strawberry', 'vanilla'].forEach((f, i) => { if (have.includes(f)) for (let k = 0; k < 4; k++) drawPopArt(`pop_${f}`, 145 + i * 65.4 + k * 15, 185, 0.8); });
    paintBig(g, 'case-glass', 130, 152, 206, 40); return;
  }
  fillRound(130, 152, 206, 40, 5, WOOD_D); fillRound(132, 153, 202, 37, 4, WOOD_L); fillRect(136, 157, 194, 29, '#fff0d6'); fillRect(136, 181, 194, 5, '#d9a86f');
  ['chocolate', 'strawberry', 'vanilla'].forEach((f, i) => { for (let k = 0; k < 4; k++) { const x = 144.5 + (i * 4 + k) * 16.1; if (have.includes(f)) drawPopArt(`pop_${f}`, x, 183, 0.8); else fillEllipse(x, 180, 5, 1.6, '#d9b7a4'); } if (i) fillRect(136 + i * 64.6, 157, 3, 29, WOOD_L); });
  for (const x of [160, 226, 292]) { g.globalAlpha = 0.4; g.beginPath(); g.moveTo(x, 157); g.lineTo(x + 9, 157); g.lineTo(x - 5, 180); g.lineTo(x - 14, 180); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1; }
}
// the counter hides the feet of whoever stands behind it
const BAR = [124, 90, 220, 112];
let bar = null;
export function drawCounter(now, busy) {
  put(bar ||= pictureOf(...BAR, counter), ...BAR);
  const { x, y } = MACHINE;
  if (busy) for (let i = 0; i < 3; i++) { const k = (now / 1300 + i / 3) % 1; g.globalAlpha = 0.6 * (1 - k); fillCircle(x + 20 + i * 10 + Math.sin(now / 300 + i) * 2, y - 4 - k * 20, 3 + k * 4, '#fff'); g.globalAlpha = 1; }
}
function counter() {
  fillEllipse(CX, 192, 104, 7, 'rgba(60,30,15,0.25)');
  fillRound(134, 150, 198, 40, 5, WOOD_D); fillRect(138, 156, 190, 30, WOOD); for (let x = 142; x < 326; x += 23) { fillRound(x, 160, 18, 23, 2, WOOD_D); fillRound(x + 2, 162, 14, 19, 2, WOOD_L); }
  fillRound(128, 142, 210, 12, 4, '#efe2cf'); fillRect(130, 151, 206, 3, '#cbb698');
  const m = MACHINE, x = m.x, y = m.y;  // the espresso machine
  fillRound(x, y + 6, m.w, 44, 5, '#9aa2b2'); fillRound(x, y, m.w, 20, 6, '#d6493c'); fillRound(x + 3, y + 2, m.w - 6, 5, 2, '#f08a78');
  fillRect(x + 8, y + 24, m.w - 16, 22, '#4a4f5e'); fillRect(x + 6, y + 44, m.w - 12, 4, '#dfe4ec'); fillRound(x + 14, y + 22, 12, 6, 2, '#dfe4ec'); fillRound(x + 36, y + 22, 12, 6, 2, '#dfe4ec');
  fillCircle(x + 12, y + 13, 3, '#fff3b0'); fillCircle(x + 22, y + 13, 3, '#8fe08f'); fillRound(x + 40, y + 9, 14, 7, 2, '#fff');
  fillRound(x + 15, y + 36, 10, 8, 2, '#fff'); fillRound(x + 37, y + 36, 10, 8, 2, '#fff');
  fillRound(140, 128, 16, 14, 2, '#f7cf9a'); fillCircle(145, 128, 5, '#d9924a'); fillCircle(152, 127, 5, '#c97f3a');  // something baked
}
export function drawTable(t, cup, now) {
  fillEllipse(t.x, t.y + 17, 24, 6, 'rgba(60,30,15,0.25)'); fillRect(t.x - 4, t.y, 8, 17, WOOD_D); fillEllipse(t.x, t.y + 16, 15, 4, WOOD_D);
  fillEllipse(t.x, t.y + 3, 38, 15, WOOD_D); fillEllipse(t.x, t.y, 38, 15, WOOD_L); fillEllipse(t.x, t.y - 1, 33, 12, '#d6a16d');
  if (cup) drawDrink(cup, t.x, t.y + 5, 1.05, now); else { fillRound(t.x - 4, t.y - 9, 8, 10, 2, '#fff'); fillCircle(t.x, t.y - 12, 4, '#ee6f9d'); fillCircle(t.x, t.y - 12, 1.6, '#ffd34d'); }
}
// light: dark and warm in the evening, with lamps over the tables and the counter
export function drawCafeLight(hour, lamps) {
  const when = period(hour);
  if (when === 'day' || when === 'morning') return;
  g.fillStyle = when === 'night' ? 'rgba(40,18,40,0.42)' : 'rgba(90,35,20,0.2)'; g.fillRect(0, 0, W, W);
  g.save(); g.globalCompositeOperation = 'soft-light';
  for (const [x, y, r] of lamps) { const q = g.createRadialGradient(x, y, 6, x, y, r); q.addColorStop(0, 'rgba(255,225,150,0.95)'); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.restore();
}
// what a customer would like: a bubble over its head
export function drawWish(id, x, y, now) {
  y = Math.round(Math.max(76, y) + Math.sin(now / 420) * 1.5); x = Math.round(x);  // whole pixels: most frames it is where it was, and the device needn't paint it again
  fillRound(x - 23, y - 46, 46, 44, 13, '#fff'); strokeRound(x - 23, y - 46, 46, 44, 13, INK, 1.8); fillTri(x - 6, y - 3.5, x + 6, y - 3.5, x, y + 6, '#fff'); line(x - 6, y - 2.5, x, y + 6, INK, 1.6); line(x + 6, y - 2.5, x, y + 6, INK, 1.6);
  drawDrink(id, x - 1, y - 11, RECIPES[id].milk || RECIPES[id].berry ? 1.05 : 1.3);
}

// ---- close up: making it
export const STOP = { x: CX - 70, y: 400, w: 140, h: 48 };
function bench() {
  fillRect(0, 0, W, W, '#f1dcbb'); for (let x = 0; x < W; x += 48) fillRect(x, 0, 24, W, '#ecd3ad');
  fillRect(0, 338, W, W, WOOD); fillRect(0, 332, W, 8, '#efe2cf'); for (let y = 356; y < W; y += 22) fillRect(0, y, W, 2, WOOD_D);
}
function gauge(x, y, h, v, zone, col) {  // how full, and where to let go
  fillRound(x - 15, y - 4, 30, h + 8, 12, INK); fillRound(x - 11, y, 22, h, 9, '#fff');
  fillRect(x - 11, y + h * (1 - zone[1]), 22, h * (zone[1] - zone[0]), '#7ed68a');
  const t = h * v; if (t > 2) fillRound(x - 6, y + h - t, 12, t, Math.min(6, t / 2), col);
  const z = y + h * (1 - (zone[0] + zone[1]) / 2); fillTri(x - 30, z - 8, x - 30, z + 8, x - 17, z, '#2f9a55');
}
const hint = (s) => { const n = Math.min(1.9, (1.9 * 300) / textW(s, 1.9)), w = textW(s, n) + 30; fillRound(CX - w / 2, 362, w, 33, 16, 'rgba(255,255,255,0.92)'); ctext(s, 378.5 - 4.25 * n, n, INK); };
function hand(x, y) { g.globalAlpha = 0.85; fillCircle(x, y, 15, 'rgba(255,255,255,0.9)'); strokeCircle(x, y, 15, INK, 2.5); fillCircle(x, y, 6, '#e8912d'); g.globalAlpha = 1; }
const WORLD = { espresso: '#4a2a16', milk: '#fff8ec' };

function grinder(b, now) {
  const x = CUP.x, y = CUP.y, a = b.finger ? Math.atan2(b.finger.y - y, b.finger.x - x) : b.grind ? b.angle % (Math.PI * 2) : (now / 700) % (Math.PI * 2);
  fillRound(x - 62, y + 40, 124, 98, 12, WOOD_D); fillRound(x - 56, y + 46, 112, 86, 9, WOOD); fillRound(x - 34, y + 84, 68, 38, 5, WOOD_D); fillRound(x - 30, y + 88, 60, 30, 4, WOOD_L); fillCircle(x, y + 103, 6, '#ffd34d');
  fillEllipse(x, y + 6, 88, 80, INK); fillEllipse(x, y + 4, 84, 76, '#c9ced9'); fillEllipse(x, y + 4, 72, 65, '#3a2a24');
  for (let i = 0; i < 46; i++) { if (i / 46 < b.grind * 0.9) continue; const r = Math.sqrt(hash(i, 3)) * 60, q = hash(i, 5) * 6.28 + b.angle * 0.2, u = x + Math.cos(q) * r, v = y + 4 + Math.sin(q) * r * 0.9; fillEllipse(u, v, 7, 5, i % 2 ? '#7a4a26' : '#8d5930'); line(u - 4, v, u + 4, v, '#4a2a16', 1.4); }
  const hx = x + Math.cos(a) * 92, hy = y + Math.sin(a) * 88; line(x, y, hx, hy, INK, 13); line(x, y, hx, hy, '#dfe4ec', 8); fillCircle(x, y, 13, INK); fillCircle(x, y, 9, '#9aa2b2'); fillCircle(hx, hy, 19, INK); fillCircle(hx, hy, 16, '#d6493c'); fillCircle(hx - 5, hy - 5, 5, '#f08a78');
  if (!b.finger) { g.strokeStyle = '#e8912d'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 120, a + 0.35, a + 1.4); g.stroke(); const e = a + 1.4, u = x + Math.cos(e) * 120, v = y + Math.sin(e) * 120, c = Math.cos(e), s = Math.sin(e); fillTri(u + c * 13, v + s * 13, u - c * 13, v - s * 13, u - s * 18, v + c * 18, '#e8912d'); }
}
function shot(b, now) {
  const x = 210;
  fillRound(x - 110, 104, 220, 62, 14, INK); fillRound(x - 106, 108, 212, 54, 11, '#d6493c'); fillRound(x - 98, 112, 196, 12, 5, '#f08a78'); fillCircle(x - 80, 143, 9, '#fff3b0'); fillCircle(x + 80, 143, 9, b.finger ? '#8fe08f' : '#fff');
  fillRound(x - 44, 160, 88, 26, 7, INK); fillRound(x - 40, 162, 80, 20, 5, '#c9ced9'); fillRound(x + 40, 166, 58, 14, 6, INK); fillRect(x - 24, 184, 10, 12, '#9aa2b2'); fillRect(x + 14, 184, 10, 12, '#9aa2b2');
  const top = 238, h = 88, level = top + h - 4 - b.shot * (h - 10);
  if (b.finger) for (const q of [-19, 19]) { line(x + q, 196, x + q * 0.8 + Math.sin(now / 60 + q) * 0.8, level, '#7a4a26', 5); line(x + q, 196, x + q * 0.8, level, '#b57a45', 2); }
  fillRound(x - 44, top, 88, h, 9, 'rgba(255,255,255,0.75)');
  if (b.shot > 0) { fillRound(x - 40, level, 80, top + h - 4 - level, 6, WORLD.espresso); fillRect(x - 40, level, 80, 6, '#c58a4c'); }
  const z = b.r.shot; g.setLineDash([6, 4]); for (const v of z) line(x - 44, top + h - 4 - v * (h - 10), x + 44, top + h - 4 - v * (h - 10), '#2f9a55', 2.5); g.setLineDash([]);
  strokeRound(x - 44, top, 88, h, 9, INK, 3); gauge(352, 166, 160, b.shot, z, '#7a4a26');
}
function steam(b, now) {
  const x = 208, y = b.finger ? Math.max(210, Math.min(262, b.finger.y)) : 236 + Math.sin(now / 330) * 16;
  fillRound(x - 90, 88, 150, 30, 10, INK); fillRound(x - 86, 91, 142, 24, 8, '#d6493c');
  line(x + 6, 112, x + 6, y + 30, INK, 12); line(x + 6, 112, x + 6, y + 30, '#dfe4ec', 7);
  g.beginPath(); g.moveTo(x - 56, y); g.lineTo(x + 50, y); g.lineTo(x + 62, y + 96); g.lineTo(x - 64, y + 96); g.closePath(); g.fillStyle = '#c9ced9'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
  fillTri(x - 56, y, x - 80, y - 9, x - 54, y + 24, '#c9ced9'); g.beginPath(); g.arc(x + 66, y + 48, 24, -1.5, 1.7); g.strokeStyle = INK; g.lineWidth = 12; g.stroke(); g.strokeStyle = '#9aa2b2'; g.lineWidth = 6; g.stroke();
  fillEllipse(x - 3, y, 53, 13, INK); fillEllipse(x - 3, y, 49, 10.5, '#fff8ec'); const n = Math.round(b.milk * 26);
  for (let i = 0; i < n; i++) fillCircle(x - 3 + (hash(i, 2) - 0.5) * 84, y - hash(i, 7) * 20 * b.milk, 4 + hash(i, 9) * 7, i % 3 ? '#fff' : '#f4ead8');
  fillRect(x - 40, y + 30, 8, 48, 'rgba(255,255,255,0.6)');
  for (let i = 0; i < 5; i++) { const k = (now / 1100 + i / 5) % 1; g.globalAlpha = (b.finger ? 0.7 : 0.35) * (1 - k); fillCircle(x + 6 + Math.sin(now / 260 + i * 2) * 14, y - 16 - k * 70, 6 + k * 13, '#fff'); g.globalAlpha = 1; }
  gauge(352, 166, 160, b.milk, b.r.milk, '#8cc4e4');
}
// the cup from above, with what was poured into it
export function drawArtCup(b, x, y, r) {
  const k = r / CUP.r, L = LOOK[b.recipe], milk = !!b.r.milk;
  fillEllipse(x, y + 8 * k, r * 1.42, r * 1.36, 'rgba(60,30,15,0.25)'); fillCircle(x, y, r * 1.36, INK); fillCircle(x, y, r * 1.33, '#fff'); strokeCircle(x, y, r * 1.18, '#e4ddd0', 3 * k);
  if (!L.glass) { fillRound(x + r * 0.95, y - 14 * k, r * 0.42, 28 * k, 9 * k, INK); fillRound(x + r * 0.95, y - 10 * k, r * 0.37, 20 * k, 7 * k, L.cup); }
  fillCircle(x, y, r * 1.06, INK); fillCircle(x, y, r * 1.02, L.glass ? '#dcecf4' : L.cup);
  const full = 0.55 + 0.35 * b.poured; fillCircle(x, y, r * 0.93, 'rgba(58,42,36,0.35)');
  fillCircle(x, y, r * (milk ? 0.9 : full), milk ? '#8d5930' : WORLD.espresso); strokeCircle(x, y, r * (milk ? 0.86 : full - 0.05), milk ? '#b57a45' : '#b57a45', 5 * k);
  g.save(); g.beginPath(); g.arc(x, y, r * 0.88, 0, Math.PI * 2); g.clip();
  const col = milk ? (L.top === '#a9743f' ? '#f3dfc4' : L.top) : '#7a4a26', w = (milk ? 26 : 12) * k;
  g.lineCap = g.lineJoin = 'round';
  for (const [c, q] of milk ? [['rgba(214,170,120,0.8)', w + 9 * k], [col, w], ['rgba(255,255,255,0.65)', w * 0.35]] : [[col, w]]) {
    g.strokeStyle = g.fillStyle = c; g.lineWidth = q; g.beginPath();
    b.art.forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](x + u * k, y + v * k)); g.stroke(); if (b.art[0]) { g.beginPath(); g.arc(x + b.art[0][0] * k, y + b.art[0][1] * k, q / 2, 0, 7); g.fill(); }
  }
  g.lineCap = g.lineJoin = 'miter';
  if (b.phase === 'done' && L.dot) for (let i = 0; i < 14; i++) { const a = i * 2.4, q = Math.sqrt(i / 14) * r * 0.75; fillCircle(x + Math.cos(a) * q, y + Math.sin(a) * q, 5 * k, L.dot); fillCircle(x + Math.cos(a) * q - 1.5 * k, y + Math.sin(a) * q - 1.5 * k, 1.8 * k, 'rgba(255,255,255,0.7)'); }
  if (b.phase === 'done' && L.glass) for (const [u, v] of [[-30, -22], [24, -34], [18, 26]]) { g.save(); g.translate(x + u * k, y + v * k); g.rotate(u); fillRound(-15 * k, -15 * k, 30 * k, 30 * k, 5 * k, 'rgba(235,248,255,0.7)'); g.restore(); }
  g.restore();
}
function pour(b, now) {
  drawArtCup(b, CUP.x, CUP.y, CUP.r);
  const f = b.finger, x = f ? f.x : CUP.x + Math.cos(now / 520) * 34, y = f ? f.y : CUP.y + Math.sin(now / 520) * 26, milk = !!b.r.milk;
  if (f) { line(x, y - 34, x + Math.sin(now / 50), y, milk ? '#fff8ec' : WORLD.espresso, 9); fillCircle(x, y, 9 + Math.sin(now / 70) * 2, milk ? '#fff' : '#7a4a26'); }
  g.save(); g.translate(x + 26, y - 52); g.rotate(f ? -0.55 : -0.15); g.globalAlpha = f ? 1 : 0.75; fillRound(-26, -30, 54, 58, 9, INK); fillRound(-22, -26, 46, 50, 7, milk ? '#c9ced9' : '#8a93a5'); fillRect(-16, -18, 6, 34, 'rgba(255,255,255,0.6)'); fillTri(-26, 6, -40, 22, -20, 24, milk ? '#c9ced9' : '#8a93a5'); g.restore(); g.globalAlpha = 1;
  fillRound(CX - 80, 354, 160, 12, 6, INK); fillRound(CX - 77, 357, 154, 6, 3, '#fff'); if (b.poured > 0.03) fillRound(CX - 77, 357, 154 * b.poured, 6, 3, milk ? '#e0a868' : '#7a4a26');
}
export function drawBrew(b, now) {
  if (b.pop) { drawPop(b, now); signButton(STOP, 'cross', 'STOP', CREAM, INK, 2.1); return; }
  bench();
  if (b.phase === 'grind') { grinder(b, now); hint('TURN THE HANDLE'); }
  else if (b.phase === 'shot') { shot(b, now); hint(b.finger ? 'LET GO IN THE GREEN' : 'HOLD ANYWHERE TO BREW'); }
  else if (b.phase === 'milk') { steam(b, now); hint(b.finger ? 'LET GO IN THE GREEN' : 'RUB UP AND DOWN'); }
  else if (b.phase === 'pour') { pour(b, now); hint(b.finger ? (b.r.milk ? 'DRAW SOMETHING!' : 'STAY OVER THE CUP') : 'HOLD AND POUR'); }
  fillRound(CX - 104, 24, 208, 52, 18, 'rgba(255,255,255,0.94)'); ctext(STEPS[b.phase], 32, 2, INK);
  b.steps.forEach((s, i) => { const x = CX + (i - (b.steps.length - 1) / 2) * 24, done = b.steps.indexOf(b.phase) > i; fillCircle(x, 63, 6, done ? '#3fae62' : s === b.phase ? '#e8912d' : '#d9d2c4'); });
  if (b.said && now - b.saidAt < 1100) { const k = (now - b.saidAt) / 1100; g.globalAlpha = 1 - k * k; const s = b.said; fillRound(CX - 84, 82 - k * 6, 168, 36, 18, s === 'PERFECT!' ? '#3fae62' : s === 'GOOD' ? '#e8912d' : '#8a93a5'); ctext(s, 91 - k * 6, 2.2, '#fff'); g.globalAlpha = 1; }
  if (!b.finger && b.phase === 'shot') hand(210, 280 + Math.sin(now / 260) * 5);
  if (!b.finger && b.phase === 'milk') hand(178, 290 + Math.sin(now / 330) * 26);
  signButton(STOP, 'cross', 'STOP', CREAM, INK, 2.1);
}

// ---- the cards
export const CARD = (i) => ({ x: 68 + (i % 3) * 112, y: 104 + Math.floor(i / 3) * 140, w: 106, h: 132 });
export const BACK = { x: CX - 73, y: 388, w: 146, h: 48 };
export const panel = () => { fillRect(0, 0, W, W, '#8a5a38'); for (let y = 0; y < W; y += 26) fillRect(0, y, W, 2, '#7a4d2e'); };
export function backButton(label) { signButton(BACK, label === 'BACK' ? 'back' : 'check', label, label === 'BACK' ? '#e4dccb' : GOOD, label === 'BACK' ? INK : '#fff', 2.1); }
// a drink to choose: its picture, how well it was made, its berry. o: { known, off: why it can't be made, stars, want: a guest asked for it, fav: a heart }
export function drawCard(id, i, o) {
  const r = CARD(i), berry = RECIPES[id].berry, cx = r.x + r.w / 2;
  fillRound(r.x, r.y + 3, r.w, r.h, 18, 'rgba(0,0,0,0.25)'); fillRound(r.x, r.y, r.w, r.h, 18, o.known && !o.off ? CREAM : '#d9cbb5');
  if (o.want || o.fav) strokeRound(r.x - 1, r.y - 1, r.w + 2, r.h + 2, 18, '#ffc93c', 6);
  if (!o.known) { ctext('?', r.y + 24, 5, '#8f7c62', cx); itemIcon(berry, cx - 19, r.y + 80, 2.6); return; }
  g.globalAlpha = o.off ? 0.45 : 1; drawDrink(id, cx - 3, r.y + 80, 2.2); if (berry) itemIcon(berry, r.x + 6, r.y + 6, 1.8); g.globalAlpha = 1;
  drawStars(o.stars, cx, r.y + 110, 11); if (o.fav) sign('heart', r.x + r.w - 12, r.y + 12, 14);
}
export function drawDone(b, now, title, lines, isNew) {
  if (b.pop) { drawPopDone(b, now); fillRound(CX - 124, 36, 248, 44, 20, 'rgba(255,255,255,0.95)'); ctext(title, 48, Math.min(2.2, 220 / textW(title, 1)), INK); return; }
  bench(); const k = Math.min(1, (now - b.t0) / 300);
  drawArtCup(b, CX, 222, 74 * (0.7 + 0.3 * k));
  if (isNew) for (let i = 0; i < 10; i++) { const a = i * 0.63 + now / 1500, r = 128 + Math.sin(now / 300 + i) * 8; fillRect(CX + Math.cos(a) * r - 6, 222 + Math.sin(a) * r * 0.9 - 1.5, 12, 3, '#ffc93c'); fillRect(CX + Math.cos(a) * r - 1.5, 222 + Math.sin(a) * r * 0.9 - 6, 3, 12, '#ffc93c'); }
  fillRound(CX - 136, 32, 272, 68, 20, 'rgba(255,255,255,0.95)'); ctext(title, 43, Math.min(2, 220 / textW(title, 1)), INK); lines.forEach((s, i) => ctext(s, 74 + i * 18, Math.min(1.9, 250 / textW(s, 1)), isNew ? '#c2701a' : GREY));
  drawStars(b.stars(), CX, 356, 15 * k);
}
