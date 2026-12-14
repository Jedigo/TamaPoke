// How the areas of an expedition look (data: areas.js, same ids). Drawn in code like the
// habitat's scenes: a cached 466x466 ground per area, a cheap animated overlay, and the
// things that change (berry bushes) drawn each frame.
import { AREAS } from './areas.js';
import { rng, circle, ellipse, speckle, tuft, flower, tree, bush, rock, pine, path } from './scenes.js';

const W = 466, CX = 233, CY = 233;
const LEAF = ['#2f7a40', '#3f9450', '#5fb468'];

// trees all around the rim; `gaps` are the directions (degrees, 0 = right, 90 = down) left open
function rim(g, r, gaps, draw) {
  for (const [dist, step, size] of [[250, 13, 34], [222, 15, 30]]) {
    for (let a = 0; a < 360; a += step) {
      const ang = a + r() * 6;
      if (gaps.some(([dir, wide]) => Math.abs(((ang - dir + 540) % 360) - 180) < wide)) continue;
      draw(CX + Math.cos((ang * Math.PI) / 180) * (dist + r() * 8), CY + Math.sin((ang * Math.PI) / 180) * (dist + r() * 8), size - 4 + r() * 8);
    }
  }
}
function tallGrass(g, r, x, y, col = '#4d9a4c', light = '#66b35c') {
  ellipse(g, x, y + 3, 24, 11, 'rgba(40,90,50,0.25)');
  for (let i = 0; i < 16; i++) tuft(g, Math.round(x - 20 + r() * 40), Math.round(y - 8 + r() * 14), i % 3 ? col : light);
}
function stump(g, x, y, r) {
  ellipse(g, x + 2, y + 5, r + 2, r * 0.7, 'rgba(0,0,0,0.22)');
  g.fillStyle = '#7b5531'; g.fillRect(x - r, y - 3, r * 2, 9); ellipse(g, x, y + 6, r, r * 0.42, '#7b5531');
  ellipse(g, x, y - 3, r, r * 0.45, '#c9a26b'); ellipse(g, x, y - 3, r * 0.6, r * 0.26, '#b58a52'); ellipse(g, x, y - 3, r * 0.25, r * 0.1, '#96703f');
}
function log(g, x, y, len) {
  ellipse(g, x + 2, y + 7, len / 2 + 3, 7, 'rgba(0,0,0,0.22)');
  g.fillStyle = '#7b5531'; g.fillRect(x - len / 2, y - 7, len, 14);
  g.fillStyle = '#8f6a40'; g.fillRect(x - len / 2, y - 7, len, 4);
  ellipse(g, x - len / 2, y, 5, 7, '#c9a26b'); ellipse(g, x - len / 2, y, 2.5, 3.5, '#96703f'); ellipse(g, x + len / 2, y, 5, 7, '#6b4a2a');
  g.fillStyle = '#5fae5a'; g.fillRect(x - 6, y - 8, 12, 3); g.fillRect(x + 8, y - 8, 5, 2);
}
function mushroom(g, x, y, cap = '#e8503a') {
  g.fillStyle = '#f4ead2'; g.fillRect(x - 1, y, 3, 5);
  ellipse(g, x, y, 5, 3.2, cap); g.fillStyle = '#fff'; g.fillRect(x - 3, y - 1, 2, 1); g.fillRect(x + 1, y - 2, 2, 1);
}

