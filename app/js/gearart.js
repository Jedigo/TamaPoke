// Pixel art for the equipment, the feeder and the money icon (DESIGN.md §10). The equipment and
// the feeder are drawn sprites (app/gear/<k>/*.png, made by tools/gear_sprites.py) with their own
// shadow on the ground, in several sizes: the one that fits the screen is drawn, smoothed (nothing
// else is), so its detail stays. The money icon, and a stand-in for each sprite that can't be loaded,
// are drawn in code as follows.
//
// Each object is drawn pixel by pixel on a small grid (artGrid, pure: tests read it), gets a
// dark outline and light from the top-left, and is drawn scaled with nearest-neighbour
// (canvas imageSmoothing is off): 3 screen px per pixel in the habitat, 2 in the pasture, so
// it matches the Pokemon around it. The ground point (anchor) is the bottom centre.

const OUT = '#2a2433';
// a grid: w x h colours ('' = empty)
function grid(w, h) { return { w, h, px: Array.from({ length: h }, () => new Array(w).fill('')) }; }
const set = (G, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < G.w && y < G.h) G.px[y][x] = c; };
const rect = (G, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(G, x + i, y + j, c); };
// a filled ellipse; shade(dx, dy) in -1..1 picks the colour (light top-left, dark bottom-right)
function oval(G, cx, cy, rx, ry, shade) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    if (dx * dx + dy * dy <= 1) set(G, x, y, typeof shade === 'function' ? shade(dx, dy) : shade);
  }
}
const tri = (lite, mid, dark) => (dx, dy) => (dx + dy < -0.7 ? lite : dx + dy > 0.55 ? dark : mid);
// the dark line around everything drawn (not inside it)
function outline(G) {
  const add = [];
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) {
    if (G.px[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => G.px[y + b] && G.px[y + b][x + a] && G.px[y + b][x + a] !== OUT)) add.push([x, y]);
  }
  for (const [x, y] of add) G.px[y][x] = OUT;
  return G;
}

