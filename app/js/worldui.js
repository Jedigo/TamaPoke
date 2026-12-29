// The screens of the World Expansion (DESIGN.md §19): the map of the regions, the journal, and the little
// signs for XP and gifts. Pictures first; names one tap deeper.
import { g, W, CX, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, text, textW, ctext, drawBall } from './gfx.js';
import { UI } from './data.js';
import { sign, backSign, GOOD } from './signs.js';
import { arrow, onArrow, tile } from './bigui.js';
import { REGION_IDS, ROADS } from './regions.js';
import { drawRegion, drawFind, drawMark, markIn, REGION_COL } from './regionart.js';
import { art } from './icons.js';
import { paint, paintBig } from './paint.js';

const AT = { forest: [233, 350], meadow: [134, 312], coast: [66, 236], ruins: [112, 146], safari: [178, 226], wetlands: [332, 312], caverns: [400, 236], mountain: [354, 146], volcanic: [233, 96], lab: [288, 226] }, R = 37;
const BOOK = { x: 338, y: 398, r: 27 };
const near = (b, x, y, r) => Math.hypot(x - b.x, y - b.y) <= r;
function book(x, y, r) { if (paint(g, 'journal', x, y, r * 1.6)) return; fillRound(x - r * 0.62, y - r * 0.55, r * 1.24, r * 1.1, 4, '#a5583a'); fillRect(x - r * 0.52, y - r * 0.45, r * 0.5, r * 0.9, '#fffdf4'); fillRect(x + r * 0.02, y - r * 0.45, r * 0.5, r * 0.9, '#fffdf4'); for (const k of [-0.22, 0.02, 0.26]) { fillRect(x - r * 0.44, y + k * r, r * 0.34, 2, '#b9b4a2'); fillRect(x + r * 0.1, y + k * r, r * 0.34, 2, '#b9b4a2'); } }
// o: { known(rid), here: rid the expedition is in or '', stand(x, y): the companion's face, glow: rid with something strange, done(rid): its page is full }
export function drawMap(o, now) {
  if (!paintBig(g, 'island', 0, 0, W, W)) { fillRect(0, 0, W, W, '#7cc4e0'); for (let i = 0; i < 12; i++) fillEllipse(40 + ((i * 97) % 390), 30 + ((i * 61) % 410), 18, 2, 'rgba(255,255,255,0.35)');
  for (const [d, c] of [[9, '#f0dca2'], [0, '#a9d68a']]) for (const [x, y, a, b] of [[233, 232, 176, 158], [120, 200, 92, 104], [352, 200, 90, 104], [233, 330, 138, 66], [233, 120, 128, 72], [84, 236, 64, 60], [384, 236, 62, 60]]) fillEllipse(x, y, a + d, b + d, c); }
  g.save(); g.lineCap = 'round'; g.setLineDash?.([2, 13]);
  for (const [a, b] of ROADS) { const on = o.known(a) && o.known(b); g.beginPath(); g.moveTo(...AT[a]); g.lineTo(...AT[b]); g.strokeStyle = on ? '#fff' : 'rgba(90,120,70,0.45)'; g.lineWidth = 7; g.stroke(); }
  g.setLineDash?.([]); g.restore();
  for (const rid of REGION_IDS) {
    const [x, y] = AT[rid]; fillCircle(x, y + 4, R + 4, 'rgba(0,0,0,0.22)');
    if (!o.known(rid)) { fillCircle(x, y, R, '#8fa58a'); strokeCircle(x, y, R, '#7a8f76', 3); ctext('?', y - 15, 3.6, '#dfe8d8', x); continue; }
    fillCircle(x, y, R + 4, o.here === rid ? '#ffc93c' : '#fff'); drawRegion(g, rid, x, y, R);
    if (o.glow === rid) for (let i = 0; i < 5; i++) { const a = now / 700 + i * 1.257; sign('star', x + Math.cos(a) * 46, y + Math.sin(a) * 46, 6 + 2 * Math.sin(now / 200 + i), '#ff9ae0', true); }
    if (o.done(rid)) { fillCircle(x + 28, y - 27, 13, '#fff'); sign('check', x + 28, y - 27, 9, GOOD); }
    if (o.here === rid) o.stand(x, y - R);
  }
  fillCircle(BOOK.x, BOOK.y + 3, BOOK.r, 'rgba(0,0,0,0.22)'); fillCircle(BOOK.x, BOOK.y, BOOK.r, '#fffdf4'); strokeCircle(BOOK.x, BOOK.y, BOOK.r, UI.UI_INK, 2); book(BOOK.x, BOOK.y, 24);
  backSign(411);
}
// { region } | { locked } | { book } | { close } | null
export function mapTap(known, x, y) {
  if (near(BOOK, x, y, BOOK.r + 8)) return { book: true };
  const rid = REGION_IDS.find((r) => near({ x: AT[r][0], y: AT[r][1] }, x, y, R + 7));
  return rid ? (known(rid) ? { region: rid } : { locked: true }) : y > 388 ? { close: true } : null;
}