const ART = {
  entrance: {
    draw(g, r) {
      g.fillStyle = '#7fc46a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#76bb61', '#8bcf76', '#70b35d'], 4);
      for (const [x, y, rx, ry] of [[190, 250, 120, 70], [300, 170, 90, 50], [250, 340, 110, 40]]) ellipse(g, x, y, rx, ry, 'rgba(255,250,190,0.13)');
      // the way in from home (bottom) and on into the woods (top right)
      path(g, [[233, 500], [232, 390], [206, 304], [286, 214], [344, 128], [400, 44]], 30, '#d6c08c', '#c0a770');
      for (let i = 0; i < 70; i++) tuft(g, Math.round(40 + r() * 390), Math.round(90 + r() * 310), '#5ea24f');
      const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff'];
      for (let i = 0; i < 20; i++) { const cx = 60 + r() * 340, cy = 110 + r() * 270; for (let k = 0; k < 3; k++) flower(g, Math.round(cx + r() * 16), Math.round(cy + r() * 12), pet[i % 4]); }
      for (const [x, y] of AREAS.entrance.grass) tallGrass(g, r, x, y);
      // the edge of the forest all around, open where the path comes in and goes on
      g.save(); g.beginPath(); g.rect(0, 0, W, W); g.arc(CX, CY, 204, 0, Math.PI * 2, true); g.fillStyle = '#4d9455'; g.fill(); g.restore();
      rim(g, r, [[90, 13], [-45, 14]], (x, y, s) => tree(g, x, y, s, ...LEAF));
      tree(g, 92, 168, 28, ...LEAF); tree(g, 386, 276, 28, ...LEAF);
      stump(g, 268, 272, 14); log(g, 146, 318, 40); rock(g, 394, 198, 11);
      mushroom(g, 122, 332); mushroom(g, 172, 330, '#f2c14e'); mushroom(g, 286, 284);
      bush(g, 62, 258, 15, '#3f8a46', '#55a657'); bush(g, 412, 226, 13, '#3f8a46', '#55a657');
    },
    anim(g, t) {  // butterflies, and leaves drifting down
      for (let i = 0; i < 2; i++) {
        const x = 233 + Math.sin(t / 2300 + i * 2.4) * 130, y = 240 + Math.sin(t / 1700 + i * 3.1) * 90, f = Math.sin(t / 90 + i) > 0 ? 4 : 2;
        g.fillStyle = ['#fff6a8', '#cde7ff'][i]; g.fillRect(x - f, y, f, 3); g.fillRect(x + 1, y, f, 3);
      }
      for (let i = 0; i < 4; i++) {
        const k = ((t / 9000 + i * 0.27) % 1), x = 70 + i * 96 + Math.sin(t / 700 + i) * 14, y = 80 + k * 320;
        g.fillStyle = `rgba(120,180,90,${0.75 * Math.sin(k * Math.PI)})`; g.fillRect(x, y, 4, 2); g.fillRect(x + 1, y + 1, 3, 2);
      }
    },
  },
};

const cache = new Map();
export function areaCanvas(id) {
  if (cache.has(id)) return cache.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const art = ART[id] || ART.entrance;
  art.draw(c.getContext('2d'), rng(id.length * 7919 + id.charCodeAt(0) * 131));
  cache.set(id, c);
  return c;
}
export const areaAnim = (id, g, t) => (ART[id] || ART.entrance).anim(g, t);

// ---- things that change
const BERRY = { oran: ['#4a92c5', '#9fd3f5'], sitrus: ['#e6ba63', '#fff0b0'], pecha: ['#f78aa5', '#ffd0dc'] };
const BERRY_AT = [[-10, -4], [8, -9], [-1, -17], [12, 1], [-13, -13]];
// a berry bush, anchored at its foot; with berries when it is ready, bare when it was picked
export function drawBush(g, x, y, item, ready, now, pointed = false) {
  const sway = pointed ? Math.sin(now / 70) * 1.5 : 0;
  ellipse(g, x + 2, y + 2, 21, 8, 'rgba(0,0,0,0.2)');
  for (const [dx, dy, rr, c] of [[-10, -8, 12, '#3f8a46'], [10, -8, 12, '#3f8a46'], [0, -15, 14, ready ? '#58aa5a' : '#4f9a52'], [-4, -18, 6, ready ? '#7cc873' : '#62ab60']]) circle(g, x + dx + sway, y + dy, rr, c);
  if (!ready) { g.fillStyle = '#6b4a2a'; for (const [dx, dy] of BERRY_AT.slice(0, 3)) g.fillRect(x + dx, y + dy, 2, 3); return; }
  const [col, light] = BERRY[item] || BERRY.oran;
  for (const [dx, dy] of BERRY_AT) {
    circle(g, x + dx + sway, y + dy, 4.6, '#1b1b25'); circle(g, x + dx + sway, y + dy, 3.6, col);
    g.fillStyle = light; g.fillRect(x + dx + sway - 2, y + dy - 2, 2, 2);
  }
}
