// Combat V2 (DESIGN.md §18): what its battles, moves and trainers look like. Drawing only, all in code; main.js
// calls it while RULES.v2.on. Pictures before words: every kind of move and every condition has a sign.
import { g, CX, CY, W, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, line, text, textW, ctext, CALM } from './gfx.js';
import { UI } from './data.js';
import { typeIcon, button, TYPE_COL } from './typeui.js';
import { sign, backSign, okSign, GOOD, INK } from './signs.js';
import { TIMING } from './fightmove.js';
import { RULES } from './rules.js';
import { BOOK, kitOf, unlocked, learnset, equip } from './movebook.js';
import { big, arrow, onArrow, CREAM } from './bigui.js';
import { LOOKS } from './movetext.js';
import { paint } from './paint.js';
import { hasTrainer, stand } from './trainerpic.js';
import { STYLES, GOALS, BADGES, trainerAt, isChampion, last } from './journey.js';

const GREY = '#6c6a72', poly = (pts, c) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = c; g.fill(); };
const shield = (x, y, r, c) => poly([[x, y - r], [x + r * 0.85, y - r * 0.65], [x + r * 0.72, y + r * 0.3], [x, y + r], [x - r * 0.72, y + r * 0.3], [x - r * 0.85, y - r * 0.65]], c);
const plus = (x, y, r, c) => { fillRect(x - r * 0.3, y - r * 0.85, r * 0.6, r * 1.7, c); fillRect(x - r * 0.85, y - r * 0.3, r * 1.7, r * 0.6, c); };
const chevron = (x, y, r, c) => { g.beginPath(); g.moveTo(x - r * 0.45, y - r * 0.7); g.lineTo(x + r * 0.35, y); g.lineTo(x - r * 0.45, y + r * 0.7); g.strokeStyle = c; g.lineWidth = r * 0.42; g.lineJoin = 'round'; g.stroke(); };
const burst = (x, y, r, c, n = 8) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * 0.5 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c);
const drop = (x, y, r, c) => { fillCircle(x, y + r * 0.25, r * 0.65, c); fillTri(x - r * 0.55, y + r * 0.02, x + r * 0.55, y + r * 0.02, x, y - r, c); };
const zz = (x, y, r, c) => { for (const [dx, dy, s] of [[-0.35, 0.25, 0.55], [0.45, -0.45, 0.4]]) { const a = x + dx * r - s * r * 0.8, b = y + dy * r - s * r * 0.8, d = s * r * 1.6, w = Math.max(1.5, r * 0.2); line(a, b, a + d, b, c, w); line(a + d, b, a, b + d, c, w); line(a, b + d, a + d, b + d, c, w); } };

