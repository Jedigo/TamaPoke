// The signs of the special ones (DESIGN.md §19e, world.js signAt): how a waiting sign glows, and what happens when the
// companion looks at it. Each has its own three. Only pictures: nothing here is kept or decided.
import { W, CALM } from './gfx.js';
import { circle, ellipse, rock } from './scenes.js';
import { stamp, wave, wave2, fade } from './stamp.js';
import { spark, drawBush } from './areaart.js';

export const TRAIL_MS = 5200;
const FEW = CALM ? 0.5 : 1, many = (n) => Math.ceil(n * FEW);
//        light, dark edge, what the sky turns to on the last one
const LOOK = {
  144: { col: '205,238,255', edge: '30,86,140', sky: '205,230,250', signs: ['claws', 'shadow', 'snow'] },
  145: { col: '255,232,110', edge: '110,74,10', sky: '34,36,70', signs: ['claws', 'sparks', 'thunder'] },
  146: { col: '255,176,92', edge: '140,40,10', sky: '214,70,34', signs: ['claws', 'embers', 'fire'] },
  150: { col: '222,188,255', edge: '82,40,130', sky: '104,64,170', signs: ['stones', 'dark', 'shimmer'] },
  151: { col: '255,200,226', edge: '160,60,110', sky: '255,190,222', signs: ['bubbles', 'giggle', 'tail'] },
};
const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export function drawSign(g, dex, x, y, now) {
  const L = LOOK[dex], a = 0.5 + 0.5 * wave(now / 260);
  stamp(g, `sign:${dex}`, x, y, [-40, -26, 80, 52], (q) => { for (let i = 6; i > 0; i--) ellipse(q, 0, 0, i * 6.5, i * 4.2, `rgba(${L.col},0.2)`); });
  spark(g, x, y - 10, 9 + 7 * a, 1, L.col, L.edge); spark(g, x + 17, y - 23, 6, 1 - a * 0.6, L.col, L.edge);
}
// the ground of it: under everybody's feet
export function drawOmenFloor(g, fx, now) {
  const f = now - fx.t0, L = LOOK[fx.dex], kind = L.signs[fx.n]; if (f > TRAIL_MS || kind !== 'claws') return;
  g.save(); g.globalAlpha = Math.min(1, (TRAIL_MS - f) / 700);
  stamp(g, `ground:${fx.dex}`, fx.x, fx.y, [-84, -50, 168, 100], (q) => { for (let i = 8; i > 0; i--) ellipse(q, 0, 0, i * 10, i * 5.8, fx.dex === 144 ? 'rgba(205,238,255,0.17)' : 'rgba(50,34,26,0.13)'); });
  for (let i = 0; i < 5; i++) if (f > 150 + i * 170) stamp(g, `claw:${fx.dex}`, fx.x - 52 + i * 27, fx.y + (i % 2 ? 16 : -10) - i * 4, [-30, -30, 60, 60], (q) => claw(q, L));
  g.restore();
}
function claw(g, L) {
  g.rotate(1.1); g.lineCap = 'round';
  for (const [w, c] of [[9, `rgba(${L.edge},0.8)`], [5, `rgb(${L.col})`]]) {
    g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (const a of [-0.55, 0, 0.55]) { g.moveTo(0, 0); g.lineTo(Math.sin(a) * 21, -Math.cos(a) * 21); } g.moveTo(0, 0); g.lineTo(0, 10); g.stroke();
  }
}
// above everybody. shape(x, y, height, alpha): its shadow
export function drawOmen(g, fx, now, shape) {
  const f = now - fx.t0, L = LOOK[fx.dex], kind = L.signs[fx.n]; if (f > TRAIL_MS || f < 0) return;
  const end = Math.min(1, (TRAIL_MS - f) / 700), on = Math.min(1, f / 600) * end, { x, y } = fx, all = CALM ? Math.round(on * 4) / 4 : on, sky = (a) => { g.fillStyle = fade(L.sky, a * all); g.fillRect(0, 0, W, W); };
  if (kind === 'claws') { if (fx.dex !== 144) for (let i = 0; i < 5; i++) { const k = (f / 1300 + hash(i, 1)) % 1; if (fx.dex === 145) bolt(g, x - 60 + hash(i + Math.floor(f / 260), 2) * 120, y - 14 + hash(i, 3) * 28, 9, end, L); else ember(g, x - 60 + i * 28, y - k * 46, (1 - k) * end); } else for (let i = 0; i < 5; i++) { const k = (f / 1500 + hash(i, 1)) % 1; spark(g, x - 62 + i * 30, y - 26 - k * 20, 6, (1 - k) * end, L.col, L.edge); } }
  else if (kind === 'shadow') {  // it flies over
    if (f < 2800) shape(-110 + (f / 2800) * 690, 300 - (f / 2800) * 170, 250, 0.42);
    for (let i = 0; i < many(16); i++) { const t = f / 1800 - i * 0.07, v = t % 1; if (t > 0) spark(g, 70 + hash(i, 1) * 326, 100 + hash(i, 2) * 130 + v * 100, 6, (1 - v) * end, L.col, L.edge); }
  } else if (kind === 'sparks') for (let i = 0; i < many(12); i++) { const s = Math.floor(f / 220 + i * 0.4); if (hash(s, i) > 0.45) bolt(g, 90 + hash(i, s % 7) * 286, 130 + hash(i + 3, s % 5) * 190, 13, end, L); }
  else if (kind === 'embers') for (let i = 0; i < many(26); i++) { const k = (f / 2600 + hash(i, 1)) % 1; ember(g, 60 + hash(i, 2) * 346 + wave(k * 7 + i) * 12, 390 - k * 290, Math.min(1, (1 - k) * 2) * on, 3 + (i % 3)); }
  else if (kind === 'snow') {
    sky(0.4); if (f > 700) shape(300, 178, 175, 0.5 * Math.min(1, (f - 700) / 1100) * end);
    g.fillStyle = fade('255,255,255', on); for (let i = 0; i < many(70); i++) { const v = ((now / 1300) * (1 + (i % 3) * 0.35) + hash(i, 1)) % 1; g.fillRect(520 - v * 580, hash(i, 2) * 440 + v * 100 - 40, 11, 3 + (i % 2)); }
  } else if (kind === 'thunder') {
    sky(0.55); if (f > 700) shape(292, 190, 175, 0.75 * Math.min(1, (f - 700) / 900) * end);
    const s = Math.floor(f / 850), q = f % 850; if (q < 230) for (let i = 0; i < 2; i++) bolt(g, 100 + hash(s, i) * 270, 170 + hash(s, i + 4) * 60, 62, end, L);
  } else if (kind === 'fire') {
    sky(0.38); if (f > 700) shape(296, 182, 180, 0.6 * Math.min(1, (f - 700) / 1100) * end);
    for (let i = 0; i < many(30); i++) { const k = (f / 2000 + hash(i, 1)) % 1; ember(g, 50 + hash(i, 2) * 366 + wave(k * 7 + i) * 12, 400 - k * 320, Math.min(1, (1 - k) * 2) * on, 3 + (i % 3)); }
  } else if (kind === 'stones') for (let i = 0; i < 6; i++) {  // stones that float
    const a = i * 1.05, up = Math.min(1, f / 900) * end, sx = x + wave2(a) * 58, sy = y + wave(a) * 26, h = (26 + (i % 3) * 12 + 4 * wave(now / 420 + i)) * up;
    ellipse(g, sx, sy, 9, 3.5, 'rgba(0,0,0,0.22)'); ellipse(g, sx, sy - h, 19, 15, fade(L.col, 0.45 * end)); stamp(g, `stone:${i % 2}`, sx, sy - h, [-24, -24, 48, 48], (q) => rock(q, 0, 0, 11 + (i % 2) * 3));
  } else if (kind === 'dark') {  // the light goes out, only around the companion some is left
    g.save(); g.beginPath(); g.rect(0, 0, W, W); g.arc(x - 20, y - 8, 62, 0, Math.PI * 2, true); g.fillStyle = fade('18,12,40', 0.8 * all * (f > 2300 && f < 2450 ? 0.3 : 1)); g.fill(); g.restore();
    if (f > 1200 && f < 4000) for (const d of [-9, 9]) ellipse(g, 318 + d, 170, 5, 3, fade(L.col, on));  // two eyes
  } else if (kind === 'shimmer') {
    sky(0.45); if (f > 600) shape(290, 190, 150, 0.7 * Math.min(1, (f - 600) / 1000) * end);
    for (let i = 0; i < 4; i++) { const k = (f / 2200 + i / 4) % 1; g.beginPath(); g.arc(290, 190, 30 + k * 120, 0, Math.PI * 2); g.strokeStyle = fade(L.col, (1 - k) * on); g.lineWidth = 5; g.stroke(); }
  } else if (kind === 'bubbles') for (let i = 0; i < many(14); i++) { const k = (f / 2900 + hash(i, 1)) % 1; bubble(g, x + (hash(i, 2) - 0.5) * 150 + wave(k * 6 + i) * 9, y + 14 - k * 130, 6 + hash(i, 3) * 9, Math.min(1, (1 - k) * 3) * on, L); }
  else if (kind === 'giggle') {  // somebody laughs in there
    const sway = f % 1100 < 600 ? wave(f / 34) * 3 : 0; ellipse(g, x + 2, y + 2, 30, 9, fade('0,0,0', 0.2 * on));
    g.save(); g.translate(x + sway, y); g.scale(Math.max(0.05, on), Math.max(0.05, on)); drawBush(g, 0, 0, 'oran', false, 0); g.restore();
    for (let i = 0; i < 4; i++) { const k = (f / 1700 + i / 4) % 1, u = x + (i % 2 ? 1 : -1) * (18 + k * 34), v = y - 40 - k * 44; g.save(); g.translate(u, v); g.rotate(i % 2 ? 0.4 : -0.4); g.beginPath(); g.arc(0, 0, 8, 0.2, Math.PI - 0.2); g.strokeStyle = fade(L.edge, (1 - k) * on); g.lineWidth = 4; g.lineCap = 'round'; g.stroke(); g.restore(); }
  } else if (kind === 'tail') {  // it slips away
    const k = Math.max(0, (f - 500) / 2300), side = x > 233 ? -1 : 1, at = (q) => [x + side * q * 300, y - 40 - Math.sin(q * 5) * 46 - q * 90];
    for (let i = 0; i < many(12); i++) { const q = i / 12; if (q < k) { const [u, v] = at(q); bubble(g, u, v + (k - q) * 30, 6 + (i % 3) * 3, Math.max(0, 1 - (k - q) * 1.3) * end, L); } }
    if (k < 1) shape(...at(k), 62, 0.6);
  }
}
function bolt(g, x, y, s, a, L) {
  g.beginPath(); g.moveTo(x, y - s); g.lineTo(x - s * 0.35, y); g.lineTo(x + s * 0.12, y - s * 0.08); g.lineTo(x - s * 0.15, y + s); g.lineTo(x + s * 0.5, y - s * 0.3); g.lineTo(x + s * 0.05, y - s * 0.2); g.lineTo(x + s * 0.4, y - s); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = s > 30 ? 5 : 3; g.strokeStyle = fade(L.edge, a); g.stroke(); g.fillStyle = fade('255,240,140', a); g.fill();
}
function ember(g, x, y, a, r = 3.5) { circle(g, x, y, r + 2, fade('214,70,24', a * 0.7)); circle(g, x, y, r, fade('255,196,90', a)); }
function bubble(g, x, y, r, a, L) { circle(g, x, y, r, fade(L.col, a * 0.55)); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokeStyle = fade(L.edge, a * 0.8); g.lineWidth = 2; g.stroke(); circle(g, x - r * 0.35, y - r * 0.35, r * 0.22, fade('255,255,255', a)); }
