// The same run on a computer: qjs --std host.js  (to see that it works before flashing)
const count = {}; globalThis.__count = count;
const names = 'save restore beginPath closePath moveTo lineTo quadraticCurveTo bezierCurveTo arc ellipse rect roundRect fill stroke clip fillRect strokeRect clearRect drawImage fillText strokeText translate rotate scale setTransform setLineDash putImageData'.split(' ');
class Ctx { measureText(s) { return { width: String(s).length * 8 }; } createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
  createLinearGradient() { return { addColorStop() {} }; } createRadialGradient() { return { addColorStop() {} }; } }
for (const n of names) Ctx.prototype[n] = function () { count[n] = (count[n] || 0) + 1; };
const mem = {}, APP = scriptArgs[1], DEV = scriptArgs[2];
globalThis.__dev = { read: (p) => { const f = std.open(`${APP}/${p}`, 'rb'); if (!f) return null; f.seek(0, std.SEEK_END); const n = f.tell(); f.seek(0, std.SEEK_SET); const b = new ArrayBuffer(n); f.read(b, 0, n); f.close(); return b; },
  ctx: () => new Ctx(), ms: () => Date.now(), log: (s) => print('LOG', s), load: (k) => mem[k] ?? null, store: (k, v) => { mem[k] = v; }, drop: (k) => { delete mem[k]; } };
std.loadScript(`${DEV}/shim.js`);
const realTimeout = os.setTimeout, t0 = Date.now();
import(`${APP}/js/main.js`).then(() => import(`${APP}/js/_bench.js`)).then(() => {
  print('load ms', Date.now() - t0); __tick(); print(__setup());
  const step = (places) => {
    if (!places.length) { std.exit(0); }
    const pl = places.shift(); __go(pl); let warm = 40;
    const w = () => { __tick(); if (--warm) realTimeout(w, 1); else { for (const k in count) delete count[k]; const N = 300, a = os.now(); for (let i = 0; i < N; i++) __tick(); const dt = (os.now() - a) / 1000;
      print(pl, 'us/frame', dt / N * 1000 | 0, JSON.stringify(Object.fromEntries(Object.entries(count).map(([k, v]) => [k, +(v / N).toFixed(1)])))); step(places); } }; w();
  };
  step(['world', 'pasture', 'cafe', 'apps', 'mart']);
}).catch((e) => { print('ERR', e, e.stack); std.exit(1); });
