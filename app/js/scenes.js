// Top-down world scenes, drawn procedurally (no image assets) into a cached
// 466x466 canvas, plus a cheap animated overlay per scene. Each scene also
// lists obstacle circles [x, y, r] that pets won't walk through.
import { paint, painted, flushOrder, inOrder, onArt } from './paint.js';
const W = 466, CX = 233, CY = 233;

export function rng(seed) {  // mulberry32: deterministic decoration per scene
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

// ---- shape helpers (top-down) ----
export function circle(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
export function ellipse(g, x, y, rx, ry, c) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
export function speckle(g, r, n, colors, size = 3, area = null) {
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * W;
    if (area && !area(x, y)) continue;
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.fillRect(Math.round(x), Math.round(y), size, size);
  }
}
export function tuft(g, x, y, c) {  // little grass tuft
  if (paint(g, 'grass-tuft', x + 1, y + 1, 13, { tint: [c, 0.6] })) return;
  g.fillStyle = c;
  g.fillRect(x, y, 2, 5); g.fillRect(x - 3, y + 1, 2, 4); g.fillRect(x + 3, y + 1, 2, 4);
}
const PETAL = { '#fff': 'white', '#ffd45e': 'yellow', '#b48cff': 'purple', '#cdb4ff': 'purple', '#ff9a5e': 'yellow' };
export function flower(g, x, y, petal) {
  if (paint(g, `flower-${PETAL[petal] || 'pink'}`, x + 1, y, 10)) return;
  g.fillStyle = petal;
  g.fillRect(x - 2, y, 2, 2); g.fillRect(x + 2, y, 2, 2); g.fillRect(x, y - 2, 2, 2); g.fillRect(x, y + 2, 2, 2);
  g.fillStyle = '#ffe58a'; g.fillRect(x, y, 2, 2);
}
// a painted thing standing here: its shadow, then the picture, its foot a little below the middle of its place
const mix = (c, much) => (c ? { foot: true, tint: [c, much] } : { foot: true });
export function stand(g, name, x, y, r, wide, col = '', much = 0.3, low = 0.8) {
  if (!paint(g, name, x, y + r * low, r * wide, mix(col, much))) return false;
  return true;
}
const warm = (c) => { const n = parseInt(c.slice(1), 16); return (n >> 16) > ((n >> 8) & 255) + 12; };
const cool = (c) => { const n = parseInt(c.slice(1), 16); return (n & 255) > (n >> 16) + 10; };
export function tree(g, x, y, r, dark, mid, light) {  // round canopy seen from above
  if (stand(g, warm(mid) ? 'autumn-tree' : 'round-tree', x, y, r, 2.35, mid, 0.28)) return;
  ellipse(g, x + r * 0.25, y + r * 0.35, r * 1.05, r * 0.95, 'rgba(0,0,0,0.22)');
  circle(g, x, y, r, dark);
  circle(g, x - r * 0.12, y - r * 0.12, r * 0.78, mid);
  circle(g, x - r * 0.3, y - r * 0.32, r * 0.38, light);
}
export function bush(g, x, y, r, dark, mid) {
  if (stand(g, 'bush', x, y, r, 2.4, mid, 0.3, 0.7)) return;
  ellipse(g, x + 2, y + 4, r * 1.1, r * 0.8, 'rgba(0,0,0,0.18)');
  circle(g, x - r * 0.4, y, r * 0.7, dark); circle(g, x + r * 0.4, y, r * 0.7, dark); circle(g, x, y - r * 0.3, r * 0.75, mid);
}
export function rock(g, x, y, r, c = '#9aa0a8') {
  if (r > 5 && stand(g, cool(c) ? 'ice-rock' : warm(c) ? 'brown-cave-rock' : 'gray-rock', x, y, r, 2.25, c, 0.3, 0.7)) return;
  ellipse(g, x + 2, y + 3, r, r * 0.7, 'rgba(0,0,0,0.2)');
  ellipse(g, x, y, r, r * 0.75, c);
  ellipse(g, x - r * 0.25, y - r * 0.2, r * 0.45, r * 0.3, 'rgba(255,255,255,0.35)');
}
export function blob(g, x, y, r, c, rr, lumps = 7) {  // organic shape from overlapping circles
  circle(g, x, y, r, c);
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * Math.PI * 2 + rr() * 0.5, d = r * (0.45 + rr() * 0.35);
    circle(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, r * (0.45 + rr() * 0.25), c);
  }
}
const POOL = { '#b9d98a': 'grass-pond', '#cfe08a': 'grass-pond', '#e4d4b4': 'hot-spring-pool', '#5b6880': 'cave-pool' };  // by its shore
export function pond(g, x, y, r, rr, water = '#5aa6d6', deep = '#3f86bd', shore = '#b9d98a') {
  if (paint(g, POOL[shore] || 'sand-pond', x, y, r * 2.8)) return;
  const s1 = rr(), s2 = rr();
  let k = rng(Math.floor(s1 * 1e9)); blob(g, x, y, r + 7, shore, k);
  k = rng(Math.floor(s1 * 1e9)); blob(g, x, y, r, water, k);
  k = rng(Math.floor(s2 * 1e9)); blob(g, x + 3, y + 3, r * 0.55, deep, k, 5);
}
export function pine(g, x, y, r, snow = false) {  // conifer from above: layered stars
  if (stand(g, snow ? 'snowy-pine' : 'pine-tree', x, y, r, 2.5)) return;
  ellipse(g, x + r * 0.3, y + r * 0.35, r, r * 0.9, 'rgba(0,0,0,0.25)');
  const layer = (rad, c, rot) => {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rot, d = i % 2 ? rad * 0.55 : rad;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath(); g.fillStyle = c; g.fill();
  };
  layer(r, '#2f5d4a', 0); layer(r * 0.7, '#3d7559', 0.2); layer(r * 0.4, '#4f8f6b', 0.4);
  if (snow) circle(g, x - r * 0.2, y - r * 0.25, r * 0.3, 'rgba(255,255,255,0.8)');
}
export function palm(g, x, y, r) {
  if (stand(g, 'palm-tree', x, y, r, 2.5)) return;
  ellipse(g, x + r * 0.4, y + r * 0.4, r * 0.9, r * 0.7, 'rgba(0,0,0,0.2)');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.save(); g.translate(x, y); g.rotate(a);
    ellipse(g, r * 0.55, 0, r * 0.55, r * 0.16, i % 2 ? '#3f9a54' : '#4fb066');
    g.restore();
  }
  circle(g, x, y, r * 0.16, '#8a6a3a');
}
function cactus(g, x, y, r) {
  if (stand(g, 'flowering-cactus', x, y, r, 2.3)) return;
  ellipse(g, x + 3, y + 4, r, r * 0.8, 'rgba(0,0,0,0.2)');
  circle(g, x, y, r, '#4f9a5a');
  g.strokeStyle = '#3c7d46'; g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
  circle(g, x - r * 0.3, y - r * 0.3, r * 0.25, '#ff8fb0');
}
export function path(g, pts, w, c, edge) {
  const stroke = (lw, col) => {
    g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      g.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
    }
    g.lineTo(...pts[pts.length - 1]);
    g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = lw; g.strokeStyle = col; g.stroke();
  };
  stroke(w + 6, edge); stroke(w, c);
}