// white picture on a color, by kind of move (role) and by condition
const MARK = {
  steady: ['#8b8794', (x, y, r) => { strokeCircle(x, y, r * 0.55, '#fff', r * 0.22); fillCircle(x, y, r * 0.2, '#fff'); }], power: ['#c8442c', (x, y, r) => burst(x, y, r * 0.8, '#fff')],
  quick: ['#2c93c9', (x, y, r) => { chevron(x - r * 0.25, y, r * 0.75, '#fff'); chevron(x + r * 0.3, y, r * 0.75, '#fff'); }], build: ['#7a5cf0', (x, y, r) => sign('star', x, y, r * 0.75, '#fff', true)],
  status: ['#9a4aa0', (x, y, r) => { g.beginPath(); for (let i = 0; i < 22; i++) { const a = i * 0.5, d = (r * 0.72 * i) / 21; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } g.strokeStyle = '#fff'; g.lineWidth = r * 0.2; g.stroke(); }],
  guard: ['#3f78c0', (x, y, r) => shield(x, y, r * 0.72, '#fff')], focus: ['#e07b1c', (x, y, r) => sign('up', x, y, r * 0.68, '#fff', true)], heal: ['#2f9a55', (x, y, r) => plus(x, y, r * 0.72, '#fff')],
  team: ['#d8548a', (x, y, r) => { for (const k of [-1, 1]) { fillCircle(x + k * r * 0.32, y - r * 0.25, r * 0.25, '#fff'); fillEllipse(x + k * r * 0.32, y + r * 0.35, r * 0.3, r * 0.32, '#fff'); } }],
  poison: ['#9a4aa0', (x, y, r) => drop(x, y, r * 0.72, '#fff')], burn: ['#e5702a', (x, y, r) => { drop(x, y, r * 0.8, '#fff'); fillCircle(x, y + r * 0.32, r * 0.26, '#e5702a'); }],
  para: ['#cf9a09', (x, y, r) => sign('bolt', x, y, r * 0.75, '#fff', true)], sleep: ['#6d6fc4', (x, y, r) => zz(x, y, r * 0.8, '#fff')], endure: ['#d0483a', (x, y, r) => sign('heart', x, y, r * 0.65, '#fff', true)],
  decoy: ['#8a6a48', (x, y, r) => { fillCircle(x, y + r * 0.15, r * 0.5, '#fff'); for (const k of [-1, 1]) { fillTri(x + k * r * 0.5, y - r * 0.75, x + k * r * 0.05, y - r * 0.2, x + k * r * 0.5, y, '#fff'); fillCircle(x + k * r * 0.18, y + r * 0.1, r * 0.09, '#8a6a48'); } }],
  hazard: ['#7a6040', (x, y, r) => { for (const k of [-0.5, 0, 0.5]) fillTri(x + (k - 0.24) * r, y + r * 0.5, x + (k + 0.24) * r, y + r * 0.5, x + k * r, y - r * (k ? 0.25 : 0.65), '#fff'); }],
  tired: ['#8b8794', (x, y, r) => sign('dots', x, y, r * 0.7, '#fff', true)],
};
MARK.drum = MARK.focus; MARK.cheer = MARK.focus; MARK.cover = MARK.guard; MARK.mend = MARK.heal; MARK.relay = MARK.build; MARK.jam = ['#4d4a5c', (x, y, r) => { sign('star', x, y, r * 0.7, '#fff', true); line(x - r * 0.6, y + r * 0.6, x + r * 0.6, y - r * 0.6, '#d0483a', r * 0.25); }];
export function mark(id, x, y, r) { const m = MARK[id]; if (!m) return; fillCircle(x, y, r + Math.max(1.2, r * 0.12), '#fff'); fillCircle(x, y, r, m[0]); m[1](x, y, r); }
const colOf = (id) => (MARK[id] ? MARK[id][0] : '#fff');
const styleSign = (style, x, y, r) => mark({ speed: 'quick', wall: 'guard', status: 'status', power: 'power', heal: 'heal', team: 'team', mix: 'steady' }[style], x, y, r);

// ---- how long each event is shown
export const evTime = (e) => (e.kind === 'poison' || e.kind === 'burn' ? 620 : e.kind === 'asleep' || e.kind === 'tired' ? 850 : BOOK[e.move].job ? 1200 : TIMING[BOOK[e.move].kind].end + (e.gave || e.heal ? 150 : 0));
export const isPlain = (e) => !!e.move && !BOOK[e.move].job;   // an attack: shown as before, with accents

