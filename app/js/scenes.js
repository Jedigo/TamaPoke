// Top-down world scenes, drawn procedurally (no image assets) into a cached
// 466x466 canvas, plus a cheap animated overlay per scene. Each scene also
// lists obstacle circles [x, y, r] that pets won't walk through.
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
  g.fillStyle = c;
  g.fillRect(x, y, 2, 5); g.fillRect(x - 3, y + 1, 2, 4); g.fillRect(x + 3, y + 1, 2, 4);
}
export function flower(g, x, y, petal) {
  g.fillStyle = petal;
  g.fillRect(x - 2, y, 2, 2); g.fillRect(x + 2, y, 2, 2); g.fillRect(x, y - 2, 2, 2); g.fillRect(x, y + 2, 2, 2);
  g.fillStyle = '#ffe58a'; g.fillRect(x, y, 2, 2);
}
export function tree(g, x, y, r, dark, mid, light) {  // round canopy seen from above
  ellipse(g, x + r * 0.25, y + r * 0.35, r * 1.05, r * 0.95, 'rgba(0,0,0,0.22)');
  circle(g, x, y, r, dark);
  circle(g, x - r * 0.12, y - r * 0.12, r * 0.78, mid);
  circle(g, x - r * 0.3, y - r * 0.32, r * 0.38, light);
}
export function bush(g, x, y, r, dark, mid) {
  ellipse(g, x + 2, y + 4, r * 1.1, r * 0.8, 'rgba(0,0,0,0.18)');
  circle(g, x - r * 0.4, y, r * 0.7, dark); circle(g, x + r * 0.4, y, r * 0.7, dark); circle(g, x, y - r * 0.3, r * 0.75, mid);
}
export function rock(g, x, y, r, c = '#9aa0a8') {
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
export function pond(g, x, y, r, rr, water = '#5aa6d6', deep = '#3f86bd', shore = '#b9d98a') {
  const s1 = rr(), s2 = rr();
  let k = rng(Math.floor(s1 * 1e9)); blob(g, x, y, r + 7, shore, k);
  k = rng(Math.floor(s1 * 1e9)); blob(g, x, y, r, water, k);
  k = rng(Math.floor(s2 * 1e9)); blob(g, x + 3, y + 3, r * 0.55, deep, k, 5);
}
export function pine(g, x, y, r) {  // conifer from above: layered stars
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
}
function palm(g, x, y, r) {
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

// ---- scenes ----
export const SCENES = [
  {
    name: 'Meadow', biome: 0,
    obstacles: [[330, 300, 46], [95, 170, 30], [350, 120, 34], [120, 350, 24]],
    draw(g, r) {
      g.fillStyle = '#7cc46a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#73bb61', '#86cd73', '#6fb35e'], 4);
      path(g, [[-20, 200], [120, 230], [230, 210], [330, 240], [490, 215]], 34, '#d8c08a', '#c4a870');
      pond(g, 330, 300, 42, r);
      ellipse(g, 318, 292, 8, 6, '#4f9a5a'); ellipse(g, 345, 312, 6, 5, '#4f9a5a');
      for (let i = 0; i < 60; i++) tuft(g, 30 + r() * 400, 30 + r() * 400, '#5ea24f');
      const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff'];
      for (let i = 0; i < 26; i++) { const cx = 40 + r() * 380, cy = 40 + r() * 380; for (let k = 0; k < 4; k++) flower(g, cx + r() * 18, cy + r() * 14, pet[i % 4]); }
      tree(g, 95, 170, 30, '#3f8a46', '#4fa155', '#6cbd6a');
      tree(g, 350, 120, 34, '#3f8a46', '#4fa155', '#6cbd6a');
      bush(g, 120, 350, 22, '#4a944d', '#5cab5c');
      rock(g, 190, 120, 10); rock(g, 260, 380, 8);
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
    obstacles: [[60, 60, 175], [330, 340, 26], [380, 270, 22]],
    draw(g, r) {
      g.fillStyle = '#ecd9a4'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#e3cd94', '#f3e2b4', '#dcc286'], 3);
      g.fillStyle = '#4fa3d6'; g.beginPath(); g.arc(60, 60, 205, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7cc4ea'; g.beginPath(); g.arc(60, 60, 190, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4f93c4'; g.beginPath(); g.arc(60, 60, 140, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2, d = 215 + r() * 160; const x = 60 + Math.cos(a) * d, y = 60 + Math.sin(a) * d; ellipse(g, x, y, 4, 3, ['#ffb3a0', '#fff', '#f8d990'][i % 3]); }
      palm(g, 330, 340, 30); palm(g, 380, 270, 24);
      // beach towel + ball
      g.fillStyle = '#e8503a'; g.fillRect(250, 380, 40, 60);
      g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) g.fillRect(250, 386 + k * 15, 40, 6);
      circle(g, 190, 330, 8, '#fff'); circle(g, 190, 330, 8, 'rgba(232,80,58,0.0)');
      g.fillStyle = '#e8503a'; g.beginPath(); g.arc(190, 330, 8, 0, Math.PI); g.fill();
    },
    anim(g, t) {  // foam line breathing on the shore
      const d = 207 + Math.sin(t / 700) * 5;
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
      g.beginPath(); g.arc(60, 60, d, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
      g.beginPath(); g.arc(60, 60, d - 14 + Math.sin(t / 500) * 3, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = 0.3 + i * 0.22, dd = 100 + ((t / 30 + i * 40) % 80);
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(60 + Math.cos(a) * dd, 60 + Math.sin(a) * dd, 10, 2);
      }
    },
  },
  {
    name: 'Forest', biome: 2,
    obstacles: [[70, 120, 50], [380, 110, 52], [60, 330, 48], [395, 340, 50], [233, 40, 50], [233, 440, 40], [300, 230, 14]],
    draw(g, r) {
      g.fillStyle = '#5a9a5a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#528f52', '#63a763', '#4c854c', '#6f8f4a'], 4);
      circle(g, CX, CY, 130, 'rgba(255,240,160,0.12)');  // sunlit clearing
      for (let i = 0; i < 40; i++) tuft(g, 120 + r() * 230, 120 + r() * 230, '#4c854c');
      for (let i = 0; i < 8; i++) { const x = 150 + r() * 170, y = 150 + r() * 170; circle(g, x, y, 4, '#e8503a'); g.fillStyle = '#fff'; g.fillRect(x - 1, y - 2, 2, 2); }
      g.save(); g.translate(300, 230); g.rotate(0.5); g.fillStyle = '#8a6a3a'; g.fillRect(-26, -9, 52, 18); g.fillStyle = '#b08a55'; circle(g, 26, 0, 9, '#c9a56a'); g.restore();
      for (const [x, y, rr] of [[70, 120, 52], [380, 110, 54], [60, 330, 50], [395, 340, 52], [233, 30, 56], [233, 450, 46], [150, 40, 40], [320, 30, 40], [20, 230, 46], [450, 230, 46], [140, 440, 40], [330, 450, 40]])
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
    obstacles: [[320, 160, 52], [100, 130, 30], [380, 330, 30], [90, 330, 28], [233, 60, 26]],
    draw(g, r) {
      g.fillStyle = '#eef4fa'; g.fillRect(0, 0, W, W);
      speckle(g, r, 700, ['#dfe9f3', '#f8fbff', '#d6e2ee'], 4);
      blob(g, 320, 160, 52, '#bfdcef', r); blob(g, 320, 160, 40, '#a9d0ea', r, 5);
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(295, 150); g.lineTo(330, 140); g.moveTo(305, 175); g.lineTo(345, 168); g.stroke();
      for (const [x, y, rr] of [[100, 130, 30], [380, 330, 30], [90, 330, 28], [233, 60, 26], [420, 200, 22], [40, 230, 22]]) {
        pine(g, x, y, rr);
        circle(g, x - rr * 0.2, y - rr * 0.25, rr * 0.25, 'rgba(255,255,255,0.8)');
      }
      for (let i = 0; i < 12; i++) { g.fillStyle = '#d0dcea'; g.fillRect(150 + i * 14, 300 + Math.sin(i) * 10, 4, 6); }  // footprints
      // snowman from above
      circle(g, 190, 230, 18, '#fff'); circle(g, 190, 230, 18, 'rgba(0,0,0,0)'); circle(g, 194, 226, 11, '#f8fbff');
      g.fillStyle = '#f08a3a'; g.fillRect(200, 225, 8, 3);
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
    obstacles: [[400, 80, 80], [80, 400, 46], [370, 380, 26], [90, 120, 30]],
    draw(g, r) {
      g.fillStyle = '#5a4640'; g.fillRect(0, 0, W, W);
      speckle(g, r, 1000, ['#4f3d38', '#66514a', '#3f312d', '#6e5a50'], 4);
      path(g, [[490, 120], [400, 80], [300, 40], [240, -20]], 26, '#ff8a2a', '#c2410c');
      circle(g, 400, 80, 70, '#3a2c28'); circle(g, 400, 80, 48, '#c2410c'); circle(g, 400, 80, 36, '#ff8a2a'); circle(g, 395, 75, 18, '#ffd166');
      blob(g, 80, 400, 46, '#3f312d', r);
      rock(g, 370, 380, 22, '#6a5a55'); rock(g, 90, 120, 26, '#6a5a55'); rock(g, 260, 380, 12, '#6a5a55'); rock(g, 140, 220, 10, '#6a5a55');
      for (let i = 0; i < 20; i++) { g.fillStyle = '#c96a3a'; g.fillRect(120 + r() * 240, 140 + r() * 240, 3, 3); }
    },
    anim(g, t) {
      const pulse = 0.25 + 0.15 * Math.sin(t / 400);
      circle(g, 400, 80, 90, `rgba(255,140,50,${pulse * 0.4})`);
      for (let i = 0; i < 14; i++) {
        const life = ((t / 18 + i * 70) % 260), x = 400 + Math.sin(i * 7) * 40 - life * 0.6 * Math.sin(i), y = 80 + life * 0.9;
        g.fillStyle = `rgba(255,${150 + (i % 3) * 40},60,${1 - life / 260})`; g.fillRect(x, y, 3, 3);
      }
    },
  },
  {
    name: 'Oasis', biome: 4,
    obstacles: [[240, 230, 60], [175, 175, 24], [310, 290, 24], [90, 120, 18], [380, 360, 18], [360, 120, 16]],
    draw(g, r) {
      g.fillStyle = '#e6c27a'; g.fillRect(0, 0, W, W);
      g.strokeStyle = 'rgba(190,140,70,0.35)'; g.lineWidth = 3;
      for (let i = 0; i < 18; i++) { g.beginPath(); const y = i * 28 + 10; g.moveTo(-10, y); for (let x = 0; x <= W + 20; x += 40) g.quadraticCurveTo(x + 20, y + 8 * Math.sin(i + x), x + 40, y); g.stroke(); }
      circle(g, 240, 230, 92, '#a8c46a'); speckle(g, r, 200, ['#97b55a', '#b6d17a'], 3, (x, y) => (x - 240) ** 2 + (y - 230) ** 2 < 85 ** 2);
      pond(g, 240, 230, 52, r, '#4fb0c8', '#3a8fae', '#cfe08a');
      palm(g, 175, 175, 30); palm(g, 310, 290, 30); palm(g, 300, 160, 22);
      cactus(g, 90, 120, 16); cactus(g, 380, 360, 16); cactus(g, 360, 120, 14); cactus(g, 100, 370, 12);
      rock(g, 140, 300, 9, '#c8a46a'); rock(g, 400, 230, 11, '#c8a46a');
    },
    anim(g, t) {
      for (let i = 0; i < 5; i++) {  // water sparkle
        const a = t / 1500 + i * 1.3, x = 240 + Math.cos(a) * 30, y = 230 + Math.sin(a * 1.3) * 22;
        g.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(t / 200 + i)})`; g.fillRect(x, y, 4, 2);
      }
    },
  },
  {
    name: 'Garden', biome: 0,
    obstacles: [[CX, CY, 44], [110, 110, 34], [356, 110, 34], [110, 356, 34], [356, 356, 34]],
    draw(g, r) {
      g.fillStyle = '#86c46e'; g.fillRect(0, 0, W, W);
      speckle(g, r, 600, ['#7cbb64', '#92cf7a'], 4);
      // stone cross paths
      g.fillStyle = '#d9d2c3'; g.fillRect(0, CY - 26, W, 52); g.fillRect(CX - 26, 0, 52, W);
      g.strokeStyle = '#bdb5a4'; g.lineWidth = 2;
      for (let x = 0; x < W; x += 26) { g.strokeRect(x, CY - 26, 26, 26); g.strokeRect(x + 13, CY, 26, 26); }
      for (let y = 0; y < W; y += 26) { g.strokeRect(CX - 26, y, 26, 26); g.strokeRect(CX, y + 13, 26, 26); }
      // flower beds
      const beds = [[110, 110], [356, 110], [110, 356], [356, 356]], cols = ['#ff8fb0', '#ffd45e', '#b48cff', '#ff7a5c'];
      beds.forEach(([x, y], i) => {
        circle(g, x, y, 38, '#8a6a4a'); circle(g, x, y, 34, '#6e5238');
        const k = rng(i * 99 + 7); for (let j = 0; j < 30; j++) { const a = k() * Math.PI * 2, d = k() * 28; flower(g, x + Math.cos(a) * d, y + Math.sin(a) * d, cols[i]); }
      });
      // fountain
      circle(g, CX, CY, 48, '#bdb5a4'); circle(g, CX, CY, 40, '#7cc4ea'); circle(g, CX, CY, 12, '#d9d2c3');
    },
    anim(g, t) {
      for (let k = 0; k < 3; k++) {
        const rr = 14 + ((t / 40 + k * 9) % 26);
        g.strokeStyle = `rgba(255,255,255,${0.7 - rr / 45})`; g.lineWidth = 2; g.beginPath(); g.arc(CX, CY, rr, 0, Math.PI * 2); g.stroke();
      }
    },
  },
  {
    name: 'Autumn', biome: 2,
    obstacles: [[100, 120, 44], [360, 110, 46], [370, 360, 40], [110, 350, 26]],
    draw(g, r) {
      g.fillStyle = '#b8a35a'; g.fillRect(0, 0, W, W);
      speckle(g, r, 900, ['#c9a24f', '#a9944f', '#d98b3a', '#c2683a', '#e0b85a'], 5);
      path(g, [[CX, -20], [200, 120], [260, 240], [210, 360], [240, 490]], 30, '#a88a62', '#8f7350');
      tree(g, 100, 120, 44, '#b4532a', '#d9772f', '#f0a347');
      tree(g, 360, 110, 46, '#9a3f2a', '#c95a2f', '#e98a4a');
      tree(g, 370, 360, 40, '#b88a2a', '#dcae3a', '#f3d06a');
      // bench
      g.fillStyle = '#7a5a3a'; g.fillRect(90, 330, 50, 34); g.fillStyle = '#9a7a52'; for (let k = 0; k < 4; k++) g.fillRect(90, 332 + k * 8, 50, 5);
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
export const FEEDER = { x: 122, y: 196, w: 62, h: 26 };
const POND = { x: 346, y: 142, r: 46 };
export const PASTURE_SPOTS = { feeder: [[92, 244], [152, 242], [176, 190]], pond: [[284, 128], [294, 184], [348, 212]] };
const PASTURE_SCENE = {
  name: 'Pasture',
  top: 124, bottom: 372,  // not behind the clock and the fence, nor under the buttons
  obstacles: [[POND.x, POND.y, 48], [FEEDER.x, FEEDER.y, 26]],
  draw(g, r) {
    g.fillStyle = '#8ccb72'; g.fillRect(0, 0, W, W);
    speckle(g, r, 900, ['#82c168', '#97d57e', '#7dbb63'], 4);
    for (const [x, y, rx, ry] of [[160, 330, 120, 60], [300, 290, 110, 70], [200, 130, 90, 45]]) ellipse(g, x, y, rx, ry, 'rgba(255,250,190,0.13)');
    path(g, [[-20, 300], [90, 262], [150, 250], [250, 232], [300, 190]], 20, '#d3c08c', '#bfa871');
    // rail fence along the far side, trees behind it
    for (const [x, y, rr] of [[70, 84, 34], [120, 46, 32], [180, 20, 34], [250, 10, 34], [320, 22, 32], [392, 58, 32], [20, 150, 32], [448, 120, 30]]) tree(g, x, y, rr, '#3f8a46', '#4fa155', '#6cbd6a');
    const posts = []; for (let a = 200; a <= 340; a += 11) posts.push([CX + Math.cos((a * Math.PI) / 180) * 190, CY + Math.sin((a * Math.PI) / 180) * 190]);
    for (const off of [-7, 0]) { g.strokeStyle = '#a5794a'; g.lineWidth = 4; g.beginPath(); posts.forEach(([x, y], i) => (i ? g.lineTo(x, y + off) : g.moveTo(x, y + off))); g.stroke(); }
    for (const [x, y] of posts) { g.fillStyle = '#7d5833'; g.fillRect(x - 3, y - 12, 6, 17); g.fillStyle = '#b98c5a'; g.fillRect(x - 3, y - 12, 6, 3); }
    pond(g, POND.x, POND.y, POND.r - 8, r);
    ellipse(g, 366, 122, 8, 6, '#4f9a5a'); ellipse(g, 330, 160, 6, 5, '#4f9a5a');
    for (const [x, y] of [[392, 176], [398, 160], [304, 106]]) rock(g, x, y, 8);
    for (let i = 0; i < 70; i++) tuft(g, 30 + r() * 400, 60 + r() * 380, '#69ad55');
    const pet = ['#ff8fb0', '#fff', '#ffd45e', '#b48cff'];
    for (let i = 0; i < 18; i++) { const cx = 40 + r() * 380, cy = 240 + r() * 190; for (let k = 0; k < 3; k++) flower(g, cx + r() * 18, cy + r() * 14, pet[i % 4]); }
    bush(g, 404, 330, 18, '#4a944d', '#5cab5c'); bush(g, 62, 340, 16, '#4a944d', '#5cab5c');
    ellipse(g, FEEDER.x, FEEDER.y + 12, 42, 14, '#c9b27c');  // worn ground around the feeder
  },
  anim(g, t) {
    for (let i = 0; i < 4; i++) {  // sparkles on the water
      const a = t / 1600 + i * 1.6;
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(t / 220 + i)})`; g.fillRect(POND.x + Math.cos(a) * 22, POND.y + Math.sin(a * 1.3) * 16, 4, 2);
    }
    for (let i = 0; i < 2; i++) {
      const x = 220 + Math.sin(t / 2300 + i * 2) * 140, y = 300 + Math.sin(t / 1800 + i * 3) * 80, f = Math.sin(t / 90 + i) > 0 ? 4 : 2;
      g.fillStyle = ['#fff6a8', '#ffb3d1'][i]; g.fillRect(x - f, y, f, 3); g.fillRect(x + 1, y, f, 3);
    }
  },
};
// a wooden trough; the heap of berries shows how much is left (share 0..1)
export function drawFeeder(g, share) {
  const { x, y, w, h } = FEEDER, l = x - w / 2, t = y - h / 2;
  ellipse(g, x + 2, y + h / 2, w / 2 + 2, 7, 'rgba(0,0,0,0.22)');
  g.fillStyle = '#6b4a2a'; g.fillRect(l + 5, y, 5, h / 2 + 5); g.fillRect(l + w - 10, y, 5, h / 2 + 5);
  g.fillStyle = '#4a3320'; g.fillRect(l, t, w, h - 6);
  const cols = ['#e8503a', '#4f93c4', '#58b868', '#e8503a', '#f2c14e'], n = Math.ceil(share * 24);
  for (let i = 0; i < n; i++) {  // fills in three rows, bottom to top
    const row = Math.floor(i / 9), k = i % 9;
    circle(g, l + 7 + k * 6 + row * 3, t + 13 - row * 6, 4.5, 'rgba(0,0,0,0.25)'); circle(g, l + 7 + k * 6 + row * 3, t + 12 - row * 6, 4, cols[(i * 7) % 5]);
  }
  g.fillStyle = '#a5794a'; g.fillRect(l - 3, y - 1, w + 6, 10); g.fillStyle = '#c39a66'; g.fillRect(l - 3, y - 1, w + 6, 3);
  g.fillStyle = '#7d5833'; g.fillRect(l - 4, t + 2, 5, h - 4); g.fillRect(l + w - 1, t + 2, 5, h - 4);
}

export const PASTURE = SCENES.length;  // its number in the functions below
const ALL = [...SCENES, PASTURE_SCENE];
export const sceneAnim = (idx, g, t) => ALL[idx].anim(g, t);

const cache = new Map();
export function sceneCanvas(idx) {
  if (cache.has(idx)) return cache.get(idx);
  const c = document.createElement('canvas');
  c.width = c.height = W;
  const g = c.getContext('2d');
  ALL[idx].draw(g, rng(idx * 7919 + 13));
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
const YARD_ANCHORS = [[230, 180], [102, 306], [204, 330], [306, 318], [390, 252]];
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
export function randomSpot(sceneIdx, rand = Math.random) {
  for (let i = 0; i < 200; i++) {
    const x = 50 + rand() * 366, y = 70 + rand() * 330;
    if (walkable(sceneIdx, x, y)) return [x, y];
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
