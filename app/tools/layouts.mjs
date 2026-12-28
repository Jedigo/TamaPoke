// Finds layouts for expedition areas (js/regions.js LAYOUTS): everything well apart for small fingers,
// walkable and reachable. node tools/layouts.mjs <how many> prints them; the ones in use were chosen from these.
import '../test/env.mjs';
import { AREAS, fieldOf } from '../js/areas.js';
import { route } from '../js/yardlife.js';
const want = +(process.argv[2] || 8), out = []; let seed = 7;
const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const spot = (r0, r1) => { const a = R() * Math.PI * 2, d = r0 + Math.sqrt(R()) * (r1 - r0); return [Math.round(233 + Math.cos(a) * d), Math.round(233 + Math.sin(a) * d)]; };
const far = (p, l, d) => l.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= d);
const end = Date.now() + 40000;
while (out.length < want && Date.now() < end) {
  const ob = []; for (let i = 0; i < 60 && ob.length < 4; i++) { const p = spot(20, 150), r = [30, 26, 20, 15][ob.length]; if (p[1] > 140 && p[1] < 330 && far(p, ob, 92)) ob.push([...p, r]); }
  const used = [], ok = (p, d, top = 124, bottom = 334) => p[1] >= top && p[1] <= bottom && far(p, used, d) && ob.every((o) => Math.hypot(p[0] - o[0], p[1] - o[1]) > o[2] + 30) && Math.hypot(p[0] - 233, p[1] + 24 - 233) < 176;
  const put = (n, d, r0, r1, top, bottom) => { const l = []; for (let i = 0; i < 400 && l.length < n; i++) { const p = spot(r0, r1); if (ok(p, d, top, bottom)) { used.push(p); l.push(p); } } return l; };
  const p = put(3, 100, 145, 172, 124, 330), m = put(1, 74, 60, 140)[0], t = put(1, 70, 60, 150)[0], b = put(3, 66, 40, 150), g = put(5, 46, 20, 150), spawn = [233, 300 + Math.floor(R() * 5) * 10];
  if (ob.length < 4 || p.length < 3 || !m || !t || b.length < 3 || g.length < 5) continue;
  AREAS._ = { top: 104, bottom: 378, spawn, obstacles: ob, paths: [], bushes: [], grass: g };
  const f = fieldOf('_'); if (!f.walkable(...spawn)) continue;
  const at = { x: spawn[0], y: spawn[1] };
  if (![...p, m, t, ...b].every((q) => f.walkable(q[0], q[1] + 24) && route(at, [q[0], q[1] + 24], f)) || !g.every((q) => f.walkable(q[0], q[1] + 12) && route(at, [q[0], q[1] + 12], f))) continue;
  out.push({ spawn, ob, b, t, m, g, p });
}
for (const l of out) console.info('  ' + JSON.stringify(l).replace(/"(\w+)":/g, '$1: ').replace(/,(?=[a-z])/g, ', ') + ',');
