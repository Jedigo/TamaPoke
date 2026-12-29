// How the new regions look (regions.js, DESIGN.md §19): a few parts used again and again, each region with
// its own colours and mix. Also the pictures of what is found there, of the landmarks and of the abilities.
// Temporary art: all drawn in code. Nothing is painted before somebody goes there.
import { rng, stand, shell, circle, ellipse, speckle, tuft, flower, tree, bush, rock, pine, pond, path, palm } from './scenes.js';
import { AREAS } from './areas.js';
import { REGIONS } from './regions.js';
import { stamp, plain, wave, wave2, fade } from './stamp.js';
import { paint, painted } from './paint.js';

const W = 466, C = 233;
const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const poly = (g, pts, c, edge = '', lw = 2) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); if (c) { g.fillStyle = c; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
const wire = (g, pts, c, lw) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const INK = '#2a2a36';

// ---- parts of the scenery
function crystal(g, x, y, r, c = '#8fd8f0', d = '#4f9fc8') {
  ellipse(g, x + 2, y + r * 0.6, r * 1.1, r * 0.4, 'rgba(0,0,0,0.3)');
  if (stand(g, c === '#d6a0f0' ? 'purple-crystals' : 'blue-crystals', x, y, r, 2.5, c === '#a0f0c8' ? '#50c088' : '', 0.35)) return;
  for (const [a, h, w] of [[-0.5, 1.1, 0.34], [0.55, 0.9, 0.32], [0, 1.6, 0.42]]) { const cx = x + a * r; poly(g, [[cx - w * r, y + r * 0.5], [cx - w * r, y - h * r * 0.5], [cx, y - h * r], [cx + w * r, y - h * r * 0.5], [cx + w * r, y + r * 0.5]], d); poly(g, [[cx - w * r, y + r * 0.5], [cx - w * r, y - h * r * 0.5], [cx, y - h * r], [cx, y + r * 0.5]], c); }
}
function column(g, x, y, r, broken = false) {
  ellipse(g, x + 3, y + r * 0.7, r * 1.1, r * 0.5, 'rgba(0,0,0,0.25)');
  if (stand(g, broken ? 'broken-column' : 'stone-column', x, y, r, broken ? 2.1 : 3)) return;
  const h = broken ? r * 1.1 : r * 2.2; box(g, x - r * 0.6, y + r * 0.5 - h, r * 1.2, h, '#cfc7b0'); for (const k of [-0.35, 0, 0.35]) box(g, x + k * r - 1, y + r * 0.5 - h, 2.5, h, '#a99f86');
  box(g, x - r * 0.85, y + r * 0.35, r * 1.7, r * 0.4, '#b8ae95'); if (!broken) box(g, x - r * 0.85, y + r * 0.4 - h, r * 1.7, r * 0.35, '#e0d9c5'); else ellipse(g, x, y + r * 0.5 - h, r * 0.6, r * 0.2, '#e0d9c5');
  for (const [a, b] of [[-0.5, 0.2], [0.4, -0.4]]) circle(g, x + a * r, y + b * r, r * 0.2, '#6f9a5c');
}
function machine(g, x, y, r, k) {
  if (stand(g, 'old-computer', x, y, r, 2.5)) return;
  ellipse(g, x + 3, y + r * 0.8, r * 1.2, r * 0.4, 'rgba(0,0,0,0.3)'); box(g, x - r, y - r, r * 2, r * 1.8, '#6d7688'); box(g, x - r, y - r, r * 2, r * 0.3, '#8c96a8');
  box(g, x - r * 0.75, y - r * 0.5, r * 0.95, r * 0.7, k % 2 ? '#1f4a5a' : '#28503a'); wire(g, [[x - r * 0.7, y - r * 0.1], [x - r * 0.4, y - r * 0.35], [x - r * 0.15, y], [x + r * 0.15, y - r * 0.2]], k % 2 ? '#7fe0f0' : '#8ff0a0', 2);
  for (let i = 0; i < 3; i++) circle(g, x + r * 0.6, y - r * 0.4 + i * r * 0.35, r * 0.11, ['#e0574a', '#f2d13c', '#6fd080'][i]);
}
function acacia(g, x, y, r) { if (stand(g, 'savanna-tree', x, y, r, 2.9)) return; ellipse(g, x + 5, y + r * 0.7, r, r * 0.4, 'rgba(0,0,0,0.2)'); box(g, x - 3, y - r * 0.2, 6, r * 0.9, '#7b5a34'); for (const [a, b, q, c] of [[-0.5, -0.35, 0.6, '#6f8f3a'], [0.5, -0.35, 0.6, '#6f8f3a'], [0, -0.5, 0.8, '#86a746'], [-0.1, -0.65, 0.4, '#a3c25c']]) ellipse(g, x + a * r, y + b * r, q * r, q * r * 0.6, c); }
function reeds(g, x, y, n = 5) { if (paint(g, 'reeds', x, y + 10, 42, { foot: true })) return; for (let i = 0; i < n; i++) { const a = x + (i - n / 2) * 6; wire(g, [[a, y + 8], [a + (i % 2 ? 2 : -2), y - 18 - (i % 3) * 5]], '#4f7a3f', 2.5); box(g, a + (i % 2 ? 0 : -4), y - 26 - (i % 3) * 5, 5, 11, '#8a5a34'); } }
const lilyPond = (g, x, y, r) => paint(g, 'lily-pad-pond', x, y, r * 2.9);
function lilies(g, x, y, r) { for (const [a, b] of [[-0.4, -0.2], [0.35, 0.25], [0.2, -0.4]]) { ellipse(g, x + a * r, y + b * r, r * 0.24, r * 0.16, '#4f9a5a'); } flower(g, Math.round(x - r * 0.4), Math.round(y - r * 0.22), '#ff9ab8'); }
function lava(g, x, y, r, rr) { if (paint(g, 'lava-pool', x, y, r * 2.9)) return; pond(g, x, y, r, rr, '#f07a2a', '#ffc23c', '#5a3a36'); }
function pool(water, deep, shore) { return (g, x, y, r, rr) => pond(g, x, y, r, rr, water, deep, shore); }

// ---- the regions: per area [ground, two speckles, way, its edge], the outside, and what stands around
const SKIN = {
  meadow: { base: [['#8fd06f', '#84c465', '#9bd97c', '#dcc890', '#c6ae74'], ['#9ccf6a', '#90c35f', '#aad97a', '#dcc890', '#c6ae74'], ['#76bd66', '#6cb15c', '#82c873', '#cdb684', '#b59d68']], out: ['#6ab25c', '#7ab95a', '#4d9455'],
    rim: (g, x, y, s, k, i) => (i === 2 || k % 3 === 0 ? tree(g, x, y, s, '#3a8a48', '#4fa55a', '#74c070') : bush(g, x, y, s * 0.7, '#4f9a4c', '#68b85e')), ob: (g, r, x, y, q, k, i) => (i === 1 && k < 2 ? rock(g, x, y, q) : k % 2 ? bush(g, x, y, q, '#4f9a4c', '#68b85e') : tree(g, x, y, q + 4, '#3a8a48', '#4fa55a', '#74c070')),
    more: (g, r, i) => { const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff', '#ff9a5e']; for (let n = 0; n < (i === 0 ? 60 : 26); n++) { const x = 60 + r() * 340, y = 110 + r() * 260; for (let k = 0; k < 4; k++) flower(g, Math.round(x + r() * 20), Math.round(y + r() * 14), pet[n % 5]); } if (i === 1) for (const [x, y] of [[130, 150], [330, 240], [190, 330]]) ellipse(g, x, y, 80, 34, 'rgba(255,255,210,0.18)'); }, fly: 'petal' },
  coast: { base: [['#f0dca2', '#e6d090', '#f7e7b6', '#e2c98c', '#cfb374'], ['#e8d49a', '#dcc688', '#f0dfae', '#dcc284', '#c8ac6e'], ['#ecd8a8', '#e0ca94', '#f5e5bc', '#dcc68e', '#c8b078']], out: ['#4fa8d0', '#3f98c4', '#3a86b4'], sea: true, bare: true,
    rim: (g, x, y, s, k, i) => { if (k % (i === 2 ? 2 : 4) === 0) palm(g, x, y, s); else if (i === 1 && k % 2) rock(g, x, y, s * 0.6, '#8f979e'); }, ob: (g, r, x, y, q, k, i) => (i === 1 || k === 0 ? pond(g, x, y, q * 0.85, r, '#6fc4dc', '#4fa8d0', '#d8c08a') : k % 2 ? palm(g, x, y, q + 8) : rock(g, x, y, q)),
    more: (g, r) => { for (let n = 0; n < 26; n++) { const x = 60 + r() * 340, y = 110 + r() * 260; if (n % 3) { shell(g, x, y, n, ['#fff', '#ffc9b8', '#e8b7d0'][n % 3]); } else wire(g, [[x, y], [x + 10, y + 3], [x + 20, y]], 'rgba(190,150,90,0.4)', 2); } }, fly: 'glint' },
  wetlands: { base: [['#7fb573', '#74a968', '#8cc080', '#c3ab78', '#a98f5c'], ['#6a9a62', '#5f8e58', '#78a86e', '#9f8a5e', '#857048'], ['#5f938a', '#56877e', '#6da197', '#9aa384', '#7f8a6c']], out: ['#4a8f6a', '#3f7a58', '#3f746e'],
    rim: (g, x, y, s, k) => (k % 3 ? reeds(g, x, y, 5) : tree(g, x, y, s * 0.9, '#2f6a50', '#3f7f60', '#5a9a74')), ob: (g, r, x, y, q, k) => { if (k < 3) { if (lilyPond(g, x, y, q * 0.9)) return; pond(g, x, y, q * 0.9, r, '#5a9fb0', '#3f8296', '#7a9a5c'); lilies(g, x, y, q); } else reeds(g, x, y, 5); },
    more: (g, r) => { for (let n = 0; n < 14; n++) { const x = 70 + r() * 320, y = 120 + r() * 240; ellipse(g, x, y, 12 + r() * 12, 5, 'rgba(70,130,150,0.35)'); } }, fly: 'mist' },
  caverns: { base: [['#8a7c70', '#7f7166', '#968a7e', '#a89a88', '#6f6258'], ['#5f5c78', '#56536e', '#6b6886', '#7f7c98', '#4a4762'], ['#4f5a70', '#465066', '#5b6880', '#6f7c92', '#3c465a']], out: ['#4a4038', '#38354e', '#2c3548'], bare: true, dark: 0.16,
    rim: (g, x, y, s, k, i) => rock(g, x, y, s, [['#6d6056', '#5d5148'], ['#4d4a68', '#423f5a'], ['#3f4a60', '#343f54']][i][k % 2]), ob: (g, r, x, y, q, k, i) => (i === 1 && k ? crystal(g, x, y, q, ...[['#8fd8f0', '#4f9fc8'], ['#d6a0f0', '#9460c0'], ['#a0f0c8', '#50b088']][k % 3]) : i === 2 && k < 2 ? pond(g, x, y, q * 0.9, r, '#3f86b0', '#2f6a94', '#5b6880') : rock(g, x, y, q, '#a39a90')),
    more: (g, r, i) => { for (let n = 0; n < 16; n++) rock(g, 70 + r() * 320, 120 + r() * 240, 3 + r() * 4, i ? '#7a7898' : '#9a8d80'); }, fly: 'spark' },
  ruins: { base: [['#8fae74', '#84a26a', '#9bb980', '#d3c9ac', '#aea384'], ['#a8a588', '#9c997c', '#b4b196', '#d3c9ac', '#8f8a70'], ['#8a8298', '#7f778c', '#968fa4', '#b8b0c4', '#6a6278']], out: ['#5f8a58', '#7d8a62', '#4f4860'],
    rim: (g, x, y, s, k, i) => (k % 4 === 0 ? column(g, x, y, s * 0.55, k % 8 === 0) : i < 2 ? tree(g, x, y, s * 0.9, '#3f7a4a', '#55935a', '#79b070') : rock(g, x, y, s * 0.8, '#5f5870')), ob: (g, r, x, y, q, k) => (k === 1 ? rock(g, x, y, q, '#b0a88f') : column(g, x, y, q * 0.8, k === 2)),
    more: (g, r) => { if (painted()) { g.globalAlpha = 0.7; for (let n = 0; n < 9; n++) paint(g, 'old-floor-tiles', 80 + ((n * 137) % 300) + r() * 20, 130 + n * 24 + r() * 10, 58); g.globalAlpha = 1; return; } for (let n = 0; n < 40; n++) { const x = Math.round((70 + r() * 320) / 26) * 26, y = Math.round((120 + r() * 230) / 18) * 18; box(g, x, y, 24, 16, n % 2 ? 'rgba(230,222,200,0.35)' : 'rgba(90,85,70,0.14)'); } }, fly: 'dust' },
  mountain: { base: [['#a3b586', '#97a97b', '#b0c194', '#cdbb94', '#a8956c'], ['#e4ecf2', '#d6e1ea', '#f2f7fa', '#c6d2dc', '#a4b4c2'], ['#cfe4f2', '#c0d8ea', '#e2f0f8', '#a9c8dc', '#8ab0c8']], out: ['#8a8f80', '#b8c8d4', '#94b8d0'], bareAt: 1,
    rim: (g, x, y, s, k, i) => { if (i === 2) k % 3 ? rock(g, x, y, s, '#a4bccc') : crystal(g, x, y, s * 0.6, '#d4f0fa', '#8cc4e0'); else if (k % 2) rock(g, x, y, s, i ? '#c4d0da' : '#8f948a'); else pine(g, x, y, s, !!i); },
    ob: (g, r, x, y, q, k, i) => { if (i === 2 && k % 2) crystal(g, x, y, q * 0.9, '#d4f0fa', '#8cc4e0'); else if (k % 2) pine(g, x, y, q + 4, !!i); else { rock(g, x, y, q, i ? '#aebcc8' : '#9aa0a8'); if (i) ellipse(g, x - 2, y - q * 0.4, q * 0.6, q * 0.25, '#fff'); } },
    more: (g, r, i) => { if (i) for (let n = 0; n < 16; n++) ellipse(g, 70 + r() * 320, 120 + r() * 240, 10 + r() * 16, 5, 'rgba(255,255,255,0.7)'); }, fly: 'snow' },
  volcanic: { base: [['#b89c7c', '#ac9070', '#c4a98a', '#d8c4a4', '#957a5c'], ['#8a8480', '#7e7874', '#96908c', '#a8a29c', '#6a6460'], ['#5f4c4c', '#554242', '#6b5757', '#7c6664', '#463636']], out: ['#8a6a50', '#5f5a58', '#3a2a2c'], bare: true,
    rim: (g, x, y, s, k, i) => (i === 2 && k % 5 === 0 ? paint(g, 'lava-pool', x, y, s * 2) || circle(g, x, y, s * 0.6, '#f07a2a') : rock(g, x, y, s, [['#8f7258', '#7f644c'], ['#6a6462', '#5c5654'], ['#4a3a3c', '#3e2f32']][i][k % 2])), ob: (g, r, x, y, q, k, i) => (i === 2 && k < 3 ? lava(g, x, y, q * 0.85, r) : i === 0 && k < 3 ? pool('#7fd0d8', '#5ab4c4', '#e4d4b4')(g, x, y, q * 0.85, r) : rock(g, x, y, q, '#75696a')),
    more: (g, r, i) => { for (let n = 0; n < 14; n++) { const x = 70 + r() * 320, y = 120 + r() * 240; wire(g, [[x, y], [x + 8, y + 5], [x + 14, y + 1], [x + 24, y + 7]], i === 2 ? '#e0642a' : 'rgba(60,40,35,0.35)', 2.5); } }, fly: 'ember' },
  lab: { base: [['#9aa394', '#8f988a', '#a6af9f', '#b8bcb4', '#868c84'], ['#c3cad4', '#b8bfca', '#ced5de', '#dfe5ec', '#9aa3b0'], ['#565f7c', '#4d5672', '#606a88', '#707a98', '#3f4760']], out: ['#6f7a6c', '#7f8a9c', '#333a54'], bare: true, tiles: true,
    rim: (g, x, y, s, k, i) => { if (!i) { if (k % 3 === 0) tree(g, x, y, s * 0.8, '#4a6a4c', '#5f8060', '#7f9c7c'); else if (!paint(g, 'concrete-block', x, y + 12, 34, { foot: true })) { box(g, x - 14, y - 12, 28, 22, '#8c9498'); box(g, x - 14, y - 12, 28, 4, '#c4cacc'); } } else if (k % 3 === 0) machine(g, x, y, s * 0.6, k); else if (!paint(g, i === 1 ? 'metal-box-light' : 'metal-box-dark', x, y + 15, 36, { foot: true })) { box(g, x - 16, y - 14, 32, 28, i === 1 ? '#8c97aa' : '#434b68'); box(g, x - 13, y - 11, 26, 5, i === 1 ? '#b4bece' : '#5a648a'); } },
    ob: (g, r, x, y, q, k, i) => { if (i === 2 && k % 2 === 0) { ellipse(g, x, y + q * 0.7, q, q * 0.35, '#2c3350'); if (stand(g, 'research-tank', x, y, q, 2.4)) return; box(g, x - q * 0.6, y - q, q * 1.2, q * 1.7, 'rgba(120,240,220,0.75)'); ellipse(g, x, y - q, q * 0.6, q * 0.22, '#c8fff4'); circle(g, x, y - q * 0.1, q * 0.28, '#4fb0a4'); } else machine(g, x, y, q * 0.8, k); },
    more: (g, r, i) => { if (!i) for (let n = 0; n < 30; n++) tuft(g, Math.round(60 + r() * 340), Math.round(110 + r() * 260), '#6f8a64'); }, fly: 'light' },
  safari: { base: [['#dcc878', '#d0bb6b', '#e6d48a', '#c9a766', '#ae8c4e'], ['#cfc47a', '#c3b76c', '#dad08c', '#c9a766', '#ae8c4e'], ['#a5c274', '#99b668', '#b2ce84', '#d6c08c', '#b89f68']], out: ['#c0a850', '#a8a458', '#7da052'],
    rim: (g, x, y, s, k, i) => (k % 3 === 0 ? acacia(g, x, y, s) : bush(g, x, y, s * 0.55, i === 2 ? '#6f9a48' : '#a8953f', i === 2 ? '#8ab85c' : '#c4b054')), ob: (g, r, x, y, q, k, i) => (i === 1 && k < 2 ? pond(g, x, y, q, r, '#5fb0cc', '#4596b8', '#b8a468') : k % 2 ? rock(g, x, y, q, '#b8a78a') : acacia(g, x, y, q + 5)),
    more: (g, r, i) => { for (let n = 0; n < (painted() ? 34 : 70); n++) tuft(g, Math.round(60 + r() * 340), Math.round(110 + r() * 260), i === 2 ? '#7fa552' : '#b89f4a'); if (i === 2) for (let n = 0; n < 24; n++) flower(g, Math.round(70 + r() * 320), Math.round(120 + r() * 240), n % 2 ? '#fff' : '#ff9ab8'); }, fly: 'petal' },
};
const FLY = {  // the cheap moving layer: a few small things
  petal: (g, t, i, k) => { g.fillStyle = fade(`255,${190 + i * 9},${200 - i * 12}`, 0.8 * k.a); g.fillRect(k.x, k.y, 4, 3); },
  glint: (g, t, i) => { const a = Math.max(0, wave(t / 500 + i * 1.9)); g.fillStyle = fade('255,255,255', a * 0.8); g.fillRect(70 + ((i * 137) % 330), 130 + ((i * 83) % 220), 3, 3); },
  mist: (g, t, i) => { if (i < 3) ellipse(g, ((t / 60 + i * 190) % 620) - 80, 170 + i * 70, 90, 14, 'rgba(235,245,245,0.13)'); },
  spark: (g, t, i) => { const a = Math.max(0, wave(t / 420 + i * 2.3)); g.fillStyle = fade('200,235,255', a * 0.9); g.fillRect(60 + ((i * 151) % 340), 120 + ((i * 97) % 240), 2 + (i % 2), 2 + (i % 2)); },
  dust: (g, t, i, k) => { g.fillStyle = fade('255,246,200', 0.55 * k.a); g.fillRect(k.x, 470 - k.y, 2, 2); },
  snow: (g, t, i, k) => { g.fillStyle = fade('255,255,255', 0.95 * k.a); g.fillRect(k.x, k.y, 3, 3); },
  ember: (g, t, i, k) => { g.fillStyle = fade(`255,${120 + i * 14},50`, 0.85 * k.a); g.fillRect(k.x, 480 - k.y, 3, 3); },
  light: (g, t, i) => { if (Math.floor(t / 600 + i * 0.7) % 3 === 0) circle(g, 80 + ((i * 149) % 310), i % 2 ? 108 : 372, 3, ['#7ff0c0', '#ffd34d', '#ff7a6a'][i % 3]); },
};
export function regionArt(id) {
  const A = AREAS[id], S = A && SKIN[A.dest]; if (!S) return null;
  const i = REGIONS[A.dest].areas.findIndex((a) => a[0] === id), [ground, dark, light, way, edge] = S.base[i], bare = S.bare || (S.bareAt && i >= S.bareAt);
  return {
    draw(g, r, open) {
      box(g, 0, 0, W, W, ground); speckle(g, r, 700, [dark, light], 4);
      if (S.tiles && i) for (let x = 20; x < W; x += 40) { box(g, x, 0, 1.5, W, dark); box(g, 0, x, W, 1.5, dark); }
      for (const [x, y, a, b] of [[190, 250, 110, 60], [300, 180, 80, 44]]) ellipse(g, x, y, a, b, 'rgba(255,255,220,0.10)');
      // a way from the middle to each pathway, and out into the open there
      const out = A.paths.filter((p) => !open || open.has(p.to)).map((p) => { const a = Math.atan2(p.y - C, p.x - C); return [a, [[A.spawn[0], A.spawn[1]], [(A.spawn[0] + p.x) / 2 + 20 * Math.sin(a), (A.spawn[1] + p.y) / 2 + 12], [p.x, p.y + 12], [C + Math.cos(a) * 270, C + Math.sin(a) * 270]]]; });
      for (const [, l] of out) path(g, l, 24, way, edge);
      if (!bare) for (let n = 0; n < 60; n++) tuft(g, Math.round(40 + r() * 390), Math.round(90 + r() * 310), dark);
      S.more(g, r, i);
      for (const [x, y] of A.grass) { ellipse(g, x, y + 3, 24, 11, 'rgba(0,0,0,0.12)'); for (let n = 0; n < 14; n++) { const a = Math.round(x - 20 + r() * 40), b = Math.round(y - 8 + r() * 14); if (bare) ellipse(g, a, b, 5, 3.4, n % 2 ? edge : dark); else tuft(g, a, b, n % 3 ? edge === '#c6ae74' || !S.fly ? '#5ea24f' : dark : light); } }
      // the outside, open where a way leaves
      g.beginPath(); g.arc(C, C, 304, 0, Math.PI * 2); g.strokeStyle = S.out[i]; g.lineWidth = 200; g.stroke();  // a thick ring: the device knows no shapes with holes
      if (S.sea) { g.beginPath(); g.arc(C, C, 206, 0, Math.PI * 2); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5; g.stroke(); g.beginPath(); g.arc(C, C, 220, 0.3, 5.2); g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 3; g.stroke(); }
      for (const [, l] of out) path(g, l.slice(1), 24, way, edge);
      let k = 0; for (const [dist, step, size] of [[250, 13, 34], [222, 15, 28]]) for (let a = 0; a < 360; a += step) { const q = ((a + r() * 6) * Math.PI) / 180, d = dist + r() * 8, s = size - 4 + r() * 8; k++; if (!out.some(([o]) => Math.abs(Math.atan2(Math.sin(q - o), Math.cos(q - o))) < 0.22)) S.rim(g, C + Math.cos(q) * d, C + Math.sin(q) * d, s, k, i); }
      A.obstacles.map((o, n) => [...o, n]).sort((a, b) => a[1] - b[1]).forEach(([x, y, q, n]) => S.ob(g, r, x, y, q, n, i));
      if (S.dark) { box(g, 0, 0, W, W, `rgba(20,20,50,${S.dark})`); ellipse(g, C, 240, 150, 110, 'rgba(255,240,200,0.08)'); }
    },
    anim(g, t) { for (let n = 0; n < 7; n++) { const q = (t / 8000 + n * 0.143) % 1; FLY[S.fly](g, t, n, { x: 60 + ((n * 53) % 340) + wave(t / 900 + n) * 16, y: 90 + q * 300, a: wave(q * Math.PI) }); } },
  };
}

// ---- the regions on the map: (x, y) the middle, r half the size
export const REGION_COL = { forest: '#4f9a55', meadow: '#8fcf62', coast: '#5fb4dc', wetlands: '#4f9a8c', caverns: '#7d7390', ruins: '#b0a277', mountain: '#a9c4d8', volcanic: '#c9583a', lab: '#7886a4', safari: '#d9b04a' };
const EMBLEM = {
  forest: (g, r) => { tree(g, -r * 0.35, r * 0.1, r * 0.42, '#2f7a40', '#3f9450', '#7fd088'); tree(g, r * 0.35, -r * 0.05, r * 0.5, '#2f7a40', '#3f9450', '#7fd088'); },
  meadow: (g, r) => { box(g, -r * 0.05, 0, r * 0.12, r * 0.65, '#3f8a46'); for (let i = 0; i < 6; i++) circle(g, Math.cos(i * 1.047) * r * 0.36, -r * 0.18 + Math.sin(i * 1.047) * r * 0.36, r * 0.21, '#ff8fb0'); circle(g, 0, -r * 0.18, r * 0.2, '#ffe27a'); },
  coast: (g, r) => { for (let i = 0; i < 3; i++) wire(g, Array.from({ length: 9 }, (_, k) => [(-0.65 + k * 0.16) * r, (i * 0.36 - 0.3 + Math.sin(k * 1.4) * 0.1) * r]), '#fff', r * 0.13); },
  wetlands: (g, r) => { ellipse(g, 0, r * 0.25, r * 0.65, r * 0.3, '#5a9fb0'); ellipse(g, -r * 0.1, r * 0.22, r * 0.34, r * 0.17, '#7fd088'); circle(g, -r * 0.1, r * 0.05, r * 0.16, '#ff9ab8'); wire(g, [[r * 0.4, r * 0.3], [r * 0.44, -r * 0.5]], '#d6efc0', r * 0.09); box(g, r * 0.35, -r * 0.62, r * 0.18, r * 0.4, '#8a5a34'); },
  caverns: (g, r) => { poly(g, [[-r * 0.75, r * 0.55], [-r * 0.45, -r * 0.3], [0, -r * 0.65], [r * 0.5, -r * 0.35], [r * 0.75, r * 0.55]], '#b0a8c0'); g.beginPath(); g.arc(0, r * 0.55, r * 0.42, Math.PI, 0); g.closePath(); g.fillStyle = '#2f2a40'; g.fill(); },
  ruins: (g, r) => { box(g, -r * 0.7, r * 0.45, r * 1.4, r * 0.18, '#fff6dc'); for (const k of [-0.5, 0, 0.5]) box(g, k * r - r * 0.12, -r * 0.3, r * 0.24, r * 0.75, '#fff6dc'); poly(g, [[-r * 0.75, -r * 0.3], [0, -r * 0.72], [r * 0.75, -r * 0.3]], '#fff6dc'); },
  mountain: (g, r) => { poly(g, [[-r * 0.8, r * 0.55], [-r * 0.15, -r * 0.6], [r * 0.45, r * 0.55]], '#6d7f92'); poly(g, [[-r * 0.1, r * 0.55], [r * 0.4, -r * 0.25], [r * 0.85, r * 0.55]], '#8496a8'); poly(g, [[-r * 0.38, -r * 0.18], [-r * 0.15, -r * 0.6], [r * 0.06, -r * 0.2], [-r * 0.12, -r * 0.05]], '#fff'); },
  volcanic: (g, r) => { poly(g, [[-r * 0.75, r * 0.55], [-r * 0.25, -r * 0.35], [r * 0.25, -r * 0.35], [r * 0.75, r * 0.55]], '#5a3a36'); poly(g, [[-r * 0.25, -r * 0.35], [r * 0.25, -r * 0.35], [r * 0.12, r * 0.05], [0, -r * 0.1], [-r * 0.12, r * 0.15]], '#ffb03c'); circle(g, 0, -r * 0.55, r * 0.15, '#ffd34d'); },
  lab: (g, r) => { box(g, -r * 0.6, -r * 0.3, r * 1.2, r * 0.85, '#e6ebf2'); box(g, -r * 0.6, -r * 0.45, r * 1.2, r * 0.18, '#4f5a78'); for (const k of [-0.4, 0, 0.4]) box(g, k * r - r * 0.1, -r * 0.12, r * 0.2, r * 0.2, '#7fe0f0'); box(g, -r * 0.13, r * 0.2, r * 0.26, r * 0.35, '#4f5a78'); poly(g, [[r * 0.05, -r * 0.85], [-r * 0.12, -r * 0.6], [r * 0.02, -r * 0.6], [-r * 0.05, -r * 0.42], [r * 0.16, -r * 0.68], [r * 0.03, -r * 0.68]], '#ffd34d'); },
  safari: (g, r) => { circle(g, 0, r * 0.2, r * 0.32, '#7a4a20'); for (const [a, b] of [[-0.45, -0.1], [-0.17, -0.42], [0.17, -0.42], [0.45, -0.1]]) ellipse(g, a * r, b * r, r * 0.14, r * 0.19, '#7a4a20'); },
};
const ROUND = { volcanic: 'volcano', lab: 'research' };
export function drawRegion(g, rid, x, y, r) { if (paint(g, ROUND[rid] || rid, x, y, r * 2.02)) return; circle(g, x, y, r, REGION_COL[rid]); g.save(); g.translate(x, y); EMBLEM[rid](g, r); g.restore(); }

// ---- the abilities
const SKILL = {
  water: (g, r) => { circle(g, 0, r * 0.25, r * 0.55, '#3f9ad8'); poly(g, [[-r * 0.5, r * 0.1], [0, -r * 0.8], [r * 0.5, r * 0.1]], '#3f9ad8'); circle(g, -r * 0.18, r * 0.3, r * 0.14, '#d6f0ff'); },
  dig: (g, r) => { wire(g, [[r * 0.5, -r * 0.65], [-r * 0.1, r * 0.05]], '#8a5a34', r * 0.22); poly(g, [[-r * 0.35, -r * 0.15], [r * 0.15, r * 0.3], [-r * 0.35, r * 0.75], [-r * 0.7, r * 0.3]], '#8f97a5', INK, r * 0.08); },
  flora: (g, r) => { for (let i = 0; i < 5; i++) circle(g, Math.cos(i * 1.257 - 1.57) * r * 0.42, Math.sin(i * 1.257 - 1.57) * r * 0.42, r * 0.28, '#ee6f9d'); circle(g, 0, 0, r * 0.24, '#ffd34d'); },
  force: (g, r) => { box(g, -r * 0.7, -r * 0.1, r * 1.4, r * 0.2, '#5a6070'); for (const s of [-1, 1]) { box(g, s * r * 0.55 - r * 0.13, -r * 0.5, r * 0.26, r, '#d8572a'); box(g, s * r * 0.8 - r * 0.08, -r * 0.32, r * 0.16, r * 0.64, '#d8572a'); } },
  spark: (g, r) => poly(g, [[r * 0.25, -r * 0.85], [-r * 0.55, r * 0.12], [-r * 0.05, r * 0.12], [-r * 0.22, r * 0.85], [r * 0.55, -r * 0.18], [r * 0.05, -r * 0.18]], '#f0b41e', INK, r * 0.08),
  sense: (g, r) => { ellipse(g, 0, 0, r * 0.8, r * 0.5, '#fff'); g.beginPath(); g.ellipse(0, 0, r * 0.8, r * 0.5, 0, 0, 7); g.strokeStyle = '#7a4fc0'; g.lineWidth = r * 0.16; g.stroke(); circle(g, 0, 0, r * 0.3, '#7a4fc0'); circle(g, -r * 0.08, -r * 0.1, r * 0.1, '#fff'); },
};
const SIGN_ART = { water: 'swimming', dig: 'digging', flora: 'plants', force: 'strength', spark: 'sparks', sense: 'senses' };
export function drawSkill(g, k, x, y, r) { circle(g, x, y, r * 1.12, INK); circle(g, x, y, r, '#fffdf4'); if (paint(g, SIGN_ART[k], x, y, r * 1.5)) return; g.save(); g.translate(x, y); SKILL[k](g, r * 0.86); g.restore(); }

// ---- what is found: each in a box from -1 to 1
const FIND = {
  herb: (g) => { for (const a of [-0.5, 0, 0.5]) { wire(g, [[0, 0.8], [a, -0.5]], '#3f8a46', 0.14); ellipse(g, a, -0.45, 0.24, 0.36, '#6fc46a'); } },
  mushroom: (g) => { box(g, -0.2, -0.1, 0.4, 0.8, '#f4ead2'); ellipse(g, 0, -0.15, 0.78, 0.5, '#d8483a'); for (const [a, b] of [[-0.35, -0.2], [0.1, -0.4], [0.4, -0.1]]) circle(g, a, b, 0.13, '#fff'); },
  flower: (g) => { wire(g, [[0, 0.1], [0.05, 0.85]], '#3f8a46', 0.14); for (let i = 0; i < 6; i++) circle(g, Math.cos(i * 1.047) * 0.42, -0.15 + Math.sin(i * 1.047) * 0.42, 0.25, '#b48cff'); circle(g, 0, -0.15, 0.24, '#ffe27a'); },
  honey: (g) => { box(g, -0.5, -0.45, 1, 1.15, '#f0a92a'); box(g, -0.5, -0.45, 1, 0.25, '#ffd97a'); box(g, -0.6, -0.72, 1.2, 0.3, '#8a5a34'); box(g, -0.35, 0, 0.7, 0.4, '#fff6dc'); },
  shell: (g) => { poly(g, [[0, 0.65], [-0.8, -0.1], [-0.5, -0.55], [0, -0.7], [0.5, -0.55], [0.8, -0.1]], '#ffb8a0', INK, 0.09); for (const a of [-0.45, 0, 0.45]) wire(g, [[0, 0.6], [a, -0.5]], '#e07a68', 0.09); },
  pearl: (g) => { ellipse(g, 0, 0.35, 0.85, 0.4, '#7d8cb0'); ellipse(g, 0, 0.25, 0.7, 0.28, '#d6def0'); circle(g, 0, -0.08, 0.42, '#f6f0ff'); circle(g, -0.14, -0.22, 0.13, '#fff'); },
  lily: (g) => { ellipse(g, 0, 0.4, 0.85, 0.35, '#4f9a5a'); for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) ellipse(g, a, -0.05 - Math.abs(0.5 - Math.abs(a)) * 0.4, 0.17, 0.42, a ? '#ffb0c8' : '#ffd8e4'); },
  root: (g) => { ellipse(g, 0, 0.1, 0.45, 0.62, '#c08a50'); wire(g, [[0, 0.6], [-0.35, 0.85]], '#a06f3a', 0.12); wire(g, [[0.1, 0.6], [0.4, 0.82]], '#a06f3a', 0.12); for (const a of [-0.3, 0, 0.3]) wire(g, [[0, -0.45], [a, -0.9]], '#4f9a4c', 0.14); },
  stone: (g) => { poly(g, [[0, -0.8], [0.7, -0.2], [0.42, 0.7], [-0.42, 0.7], [-0.7, -0.2]], '#6fc4a0', INK, 0.09); poly(g, [[0, -0.8], [0.25, -0.1], [-0.25, -0.1]], '#c8f4e0'); },
  fossil: (g) => { circle(g, 0, 0, 0.8, '#b8a07a'); g.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 0.45, r = 0.06 + i * 0.024; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.strokeStyle = '#6f5838'; g.lineWidth = 0.14; g.stroke(); },
  shard: (g) => { poly(g, [[-0.65, -0.6], [0.45, -0.75], [0.7, 0.1], [0.05, 0.75], [-0.55, 0.35]], '#d88a5a', INK, 0.09); wire(g, [[-0.45, -0.1], [-0.1, -0.35], [0.15, 0], [0.5, -0.2]], '#4a68a8', 0.13); },
  relic: (g) => { ellipse(g, 0, 0.25, 0.58, 0.55, '#d6a83c'); box(g, -0.25, -0.62, 0.5, 0.45, '#d6a83c'); box(g, -0.4, -0.8, 0.8, 0.22, '#f2cf6a'); for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.55, -0.1, 0.22, 0, 7); g.strokeStyle = '#a87a20'; g.lineWidth = 0.12; g.stroke(); } circle(g, 0, 0.25, 0.18, '#c0453a'); },
  snowberry: (g) => { for (const [a, b] of [[-0.35, 0.2], [0.35, 0.2], [0, -0.25]]) { circle(g, a, b, 0.42, INK); circle(g, a, b, 0.35, '#dff2ff'); circle(g, a - 0.1, b - 0.12, 0.1, '#fff'); } ellipse(g, 0.3, -0.7, 0.35, 0.16, '#5aa06a'); },
  crystal: (g) => { poly(g, [[0, -0.9], [0.4, -0.35], [0.4, 0.5], [0, 0.85], [-0.4, 0.5], [-0.4, -0.35]], '#7cc8f0', INK, 0.09); poly(g, [[0, -0.9], [0, 0.85], [-0.4, 0.5], [-0.4, -0.35]], '#c8ecff'); },
  mineral: (g) => { poly(g, [[-0.8, 0.5], [-0.6, -0.3], [0, -0.65], [0.65, -0.3], [0.8, 0.5]], '#8a7f8a', INK, 0.09); for (const [a, b] of [[-0.3, 0.1], [0.25, -0.15], [0.35, 0.3]]) poly(g, [[a, b - 0.2], [a + 0.18, b], [a, b + 0.2], [a - 0.18, b]], '#ffb03c'); },
  warm: (g) => { circle(g, 0, 0.1, 0.68, INK); circle(g, 0, 0.1, 0.6, '#c94a2c'); circle(g, 0, 0.1, 0.38, '#ff9a3c'); circle(g, 0, 0.1, 0.17, '#ffe27a'); for (const a of [-0.4, 0, 0.4]) wire(g, [[a, -0.65], [a + 0.08, -0.9]], '#ffb03c', 0.1); },
  part: (g) => { for (let i = 0; i < 8; i++) { const a = i * 0.785; circle(g, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.2, '#7d8798'); } circle(g, 0, 0, 0.6, '#98a2b4'); circle(g, 0, 0, 0.24, '#fffdf6'); },
  chip: (g) => { for (const a of [-0.4, 0, 0.4]) { box(g, a - 0.07, -0.85, 0.14, 1.7, '#d6a83c'); box(g, -0.85, a - 0.07, 1.7, 0.14, '#d6a83c'); } box(g, -0.6, -0.6, 1.2, 1.2, '#2f6a5a'); box(g, -0.28, -0.28, 0.56, 0.56, '#7ff0c0'); },
  feather: (g) => { poly(g, [[-0.6, 0.75], [-0.5, 0], [0.1, -0.7], [0.7, -0.8], [0.6, -0.15], [0, 0.45]], '#3fa8c8', INK, 0.08); wire(g, [[-0.75, 0.85], [0.5, -0.6]], '#fff', 0.09); },
  photo: (g) => { box(g, -0.75, -0.8, 1.5, 1.6, INK); box(g, -0.68, -0.73, 1.36, 1.46, '#fff'); box(g, -0.52, -0.57, 1.04, 0.85, '#8fd0ee'); ellipse(g, 0, 0.25, 0.52, 0.2, '#6cb070'); circle(g, 0.1, -0.05, 0.22, '#c98a4a'); },
  candy: (g) => { for (const s of [-1, 1]) poly(g, [[s * 0.4, 0], [s * 0.95, -0.42], [s * 0.85, 0], [s * 0.95, 0.42]], '#5fa8f0', INK, 0.08); circle(g, 0, 0, 0.55, INK); circle(g, 0, 0, 0.47, '#4a8fe0'); circle(g, -0.15, -0.17, 0.15, '#dcecff'); },
  share: (g) => { box(g, -0.75, -0.55, 1.5, 1.1, INK); box(g, -0.67, -0.47, 1.34, 0.94, '#d0483a'); for (const a of [-0.38, 0, 0.38]) circle(g, a, a ? 0.12 : -0.15, 0.17, '#ffe27a'); wire(g, [[-0.38, 0.12], [0, -0.15], [0.38, 0.12]], '#fff', 0.08); },
};
const FIND_ART = { herb: 'herb', mushroom: 'big-mushroom', flower: 'meadow-flower', honey: 'honey', shell: 'shell', pearl: 'pearl', lily: 'water-lily', root: 'marsh-root', stone: 'shining-stone', fossil: 'fossil-piece', shard: 'painted-shard', relic: 'old-relic', snowberry: 'snow-berry', crystal: 'ice-crystal', mineral: 'mineral', warm: 'warm-stone', part: 'old-part', chip: 'strange-chip', feather: 'bright-feather', photo: 'wildlife-photo', candy: 'rare-candy', share: 'xp-share' };
export function drawFind(g, id, x, y, r) { if (!FIND[id]) return false; if (paint(g, FIND_ART[id], x, y, r * 1.95)) return true; g.save(); g.translate(x, y); g.scale(r, r); FIND[id](g); g.restore(); return true; }

