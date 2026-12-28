// Loads the firmware's sprite files (tools/sdcard/mons) straight into canvases.
//  TPK2 pNNN.bin / psNNN.bin: multi-action PMD sprites (see tools/pack_pmd.py)
//  TPTH thumbs.bin: 40x40-ish Pokedex thumbnails (see tools/make_thumbs.py)
export const PMD_IDLE = 0, PMD_WALKL = 1, PMD_WALKR = 2, PMD_SLEEP = 3, PMD_EAT = 4, PMD_HURT = 5,
  PMD_ATTACK = 6, PMD_POSE = 7, PMD_HOP = 8, PMD_NOD = 9, PMD_BREATH = 10, PMD_SIT = 11,
  PMD_WALKD = 12, PMD_WALKU = 13,  // toward the camera / away (wNNN.bin)
  // eight directions (dNNN.bin, tools/pack_dirs.py): the diagonal walks, and standing every way
  PMD_WALKDR = 14, PMD_WALKUR = 15, PMD_WALKUL = 16, PMD_WALKDL = 17,
  PMD_IDLEDR = 18, PMD_IDLER = 19, PMD_IDLEUR = 20, PMD_IDLEU = 21, PMD_IDLEUL = 22, PMD_IDLEL = 23, PMD_IDLEDL = 24,
  // more native animations, facing the camera (xNNN.bin, tools/pack_extra.py)
  PMD_CHARGE = 25, PMD_ROTATE = 26, PMD_FAINT = 27, PMD_WAKE = 28, PMD_LAYING = 29, PMD_LOOKUP = 30,
  PMD_HOVER = 31, PMD_FLAP = 32, PMD_WITHDRAW = 33, PMD_REARUP = 34, PMD_TWIRL = 35, PMD_DANCE = 36, PMD_LICK = 37, PMD_TAILWHIP = 38, PMD_SHAKE = 39,
  PMD_NACTS = 40;

export const MONS_URL = 'mons/';
const INK_K = [0x1b, 0x1b, 0x25];

const rgb565 = (v) => [((v >> 11) & 31) * 255 / 31 | 0, ((v >> 5) & 63) * 255 / 63 | 0, (v & 31) * 255 / 31 | 0];

// indexed pixels -> canvas (normal) and lazily a silhouette version
function makeFrame(idx, off, w, h, pal) {
  const make = (sil) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const p = idx[off + i];
      if (p === 0xff) continue;
      const col = sil ? INK_K : pal[p] || INK_K;
      img.data[i * 4] = col[0]; img.data[i * 4 + 1] = col[1]; img.data[i * 4 + 2] = col[2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  };
  let normal = null, sil = null;
  return { get normal() { return normal || (normal = make(false)); }, get sil() { return sil || (sil = make(true)); } };
}

export class PmdMon {
  constructor() { this.loaded = false; this.acts = []; this.key = ''; }

  // prefix 'p' = habitat sprites (facing the camera), 'b' = battle sprites
  // (facing right; see tools/pack_battle.py). A missing battle file falls back
  // to the habitat one (m.facing tells which you got).
  static async fetch(dex, shiny, prefix = 'p') {
    const m = new PmdMon();
    const file = (sh) => `${prefix}${sh ? 's' : ''}${String(dex).padStart(3, '0')}.bin`;
    let name = file(shiny), res = await fetch(MONS_URL + name);
    if (!res.ok && shiny) res = await fetch(MONS_URL + (name = file(false)));
    if (!res.ok) return prefix === 'p' ? m : PmdMon.fetch(dex, shiny, 'p');
    m.parse(new Uint8Array(await res.arrayBuffer()));
    m.key = `${prefix}${dex}${shiny ? 's' : ''}`;
    m.facing = prefix === 'b' ? 'right' : 'front';
    // walking up and down comes in its own file (tools/pack_walk.py) and may arrive
    // later or not at all: until then the pet walks with the side sprites
    // so do the other directions (pack_dirs.py) and the extra animations (pack_extra.py)
    if (prefix === 'b') fetch(MONS_URL + name.replace('b', 'y')).then(async (r) => { if (r.ok) m.parse(new Uint8Array(await r.arrayBuffer())); }).catch(() => {});  // facing right: Charge, Faint
    if (prefix === 'p') for (const k of ['w', 'd', 'x']) fetch(MONS_URL + name.replace('p', k)).then(async (r) => { if (r.ok) m.parse(new Uint8Array(await r.arrayBuffer())); }).catch(() => {});
    return m;
  }

