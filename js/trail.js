// Choosing a stage (DESIGN.md §13d): a road with five stops that ends at a gym, six roads in all, each in its
// own place. Drawing and taps only; main.js gives it what it shows (o):
//   page, now (the stage chosen), best (the furthest one open), stop(n) -> { t (the trainer), dex, kind, type, star },
//   name (what waits at the end), face(dex, x, y, s), shadow(dex, x, y, s), stand(x, y), badge(b, x, y, r), cup(x, y, r), scene(i)
import { g, W, CX, fillRect, fillRound, strokeRound, fillCircle, fillEllipse, text, textW, ctext } from './gfx.js';
import { UI } from './data.js';
import { sign, backSign, GOOD } from './signs.js';
import { arrow, onArrow } from './bigui.js';
import { bust } from './trainerpic.js';

export const STOPS = 5;
const AT = [[104, 300], [226, 334], [352, 280], [262, 190], [122, 158]];           // the stops
const STAND = [[162, 318], [286, 352], [294, 296], [322, 214], [194, 186]];        // beside them: one's own Pokemon
const PLACE = [0, 1, 5, 2, 6, 4];  // scenes.js: meadow, beach, oasis, forest, garden, volcano
const PREV = { x: 112, y: 392 }, NEXT = { x: 354, y: 392 }, GOLD = '#ffc93c';
export const pageOf = (n) => Math.floor((n - 1) / STOPS);
const big = (i) => i === STOPS - 1;

function road(g, w, col, to = STOPS) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(40, 360);
  const via = [[72, 326], [165, 331], [340, 346], [372, 196], [192, 170]];
  AT.slice(0, to).forEach(([x, y], i) => g.quadraticCurveTo(via[i][0], via[i][1], x, y));
  if (to === STOPS && w > 10) g.quadraticCurveTo(84, 120, 40, 96);
  g.stroke(); g.restore();
}
function spot(o, n, i) {
  const [x, y] = AT[i], q = o.stop(n), z = big(i) ? 2.05 : 1.6, d = 20 * z, locked = n > o.best, done = n < o.best || o.all, here = n === o.now;
  fillEllipse(x, y + d + 6, d + 8, 9, 'rgba(0,0,0,0.25)');
  if (here) strokeRound(x - d - 8, y - d - 8, d * 2 + 16, d * 2 + 16, 16, GOLD, 7);
  if (!q.t || !bust(q.t, x, y, d + 2, big(i) ? 2.4 : 2, q.kind === 'gym' ? '#ffe9b0' : '#cfe6f7', locked)) (locked ? o.shadow : o.face)(q.dex, x - d, y - d, z);
  const mark = big(i) && q.kind !== 'trainer' ? -1 : 1;  // the badge has the right corner
  if (mark < 0) { if (q.kind === 'cup') { fillCircle(x + d, y - d + 6, 22, '#fff'); o.cup(x + d, y - d + 6, 19); } else o.badge({ type: q.type }, x + d, y - d + 6, 20); }
  if (done) { const cx = x + mark * (d - 2), cy = y - d + 2; fillCircle(cx, cy, 15, '#fff'); if (q.star) sign('star', cx, cy, 13, GOLD, true); else sign('check', cx, cy, 12); }
  fillRound(x - 24, y + d - 8, 48, 30, 15, here ? GOLD : locked ? '#8b8794' : q.kind === 'rival' ? '#d0483a' : GOOD); ctext(String(n), y + d - 2, 2.2, here ? UI.UI_INK : '#fff', x);
}
// the place and the road: only different on another page, or further along
function ground(g, o, first, open) {
  g.drawImage(o.scene(PLACE[o.page % PLACE.length]), 0, 0, W, W); g.fillStyle = 'rgba(20,20,40,0.12)'; g.fillRect(0, 0, W, W);
  road(g, 38, '#8a6334'); road(g, 30, '#e8c88c'); if (open) road(g, 8, GOLD, open);  // gold: as far as one has come
}
export function drawTrail(o) {
  const first = o.page * STOPS + 1, open = Math.max(0, Math.min(STOPS, o.best - first + 1)), here = o.now - first;
  ground(g, o, first, open);
  for (let i = 0; i < STOPS; i++) spot(o, first + i, i);
  if (here >= 0 && here < STOPS) o.stand(...STAND[here]);
  const end = o.stop(first + STOPS - 1), pic = end.kind !== 'trainer', w = textW(o.name, 2.1) + (pic ? 62 : 34), x = CX - w / 2;
  fillRound(x, 28, w, 38, 19, 'rgba(255,255,255,0.96)'); if (pic) { if (end.kind === 'cup') o.cup(x + 22, 47, 14); else o.badge({ type: end.type }, x + 22, 46, 13); }
  text(o.name, x + (pic ? 42 : 17), 38, 2.1, UI.UI_INK);
  if (o.page > 0) arrow(PREV, -1, true); if (o.page < o.pages - 1) arrow(NEXT, 1, true);
  backSign(420);
}
// { stage }, { locked }, { page }, { close } or null
export function trailTap(o, x, y) {
  if (o.page > 0 && onArrow(PREV, x, y)) return { page: o.page - 1 }; if (o.page < o.pages - 1 && onArrow(NEXT, x, y)) return { page: o.page + 1 };
  let hit = -1, near = 1e9; AT.forEach(([a, b], i) => { const d = Math.hypot(x - a, y - b); if (d < (big(i) ? 66 : 58) && d < near) { near = d; hit = i; } });
  if (hit >= 0) { const n = o.page * STOPS + 1 + hit; return n <= o.best ? { stage: n } : { locked: true }; }
  return y > 396 ? { close: true } : null;
}
