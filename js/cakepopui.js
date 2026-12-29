// Draws the Cake Pop Station (cakepop.js): the button for one's own, what a customer asks for, the bakery with its
// recipe cards, and making a cake pop. Temporary art in the cafe's colours: DESIGN.md §19c lists what should be painted.
import { g, W, CX, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, line, ctext, textW, still, piece, CALM } from './gfx.js';
import { BALL, BOARD, STICK, DIP, POT, READY, FLAVORS, popId, flavorOf } from './cakepop.js';
import { sign, GOOD } from './signs.js';
import { big, popup } from './bigui.js';
import { art } from './icons.js';
import { paint, paintBig, hasBig, painted } from './paint.js';

const INK = '#3a2a24', PAPER = '#fff6e4', CREAM = '#e4dccb', PINK = '#ee7fa0', STICK_C = '#fff6e4', GOLD = '#ffc93c';
// cake, its light and dark crumbs, frosting, its shine and its shade
const LOOK = { chocolate: ['#8a5630', '#a8713f', '#6b3f20', '#5f361c', '#a06a42', '#472512'], strawberry: ['#f3b3c0', '#ffd3da', '#dd8fa1', '#f07f9f', '#ffc6d6', '#d65f84'], vanilla: ['#f0d592', '#fff0c4', '#d8b768', '#fff3d8', '#ffffff', '#e8d3a4'] };
const of = (id) => LOOK[flavorOf(id)] || LOOK.vanilla, SPRINKLE = ['#ffd34d', '#5fb4f0', '#6fd080', '#ff7a8a', '#b48cff', '#ffffff'];
const ease = (k) => 1 - (1 - Math.max(0, Math.min(1, k))) ** 3;
const fit = (s, n, w) => Math.min(n, (n * w) / textW(s, n));

// ---- what lies on it: [u, v, kind, when]. It falls the last bit
const DOT = ['yellow', 'blue', 'green', 'coral', 'purple', 'white'];
function topping(kind, i, x, y, r) {
  if (kind === 1 ? paint(g, 'top-star', x, y, r * 0.36) : kind === 2 ? paint(g, 'top-heart', x, y, r * 0.32) : paint(g, `top-sprinkle-${DOT[i % 6]}`, x, y, r * 0.27, { turn: i * 1.3 })) return;
  if (kind === 1) { sign('star', x, y, r * 0.17, INK, true); sign('star', x, y, r * 0.135, '#ffd34d', true); } else if (kind === 2) { fillCircle(x, y, r * 0.15, '#fff'); sign('heart', x, y, r * 0.11, '#ff5f7f'); }
  else { g.save(); g.translate(x, y); g.rotate(i * 1.3); fillRound(-r * 0.12, -r * 0.055, r * 0.24, r * 0.11, r * 0.05, SPRINKLE[i % 6]); g.restore(); }
}
function toppings(dots, x, y, r, now = Infinity) { dots.forEach(([u, v, kind = 0, at = 0], i) => { const k = Math.min(1, (now - at) / 190); topping(kind, i, x + u * r, y + v * r - (1 - k * k) * 46, r); }); }
const SOME = [[-0.4, -0.35], [0.1, -0.6], [0.5, -0.2], [-0.05, -0.1], [-0.55, 0.2], [0.35, 0.3], [-0.1, 0.45]];
// a coated ball: outline, shade below, shine
function coated(id, x, y, r, lw = 4) { if (paint(g, `frosted-${flavorOf(id)}`, x, y, 2 * (r + lw))) return; const [, , , frost, shine, shade] = of(id); fillCircle(x, y, r + lw, INK); fillCircle(x, y, r, shade); fillEllipse(x - r * 0.04, y - r * 0.07, r * 0.94, r * 0.91, frost); fillEllipse(x - r * 0.36, y - r * 0.44, r * 0.25, r * 0.15, shine); fillCircle(x - r * 0.62, y - r * 0.12, r * 0.07, shine); }
// painted it is always whole: its outer end is y1, or y0 when it is held upside down; the rest is behind the cake
function stick(x, y0, y1, w, up = false) { const d = 6.6 * (w + 5); if (paint(g, 'stick', x, up ? y0 + d / 2 : y1 - d / 2 + 3, d)) return; line(x, y0, x, y1, INK, w + 6); line(x, y0, x, y1 - 3, STICK_C, w); line(x + w * 0.24, y0, x + w * 0.24, y1 - 3, '#e2d2b0', w * 0.28); }
// standing on (x, y), like a drink: s 1 = about 30 high
export function drawPopArt(id, x, y, s) {
  if (painted()) { if (s > 1) fillEllipse(x, y, 6 * s, 1.8 * s, 'rgba(60,30,15,0.3)'); if (paint(g, `pop-${flavorOf(id)}`, x, y, 30.5 * s, { foot: true })) return; }
  const r = 9.5 * s; fillEllipse(x, y, 6 * s, 1.8 * s, 'rgba(60,30,15,0.3)'); line(x, y - r, x, y, INK, 4 * s); line(x, y - r, x, y - 0.8 * s, STICK_C, 2.4 * s);
  coated(id, x, y - 19 * s, r, 1.3 * s); toppings(SOME, x, y - 19 * s, r);
}
// the station on the counter, standing on (x, y): s 1 = 46 wide, 44 high. have: the flavours it can make
export function drawStation(x, y, s, have = FLAVORS) {
  const R = (a, b, w, h, r, c) => fillRound(x + a * s, y + b * s, w * s, h * s, r * s, c);
  if (paint(g, 'stand-empty', x, y, 49 * s, { foot: true })) { FLAVORS.forEach((f, i) => { if (have.includes(f)) drawPopArt(popId(f), x + (i - 1) * 12.4 * s, y - 14 * s, 0.58 * s); }); return; }
  R(-24, -45, 48, 45, 5, '#6b4327'); R(-22.5, -43.5, 45, 42, 4, '#fff0d6'); R(-22.5, -12, 45, 10.5, 3, '#c58c58'); R(-22.5, -14.5, 45, 4, 1.5, '#e2b480');  // back, tray
  for (let i = 0; i < 6; i++) { R(-24 + i * 8, -47, 8, 9, 1, i % 2 ? '#fff6e4' : '#b9512f'); fillCircle(x + (-20 + i * 8) * s, y - 38 * s, 4 * s, i % 2 ? '#fff6e4' : '#b9512f'); }  // awning
  FLAVORS.forEach((f, i) => { const px = x + (i - 1) * 13.5 * s, on = have.includes(f); if (on) drawPopArt(popId(f), px, y - 12.5 * s, 0.66 * s); else { line(px, y - 20 * s, px, y - 13 * s, '#d9c7ae', 1.6 * s); fillCircle(px, y - 25 * s, 5.6 * s, '#ead9c0'); } });
}