// a move without damage. from: who uses it, to: the other one
export function drawTactic(m, from, to, te, ev) {
  const c = TYPE_COL[m.type], id = m.job, k = te / 1050; if (k > 1) return;
  const atOther = ['poison', 'burn', 'para', 'sleep', 'hazard', 'jam'].includes(id), failed = ev.kind === 'dodge';
  g.save();
  if (te < 420) for (let i = 0; i < 9; i++) { const a = (i * Math.PI * 2) / 9 + te / 180, d = 50 * (1 - te / 420) + 14; fillCircle(from.x + Math.cos(a) * d, from.y + Math.sin(a) * d, 4, i % 2 ? c : '#fff'); }  // it gathers itself
  const t = Math.max(0, (te - 300) / 750), fade = Math.min(1, (1 - t) * 3); g.globalAlpha = Math.max(0, fade);
  if (t > 0 && atOther) {  // a cloud, a spark or a dream floats over
    for (let i = 0; i < 8; i++) { const q = Math.max(0, Math.min(1, t * 2.2 - i * 0.07)), x = from.x + (to.x - from.x) * q, y = from.y + (to.y - from.y) * q - Math.sin(q * Math.PI) * 26 + Math.sin(i * 2 + te / 140) * 9; if (q > 0 && (q < 1 || !failed)) { g.globalAlpha = Math.max(0, fade) * 0.75; fillCircle(x + Math.cos(i * 2.4) * 22 * q, y + Math.sin(i * 1.7) * 18 * q, 7 + (i % 3) * 3, i % 2 ? colOf(id) : c); } }
    g.globalAlpha = Math.max(0, fade);
    if (id === 'hazard' && t > 0.45) for (let i = -3; i <= 3; i++) fillTri(to.x + i * 15 - 7, to.y + 48, to.x + i * 15 + 7, to.y + 48, to.x + i * 15, to.y + 48 - 20 * Math.min(1, (t - 0.45) * 4), i % 2 ? '#8a7350' : '#6b563a');
  } else if (t > 0) {
    const q = Math.min(1, t * 2.4), r = 58 * q;
    if (id === 'guard' || id === 'cover' || id === 'endure') { g.globalAlpha *= 0.35; fillCircle(from.x, from.y, r, colOf(id)); g.globalAlpha = Math.max(0, fade); strokeCircle(from.x, from.y, r, '#fff', 4); strokeCircle(from.x, from.y, r - 6, colOf(id), 3); }
    else if (id === 'focus' || id === 'drum' || id === 'cheer') for (let i = 0; i < 6; i++) { const u = (t * 1.6 + i * 0.17) % 1; sign('up', from.x + (i - 2.5) * 19, from.y + 44 - u * 96, 9, i % 2 ? '#ffd35a' : '#e07b1c', true); }
    else if (id === 'heal' || id === 'rest' || id === 'mend') for (let i = 0; i < 7; i++) { const u = (t * 1.4 + i * 0.15) % 1; plus(from.x + Math.sin(i * 2.3) * 40, from.y + 40 - u * 88, 9, i % 2 ? '#8ce0a4' : GOOD); }
    else if (id === 'decoy') { g.globalAlpha *= 0.8; mark('decoy', from.x + 34, from.y - 10, 20 * q); }
    else for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + t * 3; sign('star', from.x + Math.cos(a) * r, from.y + Math.sin(a) * r * 0.8, 8, '#b7a2ff', true); }
  }
  g.restore();
}
// what makes a kind of attack look its own, over the drawing every attack has (battlefx.js)
export function drawAccent(m, from, to, te, ev) {
  const T = TIMING[m.kind], go = te - T.start, k = te - T.hit, dx = to.x - from.x, dy = to.y - from.y, miss = ev.kind === 'dodge';
  g.save();
  if (m.role === 'quick' && go > 0 && go < 420) for (let i = 0; i < 6; i++) { const q = go / 420 - i * 0.06; if (q > 0) line(from.x + dx * q - dy * 0.05 * (i - 2.5), from.y + dy * q + dx * 0.05 * (i - 2.5), from.x + dx * (q - 0.16) - dy * 0.05 * (i - 2.5), from.y + dy * (q - 0.16) + dx * 0.05 * (i - 2.5), 'rgba(255,255,255,0.85)', 3); }
  if (m.role === 'power' && te < T.hit && te > T.start - 200) { const q = 1 - (T.hit - te) / (T.hit - T.start + 200); strokeCircle(from.x, from.y, 60 * (1 - q) + 22, '#ffb09a', 5 * q + 1); }
  if (!miss && k > 0 && k < 460) {
    const q = k / 460; g.globalAlpha = 1 - q;
    if (m.role === 'power') { burst(to.x, to.y, 30 + 46 * q, '#fff3c4', 10); burst(to.x, to.y, 18 + 34 * q, '#e8553a', 10); for (let i = 0; i < 7; i++) { const a = i * 0.9; fillRect(to.x + Math.cos(a) * 70 * q - 4, to.y + Math.sin(a) * 56 * q - 4 + 40 * q * q, 8, 8, '#8a7350'); } }
    if (ev.crit) for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; line(to.x + Math.cos(a) * 24, to.y + Math.sin(a) * 24, to.x + Math.cos(a) * (40 + 60 * q), to.y + Math.sin(a) * (40 + 60 * q), '#ffd84a', 5 * (1 - q) + 1); }
    if (ev.eff === 'super') { strokeCircle(to.x, to.y, 26 + 70 * q, '#fff', 7 * (1 - q)); strokeCircle(to.x, to.y, 18 + 56 * q, TYPE_COL[m.type], 5 * (1 - q)); }
    if (m.gain > 25) for (let i = 0; i < 5; i++) { const u = Math.min(1, q * 1.5 + i * 0.06); sign('star', to.x - dx * u + Math.sin(i * 2) * 18, to.y - dy * u, 7, '#b7a2ff', true); }
  }
  g.restore();
}
// numbers and signs that rise: [{ who, text, col, sign }] at `spots`
export function drawPops(list, spots, k) {
  const seen = [0, 0];
  for (const p of list) {
    const at = spots[p.who], n = seen[p.who]++, y = at.y - 26 - Math.min(30, k / 12) + n * 24, w = p.text ? textW(p.text, 1.9) : 0, x = at.x + (p.side || 0) - (w + (p.sign ? 28 : 0)) / 2;
    if (p.sign) mark(p.sign, x + 12, y + 7, 12);
    if (p.text) { const tx = x + (p.sign ? 28 : 0); for (const [ox, oy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 2]]) text(p.text, tx + ox, y + oy, 1.8, '#1b1b25'); text(p.text, tx, y, 1.8, p.col || '#fff'); }
  }
}
// what is on somebody, beside its box; and on its body
export function drawStates(on, x, y, way = 1) { on.slice(0, 3).forEach((id, i) => mark(id, x, y + way * i * 27, 12)); }
export function drawAura(on, at, now) {
  g.save();
  if (on.includes('guard')) { g.globalAlpha = 0.16 + 0.05 * Math.sin(now / 300); fillCircle(at.x, at.y, 56, '#5fa2ee'); g.globalAlpha = 0.6; strokeCircle(at.x, at.y, 56, '#bfe0ff', 2.5); }
  if (on.includes('focus')) { g.globalAlpha = 0.75; for (let i = 0; i < 3; i++) { const u = (now / 900 + i / 3) % 1; sign('up', at.x + (i - 1) * 32, at.y + 38 - u * 66, 6, '#ffb347', true); } }
  g.globalAlpha = 0.9;
  if (on.includes('sleep')) for (let i = 0; i < 2; i++) { const u = (now / 1500 + i / 2) % 1; g.globalAlpha = 1 - u; zz(at.x + 26 + u * 16, at.y - 34 - u * 30, 9 + u * 6, '#e8e8ff'); }
  if (on.includes('poison')) for (let i = 0; i < 3; i++) { const u = (now / 1300 + i / 3) % 1; g.globalAlpha = 0.8 * (1 - u); fillCircle(at.x + Math.sin(i * 2.6) * 30, at.y + 20 - u * 56, 5, '#b565c0'); }
  if (on.includes('burn')) for (let i = 0; i < 3; i++) { const u = (now / 800 + i / 3) % 1; g.globalAlpha = 0.85 * (1 - u); drop(at.x + (i - 1) * 26, at.y + 26 - u * 40, 8 * (1 - u * 0.5), i % 2 ? '#ffd35a' : '#e5702a'); }
  if (on.includes('para') && Math.floor(now / 170) % 4 === 0) for (const s of [-1, 1]) { const x = at.x + s * 38; line(x, at.y - 18, x + 8 * s, at.y - 4, '#ffe45c', 3); line(x + 8 * s, at.y - 4, x, at.y + 4, '#ffe45c', 3); line(x, at.y + 4, x + 8 * s, at.y + 18, '#ffe45c', 3); }
  g.restore();
}
export function shakeOf(m, te, ev) { const k = te - TIMING[m.kind].hit; return ev.kind === 'hit' && k > 0 && k < 300 && (m.role === 'power' || ev.crit) ? Math.sin(k * 0.1) * 5 * (1 - k / 300) : 0; }