export function shell(g, x, y, i, c) { if (paint(g, i % 4 === 3 ? 'starfish' : 'small-shell', x, y, i % 4 === 3 ? 12 : 11)) return; ellipse(g, x, y, 4, 3, c); }

// ---- scenes ----
// Water, trees and the rest stand along the edge; the middle is open ground for the Pokemon and
// their equipment, whose three places (HOME_ANCHORS) are then the same in every scene.
export const SCENES = [
  {
    name: 'Meadow', biome: 0,
    obstacles: [[388, 134, 46], [78, 112, 32], [426, 330, 30], [58, 336, 22]],
    draw(g, r) {
      g.fillStyle = '#7cc46a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#73bb61', '#86cd73', '#6fb35e'], 4);
      path(g, [[-20, 196], [100, 226], [230, 214], [340, 232], [490, 222]], 30, '#d8c08a', '#c4a870');
      pond(g, 388, 134, 40, r);
      if (!painted()) { ellipse(g, 376, 126, 8, 6, '#4f9a5a'); ellipse(g, 402, 146, 6, 5, '#4f9a5a'); }
      for (let i = 0; i < 60; i++) { const x = 30 + r() * 400, y = 30 + r() * 400; if (Math.hypot(x - 388, y - 134) > 62) tuft(g, x, y, '#5ea24f'); }
      const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff'];
      for (let i = 0; i < 26; i++) { const cx = 40 + r() * 380, cy = 40 + r() * 380, l = r(), m = r(); if (Math.hypot(cx - 388, cy - 134) > 74) for (let k = 0; k < 4; k++) flower(g, cx + ((l * 7 + k * 0.37) % 1) * 18, cy + ((m * 5 + k * 0.61) % 1) * 14, pet[i % 4]); }
      tree(g, 78, 112, 32, '#3f8a46', '#4fa155', '#6cbd6a');
      tree(g, 426, 330, 34, '#3f8a46', '#4fa155', '#6cbd6a');
      bush(g, 58, 336, 22, '#4a944d', '#5cab5c');
      rock(g, 128, 82, 10); rock(g, 330, 82, 8);
    },
    anim(g, t) {  // butterflies
      for (let i = 0; i < 3; i++) {
        const x = 233 + Math.sin(t / 2100 + i * 2) * 150, y = 233 + Math.sin(t / 1700 + i * 3) * 120, f = Math.sin(t / 90 + i) > 0 ? 4 : 2;
        g.fillStyle = ['#fff6a8', '#ffb3d1', '#cde7ff'][i]; g.fillRect(x - f, y, f, 3); g.fillRect(x + 1, y, f, 3);
      }
    },
  },
  {
    name: 'Beach', biome: 1,
    obstacles: [[20, 20, 188], [424, 318, 24], [418, 176, 20]],
    draw(g, r) {
      g.fillStyle = '#ecd9a4'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#e3cd94', '#f3e2b4', '#dcc286'], 3);
      g.fillStyle = '#4fa3d6'; g.beginPath(); g.arc(20, 20, 197, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7cc4ea'; g.beginPath(); g.arc(20, 20, 182, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4f93c4'; g.beginPath(); g.arc(20, 20, 132, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = 208 + r() * 190; const x = 20 + Math.cos(a) * d, y = 20 + Math.sin(a) * d; shell(g, x, y, i, ['#ffb3a0', '#fff', '#f8d990'][i % 3]); }
      palm(g, 424, 318, 30); palm(g, 418, 176, 24);
      // beach towel + ball
      if (!paint(g, 'beach-towel', 56, 313, 54)) { g.fillStyle = '#e8503a'; g.fillRect(40, 288, 32, 50); g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) g.fillRect(40, 293 + k * 12, 32, 5); }
      if (paint(g, 'beach-ball', 350, 92, 20)) return;
      circle(g, 350, 92, 8, '#fff');
      g.fillStyle = '#e8503a'; g.beginPath(); g.arc(350, 92, 8, 0, Math.PI); g.fill();
    },
    anim(g, t) {  // foam line breathing on the shore
      const d = 199 + Math.sin(t / 700) * 5;
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
      g.beginPath(); g.arc(20, 20, d, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
      g.beginPath(); g.arc(20, 20, d - 14 + Math.sin(t / 500) * 3, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = 0.3 + i * 0.22, dd = 100 + ((t / 30 + i * 40) % 80);
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(20 + Math.cos(a) * dd, 20 + Math.sin(a) * dd, 10, 2);
      }
    },
  },
  {
    name: 'Forest', biome: 2,
    obstacles: [[70, 120, 50], [380, 110, 52], [42, 338, 46], [404, 344, 48], [233, 40, 50], [233, 440, 40], [84, 226, 14]],
    draw(g, r) {
      g.fillStyle = '#5a9a5a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#528f52', '#63a763', '#4c854c', '#6f8f4a'], 4);
      circle(g, CX, CY, 130, 'rgba(255,240,160,0.12)');  // sunlit clearing
      for (let i = 0; i < 40; i++) tuft(g, 120 + r() * 230, 120 + r() * 230, '#4c854c');
      for (let i = 0; i < 8; i++) { const x = 150 + r() * 170, y = 150 + r() * 170; if (paint(g, 'tiny-mushroom', x, y, 12)) continue; circle(g, x, y, 4, '#e8503a'); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 2, 2, 2); }
      if (!paint(g, 'fallen-log', 88, 244, 66, { foot: true })) { g.save(); g.translate(82, 226); g.rotate(-1.2); g.fillStyle = '#8a6a3a'; g.fillRect(-26, -9, 52, 18); g.fillStyle = '#b08a55'; circle(g, 26, 0, 9, '#c9a56a'); g.restore(); }
      for (const [x, y, rr] of [[70, 120, 52], [380, 110, 54], [42, 338, 50], [404, 344, 50], [233, 30, 56], [233, 450, 46], [150, 40, 40], [320, 30, 40], [20, 230, 46], [450, 230, 46], [140, 440, 40], [330, 450, 40]])
        tree(g, x, y, rr, '#2f6b3f', '#3d8450', '#57a066');
    },
    anim(g, t) {  // drifting light motes
      for (let i = 0; i < 8; i++) {
        const x = 150 + ((i * 53 + t / 60) % 170), y = 150 + ((i * 97 + Math.sin(t / 900 + i) * 30) % 170);
        g.fillStyle = 'rgba(255,248,190,0.6)'; g.fillRect(x, y, 3, 3);
      }
    },
  },
  {
    name: 'Snowfield', biome: 5,
    obstacles: [[388, 134, 46], [66, 142, 30], [422, 330, 28], [56, 324, 28], [120, 82, 24], [420, 244, 14]],
    draw(g, r) {
      g.fillStyle = '#eef4fa'; g.fillRect(0, 0, W, W);
      speckle(g, r, 700, ['#dfe9f3', '#f8fbff', '#d6e2ee'], 4);
      if (!paint(g, 'frozen-pond', 388, 134, 122)) { blob(g, 388, 134, 44, '#bfdcef', r); blob(g, 388, 134, 34, '#a9d0ea', r, 5);
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(366, 126); g.lineTo(398, 116); g.moveTo(374, 150); g.lineTo(410, 143); g.stroke(); }
      for (const [x, y, rr] of [[66, 142, 30], [422, 330, 30], [56, 324, 28], [120, 82, 24], [338, 70, 20], [30, 234, 22]]) {
        pine(g, x, y, rr, true);
      }
      for (let i = 0; i < 12; i++) { g.fillStyle = '#d0dcea'; g.fillRect(150 + i * 14, 300 + Math.sin(i) * 10, 4, 6); }  // footprints
      // snowman from above
      ellipse(g, 423, 249, 18, 15, 'rgba(90,120,150,0.25)'); if (paint(g, 'snowman', 420, 260, 56, { foot: true })) return; circle(g, 420, 244, 18, '#fff'); circle(g, 416, 240, 11, '#e6eef7');
      g.fillStyle = '#f08a3a'; g.fillRect(402, 239, 8, 3);
    },
    anim(g, t) {
      for (let i = 0; i < 40; i++) {
        const x = (i * 71 + t / 40 + Math.sin(t / 800 + i) * 10) % W, y = (i * 113 + t / 25) % W;
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(x, y, 3, 3);
      }
    },
  },
  {
    name: 'Volcano', biome: 3,
    obstacles: [[400, 80, 80], [80, 400, 46], [404, 350, 26], [74, 134, 30]],
    draw(g, r) {
      g.fillStyle = '#5a4640'; g.fillRect(0, 0, W, W);
      speckle(g, r, 1000, ['#4f3d38', '#66514a', '#3f312d', '#6e5a50'], 4);
      path(g, [[490, 120], [400, 80], [300, 40], [240, -20]], 26, '#ff8a2a', '#c2410c');
      if (paint(g, 'volcano-crater', 400, 84, 196)) path(g, [[378, 63], [336, 62], [296, 34], [240, -20]], 20, '#ff8a2a', '#c2410c');  // it runs over the rim
      else { circle(g, 400, 80, 70, '#3a2c28'); circle(g, 400, 80, 48, '#c2410c'); circle(g, 400, 80, 36, '#ff8a2a'); circle(g, 395, 75, 18, '#ffd166'); }
      if (!paint(g, 'burnt-ground', 80, 400, 124)) blob(g, 80, 400, 46, '#3f312d', r);
      rock(g, 404, 350, 22, '#6a5a55'); rock(g, 74, 134, 26, '#6a5a55'); rock(g, 112, 92, 12, '#6a5a55'); rock(g, 44, 236, 10, '#6a5a55');
      for (let i = 0; i < 20; i++) { g.fillStyle = '#c96a3a'; g.fillRect(120 + r() * 240, 140 + r() * 240, 3, 3); }
    },
    anim(g, t) {
      const pulse = 0.25 + 0.15 * Math.sin(t / 400);
      const top = painted() ? 62 : 80; circle(g, 400, top, painted() ? 74 : 90, `rgba(255,140,50,${pulse * 0.4})`);
      for (let i = 0; i < 14; i++) {
        const life = ((t / 18 + i * 70) % 260), x = 400 + Math.sin(i * 7) * 40 - life * 0.6 * Math.sin(i), y = top + life * 0.9;
        g.fillStyle = `rgba(255,${150 + (i % 3) * 40},60,${1 - life / 260})`; g.fillRect(x, y, 3, 3);
      }
    },
  },
  {
    name: 'Oasis', biome: 4,
    obstacles: [[86, 140, 56], [150, 84, 20], [50, 212, 22], [412, 326, 18], [396, 132, 16], [54, 336, 14]],
    draw(g, r) {
      g.fillStyle = '#e6c27a'; g.fillRect(0, 0, W, W);
      g.strokeStyle = 'rgba(190,140,70,0.35)'; g.lineWidth = 3;
      for (let i = 0; i < 18; i++) { g.beginPath(); const y = i * 28 + 10; g.moveTo(-10, y); for (let x = 0; x <= W + 20; x += 40) g.quadraticCurveTo(x + 20, y + 8 * Math.sin(i + x), x + 40, y); g.stroke(); }
      circle(g, 80, 140, 92, '#a8c46a'); speckle(g, r, 700, ['#97b55a', '#b6d17a'], 3, (x, y) => (x - 80) ** 2 + (y - 140) ** 2 < 85 ** 2);
      pond(g, 86, 140, 46, r, '#4fb0c8', '#3a8fae', '#cfe08a');
      palm(g, 150, 84, 28); palm(g, 50, 212, 30); palm(g, 30, 116, 22);
      cactus(g, 412, 326, 16); cactus(g, 396, 132, 16); cactus(g, 54, 336, 13);
      rock(g, 344, 82, 9, '#c8a46a'); rock(g, 432, 234, 11, '#c8a46a');
    },
    anim(g, t) {
      for (let i = 0; i < 5; i++) {  // water sparkle
        const a = t / 1500 + i * 1.3, x = 86 + Math.cos(a) * 28, y = 140 + Math.sin(a * 1.3) * 20;
        g.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(t / 200 + i)})`; g.fillRect(x, y, 4, 2);
      }
    },
  },
  {
    name: 'Garden', biome: 0,
    obstacles: [[52, CY, 44], [104, 100, 34], [362, 100, 34], [92, 374, 34], [374, 374, 34]],
    draw(g, r) {
      g.fillStyle = '#86c46e'; g.fillRect(0, 0, W, W);
      speckle(g, r, 600, ['#7cbb64', '#92cf7a'], 4);
      // stone paths: across from the fountain, and one down
      g.fillStyle = '#d9d2c3'; g.fillRect(0, CY - 26, W, 52); g.fillRect(CX - 26, CY, 52, W);
      g.strokeStyle = '#bdb5a4'; g.lineWidth = 2;
      for (let x = 0; x < W; x += 26) { g.strokeRect(x, CY - 26, 26, 26); g.strokeRect(x + 13, CY, 26, 26); }
      for (let y = CY + 26; y < W; y += 26) { g.strokeRect(CX - 26, y, 26, 26); g.strokeRect(CX, y + 13, 26, 26); }
      // flower beds
      const beds = [[104, 100], [362, 100], [92, 374], [374, 374]], cols = ['#ff8fb0', '#ffd45e', '#b48cff', '#ff7a5c'];
      beds.forEach(([x, y], i) => {
        if (paint(g, `flower-bed-${['pink', 'yellow', 'purple', 'orange-red'][i]}`, x, y, 86)) return;
        circle(g, x, y, 38, '#8a6a4a'); circle(g, x, y, 34, '#6e5238');
        const k = rng(i * 99 + 7); for (let j = 0; j < 30; j++) { const a = k() * Math.PI * 2, d = k() * 28; flower(g, x + Math.cos(a) * d, y + Math.sin(a) * d, cols[i]); }
      });
      // fountain
      if (paint(g, 'garden-fountain', 54, CY, 106)) return;
      circle(g, 52, CY, 48, '#bdb5a4'); circle(g, 52, CY, 40, '#7cc4ea'); circle(g, 52, CY, 12, '#d9d2c3');
    },
    anim(g, t) {
      if (painted()) { for (let k = 0; k < 2; k++) { const q = (t / 2400 + k / 2) % 1; g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - q)})`; g.lineWidth = 2; g.beginPath(); g.ellipse(54, CY - 1, 14 + 22 * q, 6 + 9 * q, 0, 0.1, Math.PI - 0.1); g.stroke(); } return; }
      for (let k = 0; k < 3; k++) {
        const rr = 14 + ((t / 40 + k * 9) % 26);
        g.strokeStyle = `rgba(255,255,255,${0.7 - rr / 45})`; g.lineWidth = 2; g.beginPath(); g.arc(52, CY, rr, 0, Math.PI * 2); g.stroke();
      }
    },
  },
  {
    name: 'Autumn', biome: 2,
    obstacles: [[72, 124, 42], [400, 122, 44], [418, 338, 36], [331, 86, 20], [52, 330, 20]],
    draw(g, r) {
      g.fillStyle = '#b8a35a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#c9a24f', '#a9944f', '#d98b3a', '#c2683a', '#e0b85a'], 5);
      path(g, [[-20, 246], [110, 222], [240, 236], [350, 216], [490, 244]], 28, '#a88a62', '#8f7350');
      tree(g, 72, 124, 42, '#b4532a', '#d9772f', '#f0a347');
      tree(g, 400, 122, 44, '#9a3f2a', '#c95a2f', '#e98a4a');
      tree(g, 418, 338, 38, '#b88a2a', '#dcae3a', '#f3d06a');
      // bench
      if (!paint(g, 'garden-bench', 331, 102, 58, { foot: true })) { g.fillStyle = '#7a5a3a'; g.fillRect(308, 66, 46, 32); g.fillStyle = '#9a7a52'; for (let k = 0; k < 4; k++) g.fillRect(308, 68 + k * 8, 46, 5); }
      bush(g, 52, 330, 20, '#a5622c', '#c9853a');
      for (let i = 0; i < 30; i++) { g.fillStyle = ['#d9772f', '#e0b85a', '#c2483a'][i % 3]; g.fillRect(r() * W, r() * W, 5, 3); }
    },
    anim(g, t) {
      for (let i = 0; i < 12; i++) {
        const x = (i * 97 + t / 30 + Math.sin(t / 600 + i) * 20) % W, y = (i * 61 + t / 22) % W;
        g.fillStyle = ['#d9772f', '#e0b85a', '#c2483a'][i % 3]; g.save(); g.translate(x, y); g.rotate(t / 300 + i); g.fillRect(-3, -2, 6, 4); g.restore();
      }
    },
  },
];

