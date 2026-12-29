// The board's own js/trainerpic.js (pack.py): the trainers as pictures, 64 x 64, from the flash drive (nativepack.py puts
// them there if the folder with them exists; it is not part of this repository).
import { g } from './gfx.js';

const kept = new __Lru(), none = new Set(), dev = globalThis.__dev;
// the middle of each head
const HEAD = { BRAXTON: [32, 12], CLYDE: [23, 12], DALE: [38, 11], EVELYN: [34, 21], FLINT: [32, 9], FLORA: [33, 13], HOPE: [31, 24], HUEY: [33, 9], IRWIN: [34, 12], ISABEL: [35, 16], JANICE: [36, 14], JOEY: [33, 21], KAI1: [33, 16], KAI2: [34, 14], KAI3: [32, 14], KOGA: [27, 21], KOICHI: [27, 16], LANCE: [30, 14], LORELEI: [33, 11], LUKAS: [21, 11], MARCOS: [35, 11], MARINA: [35, 13], RICK: [32, 21], ROBIN: [30, 12], SAFFRON: [33, 14], TED: [33, 13], VOLTA: [35, 11] };
const idOf = (t) => { const s = t.name.split(' ').pop(); return s !== 'KAI' ? s : t.kind === 'cup' || t.n > 24 ? 'KAI3' : t.n > 12 ? 'KAI2' : 'KAI1'; };  // the rival grows up
function pic(t) {
  const id = idOf(t); let c = kept.get(id); if (c || none.has(id)) return c;
  if (!HEAD[id] || !dev.size('mons/at' + id)) { none.add(id); return null; }
  if (dev.room() < 300) return null; const _c = dev.picture('mons/at' + id); if (!_c) { none.add(id); return null; }
  c = { width: 64, height: 64, _c }; kept.set(id, c); return c;
}
export const hasTrainer = (t) => !!pic(t);
export function stand(t, x, foot, z) {
  const c = pic(t); if (!c) return false; const s = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, 64, 64, Math.round(x - 32 * z), Math.round(foot - 63 * z), 64 * z, 64 * z); g.imageSmoothingEnabled = s; return true;
}
export function bust(t, x, y, r, z, bg, locked) {
  const id = idOf(t), key = `${id}:${r}:${z}:${bg}:${!!locked}`, d = Math.ceil(r * 2 + 4); let o = kept.get(key);
  if (!o) {
    const c = pic(t); if (!c || dev.room() < 300) return false; const [hx, hy] = HEAD[id], m = d / 2, face = document.createElement('canvas'); face.width = face.height = d;
    const f = face.getContext('2d'); f.imageSmoothingEnabled = false; f.drawImage(c, 0, 0, 64, 64, Math.round(m - hx * z), Math.round(m - (hy + 2) * z), 64 * z, 64 * z);
    if (locked) { f.globalCompositeOperation = 'source-atop'; f.fillStyle = '#1b1b25'; f.fillRect(0, 0, d, d); }
    o = document.createElement('canvas'); o.width = o.height = d; const q = o.getContext('2d'); q.save(); q.beginPath(); q.arc(m, m, r, 0, 7); q.fillStyle = locked ? '#8b8794' : bg; q.fill(); q.clip(); q.drawImage(face, 0, 0); q.restore();
    q.beginPath(); q.arc(m, m, r, 0, 7); q.lineWidth = 3; q.strokeStyle = '#fff'; q.stroke(); kept.set(key, o);
  }
  g.drawImage(o, Math.round(x - d / 2), Math.round(y - d / 2)); return true;
}
