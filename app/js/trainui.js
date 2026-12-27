// Drawing for the training minigames. `s` is the session from main.js:
// { game (minigames.js), mon (right-facing sprite), front (habitat sprite), now }.
import { UI } from './data.js';
import { W, CX, g, C, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, ctext, drawBall } from './gfx.js';
import { drawPmd, PMD_IDLE, PMD_WALKR, PMD_ATTACK, PMD_HURT, PMD_HOP, frameAt } from './sprites.js';

const FLOOR = 290;
function punchingBag(x, swing) {
  const top = 112, len = 128;
  fillRect(x - 70, 92, 140, 7, C(0x6b, 0x4a, 0x2f));
  g.save();
  g.translate(x, 96); g.rotate(-swing);
  fillRect(-2, 0, 4, top - 96 + 4, UI.UI_INK);
  fillRound(-30, top - 96, 60, len, 20, C(0xc4, 0x8a, 0x4a));
  fillRect(-30, top - 96 + 34, 60, 8, C(0x8f, 0x5d, 0x2c));
  fillRect(-30, top - 96 + 88, 60, 8, C(0x8f, 0x5d, 0x2c));
  strokeRound(-30, top - 96, 60, len, 20, UI.UI_INK);
  g.restore();
}

export function drawPowerStrike(s) {
  const gm = s.game, c = gm.cfg, hitAt = 170, striking = gm.state === 'strike';
  const power = gm.last === 'perfect' ? 1 : gm.last === 'good' ? 0.55 : 0.12;
  // the bag swings after the blow lands
  const k = striking ? Math.max(0, gm.t - hitAt) : 0;
  const swing = striking && gm.t > hitAt ? power * 0.6 * Math.sin(k / 95) * Math.exp(-k / 420) : 0;
  fillEllipse(300, FLOOR, 34, 8, 'rgba(0,0,0,0.18)');
  punchingBag(300, swing);
  const lunge = striking && gm.t < hitAt * 2 ? Math.sin((gm.t / (hitAt * 2)) * Math.PI) * 46 : 0;
  fillEllipse(170 + lunge, FLOOR, 34, 9, 'rgba(0,0,0,0.25)');
  if (s.mon) drawPmd(g, s.mon, striking && s.mon.has(PMD_ATTACK) ? PMD_ATTACK : PMD_IDLE, 170 + lunge, FLOOR, striking ? gm.t : s.now, !striking, false, 3);
  if (striking && gm.t > hitAt) {
    const perfect = gm.last === 'perfect', miss = gm.last === 'miss';
    if (!miss && k < 260) for (let i = 0; i < 2; i++) strokeCircle(272, 190, 12 + k / 7 + i * 8, perfect ? '#ffd94d' : '#fff', 3);
    ctext(miss ? 'WEAK...' : perfect ? 'PERFECT!' : 'GOOD!', 74 - Math.min(10, k / 20), 2.8, miss ? '#fff' : perfect ? '#ffd94d' : '#c8f5cf');
  } else if (gm.state === 'ready') ctext('GET READY', 66, 2.6, '#fff');

  // timing bar
  const x = 83, w = 300, y = 322, h = 30;
  fillRound(x - 8, y - 8, w + 16, h + 16, 16, 'rgba(255,255,255,0.92)');
  fillRound(x, y, w, h, 8, UI.UI_TRACK);
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 8); g.clip();
  fillRect(x + (gm.zone - c.zone) * w, y, 2 * c.zone * w, h, UI.UI_BAR_OK);
  fillRect(x + (gm.zone - c.perfect) * w, y, 2 * c.perfect * w, h, '#ffd94d');
  g.restore();
  const mx = x + gm.pos * w;
  fillRound(mx - 3, y - 6, 6, h + 12, 3, UI.UI_INK);
  fillTri(mx - 8, y - 14, mx + 8, y - 14, mx, y - 4, UI.UI_INK);
  // one dot per strike
  for (let i = 0; i < c.strikes; i++) {
    const r = gm.results[i], dx = CX + (i - (c.strikes - 1) / 2) * 24;
    fillCircle(dx, 380, 8, r === 'perfect' ? '#ffd94d' : r === 'good' ? UI.UI_BAR_OK : r ? UI.UI_BAR_BAD : 'rgba(255,255,255,0.6)');
    strokeCircle(dx, 380, 8, UI.UI_INK, 1.5);
  }
}
// ---- Obstacle Course: side view, the ground scrolls
const RUN_X = 130, RUN_Y = 300;
export function drawObstacleCourse(s) {
  const gm = s.game, c = gm.cfg;
  fillRect(0, RUN_Y - 8, W, W, C(0xc9, 0xa2, 0x6b));
  fillRect(0, RUN_Y - 8, W, 5, C(0x8f, 0x6a, 0x3c));
  for (let i = 0; i < 9; i++) {  // ground marks show the speed
    const x = ((i * 62 - gm.run) % 558 + 558) % 558 - 40;
    fillRound(x, RUN_Y + 18 + (i % 3) * 22, 26, 5, 2, C(0xb0, 0x88, 0x52));
  }
  for (const h of gm.hurdles) {
    const x = RUN_X + h.x, k = c.kinds[h.kind];
    if (x < -50 || x > W + 50) continue;
    if (h.kind === 0) {  // fence
      const tilt = h.hit ? 0.9 : 0;
      g.save(); g.translate(x, RUN_Y); g.rotate(tilt);
      fillRect(-k.w / 2, -k.h, 4, k.h, C(0xf4, 0xf0, 0xe4)); fillRect(k.w / 2 - 4, -k.h, 4, k.h, C(0xf4, 0xf0, 0xe4));
      fillRound(-k.w / 2 - 4, -k.h, k.w + 8, 8, 2, UI.UI_BAR_BAD); fillRound(-k.w / 2 - 4, -k.h + 14, k.w + 8, 6, 2, '#fff');
      g.restore();
    } else {  // log
      fillRound(x - k.w / 2, RUN_Y - k.h, k.w, k.h, 10, C(0x8a, 0x5a, 0x34));
      strokeRound(x - k.w / 2, RUN_Y - k.h, k.w, k.h, 10, UI.UI_INK, 1.5);
      fillCircle(x + k.w / 2 - 9, RUN_Y - k.h / 2, 7, C(0xd9, 0xb3, 0x7a));
    }
  }
  const up = gm.height, sh = 30 - up / 6, hurt = gm.stumble > 0;
  fillEllipse(RUN_X, RUN_Y, sh, 7, 'rgba(0,0,0,0.28)');
  const hop = up > 0 && !hurt && s.mon ? s.mon.acts[PMD_HOP] : null;
  if (hop) {  // its own jump; how high it is at each moment is the game's, so what you see is what clears the bar
    drawPmd(g, s.mon, PMD_HOP, RUN_X, RUN_Y - up, 0, false, false, 2, { frame: frameAt(hop, (gm.jump / c.jumpMs) * hop.total, false), lift: 0 });
  } else if (s.mon) {
    const act = hurt && s.mon.has(PMD_HURT) ? PMD_HURT : s.mon.has(PMD_WALKR) ? PMD_WALKR : PMD_IDLE;
    const bob = gm.state === 'run' && !up && !hurt ? Math.abs(Math.sin(gm.run / 22)) * 5 : 0;
    // the battle set may have no walk: then the habitat sprite walks right
    const m = act === PMD_IDLE && s.front && s.front.has(PMD_WALKR) ? s.front : s.mon;
    drawPmd(g, m, m === s.front ? PMD_WALKR : act, RUN_X + (hurt ? 4 * Math.sin(gm.stumble / 18) : 0), RUN_Y - up - bob, s.now * 1.4, true, false, 2);
  }
  const left = gm.hurdles.length;
  ctext(`${gm.cleared}/${left}`, 66, 3, '#fff');
}