// ---- landmarks, in the same way: (x, y) is their foot when they stand in an area
const MARK = {
  tree: (g) => { box(g, -0.3, -0.4, 0.6, 1.3, '#7b5531'); ellipse(g, 0, 0.3, 0.18, 0.3, '#3a2a1c'); for (const [a, b, r] of [[-0.45, -0.45, 0.42], [0.45, -0.45, 0.42], [0, -0.75, 0.5]]) circle(g, a, b, r, '#3f9450'); },
  ring: (g) => { for (let i = 0; i < 7; i++) { const a = i * 0.9, x = Math.cos(a) * 0.72, y = 0.2 + Math.sin(a) * 0.45; box(g, x - 0.06, y, 0.12, 0.22, '#f4ead2'); ellipse(g, x, y, 0.2, 0.13, i % 2 ? '#e8503a' : '#b48cff'); } },
  nest: (g) => { ellipse(g, 0, 0.35, 0.85, 0.45, '#8a6034'); ellipse(g, 0, 0.2, 0.62, 0.26, '#5f4022'); for (const a of [-0.28, 0.05, 0.34]) ellipse(g, a, 0.08, 0.2, 0.27, '#dff0e8'); },
  hive: (g) => { for (const [b, w] of [[-0.55, 0.42], [-0.15, 0.62], [0.25, 0.68], [0.6, 0.5]]) ellipse(g, 0, b, w, 0.28, b % 0.2 ? '#f0b83c' : '#dd9a24'); circle(g, 0, 0.25, 0.17, '#4a2f14'); },
  mill: (g) => { poly(g, [[-0.42, 0.9], [-0.25, -0.3], [0.25, -0.3], [0.42, 0.9]], '#f2e6cc', INK, 0.05); poly(g, [[-0.32, -0.3], [0, -0.65], [0.32, -0.3]], '#c0504a'); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5; wire(g, [[0, -0.3], [Math.cos(a) * 0.72, -0.3 + Math.sin(a) * 0.72]], '#8a5a34', 0.13); } },
  well: (g) => { ellipse(g, 0, 0.55, 0.6, 0.3, '#8f979e'); ellipse(g, 0, 0.4, 0.46, 0.18, '#2f5a78'); for (const a of [-0.5, 0.5]) box(g, a - 0.05, -0.45, 0.1, 0.95, '#7b5531'); poly(g, [[-0.75, -0.35], [0, -0.85], [0.75, -0.35]], '#b85a44'); },
  castle: (g) => { for (const [a, h] of [[-0.5, 0.8], [0, 1.2], [0.5, 0.8]]) { box(g, a - 0.22, 0.8 - h, 0.44, h, '#e0bd78'); poly(g, [[a - 0.26, 0.8 - h], [a, 0.45 - h], [a + 0.26, 0.8 - h]], '#caa25c'); } wire(g, [[0, -0.7], [0, -0.95]], '#7b5531', 0.06); poly(g, [[0, -0.98], [0.3, -0.88], [0, -0.78]], '#e0574a'); },
  boat: (g) => { poly(g, [[-0.85, 0.1], [0.85, 0.1], [0.55, 0.65], [-0.55, 0.65]], '#8a5a34', INK, 0.06); box(g, -0.05, -0.85, 0.1, 0.95, '#6b4a2a'); poly(g, [[0.08, -0.8], [0.65, -0.05], [0.08, -0.05]], '#f4ead2'); },
  light: (g) => { poly(g, [[-0.32, 0.9], [-0.2, -0.45], [0.2, -0.45], [0.32, 0.9]], '#fff'); for (const y of [-0.25, 0.2, 0.65]) box(g, -0.28, y, 0.56, 0.18, '#d8483a'); box(g, -0.24, -0.7, 0.48, 0.28, '#ffe27a'); poly(g, [[-0.3, -0.7], [0, -0.95], [0.3, -0.7]], '#4a4f5e'); },
  bridge: (g) => { g.beginPath(); g.arc(0, 0.75, 0.8, Math.PI, 0); g.strokeStyle = '#8a5a34'; g.lineWidth = 0.3; g.stroke(); for (const a of [-0.6, -0.2, 0.2, 0.6]) box(g, a - 0.05, -0.5 + a * a, 0.1, 0.5, '#6b4a2a'); wire(g, [[-0.7, -0.05], [-0.2, -0.42], [0.2, -0.42], [0.7, -0.05]], '#a5733f', 0.1); },
  hut: (g) => { for (const a of [-0.45, 0.45]) box(g, a - 0.06, 0.3, 0.12, 0.6, '#5f4022'); box(g, -0.6, -0.25, 1.2, 0.65, '#a5733f'); box(g, -0.16, -0.05, 0.32, 0.45, '#3a2a1c'); poly(g, [[-0.8, -0.2], [0, -0.85], [0.8, -0.2]], '#6f8a4a'); },
  bell: (g) => { box(g, -0.7, -0.85, 1.4, 0.16, '#7b5531'); for (const a of [-0.62, 0.5]) box(g, a, -0.8, 0.12, 1.65, '#7b5531'); poly(g, [[-0.35, 0.3], [-0.22, -0.5], [0.22, -0.5], [0.35, 0.3]], '#d6a83c', INK, 0.05); circle(g, 0, 0.4, 0.1, '#8a6a20'); },
  paint: (g) => { poly(g, [[-0.85, 0.8], [-0.7, -0.5], [0.1, -0.85], [0.8, -0.4], [0.85, 0.8]], '#a89a88', INK, 0.05); wire(g, [[-0.4, 0.4], [-0.2, 0], [0.2, 0], [0.4, 0.4]], '#a8402c', 0.13); circle(g, 0, -0.22, 0.16, '#a8402c'); wire(g, [[0.35, -0.1], [0.55, -0.35]], '#a8402c', 0.1); },
  geode: (g) => { circle(g, 0, 0.1, 0.8, '#6d6880'); circle(g, 0, 0.1, 0.58, '#d6a0f0'); for (let i = 0; i < 7; i++) { const a = i * 0.9; poly(g, [[Math.cos(a) * 0.55, 0.1 + Math.sin(a) * 0.55], [Math.cos(a + 0.35) * 0.5, 0.1 + Math.sin(a + 0.35) * 0.5], [0, 0.1]], i % 2 ? '#f0d8ff' : '#a868d8'); } },
  bones: (g) => { wire(g, [[-0.8, 0.5], [-0.3, 0], [0.4, -0.05]], '#f4ead2', 0.13); for (const a of [-0.35, -0.05, 0.22]) wire(g, [[a, 0], [a + 0.08, 0.6]], '#f4ead2', 0.1); ellipse(g, 0.6, -0.15, 0.32, 0.26, '#f4ead2'); circle(g, 0.66, -0.2, 0.08, INK); },
  statue: (g) => { box(g, -0.55, 0.5, 1.1, 0.35, '#a99f86'); ellipse(g, 0, 0.12, 0.38, 0.45, '#cfc7b0'); circle(g, 0, -0.42, 0.32, '#cfc7b0'); for (const a of [-0.24, 0.24]) poly(g, [[a - 0.12, -0.6], [a, -0.95], [a + 0.12, -0.6]], '#cfc7b0'); circle(g, -0.3, 0.3, 0.14, '#6f9a5c'); },
  altar: (g) => { box(g, -0.8, 0.45, 1.6, 0.35, '#a99f86'); box(g, -0.55, 0.05, 1.1, 0.42, '#cfc7b0'); circle(g, 0, -0.25, 0.3, '#5ad0c0'); circle(g, -0.08, -0.33, 0.1, '#e0fff8'); },
  clock: (g) => { circle(g, 0, 0, 0.82, '#8a7fa0'); circle(g, 0, 0, 0.66, '#e8e0f4'); for (let i = 0; i < 8; i++) circle(g, Math.cos(i * 0.785) * 0.54, Math.sin(i * 0.785) * 0.54, 0.06, '#5f5578'); wire(g, [[0.28, -0.28], [0, 0], [0, -0.45]], '#5f5578', 0.1); },
  cairn: (g) => { for (const [b, w] of [[0.6, 0.7], [0.2, 0.52], [-0.15, 0.4], [-0.45, 0.28], [-0.7, 0.17]]) { ellipse(g, 0, b, w, 0.24, INK); ellipse(g, 0, b, w - 0.05, 0.19, '#b4b8bc'); } },
  cabin: (g) => { box(g, -0.6, -0.05, 1.2, 0.8, '#9a6a3c'); for (const y of [0.12, 0.34, 0.56]) box(g, -0.6, y, 1.2, 0.05, '#6b4a2a'); box(g, -0.14, 0.25, 0.3, 0.5, '#4a2f18'); box(g, 0.28, 0.12, 0.22, 0.2, '#ffe27a'); poly(g, [[-0.8, 0], [0, -0.7], [0.8, 0]], '#fff', '#a4b4c2', 0.05); },
  plume: (g, c = '#7cc8f0') => { poly(g, [[-0.25, 0.9], [-0.6, 0.1], [-0.35, -0.6], [0.15, -0.95], [0.5, -0.4], [0.45, 0.25], [-0.05, 0.6]], c, INK, 0.05); wire(g, [[-0.2, 0.95], [0.12, -0.7]], '#fff', 0.07); circle(g, 0.1, -0.35, 0.14, '#fff8d0'); },
  spring: (g) => { ellipse(g, 0, 0.45, 0.85, 0.38, '#b89c7c'); ellipse(g, 0, 0.4, 0.66, 0.26, '#7fd0d8'); for (const a of [-0.3, 0, 0.3]) wire(g, [[a, 0.2], [a + 0.1, -0.15], [a - 0.05, -0.45], [a + 0.06, -0.8]], 'rgba(255,255,255,0.85)', 0.1); },
  print: (g) => { ellipse(g, 0, 0.3, 0.42, 0.38, '#5a4438'); for (const [a, b] of [[-0.55, -0.15], [-0.2, -0.45], [0.2, -0.45], [0.55, -0.15]]) ellipse(g, a, b, 0.17, 0.24, '#5a4438'); },
  dish: (g) => { box(g, -0.07, 0, 0.14, 0.85, '#6d7688'); box(g, -0.4, 0.75, 0.8, 0.14, '#6d7688'); g.beginPath(); g.arc(0, -0.2, 0.68, 0.35, 3.5); g.closePath(); g.fillStyle = '#e6ebf2'; g.fill(); wire(g, [[-0.1, 0], [0.35, -0.6]], '#8c96a8', 0.08); circle(g, 0.35, -0.6, 0.11, '#e0574a'); },
  tube: (g) => { ellipse(g, 0, 0.8, 0.6, 0.18, '#3f4760'); box(g, -0.45, -0.65, 0.9, 1.4, 'rgba(120,240,220,0.8)'); ellipse(g, 0, -0.65, 0.5, 0.17, '#8c96a8'); circle(g, 0, 0, 0.24, '#b08ae0'); ellipse(g, 0, 0.35, 0.16, 0.24, '#b08ae0'); for (const [a, b] of [[-0.25, 0.4], [0.28, -0.3]]) circle(g, a, b, 0.06, '#fff'); },
  tower: (g) => { for (const s of [-1, 1]) { wire(g, [[s * 0.55, 0.9], [s * 0.3, -0.3]], '#7b5531', 0.11); wire(g, [[s * 0.5, 0.6], [-s * 0.36, 0]], '#9a6f44', 0.07); } box(g, -0.55, -0.45, 1.1, 0.22, '#9a6f44'); box(g, -0.4, -0.7, 0.8, 0.27, '#c9a26b'); poly(g, [[-0.65, -0.68], [0, -1], [0.65, -0.68]], '#b8953c'); },
  arch: (g) => { g.beginPath(); g.arc(0, 0.1, 0.62, Math.PI, 0); g.strokeStyle = '#5f9a4c'; g.lineWidth = 0.26; g.stroke(); for (const a of [-0.62, 0.62]) box(g, a - 0.13, 0.1, 0.26, 0.75, '#5f9a4c'); for (let i = 0; i < 7; i++) circle(g, Math.cos(Math.PI + i * 0.52) * 0.62, 0.1 + Math.sin(Math.PI + i * 0.52) * 0.62, 0.11, i % 2 ? '#fff' : '#ff8fb0'); },
};
export const MARK_ART = { tree: 'hollow-tree', ring: 'mushroom-circle', nest: 'nest', hive: 'beehive', mill: 'windmill', well: 'stone-well', castle: 'sandcastle', boat: 'sailboat', light: 'lighthouse', bridge: 'wooden-bridge', hut: 'stilt-hut', bell: 'bell', paint: 'cave-painting', geode: 'geode', bones: 'fossil-skeleton', statue: 'mossy-statue', altar: 'orb-altar', clock: 'stone-sundial', cairn: 'stone-cairn', cabin: 'snowy-cabin', 'plume:#7cc8f0': 'ice-feather', spring: 'hot-spring', print: 'ash-footprint', 'plume:#f0803c': 'flame-feather', dish: 'satellite-dish', 'plume:#f2d13c': 'electric-feather', tube: 'research-tank', tower: 'lookout-tower', 'print:mud': 'mud-footprint', arch: 'flower-arch' };
export function drawMark(g, kind, x, y, r) { if (paint(g, MARK_ART[kind], x, y, r * 1.95)) return; const [k, c] = kind.split(':'); g.save(); g.translate(x, y); g.scale(r, r); MARK[k](g, c); g.restore(); }
export const markIn = (area) => (AREAS[area] && AREAS[area].marks ? AREAS[area].marks[0].kind : '');

