// Combat V2 (DESIGN.md §18): what its battles, moves and trainers look like. Drawing only, all in code; main.js
// calls it while RULES.v2.on. Pictures before words: every kind of move and every condition has a sign.
import { g, CX, CY, W, fillRect, fillRound, strokeRound, fillCircle, strokeCircle, fillEllipse, fillTri, line, text, textW, ctext } from './gfx.js';
import { UI } from './data.js';
import { typeIcon, button, TYPE_COL } from './typeui.js';
import { sign, backSign, goOn, GOOD, INK } from './signs.js';
import { TIMING } from './fightmove.js';
import { RULES } from './rules.js';
import { BOOK, kitOf, unlocked, learnset, equip } from './movebook.js';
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
    const at = spots[p.who], n = seen[p.who]++, y = at.y - 26 - Math.min(30, k / 12) + n * 24, w = p.text ? textW(p.text, 1.8) : 0, x = at.x + (p.side || 0) - (w + (p.sign ? 28 : 0)) / 2;
    if (p.sign) mark(p.sign, x + 12, y + 7, 12);
    if (p.text) { const tx = x + (p.sign ? 28 : 0); for (const [ox, oy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 2]]) text(p.text, tx + ox, y + oy, 1.8, '#1b1b25'); text(p.text, tx, y, 1.8, p.col || '#fff'); }
  }
}
// what is on somebody, beside its box; and on its body
export function drawStates(on, x, y) { on.slice(0, 3).forEach((id, i) => mark(id, x, y + i * 25, 10)); }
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
export function drawCame(list, at, t) { list.filter((c) => CAME[c.kind]).forEach((c, i) => { const [s, id] = CAME[c.kind], w = textW(s, 1.5) + 40, x = Math.max(44, Math.min(422 - w, at.x - w / 2)), y = at.y + 8 + i * 29 - Math.min(8, t / 40); fillRound(x, y, w, 26, 13, colOf(id)); mark(id, x + 14, y + 13, 9); text(s, x + 30, y + 7, 1.5, '#fff'); }); }