// ---- Guard Practice: front view, Pokeballs from three sides, rolling as they fly
export const GUARD_AT = { x: CX, y: 262 };
const BALL_S = 3, BALL_R = 6 * BALL_S;
const FROM = { left: [-1, 0], right: [1, 0], top: [0, -1] };
const spin = (b, k) => (b.side === 'right' ? 1 : -1) * (1 - k) * 7;  // upright when it arrives
export function drawGuardPractice(s) {
  const gm = s.game, c = gm.cfg, { x, y } = GUARD_AT, body = 34, reach = 58;
  for (const [dx, dy] of Object.values(FROM)) fillCircle(x + dx * 150, y - body + dy * 128, 17, 'rgba(255,255,255,0.28)');
  fillEllipse(x, y, 36, 9, 'rgba(0,0,0,0.25)');
  const m = s.front, hurt = gm.hurt > 0;
  if (m) drawPmd(g, m, hurt && m.has(PMD_HURT) ? PMD_HURT : PMD_IDLE, x + (hurt ? 5 * Math.sin(gm.hurt / 16) : 0), y, s.now, true, false, 2);
  const side = gm.guarding();
  if (side) {
    const [dx, dy] = FROM[side], a = Math.atan2(dy, dx);
    g.beginPath(); g.arc(x, y - body, reach, a - 0.62, a + 0.62); g.lineWidth = 11; g.strokeStyle = '#7bd3ff'; g.stroke();
    g.beginPath(); g.arc(x, y - body, reach + 4, a - 0.55, a + 0.55); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke();
  }
  for (const b of gm.balls) {
    const [dx, dy] = FROM[b.side], k = gm.progress(b);
    if (b.result) {  // bounces off, or bursts on the pet
      const e = (gm.t - b.endT) / 300;
      if (e > 1) continue;
      if (b.result === 'block') { const d = reach + BALL_R + e * 70; g.globalAlpha = 1 - e; drawBall(x + dx * d + dy * e * 30, y - body + dy * d - e * 24, spin(b, 1) - e * 5, BALL_S); g.globalAlpha = 1; }
      else strokeCircle(x + dx * 24, y - body + dy * 24, 10 + e * 26, UI.UI_BAR_BAD, 3);
      continue;
    }
    if (k < 0 || gm.state === 'ready') continue;
    const d = reach + BALL_R + (1 - k) * 160;
    drawBall(x + dx * d, y - body + dy * d, spin(b, k), BALL_S);
  }
  ctext(`${gm.blocked}/${c.balls}`, 350, 2.6, '#fff');
}