// ---- in the room
const coin = (x, y, d) => art('sign_coin', x, y, d);
export function lock(x, y, s) { g.beginPath(); g.arc(x, y - 5 * s, 5.5 * s, Math.PI, 0); g.strokeStyle = INK; g.lineWidth = 3.4 * s; g.stroke(); fillRound(x - 9 * s, y - 5 * s, 18 * s, 14 * s, 3 * s, INK); fillRound(x - 7.4 * s, y - 3.4 * s, 14.8 * s, 10.8 * s, 2 * s, GOLD); fillCircle(x, y + 1 * s, 2 * s, INK); }
function priceTag(n, x, y, k = 1, col = INK) { const s = String(n), w = textW(s, 2 * k) + 34 * k; fillRound(x - w / 2, y - 13 * k, w, 26 * k, 13 * k, col); coin(x - w / 2 + 14 * k, y, 20 * k); ctext(s, y - 8.5 * k, 2 * k, '#fff', x + 11 * k); }
// a bubble with what it would like; (x, y) is where it points
export function drawBubble(id, x, y, w, drink) {
  fillRound(x - w / 2 - 2.5, y - w - 10.5, w + 5, w + 1, w * 0.28, INK); fillTri(x - w * 0.17, y - 11, x + w * 0.17, y - 11, x, y + 2, INK);
  fillRound(x - w / 2, y - w - 8, w, w - 4, w * 0.25, '#fff'); fillTri(x - w * 0.12, y - 13, x + w * 0.12, y - 13, x, y - 3, '#fff'); inBubble(id, x, y - w / 2 - 10, w, drink);
}
function inBubble(id, x, y, w, drink) { const k = w / 60; if (id.startsWith('pop_')) drawPopArt(id, x, y + 25 * k, 1.7 * k); else drink(id, x - 1, y + 15 * k, 1.45 * k); }

