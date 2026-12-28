// The evolution (DESIGN.md §8): light gathers, two white shapes take turns, faster and faster, a flash, and the
// new Pokemon stands there and roars. Only drawing; when it happens is pet.js's.
import { g, W, CX, fillRect, fillRound, fillCircle, strokeCircle, fillEllipse, fillTri, line, textW, ctext } from './gfx.js';

// ms from the tap
export const EVO = { gather: 0, white: 1300, burst: 4700, land: 5150, voice: 5600, voice2: 7300, end: 9200 };
export const GROUND = 296;  // where its feet are
const CY = 214, part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), soft = (k) => k * k * (3 - 2 * k);
// which of the two white shapes shows at t: the turns get shorter, from 520 ms to 70
export function turnAt(t) { let at = EVO.white, d = 520, n = 0; while (at + d <= t && at < EVO.burst) { at += d; d = Math.max(70, d * 0.84); n++; } return { n, into: (t - at) / d }; }
export const VOICES = [EVO.voice, EVO.voice2];
// what is heard, and when
export const EVO_SFX = [[EVO.gather, 'evo_light'], [EVO.white, 'evo_rise'], [EVO.burst, 'evolve'], [EVO.voice, 'evo_roar'], [EVO.voice2, 'evo_roar']];

// o: { col, light: the type's colors, name, mon(which, t, { white, k }) draws 'old' | 'new' with its feet at (CX, GROUND),
//      size k; voice: ms since its last roar began, -1 before }
export function drawEvolve(t, o) {
  const after = t >= EVO.burst, open = part(t, EVO.burst, EVO.land), dark = part(t, 0, 500), v = [...VOICES].reverse().find((q) => t >= q), voice = v === undefined ? -1 : t - v;
  g.save();
  if (voice >= 0 && voice < 750) g.translate(Math.sin(t / 17) * 5 * (1 - voice / 750), Math.cos(t / 13) * 3 * (1 - voice / 750));
  if (dark < 1) g.globalAlpha = dark;
  fillRect(-10, -10, W + 20, W + 20, after ? o.col : '#17143a');
  g.globalAlpha = 1;
  const gather = part(t, 300, EVO.white), power = after ? 1 : 0.25 * gather + 0.75 * part(t, EVO.white, EVO.burst);
  // rays, slowly turning, wider the closer it comes
  g.save(); g.translate(CX, CY); g.rotate(t / (after ? 2600 : 1700)); g.globalAlpha = after ? 0.3 : 0.1 + 0.35 * power;
  for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); const w = after ? 44 : 6 + 26 * power, l = after ? 330 : 90 + 240 * power; fillTri(-w, -l, w, -l, 0, 0, after ? '#fff' : o.light); }
  g.restore();
  // the light it stands in
  for (const [r, a] of [[128, 0.16], [98, 0.22], [70, 0.3]]) { g.globalAlpha = after ? a + 0.12 : a * power; fillCircle(CX, CY, r * (after ? 1.15 : 0.6 + 0.5 * power + 0.04 * Math.sin(t / 90)), after ? '#fff' : o.light); }
  g.globalAlpha = 1;
  if (after) fillEllipse(CX, GROUND, 96, 18, 'rgba(20,18,50,0.3)');
  if (!after) {
    // sparks drawn in from all around
    for (let i = 0; i < 26; i++) {
      const life = 1100 - 450 * power, k = ((t + i * 173) % life) / life, a = i * 2.4 + k * 1.6, d = 235 * (1 - k * k);
      if (t - k * life < 0) continue;
      fillCircle(CX + Math.cos(a) * d, CY + Math.sin(a) * d, 2 + 4 * (1 - k), i % 3 ? '#fff' : o.light);
    }
    for (let i = 0; i < 3; i++) { const k = ((t + i * 400) % 1200) / 1200; g.globalAlpha = k * gather; strokeCircle(CX, CY, 210 * (1 - k) + 20, o.light, 3); g.globalAlpha = 1; }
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
  for (let i = 0; i < 4; i++) {
    const k = part(ms, i * 130, 750 + i * 130); if (k <= 0 || k >= 1) continue;
    g.globalAlpha = 1 - k; strokeCircle(CX, CY - 20, 60 + 190 * k, '#fff', 11 - 7 * k); g.globalAlpha = 1;
  }
  if (ms < 800) for (let i = 0; i < 16; i++) { const a = i * (Math.PI / 8) + 0.2, d = 118 + 60 * part(ms, 0, 800), l = 26 + (i % 3) * 12; line(CX + Math.cos(a) * d, CY - 20 + Math.sin(a) * d, CX + Math.cos(a) * (d + l), CY - 20 + Math.sin(a) * (d + l), '#fff6cf', 5); }
}