// ---- Endurance: a ring closes on a circle, on the beat
export function drawEndurance(s) {
  const gm = s.game, c = gm.cfg, x = CX, y = 196, R = 46, n = gm.state === 'ready' ? null : gm.next();
  const since = gm.t - gm.lastT, flash = gm.state !== 'ready' && since < 260;
  const col = gm.last === 'perfect' ? '#ffd94d' : gm.last === 'good' ? UI.UI_BAR_OK : UI.UI_BAR_BAD;
  fillCircle(x, y - 52, R, flash ? col : 'rgba(255,255,255,0.5)');
  strokeCircle(x, y - 52, R, '#fff', 4);
  if (n) {
    strokeCircle(x, y - 52, R + (1 - n.k) * 70, n.beat.count ? 'rgba(255,255,255,0.5)' : '#fff', 4);
    if (n.beat.count) ctext(String(n.beat.count), y - 72, 4.4, UI.UI_INK);
  }
  if (flash) ctext({ perfect: 'PERFECT', good: 'GOOD', miss: 'MISSED', early: 'TOO FAST' }[gm.last] || '', y - 60, 1.7, gm.last === 'perfect' ? UI.UI_INK : '#fff');
  // squats: down on the beat, up in between
  const m = s.front, k = n ? n.k : 0.5, down = Math.pow(Math.abs(Math.cos(k * Math.PI)), 3), fy = 326;
  fillEllipse(x, fy, 36, 9, 'rgba(0,0,0,0.25)');
  if (m) { g.save(); g.translate(0, fy); g.scale(1, 1 - 0.2 * down); g.translate(0, -fy); drawPmd(g, m, PMD_IDLE, x, fy, s.now, true, false, 2); g.restore(); }
  const real = gm.beats.slice(c.countIn);
  real.forEach((b, i) => fillCircle(x + (i - (real.length - 1) / 2) * 17, 362, 6,
    b.grade === 'perfect' ? '#ffd94d' : b.grade === 'good' ? UI.UI_BAR_OK : b.grade ? UI.UI_BAR_BAD : 'rgba(255,255,255,0.6)'));
}

export const DRAW = { atk: drawPowerStrike, spe: drawObstacleCourse, def: drawGuardPractice, hp: drawEndurance };