const ART = {
  ball() {  // a two-colour toy ball
    const G = grid(13, 13);
    oval(G, 6.5, 6.5, 5.5, 5.5, tri('#ffe28a', '#f2c14e', '#d39a2c'));
    for (let y = 1; y < 12; y++) { const w = Math.round(Math.sqrt(Math.max(0, 30 - (y - 6) ** 2)) * 0.35); rect(G, 6 - w, y, 2 + w * 0 + 1, 1, y < 5 ? '#5cc3a8' : '#3fa58e'); }
    rect(G, 3, 3, 2, 1, '#fff'); set(G, 3, 4, '#fff');
    return outline(G);
  },
  doll() {  // a round plush with two ears (no particular Pokemon)
    const G = grid(17, 18);
    oval(G, 4.5, 4, 2.6, 3.4, tri('#ffd0dc', '#f7a2b8', '#d97a96')); oval(G, 12.5, 4, 2.6, 3.4, tri('#ffd0dc', '#f7a2b8', '#d97a96'));
    oval(G, 4.6, 4.6, 1.1, 1.8, '#c95f80'); oval(G, 12.4, 4.6, 1.1, 1.8, '#c95f80');
    oval(G, 8.5, 10, 6.5, 6, tri('#ffd0dc', '#f7a2b8', '#d97a96'));
    rect(G, 6, 9, 1, 2, OUT); rect(G, 11, 9, 1, 2, OUT); rect(G, 8, 12, 2, 1, '#c95f80');
    oval(G, 4.5, 15.5, 2, 1.3, '#d97a96'); oval(G, 12.5, 15.5, 2, 1.3, '#d97a96');
    set(G, 5, 8, '#fff');
    return outline(G);
  },
  music() {  // a wooden box with its lid open and a little crank
    const G = grid(21, 17);
    rect(G, 3, 1, 15, 5, '#9a6234'); rect(G, 4, 2, 13, 3, '#b67a45');                 // the lid, standing open
    rect(G, 3, 6, 15, 4, '#d9a46a'); rect(G, 5, 7, 11, 2, '#f2c14e');                 // the top, the golden comb
    for (let x = 6; x < 15; x += 2) set(G, x, 7, '#fff3c0');
    rect(G, 3, 10, 15, 6, '#8a552c'); rect(G, 3, 10, 15, 1, '#a96a38');               // the front
    rect(G, 9, 12, 3, 2, '#f2c14e');
    rect(G, 18, 11, 2, 1, '#c9c9cf'); rect(G, 19, 9, 1, 3, '#c9c9cf'); set(G, 19, 8, '#e0433a');  // the crank
    return outline(G);
  },
  bag() {  // a standing punching bag on a round base
    const G = grid(15, 29);
    oval(G, 7.5, 25.5, 6.5, 2.8, tri('#7a7d8c', '#5c5f6c', '#43454f'));
    rect(G, 6, 21, 3, 4, '#5c5f6c');
    oval(G, 7.5, 5, 5, 4, tri('#f07a62', '#d9533f', '#a83a2b')); rect(G, 2.5, 5, 10, 13, '#d9533f'); oval(G, 7.5, 18, 5, 3.5, tri('#f07a62', '#d9533f', '#a83a2b'));
    rect(G, 3, 5, 2, 12, '#f07a62'); rect(G, 11, 5, 2, 13, '#a83a2b');
    rect(G, 3, 9, 10, 2, '#2f2f3a'); rect(G, 3, 15, 10, 1, '#2f2f3a');                  // straps
    rect(G, 6, 0, 3, 2, '#c9c9cf');
    return outline(G);
  },
  dummy() {  // a straw training dummy on a wooden post
    const G = grid(19, 29);
    rect(G, 8, 13, 3, 15, '#8a552c'); rect(G, 8, 13, 1, 15, '#a96a38');               // post
    oval(G, 9.5, 27, 5, 1.6, '#6b4a2a');
    rect(G, 1, 9, 17, 3, '#a96a38'); rect(G, 1, 9, 17, 1, '#c98d55');                 // arms
    oval(G, 9.5, 14, 5, 5.5, tri('#f3dc8c', '#e3c262', '#c29d3e'));                    // straw body
    for (const y of [11, 14, 17]) for (let x = 6; x <= 13; x += 2) set(G, x, y, '#c29d3e');
    oval(G, 9.5, 4.5, 4, 4, tri('#f8e9b5', '#ead38a', '#c9ad5c'));                     // head
    rect(G, 7, 4, 1, 1, OUT); rect(G, 11, 4, 1, 1, OUT); rect(G, 8, 6, 3, 1, '#b5422f');
    rect(G, 4, 15, 11, 1, '#e0433a');                                                  // a red band
    return outline(G);
  },
  course() {  // three low hurdles on a strip of worn ground
    const G = grid(47, 14);
    oval(G, 23.5, 9, 23, 4.5, '#c9a96e');
    for (const cx of [8, 23.5, 39]) {
      const x = Math.round(cx);
      rect(G, x - 6, 3, 2, 7, '#7d5833'); rect(G, x + 5, 3, 2, 7, '#7d5833');        // posts
      for (let i = 0; i < 12; i++) rect(G, x - 6 + i, 4, 1, 2, i % 4 < 2 ? '#f4f4f0' : '#e0433a');  // the bar
    }
    return outline(G);
  },
  mat() {  // an exercise mat, slightly in perspective, rolled at the far end
    const G = grid(29, 11);
    for (let y = 2; y < 10; y++) { const inset = Math.round((9 - y) * 0.4); rect(G, 2 + inset, y, 25 - inset * 2, 1, y % 3 === 0 ? '#6fb0e0' : '#4f93c4'); }
    oval(G, 14.5, 2, 12, 1.6, tri('#8cc4ee', '#5aa0d4', '#3f7fae'));
    rect(G, 4, 9, 21, 1, '#3f7fae');
    return outline(G);
  },
  cushion() {  // a plump round cushion with a button
    const G = grid(25, 13);
    oval(G, 12.5, 6.5, 11.5, 5.5, tri('#d7b7f0', '#b48cdc', '#8c64b8'));
    oval(G, 12.5, 6, 7, 3, tri('#e4ccf6', '#c6a2e8', '#a07cc8'));
    rect(G, 12, 6, 2, 1, '#6f4c94');
    for (const [x, y] of [[1, 6], [23, 6], [12, 0], [12, 12]]) set(G, x, y, '#8c64b8');
    return outline(G);
  },
  basin() {  // a wooden tub with fresh water
    const G = grid(21, 15);
    oval(G, 10.5, 9, 9.5, 5.5, tri('#b67a45', '#9a6234', '#7a4a24'));
    rect(G, 1, 6, 19, 4, '#9a6234');
    oval(G, 10.5, 6, 9.5, 4, tri('#c98d55', '#b67a45', '#9a6234'));
    oval(G, 10.5, 6, 7.5, 2.8, tri('#9fd4f2', '#5aa6d6', '#3f86bd'));
    rect(G, 7, 5, 3, 1, '#d9f0ff');
    for (const x of [4, 10, 16]) rect(G, x, 9, 1, 5, '#7a4a24');                       // staves
    rect(G, 1, 10, 19, 1, '#6b6e7a');                                                  // the hoop
    return outline(G);
  },
  coin() {  // the money icon: a gold coin with the rouble-like P (Poke Dollar)
    const G = grid(11, 11);
    oval(G, 5.5, 5.5, 5, 5, tri('#ffe9a0', '#f2c14e', '#c98d2c'));
    oval(G, 5.5, 5.5, 3.6, 3.6, '#e8b13c');
    rect(G, 4, 2, 1, 7, '#8a5a14'); rect(G, 5, 2, 2, 1, '#8a5a14'); rect(G, 7, 3, 1, 2, '#8a5a14'); rect(G, 5, 5, 2, 1, '#8a5a14'); rect(G, 3, 7, 4, 1, '#8a5a14');
    return outline(G);
  },
};
export const ART_IDS = Object.keys(ART);
const grids = new Map();
export function artGrid(id) {
  if (!grids.has(id)) grids.set(id, ART[id] ? ART[id]() : outline(grid(4, 4)));
  return grids.get(id);
}

