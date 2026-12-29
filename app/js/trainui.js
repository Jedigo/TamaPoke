// Drawing for the training minigames. `s` is the session from main.js:
// { game (minigames.js), mon (right-facing sprite), front (habitat sprite), now }.
import { UI } from './data.js';
import { W, CX, g, C, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, ctext, drawBall } from './gfx.js';
import { drawPmd, PMD_IDLE, PMD_WALKR, PMD_ATTACK, PMD_HURT, PMD_HOP, PMD_EAT, frameAt } from './sprites.js';
import { SPOTS } from './minigames.js';
import { itemIcon } from './itemicon.js';
import { sign } from './signs.js';
import { paint } from './paint.js';

const FLOOR = 290;
function punchingBag(x, swing) {
  const top = 112, len = 128;
  if (!paint(g, 'wooden-beam', x, 95, 144)) fillRect(x - 70, 92, 140, 7, C(0x6b, 0x4a, 0x2f));
  g.save();
  g.translate(x, 96); g.rotate(-swing);
  if (paint(g, 'punching-bag', 0, 74, 150)) { g.restore(); return; }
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
      if (paint(g, 'jumping-fence', 0, 3, 38, { foot: true })) { g.restore(); continue; }
      fillRect(-k.w / 2, -k.h, 4, k.h, C(0xf4, 0xf0, 0xe4)); fillRect(k.w / 2 - 4, -k.h, 4, k.h, C(0xf4, 0xf0, 0xe4));
      fillRound(-k.w / 2 - 4, -k.h, k.w + 8, 8, 2, UI.UI_BAR_BAD); fillRound(-k.w / 2 - 4, -k.h + 14, k.w + 8, 6, 2, '#fff');
      g.restore();
    } else {  // log
      if (paint(g, 'jumping-log', x, RUN_Y + 3, 42, { foot: true })) continue;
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

// ---- Chansey's Snacks: she tosses food, the pet eats what is tapped, the heart fills
const PIX = {
  egg: ['....kkkk....', '...kwwwwk...', '..kwwwwwwk..', '..kwwppwwk..', '.kwwwppwwwk.', '.kwwwwwwwwk.', '.kwppwwwpwk.', '.kwppwwwwwk.', '.kwwwwwwwsk.', '..kwwwwwsk..', '...kssssk...', '....kkkk....'],
  rotten: ['......kk....', '.....kn.....', '..kkkknkkk..', '.kooommoook.', 'koooomoooook', 'kodooooomook', 'koooooookkok', 'kmmoooookkok', 'kommoodooodk', '.koooooooDk.', '..kDDooDDk..', '...kkkkkk...'],
  bone: ['............', '.k.....kkk..', 'kwk...kwwwk.', 'kwwk.kwkwwwk', '.kwwkwwwwwwk', '..kwwwwwwkwk', '..kwwkwwwwwk', '.kwwkkkwwwk.', 'kwwk.kwkkk..', 'kwk..kk.....', '.k..........', '............'],
  heart: ['.kkkk...kkkk.', 'krrrrk.krrrrk', 'krhhrrkrrrrrk', 'krhrrrrrrrrrk', 'krrrrrrrrrrrk', 'krrrrrrrrrrdk', '.krrrrrrrrdk.', '..krrrrrrdk..', '...krrrrdk...', '....krrdk....', '.....kdk.....', '......k......'],
};
const PIX_COL = { k: '#22222c', w: '#fbf7ee', s: '#ddd2c4', p: '#f79ab8', n: '#6b4a2f', o: '#8a9440', d: '#5f6a2a', D: '#6a5a2c', m: '#b9c46a', r: '#ee4f6b', h: '#ffc3cd' };
const pics = {};
function pix(id, empty) {  // painted once; empty: the heart without its red
  const key = id + (empty ? '0' : '');
  if (!pics[key]) {
    const rows = PIX[id], c = pics[key] = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const q = c.getContext('2d');
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { q.fillStyle = empty && r[i] !== 'k' ? '#f3ece0' : id === 'heart' && r[i] === 'd' ? '#c93652' : PIX_COL[r[i]]; q.fillRect(i, j, 1, 1); } });
  }
  return pics[key];
}
const SNACK = { egg: 'white-egg', rotten: 'rotten-apple', bone: 'fish-bone' };
function food(kind, x, y, s = 1) {  // x, y: its middle
  if (SNACK[kind] && paint(g, SNACK[kind], x, y, 44 * s)) return;
  if (!PIX[kind]) { const k = 3.6 * s; itemIcon(kind, x - 6 * k, y - 6 * k, k); return; }
  const n = 42 * s; g.drawImage(pix(kind), x - n / 2, y - n / 2, n, n);
}
function stink(x, y, now) {  // green wisps: whatever has them is not good to eat
  g.lineWidth = 3; g.strokeStyle = '#7f9a2e';
  for (const i of [-1, 0, 1]) { const a = x + i * 13, b = y - 25 - ((now / 90 + i * 5 + 15) % 9), w = 4 * Math.sin(now / 160 + i); g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + 5 + w, b - 5, a, b - 9); g.quadraticCurveTo(a - 5 - w, b - 13, a, b - 17); g.stroke(); }
}
const HELPER = { x: CX, y: 142 }, HEART = { x: CX, y: 340, s: 5 };
export function drawChanseySnacks(s) {
  const gm = s.game, c = gm.cfg, { x, y } = GUARD_AT, my = y - 34, now = s.now;
  // Chansey hops with every throw
  const h = s.helper, thrown = gm.foods.find((f) => { const q = gm.flight(f); return q > -0.25 && q < 0.6; }), up = thrown ? Math.sin(((gm.flight(thrown) + 0.25) / 0.85) * Math.PI) * 14 : 0;
  fillEllipse(HELPER.x, HELPER.y, 34 - up / 3, 8, 'rgba(0,0,0,0.22)');
  if (h) drawPmd(g, h, PMD_IDLE, HELPER.x, HELPER.y - up, now, true, false, 2);
  // the pet: eats, or feels sick
  const m = s.front, a = gm.ate, since = a ? gm.t - a.endT : 9999, sick = gm.sick > 0, eats = a && !a.bad && since > 180 && since < 900;
  fillEllipse(x, y, 36, 9, 'rgba(0,0,0,0.25)');
  if (m) drawPmd(g, m, sick && m.has(PMD_HURT) ? PMD_HURT : eats && m.has(PMD_EAT) ? PMD_EAT : PMD_IDLE, x + (sick ? 5 * Math.sin(gm.sick / 16) : 0), y, eats ? since : now, true, false, 2);
  if (sick) for (let i = 0; i < 3; i++) fillCircle(x - 24 + i * 24, my - 22 - ((now / 12 + i * 9) % 26), 6 - i % 2, 'rgba(127,154,46,0.8)');
  // what lies there, what flies
  for (const f of gm.foods) {
    const q = gm.flight(f); if (q < 0 || f.result === 'gone') continue;
    const [dx, dy] = SPOTS[f.spot], tx = x + dx, ty = my + dy;
    if (f.result) {  // into the mouth
      const e = (gm.t - f.endT) / 200; if (e < 1) food(f.kind, tx + (x - tx) * e, ty + (my - ty) * e - Math.sin(e * Math.PI) * 20, 1 - 0.4 * e);
      continue;
    }
    if (q < 1) { const px = HELPER.x + (tx - HELPER.x) * q, py = HELPER.y - 30 + (ty - HELPER.y + 30) * q - Math.sin(q * Math.PI) * 60; food(f.kind, px, py); if (f.bad) stink(px, py, now); continue; }
    const left = gm.left(f), blink = left < 0.3 && Math.floor(now / 110) % 2;
    if (!f.bad) fillCircle(tx, ty, 32, 'rgba(255,255,255,0.45)');
    fillEllipse(tx, ty + 20, 18, 5, 'rgba(0,0,0,0.2)');
    if (blink) g.globalAlpha = 0.45;
    food(f.kind, tx, ty - Math.abs(Math.sin((q - 1) * 5)) * 9 * Math.max(0, 1.6 - q)); if (f.bad) stink(tx, ty, now);
    g.globalAlpha = 1;
  }
  // the heart
  const H = HEART, w = 13 * H.s, k = 12 * H.s, beat = a && !a.bad && since < 420 ? 1 + 0.16 * Math.sin((since / 420) * Math.PI) : 1, W1 = w * beat, H1 = k * beat, X = H.x - W1 / 2, Y = H.y - H1 / 2, rows = gm.fill ? 1 + Math.max(2, Math.round(gm.score() * 11)) : 0;  // the first bite shows too
  g.drawImage(pix('heart', true), X, Y, W1, H1);
  if (rows) g.drawImage(pix('heart'), 0, 12 - rows, 13, rows, X, Y + (H1 * (12 - rows)) / 12, W1, (H1 * rows) / 12);
  if (gm.state === 'ready') {  // the rule as a picture: yes, no
    for (const [k2, sx, id] of [['check', -84, 'pecha'], ['cross', 84, 'bone']]) {
      fillRound(x + sx - 38, my - 40, 76, 104, 16, 'rgba(255,255,255,0.92)'); food(id, x + sx, my - 4); if (id === 'bone') stink(x + sx, my, now); sign(k2, x + sx, my + 42, 12, k2 === 'check' ? UI.UI_BAR_OK : UI.UI_BAR_BAD);
    }
  }
}

export const DRAW = { atk: drawPowerStrike, spe: drawObstacleCourse, def: drawGuardPractice, hp: drawChanseySnacks };
