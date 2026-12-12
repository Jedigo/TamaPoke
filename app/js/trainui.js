// Drawing for the training minigames. `s` is the session from main.js:
// { game (minigames.js), mon (right-facing sprite or null), now }.
import { UI } from './data.js';
import { W, CX, g, C, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, ctext } from './gfx.js';
import { drawPmd, PMD_IDLE, PMD_ATTACK } from './sprites.js';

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
export const DRAW = { atk: drawPowerStrike };
