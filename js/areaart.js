// How the areas of an expedition look (data: areas.js, same ids). Drawn in code like the
// habitat's scenes: a cached 466x466 ground per area, a cheap animated overlay, and the
// things that change (berry bushes) drawn each frame.
import { AREAS } from './areas.js';
import { rng, circle, ellipse, speckle, tuft, flower, tree, bush, rock, pine, path, pond } from './scenes.js';
import { regionArt } from './regionart.js';
import { stamp, wave, wave2, fade } from './stamp.js';
import { paint, painted, inOrder, onArt } from './paint.js';

const W = 466, CX = 233, CY = 233;
const LEAF = ['#2f7a40', '#3f9450', '#5fb468'];

// which way a pathway leaves, as an angle: outward from the middle. The sign, the way on the ground and the gap agree
const ways = new Map();  // pathways do not move
export const wayOut = (p) => { let a = ways.get(p); if (a === undefined) ways.set(p, a = Math.atan2(p.y - CY, p.x - CX)); return a; };
const turn = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
// trees all around the rim; `gaps` are the directions (degrees, 0 = right, 90 = down) left open. also: open too (the other trees stay where they are); shut: grown over, as long as nobody found it
function rim(g, r, gaps, draw, also = [], shut = []) {
  for (const [dist, step, size] of [[250, 13, 34], [222, 15, 30]]) {
    for (let a = 0; a < 360; a += step) {
      const ang = a + r() * 6;
      if (gaps.some(([dir, wide]) => turn(ang, dir) < wide)) { if (shut.some((dir) => turn(ang, dir) < 16)) draw(CX + Math.cos((ang * Math.PI) / 180) * (dist + 4), CY + Math.sin((ang * Math.PI) / 180) * (dist + 4), size); continue; }
      const at = [CX + Math.cos((ang * Math.PI) / 180) * (dist + r() * 8), CY + Math.sin((ang * Math.PI) / 180) * (dist + r() * 8), size - 4 + r() * 8];
      if (!also.some((dir) => turn(ang, dir) < 13)) draw(...at);
    }
  }
}
function tallGrass(g, r, x, y, col = '#4d9a4c', light = '#66b35c') {
  ellipse(g, x, y + 3, 24, 11, 'rgba(40,90,50,0.25)');
  for (let i = 0; i < 16; i++) tuft(g, Math.round(x - 20 + r() * 40), Math.round(y - 8 + r() * 14), i % 3 ? col : light);
}
function stump(g, x, y, r) {
  if (paint(g, 'tree-stump', x, y + r * 0.7, r * 2.9, { foot: true })) return;
  ellipse(g, x + 2, y + 5, r + 2, r * 0.7, 'rgba(0,0,0,0.22)');
  g.fillStyle = '#7b5531'; g.fillRect(x - r, y - 3, r * 2, 9); ellipse(g, x, y + 6, r, r * 0.42, '#7b5531');
  ellipse(g, x, y - 3, r, r * 0.45, '#c9a26b'); ellipse(g, x, y - 3, r * 0.6, r * 0.26, '#b58a52'); ellipse(g, x, y - 3, r * 0.25, r * 0.1, '#96703f');
}
function log(g, x, y, len) {
  if (paint(g, 'fallen-log', x, y + 11, len * 1.5, { foot: true })) return;
  ellipse(g, x + 2, y + 7, len / 2 + 3, 7, 'rgba(0,0,0,0.22)');
  g.fillStyle = '#7b5531'; g.fillRect(x - len / 2, y - 7, len, 14);
  g.fillStyle = '#8f6a40'; g.fillRect(x - len / 2, y - 7, len, 4);
  ellipse(g, x - len / 2, y, 5, 7, '#c9a26b'); ellipse(g, x - len / 2, y, 2.5, 3.5, '#96703f'); ellipse(g, x + len / 2, y, 5, 7, '#6b4a2a');
  g.fillStyle = '#5fae5a'; g.fillRect(x - 6, y - 8, 12, 3); g.fillRect(x + 8, y - 8, 5, 2);
}
function mushroom(g, x, y, cap = '#e8503a') {
  if (paint(g, 'tiny-mushroom', x, y, 13, cap === '#e8503a' ? {} : { tint: [cap, 0.45] })) return;
  g.fillStyle = '#f4ead2'; g.fillRect(x - 1, y, 3, 5);
  ellipse(g, x, y, 5, 3.2, cap); g.fillStyle = '#fff'; g.fillRect(x - 3, y - 1, 2, 1); g.fillRect(x + 1, y - 2, 2, 1);
}