  parse(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'TPK2') throw new Error('bad TPK2');
    const nActs = b[4], palCount = dv.getUint16(5, true);
    const pal = [];
    for (let i = 0; i < palCount; i++) pal.push(rgb565(dv.getUint16(7 + i * 2, true)));
    let p = 7 + palCount * 2;
    for (let a = 0; a < nActs; a++) {
      const id = b[p], w = b[p + 1], h = b[p + 2], nf = b[p + 3];
      p += 4;
      const ms = [];
      for (let i = 0; i < nf; i++) ms.push(dv.getUint16(p + i * 2, true) || 100);
      p += nf * 2;
      // base = 1 + lowest opaque row across all frames (anchor by the feet);
      // rise[f] = how many pixels frame f's lowest pixel is above that (a hop in the air)
      let base = 0;
      const frames = [], low = [];
      for (let f = 0; f < nf; f++) {
        const off = p + f * w * h;
        let bottom = 0;
        for (let r = h - 1; r >= 0 && !bottom; r--) for (let c = 0; c < w; c++) if (b[off + r * w + c] !== 0xff) { bottom = r + 1; break; }
        low.push(bottom); base = Math.max(base, bottom);
        frames.push(typeof document === 'undefined' ? null : makeFrame(b, off, w, h, pal));
      }
      // mid (asleep): the middle of the body, [px right of the frame's middle, px above its feet]
      let mid;
      if (id === PMD_SLEEP) {
        let l = w, r = -1, t = h, u = -1;
        for (let i = 0; i < w * h * nf; i++) if (b[p + i] !== 0xff) { const c = i % w, y = Math.floor(i / w) % h; if (c < l) l = c; if (c > r) r = c; if (y < t) t = y; if (y > u) u = y; }
        if (r >= 0) mid = [(l + r + 1 - w) / 2, base - (t + u + 1) / 2];
      }
      p += w * h * nf;
      if (id < PMD_NACTS) this.acts[id] = { mid, w, h, frames, ms, base, rise: low.map((v) => (v ? base - v : 0)), total: ms.reduce((s, x) => s + x, 0) || 100 };
    }
    this.loaded = true;
  }

  has(a) { return this.loaded && !!this.acts[a]; }
}

export function frameAt(act, t, loop) {
  if (!loop && t >= act.total) return act.frames.length - 1;
  t %= act.total;
  let i = 0;
  for (let g = 0; g < act.frames.length && t >= act.ms[i]; g++) {
    t -= act.ms[i];
    i = (i + 1) % act.frames.length;
  }
  return i;
}

// The size a species is drawn at: from its idle sprite alone, so it is the same for every
// action (a jump or an attack has a bigger frame, but the Pokemon in it is not bigger).
export function pmdScale(m, maxS) {
  const idle = m.acts[PMD_IDLE];
  let s = idle && idle.h ? Math.floor(170 / idle.h) : 5;
  s = Math.max(2, Math.min(maxS, s));
  while (s > 2 && idle && idle.h * s > 250) s--;
  return s;
}
// the biggest it may be in the habitat, and in the pasture and on expeditions (far)
export function placeScale(idle, far) {
  if (!idle) return far ? 2 : 3;
  return far ? Math.max(1, Math.min(3, Math.round((2 * 76) / idle.h) / 2)) : Math.max(2, Math.min(4, Math.round(110 / idle.h)));
}
// drawPmdActM: draws an action anchored by its feet at (cx, groundY).
// o: { frame: this frame, held still · lift: 0..1, how much of the action's own height
// off the ground is shown (1 = as drawn, 0 = its lowest pixel stays on the ground) }
export function drawPmd(g, m, actId, cx, groundY, t, loop, sil, maxS, o) {
  if (!m || !m.loaded) return;
  const a = m.acts[actId] || m.acts[PMD_IDLE];
  if (!a) return;
  const s = (o && o.s) || pmdScale(m, maxS), f = o && o.frame !== undefined ? Math.min(a.frames.length - 1, o.frame) : frameAt(a, t, loop), fr = a.frames[f];
  const drop = o && o.lift !== undefined ? Math.round(a.rise[f] * (1 - o.lift)) : 0;
  const x0 = cx - (a.w * s) / 2, y0 = groundY - ((a.base || a.h) - drop) * s;
  g.drawImage(sil ? fr.sil : fr.normal, Math.round(x0), Math.round(y0), a.w * s, a.h * s);
}

// ---- thumbs.bin (TPTH) ----
export class Thumbs {
  constructor() { this.loaded = false; this.items = []; }
  async load() {
    const res = await fetch(MONS_URL + 'thumbs.bin');
    if (!res.ok) return;
    const b = new Uint8Array(await res.arrayBuffer());
    const dv = new DataView(b.buffer);
    const count = dv.getUint16(4, true);
    for (let i = 0; i < count; i++) {
      const off = dv.getUint32(6 + i * 4, true);
      if (!off || off >= b.length) continue;
      const w = b[off], h = b[off + 1], n = b[off + 2];
      const pal = [];
      for (let k = 0; k < n; k++) pal.push(rgb565(dv.getUint16(off + 3 + k * 2, true)));
      this.items[i + 1] = { w, h, ...makeFrame(b, off + 3 + n * 2, w, h, pal) };
    }
    this.loaded = true;
  }
  get(dex) { return this.items[dex]; }
}