// ---- the drawn sprites. at: the pixel that stands on the ground point. A sprite that is still
// loading isn't drawn; one that can't be loaded is replaced by its stand-in above.
export const FEEDER_LEVELS = 7;  // the feeder's pictures side by side, empty to full
const SPRITES = {
  ball: { size: [14, 15], at: [7, 13], roll: [7, 7] }, doll: { size: [22, 22], at: [11, 20] }, music: { size: [24, 26], at: [12, 24] },
  bag: { size: [24, 31], at: [12, 28], swing: [18, 6] },  // swing: where the moving layer hangs from; roll: the ball's middle
  dummy: { size: [25, 30], at: [12, 28] }, course: { size: [34, 27], at: [17, 25] }, mat: { size: [31, 17], at: [15, 15] },
  cushion: { size: [31, 23], at: [15, 21] }, basin: { size: [29, 22], at: [14, 20] },
  feeder: { size: [28, 23], at: [14, 21] },
};
export const SPRITE_IDS = Object.keys(SPRITES), SPRITE_FILES = [...SPRITE_IDS, 'bag_swing', 'ball_roll'];
// the sizes of the pictures: k real screen px per unit of `size` (pasture and habitat on a small
// screen, then on a phone's)
export const SPRITE_SCALES = [2, 3, 5, 8];
const images = new Map();  // 'k/file' -> { img, state: 'wait' | 'ok' | 'no' }
if (typeof Image !== 'undefined') for (const k of SPRITE_SCALES) for (const f of SPRITE_FILES) {
  const e = { img: new Image(), state: 'wait' };
  e.img.onload = () => { e.state = 'ok'; }; e.img.onerror = () => { e.state = 'no'; };
  e.img.src = `gear/${k}/${f}.png`;
  images.set(`${k}/${f}`, e);
}
const settled = new Map(), whole = new Map();  // once everything has arrived (or failed) the answer stays
const stateAt = (id, k) => {
  const key = `${k}/${id}`, was = settled.get(key);
  if (was) return was;
  const all = (SPRITES[id].swing ? [id, `${id}_swing`] : SPRITES[id].roll ? [id, `${id}_roll`] : [id]).map((f) => images.get(`${k}/${f}`));
  const now = all.some((e) => !e || e.state === 'no') ? 'no' : all.some((e) => e.state === 'wait') ? 'wait' : 'ok';
  if (now !== 'wait') settled.set(key, now);
  return now;
};
// 'ok': draw the sprite, 'wait': not yet, 'no': the stand-in
export function spriteState(id) {
  const was = whole.get(id);
  if (was) return was;
  const all = SPRITES[id] ? SPRITE_SCALES.map((k) => stateAt(id, k)) : [], now = all.includes('ok') ? 'ok' : all.includes('wait') ? 'wait' : 'no';
  if (!all.includes('wait')) whole.set(id, now);
  return now;
}
// which of the loaded sizes to draw at `px` real px per unit: the smallest that is big enough
export const pickScale = (px, loaded) => loaded.find((k) => k >= px - 0.35) ?? loaded[loaded.length - 1];
export const artSize = (id) => { if (SPRITES[id] && spriteState(id) !== 'no') return SPRITES[id].size; const G = artGrid(id); return [G.w, G.h]; };