// ---- the shared pasture: not one of the habitat's scenes. Open grass with a feeder and a
// pond; `feeder` and `pond` are the places where pets stand to use them.
export const FEEDER = { x: 100, y: 176, w: 56, h: 46 };  // y: where it stands on the ground
const POND = { x: 346, y: 158, rx: 72, ry: 44 };
// pond: where they stand to drink, and from where they wade in; water: where they wash, in front of each
export const PASTURE_SPOTS = { feeder: [[72, 206], [132, 206], [160, 162]], pond: [[294, 214], [346, 222], [396, 211]], water: [[306, 166], [348, 180], [388, 164]] };
// how deep it is at a place in the pasture: 0 on land .. 1 (up to the belly)
export function depthAt(x, y) {
  const e = ((x - POND.x) / POND.rx) ** 2 + ((y - POND.y) / POND.ry) ** 2;
  return Math.max(0, Math.min(1, (1 - e) / 0.45));
}
const PASTURE_SCENE = {
  name: 'Pasture',
  top: 124, bottom: 372,  // not behind the clock and the fence, nor under the buttons
  obstacles: [[POND.x - 34, POND.y, 34], [POND.x, POND.y, 40], [POND.x + 34, POND.y, 34], [FEEDER.x, FEEDER.y - 18, 26]],
  draw(g, r) {
    g.fillStyle = '#8ccb72'; g.fillRect(0, 0, W, W);
    speckle(g, r, 900, ['#82c168', '#97d57e', '#7dbb63'], 4);
    for (const [x, y, rx, ry] of [[160, 330, 120, 60], [300, 290, 110, 70], [200, 130, 90, 45]]) ellipse(g, x, y, rx, ry, 'rgba(255,250,190,0.13)');
    path(g, [[-20, 262], [70, 236], [170, 240], [270, 240], [340, 206]], 20, '#d3c08c', '#bfa871');
    // rail fence along the far side, trees behind it
    for (const [x, y, rr] of [[56, 72, 34], [110, 32, 32], [176, 8, 34], [250, 0, 34], [326, 10, 32], [398, 44, 34], [8, 142, 32], [456, 106, 32]]) tree(g, x, y, rr, '#3f8a46', '#4fa155', '#6cbd6a');
    const posts = []; for (let a = 188; a <= 352; a += 10.25) posts.push([CX + Math.cos((a * Math.PI) / 180) * 212, CY + Math.sin((a * Math.PI) / 180) * 206]);
    flushOrder();  // the trees are behind the fence
    const rails = [-15, -6].every((off) => posts.every(([x, y], i) => { if (!i) return true; const [a, b] = posts[i - 1], d = Math.hypot(x - a, y - b); return paint(g, 'fence-rail', (x + a) / 2, (y + b) / 2 + off, d + 2, { turn: Math.atan2(y - b, x - a) }); }));
    if (!rails) for (const off of [-7, 0]) { g.strokeStyle = '#a5794a'; g.lineWidth = 4; g.beginPath(); posts.forEach(([x, y], i) => (i ? g.lineTo(x, y + off) : g.moveTo(x, y + off))); g.stroke(); }
    for (const [x, y] of posts) { if (rails && paint(g, 'fence-post', x, y - 8, 25)) continue; g.fillStyle = '#7d5833'; g.fillRect(x - 3, y - 12, 6, 17); g.fillStyle = '#b98c5a'; g.fillRect(x - 3, y - 12, 6, 3); }
    // wide enough for three, with a flat sandy side where they go in
    const { x: px, y: py, rx, ry } = POND;
    if (!paint(g, 'big-pasture-pond', px, py + 3, 166)) { ellipse(g, px, py + 3, rx + 9, ry + 9, '#b9d98a'); ellipse(g, px, py + 8, rx + 1, ry + 6, '#dcc88f');
    ellipse(g, px, py, rx, ry, '#7cc0e4'); ellipse(g, px, py - 1, rx - 7, ry - 6, '#5aa6d6'); ellipse(g, px + 2, py - 6, rx - 26, ry - 20, '#4a96cb');
    ellipse(g, 392, 132, 8, 5, '#4f9a5a'); ellipse(g, 300, 136, 7, 4, '#4f9a5a'); flower(g, 391, 130, '#ffb3d1'); }
    for (const [x, y] of [[288, 118], [406, 122], [424, 146]]) rock(g, x, y, 8);
    for (let i = 0; i < 70; i++) { const x = 30 + r() * 400, y = 60 + r() * 380; if (((x - px) / (rx + 14)) ** 2 + ((y - py) / (ry + 16)) ** 2 > 1) tuft(g, x, y, '#69ad55'); }
    const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff'];
    for (let i = 0; i < 18; i++) { const cx = 40 + r() * 380, cy = 240 + r() * 190; for (let k = 0; k < 3; k++) flower(g, cx + r() * 18, cy + r() * 14, pet[i % 4]); }
    bush(g, 424, 324, 18, '#4a944d', '#5cab5c'); bush(g, 44, 326, 16, '#4a944d', '#5cab5c');
    ellipse(g, FEEDER.x, FEEDER.y - 6, 42, 14, '#c9b27c');  // worn ground around the feeder
  },
  anim(g, t) {
    for (let i = 0; i < 4; i++) {  // sparkles on the water
      const a = t / 1600 + i * 1.6;
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(t / 220 + i)})`; g.fillRect(POND.x + Math.cos(a) * 46, POND.y - 6 + Math.sin(a * 1.3) * 24, 4, 2);
    }
    for (let i = 0; i < 2; i++) {
      const x = 220 + Math.sin(t / 2300 + i * 2) * 140, y = 300 + Math.sin(t / 1800 + i * 3) * 80, f = Math.sin(t / 90 + i) > 0 ? 4 : 2;
      g.fillStyle = ['#fff6a8', '#ffb3d1'][i]; g.fillRect(x - f, y, f, 3); g.fillRect(x + 1, y, f, 3);
    }
  },
};
export const PASTURE = SCENES.length;  // its number in the functions below
const ALL = [...SCENES, PASTURE_SCENE];
export const sceneAnim = (idx, g, t) => ALL[idx].anim(g, t);

const cache = new Map(); onArt(() => cache.clear());
export function sceneCanvas(idx) {
  if (cache.has(idx)) return cache.get(idx);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d');
  inOrder(() => ALL[idx].draw(g, rng(idx * 7919 + 13)));
  cache.set(idx, c);
  return c;
}

// lighting overlay by real local time (drawn over the world, under the UI)
export function drawLighting(g, now, hour, sleeping) {
  if (hour >= 20 || hour < 6 || sleeping) {
    g.fillStyle = 'rgba(10,16,48,0.5)'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 10; i++) {  // fireflies
      const x = CX + Math.sin(now / 2300 + i * 1.7) * 170, y = CY + Math.cos(now / 1900 + i * 2.3) * 160;
      const a = 0.4 + 0.5 * Math.sin(now / 300 + i * 2);
      g.fillStyle = `rgba(255,240,140,${a * 0.35})`; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(255,250,190,${a})`; g.fillRect(x - 1, y - 1, 3, 3);
    }
  } else if (hour < 8) {
    g.fillStyle = 'rgba(255,150,120,0.14)'; g.fillRect(0, 0, W, W);
  } else if (hour >= 18) {
    g.fillStyle = 'rgba(255,120,60,0.16)'; g.fillRect(0, 0, W, W);
  }
}