// ---- something for one's own: a button with its face and a cup, then which one
export const MINE = { x: 151, y: 392, r: 34 };
export function drawMine(face, drink) { const b = MINE; fillCircle(b.x, b.y + 3, b.r, 'rgba(0,0,0,0.28)'); fillCircle(b.x, b.y, b.r, INK); fillCircle(b.x, b.y, b.r - 3, '#ffe9bf'); face(b.x - 21, b.y - 23, 0.95); fillCircle(b.x + 17, b.y + 19, 17, INK); fillCircle(b.x + 17, b.y + 19, 15, '#fff'); drink('latte', b.x + 16, b.y + 26, 0.78); }
export function drawMyList(list, drink) {  // list: [{ face, no: [why no drink, why no cake pop, or null: no station yet] }]
  sign('heart', CX, 50, 22);
  list.forEach((q, i) => {
    const r = WHO(i, list.length), tall = r.h > 100, off = q.no.every((e) => e !== ''), pop = q.no[1] !== null; fillRound(r.x, r.y + 3, r.w, r.h, 20, 'rgba(0,0,0,0.25)'); fillRound(r.x, r.y, r.w, r.h, 20, off ? '#cdbfa9' : PAPER);
    g.globalAlpha = off ? 0.5 : 1; q.face(r.x + (tall ? 17 : 8), r.y + (tall ? 12 : 22), tall ? 1.8 : 1.2);
    const x = tall ? r.x + (pop ? 32 : 52) : r.x + 80, y = tall ? r.y + 121 : r.y + (pop ? 40 : 58); g.globalAlpha = q.no[0] ? 0.25 : 1; drink('latte', x, y, 1); if (pop) { g.globalAlpha = q.no[1] ? 0.25 : 1; drawPopArt(popId('chocolate'), tall ? r.x + 74 : x + 1, tall ? r.y + 127 : r.y + 84, 1.05); } g.globalAlpha = 1;
  });
}
// ---- a customer's order, large: who, what, and one green button. Below: something else instead
export const ORDER = { make: { x: 113, y: 236, w: 240, h: 68 }, drinks: { x: 92, y: 314, w: 88, h: 60 }, bakery: { x: 189, y: 314, w: 88, h: 60 }, back: { x: 286, y: 314, w: 88, h: 60 } };
// o: { want, name, no: why it can't be made, own: the station is there, face(x, y, s), drink, berry(x, y) }
export function drawOrder(o, now) {
  popup(80, 306, 330, INK, 3); o.face(90, 102, 2.3);
  const x = 306, y = 92, w = 124; fillRound(x - w / 2 - 3, y - 3, w + 6, 116, 32, INK); fillTri(200, 160, 248, 134, 248, 168, INK); fillRound(x - w / 2, y, w, 110, 30, '#fff'); fillTri(206, 158, 250, 139, 250, 163, '#fff');
  inBubble(o.want, x, y + 53 + Math.round(Math.sin(now / 350) * 2), 104, o.drink); ctext(o.name, 212, fit(o.name, 2.2, 290), INK);
  const m = ORDER.make; big(m, '', o.no ? '' : 'MAKE IT', o.no ? '#cfc6b6' : GOOD, '#fff', 3); if (o.no) { o.berry(m.x + 60, m.y + 10); sign('cross', m.x + 150, m.y + 34, 20, '#d0483a'); }
  for (const k of ['drinks', 'bakery', 'back']) { const b = ORDER[k]; fillRound(b.x, b.y + 3, b.w, b.h, 18, 'rgba(0,0,0,0.2)'); fillRound(b.x, b.y, b.w, b.h, 18, CREAM); if (k === 'back') sign('back', b.x + 44, b.y + 30, 20, INK); }
  o.drink('latte', ORDER.drinks.x + 41, ORDER.drinks.y + 45, 1.45); drawPopArt(popId('chocolate'), ORDER.bakery.x + 42, ORDER.bakery.y + 55, 1.55); if (!o.own) lock(ORDER.bakery.x + 66, ORDER.bakery.y + 40, 1);
}
// for whom? customers (with what they asked for) and one's own. list: [{ guest, want, off, face, left }]
export const WHO = (i, n) => { const rows = Math.ceil(n / 3), tall = rows < 3, h = tall ? 136 : 94, y0 = tall ? 100 + (2 - rows) * 70 : 86, inRow = Math.min(3, n - Math.floor(i / 3) * 3); return { x: CX - inRow * 55 + (i % 3) * 110 + 2, y: y0 + Math.floor(i / 3) * (h + 6), w: 106, h }; };
export function drawWho(id, list, o) {
  fillCircle(CX, 50, 37, PAPER); inBubble(id, CX, 50, 60, o.drink);
  list.forEach((q, i) => {
    const r = WHO(i, list.length), tall = r.h > 100, hit = q.guest && q.want === id; fillRound(r.x, r.y + 3, r.w, r.h, 20, 'rgba(0,0,0,0.25)'); fillRound(r.x, r.y, r.w, r.h, 20, q.off ? '#cdbfa9' : q.guest ? '#fff' : PAPER); if (hit) strokeRound(r.x, r.y, r.w, r.h, 20, GOLD, 6);
    g.globalAlpha = q.off ? 0.5 : 1;
    if (tall) { q.face(r.x + 21, r.y + 12, 1.6); if (q.guest) inBubble(q.want, r.x + 53, r.y + 104, 46, o.drink); else for (let k = 0; k < 2; k++) { g.globalAlpha = k < q.left ? 1 : 0.2; inBubble(id, r.x + 34 + k * 38, r.y + 104, 38, o.drink); } }
    else { q.face(r.x + 8, r.y + 22, 1.2); if (q.guest) inBubble(q.want, r.x + 81, r.y + 46, 46, o.drink); else for (let k = 0; k < 2; k++) { g.globalAlpha = k < q.left ? 1 : 0.2; inBubble(id, r.x + 82, r.y + 26 + k * 40, 32, o.drink); } }
    g.globalAlpha = 1;
  });
}
// one's own Pokemon: a drink or a cake pop?
export const TREAT = (i) => ({ x: CX - 146 + i * 150, y: 182, w: 142, h: 124 });
export const TREAT_BACK = { x: CX - 73, y: 318, w: 146, h: 56 };
export function drawTreat(o) {  // { face, drink, no: [why no drink, why no cake pop] }
  popup(80, 306, 330, INK, 3); o.face(CX - 38, 94, 1.9);
  for (const i of [0, 1]) { const r = TREAT(i); fillRound(r.x, r.y + 3, r.w, r.h, 24, 'rgba(0,0,0,0.2)'); fillRound(r.x, r.y, r.w, r.h, 24, o.no[i] ? '#d6cebf' : i ? '#ffd9e3' : '#ffe9bf'); g.globalAlpha = o.no[i] ? 0.4 : 1; if (i) drawPopArt(popId('chocolate'), r.x + 71, r.y + 115, 3.5); else o.drink('latte', r.x + 69, r.y + 94, 3); g.globalAlpha = 1; }
  big(TREAT_BACK, 'back', 'BACK', CREAM, INK);
}

