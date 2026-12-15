// What attacks look like and how long they take. A move names an effect family (js/moves.js);
// its type gives the colors, so a few families cover the whole library. Drawing only.
import { g, fillCircle, strokeCircle, fillEllipse, fillRect, fillTri, line } from './gfx.js';
import { TYPE_COL } from './typeui.js';

// times in ms from the start of an attack: wind-up (charged only), the hit, the end
export const TIMING = { basic: { start: 0, hit: 300, end: 1100 }, charged: { start: 480, hit: 900, end: 1750 } };
export const CONTACT = new Set(['impact', 'claw', 'dash', 'stab', 'bite', 'punch', 'dive']);  // the pet itself runs in
const FX_MS = 420;  // how long the effect stays after the hit

export const SOUND = { fire: 'bt_fire', dragon: 'bt_fire', water: 'bt_water', ice: 'bt_water', electric: 'bt_zap', steel: 'bt_zap', psychic: 'bt_soft', fairy: 'bt_soft', ghost: 'bt_soft', grass: 'bt_leaf', bug: 'bt_leaf', flying: 'bt_leaf' };

const LIGHT = { fire: '#ffd35a', water: '#cfe9ff', electric: '#fff27a', grass: '#b6ef7d', ice: '#e9fdff', psychic: '#ffc1dc', poison: '#e0a3ea', ghost: '#c3a9ff', dragon: '#b79bff', fairy: '#ffd9ee', ground: '#ecd08a', rock: '#e0d08a', bug: '#dff07a', steel: '#e8eff8', flying: '#eef2ff', dark: '#b8a08c', fighting: '#ffc2a8', normal: '#fff6d8' };
const rot = (x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };
function star(x, y, r, col, points = 5, a0 = 0) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) { const a = a0 + (i * Math.PI) / points - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fillStyle = col; g.fill();
}
function zigzag(x0, y0, x1, y1, col, lw, seed) {
  g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i < 6; i++) { const t = i / 6, d = (i % 2 ? 1 : -1) * (9 + ((seed * (i + 3)) % 9)); g.lineTo(x0 + (x1 - x0) * t + d, y0 + (y1 - y0) * t); }
  g.lineTo(x1, y1); g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke();
}
// one flying piece of each thrown family
const PIECE = {
  fire: (x, y, r, c, l) => { fillCircle(x, y, r, c); fillCircle(x, y + r * 0.2, r * 0.55, l); },
  water: (x, y, r, c, l) => { fillCircle(x, y, r * 0.85, c); fillCircle(x - r * 0.25, y - r * 0.25, r * 0.3, l); },
  bubbles: (x, y, r, c, l) => { fillCircle(x, y, r, 'rgba(220,240,255,0.5)'); strokeCircle(x, y, r, c, 2); fillCircle(x - r / 3, y - r / 3, r / 5, l); },
  poison: (x, y, r, c, l) => { fillCircle(x, y, r, c); fillCircle(x + r * 0.7, y + r * 0.6, r * 0.4, c); fillCircle(x - r / 3, y - r / 3, r * 0.25, l); },
  gas: (x, y, r, c) => { g.globalAlpha = 0.45; fillCircle(x, y, r * 1.7, c); fillCircle(x + r, y - r * 0.6, r * 1.2, c); g.globalAlpha = 1; },
  mud: (x, y, r, c, l) => { fillEllipse(x, y, r, r * 0.75, c); fillCircle(x - r / 3, y - r / 4, r / 4, l); },
  leaf: (x, y, r, c, l, a) => rot(x, y, a, () => { fillEllipse(0, 0, r * 1.2, r * 0.5, c); line(-r, 0, r, 0, l, 1.5); }),
  petals: (x, y, r, c, l, a) => rot(x, y, a, () => { fillEllipse(0, 0, r, r * 0.6, '#f48fc0'); fillCircle(r * 0.3, 0, r * 0.25, '#fff'); }),
  seeds: (x, y, r, c, l) => { fillEllipse(x, y, r * 0.75, r * 0.5, c); fillCircle(x - 1, y - 1, r * 0.25, l); },
  ice: (x, y, r, c, l, a) => rot(x, y, a, () => { fillTri(-r, 0, 0, -r * 0.6, r, 0, l); fillTri(-r, 0, 0, r * 0.6, r, 0, c); }),
  stars: (x, y, r, c, l, a) => star(x, y, r * 1.1, '#ffd84a', 5, a),
  fairy: (x, y, r, c, l, a) => { star(x, y, r * 1.1, c, 4, a); star(x, y, r * 0.6, '#fff', 4, a); },
  ghost: (x, y, r, c, l) => { fillCircle(x, y, r * 1.2, '#2c2140'); fillCircle(x, y, r * 0.85, c); fillCircle(x - r / 3, y - r / 3, r / 4, l); },
  dragon: (x, y, r, c, l, a) => { fillCircle(x, y, r, c); rot(x, y, a, () => fillTri(-r, -2, r * 1.3, 0, -r, 4, l)); },
  bug: (x, y, r, c, l) => { fillCircle(x, y, r * 0.6, c); fillEllipse(x, y - r * 0.6, r * 0.7, r * 0.3, l); },
  rock: (x, y, r, c, l, a) => rot(x, y, a, () => { fillRect(-r, -r * 0.7, r * 2, r * 1.4, c); fillRect(-r * 0.7, -r * 0.5, r * 0.7, r * 0.5, l); }),
  bone: (x, y, r, c, l, a) => rot(x, y, a * 2, () => { line(-r, 0, r, 0, '#f4efe0', r * 0.6); for (const s of [-1, 1]) { fillCircle(s * r, -r * 0.3, r * 0.4, '#f4efe0'); fillCircle(s * r, r * 0.3, r * 0.4, '#f4efe0'); } }),
};
const RINGS = new Set(['psychic', 'sound', 'wind']);