const dry = (x, y) => Math.hypot((x - 312) / 64, (y - 300) / 52) > 1;  // not in the pond of the trail
const ART = {
  entrance: {
    draw(g, r, open) {
      g.fillStyle = '#7fc46a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#76bb61', '#8bcf76', '#70b35d'], 4);
      for (const [x, y, rx, ry] of [[190, 250, 120, 70], [300, 170, 90, 50], [250, 340, 110, 40]]) ellipse(g, x, y, rx, ry, 'rgba(255,250,190,0.13)');
      // the way in from home (bottom) and on into the woods (top right)
      if (open && open.has('meadow1')) path(g, [[214, 312], [170, 278], [96, 298], [-30, 330]], 26, '#d6c08c', '#c0a770');
      path(g, !open || open.has('trail') ? [[233, 500], [232, 390], [206, 304], [286, 214], [344, 128], [400, 44]] : [[233, 500], [232, 390], [206, 304], [226, 276]], 30, '#d6c08c', '#c0a770');
      for (let i = 0; i < 70; i++) tuft(g, Math.round(40 + r() * 390), Math.round(90 + r() * 310), '#5ea24f');
      const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff'];
      for (let i = 0; i < 20; i++) { const cx = 60 + r() * 340, cy = 110 + r() * 270; for (let k = 0; k < 3; k++) flower(g, Math.round(cx + r() * 16), Math.round(cy + r() * 12), pet[i % 4]); }
      for (const [x, y] of AREAS.entrance.grass) tallGrass(g, r, x, y);
      // the edge of the forest all around, open where the path comes in and goes on
      g.save(); g.beginPath(); g.rect(0, 0, W, W); g.arc(CX, CY, 204, 0, Math.PI * 2, true); g.fillStyle = '#4d9455'; g.fill(); g.restore();
      rim(g, r, [[90, 13], [-45, 14]], (x, y, s) => tree(g, x, y, s, ...LEAF), open && open.has('meadow1') ? [161] : [], open && !open.has('trail') ? [-45] : []);
      tree(g, 92, 168, 28, ...LEAF); tree(g, 386, 276, 28, ...LEAF);
      stump(g, 268, 272, 14); log(g, 146, 318, 40); rock(g, 394, 198, 11);
      mushroom(g, 122, 332); mushroom(g, 172, 330, '#f2c14e'); mushroom(g, 286, 284);
      bush(g, 62, 258, 15, '#3f8a46', '#55a657'); bush(g, 412, 226, 13, '#3f8a46', '#55a657');
    },
    anim(g, t) {  // butterflies, and leaves drifting down
      for (let i = 0; i < 2; i++) {
        const x = 233 + wave(t / 2300 + i * 2.4) * 130, y = 240 + wave(t / 1700 + i * 3.1) * 90, f = wave(t / 90 + i) > 0 ? 4 : 2;
        g.fillStyle = ['#fff6a8', '#cde7ff'][i]; g.fillRect(x - f, y, f, 3); g.fillRect(x + 1, y, f, 3);
      }
      for (let i = 0; i < 4; i++) {
        const k = ((t / 9000 + i * 0.27) % 1), x = 70 + i * 96 + wave(t / 700 + i) * 14, y = 80 + k * 320;
        g.fillStyle = fade('120,180,90', 0.75 * wave(k * Math.PI)); g.fillRect(x, y, 4, 2); g.fillRect(x + 1, y + 1, 3, 2);
      }
    },
  },
  // deeper in: a pond with a brook, older trees, the trail from the entrance on to the deep woods
  trail: {
    draw(g, r, open) {
      g.fillStyle = '#6fb562'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#67ac5b', '#7bc06c', '#62a556'], 4);
      for (const [x, y, rx, ry] of [[200, 200, 100, 60], [130, 300, 70, 40]]) ellipse(g, x, y, rx, ry, 'rgba(255,250,190,0.10)');
      const e = !open || open.has('entrance'), d = !open || open.has('deep');
      if (open && open.has('wetlands1')) path(g, [[300, 224], [382, 214], [396, 292], [500, 342]], 24, '#cdb684', '#b59d68');
      path(g, [...(e ? [[-30, 400], [70, 330]] : []), [150, 290], [250, 235], [330, 215], ...(d ? [[400, 186], [500, 150]] : [])], 28, '#cdb684', '#b59d68');
      path(g, [[330, 320], [380, 360], [420, 420], [440, 500]], 16, '#5aa6d6', '#b9d98a');  // the brook leaves the pond
      pond(g, 312, 300, 40, r);
      if (!painted()) { ellipse(g, 300, 290, 8, 6, '#4f9a5a'); ellipse(g, 328, 312, 6, 5, '#4f9a5a'); flower(g, 300, 288, '#ff8fb0'); }
      for (let i = 0; i < 80; i++) { const x = Math.round(40 + r() * 390), y = Math.round(90 + r() * 310); if (dry(x, y)) tuft(g, x, y, '#559a4b'); }
      const pet = ['#fff', '#b48cff', '#ffd45e'];
      for (let i = 0; i < 12; i++) { const cx = 60 + r() * 340, cy = 110 + r() * 270; for (let k = 0; k < 3; k++) { const x = Math.round(cx + r() * 16), y = Math.round(cy + r() * 12); if (dry(x, y)) flower(g, x, y, pet[i % 3]); } }
      for (const [x, y] of AREAS.trail.grass) tallGrass(g, r, x, y, '#458f47', '#5ba656');
      g.save(); g.beginPath(); g.rect(0, 0, W, W); g.arc(CX, CY, 204, 0, Math.PI * 2, true); g.fillStyle = '#417f4b'; g.fill(); g.restore();
      const OLD = ['#2a6c3a', '#38854a', '#52a25e'];
      rim(g, r, [[151, 13], [-16, 13]], (x, y, s) => tree(g, x, y, s, ...OLD), open && open.has('wetlands1') ? [22] : [], [...(e ? [] : [151]), ...(d ? [] : [-16])]);
      tree(g, 156, 156, 28, ...OLD); tree(g, 262, 124, 24, ...OLD); tree(g, 372, 132, 24, ...OLD);
      rock(g, 214, 250, 13, '#8f979e'); rock(g, 228, 258, 7, '#a2a9b0');
      mushroom(g, 180, 172); mushroom(g, 282, 142, '#f2c14e'); mushroom(g, 120, 262, '#b48cff');
      bush(g, 60, 220, 14, '#377f43', '#4c9a52'); bush(g, 250, 372, 14, '#377f43', '#4c9a52');
    },
    anim(g, t) {  // light on the water, a dragonfly
      for (let i = 0; i < 4; i++) {
        const a = t / 1500 + i * 1.6;
        g.fillStyle = fade('255,255,255', 0.35 + 0.35 * wave(t / 220 + i)); g.fillRect(312 + wave2(a) * 20, 300 + wave(a * 1.3) * 14, 4, 2);
      }
      const x = 300 + wave(t / 900) * 60, y = 270 + wave2(t / 700) * 34, f = wave(t / 60) > 0 ? 5 : 3;
      g.fillStyle = '#9fe8ff'; g.fillRect(x - f, y, f, 2); g.fillRect(x + 1, y, f, 2); g.fillStyle = '#2a6c8a'; g.fillRect(x - 1, y - 1, 2, 5);
    },
  },
  // the heart of the forest: dark, tall pines, moss, a little light falling in
  deep: {
    draw(g, r) {
      g.fillStyle = '#4f9159'; g.fillRect(0, 0, W, W);
      speckle(g, r, 1000, ['#498952', '#57995f', '#44814d'], 4);
      speckle(g, r, 160, ['#6b5a3c', '#7a6845'], 3);
      path(g, [[233, 500], [233, 400], [226, 330], [236, 280]], 26, '#8a7a55', '#74653f');
      for (const [x, y, rx, ry] of [[236, 250, 70, 46], [200, 170, 40, 24], [292, 226, 36, 22]]) ellipse(g, x, y, rx, ry, 'rgba(255,246,170,0.16)');
      for (let i = 0; i < 70; i++) tuft(g, Math.round(40 + r() * 390), Math.round(90 + r() * 310), '#3d7a47');
      for (let i = 0; i < 8; i++) { const cx = 70 + r() * 320, cy = 120 + r() * 250; for (let k = 0; k < 2; k++) flower(g, Math.round(cx + r() * 14), Math.round(cy + r() * 10), '#cdb4ff'); }
      for (const [x, y] of AREAS.deep.grass) tallGrass(g, r, x, y, '#35723f', '#478a4c');
      g.save(); g.beginPath(); g.rect(0, 0, W, W); g.arc(CX, CY, 204, 0, Math.PI * 2, true); g.fillStyle = '#2c5c40'; g.fill(); g.restore();
      rim(g, r, [[90, 12]], (x, y, s) => pine(g, x, y, s + 2));
      pine(g, 120, 150, 32); pine(g, 344, 162, 32); pine(g, 150, 300, 28); pine(g, 330, 304, 26);
      rock(g, 236, 216, 13, '#7f8a80'); ellipse(g, 233, 210, 9, 4, '#5e9c5a');
      for (const [x, y, c] of [[186, 322, '#e8503a'], [300, 330, '#f2c14e'], [176, 190, '#b48cff'], [312, 200, '#e8503a'], [250, 150, '#f2c14e']]) mushroom(g, x, y, c);
    },
    anim(g, t) {  // dust in the light, a pair of eyes now and then
      for (let i = 0; i < 6; i++) {
        const k = ((t / 7000 + i * 0.17) % 1), x = 190 + i * 18 + wave(t / 900 + i) * 8, y = 200 + k * 90;
        g.fillStyle = fade('255,246,190', 0.6 * wave(k * Math.PI)); g.fillRect(x, y, 2, 2);
      }
      if (Math.floor(t / 2600) % 4 === 0 && (t % 2600) < 1500) { g.fillStyle = '#fff6a8'; g.fillRect(64, 196, 3, 2); g.fillRect(71, 196, 3, 2); }
    },
  },
};