// ---- somebody comes in: a ball flies in and opens. Returns how big the Pokemon is shown (0..1)
export const BALL_MS = 620;
export function comesIn(t, at, side) {
  if (t < 0) return 0;
  if (t < BALL_MS) {
    const q = t / BALL_MS, x = at.x + (side ? 1 : -1) * 190 * (1 - q), y = at.y - 40 - Math.sin(q * Math.PI) * 90; g.save(); g.translate(x, y); g.rotate(q * 12 * (side ? -1 : 1));
    fillCircle(0, 0, 14, '#2a2a36'); g.beginPath(); g.arc(0, 0, 12, Math.PI, 0); g.fillStyle = '#e0483a'; g.fill(); g.beginPath(); g.arc(0, 0, 12, 0, Math.PI); g.fillStyle = '#fff'; g.fill(); fillRect(-12, -1.5, 24, 3, '#2a2a36'); fillCircle(0, 0, 4, '#fff'); g.restore(); return 0;
  }
  const q = Math.min(1, (t - BALL_MS) / 380);
  if (q < 1) { g.save(); g.globalAlpha = 1 - q; fillCircle(at.x, at.y - 40, 30 + 60 * q, '#fff'); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; sign('star', at.x + Math.cos(a) * 90 * q, at.y - 40 + Math.sin(a) * 80 * q, 8, '#ffe08a', true); } g.restore(); }
  return 0.35 + 0.65 * q;
}
// what was left for it: signs with a word, for a moment
const CAME = { relay: ['CHARGE!', 'build'], mend: ['HEALED!', 'heal'], cover: ['PROTECTED!', 'guard'], cheer: ['CHEERED ON!', 'focus'], hazard: ['OUCH!', 'hazard'], jam: ['BLOCKED!', 'jam'] };
export function drawCame(list, at, t) { list.filter((c) => CAME[c.kind]).forEach((c, i) => { const [s, id] = CAME[c.kind], w = textW(s, 1.9) + 44, x = Math.max(44, Math.min(422 - w, at.x - w / 2)), y = at.y + 8 + i * 34 - Math.min(8, t / 40); fillRound(x, y, w, 31, 15, colOf(id)); mark(id, x + 17, y + 15, 11); text(s, x + 34, y + 7, 1.9, '#fff'); }); }