// from, to: centers of the two pets; te: ms into the attack; miss: nothing lands
export function drawMove(move, from, to, te, miss) {
  const T = TIMING[move.kind], c = TYPE_COL[move.type], l = LIGHT[move.type], big = move.kind === 'charged', size = big ? 1.55 : 1;
  const t = (te - T.start) / (T.hit - T.start), k = (te - T.hit) / FX_MS, fx = move.fx;
  if (t < 0) return windUp(from, te / T.start, c, l);
  const dx = to.x - from.x, dy = to.y - from.y, ang = Math.atan2(dy, dx), at = (q) => [from.x + dx * q, from.y + dy * q];
  g.save();
  if (t < 1) {  // on its way
    if (PIECE[fx] && fx !== 'rock') {
      const n = big ? 9 : 5;
      for (let i = 0; i < n; i++) { const q = t * 1.25 - i * 0.07; if (q > 0 && q < 1) { const [x, y] = at(q), w = Math.sin(i * 2.1 + q * 7) * (big ? 14 : 7); PIECE[fx](x - Math.sin(ang) * w, y + Math.cos(ang) * w, (10 - (i % 3)) * size, c, l, i + te / 90); } }
    } else if (RINGS.has(fx)) {
      for (let i = 0; i < (big ? 5 : 3); i++) { const q = t * 1.2 - i * 0.12; if (q > 0 && q < 1) { const [x, y] = at(q); rot(x, y, ang, () => { g.beginPath(); g.ellipse(0, 0, 6 * size, (14 + i * 3) * size, 0, fx === 'psychic' ? 0 : -1.4, fx === 'psychic' ? 7 : 1.4); g.strokeStyle = i % 2 ? l : c; g.lineWidth = 4; g.stroke(); }); } }
    } else if (fx === 'beam') { const [x, y] = at(t); line(from.x, from.y, x, y, c, 13 * size * 0.8); line(from.x, from.y, x, y, l, 6 * size * 0.8); }
    else if (fx === 'whip') { const [x, y] = at(t); g.beginPath(); g.moveTo(from.x, from.y); g.quadraticCurveTo((from.x + x) / 2, Math.min(from.y, y) - 50, x, y); g.strokeStyle = c; g.lineWidth = 6 * size; g.stroke(); }
    else if (fx === 'bolt') for (let i = 0; i < 4; i++) { const a = i * 1.6 + te / 60; zigzag(from.x, from.y, from.x + Math.cos(a) * 34, from.y + Math.sin(a) * 34, i % 2 ? l : c, 2.5, i + 1); }
    else if (fx === 'rock') for (let i = 0; i < (big ? 6 : 3); i++) PIECE.rock(to.x - 30 + i * (big ? 13 : 28), to.y - 150 + Math.min(1, t * 1.1 - i * 0.04) * 130, 9 * size, c, l, i + te / 150);
    else if (fx === 'quake' || fx === 'wave') for (let i = 0; i < 3; i++) { const [x, y] = at(Math.max(0, t - i * 0.12)); fillEllipse(x, y + 34, 20 * size, 7 * size, fx === 'wave' ? c : 'rgba(120,85,40,0.6)'); if (fx === 'wave') fillEllipse(x, y + 30, 12 * size, 4 * size, l); }
    else if (fx === 'dash' || fx === 'dive') for (let i = 0; i < 4; i++) { const [x, y] = at(t - 0.1), o = (i - 1.5) * 13; line(x - dx * 0.2 + o, y - dy * 0.2 + o, x + o, y + o, l, 3); }
  } else if (!miss && k < 1) {  // it lands
    const out = 1 - (1 - k) * (1 - k), fade = 1 - k * k, r = (16 + 34 * out) * size;
    g.globalAlpha = Math.max(0, fade);
    if (big) { g.globalAlpha = fade * 0.5; fillCircle(to.x, to.y, r * 1.3, l); g.globalAlpha = fade; strokeCircle(to.x, to.y, r * 1.5, c, 6 * (1 - k) + 1); }
    if (fx === 'claw') for (let i = -1; i <= 1; i++) { const o = i * 15 * size; line(to.x + o + 20 * size, to.y - 30 * size, to.x + o + 20 * size - 40 * size * Math.min(1, k * 2.5), to.y - 30 * size + 60 * size * Math.min(1, k * 2.5), i ? c : l, 5 * size); }
    else if (fx === 'bite') { const o = 30 * size * (1 - Math.min(1, k * 2.5)); for (let i = -2; i <= 2; i++) { const x = to.x + i * 11 * size; fillTri(x - 6 * size, to.y - 24 * size - o, x + 6 * size, to.y - 24 * size - o, x, to.y - o, i % 2 ? l : '#fff'); fillTri(x - 6 * size, to.y + 24 * size + o, x + 6 * size, to.y + 24 * size + o, x, to.y + o, i % 2 ? l : '#fff'); } if (move.type !== 'normal') strokeCircle(to.x, to.y, r, c, 4); }
    else if (fx === 'stab') { line(to.x - Math.cos(ang) * r * 1.2, to.y - Math.sin(ang) * r * 1.2, to.x + Math.cos(ang) * r * 0.8, to.y + Math.sin(ang) * r * 0.8, c, 7 * size); star(to.x, to.y, r * 0.6, l, 4, k); }
    else if (fx === 'bolt') { zigzag(to.x - 14, to.y - 150, to.x, to.y + 34, c, 9 * size, 3); zigzag(to.x - 14, to.y - 150, to.x, to.y + 34, l, 4 * size, 3); if (big) { zigzag(to.x + 40, to.y - 150, to.x + 16, to.y + 30, l, 5, 7); zigzag(to.x - 60, to.y - 150, to.x - 22, to.y + 30, l, 5, 5); } }
    else if (fx === 'beam') { line(from.x, from.y, to.x, to.y, c, 14 * size * (1 - k)); line(from.x, from.y, to.x, to.y, l, 7 * size * (1 - k)); strokeCircle(to.x, to.y, r, c, 5); }
    else if (fx === 'whip') { line(to.x - 34 * size, to.y - 26 * size, to.x + 34 * size, to.y + 20 * size, c, 8 * (1 - k) * size); star(to.x, to.y, r * 0.5, l, 6, k); }
    else if (RINGS.has(fx)) for (let i = 0; i < 3; i++) { strokeCircle(to.x, to.y, r * (0.5 + i * 0.35), i % 2 ? l : c, 4); }
    else if (fx === 'quake') for (let i = 0; i < 6; i++) { const x = to.x + (i - 2.5) * 20 * size; line(x, to.y + 44, x + (i % 2 ? 9 : -9), to.y + 44 - 34 * size * Math.sin(Math.PI * Math.min(1, k * 1.2)), c, 6); }
    else if (fx === 'wave') for (let i = 0; i < 5; i++) { fillEllipse(to.x + (i - 2) * 22, to.y + 34 - 52 * Math.sin(Math.PI * k) * (1 - Math.abs(i - 2) * 0.25), 17, 24, i % 2 ? c : l); }
    else if (fx === 'drain') for (let i = 0; i < (big ? 8 : 5); i++) { const q = Math.max(0, Math.min(1, k * 1.3 - i * 0.05)); fillCircle(to.x - dx * q + Math.sin(i * 2) * 16 * (1 - q), to.y - dy * q + Math.cos(i * 2) * 16 * (1 - q), 6 * size, i % 2 ? l : c); }
    else if (PIECE[fx]) for (let i = 0; i < (big ? 11 : 7); i++) { const a = (i * Math.PI * 2) / (big ? 11 : 7) + 0.3; PIECE[fx](to.x + Math.cos(a) * r, to.y + Math.sin(a) * r * 0.8, 7 * size * (1 - k * 0.5), c, l, a + k * 3); }
    else { star(to.x, to.y, r, c, 8, k * 0.6); star(to.x, to.y, r * 0.6, l, 8, k * 0.6); if (fx === 'punch') { fillCircle(to.x, to.y, r * 0.34, '#fff'); strokeCircle(to.x, to.y, r * 1.15, l, 3); } }
  }
  g.restore();
}
function windUp(at, t, c, l) {  // power gathers around the attacker
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + t * 2, d = 78 * (1 - ((t * 1.6 + i * 0.13) % 1)); fillCircle(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, 4, i % 2 ? c : l); }
  strokeCircle(at.x, at.y, 30 + 26 * t, c, 2 + 4 * t); strokeCircle(at.x, at.y, 56 - 18 * t, l, 2);
}
// the ground shakes a little when a charged attack lands
export function shake(move, te, miss) {
  const k = te - TIMING.charged.hit;
  return !miss && move.kind === 'charged' && k > 0 && k < 320 ? Math.sin(k * 0.09) * 5 * (1 - k / 320) : 0;
}