const cache = new Map(), KEEP = 4; onArt(() => cache.clear());  // pictures of areas at a time: this one, the one it came from, a fight's
const more = {}, artOf = (id) => ART[id] || (more[id] ??= regionArt(id)) || ART.entrance;  // the regions of the expansion
// open: the pathways found (their `to`); without it, all there are in the forest of the game without the expansion
export function areaCanvas(id, open = null) {
  const key = open ? `${id}:${[...open].sort()}` : id;
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const art = artOf(id);
  while (cache.size >= KEEP) cache.delete(cache.keys().next().value);
  inOrder(() => art.draw(c.getContext('2d'), rng(id.length * 7919 + id.charCodeAt(0) * 131), open));
  cache.set(key, c);
  return c;
}
export const areaAnim = (id, g, t) => artOf(id).anim(g, t);

// ---- things that change
const BERRY = { oran: ['#4a92c5', '#9fd3f5'], sitrus: ['#e6ba63', '#fff0b0'], pecha: ['#f78aa5', '#ffd0dc'] };
const BERRY_AT = [[-10, -4], [8, -9], [-1, -17], [12, 1], [-13, -13]];
// a berry bush, anchored at its foot; with berries when it is ready, bare when it was picked
const BUSH = 1.65;  // big enough for small fingers
export function drawBush(g, x, y, item, ready, now, pointed = false) {
  if (pointed) liveBush(g, x, y, item, ready, now, true); else stamp(g, `bush:${item}:${!!ready}`, x, y, [-40, -52, 84, 74], (q) => liveBush(q, 0, 0, item, ready, 0));
}
function liveBush(g, x, y, ...o) { g.save(); g.translate(x, y); g.scale(BUSH, BUSH); oneBush(g, 0, 0, ...o); g.restore(); }
function oneBush(g, x, y, item, ready, now, pointed = false) {
  const sway = pointed ? Math.sin(now / 70) * 1.5 : 0;
  ellipse(g, x + 2, y + 2, 21, 8, 'rgba(0,0,0,0.2)');
  if (paint(g, `berry-bush-${ready ? { sitrus: 'yellow', pecha: 'pink' }[item] || 'blue' : 'empty'}`, x + sway, y + 5, 45, { foot: true })) return;
  for (const [dx, dy, rr, c] of [[-10, -8, 12, '#3f8a46'], [10, -8, 12, '#3f8a46'], [0, -15, 14, ready ? '#58aa5a' : '#4f9a52'], [-4, -18, 6, ready ? '#7cc873' : '#62ab60']]) circle(g, x + dx + sway, y + dy, rr, c);
  if (!ready) { g.fillStyle = '#6b4a2a'; for (const [dx, dy] of BERRY_AT.slice(0, 3)) g.fillRect(x + dx, y + dy, 2, 3); return; }
  const [col, light] = BERRY[item] || BERRY.oran;
  for (const [dx, dy] of BERRY_AT) {
    circle(g, x + dx + sway, y + dy, 4.6, '#1b1b25'); circle(g, x + dx + sway, y + dy, 3.6, col);
    g.fillStyle = light; g.fillRect(x + dx + sway - 2, y + dy - 2, 2, 2);
  }
}