// ---- the moves of a Pokemon (stat card): its three, and what to put in each place
const SLOT = (i) => ({ x: 72, y: 104 + i * 66, w: 322, h: 60 }), AUTO = { x: 123, y: 306, w: 220, h: 44 }, ROW = (i) => ({ x: 66, y: 68 + i * 88, w: 334, h: 78 }), PER = 3;
const PREV = { x: 118, y: 366 }, NEXT = { x: 348, y: 366 }, USE = { x: CX - 110, y: 288, w: 220, h: 74 }, hit = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
// what a move does in a fight: [picture, words], from its numbers. null: nothing special, just the hit
export function does(m) {
  const V = RULES.v2, often = (c) => (c >= 0.45 ? 'Often' : 'Sometimes'), verb = { poison: 'poisons', burn: 'burns', para: 'numbs' };
  const of = { poison: 'the foe loses HP every turn', burn: 'the foe gets weaker', para: 'the foe gets slow' };
  if (m.job) return [m.job, { poison: 'The foe loses HP every turn.', burn: 'The foe gets weaker and loses a bit of HP.', para: 'The foe gets slow.', sleep: 'The foe sleeps for a turn or two.', guard: `Hits hurt only half as much for ${V.guard.turns} turns.`, focus: `Its attacks hit harder for ${V.focus.turns} turns.`,
    heal: 'Gets back some of its HP.', relay: 'The next teammate starts charged up.', cover: 'The next teammate gets hurt less.', mend: 'The next teammate gets HP back.', cheer: 'The next teammate hits harder.', hazard: 'Hurts the next foe that comes in.', jam: 'The next foe starts with less charge.',
    endure: 'One big hit can not knock it out.', decoy: 'Costs some HP. The doll takes the hits.', rest: 'Sleeps, but gets a lot of HP back.', drum: `Costs some HP. Hits twice as hard for ${V.drum.turns} turns.` }[m.job]];
  if (m.cond) return [m.cond[0], `${often(m.cond[1])} ${verb[m.cond[0]]}: ${of[m.cond[0]]}.`];
  if (m.last) return ['tired', 'But then it faints.']; if (m.tired) return ['tired', 'But then it must rest for a turn.']; if (m.recoil) return ['endure', 'But it hurts itself a little.']; if (m.brave) return ['endure', 'Stronger when it has little HP left.'];
  if (m.need) return ['quick', 'Ready sooner than other big attacks.']; if (m.sure) return ['steady', 'Never misses.']; if (m.crit) return ['power', 'Often hits extra hard.']; if (m.drain) return ['heal', 'Gets some HP back with each hit.']; if (m.preys) return ['status', 'Extra strong on a sick or sleepy foe.'];
  return { power: ['power', 'Hits hard, but sometimes misses.'], quick: ['quick', 'Hits first, and is soon ready again.'], build: ['build', 'Fills the big attack faster.'] }[m.role] || null;
}
function moveRow(m, r, on, lock = 0) {  // what kind of move, its name, its type
  const tall = r.h > 70, mid = r.y + r.h / 2;
  fillRound(r.x, r.y, r.w, r.h, tall ? 20 : 14, lock ? '#e6e1d2' : '#fff'); strokeRound(r.x, r.y, r.w, r.h, tall ? 20 : 14, on ? GOOD : lock ? UI.UI_TRACK : TYPE_COL[m.type], on ? 6 : tall ? 3 : 2);
  g.globalAlpha = lock ? 0.45 : 1; mark(m.role, r.x + (tall ? 40 : 27), mid, tall ? 23 : 16); g.globalAlpha = 1;
  const x = r.x + (tall ? 76 : 54), n = fitN(m.name, tall ? 2.4 : 2.2, tall ? 186 : 196); text(m.name, x, mid - 4.25 * n, n, lock ? GREY : INK);
  if (lock) { const l = `Lv ${lock}`; text(l, r.x + r.w - 12 - textW(l, 1.9), mid - 8, 1.9, GREY); } else typeIcon(m.type, r.x + r.w - (tall ? 34 : 24), mid, tall ? 16 : 13);
  if (on) { fillCircle(r.x + r.w - 14, r.y + 10, 17, '#fff'); sign('check', r.x + r.w - 14, r.y + 10, 13); }
}
const fitN = (s, n, w) => Math.min(n, (n * w) / textW(s, n));
// a sentence in as few lines as it needs, all about as long
const cut = (s, w, n) => { const out = ['']; for (const q of s.split(' ')) { const k = out[out.length - 1]; if (k && textW(`${k} ${q}`, n) > w) out.push(q); else out[out.length - 1] = k ? `${k} ${q}` : q; } return out; };
export function wrap(s, w, n) { const l = cut(s, w, n); let best = l; if (l.length > 1) for (let v = w - 12; v > w / 2; v -= 12) { const o = cut(s, v, n); if (o.length > l.length || o.some((q) => textW(q, n) > w)) break; best = o; } return best; }
// reading about a move (the user's choice, 2026-12-28): what it looks like, how strong it is, what else it does
const TELL = { w: 330, n: 2.35, does: 274, small: 1.95 };
export function moveLines(m) { const d = does(m); return { looks: wrap(LOOKS[m.id], TELL.w, TELL.n), does: d ? wrap(d[1], TELL.does, TELL.small) : [] }; }
function strength(m, y, w = 210) { mark('power', CX - w / 2 - 22, y, 14); fillRound(CX - w / 2, y - 10, w, 20, 10, '#ddd5c3'); fillRound(CX - w / 2, y - 10, Math.max(20, w * Math.min(1, m.pow / RULES.v2.fullBar)), 20, 10, '#d9583b'); }
function drawTell(m) {
  const d = does(m), l = moveLines(m), h = 11.5 * TELL.n;
  ctext(m.name, 40, fitN(m.name, 2.8, 250), INK); typeIcon(m.type, CX, 98, 27);
  l.looks.forEach((q, i) => ctext(q, 160 - (l.looks.length * h) / 2 + i * h + 1.2 * TELL.n, TELL.n, INK));
  if (m.pow) strength(m, d ? 208 : 236);
  if (d) { const y = m.pow ? 252 : 236; fillRound(64, y - 27, 338, 54, 20, '#fff'); mark(d[0], 92, y, 18); l.does.forEach((q, i) => text(q, 120, y - l.does.length * 10.5 + i * 21 + 2, TELL.small, INK)); }
}
const locked = (p, big) => learnset(p.speciesId).filter((q) => q.level > p.level() && (q.move.kind === 'charged') === big && !unlocked(p.speciesId, p.level()).includes(q.move));
const choices = (p, slot) => [...unlocked(p.speciesId, p.level()).filter((m) => (m.kind === 'charged') === (slot === 2)).map((move) => ({ move })), ...locked(p, slot === 2).map((q) => ({ move: q.move, lock: q.level }))];
export function drawMoves(p, name, pick) {
  const kit = kitOf(p.speciesId, p.level(), p.ctype || undefined, p.kit);
  if (pick) {
    const list = choices(p, pick.slot), pages = Math.ceil(list.length / PER), one = pick.move && list.find((q) => q.move.id === pick.move);
    if (one) {  // what it does
      const m = one.move, on = kit.includes(m.id);
      drawTell(m);
      if (one.lock) big(USE, '', `Lv ${one.lock}`, UI.UI_TRACK, GREY); else if (on) big(USE, 'yes', 'IN USE', CREAM, INK); else big(USE, 'yes', 'USE IT', GOOD);
      return;
    }
    ctext(pick.slot === 2 ? 'BIG ATTACK' : 'PICK A MOVE', 30, 2.4, INK);
    list.slice(pick.page * PER, pick.page * PER + PER).forEach((q, i) => moveRow(q.move, ROW(i), kit.includes(q.move.id), q.lock));
    if (pages > 1) { arrow(PREV, -1, pick.page > 0); arrow(NEXT, 1, pick.page < pages - 1); }
    return;
  }
  ctext('MOVES', 32, 2.5, INK);
  for (let i = 0; i < 3; i++) {
    const id = kit[i === 2 ? kit.findIndex((k) => BOOK[k].kind === 'charged') : i], m = id && (i < 2 ? BOOK[id].kind === 'basic' : true) ? BOOK[id] : null, r = SLOT(i);
    if (m) { moveRow(m, r, false); if (i === 2) strokeRound(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 17, '#7a5cf0', 2.5); } else { const next = locked(p, i === 2)[0]; if (next) moveRow(next.move, r, false, next.level); }
  }
  const auto = !Array.isArray(p.kit); button(AUTO, auto ? 'IT CHOOSES ITSELF' : 'LET IT CHOOSE', auto ? GOOD : '#8b8794', 1.95);
}
// a tap on that page: '' nothing, else what the game should do: { open, page, close, kit, say }
export function movesTap(p, pick, x, y) {
  if (pick) {
    const list = choices(p, pick.slot), pages = Math.ceil(list.length / PER);
    if (pick.move) {  // reading about one
      const q = list.find((o) => o.move.id === pick.move);
      if (y > 385 || !q) return { move: '' }; if (!hit(USE, x, y)) return ''; if (q.lock) return { say: `At level ${q.lock}` };
      if (kitOf(p.speciesId, p.level(), p.ctype || undefined, p.kit).includes(pick.move)) return { move: '' };
      const kit = equip(p.speciesId, p.level(), p.ctype || undefined, p.kit, pick.slot, pick.move);
      return kit ? { kit } : { say: 'One move has to do damage' };
    }
    if (y > 392) return { close: true };
    if (pages > 1 && onArrow(PREV, x, y)) return { page: Math.max(0, pick.page - 1) }; if (pages > 1 && onArrow(NEXT, x, y)) return { page: Math.min(pages - 1, pick.page + 1) };
    const q = list.slice(pick.page * PER, pick.page * PER + PER).find((_, i) => hit(ROW(i), x, y)); return q ? { move: q.move.id } : '';
  }
  if (hit(AUTO, x, y)) return { kit: Array.isArray(p.kit) ? null : kitOf(p.speciesId, p.level(), p.ctype || undefined, null) };
  const i = [0, 1, 2].find((k) => hit(SLOT(k), x, y)); if (i === undefined) return '';
  if (!choices(p, i).length) return { say: 'It learns more as it grows' };
  return { open: i };
}