// ---- the journal: a page for each region
const PREV = { x: 104, y: 376 }, NEXT = { x: 362, y: 376 }, MARK_AT = (i) => ({ x: 70 + i * 112, y: 116, w: 102, h: 100 });
const smallAt = (i, n) => ({ x: CX + (i - n / 2) * 76 + 2, y: 226, w: 72, h: 72 });
export const pages = REGION_IDS;
// o: { q: world.js pageOf, rid, i, gifts, face(dex, x, y, s), shadow(dex, x, y, s), met(dex), clues(dex) }
export function drawJournal(o) {
  const { q, rid } = o; fillRect(0, 0, W, W, '#f4e8d0'); fillRect(0, 0, W, 104, REGION_COL[rid]); fillRect(0, 100, W, 4, 'rgba(0,0,0,0.15)');
  const n = Math.min(2.5, (2.5 * 270) / textW(q.name, 2.5)); drawRegion(g, rid, CX, 38, 27); ctext(q.name, 70, n, '#fff');
  q.areas.forEach((id, i) => { const b = MARK_AT(i), seen = q.marks.includes(id); tile(b, seen ? GOOD : '#d5c8ac', 3, seen ? '#fffdf4' : '#e6dabf'); if (seen) drawMark(g, markIn(id), b.x + b.w / 2, b.y + b.h / 2 + 2, 38); else ctext('?', b.y + 26, 5, '#b9ab8c', b.x + b.w / 2); });
  const cells = [...q.items.map((id) => ({ id })), { ball: true }, ...q.legends.map((dex) => ({ dex }))];
  cells.forEach((c, i) => {
    const b = smallAt(i, cells.length), x = b.x + b.w / 2; tile(b, '#d5c8ac', 2, '#fffdf4');
    if (c.id) { const has = q.found.includes(c.id); if (has) drawFind(g, c.id, x, b.y + 36, 24); else ctext('?', b.y + 18, 4, '#cfc4ac', x); }
    else if (c.ball) { drawBall(x, b.y + 25, 0, 2.4); ctext(`${q.met.length}/${q.species.length}`, b.y + 47, 2, UI.UI_INK, x); }
    else { const k = o.clues(c.dex); (o.met(c.dex) ? o.face : o.shadow)(c.dex, x - 22, b.y + 6, 1.1); for (let j = 0; j <= k.of; j++) { const cx = x + (j - k.of / 2) * 16; if (j < k.of) fillCircle(cx, b.y + 62, 6, j < k.n ? '#ffc93c' : '#d9d2c4'); else sign('star', cx, b.y + 62, 8, k.won ? '#ffc93c' : '#d9d2c4', true); } }
  });
  // what a full page gives: the places, the things
  [['marks', 'candy'], ['items', '']].forEach(([what, id], i) => {
    const x = CX + (i ? 6 : -106), got = o.gifts.includes(`${rid}:${what}`); fillRound(x, 306, 100, 44, 22, got ? '#d3ead0' : '#e6dabf');
    g.save(); g.globalAlpha = got ? 1 : 0.5; if (id) drawFind(g, id, x + 30, 328, 17); else art('sign_coin', x + 30, 328, 32); g.restore(); if (got) sign('check', x + 70, 328, 12, GOOD); else for (let j = 0; j < (i ? q.items.length : 3); j++) fillCircle(x + 58 + j * 14, 328, 5, j < (i ? q.found.length : q.marks.length) ? GOOD : '#bfb294');
  });
  arrow(PREV, -1, true); arrow(NEXT, 1, true); backSign(414);
}
// { page: -1 | 1 } | { mark: area } | { item } | { dex } | { close } | null
export function journalTap(q, x, y) {
  if (onArrow(PREV, x, y)) return { page: -1 }; if (onArrow(NEXT, x, y)) return { page: 1 };
  const inB = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h, i = q.areas.findIndex((_, k) => inB(MARK_AT(k)));
  if (i >= 0) return { mark: q.areas[i] };
  const cells = [...q.items.map((id) => ({ item: id })), {}, ...q.legends.map((dex) => ({ dex }))], j = cells.findIndex((_, k) => inB(smallAt(k, cells.length)));
  return j >= 0 ? cells[j] : y > 396 ? { close: true } : null;
}

// ---- XP got without a fight: a star and how much; a gift of the journal
export function drawXp(p, now) {
  const k = (now - p.t0) / p.ms; if (k < 0 || k > 1) return;
  g.save(); g.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
  if (p.gift) {
    fillRound(CX - 112, 168, 224, 122, 26, '#fffdf4'); strokeRound(CX - 112, 168, 224, 122, 26, '#ffc93c', 5); drawRegion(g, p.gift.rid, CX - 56, 228, 34); sign('next', CX, 228, 12, '#a9a294');
    if (p.gift.candy) drawFind(g, 'candy', CX + 56, 228, 32); else { art('sign_coin', CX + 56, 216, 44); ctext(`+${p.gift.money}`, 248, 2.3, UI.UI_INK, CX + 56); }
  } else {
    const s = p.gained ? `LEVEL ${p.level}!` : `+${p.n}`, n = p.gained ? 2.6 : 2.3, w = textW(s, n) + 58, y = 330 - 14 * Math.min(1, k * 5);
    fillRound(CX - w / 2, y, w, 38, 19, p.gained ? '#7a5cf0' : 'rgba(42,42,54,0.88)'); sign('star', CX - w / 2 + 23, y + 19, 12); text(s, CX - w / 2 + 42, y + 19 - 4.25 * n, n, '#fff');
  }
  g.restore();
}
