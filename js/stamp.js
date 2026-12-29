// A small thing that looks the same every time: drawn once, then only copied. On the device every shape costs time
// in every frame (DESIGN.md §20c). box: [left, top, w, h] around its (0, 0); fn(g) draws it there; key: all it depends on
import { onArt } from './paint.js';
const stamps = new Map(), STAMPS = 60; let k = 1;
export function sharpness(n) { if (n !== k) stamps.clear(); k = n; }  // as sharp as the screen (gfx.js)
export const forget = () => stamps.clear(); onArt(forget);  // the painted pictures have come
export function stamp(to, key, x, y, box, fn) {
  let c = stamps.get(key);
  if (!c) {
    while (stamps.size >= STAMPS) stamps.delete(stamps.keys().next().value);
    c = document.createElement('canvas'); c.width = box[2] * k; c.height = box[3] * k;
    const g = c.getContext('2d'); g.scale(k, k); g.translate(-box[0], -box[1]); fn(g); stamps.set(key, c);
  }
  to.drawImage(c, Math.round(x) + box[0], Math.round(y) + box[1], box[2], box[3]);
}
// the same, drawn piece by piece: for something shown bigger than it stands in a place
export const plain = (to, key, x, y, box, fn) => { to.save(); to.translate(x, y); fn(to); to.restore(); };

// glints, butterflies, things that bob: small and many. A sine and a new colour text each cost the device as much
// as drawing the thing, so both come from tables. a: 0..1, how strong
const SIN = Float32Array.from({ length: 2048 }, (_, i) => Math.sin((i / 2048) * Math.PI * 2)), fades = {};
export const wave = (a) => SIN[Math.floor(a * 325.9493) & 2047];
export const wave2 = (a) => SIN[(Math.floor(a * 325.9493) + 512) & 2047];  // the cosine
export const fade = (rgb, a) => (fades[rgb] ??= Array.from({ length: 33 }, (_, i) => `rgba(${rgb},${i / 32})`))[a > 0 ? Math.min(32, Math.round(a * 32)) : 0];
// they need no more than this many moves a second; what walks is always smooth. 0: every frame (pack.py: the device)
const STEP_MS = 0;
export const calm = (now) => (STEP_MS ? now - (now % STEP_MS) : now);
