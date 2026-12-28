// The evolution (DESIGN.md §8): light gathers, two white shapes take turns, faster and faster, a flash, and the
// new Pokemon stands there and roars. Only drawing; when it happens is pet.js's.
import { g, W, CX, fillRect, fillRound, fillCircle, strokeCircle, fillEllipse, textW, ctext } from './gfx.js';

// ms from the tap
export const EVO = { gather: 0, white: 1300, burst: 4700, land: 5150, voice: 5600, voice2: 7300, end: 9200 };
export const GROUND = 296;  // where its feet are
const CY = 214, part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), soft = (k) => k * k * (3 - 2 * k);
// which of the two white shapes shows at t: the turns get shorter, from 520 ms to 70
export function turnAt(t) { let at = EVO.white, d = 520, n = 0; while (at + d <= t && at < EVO.burst) { at += d; d = Math.max(70, d * 0.84); n++; } return { n, into: (t - at) / d }; }
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };  // six digits only
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
export const VOICES = [EVO.voice, EVO.voice2];
// true on the device (pack.py): it paints only what changed, so there the rays stand still and grow in pulses, and no ring crosses the screen
const CALM = false, PULSE = 350;
// what is heard, and when
export const EVO_SFX = [[EVO.gather, 'evo_light'], [EVO.white, 'evo_rise'], [EVO.burst, 'evolve'], [EVO.voice, 'evo_roar'], [EVO.voice2, 'evo_roar']];

// o: { col, light: the type's colors, name, mon(which, t, { white, k }) draws 'old' | 'new' with its feet at (CX, GROUND),
//      size k; voice: ms since its last roar began, -1 before }
export function drawEvolve(t, o) {
  const after = t >= EVO.burst, open = part(t, EVO.burst, EVO.land), dark = part(t, 0, 500), v = [...VOICES].reverse().find((q) => t >= q), voice = v === undefined ? -1 : t - v;
  g.save();
  const shake = () => { if (voice >= 0 && voice < 750) g.translate(Math.sin(t / 17) * 5 * (1 - voice / 750), Math.cos(t / 13) * 3 * (1 - voice / 750)); };
  if (!CALM) shake();
  if (dark < 1) g.globalAlpha = dark;
  fillRect(-10, -10, W + 20, W + 20, after ? o.col : '#17143a');
  g.globalAlpha = 1;
  const at = CALM ? Math.floor(t / PULSE) * PULSE : t, gather = part(at, 300, EVO.white), power = after ? 1 : 0.25 * gather + 0.75 * part(at, EVO.white, EVO.burst);
  // rays, slowly turning, wider the closer it comes, and the light it stands in. All rays in one go and in solid mixed
  // colors: this was measured on the device, where every single ray and ring takes its time
  const back = after ? o.col : '#17143a', glow = after ? '#ffffff' : o.light, w = after ? 0.13 : 0.05 + 0.08 * power, long = after ? 300 : 40 + 100 * gather + 170 * power, ray = after ? 0.3 : (0.16 + 0.34 * power) * gather, turn = CALM ? 0.16 : t / (after ? 2600 : 1700);
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = turn + (i * Math.PI) / 5; g.moveTo(CX, CY); g.lineTo(CX + Math.cos(a - w) * long, CY + Math.sin(a - w) * long); g.lineTo(CX + Math.cos(a + w) * long, CY + Math.sin(a + w) * long); g.closePath(); }
  g.fillStyle = mix(back, glow, ray); g.fill();
  for (const [r, k] of [[128, 0.12], [98, 0.28], [68, 0.5]]) fillCircle(CX, CY, r * (after ? 1.15 : 0.6 + 0.5 * power + 0.04 * Math.sin(at / 90)), mix(back, glow, ray + (0.95 - ray) * k));
  g.globalAlpha = 1;
  if (CALM) shake();
  if (after) fillEllipse(CX, GROUND, 96, 18, 'rgba(20,18,50,0.3)');
  if (!after) {
    // sparks drawn in from all around
    for (let i = 0; i < (CALM ? 10 : 16); i++) {
      const life = 1100 - 450 * power, k = ((t + i * 283) % life) / life, a = i * 2.4 + k * 1.6, d = 235 * (1 - k * k);
      if (t - k * life < 0) continue;
      fillCircle(CX + Math.cos(a) * d, CY + Math.sin(a) * d, 2.5 + 4.5 * (1 - k), i % 3 ? '#fff' : o.light);
    }
    if (!CALM) { const k = (t % 900) / 900; strokeCircle(CX, CY, 200 * (1 - k) + 24, mix(back, o.light, k * gather), 4); }
    const q = turnAt(t);
    if (t < EVO.white) {
      o.mon('old', t, { k: 1 });
      if (t > EVO.white - 500) { g.globalAlpha = soft(part(t, EVO.white - 500, EVO.white)); o.mon('old', t, { k: 1, white: true }); g.globalAlpha = 1; }
    } else o.mon(q.n % 2 ? 'new' : 'old', t, { white: true, k: 1 + 0.07 * Math.sin(Math.min(1, q.into) * Math.PI) + 0.06 * power });
    const f = part(t, EVO.burst - 260, EVO.burst); if (f) fillCircle(CX, CY, 340 * f * f, '#fff');
  } else {
    const fall = part(t, EVO.burst, EVO.land);
    // one ring runs along the ground when it lands
    const ring = part(t, EVO.land, EVO.land + 500); if (ring > 0 && ring < 1) { g.globalAlpha = 1 - ring; fillEllipse(CX, GROUND, 84 + 130 * ring, 17 + 26 * ring, 'rgba(255,255,255,0.7)'); g.globalAlpha = 1; }
    if (voice >= 0) drawRoar(voice);
    const push = voice >= 0 && voice < 700 ? 0.12 * Math.sin((voice / 700) * Math.PI) : 0;
    o.mon('new', t, { k: 1.25 - 0.25 * soft(fall) + push, voice });
    if (open < 1) { g.globalAlpha = 1 - open; fillRect(-10, -10, W + 20, W + 20, '#fff'); g.globalAlpha = 1; }
    const p = part(t, EVO.land, EVO.land + 350);
    if (p) { const n = Math.min(3.2, (3.2 * 250) / textW(o.name, 3.2)), w = textW(o.name, n) + 44, y = 384 + 30 * (1 - soft(p)); g.globalAlpha = p; fillRound(CX - w / 2, y - 25, w, 50, 25, '#fffdf4'); ctext(o.name, y - 4.25 * n, n, '#2a2a36'); g.globalAlpha = 1; }
  }
  g.restore();
}
// waves of sound out to both sides, and short strokes
function drawRoar(ms) {
  for (let i = 0; i < 2; i++) { const k = part(ms, i * 260, 850 + i * 260); if (k > 0 && k < 1) strokeCircle(CX, CY - 20, 60 + 185 * k, '#fff', 13 * (1 - k) + 2); }
  if (ms >= 800) return;
  g.beginPath(); g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = '#fff6cf';
  for (let i = 0; i < 12; i++) { const a = i * (Math.PI / 6) + 0.2, d = 118 + 60 * part(ms, 0, 800), l = 26 + (i % 3) * 12; g.moveTo(CX + Math.cos(a) * d, CY - 20 + Math.sin(a) * d); g.lineTo(CX + Math.cos(a) * (d + l), CY - 20 + Math.sin(a) * (d + l)); }
  g.stroke();
}