// the sign of the game without the expansion, until the user wants the new one there too
function oldSign(g, x, y, sway) {
  ellipse(g, x + 2, y + 1, 11, 4, 'rgba(0,0,0,0.22)');
  g.fillStyle = '#6b4a2a'; g.fillRect(x - 2, y - 26, 4, 27);
  g.fillStyle = '#1b1b25'; g.fillRect(x - 14 + sway, y - 30, 28, 14);
  g.fillStyle = '#c9a26b'; g.fillRect(x - 13 + sway, y - 29, 26, 12); g.fillStyle = '#e0bd88'; g.fillRect(x - 13 + sway, y - 29, 26, 3);
  g.fillStyle = '#6b4a2a'; g.fillRect(x - 8 + sway, y - 24, 12, 3);
  g.beginPath(); g.moveTo(x + 4 + sway, y - 28); g.lineTo(x + 10 + sway, y - 22.5); g.lineTo(x + 4 + sway, y - 17); g.closePath(); g.fill();
}
// a pathway. Not found yet: something glints between the trees. Found: a signpost, its board
// a pointer the way the path goes (dir, an angle). mark(x, y, r): a small picture of the region behind it
export function drawPath(g, x, y, known, now, pointed = false, dir = null, mark = null, rid = '') {
  if (!known) {
    const k = 0.5 + 0.5 * wave(now / 260), bob = 3 * wave(now / 420);
    circle(g, x, y - 22 + bob, 13 + k * 2, fade('255,255,255', 0.18 + 0.14 * k));
    stamp(g, 'path?', x, y - 22 + bob, [-12, -12, 24, 24], (q) => { circle(q, 0, 0, 10, 'rgba(42,42,54,0.72)'); q.fillStyle = '#ffe58a'; q.font = 'bold 15px ui-monospace, Menlo, Consolas, monospace'; q.textBaseline = 'top'; q.fillText('?', -4.5, -8); });
    for (let i = 0; i < 3; i++) { const a = now / 500 + i * 2.1; g.fillStyle = fade('255,240,170', 0.5 + 0.5 * wave(now / 150 + i)); g.fillRect(x + wave2(a) * 19 - 1, y - 22 + bob + wave(a) * 15 - 1, 3, 3); }
    return;
  }
  const sway = pointed ? Math.sin(now / 70) * 1.2 : 0;
  if (pointed) sign(g, x, y, sway, dir, mark); else stamp(g, `sign:${dir === null ? 'old' : Math.round(dir * 100)}:${rid}`, x, y, [-34, -68, 68, 78], (q) => sign(q, 0, 0, 0, dir, mark && ((...o) => mark(...o, q))));
}
function sign(g, x, y, sway, dir, mark) {
  if (dir === null) { oldSign(g, x, y, sway); return; }
  ellipse(g, x + 2, y + 1, 12, 4, 'rgba(0,0,0,0.22)');
  const mirror = Math.cos(dir) < 0;
  if (paint(g, 'signpost-support', x, y + 2, 44, { foot: true })) {
    g.save(); g.translate(x + sway, y - 27); if (mirror) g.scale(-1, 1); g.rotate(mirror ? Math.PI - dir : dir); paint(g, 'arrow-board', 1, 0, 48); g.restore();
    if (mark) { circle(g, x, y - 51, 13, '#1b1b25'); circle(g, x, y - 51, 11.8, '#fff'); mark(x, y - 51, 11); } return;
  }
  g.fillStyle = '#1b1b25'; g.fillRect(x - 3.5, y - 40, 7, 41); g.fillStyle = '#7b5531'; g.fillRect(x - 2, y - 39, 4, 39);
  const left = Math.cos(dir) < 0, board = (d, col) => { g.beginPath(); g.moveTo(-20 - d, -8 - d); g.lineTo(12 + d * 0.5, -8 - d); g.lineTo(24 + d * 1.5, 0); g.lineTo(12 + d * 0.5, 8 + d); g.lineTo(-20 - d, 8 + d); g.closePath(); g.fillStyle = col; g.fill(); };
  g.save(); g.translate(x + sway, y - 28); if (left) g.scale(-1, 1); g.rotate(left ? Math.PI - dir : dir);  // mirrored to the left: its light stays on top
  board(2, '#1b1b25'); board(0, '#c9a26b'); g.fillStyle = '#e6c793'; g.fillRect(-20, -8, 32, 3); g.fillStyle = '#6b4a2a'; g.fillRect(-13, -2, 15, 4); g.beginPath(); g.moveTo(1, -6); g.lineTo(12, 0); g.lineTo(1, 6); g.closePath(); g.fill();
  g.restore();
  if (mark) { circle(g, x, y - 50, 13, '#1b1b25'); circle(g, x, y - 50, 11.5, '#fff'); mark(x, y - 50, 10); }
}