// ---- the journey
const BADGE_ART = { rock: 'boulder', water: 'cascade', electric: 'thunder', grass: 'rainbow', psychic: 'soul' };
export function badge(b, x, y, r, got = true) { if (got && paint(g, BADGE_ART[b.type], x, y, r * 2.4)) return; g.save(); if (!got) g.globalAlpha = 0.3; shield(x, y + r * 0.08, r * 1.12, 'rgba(0,0,0,0.25)'); shield(x, y, r * 1.12, got ? '#ffd35a' : '#8b8794'); shield(x, y, r * 0.95, got ? TYPE_COL[b.type] : '#b9b7c2'); if (got) typeIcon(b.type, x, y, r * 0.62); else ctext('?', y - r * 0.4, r / 13, '#fff', x); g.restore(); }
export function cup(x, y, r, c = '#ffc93c') { if (paint(g, 'champions-trophy', x, y, r * 2.05)) return; strokeCircle(x - r * 0.55, y - r * 0.35, r * 0.3, c, r * 0.14); strokeCircle(x + r * 0.55, y - r * 0.35, r * 0.3, c, r * 0.14); poly([[x - r * 0.6, y - r * 0.8], [x + r * 0.6, y - r * 0.8], [x + r * 0.42, y + r * 0.1], [x, y + r * 0.35], [x - r * 0.42, y + r * 0.1]], c); fillRect(x - r * 0.1, y + r * 0.2, r * 0.2, r * 0.4, c); fillRound(x - r * 0.45, y + r * 0.55, r * 0.9, r * 0.25, r * 0.08, c); sign('star', x, y - r * 0.35, r * 0.28, '#fff', true); }
export const KIND = { gym: ['GYM', '#c2701a'], rival: ['RIVAL', '#d0483a'], cup: ['CHAMPIONSHIP', '#b8860b'], trainer: ['', INK] };
// who waits here, over the picture of the two: name, way of fighting; a rematch: what earns its star
export const goalLine = (t) => (t.goal ? GOALS[t.goal].line : '');  // what earns the star of a rematch
export function drawTrainer(t) {  // its last name is enough here; all of it when the fight starts
  if (hasTrainer(t)) { if (t.goal || t.star) sign('star', CX + 34, 96, 13, t.goal ? '#c9c2ae' : '#ffc93c', true); return; }  // it stands there itself (main.js drawMatch)
  const s = t.name.split(' ').pop(), star = t.goal || t.star, n = fitN(s, 2, 96), w = textW(s, n) + 46 + (star ? 26 : 0), x = CX - w / 2, y = 82;
  fillRound(x, y - 16, w, 32, 16, 'rgba(255,255,255,0.95)');
  if (t.kind === 'gym') badge({ type: t.type }, x + 18, y, 12); else if (t.kind === 'cup') cup(x + 18, y, 13); else if (t.kind === 'rival') mark('power', x + 18, y, 11); else styleSign(t.style, x + 18, y, 11);
  text(s, x + 35, y - 4.25 * n, n, KIND[t.kind][1]); if (star) sign('star', x + w - 19, y, 11, t.goal ? '#c9c2ae' : '#ffc93c', true);
}
export const badgeName = (n) => (BADGES.find((b) => b.n === n) || {}).name;
export const styleWord = (t) => STYLES[t.style].word;
// before the first fight: who it is. t: ms
export function drawIntro(t, foe, ms, face) {
  const q = Math.min(1, ms / 260), y = CY - 62, gold = t.kind === 'cup', c = t.kind === 'gym' ? TYPE_COL[t.type] : gold ? '#c8960c' : t.kind === 'rival' ? '#a8332a' : '#2a2a36';
  if (hasTrainer(t)) {  // the whole screen for the trainer: a picture and its last name. The rays stand still: a board can't repaint all of it with every frame
    const s = t.name.split(' ').pop(), n = Math.min(3.2, (3.2 * 190) / textW(s, 3.2)), pic = t.kind === 'gym' || gold, w = textW(s, n) + 44 + (pic ? 40 : 0), x = CX - w / 2;
    fillRect(0, 0, W, W, c); g.save(); g.translate(CX, 214); for (let i = 0; i < 12; i++) { fillTri(-34, -340, 34, -340, 0, 0, 'rgba(255,255,255,0.16)'); g.rotate(Math.PI / 6); } g.restore();
    fillEllipse(CX, 318, 104, 20, 'rgba(0,0,0,0.28)'); stand(t, CX + (1 - q) * 300, 322, 4);
    fillRound(x, 346, w, 56, 28, 'rgba(255,255,255,0.96)'); if (t.kind === 'gym') badge({ type: t.type }, x + 34, 374, 17); else if (gold) cup(x + 34, 374, 18);
    text(s, x + 22 + (pic ? 40 : 0), 374 - 4.25 * n, n, UI.UI_INK); ctext(gold && t.again ? 'TITLE DEFENCE' : KIND[t.kind][0] || `STAGE ${t.n}`, 34, 2.2, '#fff'); if (gold) confetti(ms); return;
  }
  g.save(); g.translate((1 - q) * -W, 0); fillRect(0, y, W, 124, c); fillRect(0, y + 5, W, 3, 'rgba(255,255,255,0.65)'); fillRect(0, y + 116, W, 3, 'rgba(255,255,255,0.65)');
  if (t.kind === 'gym') badge({ type: t.type }, 88, CY, 34); else if (gold) cup(88, CY, 38); else face(64, CY - 24, 1.2);
  const k = KIND[t.kind][0] || `STAGE ${t.n}`; text(t.kind === 'cup' && t.again ? 'TITLE DEFENCE' : k, 140, CY - 46, 1.9, '#ffe9a8'); text(t.name, 140, CY - 16, Math.min(2.3, (2.3 * 250) / textW(t.name, 2.3)), '#fff'); styleSign(t.style, 153, CY + 32, 12); text(styleWord(t), 174, CY + 24, 1.9, '#fff');
  g.restore();
  if (gold) confetti(ms);
}
export function confetti(ms) { for (let i = 0; i < 34; i++) { const x = (i * 97) % W, y = ((ms * (0.09 + (i % 5) * 0.018) + i * 61) % (W + 40)) - 20; g.save(); g.translate(x + Math.sin(ms / 400 + i) * 12, y); g.rotate(ms / 300 + i); fillRect(-4, -3, 8, 6, ['#e0483a', '#ffc93c', '#4a86dd', '#2f9a55', '#d8548a'][i % 5]); g.restore(); } }
// what was won, big, before the numbers: a badge, the title, a star. part: only what is behind ('back') or in front (main.js, on the devices)
export function drawPrize(r, ms, part = '') {
  const q = Math.min(1, ms / 420), pop = q < 1 ? q * (1.6 - 0.6 * q) : CALM ? 1 : 1 + 0.03 * Math.sin(ms / 220);
  if (part !== 'front') {
  fillRect(0, 0, W, W, 'rgba(18,16,38,0.86)'); g.save(); g.translate(CX, 196); g.rotate(part ? 0 : ms / 2600); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); fillTri(-14, -150, 14, -150, 0, 0, 'rgba(255,226,130,0.16)'); } g.restore();
  }
  if (part === 'back') return;
  if (r.badge) { badge(r.badge, CX, 196, 74 * pop); ctext(`${r.badge.name} BADGE!`, 306, 2.4, '#ffe08a'); } else if (r.cup) { cup(CX, 196, 86 * pop); ctext(r.cups > 1 ? 'STILL CHAMPION!' : 'YOU ARE CHAMPION!', 306, 2.2, '#ffe08a'); } else { sign('star', CX, 196, 72 * pop, '#ffc93c', true); ctext('A STAR!', 306, 2.6, '#ffe08a'); }
  if (r.cup || r.badge) confetti(ms);
  if (ms > 700) okSign(372, 140, 50);
}