// equipment standing in a scene (main.js sets it): [x, y, r] like the obstacles
const solids = new Map();
export function setSolids(sceneIdx, list) { solids.set(sceneIdx, list); }
// the ground alone: the scene's own things, without the equipment
function open(sceneIdx, x, y) {
  if ((x - CX) ** 2 + (y - CY) ** 2 > 185 ** 2) return false;
  if (y < (ALL[sceneIdx].top || 0) || y > (ALL[sceneIdx].bottom || W)) return false;
  for (const [ox, oy, r] of ALL[sceneIdx].obstacles) if ((x - ox) ** 2 + (y - oy) ** 2 < (r + 14) ** 2) return false;
  return true;
}
export function walkable(sceneIdx, x, y) {
  if (!open(sceneIdx, x, y)) return false;
  for (const [ox, oy, r] of solids.get(sceneIdx) || []) if ((x - ox) ** 2 + (y - oy) ** 2 < (r + 14) ** 2) return false;
  return true;
}

// ---- where equipment can stand (DESIGN.md §10b): a few fixed spots per scene, found once from
// anchor points: open ground all around (room to stand beside it), apart from each other,
// clear of the clock and the buttons, and in the pasture clear of the feeder and the pond.
const HOME_ANCHORS = [[128, 296], [338, 286], [236, 170]];
const YARD_ANCHORS = [[218, 186], [96, 276], [190, 312], [288, 314], [378, 282]];
const slotCache = new Map();
export function gearSlots(sceneIdx) {
  if (slotCache.has(sceneIdx)) return slotCache.get(sceneIdx);
  const yard = sceneIdx === PASTURE, anchors = yard ? YARD_ANCHORS : HOME_ANCHORS, gap = yard ? 92 : 112, out = [];
  const keep = yard ? [...PASTURE_SPOTS.feeder, ...PASTURE_SPOTS.pond] : [];
  const fits = (x, y) => {
    if (y < 140 || y > 336 || Math.hypot(x - CX, y - CY) > 158 || !open(sceneIdx, x, y)) return false;
    if (out.some(([u, v]) => Math.hypot(u - x, v - y) < gap) || keep.some(([u, v]) => Math.hypot(u - x, v - y) < 52)) return false;
    let room = 0;
    for (let i = 0; i < 8; i++) if (open(sceneIdx, x + Math.cos((i * Math.PI) / 4) * 42, y + Math.sin((i * Math.PI) / 4) * 20)) room++;
    return room >= 7;
  };
  for (const [ax, ay] of anchors) {
    let best = null;
    for (let r = 0; r <= 120 && !best; r += 6) for (let k = 0; k < Math.max(1, Math.round(r / 3)) && !best; k++) {
      const a = (k / Math.max(1, Math.round(r / 3))) * Math.PI * 2, x = Math.round(ax + Math.cos(a) * r), y = Math.round(ay + Math.sin(a) * r * 0.8);
      if (fits(x, y)) best = [x, y];
    }
    out.push(best || [ax, ay]);
  }
  slotCache.set(sceneIdx, out);
  return out;
}
export function clearPath(sceneIdx, x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10);
  for (let i = 1; i <= n; i++) if (!walkable(sceneIdx, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
  return true;
}
// a little pocket between things, with no way out: no straight walk of any length from here
export function boxedIn(sceneIdx, x, y) {
  for (let i = 0; i < 16; i++) if (clearPath(sceneIdx, x, y, x + Math.cos((i * Math.PI) / 8) * 75, y + Math.sin((i * Math.PI) / 8) * 75)) return false;
  return true;
}
// Looking for a free place takes a few milliseconds on the board, and some look for dozens at once (a visitor's way in, a habit).
// So the ones found are kept as long as nothing in the place moves; now and then a new one replaces an old one
const spots = new Map(), KEEP = 48;
const spotsOf = (sceneIdx) => { const of = solids.get(sceneIdx); let q = spots.get(sceneIdx); if (!q || q.of !== of) spots.set(sceneIdx, q = { of, list: [] }); return q.list; };
export function warmSpots(sceneIdx) { if (spotsOf(sceneIdx).length < KEEP) randomSpot(sceneIdx); }  // one with every picture
export function randomSpot(sceneIdx, rand = Math.random) {
  const list = spotsOf(sceneIdx), full = list.length >= KEEP;
  if (full && rand() < 0.95) return [...list[Math.floor(rand() * KEEP)]];
  const q = newSpot(sceneIdx, rand); list[full ? Math.floor(rand() * KEEP) : list.length] = q; return [...q];
}
function newSpot(sceneIdx, rand) {
  for (let i = 0; i < 200; i++) {
    const x = 50 + rand() * 366, y = 70 + rand() * 330;
    if (walkable(sceneIdx, x, y) && !boxedIn(sceneIdx, x, y)) return [x, y];
  }
  return [CX, CY + 40];
}
// does the straight way from a to (x, y) stay `gap` away from all of `others`? (those it
// already stands next to don't count)
export function wayIsFree(a, x, y, others, gap) {
  const dx = x - a.x, dy = y - a.y, len2 = dx * dx + dy * dy || 1;
  return others.every((o) => {
    const k = Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.y - a.y) * dy) / len2));
    return Math.hypot(a.x + dx * k - o.x, a.y + dy * k - o.y) >= gap || Math.hypot(a.x - o.x, a.y - o.y) < gap;
  });
}
// a spot that keeps its distance from `others` ([{x, y}]), or the most open one found
export function openSpot(sceneIdx, others, gap, rand = Math.random) {
  let best = null, room = -1;
  for (let i = 0; i < 30; i++) {
    const [x, y] = randomSpot(sceneIdx, rand), d = Math.min(Infinity, ...others.map((o) => Math.hypot(o.x - x, o.y - y)));
    if (d >= gap) return [x, y];
    if (d > room) { room = d; best = [x, y]; }
  }
  return best;
}