// ---- hints (trek.js conceal): something is there, not what
// on snow, sand and pale floors the glint is golden; on dark ground the footprints are light
const PALE = new Set(['mountain2', 'mountain3', 'lab1', 'lab2', 'coast1', 'coast2', 'coast3']), DARK = new Set(['caverns1', 'caverns2', 'caverns3', 'volcanic2', 'volcanic3', 'lab3']);
export function drawHint(g, kind, x, y, now, item = '', area = '') {
  if (kind === 'bush') {  // now and then it shakes, leaves come down
    const k = (now + x * 9) % 2400, sway = k < 700 ? wave(k / 32) * 2 : 0; drawBush(g, x + sway, y, item, false, now);
    for (let i = 0; i < 3; i++) { const a = (now / 1500 + i * 0.33) % 1; g.fillStyle = fade('196,232,112', 1 - a); g.fillRect(x - 20 + i * 18 + wave(a * 6 + i) * 5, y - 40 + a * 42, 6, 4); }
  } else if (kind === 'path') {  // footprints that lead out of the area
    const d = Math.atan2(y - 233, x - 233), ink = DARK.has(area) ? 'rgba(236,226,206,0.6)' : 'rgba(70,48,22,0.62)';
    stamp(g, `steps:${DARK.has(area)}${Math.round(d * 100)}`, x, y, [-92, -92, 184, 184], (q) => { q.rotate(d); for (let i = 0; i < 5; i++) { const u = -74 + i * 17, v = i % 2 ? 6 : -6; ellipse(q, u, v, 5, 3.6, ink); for (const t of [-3.6, 0, 3.6]) circle(q, u + 7, v + t, 1.6, ink); } });
  } else {  // a glint
    const gold = PALE.has(area) ? ['255,206,48', '110,62,0'] : [], k = ((now + x * 7) % 1700) / 1700, a = Math.sin(Math.min(1, k * 1.6) * Math.PI); spark(g, x, y - 8, 5 + 11 * a, Math.max(0.3, a), ...gold); spark(g, x + 12, y - 20, 5, 0.4 + 0.4 * wave(now / 200), ...gold);
  }
}
export function spark(g, x, y, r, a, col = '255,251,224', edge = '120,90,10') {
  g.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.28 : r, w = (i * Math.PI) / 4; if (i) g.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); else g.moveTo(x + q, y); }
  g.closePath(); g.strokeStyle = fade(edge, a * 0.6); g.lineWidth = 1.5; g.stroke(); g.fillStyle = fade(col, a); g.fill();
}

