// Web port of TamaPoke.ino's UI: same 466x466 round layout, same screens and
// gestures (tap, swipe left/right = Pokedex, swipe up = stat card, swipe down =
// settings, hold 3 s on the pet = release). Drawn on a canvas every frame.
import { DEX, UI, PAL, MAPS, STR, MEDALS, R_RARO, R_LEGENDARIO } from './data.js';
import {
  Pet, millis, timeLeft, MINUTES_PER_LEVEL, CER_FAREWELL, CER_RUNAWAY, MED_COUNT,
  MOOD_SLEEPING, MOOD_EATING, MOOD_SAD,
} from './pet.js';
import {
  PmdMon, Thumbs, drawPmd, PMD_IDLE, PMD_WALKL, PMD_WALKR, PMD_SLEEP, PMD_EAT, PMD_HURT, PMD_POSE,
  PMD_NOD, PMD_BREATH,
} from './sprites.js';
import { audio, sfx } from './audio.js';

// ---------------------------------------------------------------- setup
const W = 466, CX = 233, CY = 233, PET_CY = 202, PET_GROUND = 304, HORIZON = 232;
const canvas = document.getElementById('screen');
const g = canvas.getContext('2d');
const pet = new Pet();
const thumbs = new Thumbs();
let pmd = null;      // current species' sprite
let evoPmd = null;   // previous form, during the evolution flicker
let monKey = '';
const INK_K = PAL.k;

function resize() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const size = canvas.getBoundingClientRect().width;
  canvas.width = canvas.height = Math.round(size * dpr);
  g.setTransform(canvas.width / W, 0, 0, canvas.height / W, 0, 0);
  g.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);

// ---------------------------------------------------------------- drawing helpers
const rgb = (r, gg, b) => `rgb(${r},${gg},${b})`;
const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function lerpCol(a, b, i, n) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgb(...A.map((v, k) => Math.round(v + ((B[k] - v) * i) / n)));
}
const toHex = (r, gg, b) => '#' + [r, gg, b].map((v) => v.toString(16).padStart(2, '0')).join('');
const C = (r, gg, b) => toHex(r, gg, b);

function fillRect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function fillRound(x, y, w, h, r, c) { rr(x, y, w, h, r); g.fillStyle = c; g.fill(); }
function strokeRound(x, y, w, h, r, c, lw = 2) { rr(x + 0.5, y + 0.5, w - 1, h - 1, r); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
function fillCircle(x, y, r, c) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
function strokeCircle(x, y, r, c, lw = 2) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
function fillTri(x0, y0, x1, y1, x2, y2, c) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fillStyle = c; g.fill(); }
function line(x0, y0, x1, y1, c, lw = 2) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }

// text: size n ~ the firmware's GFX textsize (6x8 px cells)
const font = (n) => `bold ${Math.round(8.5 * n)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
function textW(s, n) { g.font = font(n); return g.measureText(s).width; }
function text(s, x, y, n, c) { g.font = font(n); g.fillStyle = c; g.textBaseline = 'top'; g.fillText(s, x, y); }
function ctext(s, y, n, c, cx = CX) { text(s, cx - textW(s, n) / 2, y, n, c); }
function fmt(s, ...a) { let i = 0; return s.replace(/%(?:l?u|d|s)/g, () => String(a[i++])); }

// pixel-art maps (species.h) prerendered to canvases
const mapCache = {};
function mapCanvas(name, sil) {
  const key = name + (sil ? '#s' : '');
  if (mapCache[key]) return mapCache[key];
  const rows = MAPS[name], n = rows.length, c = document.createElement('canvas');
  c.width = c.height = n;
  const cg = c.getContext('2d');
  for (let r = 0; r < n; r++) for (let x = 0; x < n; x++) {
    const ch = rows[r][x];
    if (ch === '.') continue;
    cg.fillStyle = sil ? INK_K : PAL[ch] || INK_K;
    cg.fillRect(x, r, 1, 1);
  }
  return (mapCache[key] = c);
}
function drawMap(name, x, y, s, sil = false) {
  const c = mapCanvas(name, sil);
  g.drawImage(c, Math.round(x), Math.round(y), c.width * s, c.height * s);
}
function drawThumb(t, x, y, s, sil) {
  const cell = 80;
  g.drawImage(sil ? t.sil : t.normal, x + (cell - t.w * s) / 2, y + (cell - t.h * s) / 2, t.w * s, t.h * s);
}

// ---------------------------------------------------------------- UI state
const ui = {
  galleryOpen: false, galleryPage: 0, galleryDetail: 0, galleryPmd: null,
  cardOpen: false, cardPage: 0,
  settingsOpen: false, resetArmedUntil: 0,
  feedMenuUntil: 0, confirmUntil: 0, choiceKind: 0, choiceUntil: 0,
  bathUntil: 0, bathPending: false, bubbles: [],
  game: null, sack: null,
};
const beh = { mode: 0, act: PMD_IDLE, t0: 0, until: 0, x: CX, targetX: CX };
let walkLast = 0;
let gNight = false;
const ink = () => (gNight ? UI.UI_INK_NIGHT : UI.UI_INK);
const rand = (n) => Math.floor(Math.random() * n);

const sceneHour = () => new Date().getHours();
const petName = () => pet.nick || DEX[pet.speciesId].name;

// ---------------------------------------------------------------- sprite loading
async function ensureMon() {
  if (pet.isEgg()) return;
  const key = `${pet.speciesId}${pet.shiny ? 's' : ''}`;
  if (key === monKey) return;
  monKey = key;
  const m = await PmdMon.fetch(pet.speciesId, pet.shiny);
  if (monKey === key) pmd = m;
}

// ---------------------------------------------------------------- scene
const BIOME_SOIL = [C(0x7e, 0xc0, 0x7f), C(0xdc, 0xca, 0x94), C(0x4f, 0x8a, 0x55), C(0x8a, 0x55, 0x44), C(0xa8, 0x90, 0x6a), C(0xe6, 0xee, 0xf5)];
const STARS = [[120, 140], [330, 120], [370, 210], [95, 230], [280, 90], [160, 95]];

function skyColors(night, h) {
  if (night) return [C(0x0c, 0x12, 0x24), C(0x1e, 0x26, 0x46)];
  if (h < 8) return [C(0xd1, 0x6a, 0x86), C(0xf3, 0xb8, 0x7c)];
  if (h < 18) return [C(0x8f, 0xc8, 0xea), C(0xdc, 0xee, 0xe6)];
  return [C(0xc7, 0x5a, 0x4a), C(0xf0, 0xae, 0x64)];
}

function drawScene(biome, now, night) {
  const h = sceneHour();
  const [top, bot] = skyColors(night, h);
  for (let y = 0; y < HORIZON; y += 8) fillRect(0, y, W, 8, lerpCol(top, bot, y, HORIZON));
  if (night) {
    fillCircle(360, 78, 24, C(0xe8, 0xee, 0xf5));
    fillCircle(370, 72, 22, lerpCol(top, bot, 78, HORIZON));
    for (const [x, y] of STARS) fillRect(x, y, 4, 4, '#fff');
  } else if (h < 18) {
    fillCircle(360, 84, 26, h < 8 ? C(0xff, 0xd9, 0x8a) : C(0xff, 0xe7, 0x9f));
    for (let k = 0; k < 2; k++) {
      const cx = ((Math.floor(now / 50) + k * 250) % 560) - 40, cy = 70 + k * 34;
      fillCircle(cx, cy, 16, '#fff'); fillCircle(cx + 18, cy + 3, 13, '#fff'); fillCircle(cx - 15, cy + 4, 12, '#fff');
    }
  } else {
    fillCircle(CX, HORIZON - 6, 34, C(0xff, 0xf1, 0xc8));
  }
  let soil = BIOME_SOIL[biome < 6 ? biome : 0];
  if (night) soil = lerpCol(soil, C(0x16, 0x1c, 0x30), 9, 16);
  const soilHex = soil.startsWith('#') ? soil : toHex(...soil.match(/\d+/g).map(Number));
  if (biome === 1) {
    fillRect(0, HORIZON - 26, W, 26, night ? C(0x1c, 0x34, 0x52) : C(0x4f, 0x96, 0xc4));
    for (let i = 0; i < 3; i++) {
      const wy = HORIZON - 22 + i * 7, fc = night ? C(0x3a, 0x58, 0x78) : C(0xbf, 0xe6, 0xf5);
      fillRect(60 + ((Math.floor(now / 60) + i * 30) % 60), wy, 26, 2, fc);
      fillRect(300 - ((Math.floor(now / 60) + i * 20) % 60), wy, 26, 2, fc);
    }
  }
  fillRect(0, HORIZON, W, W - HORIZON, soilHex);
  fillRound(-60, HORIZON - 14, 586, 60, 30, lerpCol(soilHex, night ? C(0x0c, 0x12, 0x24) : '#ffffff', 3, 16));
  const dk = lerpCol(soilHex, C(0x10, 0x18, 0x20), night ? 11 : 7, 16);
  if (biome === 2) {
    for (const tx of [60, 150, 360, 416]) {
      fillTri(tx, HORIZON - 46, tx - 16, HORIZON, tx + 16, HORIZON, dk);
      fillTri(tx, HORIZON - 60, tx - 12, HORIZON - 28, tx + 12, HORIZON - 28, dk);
    }
  } else if (biome === 3) {
    fillTri(70, HORIZON, 40, HORIZON + 30, 100, HORIZON + 30, dk);
    fillTri(400, HORIZON + 4, 372, HORIZON + 30, 430, HORIZON + 30, dk);
    if (!night) for (let e = 0; e < 4; e++) fillRect(120 + e * 70, HORIZON + 8 + (e % 2) * 6, 4, 4, C(0xff, 0x9b, 0x3a));
  } else if (biome === 4) {
    fillTri(140, HORIZON - 50, 60, HORIZON, 220, HORIZON, dk);
    fillTri(330, HORIZON - 38, 250, HORIZON, 410, HORIZON, dk);
  } else if (biome === 5 && !night) {
    for (let f = 0; f < 10; f++) fillRect((f * 53 + Math.floor(now / 40)) % W, (f * 90 + Math.floor(now / 18)) % HORIZON, 3, 3, '#fff');
  } else if (biome === 0) {
    for (const gx of [80, 175, 300, 395]) for (let b = -1; b <= 1; b++) fillRect(gx + b * 5, HORIZON + 6, 2, 8 + (b === 0 ? 4 : 0), dk);
  }
}

function drawGameScene() {
  const hh = sceneHour(), night = hh < 6 || hh >= 20;
  const [top, bot] = skyColors(night, hh), hor = 376;
  for (let y = 0; y < hor; y += 8) fillRect(0, y, W, 8, lerpCol(top, bot, y, hor));
  if (night) for (const [x, y] of STARS) fillRect(x, y, 4, 4, '#fff');
  const bio = pet.isEgg() ? 0 : DEX[pet.speciesId].biome;
  let soil = BIOME_SOIL[bio < 6 ? bio : 0];
  if (night) soil = lerpCol(soil, C(0x16, 0x1c, 0x30), 9, 16);
  fillRect(0, hor, W, W - hor, soil);
}

const backdrop = (c = UI.UI_BG_DAY) => fillRect(0, 0, W, W, c);

// ---------------------------------------------------------------- main screen pieces
function drawHeader(name, nameColor, msg) {
  let n = 3;
  if (textW(name, 3) > 300) n = 2;
  ctext(name, 46, n, nameColor);
  ctext(msg, 90, 2, ink());
}

function statusMsg() {
  if (pet.evolving()) return STR.EVOLVING;
  if (ui.bathUntil) return 'Splish splash!';
  if (pet.sleeping) return 'Zzz...';
  if (pet.eating()) return STR.EATING;
  if (pet.showHeart()) return STR.LIKES;
  if (pet.fullness < 25) return STR.HUNGRY;
  if (pet.hygiene < 25) return STR.NEEDS_BATH;
  if (pet.energy < 25) return STR.EXHAUSTED;
  if (pet.joy < 25) return STR.SAD;
  if (pet.weight > 60) return STR.CHUBBY;
  if (pet.shiny && pet.ageMinutes < 15) return STR.IS_SHINY;
  return STR.HAPPY;
}

function drawStreakBadge() {
  if (pet.streak < 1) return;
  const x = 60, y = 100;
  fillTri(x + 8, y, x + 1, y + 17, x + 15, y + 17, UI.UI_BAR_BAD);
  fillTri(x + 8, y + 7, x + 4, y + 17, x + 12, y + 17, UI.UI_BAR_WARN);
  text(String(pet.streak), x + 22, y + 2, 2, ink());
}

function drawBar(x, y, label, val) {
  text(label, x, y, 2, ink());
  const gap = 48, bw = 100, bx = x + gap, bh = 15;
  const fill = val >= 50 ? UI.UI_BAR_OK : val >= 25 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD;
  fillRound(bx, y, bw, bh, 4, UI.UI_TRACK);
  const fw = ((bw - 4) * val) / 100;
  if (fw > 0) fillRound(bx + 2, y + 2, fw, bh - 4, 3, fill);
}

const BUTTONS = [[140, 390, 'ICON_FOOD'], [202, 404, 'ICON_PLAY'], [264, 404, 'ICON_LIGHT'], [326, 390, 'ICON_CLEAN']];
function drawButtons() {
  BUTTONS.forEach(([cx, cy, icon], i) => {
    const off = pet.sleeping && i !== 2;
    if (!pet.sleeping || i === 2) fillRound(cx - 26, cy - 26, 52, 52, 14, '#fff');
    strokeRound(cx - 26, cy - 26, 52, 52, 14, ink());
    if (!off) drawMap(icon, cx - 16, cy - 16, 2);
  });
}

function drawCelebration() {
  let l1 = null, l2 = null;
  if (pet.showMedal()) {
    for (let i = 0; i < MED_COUNT; i++) if (pet.newMedal & (1 << i)) { l2 = MEDALS.name[i]; break; }
    l1 = STR.MEDAL_BANNER;
  } else if (pet.showMilestone()) {
    l1 = STR.GREAT; l2 = fmt(STR.STREAK_DAYS_FMT, pet.streak);
  }
  if (!l1) return;
  fillRound(73, 150, 320, 96, 16, UI.UI_BAR_WARN);
  strokeRound(73, 150, 320, 96, 16, UI.UI_INK);
  ctext(l1, 172, 3, UI.UI_INK);
  ctext(l2, 212, 2, UI.UI_INK);
}

const EVO_BTN = { x: CX - 128, y: 172, w: 256, h: 64 };
const FAR_BTN = { x: CX - 204, y: 176, w: 408, h: 58 };
function pulseBox(b, amp, speed, now) {
  const p = amp * Math.sin(now * speed);
  return [b.x - p, b.y - p, b.w + 2 * p, b.h + 2 * p];
}
function drawEvolveButton(now) {
  const [x, y, w, h] = pulseBox(EVO_BTN, 5, 0.006, now);
  fillRound(x, y, w, h, 18, UI.UI_BAR_BAD);
  strokeRound(x, y, w, h, 18, '#fff');
  strokeRound(x + 3, y + 3, w - 6, h - 6, 15, '#fff');
  ctext(STR.EVO_TAP, y + h / 2 - 12, 3, '#fff');
}
function drawFarewellButton(now, runaway) {
  const [x, y, w, h] = pulseBox(FAR_BTN, runaway ? 3 : 4, runaway ? 0.003 : 0.005, now);
  fillRound(x, y, w, h, 16, runaway ? C(0x3a, 0x44, 0x5a) : UI.UI_BAR_WARN);
  strokeRound(x, y, w, h, 16, runaway ? C(0x70, 0x80, 0x98) : UI.UI_INK);
  ctext(fmt(runaway ? STR.RUNAWAY_BTN : STR.FAREWELL_BTN, petName()), y + h / 2 - 9, 2, runaway ? C(0xc8, 0xd2, 0xe0) : UI.UI_INK);
}

function drawChoiceDialog() {
  const evo = ui.choiceKind === 1;
  const [q, o1, o2] = evo ? [STR.EVO_Q, STR.EVO_TAP, STR.EVO_KEEP] : [STR.FAR_Q, STR.FAR_GO, STR.FAR_STAY];
  const [c1, t1, c2, t2] = evo ? [UI.UI_BAR_BAD, '#fff', UI.UI_TRACK, UI.UI_INK] : [UI.UI_BAR_WARN, UI.UI_INK, UI.UI_BAR_OK, '#fff'];
  fillRound(73, 156, 320, 188, 16, '#fff');
  strokeRound(73, 156, 320, 188, 16, UI.UI_INK);
  ctext(q, 174, 2, UI.UI_INK);
  fillRound(93, 206, 280, 52, 12, c1); ctext(o1, 222, 2, t1);
  fillRound(93, 268, 280, 52, 12, c2); ctext(o2, 284, 2, t2);
}

// ---------------------------------------------------------------- pet drawing + behaviour
function behNext(now) {
  beh.t0 = now;
  const r = rand(100);
  if (r < 35 && pmd && (pmd.has(PMD_WALKL) || pmd.has(PMD_WALKR))) {
    beh.mode = 1; beh.targetX = 150 + rand(176); beh.until = now + 15000;
  } else if (r < 60) {
    const pick = [PMD_POSE, PMD_NOD, PMD_BREATH].filter((f) => pmd && pmd.has(f));
    if (pick.length) {
      beh.mode = 2; beh.act = pick[rand(pick.length)]; beh.until = now + pmd.acts[beh.act].total;
      return;
    }
    beh.mode = 0; beh.until = now + 2000 + rand(3000);
  } else {
    beh.mode = 0; beh.until = now + 2000 + rand(3000);
  }
}

function drawEvolveFX(now) {
  const t = pet.evolveT(), cx = CX, cy = PET_GROUND - 96;
  const halo = 36 + t * 150 + 8 * Math.sin(now * 0.02);
  for (let k = 0; k < 4; k++) strokeCircle(cx, cy, halo - k * 7, '#fff', 1);
  const base = now * 0.004;
  for (let i = 0; i < 12; i++) {
    const a = base + (i * Math.PI) / 6, len = 90 + 70 * (0.5 + 0.5 * Math.sin(now * 0.012 + i));
    line(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len, '#fff', 1);
  }
  const period = 60 + 220 * (1 - t);
  const showOld = t < 0.9 && evoPmd && Math.floor(now / period) % 2 === 0;
  drawPmd(g, showOld ? evoPmd : pmd, PMD_IDLE, cx, PET_GROUND, 0, true, true, 5);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + t * 4, d = (Math.floor(now / 14) + i * 33) % 200;
    fillRect(cx + Math.cos(a) * d - 2, cy + Math.sin(a) * d - 2, 5, 5, i & 1 ? C(0xff, 0xe0, 0x70) : '#fff');
  }
  if (t > 0.9) fillCircle(cx, cy, (300 * (t - 0.9)) / 0.1, '#fff');
}

function drawPet(now) {
  if (pet.evolving()) { drawEvolveFX(now); return; }
  evoPmd = null;
  if (!pmd || !pmd.loaded) {
    ctext('...', PET_CY - 10, 3, ink());
    return;
  }
  const m = pet.mood();
  let act, loop = true;
  if (m === MOOD_SLEEPING && pmd.has(PMD_SLEEP)) { act = PMD_SLEEP; beh.mode = 0; }
  else if (m === MOOD_EATING && pmd.has(PMD_EAT)) { act = PMD_EAT; beh.t0 = 0; }
  else if (m === MOOD_SAD && pmd.has(PMD_HURT)) { act = PMD_HURT; }
  else {
    if (now > beh.until) behNext(now);
    if (beh.mode !== 1) walkLast = 0;
    if (beh.mode === 1) {
      const d = beh.targetX - beh.x;
      if (Math.abs(d) < 4) { behNext(now); act = PMD_IDLE; }
      else {
        const dt = Math.min(walkLast ? now - walkLast : 100, 200);
        walkLast = now;
        const step = Math.min((30 * dt) / 1000, Math.abs(d));
        beh.x += d > 0 ? step : -step;
        act = d > 0 ? PMD_WALKR : PMD_WALKL;
      }
    } else {
      act = beh.mode === 2 ? beh.act : PMD_IDLE;
      loop = false;
    }
    if (!pmd.has(act)) act = PMD_IDLE;
  }
  drawPmd(g, pmd, act, beh.x, PET_GROUND, now - beh.t0, loop || act === PMD_IDLE, false, 5);
  if (pet.showHeart()) drawMap('HEART', beh.x + 50, PET_GROUND - 190, 2);
}

function startBath() {
  if (pet.isEgg() || pet.sleeping || pet.ceremony || ui.bathUntil) return;
  ui.bathUntil = millis() + 3000;
  ui.bathPending = true;
  ui.bubbles = Array.from({ length: 14 }, () => ({
    x: beh.x - 70 + rand(140), y: PET_GROUND - rand(150), r: 8 + rand(16), ph: rand(64),
  }));
}

function drawBath(now) {
  if (!timeLeft(ui.bathUntil)) {
    if (ui.bathPending) {
      ui.bathPending = false;
      pet.clean();
      if (pmd && pmd.has(PMD_POSE)) { beh.mode = 2; beh.act = PMD_POSE; beh.t0 = now; beh.until = now + pmd.acts[PMD_POSE].total * 2; }
    }
    ui.bathUntil = 0;
    return;
  }
  const left = ui.bathUntil - now;
  if (left > 800) {
    const t = now / 220;
    for (const b of ui.bubbles) {
      const bx = b.x + Math.sin(t + b.ph) * 6, by = b.y - (3000 - left) / 90;
      fillCircle(bx, by, b.r, '#fff');
      strokeCircle(bx, by, b.r, PAL.b, 1);
      fillCircle(bx - b.r / 3, by - b.r / 3, b.r / 4, UI.UI_BG_DAY);
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const b = ui.bubbles[i], sx = b.x + (i % 3) * 6 - 6, sy = b.y - 18, col = i % 2 ? UI.UI_BAR_WARN : '#fff';
      fillRect(sx - 6, sy - 1, 13, 3, col);
      fillRect(sx - 1, sy - 6, 3, 13, col);
    }
  }
}

function drawCeremony(now) {
  if (!pmd || !pmd.loaded) return;
  const t = pet.ceremonyT();
  let x = CX, act = PMD_IDLE;
  const y = PET_GROUND;
  if (pet.ceremony === CER_RUNAWAY) {
    for (let i = 0; i < 46; i++) {
      const rx = (i * 47 + Math.floor(now / 3)) % W, ry = (i * 91 + Math.floor(now / 2)) % (W + 4);
      line(rx, ry, rx - 3, ry + 12, C(0x6a, 0x84, 0xb0), 1);
    }
    let fade = false;
    if (t < 0.3) { act = pmd.has(PMD_HURT) ? PMD_HURT : PMD_IDLE; x = CX + 4 * Math.sin(now * 0.04); }
    else {
      act = pmd.has(PMD_WALKL) ? PMD_WALKL : PMD_IDLE;
      x = CX - ((t - 0.3) / 0.7) * (CX + 120);
      fade = t > 0.6 && Math.floor(now / 160) % 2 === 0;
    }
    drawPmd(g, pmd, act, x, y, now, true, fade, 5);
    if (t < 0.55) fillRect(x + 6, y - 150 + ((now / 6) % 40), 3, 6, C(0x9a, 0xc4, 0xe8));
    return;
  }
  const gcy = PET_GROUND - 96;
  for (let k = 0; k < 4; k++) strokeCircle(CX, gcy, 60 + k * 34 + 10 * Math.sin(now * 0.02), C(0xff, 0xdf, 0x8a), 1);
  for (let i = 0; i < 16; i++) {
    const px = (i * 71 + 28) % W, py = 410 - ((Math.floor(now / 8) + i * 70) % 360);
    if (py < 30) continue;
    if (i % 4 === 0) drawMap('HEART', px - 8, py - 8, 1);
    else fillRect(px, py, 4, 4, i % 2 ? C(0xff, 0xe7, 0x9f) : C(0xff, 0x9a, 0xc0));
  }
  if (t < 0.45) act = pmd.has(PMD_POSE) ? PMD_POSE : pmd.has(PMD_NOD) ? PMD_NOD : PMD_IDLE;
  else { act = pmd.has(PMD_WALKR) ? PMD_WALKR : PMD_IDLE; x = CX + ((t - 0.45) / 0.55) * (CX + 140); }
  drawPmd(g, pmd, act, x, y, now, true, false, 5);
  if (pet.showHeart()) drawMap('HEART', x + 50, y - 190, 2);
}

const CRACK1 = [[15, 8], [16, 9], [15, 10]];
const CRACK2 = [[11, 13], [12, 14], [11, 15], [20, 12], [19, 13], [20, 14]];

// ---------------------------------------------------------------- screens
function renderStarterSelect() {
  backdrop();
  ctext(STR.CHOOSE_STARTER, 62, 2, UI.UI_INK);
  [1, 4, 7].forEach((d, i) => {
    const ry = 110 + i * 78, de = DEX[d];
    fillRound(70, ry, 326, 70, 14, lerpCol(de.accent, '#ffffff', 6, 8));
    strokeRound(70, ry, 326, 70, 14, de.accent);
    const t = thumbs.get(d);
    if (t) drawThumb(t, 76, ry - 5, 2, false);
    text(de.name, 168, ry + 22, 3, UI.UI_INK);
  });
}

function renderMain(now) {
  const h = sceneHour();
  gNight = pet.sleeping || h < 6 || h >= 20;
  drawScene(pet.isEgg() ? 0 : DEX[pet.speciesId].biome, now, gNight);

  if (pet.ceremony) {
    const d = DEX[pet.speciesId];
    const msg = pet.ceremony === CER_FAREWELL ? STR.FAREWELL : pet.ceremony === CER_RUNAWAY ? STR.RUNAWAY : STR.GOODBYE;
    drawHeader(d.name, d.accent, msg);
    drawCeremony(now);
    return;
  }

  if (pet.isEgg()) {
    const eggMsg = [STR.EGG_TOUCH, STR.EGG_MOVES][pet.eggCracks()] || STR.EGG_ALMOST;
    drawHeader(STR.EGG_HDR, ink(), eggMsg);
    const s = 5, x = CX - 16 * s, wob = pet.eggCracks() ? Math.sin(now / 90) * pet.eggCracks() * 2 : 0;
    const y = PET_CY - 16 * s;
    drawMap('EGG', x + wob, y, s);
    if (pet.eggCracks() >= 1) for (const [cx, cy] of CRACK1) fillRect(x + wob + cx * s, y + cy * s, s, s, INK_K);
    if (pet.eggCracks() >= 2) for (const [cx, cy] of CRACK2) fillRect(x + wob + cx * s, y + cy * s, s, s, INK_K);
    fillRect(0, 312, W, W - 312, gNight ? UI.UI_BG_NIGHT : UI.UI_BG_DAY);
    if (pet.eggRarity() >= R_RARO) {
      const leg = pet.eggRarity() === R_LEGENDARIO;
      ctext(leg ? STR.EGG_LEGEND : STR.EGG_RARE, 322, 2, leg ? UI.UI_BAR_WARN : PAL.B);
    }
    ctext(fmt(STR.POKEDEX_FMT, pet.registeredCount()), 352, 2, ink());
  } else {
    const d = DEX[pet.speciesId];
    drawHeader(fmt(STR.NAME_FMT, pet.shiny ? '*' : '', petName(), pet.level()), gNight ? UI.UI_INK_NIGHT : d.accent, statusMsg());
    drawStreakBadge();
    drawPet(now);
    drawBath(now);
    for (let i = 0; i < pet.poops; i++) drawMap('POOP', 36 + i * 46, 244, 2);
    fillRect(0, 312, W, W - 312, gNight ? UI.UI_BG_NIGHT : UI.UI_BG_DAY);
    drawBar(78, 318, STR.BAR_FOOD, pet.fullness);
    drawBar(244, 318, STR.BAR_JOY, pet.joy);
    drawBar(78, 346, STR.BAR_ENE, pet.energy);
    drawBar(244, 346, STR.BAR_HYG, pet.hygiene);
    drawButtons();
    drawCelebration();
    if (pet.wantEvolveButton()) drawEvolveButton(now);
    else if (pet.canRunawayNow()) drawFarewellButton(now, true);
    else if (pet.wantFarewellButton()) drawFarewellButton(now, false);
  }

  if (pet.sleeping) text('Zz', 320, 130, 3, UI.UI_INK_NIGHT);

  if (ui.feedMenuUntil) {
    if (!timeLeft(ui.feedMenuUntil)) ui.feedMenuUntil = 0;
    else {
      fillRound(101, 288, 264, 64, 14, '#fff');
      strokeRound(101, 288, 264, 64, 14, ink());
      ['ICON_FOOD', 'ICON_BERRY_B', 'ICON_BERRY_G', 'ICON_CANDY'].forEach((ic, i) => drawMap(ic, 110 + i * 66, 296, 3));
    }
  }
  if (ui.confirmUntil) {
    if (!timeLeft(ui.confirmUntil)) ui.confirmUntil = 0;
    else {
      fillRound(94, 168, 278, 152, 16, '#fff');
      strokeRound(94, 168, 278, 152, 16, UI.UI_INK);
      ctext(fmt(STR.RELEASE_FMT, DEX[pet.speciesId].name), 194, 2, UI.UI_INK);
      fillRound(118, 252, 100, 52, 12, UI.UI_BAR_OK); ctext(STR.YES, 268, 2, '#fff', 168);
      fillRound(248, 252, 100, 52, 12, UI.UI_BAR_BAD); ctext(STR.NO, 268, 2, '#fff', 298);
    }
  }
  if (ui.choiceKind) {
    if (!timeLeft(ui.choiceUntil)) ui.choiceKind = 0;
    else drawChoiceDialog();
  }
}

// ---- minigame: keep the pokeball in the air
function startGame() {
  if (pet.isEgg() || pet.sleeping || pet.ceremony) return;
  ui.game = { overUntil: 0, score: 0, misses: 0, newHi: false, hitTime: 0, hitX: 0, hitY: 0, petX: CX, last: millis() };
  respawnBall();
}
function respawnBall() {
  const gm = ui.game, sp = Math.min(4, 1.6 + gm.score * 0.05);
  gm.bx = 150 + rand(166); gm.by = 96; gm.vx = rand(2) ? sp : -sp; gm.vy = 0;
}
function gameTap(x, y) {
  const gm = ui.game;
  if (gm.overUntil) return;
  const dx = gm.bx - x, dy = gm.by - y, hit = dx * dx + dy * dy < 74 * 74;
  if (!hit && y < 40) { ui.game = null; return; }
  if (hit) {
    gm.score++;
    sfx('play');
    gm.vy = -(6.6 + (gm.score > 16 ? 3.5 : gm.score * 0.22));
    gm.vx = Math.max(-6.5, Math.min(6.5, gm.vx + dx * 0.12));
    gm.hitX = gm.bx; gm.hitY = gm.by; gm.hitTime = millis();
  }
}
function stepGame(now) {
  const gm = ui.game, k = Math.min(3, (now - gm.last) / 85);
  gm.last = now;
  gm.vy += Math.min(0.8, 0.4 + gm.score * 0.013) * k;
  gm.bx += gm.vx * k; gm.by += gm.vy * k;
  const dx = gm.bx - CX, dy = gm.by - CY, d = Math.hypot(dx, dy);
  if (d > 205) {
    const nx = dx / d, ny = dy / d, dot = gm.vx * nx + gm.vy * ny;
    if (dot > 0) { gm.vx = (gm.vx - 2 * dot * nx) * 0.85; gm.vy = (gm.vy - 2 * dot * ny) * 0.85; }
    gm.bx = CX + nx * 205; gm.by = CY + ny * 205;
  }
  if (gm.by > 384) {
    if (++gm.misses >= 3) {
      gm.newHi = gm.score > pet.gameHi;
      pet.playResult(gm.score);
      sfx(gm.newHi && gm.score > 0 ? 'medal' : 'level');
      gm.overUntil = now + 4000;
    } else respawnBall();
  }
  gm.petX += Math.max(-7, Math.min(7, (gm.bx - gm.petX) * 0.12)) * k;
}
function renderGame(now) {
  const gm = ui.game, night = sceneHour() < 6 || sceneHour() >= 20, ik = night ? UI.UI_INK_NIGHT : UI.UI_INK;
  drawGameScene();
  if (gm.overUntil) {
    if (!timeLeft(gm.overUntil)) { ui.game = null; return; }
    ctext(fmt(STR.SCORE_FMT, gm.score), 160, 4, ik);
    if (gm.newHi && gm.score > 0) ctext(STR.NEW_RECORD, 214, 2, UI.UI_BAR_WARN);
    else ctext(fmt(STR.RECORD_FMT, pet.gameHi), 214, 2, ik);
    ctext(gm.score >= 10 ? STR.GREAT_JOY : STR.PLUS_JOY, 250, 2, ik);
    return;
  }
  stepGame(now);
  ctext(String(gm.score), 30, 4, ik);
  ctext(fmt(STR.REC_FMT, pet.gameHi), 76, 2, ik);
  for (let i = 0; i < 3; i++) {
    if (i < 3 - gm.misses) fillCircle(180 + i * 28, 104, 6, UI.UI_BAR_BAD);
    else strokeCircle(180 + i * 28, 104, 6, UI.UI_TRACK);
  }
  let act = gm.bx > gm.petX + 4 ? PMD_WALKR : gm.bx < gm.petX - 4 ? PMD_WALKL : PMD_IDLE;
  if (pmd && !pmd.has(act)) act = PMD_IDLE;
  drawPmd(g, pmd, act, gm.petX, 394, now, true, false, 3);
  const ht = now - gm.hitTime;
  if (gm.hitTime && ht < 260) {
    const rad = 22 + ht / 6;
    strokeCircle(gm.hitX, gm.hitY, rad, C(0xff, 0xe7, 0x9f));
    strokeCircle(gm.hitX, gm.hitY, rad - 2, C(0xff, 0xd9, 0x8a));
  }
  drawMap('ICON_PLAY', gm.bx - 24, gm.by - 24, 3);
}

// ---- training bag
function startSack() {
  if (pet.isEgg() || pet.sleeping || pet.ceremony) return;
  ui.sack = { until: millis() + 10000, overUntil: 0, hits: 0, shake: 0, gain: 0, newHi: false };
}
function renderSack(now) {
  const sk = ui.sack, night = sceneHour() < 6 || sceneHour() >= 20, ik = night ? UI.UI_INK_NIGHT : UI.UI_INK;
  drawGameScene();
  if (sk.overUntil) {
    if (!timeLeft(sk.overUntil)) { ui.sack = null; return; }
    ctext(fmt(STR.HITS_FMT, sk.hits), 150, 4, ik);
    ctext(fmt(STR.STR_GAIN_FMT, sk.gain), 210, 3, UI.UI_BAR_BAD);
    if (sk.newHi && sk.hits > 0) ctext(STR.NEW_RECORD, 256, 2, UI.UI_BAR_WARN);
    else ctext(fmt(STR.RECORD_FMT, pet.strHi), 256, 2, ik);
    return;
  }
  if (!timeLeft(sk.until)) {
    sk.newHi = sk.hits > pet.strHi;
    sk.gain = pet.trainStrength(sk.hits);
    sfx(sk.newHi ? 'medal' : 'play');
    sk.overUntil = now + 3500;
    return;
  }
  sk.shake *= 0.84;
  const sx = CX + sk.shake * Math.sin(now * 0.05), top = 86;
  fillRect(CX - 3, 56, 6, top - 56, ik);
  fillRect(sx - 4, top - 30, 8, 34, ik);
  fillRound(sx - 42, top, 84, 150, 26, C(0xb5, 0x3a, 0x3a));
  fillRound(sx - 42, top, 84, 22, 18, C(0x7e, 0x28, 0x28));
  strokeRound(sx - 42, top, 84, 150, 26, ik);
  fillRect(sx - 42, top + 70, 84, 4, C(0x7e, 0x28, 0x28));
  ctext(String(sk.hits), 262, 6, ik);
  ctext(STR.HIT_FAST, 322, 2, ik);
  const bw = 280, fw = (bw * (sk.until - now)) / 10000;
  fillRound(CX - bw / 2, 350, bw, 16, 5, UI.UI_TRACK);
  if (fw > 2) fillRound(CX - bw / 2, 350, fw, 16, 5, UI.UI_BAR_OK);
}

// ---- stat card (4 pages)
function cardStat(y, label, val, max, color) {
  text(label, 96, y, 2, UI.UI_INK);
  text(String(val), 330, y, 2, UI.UI_INK);
  const bx = 150, bw = 310 - bx, fw = Math.min(bw, (val * bw) / max);
  fillRound(bx, y + 2, bw, 11, 3, UI.UI_TRACK);
  if (fw > 2) fillRound(bx, y + 2, fw, 11, 3, color);
}
function renderCard(now) {
  backdrop();
  const d = DEX[pet.speciesId];
  if (ui.cardPage === 0) {
    const head = fmt(STR.NAME_FMT, pet.shiny ? '*' : '', petName(), pet.level());
    ctext(head, 34, textW(head, 3) <= 220 ? 3 : 2, d.accent);
    if (pet.nick) ctext(`(${d.name})`, 66, 2, UI.UI_TRACK);
    drawPmd(g, pmd, PMD_IDLE, CX, 206, now, true, false, 4);
    const sx = 138, sy = 224;
    fillTri(sx + 8, sy, sx + 1, sy + 18, sx + 15, sy + 18, UI.UI_BAR_BAD);
    fillTri(sx + 8, sy + 7, sx + 4, sy + 18, sx + 12, sy + 18, UI.UI_BAR_WARN);
    text(fmt(STR.STREAK_FMT, pet.streak, pet.bestStreak), sx + 24, sy + 2, 2, UI.UI_INK);
    cardStat(258, STR.VIN, pet.bond, 100, C(0xd4, 0x52, 0x7e));
    const berry = !pet.berryKnown ? STR.BERRY_UNK : pet.lovesBerry(0) ? STR.BERRY_RED : pet.lovesBerry(1) ? STR.BERRY_BLUE : STR.BERRY_GREEN;
    ctext(fmt(STR.INFO_FMT, berry, Math.floor(pet.ageMinutes / 1440)), 296, 2, UI.UI_INK);
    ctext(STR.RENAME_HINT, 332, 2, UI.UI_TRACK);
  } else if (ui.cardPage === 1) {
    ctext(STR.BATTLE, 48, 3, UI.UI_INK);
    cardStat(118, STR.STAT_ATK, pet.atkStat(), 260, UI.UI_BAR_BAD);
    cardStat(160, STR.STAT_DEF, pet.defStat(), 260, PAL.B);
    cardStat(202, STR.STAT_SPE, pet.speStat(), 260, UI.UI_BAR_WARN);
    cardStat(244, STR.STAT_WGT, pet.weight, 100, PAL.c);
    fillRound(96, 300, 274, 40, 12, UI.UI_BAR_BAD);
    ctext(STR.TRAIN_STR, 311, 2, UI.UI_BG_DAY);
  } else if (ui.cardPage === 2) {
    let got = 0;
    for (let i = 0; i < MED_COUNT; i++) if (pet.hasMedal(1 << i)) got++;
    ctext(fmt(STR.MEDALS_FMT, got, MED_COUNT), 48, 3, UI.UI_INK);
    for (let i = 0; i < MED_COUNT; i++) {
      const x = 28 + (i % 2) * 206, y = 104 + Math.floor(i / 2) * 54, ok = pet.hasMedal(1 << i);
      fillRound(x, y, 196, 44, 10, ok ? UI.UI_BAR_OK : UI.UI_TRACK);
      if (ok) { fillCircle(x + 22, y + 22, 11, UI.UI_BG_DAY); text('v', x + 17, y + 12, 2, UI.UI_BAR_OK); }
      const desc = MEDALS.desc[i], n = textW(desc, 2) > 140 ? 1.6 : 2;
      text(desc, x + 42, y + 14, n, ok ? UI.UI_BG_DAY : '#848284');
    }
  } else {
    ctext(STR.PROGRESS, 44, 3, UI.UI_INK);
    ctext(fmt(STR.LVL_FMT, pet.level()), 86, 5, UI.UI_INK);
    const into = pet.ageMinutes % MINUTES_PER_LEVEL, bx = 93, bw = 280, by = 158, bh = 22;
    fillRound(bx, by, bw, bh, 6, UI.UI_TRACK);
    const fw = ((bw - 4) * into) / MINUTES_PER_LEVEL;
    if (fw > 0) fillRound(bx + 2, by + 2, fw, bh - 4, 5, UI.UI_BAR_OK);
    ctext(fmt(STR.NEXT_LVL_FMT, MINUTES_PER_LEVEL - into, pet.level() + 1), by + 32, 2, UI.UI_INK);
    ctext(STR.EVO_LABEL, 230, 2, UI.UI_TRACK);
    let evo, col = UI.UI_INK;
    if (d.evolvesTo === 0) evo = STR.FINAL_FORM;
    else {
      const needed = d.evolveLevel + pet.careMistakes;
      if (pet.level() >= needed) {
        if (pet.lowestStat() >= 40) { evo = STR.EVO_READY; col = UI.UI_BAR_OK; }
        else { evo = STR.EVO_BLOCKED; col = UI.UI_BAR_BAD; }
      } else evo = fmt(STR.EVO_IN_FMT, needed - pet.level());
    }
    ctext(evo, 256, 2, col);
    ctext(fmt(STR.MISTAKES_FMT, pet.careMistakes), 312, 2, pet.careMistakes > 0 ? UI.UI_BAR_BAD : UI.UI_INK);
  }
  for (let i = 0; i < 4; i++) {
    if (i === ui.cardPage) fillCircle(194 + i * 26, 374, 5, UI.UI_INK);
    else strokeCircle(194 + i * 26, 374, 4, UI.UI_INK, 1.5);
  }
  ctext(STR.BACK, 398, 2, UI.UI_TRACK);
}

// ---- Pokedex gallery
const GAL_X = 73, GAL_Y = 84, GAL_CELL = 80;
function renderGallery(now) {
  backdrop();
  if (ui.galleryDetail) {
    const dex = ui.galleryDetail, d = DEX[dex], reg = pet.isRegistered(dex);
    const head = `N.${String(dex).padStart(3, '0')} ${pet.isShinyRegistered(dex) ? '*' : ''}${reg ? d.name : '???'}`;
    ctext(head, 56, textW(head, 3) <= 260 ? 3 : 2, reg ? d.accent : UI.UI_INK);
    if (ui.galleryPmd && ui.galleryPmd.loaded) drawPmd(g, ui.galleryPmd, PMD_IDLE, CX, 300, reg ? now : 0, true, !reg, 6);
    else { const t = thumbs.get(dex); if (t) drawThumb(t, CX - GAL_CELL, 135, 4, !reg); }
    ctext(STR.DETAIL_BACK, 408, 2, UI.UI_INK);
    return;
  }
  ctext(fmt(STR.POKEDEX_FMT, pet.registeredCount()), 36, 3, UI.UI_INK);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const dex = ui.galleryPage * 16 + r * 4 + c + 1;
    if (dex > 151) break;
    const x = GAL_X + c * GAL_CELL, y = GAL_Y + r * GAL_CELL, t = thumbs.get(dex);
    if (t) {
      drawThumb(t, x, y, 2, !pet.isRegistered(dex));
      if (pet.isShinyRegistered(dex)) text('*', x + 62, y + 4, 2, UI.UI_BAR_WARN);
    } else text(String(dex), x + 24, y + 32, 2, UI.UI_TRACK);
  }
  for (let i = 0; i < 10; i++) {
    if (i === ui.galleryPage) fillCircle(170 + i * 14, 436, 4, UI.UI_INK);
    else strokeCircle(170 + i * 14, 436, 3, UI.UI_INK, 1.2);
  }
}

// ---- settings (swipe down). The phone/PC provides the clock, so this
// replaces the firmware's set-time screen with sound + reset.
function renderSettings() {
  backdrop();
  ctext('SETTINGS', 60, 3, UI.UI_INK);
  const d = new Date();
  ctext(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), 110, 5, UI.UI_INK);
  fillRound(113, 200, 240, 52, 12, audio.enabled ? UI.UI_BAR_OK : UI.UI_TRACK);
  ctext(audio.enabled ? STR.SND_ON : STR.SND_OFF, 216, 2, audio.enabled ? '#fff' : UI.UI_INK);
  const armed = timeLeft(ui.resetArmedUntil) > 0;
  fillRound(113, 268, 240, 52, 12, armed ? UI.UI_BAR_BAD : UI.UI_TRACK);
  ctext(armed ? 'TAP AGAIN TO WIPE' : 'RESET GAME', 284, 2, armed ? '#fff' : UI.UI_INK);
  ctext(STR.CLOCK_CANCEL, 360, 2, UI.UI_TRACK);
}

// ---------------------------------------------------------------- render dispatch
function render(now) {
  g.save();
  g.beginPath();
  g.arc(CX, CY, W / 2, 0, Math.PI * 2);
  g.clip();
  fillRect(0, 0, W, W, '#000');
  if (pet.awaitingStarter()) renderStarterSelect();
  else if (ui.galleryOpen) renderGallery(now);
  else if (ui.game) renderGame(now);
  else if (ui.sack) renderSack(now);
  else if (ui.settingsOpen) renderSettings();
  else if (ui.cardOpen) renderCard(now);
  else renderMain(now);
  g.restore();
}

// ---------------------------------------------------------------- input
const inPetZone = (x, y) => x > 110 && x < 356 && y > 95 && y < 310;

function onTap(x, y) {
  if (pet.awaitingStarter()) {
    for (let i = 0; i < 3; i++) {
      const ry = 110 + i * 78;
      if (x >= 70 && x <= 396 && y >= ry && y <= ry + 70) { pet.chooseStarter([1, 4, 7][i]); sfx('tap'); break; }
    }
    return;
  }
  if (ui.galleryOpen) return galleryTap(x, y);
  if (ui.settingsOpen) return settingsTap(x, y);
  if (ui.sack) { if (!ui.sack.overUntil && timeLeft(ui.sack.until)) { ui.sack.hits++; ui.sack.shake = 16; } return; }
  if (pet.ceremony) return;
  if (ui.cardOpen) {
    if (ui.cardPage === 0 && y < 84) openRename();
    else if (ui.cardPage === 1 && y >= 300 && y <= 340 && x >= 96 && x <= 370) { ui.cardOpen = false; startSack(); }
    else ui.cardOpen = false;
    return;
  }
  if (ui.game) return gameTap(x, y);
  if (ui.choiceKind) {
    const b1 = x >= 93 && x <= 373 && y >= 206 && y <= 258, b2 = x >= 93 && x <= 373 && y >= 268 && y <= 320;
    if (ui.choiceKind === 1) {
      if (b1) { const old = pmd; pet.evolve(); evoPmd = old; }
      else if (b2) pet.declineEvolve();
    } else if (b1) pet.startFarewell();
    else if (b2) pet.declineFarewell();
    ui.choiceKind = 0;
    return;
  }
  if (ui.confirmUntil) {
    if (timeLeft(ui.confirmUntil) && x >= 118 && x <= 218 && y >= 252 && y <= 304) pet.release();
    ui.confirmUntil = 0;
    return;
  }
  if (ui.feedMenuUntil) {
    if (timeLeft(ui.feedMenuUntil) && y >= 288 && y <= 352 && x >= 101 && x < 365) {
      const item = Math.floor((x - 101) / 66);
      if (item === 3) pet.feedCandy(); else pet.feedBerry(item);
      sfx('eat');
    }
    ui.feedMenuUntil = 0;
    return;
  }
  if (pet.isEgg()) { pet.eggTap(); sfx('tap'); return; }
  if (pet.wantEvolveButton() && x >= EVO_BTN.x && x <= EVO_BTN.x + EVO_BTN.w && y >= EVO_BTN.y && y <= EVO_BTN.y + EVO_BTN.h) {
    ui.choiceKind = 1; ui.choiceUntil = millis() + 12000;
    return;
  }
  if (x >= FAR_BTN.x && x <= FAR_BTN.x + FAR_BTN.w && y >= FAR_BTN.y && y <= FAR_BTN.y + FAR_BTN.h) {
    if (pet.canRunawayNow()) { pet.startRunaway(); return; }
    if (pet.wantFarewellButton()) { ui.choiceKind = 2; ui.choiceUntil = millis() + 12000; return; }
  }
  for (let i = 0; i < 4; i++) {
    const [cx, cy] = BUTTONS[i];
    if ((x - cx) ** 2 + (y - cy) ** 2 <= 36 * 36) {
      sfx('tap');
      if (i === 0) { if (!pet.sleeping) ui.feedMenuUntil = millis() + 6000; }
      else if (i === 1) startGame();
      else if (i === 2) pet.toggleLight();
      else startBath();
      return;
    }
  }
  if (inPetZone(x, y)) { pet.caress(); if (!pet.sleeping) sfx('heart'); }
}

function galleryTap(x, y) {
  if (ui.galleryDetail) { ui.galleryDetail = 0; ui.galleryPmd = null; return; }
  if (y < 72) { ui.galleryOpen = false; return; }
  if (x < GAL_X || y < GAL_Y) return;
  const c = Math.floor((x - GAL_X) / GAL_CELL), r = Math.floor((y - GAL_Y) / GAL_CELL);
  if (c > 3 || r > 3) return;
  const dex = ui.galleryPage * 16 + r * 4 + c + 1;
  if (dex > 151) return;
  ui.galleryDetail = dex;
  ui.galleryPmd = null;
  PmdMon.fetch(dex, pet.isShinyRegistered(dex)).then((m) => { if (ui.galleryDetail === dex) ui.galleryPmd = m; });
}

function settingsTap(x, y) {
  if (x >= 113 && x <= 353 && y >= 200 && y <= 252) { audio.setEnabled(!audio.enabled); sfx('tap'); return; }
  if (x >= 113 && x <= 353 && y >= 268 && y <= 320) {
    if (timeLeft(ui.resetArmedUntil)) {
      pet.factoryReset();
      location.reload();
    } else ui.resetArmedUntil = millis() + 3000;
    return;
  }
  ui.settingsOpen = false;
}

function onSwipeV(dir) {  // dir +1 = down
  if (pet.awaitingStarter() || ui.game || ui.galleryOpen || ui.sack || pet.ceremony) return;
  if (ui.settingsOpen) { ui.settingsOpen = false; return; }
  if (ui.cardOpen) { if (dir < 0) ui.cardOpen = false; return; }
  if (dir > 0) { if (!ui.confirmUntil && !ui.feedMenuUntil) ui.settingsOpen = true; }
  else if (!pet.isEgg() && !ui.confirmUntil && !ui.feedMenuUntil) { ui.cardOpen = true; ui.cardPage = 0; }
}

function onSwipe(dir) {  // dir +1 = right
  if (pet.awaitingStarter() || ui.game || ui.settingsOpen || ui.sack) return;
  if (ui.cardOpen) { ui.cardPage = Math.max(0, Math.min(3, ui.cardPage + (dir > 0 ? -1 : 1))); return; }
  if (!ui.galleryOpen) {
    if (!pet.ceremony && !ui.confirmUntil) { ui.galleryOpen = true; ui.galleryPage = 0; ui.galleryDetail = 0; }
    return;
  }
  if (ui.galleryDetail) { ui.galleryDetail = 0; ui.galleryPmd = null; return; }
  const np = ui.galleryPage - dir;
  if (np < 0) { ui.galleryOpen = false; return; }
  ui.galleryPage = Math.min(9, np);
}

// pointer -> gesture (same thresholds as handleTouch())
let touch = null;
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * W) / r.height];
}
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = toLogical(e);
  touch = { x0: x, y0: y, x, y, t0: millis(), held: false };
  // the training bag counts presses, not releases (hit fast!)
  if (ui.sack && !ui.sack.overUntil) {
    if (y < 72) ui.sack = null;
    else onTap(x, y);
    touch = null;
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!touch) return;
  [touch.x, touch.y] = toLogical(e);
});
canvas.addEventListener('pointerup', () => {
  audio.unlock();  // iOS only allows starting audio on touchend-type events
  if (!touch) return;
  const dx = touch.x - touch.x0, dy = touch.y - touch.y0, dt = millis() - touch.t0;
  if (!touch.held) {
    if (Math.abs(dx) > 80 && Math.abs(dy) < 70 && dt < 800) onSwipe(dx > 0 ? 1 : -1);
    else if (Math.abs(dy) > 80 && Math.abs(dx) < 70 && dt < 800) onSwipeV(dy > 0 ? 1 : -1);
    else if (dt < 1500 && Math.abs(dx) < 40 && Math.abs(dy) < 40) onTap(touch.x0, touch.y0);
  }
  touch = null;
});
canvas.addEventListener('pointercancel', () => { touch = null; });
// stop the mobile browser's own touch handling on the screen (tap highlight box,
// double-tap zoom, long-press menu); pointer events above still fire
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function checkHold(now) {  // long press (3 s) on the pet = release dialog
  if (!touch || touch.held) return;
  if (now - touch.t0 > 3000 && Math.abs(touch.x - touch.x0) < 30 && Math.abs(touch.y - touch.y0) < 30 &&
    inPetZone(touch.x0, touch.y0) && !ui.galleryOpen && !ui.cardOpen && !ui.settingsOpen && !ui.game &&
    !pet.isEgg() && !ui.confirmUntil && !pet.ceremony && !pet.awaitingStarter()) {
    ui.confirmUntil = now + 10000;
    touch.held = true;
  }
}
// desktop: arrow keys = swipes
window.addEventListener('keydown', (e) => {
  const m = { ArrowLeft: () => onSwipe(-1), ArrowRight: () => onSwipe(1), ArrowUp: () => onSwipeV(-1), ArrowDown: () => onSwipeV(1) };
  if (m[e.key]) { audio.unlock(); m[e.key](); e.preventDefault(); }
});

// rename: native text input overlay (replaces the firmware's touch keyboard)
const renameBox = document.getElementById('rename');
const renameInput = renameBox.querySelector('input');
function openRename() {
  renameInput.value = pet.nick;
  renameBox.hidden = false;
  renameInput.focus();
}
renameBox.addEventListener('submit', (e) => {
  e.preventDefault();
  pet.rename(renameInput.value.toUpperCase().replace(/[^A-Z0-9 .\-]/g, '').trim());
  renameBox.hidden = true;
});
renameBox.querySelector('[data-cancel]').addEventListener('click', () => { renameBox.hidden = true; });

// ---------------------------------------------------------------- loop
function frame() {
  const now = millis();
  pet.update(now);
  checkHold(now);
  ensureMon();
  render(now);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pet.lastSeenEpoch = Math.floor(Date.now() / 1000); pet.save(); }
});

resize();
pet.begin();
thumbs.load();
requestAnimationFrame(frame);

// Offline support. When a new version is deployed, the new service worker takes
// over and we reload once so the update shows up on this launch, not the next.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; pet.save(); location.reload(); }
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update());
}