const canvases = new Map();
function canvasOf(id) {
  if (canvases.has(id)) return canvases.get(id);
  const G = artGrid(id), c = document.createElement('canvas');
  c.width = G.w; c.height = G.h;
  const cg = c.getContext('2d');
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) if (G.px[y][x]) { cg.fillStyle = G.px[y][x]; cg.fillRect(x, y, 1, 1); }
  canvases.set(id, c);
  return c;
}
// draws it standing on (x, y), s screen px per pixel. o: { tilt (radians: what can move on it),
// roll (radians: the ball turned about its middle) and up (px off the ground), flip (mirrored), shadow (the stand-ins'), level (the feeder's picture) }
export function drawArt(g, id, x, y, s, o = {}) {
  const state = SPRITES[id] ? spriteState(id) : 'no';
  if (state === 'wait') return;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  if (o.flip) g.scale(-1, 1);
  if (state === 'ok') {
    const { size: [w, h], at: [ax, ay], swing, roll } = SPRITES[id];
    const m = g.getTransform(), k = pickScale(s * Math.hypot(m.a, m.b), SPRITE_SCALES.filter((n) => stateAt(id, n) === 'ok'));
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';  // until restore()
    if (roll && o.roll !== undefined) {  // only the ball turns: its shadow stays on the ground
      const [px, py] = roll;
      g.beginPath(); g.ellipse(0, -s * 0.6, s * 5.4, s * 1.7, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(70,52,76,0.5)'; g.fill();
      g.translate(0, (py - ay) * s - (o.up || 0)); g.rotate(o.roll);
      g.drawImage(images.get(`${k}/${id}_roll`).img, -px * s, -py * s, w * s, h * s);
      g.restore();
      return;
    }
    if (o.tilt && !swing) g.rotate(o.tilt);
    g.drawImage(images.get(`${k}/${id}`).img, (o.level || 0) * w * k, 0, w * k, h * k, -ax * s, -ay * s, w * s, h * s);
    if (swing) {  // the bag hangs from its beam: only it moves
      const [px, py] = swing;
      g.translate((px - ax) * s, (py - ay) * s);
      if (o.tilt) g.rotate(o.tilt);
      g.drawImage(images.get(`${k}/${id}_swing`).img, -px * s, -py * s, w * s, h * s);
    }
  } else {
    if (o.up) g.translate(0, -o.up);
    const c = canvasOf(id), w = c.width * s, h = c.height * s;
    if (o.shadow !== false) { g.beginPath(); g.ellipse(0, -s, w * 0.46, Math.max(3, s * 2), 0, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fill(); }
    if (o.tilt) g.rotate(o.tilt);
    g.drawImage(c, -Math.round(w / 2), -h, w, h);
  }
  g.restore();
}
// the same, in the middle of a box (shop, lists): the biggest scale that fits, in half steps
export function drawArtIn(g, id, x, y, bw, bh, max = 4) {
  const [w, h] = artSize(id), s = Math.max(1, Math.min(max, Math.floor(Math.min(bw / w, bh / h) * 2) / 2));
  const [ax, ay] = SPRITES[id] && spriteState(id) !== 'no' ? SPRITES[id].at : [w / 2, h];
  drawArt(g, id, x + bw / 2 + (ax - w / 2) * s, y + bh / 2 + (ay - h / 2) * s, s, { shadow: false });
}
