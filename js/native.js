// Every native animation of a species, exactly as drawn: all directions, frames and times
// (mons/nNNN.bin, tools/pack_native.py). Loaded one species at a time, a sheet only when it
// is first shown. Used by the Animation Studio, and by the game for animations assigned by
// hand (anims.js). Frames are only ever copied: never bent, turned or moved.
import { MONS_URL } from './sprites.js';

export class NativeSet {
  // b: the file. Works without a page too (tests): only frame() needs one.
  constructor(b) {
    if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'TPN1') throw new Error('bad TPN1');
    const n = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n)));
    Object.assign(this, { dex: head.dex, shiny: head.shiny, ground: head.ground, idleH: head.idleH, list: head.anims });
    this.bytes = b.subarray(8 + n);
    this.anims = new Map(head.anims.map((a) => [a.name, a]));
    this.sheets = new Map();  // offset of the sheet -> { img | null, tints }
    this.has = (name) => this.anims.has(name);
    this.ticks = (name) => this.anims.get(name).ticks;
  }
  static async fetch(dex, shiny) {
    const file = (s) => `${MONS_URL}n${s ? 's' : ''}${String(dex).padStart(3, '0')}.bin`;
    let res = await fetch(file(shiny));
    if (!res.ok && shiny) res = await fetch(file(false));
    if (!res.ok) throw new Error(`no native sprites for ${dex}`);
    return new NativeSet(new Uint8Array(await res.arrayBuffer()));
  }
  png(name) { const a = this.anims.get(name); return this.bytes.subarray(a.at, a.at + a.len); }
  // the sheet's picture; null while it is being read
  sheet(name) {
    const a = this.anims.get(name);
    if (!a) return null;
    let s = this.sheets.get(a.at);
    if (!s) {
      s = { img: null, tints: new Map() };
      this.sheets.set(a.at, s);
      s.ready = createImageBitmap(new Blob([this.png(name)], { type: 'image/png' })).then((img) => { s.img = img; }, () => {});
    }
    return s.img ? s : null;
  }
  async load(name) { this.sheet(name); await this.sheets.get(this.anims.get(name).at).ready; }
  // the row for a way (0-7): a sheet with one direction has only that one
  row(name, dir) { const d = this.anims.get(name).dirs; return dir >= 0 && dir < d ? dir : 0; }
}

// Draws one frame with the Pokemon standing on (x, y), s screen px per sprite pixel.
// o: { tint: a colour for the whole shape (a flash) }. False while the sheet isn't there yet.
export function drawNative(g, set, name, dir, frame, x, y, s, o = {}) {
  const sh = set && set.sheet(name);
  if (!sh) return false;
  const a = set.anims.get(name), sx = frame * a.w, sy = set.row(name, dir) * a.h;
  let src = sh.img, u = sx, v = sy;
  if (o.tint) {
    const key = `${o.tint}:${sx}:${sy}`;
    if (!sh.tints.has(key)) {
      const c = document.createElement('canvas'); c.width = a.w; c.height = a.h;
      const q = c.getContext('2d'); q.drawImage(src, sx, sy, a.w, a.h, 0, 0, a.w, a.h);
      q.globalCompositeOperation = 'source-in'; q.fillStyle = o.tint; q.fillRect(0, 0, a.w, a.h);
      sh.tints.set(key, c);
    }
    src = sh.tints.get(key); u = v = 0;
  }
  g.drawImage(src, u, v, a.w, a.h, Math.round(x - (a.w * s) / 2), Math.round(y - (a.h / 2 + set.ground) * s), a.w * s, a.h * s);
  return true;
}