// ---- the bakery
export const BUY = { x: 128, y: 310, w: 210, h: 66 };
export const FLAVOR = (i) => ({ x: 59 + i * 118, y: 128, w: 112, h: 190 });
export const CARD_BUY = { x: 118, y: 306, w: 230, h: 66 };
const stripes = () => { fillRect(0, 0, W, W, '#ffe9d6'); for (let x = 0; x < W; x += 48) fillRect(x, 0, 24, W, '#ffe1c8'); };
function savings(have, price, y) {  // how much of it is there already
  const w = 236, x = CX - w / 2 + 12, k = Math.min(1, have / price); fillRound(x - 3, y - 14, w + 6, 28, 14, INK); fillRound(x, y - 11, w, 22, 11, '#fff'); if (k > 0) fillRound(x, y - 11, Math.max(22, w * k), 22, 11, k >= 1 ? '#5fc07d' : GOLD); coin(x - 6, y, 40); ctext(`${Math.min(have, 99999)} / ${price}`, y - 8, 1.9, INK, x + w / 2 + 6);
}
function buyButton(b, price, ok) { fillRound(b.x, b.y + 4, b.w, b.h, 22, 'rgba(0,0,0,0.25)'); fillRound(b.x, b.y, b.w, b.h, 22, ok ? GOOD : '#bdb4a4'); const s = String(price), w = textW(s, 3.3) + 50, x = b.x + (b.w - w) / 2; coin(x + 20, b.y + b.h / 2, 42); ctext(s, b.y + b.h / 2 - 14, 3.3, '#fff', x + 50 + (w - 50) / 2); }
export function drawShop(o, now) {  // not bought yet. o: { money, price }
  stripes(); const ok = o.money >= o.price; ctext('CAKE POPS', 34, 3, INK); fillEllipse(CX, 246, 122, 15, 'rgba(60,30,15,0.2)');
  if (ok) for (let i = 0; i < 8; i++) { const a = i * 0.785 + now / 1700; sign('star', CX + Math.cos(a) * 142, 160 + Math.sin(a) * 92, 9); }
  drawStation(CX, 248, painted() ? 3.5 : 3.7); savings(o.money, o.price, 284); buyButton(BUY, o.price, ok); if (!ok) lock(BUY.x + BUY.w - 6, BUY.y + 8, 1.7);
}
export function drawBakery(o, now) {  // o: { has(flavour), stars(flavour), want, price(flavour), fresh, stars3(n, x, y, r) }
  stripes(); drawStation(CX, 112, 1.8, FLAVORS.filter(o.has));
  FLAVORS.forEach((f, i) => {
    const r = FLAVOR(i), id = popId(f), has = o.has(f), cx = r.x + r.w / 2; fillRound(r.x, r.y + 4, r.w, r.h, 24, 'rgba(0,0,0,0.22)'); fillRound(r.x, r.y, r.w, r.h, 24, has ? PAPER : '#e2d6c4'); strokeRound(r.x, r.y, r.w, r.h, 24, o.want === id ? GOLD : has ? of(id)[3] : '#b9ab96', o.want === id ? 8 : 4);
    if (has) { drawPopArt(id, cx, r.y + 142, 4.1); o.stars3(o.stars(f), cx, r.y + 165, 12); } else { g.globalAlpha = 0.55; drawPopArt(id, cx, r.y + 128, 3.4); g.globalAlpha = 1; lock(cx + 30, r.y + 104, 1.7); priceTag(o.price(f), cx, r.y + 160, 1.1); }
  });
}
export function drawRecipe(f, o) {  // one card, large. o: { money, price }
  stripes(); const id = popId(f), ok = o.money >= o.price; fillRound(103, 34, 260, 212, 26, INK); fillRound(106, 37, 254, 206, 24, '#fffdf4'); fillRound(106, 37, 254, 42, 20, of(id)[3]); fillRect(106, 62, 254, 17, of(id)[3]);
  ctext(f.toUpperCase(), 49, 2.4, f === 'vanilla' ? INK : '#fff'); drawPopArt(id, CX, 228, 4.3); savings(o.money, o.price, 274); buyButton(CARD_BUY, o.price, ok); if (!ok) lock(CARD_BUY.x + CARD_BUY.w - 6, CARD_BUY.y + 8, 1.7);
}
// it is theirs now. what: '' the station, or a flavour
export function drawBought(what, t, now) {
  stripes(); const k = ease(t / 500); for (let i = 0; i < 14; i++) { const a = i * 0.449 + now / 1500, d = (118 + (i % 3) * 26) * k; sign('star', CX + Math.cos(a) * d * 1.05, 206 + Math.sin(a) * d, 11 + (i % 3) * 5); }
  if (what) drawPopArt(popId(what), CX, 306, 6 * (0.4 + 0.6 * k)); else drawStation(CX, 288, 4.2 * (0.4 + 0.6 * k), ['chocolate']);
}