// ---- the moves of a Pokemon (stat card): its three, and what to put in each place
const SLOT = (i) => ({ x: 72, y: 104 + i * 66, w: 322, h: 60 }), AUTO = { x: 123, y: 306, w: 220, h: 44 }, ROW = (i) => ({ x: 78, y: 82 + i * 52, w: 310, h: 46 }), PER = 5;
const PREV = { x: 92, y: 344, w: 50, h: 28 }, NEXT = { x: 324, y: 344, w: 50, h: 28 }, hit = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const COND = { poison: 'poison', burn: 'burn', para: 'slow it down' };
export function tell(m) {
  const V = RULES.v2, pct = (x) => `${Math.round(x * 100)}%`;
  if (m.job) return { poison: 'Poisons: hurts a little every turn', burn: 'Burns: its body attacks get weaker', para: 'Paralyzes: it gets slow', sleep: 'Puts it to sleep for a moment', guard: 'Takes less damage for a while', focus: 'Hits harder for a while', heal: `Gets back ${pct(V.heal.share)} of its HP`,
    relay: 'Gives its charge to the next one', cover: 'Protects the next one', mend: 'Heals the next one', cheer: 'The next one hits harder', hazard: 'Hurts whoever comes in next', jam: 'Blocks the charge of whoever is next', endure: 'Low on HP: survives one big hit', decoy: 'A doll takes the next hits', rest: 'Sleeps, and wakes up healthy', drum: 'Pays HP to hit twice as hard' }[m.job];
  if (m.cond) return m.kind === 'charged' ? `Big attack, can ${COND[m.cond[0]]}` : `Can ${COND[m.cond[0]]}`;
  if (m.last) return 'Huge, but then it faints'; if (m.tired) return 'Huge, but then it needs a rest'; if (m.recoil) return 'Huge, but it hurts itself a bit'; if (m.brave) return 'Stronger the fewer HP it has';
  if (m.need) return 'Big attack that is ready sooner'; if (m.sure) return 'Never misses'; if (m.crit) return 'Often hits extra hard'; if (m.drain) return 'Gets HP back from the hit'; if (m.preys) return 'Stronger on a sick or sleepy one';
  return { power: 'Strong, but misses more often', quick: 'Goes first, and is ready again sooner', build: 'Fills the charge faster', steady: m.kind === 'charged' ? 'Big attack you can count on' : 'You can count on it' }[m.role];
}
function moveRow(m, r, on, lock = 0, plain = false) {  // plain: only its name, large
  fillRound(r.x, r.y, r.w, r.h, 14, lock ? '#e6e1d2' : '#fff'); strokeRound(r.x, r.y, r.w, r.h, 14, on ? GOOD : lock ? UI.UI_TRACK : TYPE_COL[m.type], on ? 3.5 : 2);
  g.globalAlpha = lock ? 0.45 : 1; mark(m.role, r.x + 27, r.y + r.h / 2, 16); g.globalAlpha = 1;
  if (plain) { const n = Math.min(2.2, (2.2 * 196) / textW(m.name, 2.2)); text(m.name, r.x + 54, r.y + r.h / 2 - 4.25 * n, n, lock ? GREY : INK); }
  else { text(m.name, r.x + 54, r.y + 8, Math.min(1.6, (1.6 * 200) / textW(m.name, 1.6)), lock ? GREY : INK); const s = tell(m); text(s, r.x + 54, r.y + r.h - 18, Math.min(1.2, (1.2 * 214) / textW(s, 1.2)), GREY); }
  if (lock) { const l = `Lv.${lock}`; const n = plain ? 1.9 : 1.4; text(l, r.x + r.w - 12 - textW(l, n), r.y + r.h / 2 - 4.25 * n, n, GREY); } else typeIcon(m.type, r.x + r.w - 24, r.y + r.h / 2, 13);
}
const locked = (p, big) => learnset(p.speciesId).filter((q) => q.level > p.level() && (q.move.kind === 'charged') === big && !unlocked(p.speciesId, p.level()).includes(q.move));
const choices = (p, slot) => [...unlocked(p.speciesId, p.level()).filter((m) => (m.kind === 'charged') === (slot === 2)).map((move) => ({ move })), ...locked(p, slot === 2).map((q) => ({ move: q.move, lock: q.level }))];
export function drawMoves(p, name, pick) {
  const kit = kitOf(p.speciesId, p.level(), p.ctype || undefined, p.kit);
  if (pick) {
    const list = choices(p, pick.slot), pages = Math.ceil(list.length / PER);
    ctext(pick.slot === 2 ? 'BIG ATTACK' : 'PICK A MOVE', 36, 2.2, INK); ctext(name, 62, 1.3, GREY);
    list.slice(pick.page * PER, pick.page * PER + PER).forEach((q, i) => moveRow(q.move, ROW(i), kit.includes(q.move.id), q.lock));
    if (pages > 1) { if (pick.page) button(PREV, '<', '#6f7cb8'); if (pick.page < pages - 1) button(NEXT, '>', '#6f7cb8'); ctext(`${pick.page + 1}/${pages}`, 352, 1.4, GREY); }
    return;
  }
  ctext('MOVES', 32, 2.5, INK);
  for (let i = 0; i < 3; i++) {
    const id = kit[i === 2 ? kit.findIndex((k) => BOOK[k].kind === 'charged') : i], m = id && (i < 2 ? BOOK[id].kind === 'basic' : true) ? BOOK[id] : null, r = SLOT(i);
    if (m) { moveRow(m, r, false, 0, true); if (i === 2) strokeRound(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 17, '#7a5cf0', 2.5); } else { const next = locked(p, i === 2)[0]; if (next) moveRow(next.move, r, false, next.level, true); }
  }
  const auto = !Array.isArray(p.kit); button(AUTO, auto ? 'IT CHOOSES ITSELF' : 'LET IT CHOOSE', auto ? GOOD : '#8b8794', 1.95);
}
// a tap on that page: '' nothing, else what the game should do: { open, page, close, kit, say }
export function movesTap(p, pick, x, y) {
  if (pick) {
    const list = choices(p, pick.slot), pages = Math.ceil(list.length / PER);
    if (pick.page && hit(PREV, x, y)) return { page: pick.page - 1 }; if (pick.page < pages - 1 && hit(NEXT, x, y)) return { page: pick.page + 1 };
    const q = list.slice(pick.page * PER, pick.page * PER + PER).find((_, i) => hit(ROW(i), x, y)); if (!q) return { close: true };
    if (q.lock) return { say: `At level ${q.lock}` };
    const kit = equip(p.speciesId, p.level(), p.ctype || undefined, p.kit, pick.slot, q.move.id);
    return kit ? { kit } : { say: 'One move has to do damage' };
  }
  if (hit(AUTO, x, y)) return { kit: Array.isArray(p.kit) ? null : kitOf(p.speciesId, p.level(), p.ctype || undefined, null) };
  const i = [0, 1, 2].find((k) => hit(SLOT(k), x, y)); if (i === undefined) return '';
  if (choices(p, i).filter((q) => !q.lock).length < (i === 2 ? 1 : 2)) return { say: 'It learns more as it grows' };
  return { open: i };
}