// ---- things standing in an area. ready: something is there; able: this companion can get at a treasure spot
export function drawSpot(g, b, ready, able, now, pointed, big = false) {
  const put = big ? plain : stamp;
  const sway = pointed ? wave(now / 70) * 2 : 0, x = b.x + sway, y = b.y;
  if (b.skill) {  // a treasure spot: stones and earth, with the ability it needs over it
    put(g, `treasure:${!!ready}:${!!able}`, x, y, [-32, -32, 64, 52], (g) => {
      ellipse(g, 2, 3, 25, 11, 'rgba(0,0,0,0.25)'); if (paint(g, `treasure-${!ready ? 'empty' : able ? 'available' : 'locked'}`, 0, 11, 54, { foot: true })) return; ellipse(g, 0, 0, 23, 12, '#7a5c40');
      if (!ready) { ellipse(g, 0, -1, 14, 7, '#4a3626'); return; }
      for (const [a, c, r] of [[-11, -4, 9], [10, -4, 10], [0, -10, 10]]) rock(g, a, c, r, able ? '#c4b48c' : '#9a958c');
    });
    if (!ready) return;
    put(g, `skill:${b.skill}:${!!able}`, x, y - 34 + (able ? 2.5 * wave(now / 260) : 0), [-15, -15, 30, 30], (g) => { g.globalAlpha = able ? 1 : 0.6; drawSkill(g, b.skill, 0, 0, 12); });
    if (able) for (let i = 0; i < 3; i++) { const a = now / 500 + i * 2.1; box(g, x + wave2(a) * 24 - 1.5, y - 14 + wave(a) * 16 - 1.5, 3, 3, '#fff6a8'); }
    return;
  }
  stamp(g, `find:${ready ? b.item : ''}`, x, y, [-24, -36, 48, 50], (g) => {
    ellipse(g, 2, 4, 19, 7, 'rgba(0,0,0,0.22)');
    if (!ready) { ellipse(g, 0, 2, 15, 6, 'rgba(90,70,50,0.35)'); return; }
    ellipse(g, 0, -12, 21, 21, 'rgba(255,255,240,0.45)'); drawFind(g, b.item, 0, -12, 16);
  });
  if (!ready) return;
  const k = Math.max(0, wave(now / 380 + b.x)); box(g, x + 13, y - 28, 3 * k + 1, 3 * k + 1, '#fff');
}
export function drawLandmark(g, m, seen, now, pointed) {
  const sway = pointed ? wave(now / 70) * 1.5 : 0;
  const all = (g, x, y, s) => { ellipse(g, x + 2, y + 4, 24, 8, 'rgba(0,0,0,0.25)'); if (!paint(g, MARK_ART[m.kind], x + s, y + 7, 56, { foot: true })) drawMark(g, m.kind, x + s, y - 20, 27); };
  if (pointed) all(g, m.x, m.y, sway); else stamp(g, `mark:${m.kind}`, m.x, m.y, [-34, -54, 68, 70], (g) => all(g, 0, 0, 0));
  if (seen) return;
  stamp(g, 'mark!', m.x + 24, m.y - 44 + 3 * wave(now / 380), [-12, -12, 24, 24], (g) => { circle(g, 0, 0, 11, INK); circle(g, 0, 0, 9.5, '#ffe27a'); box(g, -1.5, -6, 3, 7, INK); box(g, -1.5, 3, 3, 3, INK); });
}
export { rng };
