// The device's own js/native.js (pack.py puts it in the place of the game's): the same sprites from mons/aNNN.bin
// (nativepack.py), only the poses of a fight and the jump. Pictures are parts of the file: nothing is unpacked or copied.
import { MONS_URL } from './sprites.js';

export class NativeSet {
  constructor(b) {
    if (b[0] !== 84 || b[3] !== 50) throw new Error('bad TPN2');
    const n = b[4] | b[5] << 8 | b[6] << 16, head = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n)));
    Object.assign(this, { dex: head.dex, shiny: head.shiny, ground: head.ground, idleH: head.idleH, list: head.anims, f: head.f, pal: head.pal });
    this.bytes = b.subarray(8 + n); this.pics = []; this.sils = [];
    this.anims = new Map(head.anims.map((a) => [a.name, a]));
    this.has = (name) => this.anims.has(name);
    this.ticks = (name) => this.anims.get(name).ticks;
  }
  static async fetch(dex, shiny) {
    const file = (s) => `${MONS_URL}a${s ? 's' : ''}${String(dex).padStart(3, '0')}.bin`;
    let res = await fetch(file(shiny));
    if (!res.ok && shiny) res = await fetch(file(false));
    if (!res.ok) throw new Error(`no native sprites for ${dex}`);
    return new NativeSet(new Uint8Array(await res.arrayBuffer()));
  }
  sheet(name) { return this.anims.get(name) || null; }  // always there
  async load() {}
  row(name, dir) { const a = this.anims.get(name); return a.rows[dir] ? dir : a.rows[0] ? 0 : +Object.keys(a.rows)[0]; }
  pic(i, sil) { const f = this.f, all = sil ? this.sils : this.pics; return (all[i] ||= __frame(this.bytes, f[i * 5], f[i * 5 + 1], f[i * 5 + 2], this.pal, sil)); }
}

export function drawNative(g, set, name, dir, frame, x, y, s, o = {}) {
  const a = set && set.anims.get(name);
  if (!a) return false;
  const i = a.rows[set.row(name, dir)][frame], f = set.f;
  if (i >= 0) g.drawImage(set.pic(i, !!o.tint), Math.round(x - (a.w * s) / 2) + f[i * 5 + 3] * s, Math.round(y - (a.h / 2 + set.ground) * s) + f[i * 5 + 4] * s, f[i * 5 + 1] * s, f[i * 5 + 2] * s);
  return true;
}