// ---- making it
function hand(x, y, down) {  // shows what to do: the finger's tip is at (x, y)
  const Y = y + (down ? 0 : -5); if (down) strokeCircle(x, y, 20, 'rgba(255,255,255,0.9)', 4);
  if (paint(g, 'hand', x + 4.5, Y + 29, 69)) return;
  fillRound(x - 10, Y - 5, 20, 48, 10, INK); fillRound(x - 17, Y + 24, 46, 38, 15, INK); fillRound(x - 24, Y + 28, 20, 20, 10, INK); fillRound(x - 7, Y - 2, 14, 42, 7, '#fff'); fillRound(x - 14, Y + 27, 40, 32, 12, '#fff'); fillRound(x - 21, Y + 31, 18, 14, 7, '#fff');
  for (const k of [8, 17]) line(x + k, Y + 28, x + k, Y + 38, '#cfc6b6', 2);
}
const WORD = { roll: 'ROLL', stick: 'STICK', dip: 'DIP', deco: 'DECORATE' };
function steps(b) {  // four pictures: where one is
  b.steps.forEach((s, i) => {
    const x = CX + (i - 1.5) * 46, at = b.steps.indexOf(b.phase), y = 40, on = i === at, r = on ? 21 : 17; fillCircle(x, y, r + 3, on ? '#e8912d' : i < at ? '#3fae62' : '#cfc0a8'); fillCircle(x, y, r, '#fff');
    if (i < at) { sign('check', x, y, 12, '#3fae62'); return; }
    const c = of(b.recipe); if (s === 'roll' && paint(g, `ball-${flavorOf(b.recipe)}-3`, x, y, r * 1.35)) return; if (s === 'deco' && painted()) { coated(b.recipe, x, y, r * 0.62, 1.5); toppings([[-0.4, -0.3], [0.35, 0], [-0.2, 0.45]], x, y, r * 0.95); return; } if (s === 'roll') fillCircle(x, y, r * 0.6, c[0]); else if (s === 'stick') { line(x, y, x, y + r * 0.8, '#c9b68e', 5); fillCircle(x, y - 3, r * 0.45, c[0]); } else if (s === 'dip') { fillCircle(x, y - 4, r * 0.36, c[0]); fillRound(x - r * 0.65, y, r * 1.3, r * 0.6, 6, '#5f9a94'); } else { fillCircle(x, y, r * 0.6, c[3]); toppings([[-0.4, -0.3], [0.35, 0], [-0.2, 0.45]], x, y, r * 0.62); }
  });
  const w = textW(WORD[b.phase], 2.2) + 30; fillRound(CX - w / 2, 68, w, 30, 15, 'rgba(255,255,255,0.96)'); ctext(WORD[b.phase], 74, 2.2, INK);
}
function table() { stripes(); fillRect(0, 344, W, 122, '#d6a16d'); fillRect(0, 340, W, 7, '#efe2cf'); for (let y = 368; y < W; y += 24) fillRect(0, y, W, 2, '#b98457'); }
// the cake: crumbs pressed together, rounder the more it is rolled; its crumbs turn with it
function cake(b, x, y, r, k, turn = 0) {
  if (paint(g, `ball-${flavorOf(b.recipe)}-${k < 0.45 ? 1 : k < 0.98 ? 2 : 3}`, x, y, 2 * r + 7, { turn: k < 0.98 ? turn : 0 })) return;
  const [c, light, dark] = of(b.recipe), rough = 1 - k, lobes = b.pts.filter((p) => p[2] > -0.4);
  if (rough > 0.03) for (const [u, v] of lobes) { const q = r * 0.34, d = r * (0.72 + 0.2 * rough); fillCircle(x + u * d, y + v * d, q + 3.5, INK); }
  fillCircle(x, y, r * (1 - 0.12 * rough) + 3.5, INK);
  if (rough > 0.03) for (const [u, v] of lobes) { const q = r * 0.34, d = r * (0.72 + 0.2 * rough); fillCircle(x + u * d, y + v * d, q, u + v > 0.5 ? dark : c); }
  const R = r * (1 - 0.12 * rough); fillCircle(x, y, R, dark); fillEllipse(x - R * 0.05, y - R * 0.08, R * 0.93, R * 0.9, c);
  b.pts.forEach((p, i) => { if (p[2] > 0.15) fillCircle(x + p[0] * R * 0.88, y + p[1] * R * 0.88, (2.2 + (i % 3)) * (0.5 + 0.5 * p[2]) * R / 60, i % 2 ? light : dark); });
}
function burst(x, y, t, r, ms = 650) { if (t < 0 || t > ms) return; const k = t / ms; g.globalAlpha = 1 - k * k; for (let i = 0; i < 9; i++) { const a = i * 0.7; sign('star', x + Math.cos(a) * r * (1 + 0.55 * k), y + Math.sin(a) * r * (1 + 0.55 * k), 7 + (i % 3) * 3); } g.globalAlpha = 1; }
export function drawPop(b, now) {
  const [cakeC, light, dark, frost, shine, shade] = of(b.recipe), t = now - b.t0, idle = !b.finger && t > 350;
  if (b.phase === 'roll') {
    still('pop-roll', () => {
    table(); fillEllipse(BOARD.x, BOARD.y + 14, 176, 118, 'rgba(60,30,15,0.25)');
    if (!paintBig(g, 'board', BOARD.x - 174, BOARD.y - 114, 348, 234)) { fillEllipse(BOARD.x, BOARD.y + 6, 174, 114, '#9a6238'); fillEllipse(BOARD.x, BOARD.y, 174, 114, '#e9c08c'); fillEllipse(BOARD.x, BOARD.y - 2, 160, 102, '#f1cf9f'); }
    });
    const { x, y } = b.ball, r = b.size();
    for (const c of b.crumbs) { const k = c.at ? Math.min(1, (now - c.at) / 170) : 0; if (k === 1) continue; const cx = c.x + (x - c.x) * k, cy = c.y + (y - c.y) * k; if (paint(g, `crumb-${flavorOf(b.recipe)}`, cx, cy, c.r * 2 + 6, { turn: c.x * 0.7 })) continue; fillCircle(cx, cy, c.r + 2, INK); fillCircle(cx, cy, c.r, c.r % 2 ? cakeC : light); }
    fillEllipse(x + 4, y + r * 0.86, r * 0.92, r * 0.26, 'rgba(60,30,15,0.3)'); cake(b, x, y, r, b.rolled, (x + y) * 0.013); if (b.round) burst(x, y, now - b.round, r + 20);
    if (idle && !b.round) { const a = now / 380; hand(x + Math.cos(a) * 70, y + Math.sin(a) * 44, true); }
  } else if (b.phase === 'stick') {
    still('pop-table', table);
    const k = b.stuck ? ease((now - b.stuck) / 340) : 0, w = b.stuck ? Math.max(0, 1 - (now - b.stuck - 250) / 450) * (now - b.stuck > 250 ? 1 : 0) : 0, y = BALL.y - Math.sin((now - (b.stuck || 0)) / 45) * 7 * w;
    const from = b.from || b.tip, sx = from.x + (BALL.x - from.x) * k, sy = from.y + (BALL.y + 10 - from.y) * k;
    if (!b.stuck) { const q = BALL.y + BALL.r; g.globalAlpha = 0.35 + 0.25 * Math.sin(now / 180); for (let i = 0; i < 4; i++) line(BALL.x, q + 12 + i * 24, BALL.x, q + 24 + i * 24, INK, 8); g.globalAlpha = 1; }
    fillEllipse(sx, sy + STICK.len + 4, 15, 4, 'rgba(60,30,15,0.25)'); stick(sx, sy, sy + STICK.len, 14); cake(b, BALL.x, y, BALL.r, 1); if (b.stuck) burst(BALL.x, BALL.y, now - b.stuck - 250, BALL.r + 18);
    if (idle && !b.stuck) { const q = (now / 1700) % 1, p = ease(Math.min(1, q * 1.35)); hand(b.tip.x + (BALL.x - b.tip.x) * p, b.tip.y + STICK.hold + (BALL.y + 96 - b.tip.y - STICK.hold + 40) * p, q < 0.8); }
  } else if (b.phase === 'dip') {  // upside down, into the bowl
    const x = CX + b.dx, y = b.dy, r = DIP.r, line0 = y + r - 2 * r * b.coat, rim = DIP.rim;
    const bowl = ['bowl-back', 'bowl-front', `frosting-${flavorOf(b.recipe)}`], layer = (i) => paintBig(g, bowl[i], CX - 138, rim - 32, 276, 126);
    still(`pop-dip-${b.recipe}`, () => {
    table(); fillEllipse(CX, 384, 128, 13, 'rgba(60,30,15,0.28)'); b.real = bowl.every(hasBig) && layer(0) && layer(2);  // painted, or all of it in code
    if (!b.real) { fillEllipse(CX, rim, 138, 32, INK); fillEllipse(CX, rim, 133, 28, '#4a817b'); fillEllipse(CX, rim + 5, 122, 21, shade); fillEllipse(CX, rim + 3, 118, 18, frost); fillEllipse(CX - 50, rim, 26, 5, shine); }
    });
    if (b.wet && now - b.wet < 900 && y > rim - r) { const q = (now - b.wet) / 900; g.globalAlpha = 1 - q; g.beginPath(); g.ellipse(x, rim + 3, 62 + 52 * q, 9 + 8 * q, 0, 0, 7); g.strokeStyle = shine; g.lineWidth = 4; g.stroke(); g.globalAlpha = 1; }
    const inBowl = y + r > rim; g.save(); g.beginPath(); g.rect(0, 0, W, inBowl ? rim + 6 : W); g.clip();
    stick(x, y - r - 86, y - r + 6, 13, true); cake(b, x, y, r, 1);
    if (b.coat > 0) { g.save(); g.beginPath(); g.rect(0, line0, W, W); g.clip(); coated(b.recipe, x, y, r + 1.5, 3); g.restore(); const half = Math.sqrt(Math.max(0, r * r - (line0 - y) ** 2)); if (b.coat < 0.97) { for (let i = -2; i <= 2; i++) fillEllipse(x + i * half * 0.42, line0 + 1, half * 0.24, 5 + ((i + 5) % 3) * 2, frost); } }
    g.restore();
    if (b.coat > 0.15 && y + r < rim) for (let i = 0; i < 3; i++) { const q = (now / 620 + i * 0.37) % 1, X = x + (i - 1) * 24, top = y + r - (i === 1 ? 0 : 7); if (top + q * 90 < rim) fillEllipse(X, top + q * 90, 5, 7, frost); }  // it drips
    // the front of the bowl hides what is inside
    if (b.real && inBowl) fillEllipse(x, rim + 6, 62, 8, frost);
    if (!b.real || !layer(1)) { g.save(); g.beginPath(); g.rect(0, rim + 6, W, W); g.clip(); fillEllipse(CX, rim + 6, 138, 88, INK); fillEllipse(CX, rim + 4, 133, 85, '#5f9a94'); fillEllipse(CX - 62, rim + 30, 16, 26, '#86bdb6'); g.restore(); if (inBowl) fillEllipse(x, rim + 5, 66, 11, frost); }
    if (b.up) burst(x, y, now - b.up, r + 20);
    if (idle && !b.coated) { const q = (now / 1600) % 1, p = ease(Math.min(1, q * 1.4)); hand(CX + 84, 170 + 108 * p, q < 0.8); sign('down', CX + 128, 214 + Math.sin(now / 200) * 7, 20, '#e8912d'); }
  } else {
    still('pop-table', table); const k = ease(t / 420); stick(CX, BALL.y + BALL.r - 8, 330, 14); coated(b.recipe, CX, BALL.y, BALL.r * (0.85 + 0.15 * k)); toppings(b.dots, BALL.x, BALL.y, BALL.r, now);
    for (let i = 0; i < 3; i++) { const p = POT(i), on = b.kind === i; fillCircle(p.x, p.y + 3, p.r, 'rgba(0,0,0,0.25)'); fillCircle(p.x, p.y, p.r, on ? '#e8912d' : INK); if (paint(g, ['pot-sprinkles', 'pot-stars', 'pot-hearts'][i], p.x, p.y, 2 * p.r - (on ? 7 : 0))) continue; fillCircle(p.x, p.y, p.r - (on ? 6 : 3), i === 0 ? '#5a4a6a' : i === 1 ? '#4a6a8a' : '#ffe3ea'); [[-0.35, -0.3], [0.3, -0.35], [-0.05, 0.05], [-0.4, 0.35], [0.38, 0.32]].forEach(([u, v], n) => topping(i, n, p.x + u * 26, p.y + v * 26, 54)); }
    if (b.dots.length) { const q = READY, z = b.stars() === 3 ? 3 * Math.sin(now / 200) : 0; fillCircle(q.x, q.y + 4, q.r + z, 'rgba(0,0,0,0.25)'); fillCircle(q.x, q.y, q.r + z, GOOD); sign('check', q.x, q.y, 26, '#fff', true); }
    if (idle && !b.dots.length) { const a = (now / 1500) % 1; hand(CX - 40 + 80 * a, BALL.y - 10 + Math.sin(a * 9) * 24, true); }
  }
  piece(`steps-${b.phase}-${b.recipe}`, 133, 14, 200, 86, () => steps(b));
}
// it is ready: with stars around
export function drawPopDone(b, now) {
  const k = ease((now - b.t0) / 300); still('stripes', stripes);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + now / 1500; sign('star', CX + Math.cos(a) * 128, 212 + Math.sin(a) * 112, 9 + (i % 3) * 3); }
  const r = 72 * (0.7 + 0.3 * k), y = 200 + (CALM ? 0 : Math.sin(now / 400) * 3); stick(CX, y + r - 6, y + r + 70, 13); coated(b.recipe, CX, y, r); toppings(b.dots, CX, y, r);
  for (let i = 0; i < 3; i++) sign('star', CX + (i - 1) * 40, 362, 17, i < b.stars() ? '#ffc93c' : '#d9d2c4', i >= b.stars());
}