// ---- the journey
export function badge(b, x, y, r, got = true) { g.save(); if (!got) g.globalAlpha = 0.3; shield(x, y + r * 0.08, r * 1.12, 'rgba(0,0,0,0.25)'); shield(x, y, r * 1.12, got ? '#ffd35a' : '#8b8794'); shield(x, y, r * 0.95, got ? TYPE_COL[b.type] : '#b9b7c2'); if (got) typeIcon(b.type, x, y, r * 0.62); else ctext('?', y - r * 0.4, r / 13, '#fff', x); g.restore(); }
export function cup(x, y, r, c = '#ffc93c') { strokeCircle(x - r * 0.55, y - r * 0.35, r * 0.3, c, r * 0.14); strokeCircle(x + r * 0.55, y - r * 0.35, r * 0.3, c, r * 0.14); poly([[x - r * 0.6, y - r * 0.8], [x + r * 0.6, y - r * 0.8], [x + r * 0.42, y + r * 0.1], [x, y + r * 0.35], [x - r * 0.42, y + r * 0.1]], c); fillRect(x - r * 0.1, y + r * 0.2, r * 0.2, r * 0.4, c); fillRound(x - r * 0.45, y + r * 0.55, r * 0.9, r * 0.25, r * 0.08, c); sign('star', x, y - r * 0.35, r * 0.28, '#fff', true); }
export const KIND = { gym: ['GYM', '#c2701a'], rival: ['RIVAL', '#d0483a'], cup: ['CHAMPIONSHIP', '#b8860b'], trainer: ['', INK] };
// who waits here, over the picture of the two: name, way of fighting; a rematch: what earns its star
export const MAP_BTN = { x: 41, y: 92, w: 48, h: 48 };
export function drawTrainer(t) {
  const lv = ` Lv.${t.level}`, n = Math.min(1.5, (1.5 * 200) / textW(t.name + lv, 1.5)), w = textW(t.name + lv, n) + 68;
  fillRound(CX - w / 2, 57, w, 28, 14, 'rgba(255,255,255,0.95)'); if (t.kind === 'gym') badge({ type: t.type }, CX - w / 2 + 17, 71, 11); else if (t.kind === 'cup') cup(CX - w / 2 + 17, 71, 12); else if (t.kind === 'rival') mark('power', CX - w / 2 + 17, 71, 10); else fillCircle(CX - w / 2 + 17, 71, 6, '#e0483a');
  text(t.name, CX - w / 2 + 34, 71 - 4.25 * n, n, KIND[t.kind][1]); text(lv, CX - w / 2 + 34 + textW(t.name, n), 71 - 4.25 * n, n, INK); styleSign(t.style, CX + w / 2 - 16, 71, 10);
  if (t.goal) { const s = GOALS[t.goal].line, m = textW(s, 1.25) + 36; fillRound(CX - m / 2, 89, m, 22, 11, '#fff3c4'); sign('star', CX - m / 2 + 14, 100, 8, '#c9c2ae', true); text(s, CX - m / 2 + 27, 95, 1.25, INK); } else if (t.star) sign('star', CX, 100, 11, '#ffc93c', true);
  const b = MAP_BTN; fillCircle(b.x + 24, b.y + 24, 22, '#fff'); badge({ type: 'rock' }, b.x + 24, b.y + 24, 13);
}
export const styleWord = (t) => STYLES[t.style].word;
// the whole way: badges, the thirty stages, the cup. A tap goes there
const DOT = (n) => ({ x: 98 + ((n - 1) % 10) * 30, y: 214 + Math.floor((n - 1) / 10) * 42 }), BADGE_AT = (i) => ({ x: 107 + i * 63, y: 140 - Math.abs(i - 2) * -5 });
export function drawJourney(pl) {
  fillRect(0, 0, W, W, UI.UI_BG_DAY); ctext('YOUR JOURNEY', 34, 2.1, INK);
  const j = pl.journey, best = Math.min(pl.challengeStage, last()), stars = Object.keys(j.stars).length, s = `${stars}/${last()}`; sign('star', CX - 24, 73, 10); text(s, CX - 8, 66, 1.6, INK);
  BADGES.forEach((b, i) => { const q = BADGE_AT(i); badge(b, q.x, q.y, 25, b.n < pl.challengeStage); });
  for (let n = 1; n <= last(); n++) {
    const q = DOT(n), t = trainerAt(n, pl), done = n < pl.challengeStage, c = t.kind === 'gym' ? TYPE_COL[t.type] : t.kind === 'rival' ? '#d0483a' : t.kind === 'cup' ? '#e0a818' : GOOD;
    if (n === best) strokeCircle(q.x, q.y, 16, '#ffc93c', 4);
    fillCircle(q.x, q.y, t.kind === 'trainer' ? 10 : 13, done || n === best ? c : '#cfc8b6'); if (j.stars[n]) sign('star', q.x, q.y, 8, '#fff3a0', true); else if (done) sign('check', q.x, q.y, 6, '#fff', true); else ctext(String(n), q.y - 5, 1.15, '#fff', q.x);
  }
  g.save(); if (!isChampion(pl)) g.globalAlpha = 0.3; cup(CX, 352, 30); g.restore(); if (isChampion(pl)) ctext(j.cups > 1 ? `CHAMPION x${j.cups}` : 'CHAMPION!', 383, 1.5, '#b8860b');
  backSign(424);
}
export function journeyTap(pl, x, y) {
  const best = Math.min(pl.challengeStage, last()), b = BADGES.find((_, i) => { const q = BADGE_AT(i); return Math.hypot(x - q.x, y - q.y) < 31; }); if (b) return b.n <= best ? b.n : -1;
  if (Math.hypot(x - CX, y - 352) < 34) return best === last() ? last() : -1;
  for (let n = 1; n <= last(); n++) { const q = DOT(n); if (Math.abs(x - q.x) <= 15 && Math.abs(y - q.y) <= 20) return n <= best ? n : -1; } return 0;
}
// before the first fight: who it is. t: ms
export function drawIntro(t, foe, ms, face) {
  const q = Math.min(1, ms / 260), y = CY - 62, gold = t.kind === 'cup', c = t.kind === 'gym' ? TYPE_COL[t.type] : gold ? '#c8960c' : t.kind === 'rival' ? '#a8332a' : '#2a2a36';
  g.save(); g.translate((1 - q) * -W, 0); fillRect(0, y, W, 124, c); fillRect(0, y + 5, W, 3, 'rgba(255,255,255,0.65)'); fillRect(0, y + 116, W, 3, 'rgba(255,255,255,0.65)');
  if (t.kind === 'gym') badge({ type: t.type }, 88, CY, 34); else if (gold) cup(88, CY, 38); else face(64, CY - 24, 1.2);
  const k = KIND[t.kind][0] || `STAGE ${t.n}`; text(t.kind === 'cup' && t.again ? 'TITLE DEFENCE' : k, 140, CY - 42, 1.6, '#ffe9a8'); text(t.name, 140, CY - 16, Math.min(2.3, (2.3 * 250) / textW(t.name, 2.3)), '#fff'); styleSign(t.style, 153, CY + 32, 12); text(styleWord(t), 172, CY + 25, 1.6, '#fff');
  g.restore();
  if (gold) confetti(ms);
}
export function confetti(ms) { for (let i = 0; i < 34; i++) { const x = (i * 97) % W, y = ((ms * (0.09 + (i % 5) * 0.018) + i * 61) % (W + 40)) - 20; g.save(); g.translate(x + Math.sin(ms / 400 + i) * 12, y); g.rotate(ms / 300 + i); fillRect(-4, -3, 8, 6, ['#e0483a', '#ffc93c', '#4a86dd', '#2f9a55', '#d8548a'][i % 5]); g.restore(); } }
// what was won, big, before the numbers: a badge, the title, a star
export function drawPrize(r, ms) {
  fillRect(0, 0, W, W, 'rgba(18,16,38,0.86)'); const q = Math.min(1, ms / 420), pop = q < 1 ? q * (1.6 - 0.6 * q) : 1 + 0.03 * Math.sin(ms / 220);
  g.save(); g.translate(CX, 196); g.rotate(ms / 2600); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); fillTri(-14, -150, 14, -150, 0, 0, 'rgba(255,226,130,0.16)'); } g.restore();
  if (r.badge) { badge(r.badge, CX, 196, 74 * pop); ctext(`${r.badge.name} BADGE!`, 306, 2.4, '#ffe08a'); } else if (r.cup) { cup(CX, 196, 86 * pop); ctext(r.cups > 1 ? 'STILL CHAMPION!' : 'YOU ARE CHAMPION!', 306, 2.2, '#ffe08a'); } else { sign('star', CX, 196, 72 * pop, '#ffc93c', true); ctext('A STAR!', 306, 2.6, '#ffe08a'); }
  if (r.cup || r.badge) confetti(ms);
  if (ms > 700) goOn(372);
}
