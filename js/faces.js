// Emotion portraits (PMD SpriteCollab, packed by tools/pack_portraits.py as TPF1):
// 40x40 pixels, one file per species, mons/fNNN.bin and mons/fsNNN.bin (shiny).
// Not every species has every emotion: resolveFace() says which portrait to show
// instead. Nothing here draws a portrait that upstream doesn't have, and a species
// never borrows another one's face.
import { FACE_MASK, FACE_MASK_SHINY } from './facedata.js';

export const FACES = ['Normal', 'Happy', 'Pain', 'Angry', 'Worried', 'Sad', 'Crying', 'Shouting', 'Teary-Eyed',
  'Determined', 'Joyous', 'Inspired', 'Surprised', 'Dizzy', 'Sigh', 'Stunned'];
export const FACE_PX = 40;
const ID = Object.fromEntries(FACES.map((n, i) => [n, i]));

// When the wanted emotion is missing: the nearest in meaning, in this order. Each list
// stays on the same side (pleased / troubled / cross / hurt), so a fallback never says
// the opposite. After that: the Normal face, and the symbol has to carry the meaning.
export const FACE_ALT = {
  Happy: ['Joyous', 'Inspired'],
  Joyous: ['Happy', 'Inspired'],
  Inspired: ['Joyous', 'Happy', 'Surprised'],
  Surprised: ['Stunned', 'Shouting', 'Inspired'],
  Worried: ['Sad', 'Sigh', 'Teary-Eyed'],
  Sad: ['Worried', 'Teary-Eyed', 'Sigh', 'Crying'],
  Sigh: ['Worried', 'Sad'],
  Crying: ['Teary-Eyed', 'Sad', 'Worried'],
  'Teary-Eyed': ['Sad', 'Crying', 'Worried'],
  Angry: ['Determined', 'Shouting'],
  Determined: ['Angry'],
  Shouting: ['Angry', 'Surprised'],
  Pain: ['Dizzy', 'Stunned'],
  Dizzy: ['Stunned', 'Pain'],
  Stunned: ['Dizzy', 'Surprised', 'Pain'],
};

// which emotions a species has. A shiny one keeps its own colours: it uses the shiny
// set whenever there is one (every species has at least a shiny Normal).
export function faceMask(dex, shiny) { return (shiny && FACE_MASK_SHINY[dex]) || FACE_MASK[dex] || 0; }
export const usesShinyFaces = (dex, shiny) => !!(shiny && FACE_MASK_SHINY[dex]);
export const hasFace = (dex, shiny, name) => !!((faceMask(dex, shiny) >> ID[name]) & 1);

// The portrait to show for a wanted emotion:
//   { face: 'Joyous', how: 'exact' | 'alt' | 'normal' }   or   { face: null, how: 'none' }
// 'normal' and 'none' mean: the symbol must be shown, it is all that tells what is meant.
export function resolveFace(dex, shiny, want, mask = faceMask(dex, shiny)) {
  const has = (n) => !!((mask >> ID[n]) & 1);
  if (ID[want] === undefined) throw new Error(`no such emotion: ${want}`);
  if (has(want)) return { face: want, how: 'exact' };
  for (const n of FACE_ALT[want] || []) if (has(n)) return { face: n, how: 'alt' };
  if (has('Normal')) return { face: 'Normal', how: 'normal' };
  return { face: null, how: 'none' };
}

// ---- the file: bytes -> { w, h, faces: { Normal: { pal, idx }, ... } }  (no canvas: tests read it too)
export function parseFaces(b) {
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'TPF1') throw new Error('bad TPF1');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), w = b[4], h = b[5], n = b[6], faces = {};
  for (let i = 0; i < n; i++) {
    const p = 7 + i * 6, id = b[p], nCol = b[p + 1], off = dv.getUint32(p + 2, true);
    const pal = b.subarray(off, off + nCol * 3), idx = new Uint8Array(w * h), d = off + nCol * 3;
    if (nCol <= 16) for (let k = 0; k < w * h; k += 2) { idx[k] = b[d + k / 2] >> 4; idx[k + 1] = b[d + k / 2] & 15; }
    else idx.set(b.subarray(d, d + w * h));
    if (FACES[id]) faces[FACES[id]] = { pal, idx };
  }
  return { w, h, faces };
}

// ---- in the page: one species' portraits as little canvases, made when first drawn
export class FaceSet {
  constructor() { this.loaded = false; this.failed = false; this.set = null; this.canvases = {}; }
  static async fetch(dex, shiny, url = 'mons/') {
    const fs = new FaceSet(), name = `f${usesShinyFaces(dex, shiny) ? 's' : ''}${String(dex).padStart(3, '0')}.bin`;
    try {
      const res = await fetch(url + name);
      if (!res.ok) throw new Error(String(res.status));
      fs.set = parseFaces(new Uint8Array(await res.arrayBuffer()));
      fs.loaded = true;
    } catch { fs.failed = true; }  // offline and never seen: the symbol alone is shown
    return fs;
  }
  has(name) { return this.loaded && !!this.set.faces[name]; }
  canvas(name) {
    if (!this.has(name)) return null;
    if (this.canvases[name]) return this.canvases[name];
    const { w, h, faces } = this.set, { pal, idx } = faces[name], c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d'), img = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const k = idx[i] * 3;
      img.data[i * 4] = pal[k]; img.data[i * 4 + 1] = pal[k + 1]; img.data[i * 4 + 2] = pal[k + 2]; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return (this.canvases[name] = c);
  }
}