// rustling grass: something is in there. A patch that shakes, leaves flying up now and then.
export function drawRustle(g, x, y, now, pointed = false, sign = true) {
  const k = now / (pointed ? 45 : 85), burst = (now % 1900) / 1900;
  if (!paint(g, 'rustling-grass', x + wave(k) * 1.6, y + 7, 46, { foot: true, turn: wave(k + 1) * 0.06 }))
  for (let i = -3; i <= 3; i++) {
    const sway = wave(k + i * 1.7) * 3.2, h = 15 - Math.abs(i) * 2;
    g.strokeStyle = i % 2 ? '#3d8a44' : '#63b55d'; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + i * 5, y + 4); g.lineTo(x + i * 5 + sway, y + 4 - h); g.stroke();
  }
  if (burst < 0.45) for (let i = 0; i < 3; i++) {
    const a = burst / 0.45, lx = x + (i - 1) * 11 + wave(a * 5 + i) * 4, ly = y - 12 - a * 20;
    g.fillStyle = fade('150,220,120', 1 - a); g.fillRect(lx, ly, 4, 3);
  }
  if (!sign) return;
  const b = 2 * wave(now / 230);
  circle(g, x, y - 30 + b, 8, 'rgba(42,42,54,0.72)');
  g.fillStyle = '#b8f0a0'; g.fillRect(x - 1.5, y - 35 + b, 3, 6); g.fillRect(x - 1.5, y - 27 + b, 3, 3);
}
