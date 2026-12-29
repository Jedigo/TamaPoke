// Bugs that only show in a real page: saves written back while reloading, updates on a
// resumed app, offline start. Drives headless Chrome; skipped if Chrome isn't installed
// (set CHROME=/path to choose one). Uses its own temporary profile and ports.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { v3 } from './saves.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = [process.env.CHROME, 'google-chrome', 'chromium', 'chromium-browser'].filter(Boolean)
  .find((c) => spawnSync(c, ['--version'], { stdio: 'ignore' }).status === 0);
const opt = { skip: CHROME ? false : 'Chrome not found', timeout: 60000 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

let version = 'v1', online = true, chosen = false, server, base, chrome, profile, ws, id = 0;
const waiting = {}, errors = [];
const send = (method, params = {}) => new Promise((r) => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.error || r.result.exceptionDetails) throw new Error(`${expression.slice(0, 80)}: ${r.error?.message || r.result.exceptionDetails.exception?.description}`);
  return r.result.result.value;
}
async function until(expression, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { try { if (await ev(expression)) return; } catch { /* page is reloading */ } }
  throw new Error(`timed out: ${expression}`);
}
const READY = `document.readyState==='complete'&&!!window.__tp&&__tp.game.ownedCount()>0`;
async function open(query = '') { await send('Page.navigate', { url: `${base}?hour=13${query}` }); await sleep(300); await until(READY); await ev(`for(const p of __tp.game.pets)p.nature='hungry'`); }  // the same personality every time, not by chance
async function seed(save) {
  await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(300);
  await ev(`localStorage.clear();localStorage.setItem('tp.sound','0');localStorage.setItem('tp.world',${JSON.stringify(JSON.stringify(save))})`);
}
async function tap(x, y) {
  const [l, t, w] = await ev(`(()=>{const r=document.getElementById('screen').getBoundingClientRect();return [r.left,r.top,r.width]})()`);
  const p = { x: l + (x * w) / 466, y: t + (y * w) / 466, button: 'left', clickCount: 1 };
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p }); await sleep(120);
}
const shot = async (name) => { if (process.env.SHOTS) (await import('node:fs')).writeFileSync(`${process.env.SHOTS}/${name}.png`, Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
const okNews = async () => { for (let i = 0; i < 5; i++) await tap(233, 386); };  // growth, pasture, top level 50, the Poke Mart, types and attacks
const app = (id) => ev(`(__tp.ui.appsPage=__tp.appPage('${id}'),__tp.appSpot('${id}'))`);  // where an app's tile is
async function holdAt(x, y, ms) {
  const [l, t, w] = await ev(`(()=>{const r=document.getElementById('screen').getBoundingClientRect();return [r.left,r.top,r.width]})()`), p = { x: l + (x * w) / 466, y: t + (y * w) / 466, button: 'left', clickCount: 1 };
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p }); await sleep(ms); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p }); await sleep(120);
}
async function swipe(x0, y0, x1, y1) {
  const [l, t, w] = await ev(`(()=>{const r=document.getElementById('screen').getBoundingClientRect();return [r.left,r.top,r.width]})()`), k = w / 466;
  const at = (type, x, y) => send('Input.dispatchMouseEvent', { type, x: l + x * k, y: t + y * k, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await at('mousePressed', x0, y0); for (let i = 1; i <= 6; i++) await at('mouseMoved', x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6); await at('mouseReleased', x1, y1); await sleep(150);
}
// the bath: rub every patch, then hold the shower over the foam
async function rub(points) {
  const [l, t, w] = await ev(`(()=>{const r=document.getElementById('screen').getBoundingClientRect();return [r.left,r.top,r.width]})()`), k = w / 466;
  const at = (type, x, y) => send('Input.dispatchMouseEvent', { type, x: l + x * k, y: t + y * k, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await at('mousePressed', ...points[0]); for (const q of points) await at('mouseMoved', ...q); await at('mouseReleased', ...points[points.length - 1]);
}
async function scrubAll() {
  for (let i = 0; i < 6 && await ev(`__tp.ui.bath.phase==='scrub'`); i++) {
    for (const [x, y] of await ev('__tp.ui.bath.spots.filter(q=>q.dirt>0).map(q=>[q.x,q.y])')) await rub([[x - 25, y], [x + 25, y], [x - 25, y], [x + 25, y], [x - 25, y]]);
    await sleep(120);
  }
}
async function rinseAll() { for (let i = 0; i < 12 && await ev(`!!__tp.ui.bath&&__tp.ui.bath.phase==='rinse'`); i++) await rub(Array.from({ length: 28 }, (_, j) => [100 + j * 10, 120])); }
const BUILD = `import('./js/version.js').then((m)=>m.BUILD)`;

before(async () => {
  if (!CHROME) return;
  server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname, file = path === '/' ? 'index.html' : path.slice(1);
    if (!online) { req.socket.destroy(); return; }
    try {
      let body = await readFile(join(ROOT, file));
      if (file === 'sw.js') body = String(body).replace(/tp-[\w]+/, `tp-${version}`);       // what deploy_pages.sh does
      if (file === 'anims.json' && !chosen) body = '{"format":"tamapoke-anims","version":1,"global":{},"species":{}}';  // the studio's tests begin with nothing published
      if (file === 'js/version.js') body = `export const BUILD = '${version}';\n`;
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://localhost:${server.address().port}/`;
  profile = mkdtempSync(join(tmpdir(), 'tp-test-'));
  chrome = spawn(CHROME, ['--headless=new', '--mute-audio', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) waiting[d.id](d); else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 480, height: 480, deviceScaleFactor: 1, mobile: true });
});
after(async () => {
  if (!CHROME) return;
  const gone = new Promise((r) => chrome.once('exit', r));
  send('Browser.close'); await Promise.race([gone, sleep(5000).then(() => chrome.kill())]);
  ws?.close(); server?.close(); server?.closeAllConnections();
  for (let i = 0; i < 20; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(250); } }  // Chrome's helpers close a bit later
});

test('reset: the old game is not written back while the page reloads', opt, async () => {
  await seed(v3()); await open();
  assert.equal(await ev('__tp.game.ownedCount()'), 6);
  await okNews();
  await ev(`window.__old=1;__tp.ui.screen='settings'`);
  await tap(233, 338);
  assert.equal(await ev('__tp.game.ownedCount()'), 6);  // a tap only asks
  await holdAt(233, 243, 3300);
  await until(`!window.__old&&${READY}`);
  assert.deepEqual(await ev('[__tp.game.ownedCount(),__tp.game.pets[0].isEgg(),__tp.game.player.streak]'), [1, true, 0]);
  await open();  // and it stays that way
  assert.deepEqual(await ev(`[__tp.game.ownedCount(),localStorage.getItem('tp.world')]`), [1, null]);
});
test('eating shows for a species without an eating sprite: the food is there, gets smaller and is gone', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const {game,actors}=__tp,p=game.companion,a=actors.get(p.uid);p.speciesId=8;p.sleeping=false;p.fullness=40;a.mode=0;a.until=Date.now()+60000;a.x=250;a.y=290})()`);
  await sleep(700);
  // how many pixels of the spot in front of its feet differ from the same spot without food
  const grab = `(()=>{const c=document.getElementById('screen'),k=c.width/466;return c.getContext('2d').getImageData(236*k|0,290*k|0,28*k|0,18*k|0).data})()`;
  const eatAt = async (ms) => {
    await ev(`(()=>{const p=__tp.game.companion;p.eatUntil=Date.now()+2500-${ms}})()`);
    return ev(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const d=${grab};let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>190&&d[i+1]<110&&d[i+2]<100)n++;r(n)})))`);
  };
  const none = await eatAt(9000);  // the ground itself (flowers)
  const full = await eatAt(100) - none, half = await eatAt(1750) - none, gone = await eatAt(2400) - none;
  assert.ok(full > 40 && half < full * 0.8 && gone < half * 0.5, `${full} ${half} ${gone}`);
});
test('care buttons: they open around a pet, work and go away', opt, async () => {
  await seed(v3()); await open(); await okNews();
  // the companion, awake in the middle of the habitat
  await ev(`(()=>{const {game,actors}=__tp,p=game.companion,a=actors.get(p.uid);p.sleeping=false;p.energy=60;p.fullness=40;p.hygiene=40;p.joy=40;a.mode=0;a.until=Date.now()+60000;a.x=250;a.y=300})()`);
  const uid = await ev('__tp.game.pets[0].uid');
  const body = [250, 290], openIt = async () => { await tap(...body); await sleep(250); assert.equal(await ev('__tp.ui.sel'), uid); };
  const press = async (i) => {
    const found = await ev(`__tp.careSpots(__tp.game.pets[0]).spots`); await tap(...found[i]);
  };
  await openIt();
  await ev(`(()=>{const a=__tp.actors.get(${uid});a.mode=1;a.tx=150;a.ty=300;a.until=Date.now()+9000})()`);  // it was walking
  await sleep(400);
  assert.equal(await ev(`__tp.actors.get(${uid}).x`), 250, 'it stands still while the buttons are open');
  await press(0); assert.equal(await ev('__tp.ui.feeding'), true);
  const food = () => ev('__tp.game.pets[0].fullness'), f0 = await food();
  await press(3); assert.deepEqual([await food() - f0, await ev('__tp.ui.feeding')], [10, true], 'one tap, one snack, and the foods stay open');
  await press(3); assert.equal(await food() - f0, 20);
  await tap(233, 440); assert.deepEqual(await ev('[__tp.ui.sel,__tp.ui.feeding]'), [0, false]);
  const still = `(()=>{const a=__tp.actors.get(${uid});a.x=250;a.y=300;a.mode=0;a.until=Date.now()+60000})()`;
  await ev(still); await openIt(); await press(2);
  assert.deepEqual(await ev('[__tp.game.pets[0].sleeping,__tp.ui.sel]'), [true, 0]);
  await openIt(); await press(3);
  assert.deepEqual(await ev('[!!__tp.ui.bath,__tp.ui.sel]'), [false, uid], 'no bath while asleep');
  await press(2); assert.equal(await ev('__tp.game.pets[0].sleeping'), false);
  await until('!__tp.game.pets[0].eating()');  // no toy with its mouth full
  await ev(still); await openIt(); await press(1);
  assert.deepEqual(await ev(`[__tp.playground.toys.has(${uid}),__tp.ui.sel]`), [true, 0]);
  await ev(`__tp.playground.clear();${still}`); await openIt(); await press(3);
  assert.equal(await ev('!!__tp.ui.bath'), true);
  await sleep(3500); assert.deepEqual(await ev('[!!__tp.ui.bath,__tp.game.pets[0].hygiene<=40]'), [true, true], 'it waits for the player');
  await swipe(60, 200, 400, 200); assert.equal(await ev('__tp.ui.screen'), 'world', 'rubbing is no swipe');
  await tap(233, 429); assert.equal(await ev('!!__tp.ui.bath'), false, 'stopped early');
  await ev(`__tp.game.pets[0].hygiene=40;${still}`); await openIt(); await press(3); await scrubAll();
  assert.equal(await ev('__tp.ui.bath.phase'), 'rinse'); await rinseAll();
  await until('!__tp.ui.bath'); assert.equal(await ev('__tp.game.pets[0].hygiene>=99'), true);
  await ev(`(()=>{const p=__tp.game.pets[0];p.poops=2;p.joy=50;__tp.actors.get(p.uid).x=250})()`); await sleep(200);
  const [px, py] = await ev(`__tp.actors.get(${uid}).poops[0]`); await tap(px, py - 10);
  assert.deepEqual(await ev('[__tp.game.pets[0].poops,__tp.game.pets[0].joy>50,__tp.ui.sel]'), [1, true, 0], 'one tap, one pile'); await ev('__tp.game.pets[0].poops=0');
  await ev(still); await openIt(); await tap(233, 440); assert.equal(await ev('__tp.ui.sel'), 0, 'the ground closes them');
  await ev(still); await openIt(); await sleep(6000); await tap(...body); await sleep(6000);
  assert.equal(await ev('__tp.ui.sel'), uid, 'using it restarts the 10 seconds');
  await sleep(5000); assert.equal(await ev('__tp.ui.sel'), 0, 'they close by themselves');
});
test('habitat and pasture: swiping, switching, an empty habitat and the Pokedex in Apps', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const at = () => ev('[__tp.ui.screen,__tp.game.companionUid,__tp.ui.sel]');
  const L = [400, 330, 90, 330], R = [90, 330, 400, 330];
  const still = `(()=>{const P=__tp.game.pasture;P.forEach((p,i)=>{p.sleeping=false;const a=__tp.actors.get(p.uid);if(!a)return;a.mode=0;a.until=Date.now()+6e5;[a.x,a.y]=[[150,320],[230,330],[310,320],[230,270],[360,270],[90,300]][i]})})()`;
  await swipe(...L); assert.deepEqual(await at(), ['pasture', 1, 0]);
  await swipe(...R); assert.deepEqual(await at(), ['world', 1, 0]);
  await swipe(...R); assert.equal((await at())[0], 'cafe', 'the third place'); await swipe(...R); await sleep(200); await ev(still); assert.equal((await at())[0], 'pasture');
  await swipe(400, 310, 90, 310); assert.equal((await at())[0], 'cafe', 'swiping across pets still turns the page');
  await swipe(...R); await sleep(200); await ev(still);
  // look at one, see its card, come back to the pasture
  const second = await ev('__tp.game.pasture[1].uid'); await tap(230, 315); assert.deepEqual(await at(), ['pasture', 1, second]);
  await sleep(200); await shot('visit'); await tap(131, 374); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.cardUid]'), ['card', second]);
  await tap(233, 440); assert.equal((await at())[0], 'pasture');
  // make it the companion
  await ev(still); await tap(230, 315); await tap(286, 374); assert.deepEqual(await at(), ['world', second, 0]);
  assert.deepEqual(await ev(`(()=>{const o=JSON.parse(localStorage.getItem('tp.save7'));return [o.companion,o.pets.length,!!localStorage.getItem('tp.world')]})()`), [second, 6, true]);
  // send it back: all six together, nobody in the habitat
  await sleep(200); await ev(`(()=>{const a=__tp.actors.get(${second});a.x=233;a.y=260;a.mode=0;a.until=Date.now()+6e5})()`);
  await tap(233, 245); await tap(233, 404); await sleep(300);
  assert.deepEqual(await at(), ['pasture', 0, 0]); assert.equal(await ev('__tp.game.pasture.length'), 6);
  await swipe(...R); assert.equal((await at())[0], 'world'); await tap(233, 234); assert.equal((await at())[0], 'pasture', 'CHOOSE A COMPANION');
  for (const id of ['train', 'card', 'battle']) {  // Train, Stats and Battle lead to choosing one
    await ev(`__tp.goTo('world');__tp.ui.screen='apps'`); await tap(...await app(id)); assert.equal((await at())[0], 'pasture');
  }
  await ev(`__tp.goTo('world')`); await swipe(350, 380, 350, 230); assert.equal((await at())[0], 'pasture', 'swiping up for stats too');
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('gallery')); assert.equal((await at())[0], 'gallery');
  await tap(233, 440); await swipe(90, 60, 400, 60); assert.equal((await at())[0], 'pasture');
  assert.equal(await ev('__tp.ui.screen=__tp.ui.home'), 'pasture');
});
test('stat card in the pasture: care page, no release there', opt, async () => {
  await seed(v3()); await open(); await okNews(); await ev(`__tp.goTo('pasture')`);
  const uid = await ev('__tp.game.pasture[1].uid'), card = () => ev(`(()=>{__tp.ui.cardUid=${uid};__tp.ui.screen='card';__tp.ui.cardPage=0})()`);
  await card(); await swipe(330, 200, 120, 200); assert.equal(await ev('__tp.ui.cardPage'), 1); await sleep(200);
  for (const uidAny of [uid, 1]) { await ev(`__tp.ui.cardUid=${uidAny}`); await sleep(150); assert.equal(await ev('__tp.ui.screen'), 'card'); }
  await card(); await ev('__tp.ui.cardPage=4'); await holdAt(233, 353, 3300); assert.deepEqual(await ev('[__tp.ui.confirmUntil,__tp.game.activeCeremony()]'), [0, null]);
});
test('the PC: in, out, a swap with a full team, and releasing only there with a hold and a question', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`import('./js/testtools.js').then((T)=>{window.T=T;const G=__tp.game;T.everything(G);T.addPokemon(G,143,30);T.fillPc(G,17);G.player.nestReadyAt=9e9;__tp.goTo('world');__tp.ui.screen='apps';__tp.ui.appsPage=1})`);
  await sleep(300); await shot('pc-apps'); await tap(...await app('pc')); assert.equal(await ev('__tp.ui.screen'), 'pc'); await sleep(1200); await shot('pc');
  const uids = () => ev('[__tp.game.pets.map((p)=>p.uid),__tp.game.box.map((p)=>p.uid)]'), all = (q) => q.flat().sort((a, b) => a - b), t0 = await uids();
  const comp = await ev('__tp.game.companionUid'), boxAt = (i) => [98 + (i % 4) * 90, 178 + Math.floor(i / 4) * 88], teamAt = (i) => [122 + i * 74, 84];
  await swipe(330, 230, 120, 230); assert.equal(await ev('__tp.ui.pc.page'), 1); await sleep(300); await shot('pc-page2'); await tap(120, 350); assert.equal(await ev('__tp.ui.pc.page'), 0); await tap(346, 350); assert.equal(await ev('__tp.ui.pc.page'), 1); await tap(120, 350);
  // out with a full team: it asks who takes the place; back = nothing happened
  await tap(...boxAt(6)); assert.equal(await ev('__tp.ui.pc.sel'), t0[1][6]); await sleep(1000); await shot('pc-one'); await tap(233, 277); assert.equal(await ev('__tp.ui.pc.swap'), t0[1][6]); await sleep(300); await shot('pc-swap');
  await tap(233, 404); assert.deepEqual([await uids(), await ev('__tp.ui.pc.swap')], [t0, 0]);
  await tap(...boxAt(6)); await tap(233, 277); await tap(...teamAt(0)); const t1 = await uids();
  assert.deepEqual([t1[0][0], t1[1][6], await ev('__tp.game.companionUid')], [t0[1][6], comp, t0[1][6]], 'the companion was swapped: the new one is it'); assert.deepEqual(all(t1), all(t0));
  // in, and out again
  await tap(...teamAt(2)); await sleep(500); await shot('pc-team'); await tap(233, 277); const t2 = await uids(); assert.deepEqual([t2[0].length, t2[1].at(-1)], [3, t1[0][2]]);
  await ev('__tp.ui.pc.page=0'); await tap(...boxAt(1)); await tap(233, 277); const t3 = await uids(); assert.deepEqual([t3[0].length, t3[0][3], all(t3)], [4, t2[1][1], all(t0)]);
  // its stat card, and back to the PC
  await sleep(2300); await tap(...boxAt(0)); await tap(163, 330); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.cardUid]'), ['card', t3[1][0]]); await sleep(300); await tap(233, 406); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.pc.sel]'), ['pc', t3[1][0]]);
  // letting go: a tap isn't enough, nor a short hold; then the question
  const bye = (ms) => holdAt(233, 373, ms);
  await tap(233, 373); assert.deepEqual(await ev('[__tp.ui.confirmUntil,!!__tp.ui.pc.sel]'), [0, true]); await bye(1500); assert.equal(await ev('__tp.ui.confirmUntil'), 0);
  await bye(3300); assert.ok(await ev('__tp.ui.confirmUntil>0')); await sleep(200); await shot('pc-release'); await tap(154, 323); assert.deepEqual([await uids(), await ev('__tp.ui.confirmUntil')], [t3, 0], 'KEEP');
  await bye(3300); await tap(312, 323); assert.equal(await ev('__tp.game.activeCeremony().uid'), t3[1][0]); await sleep(1500); await shot('pc-bye'); await ev('__tp.game.activeCeremony().ceremonyUntil=Date.now()-1'); await sleep(300);
  assert.deepEqual(await uids(), [t3[0], t3[1].slice(1)]); assert.equal(await ev('__tp.ui.screen'), 'pc');
  await open(); assert.deepEqual(await uids(), [t3[0], t3[1].slice(1)], 'after a reload');
  await ev(`__tp.game.companion.energy=90;__tp.game.companion.sleeping=false;__tp.game.startTrip('entrance');__tp.ui.pc={page:0,sel:__tp.game.pasture[0].uid,swap:0};__tp.ui.screen='pc'`); await sleep(200); await tap(233, 277); assert.match(await ev('__tp.ui.toast'), /come home/); assert.deepEqual(errors, []);
});
test('pasture: the feeder fills with a tap and pets walk to it and to the pond', opt, async () => {
  await ev(`(()=>{const {game,ui}=__tp;__tp.goTo('pasture');game.yard.food=10;game.pets.forEach((p)=>{p.sleeping=false;p.energy=90;p.fullness=80;p.hygiene=80})})()`);
  await sleep(300); await tap(100, 152); assert.equal(await ev('__tp.game.yard.food'), 72);
  await ev(`(()=>{const [a,b]=__tp.game.pasture.filter(p=>!p.isEgg());for(const p of [a,b])Object.assign(__tp.actors.get(p.uid),{x:240,y:300});a.fullness=35;b.hygiene=35;window.__a=a;window.__b=b})()`);  // both start in the middle, away from both
  await sleep(400); assert.deepEqual(await ev('[__a.fullness,__b.hygiene,__tp.yardLife.busy(__a.uid),__tp.yardLife.busy(__b.uid)]'), [35, 35, true, true], 'they have to walk there');
  await until('__a.fullness>=74&&__b.hygiene===100', 30000); assert.equal(await ev('__tp.game.yard.food'), 71);
});
test('sleep: a tired pet is not put to sleep during its training session', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const ticks = `(()=>{const p=__tp.game.pets[0];for(let i=0;i<5;i++){p.energy=5;p.tick()}return p.sleeping})()`;
  await ev(`(()=>{const p=__tp.game.pets[0];p.sleeping=false;p.energy=60;__tp.ui.trainUid=p.uid;__tp.ui.screen='train'})()`); await sleep(100);
  await tap(310, 177); assert.equal(await ev('!!__tp.ui.train'), true);
  assert.equal(await ev(ticks), false);
  await tap(233, 420); await sleep(200);  // left the session
  assert.equal(await ev(ticks), true);
});
// ---- battles with types and attacks
const battle = (stage = 1) => ev(`(()=>{const {ui,game}=__tp;game.player.challengeStage=20;game.companion.energy=100;game.companion.sleeping=false;ui.screen='battle';ui.bt={phase:'pick',stage:${stage}}})()`);
test('two types: choosing is offered before a fight, asks to confirm and stays after a reload', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const p=__tp.game.companion;p.speciesId=1;p.ctype='';p.settleType()})()`); await battle();
  await tap(318, 339); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.bt.phase,__tp.game.companion.energy]'), ['type', 'pick', 100], 'no fight and no energy spent');
  await tap(318, 240); assert.equal(await ev('__tp.ui.type.pick'), 1); await sleep(200); await shot('type');
  await tap(277, 383); assert.equal(await ev('__tp.ui.type.sure'), true); await shot('type-sure');
  await tap(312, 325); assert.deepEqual(await ev('[__tp.ui.type.sure,__tp.game.companion.ctype]'), [false, '']);  // NO
  await tap(142, 383); assert.deepEqual(await ev('[__tp.ui.screen,__tp.game.companion.ctype]'), ['battle', '']);  // later
  assert.equal(await ev('__tp.ui.bt.phase'), 'pick'); await tap(148, 339); await tap(150, 140); assert.equal(await ev('__tp.ui.screen'), 'type', 'after LATER it is still there, in TEAM');
  await tap(318, 240); await tap(277, 383); await tap(154, 325);
  assert.deepEqual(await ev('[__tp.ui.screen,__tp.game.companion.ctype]'), ['battle', 'poison']);
  await ev('__tp.game.flush()'); await open(); assert.deepEqual(await ev('[__tp.game.companion.ctype,__tp.game.player.news]'), ['poison', null]);
});
test('preview: one alone against one, as before', opt, async () => {
  await seed(v3()); await open(); await okNews(); await battle(3); const uid = await ev('__tp.game.companionUid');
  await ev(`(()=>{const c=__tp.game.companion;c.speciesId=5;c.settleType();c.energy=100;__tp.ui.bt.ids=[c.uid];__tp.ui.teamSize=1})()`); await sleep(200);
  await tap(318, 339); assert.deepEqual(await ev('[__tp.ui.bt.phase,__tp.game.companion.energy,__tp.ui.bt.team.length,__tp.ui.bt.foes.length,__tp.game.companionUid]'), ['fight', 85, 1, 1, uid]);
  await tap(233, 233);  // x3
  await until(`__tp.ui.bt.phase==='end'&&__tp.ui.bt.clock-__tp.ui.bt.endAt>2300`, 25000); await shot('bt-one');
  const shown = await ev(`(()=>{const b=__tp.ui.bt;return [b.sim.events.length,b.starts.length,b.won,b.sim.winner===0,b.final]})()`); assert.equal(shown[0], shown[1]); assert.equal(shown[2], shown[3]); assert.ok(shown[4]);
  if (await ev('!!__tp.ui.bt.prizeAt&&!__tp.ui.bt.prizeSeen')) { await sleep(700); await tap(233, 300); await sleep(200); }  // a star first
  await tap(233, 300); assert.equal(await ev('__tp.ui.bt.phase'), 'pick');
});
test('preview: the team fills itself: the sleeping one is woken when sent in, a missing type is asked for first', opt, async () => {
  await seed(v3()); await open(); await okNews(); await battle(4);
  const [A, B, C] = await ev(`(()=>{const g=__tp.game,l=[25,16,4],T=[g.companion,...g.pasture.filter((p)=>!p.isEgg())].slice(0,3);g.pets=T;T.forEach((p,i)=>{p.speciesId=l[i];p.ctype='';p.settleType();p.lv=[3,4,1][i];p.energy=60;p.sleeping=i!==1});return T.map((p)=>p.uid)})()`);
  await sleep(700); await shot('bt-ask'); await tap(148, 339); await sleep(300); await shot('bt-ask-team'); await tap(233, 412); await sleep(100);
  await tap(318, 339); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.type.uid]'), ['type', B]); await tap(142, 383); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.bt.phase]'), ['battle', 'pick'], 'later'); await sleep(900); await shot('bt-ask-later');
  await tap(318, 339); assert.deepEqual(await ev('[__tp.ui.bt.phase,__tp.ui.bt.team.map((x)=>x.f.uid),__tp.game.pets.map((p)=>p.sleeping),__tp.game.companion.energy]'), ['fight', [A, C], [false, false, true], 45], 'without it; only who is sent in wakes up');
});
test('preview: a team of three, picked by hand, sent in one after the other, and paid once', opt, async () => {
  await seed(v3()); await open(); await okNews(); await battle(12);
  const uids = await ev(`(()=>{const g=__tp.game,l=[5,8,2],T=[g.companion,...g.pasture.filter((p)=>!p.isEgg())].slice(0,3);g.pets=T;T.forEach((p,i)=>{p.speciesId=l[i];p.ctype='';p.settleType();if(p.needsType())p.chooseType(p.typeChoices()[0]);p.lv=11;p.energy=100;p.sleeping=false;p.piles&&(p.piles=0)});return T.map((p)=>p.uid)})()`);
  assert.equal(uids.length, 3); await sleep(900); await shot('bt-pick');
  await tap(148, 339); assert.equal(await ev('__tp.ui.bt.swap'), true); await sleep(200); await shot('bt-team');
  const ids = () => ev('__tp.ui.bt.ids'), [A, B, C] = uids, spot = (i) => tap(151 + (i % 2) * 164, 141 + Math.floor(i / 2) * 160);
  await spot(0); assert.deepEqual(await ids(), [B, C]); await sleep(200); await shot('bt-team2'); await spot(0); assert.deepEqual(await ids(), [B, C, A], 'last now: the order of the taps'); assert.equal(await ev('__tp.game.companionUid'), A, 'the companion stays the companion');
  await tap(233, 412); assert.equal(await ev('__tp.ui.bt.swap'), false); await sleep(900); await shot('bt-lead');
  await tap(388, 269); assert.equal(await ev('__tp.ui.vsMore'), true); await sleep(200); await shot('bt-more'); await tap(233, 404); assert.deepEqual(await ev('[__tp.ui.vsMore,__tp.ui.screen]'), [false, 'battle']);
  // a stage from the list of all of them
  const [at, far] = await ev('[__tp.ui.bt.stage,__tp.game.player.challengeStage]'); await tap(233, 42); assert.equal(await ev('__tp.ui.bt.map'), true); await sleep(200); await shot('bt-stages');
  for (let p = await ev('__tp.ui.bt.mapPage'); p > 0; p--) await tap(112, 392); await swipe(330, 230, 120, 230); assert.equal(await ev('__tp.ui.bt.mapPage'), 1); await swipe(120, 230, 330, 230); await tap(352, 280); assert.deepEqual(await ev('[__tp.ui.bt.map,__tp.ui.bt.stage]'), far >= 3 ? [false, 3] : [true, at]); await ev(`__tp.ui.bt.map=false;__tp.ui.bt.stage=${at}`); await sleep(200);
  const m0 = await ev('__tp.game.purse.money'); await tap(318, 339); await sleep(200); assert.deepEqual(await ev('[__tp.ui.bt.phase,__tp.ui.bt.uid,__tp.ui.bt.foes.length]'), ['fight', uids[1], 3]); assert.equal(await ev('__tp.game.purse.money'), m0);
  let asked = 0;
  for (let i = 0; i < 8; i++) {
    await ev('__tp.ui.bt.fast=true'); await until(`__tp.ui.bt.phase==='choose'||(__tp.ui.bt.phase==='end'&&__tp.ui.bt.final&&__tp.ui.bt.clock-__tp.ui.bt.endAt>2300)`, 28000);
    if (await ev(`__tp.ui.bt.phase==='end'`)) break;
    asked++; await sleep(500); await shot(`bt-choose${asked}`); const to = await ev(`(()=>{const t=__tp.ui.bt.team;const i=t.findIndex((x)=>!x.out&&x!==__tp.ui.bt.cur);return [i,t[i].f.uid,t.findIndex((x)=>x.out)]})()`);
    if (to[2] >= 0) { await tap(115 + to[2] * 118, 280); assert.equal(await ev('__tp.ui.bt.phase'), 'choose', 'one that is out can not go'); }
    const seen = await ev(`__tp.ui.bt.foes[__tp.ui.bt.at].hp`); await tap(115 + to[0] * 118, 280); assert.deepEqual(await ev('[__tp.ui.bt.phase,__tp.ui.bt.uid,__tp.ui.bt.foe.hp]'), ['fight', to[1], seen], 'it goes, against who was shown');
    if (asked === 1) { await sleep(900); await shot('bt-next'); }
  }
  assert.ok(asked >= 1); await shot('bt-end');
  const r = await ev(`(()=>{const b=__tp.ui.bt,g=__tp.game;return {won:b.won,sent:b.team.filter((x)=>x.sent).length,list:b.reward.list.length,pay:b.reward.money+b.reward.first,money:g.purse.money,en:g.pets.map((p)=>p.energy),n:g.pets.map((p)=>(p.battleWins||0)+(p.battleLosses||0))}})()`);
  assert.equal(r.list, r.sent); assert.equal(r.money, m0 + r.pay); assert.equal(r.pay > 0, r.won); assert.equal(r.en.filter((e) => e <= 85).length, r.sent);
  if (await ev('!!__tp.ui.bt.prizeAt&&!__tp.ui.bt.prizeSeen')) { await sleep(700); await tap(233, 300); await sleep(200); await shot('bt-end2'); }  // a star first
  await tap(233, 300); assert.deepEqual(await ev('[__tp.ui.bt.phase,__tp.ui.bt.ids]'), ['pick', [uids[1], uids[2], uids[0]]]); await tap(233, 403); await sleep(200); await ev(`__tp.game.pets.forEach((p)=>{p.energy=100})`); await tap(...await ev(`__tp.ui.screen='apps',__tp.ui.appsPage=0,__tp.appSpot('battle')`)); await sleep(200); assert.deepEqual(await ids(), [B, C, A], 'the team is remembered');
});
test('battle tester: teams, results, and one battle watched in the test game; the real save stays as it is', opt, async () => {
  await seed(v3()); await open(); await okNews(); await ev('__tp.game.flush()'); await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(300); const real = () => ev(`localStorage['tp.save7']`), was = await real(), errs = errors.length;
  await send('Page.navigate', { url: `${base}battle.html` }); await until(`/wins [0-9]+%/.test(document.getElementById('lab-say').textContent)`);
  const press = (label) => ev(`[...document.querySelectorAll('#lab button')].find((x)=>x.textContent.includes(${JSON.stringify(label)})).click()`), names = () => ev(`[...document.querySelectorAll('.mon input[type=text]')].map((x)=>x.value)`);
  assert.equal((await names()).length, 6); await shot('tester');
  await press('My Pokemon'); await sleep(300); const mine = JSON.parse(was).pets.filter((p) => p.speciesId > 0).slice(0, 3); assert.ok(mine.length); assert.equal((await names()).length, mine.length + 3);
  await press('Ladder stage'); await sleep(300); assert.equal((await names()).length, mine.length * 2, 'as many as one brings');
  await ev(`(()=>{const i=document.querySelector('.mon input[type=text]');i.focus();i.value='Mewtwo';i.dispatchEvent(new Event('input'))})()`); await sleep(300); assert.equal((await names())[0].toLowerCase(), 'mewtwo');
  await ev(`(()=>{const i=document.querySelector('input[type=range]');i.value=1.25;i.dispatchEvent(new Event('input'))})()`); await sleep(300);
  assert.equal(await ev(`document.documentElement.scrollWidth<=innerWidth`), true); assert.equal(await real(), was); 
  await press('Watch it'); await sleep(400); await until(`!!window.__tp&&!!__tp.ui.bt&&__tp.ui.bt.free===true`); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.bt.team[0].f.name.toLowerCase(),__tp.RULES.battle.effect.super,__tp.game.pets.length]'), ['battle', 'mewtwo', 1.25, 3]); const en = await ev('JSON.stringify(__tp.game.purse)+__tp.game.pets.map((p)=>p.battleWins)');
  await sleep(2500); await shot('tester-watch'); assert.equal(await ev('JSON.stringify(__tp.game.purse)+__tp.game.pets.map((p)=>p.battleWins)'), en);
  await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(300); assert.equal(await real(), was); assert.equal(errors.length, errs, errors.slice(errs).join());
});
test('test version: battles seen at an angle, switched during a fight; the game does too', opt, async () => {
  await seed(v3()); await open(); await okNews(); assert.equal(await ev('__tp.ui.angled'), true); const errs = errors.length;
  await send('Page.navigate', { url: `${base}test.html` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`); assert.equal(await ev('__tp.ui.angled'), true);
  await ev(`Promise.all([import('./js/battle.js'),import('./js/data.js')]).then(([B,D])=>{const f=(d)=>({...B.makeFighter(d,30),hp:900,maxHp:900,name:D.DEX[d].name,shiny:false});__tp.testBattle([f(6)],[f(9)])})`);
  await until(`__tp.ui.bt.clock>1700`); for (let i = 0; i < 6; i++) { await sleep(450); await shot(`angle${i}`); }
  const c0 = await ev('__tp.ui.bt.clock'); await ev(`[...document.querySelectorAll('#lab button')].find((b)=>b.textContent.startsWith('View in battles')).click()`); assert.equal(await ev('__tp.ui.angled'), false);
  await sleep(400); await shot('angle-side'); assert.ok(await ev('__tp.ui.bt.clock') > c0); assert.equal(errors.length, errs, errors.slice(errs).join());
  await send('Page.navigate', { url: `${base}test.html` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`); assert.equal(await ev('__tp.ui.angled'), false, 'remembered');
  for (const [me, foe, hm, hf, n] of [[6, 25, 1, 900, 'mine'], [9, 5, 900, 1, 'foe']]) {  // the end of a fight
    await ev(`Promise.all([import('./js/battle.js'),import('./js/data.js')]).then(([B,D])=>{const f=(d,hp)=>({...B.makeFighter(d,30),hp,maxHp:900,name:D.DEX[d].name,shiny:false});__tp.ui.angled=true;__tp.testBattle([f(${me},${hm})],[f(${foe},${hf})]);__tp.ui.bt.fast=true})`);
    await until(`__tp.ui.bt.phase==='end'`); await ev('__tp.ui.bt.fast=false'); for (let i = 0; i < 3; i++) { await shot(`faint-${n}${i}`); await sleep(250); } await sleep(700); await shot(`faint-${n}3`);
  }
  await ev(`__tp.ui.angled=true;__tp.game.pets.forEach((p)=>{p.energy=100;p.sleeping=false});__tp.ui.bt={phase:'pick',stage:12};__tp.ui.screen='battle'`); await sleep(2500); await shot('angle-pick');
});
test('combat v2: moves, journey, a gym from start to badge and the switches of the test version; the game has it on', opt, async () => {
  await seed(v3()); await open(); await okNews(); assert.equal(await ev('__tp.RULES.v2.on'), true); await ev('__tp.game.flush()'); const real = await ev(`localStorage['tp.save7']`), errs = errors.length;
  const page = async () => { await send('Page.navigate', { url: `${base}test.html` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`); }; await page(); assert.equal(await ev('__tp.RULES.v2.on'), true);
  const press = (label) => ev(`[...document.querySelectorAll('#lab button')].find((x)=>x.textContent.startsWith(${JSON.stringify(label)})).click()`);
  await ev(`(()=>{const G=__tp.game;[6,9,3].forEach((d,i)=>{const p=G.pets[i];if(!p)return;p.joinWild(d,45);if(!p.ctype)p.chooseType(p.typeChoices()[0]);p.askType=false;p.away=false});G.player.challengeStage=10;G.flush()})()`);
  await press('Its moves'); await sleep(300); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.cardPage]'), ['card', 3]); await tap(233, 195); await sleep(200); assert.equal(await ev('__tp.ui.kit.slot'), 1); await shot('v2-moves'); await tap(233, 105); await sleep(200); assert.equal(await ev('typeof __tp.ui.kit.move'), 'string', 'what it does'); await shot('v2-tell'); await tap(233, 400); assert.equal(await ev('__tp.ui.kit.move'), '', 'back to the list');
  await tap(233, 195); if (await ev(`!__tp.ui.kit.move`)) await tap(233, 105); await tap(233, 325); await sleep(200); if (await ev('!!__tp.ui.kit')) { await tap(233, 283); await tap(233, 325); } assert.equal(await ev('__tp.ui.kit'), null); assert.equal(await ev('__tp.game.companion.kit.length'), 3, 'the choice is kept');
  await press('Everyone ready to fight'); await ev(`(()=>{const s=[...document.querySelectorAll('#lab select')].find((x)=>x.ariaLabel==='Where to');s.value=10})()`); await press('Go there'); await sleep(1500); assert.equal(await ev('__tp.ui.bt.stage'), 10); await shot('v2-gym');
  await tap(233, 42); await sleep(200); assert.equal(await ev('__tp.ui.bt.map'), true); await shot('v2-journey'); await tap(354, 392); assert.equal(await ev('__tp.ui.bt.mapPage'), 2); await tap(262, 190); assert.equal(await ev('__tp.ui.bt.map'), true, 'not there yet'); await tap(233, 424); await sleep(200); assert.equal(await ev('__tp.ui.bt.map'), false);
  await tap(318, 339); await until(`__tp.ui.bt.phase==='fight'`); await sleep(2600); await shot('v2-fight'); assert.equal(await ev('__tp.ui.bt.trainer.type'), 'water'); await ev('__tp.ui.bt.fast=true');
  for (const end = Date.now() + 40000; Date.now() < end; await sleep(150)) { const q = await ev(`[__tp.ui.bt.phase,!!__tp.ui.bt.final,__tp.ui.bt.team&&__tp.ui.bt.team.findIndex((x)=>!x.out),!!__tp.ui.bt.prizeAt]`); if (q[0] === 'choose') { await sleep(400); await tap(115 + q[2] * 118, 280); } if (q[3]) break; }
  assert.equal(await ev('__tp.ui.bt.won&&__tp.ui.bt.reward.badge.type'), 'water'); await sleep(900); await shot('v2-badge'); await tap(233, 300); await sleep(300); await shot('v2-result'); assert.equal(await ev('__tp.ui.bt.prizeSeen'), true); await tap(233, 300); await sleep(300); assert.deepEqual(await ev('[__tp.ui.bt.phase,__tp.game.player.challengeStage]'), ['pick', 11]);
  await press('New combat'); await sleep(200); assert.equal(await ev('__tp.RULES.v2.on'), false); await press('Go to the battles'); await sleep(900); await shot('v2-off'); await press('New combat'); await press('Types count less'); assert.equal(await ev('__tp.RULES.battle.effect.super'), 1.5); await page(); assert.deepEqual(await ev('[__tp.RULES.v2.on,__tp.RULES.battle.effect.super]'), [true, 1.5], 'remembered'); await press('Types count less');
  await ev(`localStorage.setItem('v2','0');localStorage.setItem('soft','1')`); await open(); assert.deepEqual(await ev('[__tp.RULES.v2.on,__tp.RULES.battle.effect.super]'), [true, 2], 'the switches of the test version do nothing in the game'); assert.equal(await ev(`JSON.parse(localStorage['tp.save7']).pets.length`), JSON.parse(real).pets.length); assert.equal(errors.length, errs, errors.slice(errs).join());
});
test('studio: what was chosen and published plays in the real game: every one of them', opt, async () => {
  chosen = true;
  try {
    await seed(v3()); await open(); await okNews(); await until('__tp.hands.any');
    const r = await ev(`(async()=>{const {NativeSet}=await import('./js/native.js'),H=__tp.hands,bad=[];let n=0;for(const [d,t] of Object.entries(H.cfg.species)){const set=await NativeSet.fetch(+d,false);H.sets.set(d,set);for(const [what,a] of Object.entries(t)){n++;for(const e of a.anims){if(!set.has(e.anim))bad.push(d+' has no '+e.anim);else await set.load(e.anim)}const h=H.get({},+d,false,what,100,{dir:2});if(!h||h.anim!==a.anims[0].anim)bad.push(d+' '+what)}}return [n,bad]})()`);
    assert.ok(r[0] >= 174); assert.deepEqual(r[1], []); assert.deepEqual(errors, []);
  } finally { chosen = false; }
});
test('combat v2: every move and every tactic draws without errors', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const n = await ev(`(async()=>{const {BOOK}=await import('./js/movebook.js'),V=await import('./js/combatui.js'),{drawMove}=await import('./js/battlefx.js'),a={x:150,y:300},b={x:300,y:180};let n=0;for(const m of Object.values(BOOK))for(const kind of ['hit','dodge'])for(let t=0;t<1800;t+=60){const e={kind,move:m.id,crit:true,eff:'super'};if(m.job)V.drawTactic(m,a,b,t,e);else{drawMove(m,a,b,t,kind==='dodge');V.drawAccent(m,a,b,t,e)}if(!V.moveLines(m).looks[0])throw new Error(m.id);n++}return n})()`);
  assert.ok(n > 10000);
});
test('every attack of the library draws without errors', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const n = await ev(`(async()=>{const {MOVES}=await import('./js/moves.js'),{drawMove,TIMING}=await import('./js/battlefx.js');let n=0;for(const m of Object.values(MOVES))for(const miss of [false,true])for(let t=0;t<TIMING[m.kind].end;t+=40){drawMove(m,{x:160,y:310},{x:306,y:170},t,miss);n++}return n})()`);
  assert.ok(n > 5000);
});
test('evolving: the whole scene without errors, a tap ends it only after the roar, and it stays evolved', opt, async () => {
  await seed(v3()); await open(); await okNews(); const at = (t) => ev(`new Promise((r)=>{__tp.game.companion.evolveUntil=Date.now()+${9200 - t};setTimeout(()=>r(1),90)})`);
  await ev(`(()=>{const p=__tp.game.companion;p.speciesId=4;p.lv=20;p.sleeping=false;p.evolve();p.askType=false;__tp.ui.sel=0})()`);
  for (let t = 100; t < 9000; t += 450) await at(t);
  await at(3000); await tap(233, 233); assert.equal(await ev('__tp.game.companion.evolving()'), true, 'too early'); await at(5900); await shot('evolve'); await at(6600); await tap(233, 233); assert.deepEqual(await ev('[__tp.game.companion.evolving(),__tp.game.companion.speciesId,__tp.ui.screen]'), [false, 5, 'world']);
});
test('a new choice of types opens by itself after evolving, once', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const p=__tp.game.companion;p.speciesId=5;p.lv=40;p.evolve();p.evolveUntil=Date.now()+300})()`);
  await until(`__tp.ui.screen==='type'`); assert.deepEqual(await ev('[__tp.game.companion.speciesId,__tp.game.companion.ctype]'), [6, '']);
  await tap(142, 383); await sleep(400); assert.equal(await ev('__tp.ui.screen'), 'world');
});
test('the bag: every app tile is on the round screen, the bag lists what is in it and keeps it over a reload', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const tiles = await ev(`['pasture','cafe','explore','bag','mart','items','gallery','nest','train','battle','card','toy','scenes','settings'].map((id)=>__tp.appSpot(id))`);
  for (const [x, y] of tiles) assert.ok(Math.hypot(x - 233, y - 233) < 190, `a tile at ${x},${y}`);
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('bag')); assert.equal(await ev('__tp.ui.screen'), 'bag');
  await tap(233, 424); assert.equal(await ev('__tp.ui.screen'), 'world');
  await ev(`import('./js/items.js').then((m)=>{m.addItem(__tp.game.bag,'oran',3);m.addItem(__tp.game.bag,'pecha',1);__tp.game.save()})`);
  await ev(`__tp.ui.screen='bag'`); await sleep(300); await shot('bag'); await tap(150, 150); assert.equal(await ev('__tp.ui.screen'), 'bag', 'a berry at home: it says what it is for');
  await open(); assert.deepEqual(await ev('__tp.game.bag'), { oran: 3, pecha: 1 });
  assert.equal(await ev(`JSON.parse(localStorage.getItem('tp.save7')).v`), 7);
});
test('care buttons without words: what it needs is a picture over its head, and a tap on it helps', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const need = async (what) => { await ev(`(()=>{const T=__tp,p=T.game.companion,a=T.actors.get(p.uid);T.goTo('world');T.playground.clear();Object.assign(p,{sleeping:false,fullness:90,joy:90,energy:90,hygiene:100,eatUntil:0},${what});Object.assign(a,{x:233,y:290,mode:0,until:Date.now()+60000})})()`); await sleep(250); return ev('__tp.needAt()'); };
  assert.equal(await need('{}'), null, 'content: nothing');
  let q = await need('{fullness:10}'); assert.equal(q.kind, 'hungry'); await tap(q.x, q.y); assert.deepEqual(await ev('[__tp.ui.sel>0,__tp.ui.feeding]'), [true, true]);
  q = await need('{hygiene:30}'); assert.equal(q.kind, 'dirty'); await tap(q.x, q.y); assert.equal(await ev('!!__tp.ui.bath'), true); await tap(233, 429);
  q = await need('{joy:10}'); assert.equal(q.kind, 'bored'); await tap(q.x, q.y); assert.equal(await ev('__tp.playground.toys.size'), 1);
  q = await need('{energy:10}'); assert.equal(q.kind, 'tired'); await tap(q.x, q.y); assert.equal(await ev('__tp.game.companion.sleeping'), true);
  assert.equal(await ev('__tp.needAt()'), null, 'asleep: nothing to do');
});
test('reset is out of reach of quick taps: RESET GAME asks, and only a 3 second hold erases', opt, async () => {
  await seed(v3()); await open(); await okNews(); const n = await ev('__tp.game.ownedCount()');
  await ev(`__tp.ui.screen='settings'`); await sleep(150); for (let i = 0; i < 4; i++) await tap(233, 338);
  assert.equal(await ev('__tp.game.ownedCount()'), n); await ev('__tp.ui.resetAsk=true'); await sleep(100);
  for (let i = 0; i < 3; i++) await tap(233, 243); await holdAt(233, 243, 1500); assert.deepEqual(await ev('[__tp.game.ownedCount(),__tp.ui.resetAsk]'), [n, true]);
  await tap(233, 310); assert.equal(await ev('__tp.ui.resetAsk'), false);
  await tap(233, 338); await holdAt(233, 243, 3400); await sleep(500); await until(`!!window.__tp&&!!__tp.game.starterPet()`);
});
test('cafe: a drink made by hand for a customer pays; a berry makes a new recipe; one for the companion gives energy', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const T=__tp,G=T.game,p=G.companion,n=Date.now()/1000|0;Object.assign(p,{sleeping:false,energy:50});Object.assign(G.cafe,{next:n+9999,came:3,guests:[{id:901,seat:0,dex:1,want:'espresso',at:n-900},{id:902,seat:2,dex:133,want:'latte',at:n-900}]});G.bag={oran:1}})()`);
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('cafe')); assert.equal(await ev('__tp.ui.screen'), 'cafe'); await sleep(500);
  const C = (k) => ev(`__tp.ui.cafe&&__tp.ui.cafe.${k}`), circle = (n, r0) => Array.from({ length: n * 24 + 1 }, (_, i) => [233 + r0 * Math.cos((i * Math.PI) / 12), 236 + r0 * Math.sin((i * Math.PI) / 12)]);
  const point = async () => { const [l, t, w] = await ev(`(()=>{const r=document.getElementById('screen').getBoundingClientRect();return [r.left,r.top,r.width]})()`), k = w / 466; return (type, x, y) => send('Input.dispatchMouseEvent', { type, x: l + x * k, y: t + y * k, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); };
  const make = async () => {  // espresso: grind, shot, pour
    await rub(circle(3.2, 70)); await until(`__tp.ui.cafe.brew.phase==='shot'`); const m = await point();
    await m('mousePressed', 210, 280); await until('__tp.ui.cafe.brew.shot>0.45'); await m('mouseReleased', 210, 280); await until(`__tp.ui.cafe.brew.phase==='pour'`);
    await m('mousePressed', 233, 236); await until(`__tp.ui.cafe.step!=='brew'`); await m('mouseReleased', 233, 236);
  };
  // the swipe of a hand is not a page turn; STOP: nothing happened, it still waits
  await tap(112, 230); assert.equal(await C('step'), 'menu'); await tap(132, 170); assert.equal(await C('step'), 'brew'); await swipe(90, 236, 400, 236); assert.equal(await ev('__tp.ui.screen'), 'cafe');
  await tap(233, 430); assert.deepEqual(await ev('[__tp.ui.cafe,__tp.game.cafe.guests.length,__tp.game.purse.money]'), [null, 2, 250]);
  await tap(112, 230); await sleep(200); await shot('cafe-menu'); await tap(132, 170); await make(); assert.equal(await C('step'), 'berry'); await shot('cafe-berry');
  await tap(233, 300); assert.deepEqual([await C('step'), await C('fresh')], ['done', true]); const paid = await C('result.money');
  assert.deepEqual(await ev(`(()=>{const o=JSON.parse(localStorage.getItem('tp.save7'));return [o.purse.money,o.cafe.guests.length,o.bag.oran||0,o.cafe.book.mocha>0]})()`), [250 + paid, 1, 0, true], 'written at once');
  await sleep(600); await tap(233, 395); assert.equal(await ev('__tp.ui.cafe'), null); assert.equal(await ev('__tp.cafeFloor.list.get(901).phase'), 'drink'); await until('!__tp.cafeFloor.list.has(901)');
  // the machine: who for; the companion
  await tap(293, 125); assert.equal(await C('step'), 'who'); await sleep(200); await shot('cafe-who'); await tap(200, 125); assert.equal(await C('step'), 'menu'); await tap(132, 170); await make(); assert.equal(await C('step'), 'done');
  assert.deepEqual(await ev('[__tp.game.companion.energy>=64,__tp.game.companion.drinks]'), [true, 1]); await sleep(600); await tap(233, 395);
  assert.equal(await C('step'), 'enjoy', 'it drinks it'); await until('__tp.ui.cafe===null', 9000);
  await swipe(400, 330, 90, 330); assert.equal(await ev('__tp.ui.screen'), 'world');
});
test('explore: setting out, pointing at a bush, the empty habitat, and coming home', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const p=__tp.game.companion;p.energy=90;p.sleeping=false})()`);
  const uid = await ev('__tp.game.companionUid'), st = () => ev(`[__tp.ui.screen,__tp.ui.home,__tp.game.world.trip&&__tp.game.world.trip.area,__tp.game.companion.away]`);
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('explore')); assert.equal((await st())[0], 'explore');
  await tap(200, 181); assert.deepEqual(await st(), ['explore', 'world', null, false], 'an area that was not found can not be chosen');
  await tap(233, 119); assert.deepEqual(await st(), ['trip', 'trip', 'entrance', true]);
  assert.equal(await ev('__tp.game.world.trip.hp===__tp.game.companion.stat("hp")'), true);
  // this walk-through is about the ground, the bushes and the pathway: nobody else around, and
  // the minutes do nothing by themselves (the wild Pokemon have their own tests)
  const calm = () => ev(`(()=>{const G=__tp.game,far=Date.now()/1000+9e5;Object.assign(__tp.RULES.explore.auto,{gather:0,path:0,rustle:0,social:0});
    for(const a of ['entrance','trail','deep'])Object.assign(G.world.nodes[a]??={bushes:{}},{wild:[],finds:[],next:far});__tp.trek.mobs.clear();__tp.trek.rustles=[];__tp.trek.seen=0;if(G.world.trip)G.world.trip.away=null})()`);
  await calm();
  // the ground is not a control: only things can be pointed at
  await ev(`(()=>{__tp.trek.reset();__tp.trek.until=Date.now()+6e4;__tp.trek.nextIdea=Date.now()+6e4})()`);
  for (const [x, y] of [[233, 270], [240, 235], [250, 255]]) await tap(x, y);
  assert.deepEqual(await ev('[__tp.trek.goal,__tp.trek.state]'), [null, 'idle']);
  await shot('trip'); await tap(158, 110); assert.deepEqual(await ev('[__tp.trek.goal.id,__tp.trek.goal.by,__tp.trek.state]'), ['e3', 'player', 'walk']);
  await until('__tp.game.bag.pecha>0', 20000);
  const got = await ev('__tp.game.bag.pecha'); await tap(204, 132); await sleep(1200); await tap(204, 132);
  await until(`__tp.trek.goal===null`, 20000); assert.equal(await ev('__tp.game.bag.pecha'), got, 'pointing again gives nothing more');
  // meanwhile the habitat is empty, and training waits until it is home
  await ev(`__tp.goTo('world')`); await sleep(200); assert.equal(await ev('__tp.actors.has(' + uid + ')&&__tp.ui.sel'), 0);
  await shot('away-home'); await tap(233, 200); assert.equal(await ev("__tp.ui.sel"), 0, 'nobody to tap');
  await tap(233, 234); assert.equal((await st())[0], 'trip', 'GO TO THE EXPEDITION');
  for (const id of ['train', 'battle', 'toy']) { await ev(`__tp.ui.screen='apps'`); await tap(...await app(id)); assert.deepEqual(await ev('[__tp.ui.screen,!!__tp.ui.train,!!__tp.ui.bt&&__tp.ui.bt.phase==="fight"]'), ['trip', false, false], id); }
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('explore')); assert.equal((await st())[0], 'trip', 'Explore resumes it');
  await swipe(350, 250, 120, 250); assert.equal((await st())[0], 'world'); for (let i = 0; i < 3; i++) await swipe(350, 250, 120, 250); assert.equal((await st())[0], 'trip', 'the fourth place');
  // the pathway: pointed at, it is found and the question comes; "stay" stays, "go" goes
  await ev(`(()=>{__tp.trek.reset();__tp.trek.until=Date.now()+6e4;__tp.trek.nextIdea=Date.now()+6e4})()`);
  await tap(344, 108); assert.deepEqual(await ev('[__tp.trek.goal.kind,__tp.trek.goal.id]'), ['path', 'trail']);
  await until(`__tp.ui.tripAsk==='go:trail'`, 25000);
  assert.deepEqual(await ev('[__tp.game.world.areas,__tp.game.world.paths,__tp.game.world.trip.area]'), [['entrance', 'trail'], ['entrance~trail'], 'entrance']);
  await sleep(200); await shot('ask-go'); await tap(312, 325); assert.deepEqual(await ev('[__tp.ui.tripAsk,__tp.game.world.trip.area]'), ['', 'entrance']);
  await ev(`(()=>{__tp.trek.reset();__tp.trek.until=Date.now()+6e4;__tp.trek.nextIdea=Date.now()+6e4})()`);
  await tap(344, 108); await until(`__tp.ui.tripAsk==='go:trail'`, 25000); await tap(154, 325);
  assert.deepEqual(await ev('[__tp.ui.tripAsk,__tp.game.world.trip.area,__tp.trek.area,Math.round(__tp.trek.a.x),Math.round(__tp.trek.a.y)]'), ['', 'trail', 'trail', 96, 334]);
  await tap(233, 56); assert.equal((await st())[0], 'explore', 'the name of the area opens the map');
  await tap(233, 119); assert.deepEqual([(await st())[0], await ev('__tp.game.world.trip.area')], ['trip', 'trail'], 'the map starts nothing during an expedition');
  // a reload keeps the expedition going
  await ev('__tp.game.flush()'); await open(); assert.deepEqual((await st()).slice(2), ['trail', true]); await calm(); await ev(`__tp.goTo('trip')`);
  // home
  await tap(311, 394); assert.equal(await ev('__tp.ui.tripAsk'), 'leave'); await sleep(200); await shot('ask-home'); await tap(312, 325); assert.deepEqual([await ev('__tp.ui.tripAsk'), (await st())[2]], ['', 'trail']);
  await tap(311, 394); await tap(154, 325);
  assert.deepEqual(await st(), ['world', 'world', null, false]); assert.deepEqual(await ev('[__tp.game.world.report.reason,__tp.game.world.report.found.pecha]'), ['home', got]);
  await tap(233, 233); assert.equal(await ev('__tp.game.world.report'), null);
  await sleep(300); assert.equal(await ev('__tp.actors.has(' + uid + ')'), true, 'it is back in the habitat');
  await ev('__tp.game.flush()'); await open(); assert.equal(await ev('__tp.game.bag.pecha'), got);
});

test('explore: a wild Pokemon is met, fought and the HP lasts; a berry heals; fainting ends at home', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=90;p.sleeping=false;G.bag.oran=2;G.pets=[p,...G.pets.filter((q)=>q!==p).slice(0,2)];G.startTrip('entrance');__tp.trek.enter('entrance');__tp.goTo('trip');
    const n=(G.world.nodes.entrance??={bushes:{}});Object.assign(n,{wild:[{id:'w1',dex:10,lv:2,type:'bug',behavior:'curious',hidden:false,spot:0,until:Date.now()/1000+3600,friend:0,socialAt:0,fed:0}],finds:[],next:Date.now()/1000+3600,seq:1});__tp.trek.seen=0})()`);
  await until('__tp.trek.mobs.size===1');
  const st = () => ev(`[__tp.ui.screen,__tp.ui.enc&&__tp.ui.enc.view,__tp.game.world.trip&&Math.round(__tp.game.world.trip.hp),__tp.game.world.trip&&__tp.game.world.trip.fights]`);
  const full = await ev('__tp.game.companion.stat("hp")'), xp0 = await ev('[__tp.game.companion.lv,__tp.game.companion.xp,__tp.game.player.challengeStage,__tp.game.companion.battleWins]');
  // tapping it sends the companion over; nothing starts by itself
  await ev(`(()=>{__tp.trek.reset();__tp.trek.until=Date.now()+6e4;__tp.trek.nextIdea=Date.now()+6e4})()`);
  const at = await ev('(()=>{const m=__tp.trek.mobs.get("w1");m.until=Date.now()+6e4;m.state="idle";return [m.x,m.y-16]})()');
  await tap(...at); assert.deepEqual(await ev('[__tp.trek.goal.kind,__tp.trek.goal.by]'), ['wild', 'player']);
  await until(`!!__tp.ui.enc`, 25000); assert.deepEqual(await st(), ['trip', 'card', full, 0]);
  await sleep(200); await shot('meet'); await tap(312, 334); assert.equal(await ev('__tp.ui.enc'), null, 'LEAVE IT: nothing happened'); assert.deepEqual((await st()).slice(2), [full, 0]);
  assert.equal(await ev('__tp.game.companion.energy'), 90, 'leaving costs no energy');
  // again, and this time the matchup and the fight
  await ev(`__tp.ui.enc={id:'w1',view:'card'}`); await tap(152, 334); assert.equal((await st())[1], 'vs');
  await sleep(900); await shot('wild-vs'); await tap(134, 376); assert.equal((await st())[1], 'card', 'BACK from the preview');
  await tap(152, 334); await tap(298, 376);
  assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.bt.wild,__tp.ui.bt.won,__tp.game.world.trip.fights,__tp.game.world.nodes.entrance.wild.length]'), ['battle', true, true, 1, 0]);
  const after = await ev('[Math.round(__tp.game.world.trip.hp),__tp.game.companion.energy,__tp.game.companion.xp]');
  assert.equal(after[1], 75); assert.ok(after[2] > xp0[1] || (await ev('__tp.game.companion.lv')) > xp0[0]);
  await ev('__tp.game.flush()'); await open();  // closed in the middle of the fight: it happened once
  assert.deepEqual(await ev('[Math.round(__tp.game.world.trip.hp),__tp.game.companion.energy,__tp.game.companion.xp,__tp.game.world.trip.fights]'), [...after, 1]);
  assert.deepEqual(await ev('[__tp.game.player.challengeStage,__tp.game.companion.battleWins]'), xp0.slice(2), 'the ladder is as it was');
  // the beaten one is still offered after the reload; NOT NOW lets it go
  await ev(`__tp.goTo('trip')`); assert.deepEqual(await ev('__tp.game.world.trip.offer'), { id: 'w1', dex: 10, lv: 2 });
  await tap(233, 200); assert.ok(await ev('!!__tp.game.world.trip.offer'), 'it needs an answer');
  await tap(312, 325); assert.deepEqual(await ev('[__tp.game.world.trip.offer,__tp.game.pets.length]'), [null, 3]);
  // a berry from the bag, with a yes
  await ev(`(()=>{__tp.goTo('trip');__tp.game.world.trip.hp=3;__tp.ui.screen='bag'})()`);
  await shot('bag-trip'); await tap(233, 150); assert.equal(await ev('__tp.ui.bagAsk'), 'oran'); await shot('bag-ask'); await tap(312, 320); assert.deepEqual(await ev('[__tp.ui.bagAsk,__tp.game.bag.oran,__tp.game.world.trip.hp]'), ['', 2, 3], 'NO: nothing used');
  await tap(233, 150); await tap(154, 320); assert.deepEqual(await ev('[__tp.game.bag.oran,__tp.game.world.trip.hp]'), [1, 3 + Math.round(full * 0.2)]);
  // a fight it can't win: it faints, the fight is shown to the end, then it is home
  await ev(`(()=>{const G=__tp.game;G.world.trip.hp=1;G.world.nodes.entrance.wild=[{id:'w2',dex:123,lv:15,type:'bug',behavior:'territorial',hidden:false,spot:0,until:Date.now()/1000+3600,friend:0,socialAt:0,fed:0}];__tp.goTo('trip');__tp.ui.enc={id:'w2',view:'vs'}})()`);
  await tap(298, 376);
  assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.bt.fainted,__tp.game.world.trip,__tp.game.world.report.reason,__tp.game.companion.away]'), ['battle', true, null, 'fainted', false]);
  await sleep(600); assert.equal(await ev('__tp.ui.screen'), 'battle', 'the fight is still shown');
  await ev('__tp.ui.bt.fast=true'); await until(`__tp.ui.bt.phase==='end'&&__tp.ui.bt.clock-__tp.ui.bt.endAt>2300`, 30000);
  await tap(233, 233); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.home,!!__tp.game.world.report,__tp.game.bag.oran]'), ['world', 'world', true, 1]);
  await tap(233, 233); assert.equal(await ev('__tp.game.world.report'), null);
});

test('explore: the app tells in pictures: a wild one jumps out of the grass, then its card; a new path; an empty bush', opt, async () => {
  await seed(v3()); await open(); await okNews(); const t0 = errors.length;
  const put = (o, more = '') => ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=90;p.sleeping=false;if(!G.world.trip)G.startTrip('entrance');__tp.trek.enter('entrance');__tp.goTo('trip');Object.assign(__tp.RULES.explore.auto,{gather:0,path:0,rustle:0,social:0});Object.assign(G.world.nodes.entrance??={bushes:{}},{wild:${JSON.stringify(o)},finds:[],next:Date.now()/1000+3600,seq:3});__tp.trek.mobs.clear();__tp.trek.seen=0;__tp.trek.nextIdea=Date.now()+9e6;__tp.ui.toastUntil=0;${more}})()`);
  const send1 = (kind, done) => until(`(()=>{const t=__tp.trek;if(${done})return true;const q=t.things().find((x)=>x.kind==='${kind}');if(q&&!(t.goal&&t.goal.id===q.id))t.point(q,Date.now());return false})()`, 25000);
  await put([{ id: 'w1', dex: 10, lv: 3, type: 'bug', behavior: 'curious', hidden: true, spot: 0, until: Date.now() / 1000 + 3600, friend: 0, socialAt: 0, fed: 0 }]);
  await until(`__tp.trek.rustles.length===1`); await send1('rustle', '__tp.ui.leap'); assert.deepEqual(await ev('[__tp.ui.leap.id,__tp.ui.enc,__tp.ui.toastUntil]'), ['w1', null, 0], 'first it jumps, no words');
  await sleep(200); await shot('leap1'); await sleep(600); await shot('leap2'); await until(`__tp.ui.enc&&__tp.ui.enc.id==='w1'`, 4000);
  await put([], `__tp.ui.enc=null;__tp.game.world.paths=[];`); await send1('path', '__tp.ui.gain'); assert.deepEqual(await ev('[__tp.ui.gain.item,__tp.ui.toastUntil,__tp.ui.tripAsk.slice(0,3)]'), ['path', 0, 'go:']);
  await ev(`__tp.ui.tripAsk='';__tp.ui.gain.until=Date.now()+1500`); await sleep(400); await shot('new-path');
  await put([], `__tp.ui.gain=null;for(const q of __tp.trek.things())if(q.kind==='bush')__tp.game.world.nodes.entrance.bushes[q.id]=Date.now()/1000+9e5;`); await send1('bush', '__tp.ui.gain'); assert.deepEqual(await ev('[__tp.ui.gain.item,__tp.ui.toastUntil]'), ['empty', 0]); await sleep(400); await shot('empty-bush');
  assert.equal(errors.length, t0, errors.slice(t0).join());
});
test('explore: the app shows what helps with low HP or when tired: a glowing button, no words over the place', opt, async () => {
  await seed(v3()); await open(); await okNews(); const t0 = errors.length;
  await ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=90;p.sleeping=false;G.bag={oran:2};G.startTrip('entrance');__tp.trek.enter('entrance');__tp.goTo('trip');G.world.trip.hp=1})()`); await sleep(300); await shot('help-hp');
  await tap(139, 368); assert.equal(await ev('__tp.ui.screen'), 'bag', 'the berry beside the bag opens it');
  await ev(`(()=>{const G=__tp.game;G.world.trip.hp=999;G.companion.energy=20;__tp.goTo('trip')})()`); await sleep(300); await shot('help-tired');
  await tap(327, 368); assert.equal(await ev('__tp.ui.tripAsk'), 'leave', 'the lightning beside the house asks to go home');
  assert.equal(errors.length, t0, errors.slice(t0).join());
});
test('explore: playing and a berry make a friend that joins; a beaten one is captured; four is full', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const wild = (id, o) => `{id:'${id}',dex:10,lv:3,type:'bug',behavior:'curious',hidden:false,spot:0,until:Date.now()/1000+3600,friend:0,socialAt:0,fed:0,...${JSON.stringify(o || {})}}`;
  await ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=90;p.sleeping=false;G.bag.pecha=2;G.pets=[p,...G.pets.filter((q)=>q!==p).slice(0,1)];G.startTrip('entrance');__tp.trek.enter('entrance');__tp.goTo('trip');
    Object.assign(G.world.nodes.entrance??={bushes:{}},{wild:[${wild('w1')}],finds:[],next:Date.now()/1000+3600,seq:1});__tp.trek.seen=0})()`);
  await until('__tp.trek.mobs.size===1');
  const n0 = await ev('__tp.game.pets.length'), fr = () => ev(`(__tp.game.world.nodes.entrance.wild.find((x)=>x.id==='w1')||{}).friend`);
  await ev(`__tp.ui.enc={id:'w1',view:'card'}`);
  await tap(152, 238); assert.deepEqual(await ev('[__tp.ui.enc,__tp.trek.state]'), [null, 'social'], 'PLAY: they play, the card is away');
  assert.equal(await fr(), 0, 'not yet'); await until('!!__tp.ui.enc', 8000); assert.equal(await fr(), 1, 'one heart, and the card is back');
  await tap(152, 238); await sleep(300); assert.deepEqual([await fr(), await ev('__tp.trek.state==="social"')], [1, false], 'not again right away');
  await tap(312, 238); assert.deepEqual([await fr(), await ev('__tp.game.bag.pecha')], [2, 1]);
  await tap(312, 238); assert.deepEqual([await fr(), await ev('__tp.game.bag.pecha||0')], [3, 0]);
  await tap(312, 238); assert.equal(await fr(), 3);
  await sleep(200); await shot('meet-ready'); await tap(233, 238); assert.equal(await ev('__tp.ui.enc.view'), 'join'); await sleep(200); await shot('join'); await tap(312, 325); assert.deepEqual(await ev('[__tp.ui.enc.view,__tp.game.pets.length]'), ['card', n0], 'NOT NOW: it keeps waiting');
  await tap(233, 268); await tap(154, 325);
  // it joined and is saved before anything is shown; then the two celebrate (no ball) and it leaves for the pasture
  assert.deepEqual(await ev(`(()=>{const G=__tp.game,p=G.pets[G.pets.length-1];return [G.pets.length,p.speciesId,p.lv,p.ctype,G.pasture.includes(p),__tp.ui.enc,G.world.nodes.entrance.wild.length,G.companion.away]})()`), [n0 + 1, 10, 3, 'bug', true, null, 0, true]);
  assert.equal(JSON.parse(await ev(`localStorage.getItem('tp.save7')`)).pets.length, n0 + 1, 'written before the scene');
  assert.deepEqual(await ev(`[__tp.ui.join.kind,__tp.trek.mobs.has('w1')]`), ['trip', true]);
  await sleep(1100);
  assert.deepEqual(await ev(`[__tp.expr.of('ww1',Date.now())?.kind,__tp.trek.a.pose?.act,__tp.ui.join.mb.pose?.act]`), ['joined', 'celebrate', 'celebrate'], 'both show their portraits and celebrate');
  await until('!__tp.ui.join', 4000);
  assert.deepEqual(await ev(`[__tp.trek.mobs.has('w1'),__tp.game.pets.length,__tp.trek.state]`), [false, n0 + 1, 'idle'], 'gone to the pasture, once');
  // one beaten in a fight: CAPTURE or CONTINUE has to be tapped
  await ev(`(()=>{__tp.game.world.nodes.entrance.wild=[${wild('w2', { dex: 13, lv: 2, behavior: 'territorial' })}];__tp.trek.seen=0;__tp.ui.enc={id:'w2',view:'vs'}})()`);
  await tap(298, 376); assert.equal(await ev('__tp.ui.bt.won'), true);
  await ev('__tp.ui.bt.fast=true'); await until(`__tp.ui.bt.phase==='end'&&__tp.ui.bt.clock-__tp.ui.bt.endAt>2300`, 30000);
  await tap(233, 150); assert.equal(await ev('__tp.ui.screen'), 'battle');
  await sleep(200); await shot('catch'); await tap(165, 328);
  assert.deepEqual(await ev(`(()=>{const G=__tp.game,p=G.pets[G.pets.length-1];return [G.pets.length,p.speciesId,p.lv,p.ctype,G.world.trip.offer,G.world.trip.joined]})()`), [n0 + 2, 13, 2, '', null, [10, 13]]);
  // the capture is shown after it is saved: the ball, three shakes, the card. Taps hurry it and change nothing.
  assert.equal(JSON.parse(await ev(`localStorage.getItem('tp.save7')`)).pets.length, n0 + 2, 'written before the ball flies');
  assert.deepEqual(await ev(`[__tp.ui.screen,!!__tp.ui.bt.cap,__tp.ui.bt.cap.dex]`), ['battle', true, 13]);
  for (let i = 0; i < 2; i++) await tap(233, 150);
  assert.ok(await ev(`__tp.ui.bt.cap.scene.at(Date.now())>=4000`), 'two taps: the card');
  assert.equal(await ev('__tp.game.pets.length'), n0 + 2, 'no second Weedle from the taps');
  await tap(233, 150);
  // Weedle has two types: the player is asked, as after hatching, and may decide later
  await until(`__tp.ui.screen==='type'`, 5000); assert.equal(await ev('__tp.ui.type.uid===__tp.game.pets[__tp.game.pets.length-1].uid'), true);
  await tap(142, 383); assert.equal(await ev('__tp.ui.screen'), 'trip');
  // the pasture has them; the habitat still shows "exploring"
  await ev(`__tp.goTo('pasture')`); await sleep(400); assert.equal(await ev('__tp.game.pasture.length'), n0 + 1); await ev(`__tp.goTo('trip')`);
  // team and PC full: nobody is taken and nobody released
  await ev(`(()=>{const G=__tp.game;while(G.pets.length<4){const e=G.newPet();e.newEgg(G.ownedSpecies(e));e.lastSeenEpoch=Math.floor(Date.now()/1000);G.pets.push(e)}    G.world.nodes.entrance.wild=[${wild('w3', { friend: 3 })}];__tp.trek.seen=0;__tp.ui.enc={id:'w3',view:'join'}})()`);
  await sleep(600); if (process.env.SHOTS) (await import('node:fs')).writeFileSync(`${process.env.SHOTS}/pc-join.png`, Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64'));
  await ev('(()=>{const G=__tp.game;while(G.pcRoom()){const e=G.newPet();e.joinWild(1,2);G.box.push(e)}})()');
  const uids = await ev('__tp.game.pets.map((p)=>p.uid)');
  await tap(154, 325); assert.deepEqual(await ev('[__tp.game.pets.map((p)=>p.uid),__tp.ui.enc.view,__tp.game.world.nodes.entrance.wild[0].friend]'), [uids, 'join', 3]);
  await ev('__tp.game.flush()'); await open();
  assert.deepEqual(await ev('[__tp.game.pets.length,__tp.game.pets.filter((p)=>p.speciesId===10||p.speciesId===13).map((p)=>p.lv).sort()]'), [4, [2, 3]]);
});

test('explore: the app was closed: one summary on the expedition; a wild friend that came home may join', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=100;p.sleeping=false;G.pets=[p,...G.pets.filter((q)=>q!==p).slice(0,2)];G.startTrip('entrance');
    Object.assign(G.world.nodes.entrance??={bushes:{}},{wild:[{id:'w1',dex:16,lv:4,type:'flying',behavior:'friendly',hidden:false,spot:0,until:Date.now()/1000+9e5,friend:3,socialAt:0,fed:0}],finds:[],next:Date.now()/1000+60,seq:1});G.flush()})()`);
  // the app is closed for `min` minutes: every time in the save moves back
  const closedFor = async (min, change = '') => {
    await ev(`(()=>{${change};__tp.game.flush()})()`);
    const o = JSON.parse(await ev(`localStorage.getItem('tp.save7')`)), sec = min * 60;
    o.yard.seen -= sec; for (const p of o.pets) p.lastSeenEpoch -= sec; if (o.explore.trip) o.explore.trip.since -= sec;
    for (const n of Object.values(o.explore.nodes)) { for (const k of Object.keys(n.bushes)) n.bushes[k] -= sec; if (n.next) n.next -= sec; for (const x of n.wild || []) { x.socialAt -= sec; } for (const f of n.finds || []) f.until -= sec; }
    await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(300);
    await ev(`localStorage.setItem('tp.save7',${JSON.stringify(JSON.stringify(o))})`); await open();
  };
  await closedFor(90);
  const a = await ev('__tp.game.world.trip.away'), bag = await ev('__tp.game.bag');
  assert.ok(a && Object.keys(a.items).length > 0, 'it found berries meanwhile'); assert.deepEqual(a.items, bag);
  assert.deepEqual(await ev('[__tp.ui.screen,__tp.game.world.trip.area,__tp.game.world.trip.fights,__tp.game.pets.length,__tp.game.companion.energy]'), ['world', 'entrance', 0, 3, 70]);
  // the habitat hints at it; the list is on the expedition screen, once
  await tap(233, 234); assert.equal(await ev('__tp.ui.screen'), 'trip'); await sleep(300);
  await tap(233, 300); assert.equal(await ev('__tp.game.world.trip.away'), null, 'seen');
  await ev('__tp.game.flush()'); await open(); assert.equal(await ev('__tp.game.world.trip.away'), null, 'not told twice'); assert.deepEqual(await ev('__tp.game.bag'), bag);
  // later it gets tired while nobody looks: home, with the friend that wanted to join
  await closedFor(40, '__tp.game.companion.energy=18');
  assert.deepEqual(await ev('[__tp.game.world.trip,__tp.game.world.report.reason,__tp.game.world.report.guest,__tp.game.companion.away,__tp.ui.screen]'), [null, 'tired', { id: 'w1', dex: 16, lv: 4 }, false, 'world']);
  // it is there beside the companion first, both pleased; a tap brings the card at once
  await until(`__tp.ui.join&&__tp.ui.join.kind==='guest'`, 3000);
  assert.deepEqual(await ev(`(()=>{const j=__tp.ui.join,a=__tp.actors.get(__tp.game.companion.uid);return [j.phase,j.dex,Math.round(Math.abs(j.g.x-a.x)),__tp.game.pets.length]})()`), ['arrive', 16, 58, 3], 'beside it, not yet one of yours');
  await tap(233, 200); assert.deepEqual(await ev('[!!__tp.game.world.report.guest,__tp.ui.join.phase]'), [true, 'ask'], 'it waits for a yes or a no');
  await tap(154, 325); assert.deepEqual(await ev('(()=>{const G=__tp.game,p=G.pets[G.pets.length-1];return [G.pets.length,p.speciesId,p.lv,G.world.report.guest,G.world.report.joined]})()'), [4, 16, 4, null, [16]]);
  assert.equal(await ev('__tp.ui.join.phase'), 'yes', 'a short celebration, then it leaves for the pasture');
  await sleep(700); assert.equal(await ev(`__tp.expr.of('guest',Date.now())?.kind`), 'joined');
  await until(`__tp.ui.screen==='type'`, 5000); await tap(142, 383);  // Pidgey has two types: later
  await tap(233, 233); assert.equal(await ev('__tp.game.world.report'), null);
  await ev('__tp.game.flush()'); await open(); assert.deepEqual(await ev('[__tp.game.pets.length,__tp.game.world.report,__tp.game.world.trip]'), [4, null, null]);
});

test('pasture: guard practice with Pokeballs: a guarded side stops the ball, the other one hits', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const T=__tp,p=T.game.companion;p.energy=90;p.sleeping=false;T.startTraining(p,'def');const q=T.ui.train.game;q.balls.forEach((b,i)=>{b.side=['left','top','right'][i%3]});q.state='play';q.t=0})()`);
  await until(`__tp.ui.train.game.t>1200`, 4000); await shot('guard'); await tap(60, 230); await until(`__tp.ui.train.game.balls[1].result!==''`, 4000);
  assert.deepEqual(await ev('__tp.ui.train.game.balls.slice(0,2).map((b)=>b.result)'), ['block', 'miss']); await sleep(60); await shot('guard-hit');
});
test('pasture: Chansey tosses snacks: good food fills the heart, yucky food makes sick', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const T=__tp,p=T.game.companion;p.energy=90;p.sleeping=false;T.startTraining(p,'hp')})()`); await until(`__tp.ui.train.game.t>900`, 4000); await shot('hp-ready');
  await ev(`(()=>{const q=__tp.ui.train.game;q.foods.length=4;[['oran',0],['bone',1],['egg',2],['rotten',3]].forEach(([k,s],i)=>Object.assign(q.foods[i],{kind:k,spot:s,bad:k==='bone'||k==='rotten',at:100+i*150,stay:4000}));q.state='play';q.t=0})()`);
  await until(`__tp.ui.train.game.t>600`, 3000); await shot('hp-fly'); await until(`__tp.ui.train.game.t>1400`, 3000);
  await tap(233 - 142, 228 - 34); assert.equal(await ev('__tp.ui.train.game.fill'), 1); await sleep(330); await shot('hp-eat'); await tap(233 - 128, 228 + 58); assert.equal(await ev('__tp.ui.train.game.fill'), 3);
  await tap(233 + 142, 228 - 34); assert.deepEqual(await ev('[__tp.ui.train.game.fill,__tp.ui.train.game.sick>0]'), [1.5, true]); await sleep(150); await shot('hp-sick');
});
test('stat card: five pages, the details behind "...", and words for the pictures', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const page = (n, sub = '') => ev(`(()=>{__tp.toast('-');__tp.ui.toastUntil=0;__tp.ui.cardPage=${n};__tp.ui.cardSub='${sub}'})()`), says = async (x, y, re) => { await tap(x, y); assert.match(await ev('__tp.ui.toast'), re); };
  await ev(`(()=>{const p=__tp.game.companion;p.energy=80;p.sleeping=false;p.weight=95;Object.assign(p.train,{hp:12,atk:50,def:8,spe:30});p.settleType();__tp.ui.cardUid=p.uid;__tp.ui.screen='card'})()`);
  await page(0); await sleep(900); await shot('card0'); await says(102, 200, /Too heavy/); await tap(396, 306); assert.equal(await ev('__tp.ui.cardSub'), 'about'); await sleep(2500); await shot('card-about');
  await swipe(330, 200, 120, 200); assert.deepEqual(await ev('[__tp.ui.cardSub,__tp.ui.cardPage]'), ['', 0], 'a swipe leaves the details, not the page');
  await swipe(330, 200, 120, 200); assert.equal(await ev('__tp.ui.cardPage'), 1); await sleep(300); await shot('card1'); await says(233, 146, /XP/);
  await page(2); await sleep(200); await shot('card2'); await tap(396, 306); assert.equal(await ev('__tp.ui.cardSub'), 'numbers'); await sleep(200); await shot('card-numbers'); await tap(233, 411);
  await tap(130, 287); assert.equal(await ev('__tp.ui.cardSub'), 'auto'); await sleep(200); await shot('card-auto'); await tap(233, 411); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.cardSub,__tp.ui.cardPage]'), ['card', '', 2]);
  await page(3); await sleep(200); await shot('card3');
  await tap(233, 266); assert.equal(await ev('__tp.ui.kit.slot'), 2); await sleep(200); await shot('card-pick'); await tap(233, 107); assert.equal(await ev('typeof __tp.ui.kit.move'), 'string'); await sleep(200); await shot('card-tell');
  assert.deepEqual(await ev(`(async()=>{const {BOOK}=await import('./js/movebook.js'),V=await import('./js/combatui.js'),{textW}=await import('./js/gfx.js');return Object.values(BOOK).filter((m)=>{const l=V.moveLines(m),d=V.does(m);return l.looks.length>2||l.does.length>2||l.looks.some((s)=>textW(s,2.35)>330)||l.does.some((s)=>textW(s,1.95)>274)||(d&&!d[1])||(!m.pow&&!d)}).map((m)=>m.id)})()`), [], 'what every move does fits');
  await tap(233, 411); await tap(233, 411); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.kit]'), ['card', null], 'back, one step at a time');
  await ev('__tp.RULES.v2.on=false'); await tap(233, 312); assert.deepEqual(await ev('[__tp.ui.cardSub,__tp.ui.cardMove]'), ['move', 2]); await sleep(200); await shot('card-move'); await tap(233, 411); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.cardSub]'), ['card', '']); await ev('__tp.RULES.v2.on=true');
  await page(4); await sleep(200); await shot('card4'); await says(86, 124, /LEVEL 10/); await says(160, 316, /Won 12, lost 6/);
  await tap(30, 233); assert.equal(await ev('__tp.ui.screen'), 'card', 'a tap beside things keeps it open');
  await page(1); await ev(`__tp.game.companion.lv=40`); await sleep(200); await shot('card1-ready');
  await page(2); await tap(233, 341); assert.equal(await ev('__tp.ui.screen'), 'train'); await ev(`__tp.ui.screen='card'`); await tap(233, 411); assert.equal(await ev('__tp.ui.screen'), 'world');
});
test('the battery: nothing in a browser; told by the device it is in the menu, and at home only when nearly empty', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const at = (scr, y) => ev(`(async()=>{__tp.ui.toastUntil=0;__tp.ui.screen='${scr}';__tp.ui.appsPage=0;await new Promise((r)=>setTimeout(r,250));const c=document.querySelector('canvas'),k=c.width/466;return [...c.getContext('2d').getImageData(Math.round(217*k),Math.round(${y}*k),1,1).data].slice(0,3)})()`);
  const none = await at('apps', 25), red = (c) => c[0] > 180 && c[1] < 90;
  await ev('__battery(72,false)'); const some = await at('apps', 25); assert.notDeepEqual(some, none); assert.ok(some[1] > some[0], 'green'); await shot('battery-menu'); await at('world', 28); await shot('battery-home');
  await ev('__battery(20,false)'); assert.ok(!red(await at('world', 28)), 'not yet low'); await ev('__battery(19,true)'); assert.ok(!red(await at('world', 28)), 'on the cable');
  await ev('__battery(19,false)'); const M = `import('./js/battery.js').then((m)=>[m.batteryLow(),m.battery.pct])`; assert.deepEqual(await ev(M), [true, 19]); await at('world', 28); await shot('battery-low');
  await ev('__battery(-1,false)'); assert.deepEqual(await ev(M), [false, -1]); assert.deepEqual(await at('apps', 25), none);
});
test('settings: sound, credits on their own page, back', opt, async () => {
  await seed(v3()); await open(); await okNews(); await ev(`__tp.ui.screen='settings'`); await sleep(200); await shot('settings');
  await tap(233, 288); assert.equal(await ev('__tp.ui.credits'), true); await sleep(200); await shot('credits'); await tap(233, 338); assert.equal(await ev('__tp.ui.resetAsk'), false, 'nothing behind the credits');
  await tap(233, 411); assert.deepEqual(await ev('[__tp.ui.credits,__tp.ui.screen]'), [false, 'settings']); await tap(233, 188); assert.equal(await ev('__tp.ui.screen'), 'faces');
  await ev(`__tp.ui.screen='settings'`); await tap(233, 411); assert.equal(await ev('__tp.ui.screen'), 'world');
});
test('explore: dark shapes until met, kept over a reload; the training menu; while you were away', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const G=__tp.game;G.companion.sleeping=false;G.companion.energy=90;G.world.areas=['entrance','trail'];G.world.met=[13,43];G.save();G.flush();__tp.ui.screen='explore'})()`); await sleep(900); await shot('explore');
  assert.deepEqual(JSON.parse(await ev(`localStorage.getItem('tp.save7')`)).explore.met, [13, 43]);
  await ev(`(()=>{const G=__tp.game;G.startTrip('entrance');Object.assign(G.world.nodes.entrance??={bushes:{}},{wild:[{id:'w1',dex:19,lv:4,type:'normal',behavior:'curious',hidden:false,spot:0,until:Date.now()/1000+9e5,friend:0,socialAt:0,fed:0}],finds:[],next:Date.now()/1000+9e5,seq:1});G.world.trip.away=null;__tp.goTo('trip')})()`);
  await until('__tp.game.world.met.includes(19)', 5000); await ev(`__tp.ui.screen='explore'`); await sleep(300); await shot('explore-trip'); await ev(`__tp.goTo('trip')`);
  await ev(`__tp.game.world.trip.away={since:0,items:{oran:3,pecha:1},paths:['trail'],seen:[10,16],friends:[19]}`); await sleep(700); await shot('away-trip'); await tap(233, 233); assert.equal(await ev('__tp.game.world.trip.away'), null);
  await ev(`__tp.game.world.trip.hp=1;__tp.trek.reset()`); await sleep(200); await shot('trip-low');
  await ev(`(()=>{const G=__tp.game;G.endTrip('home');G.world.report=null;__tp.goTo('world');Object.assign(G.companion.train,{hp:12,atk:50,def:8,spe:30});__tp.ui.trainUid=G.companion.uid;__tp.ui.screen='apps'})()`); await tap(...await app('train')); await sleep(200); await shot('train-menu'); await tap(20, 233); assert.equal(await ev('__tp.ui.screen'), 'train'); await tap(233, 411); assert.equal(await ev('__tp.ui.screen'), 'world');
  const news = (list, n) => ev(`__tp.game.player.news={kind:'gearAway',mins:505,list:${JSON.stringify(list)}}`).then(() => sleep(700)).then(() => shot(n));
  await news([{ uid: 1, fun: 3, rest: 2, wash: 1, train: 1, pts: { hp: 1, atk: 2, def: 1, spe: 12 } }, { uid: 2, fun: 1, rest: 0, wash: 0, train: 1, pts: { hp: 0, atk: 0, def: 0, spe: 1 } }], 'away-gear'); await tap(233, 392); assert.equal(await ev('__tp.game.player.news'), null);
  await news([{ uid: 1, fun: 3, rest: 0, wash: 0, train: 0, pts: { hp: 0, atk: 0, def: 0, spe: 0 } }], 'away-fun'); await tap(233, 392);
});
test('home again: the card in pictures, with much, little and nothing to tell', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const card = async (o, n) => { await ev(`__tp.game.world.report=${JSON.stringify({ uid: 1, reason: 'home', area: 'entrance', mins: 9, found: {}, wins: 0, joined: [], guest: null, away: null, ...o })}`); await sleep(900); await shot(n); await tap(233, 233); assert.equal(await ev('__tp.game.world.report'), null); };
  await card({ reason: 'tired', found: { oran: 3, pecha: 1, sitrus: 12 }, wins: 2, joined: [16], away: { items: {}, paths: ['trail'], seen: [10, 13], friends: [19] } }, 'home-much');
  await card({ reason: 'fainted', found: { oran: 1 }, joined: [16] }, 'home-little'); await card({}, 'home-nothing');
});
test('stat card: badges for stats trained to the top, and one just earned', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const T=__tp,p=T.game.companion;Object.assign(p.train,{hp:0,atk:50,def:0,spe:50});T.ui.cardUid=p.uid;T.ui.cardPage=0;T.ui.screen='card'})()`); await sleep(600); await shot('badge1');
  await tap(364, 207); await sleep(150); await shot('badge-toast'); await ev(`(()=>{const p=__tp.game.companion;Object.assign(p.train,{hp:50,atk:0,def:50,spe:0});__tp.ui.cardPage=0})()`); await sleep(2500); await shot('badge2'); await ev('__tp.ui.cardPage=2'); await sleep(200); await shot('badge-stats');
  await ev(`(()=>{const T=__tp,p=T.game.companion;Object.assign(p.train,{hp:0,atk:10,def:46,spe:0});p.energy=90;p.sleeping=false;T.startTraining(p,'def');const q=T.ui.train.game;q.balls.forEach((x)=>{x.result='block'});q.blocked=q.balls.length;q.done=true})()`);
  await until('!!__tp.ui.train.result', 4000); await sleep(200); await shot('badge-won'); assert.equal(await ev('__tp.game.companion.train.def'), 50);
});
test('capture: the offer card after a reload plays the capture too; closing the app in the middle keeps the Pokemon, once', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=90;p.sleeping=false;G.pets=[p,...G.pets.filter((q)=>q!==p).slice(0,2)];G.startTrip('entrance');G.world.trip.offer={id:'w9',dex:19,lv:3};G.flush()})()`);
  const n0 = await ev('__tp.game.pets.length');
  await open(); await ev(`__tp.goTo('trip')`); await sleep(300);
  await tap(154, 325);  // CAPTURE on the card that waited on the expedition screen
  assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.bt.cap.dex,__tp.game.pets.length,__tp.game.world.trip.offer]'), ['battle', 19, n0 + 1, null]);
  await sleep(1300);  // the ball is in the air: the app is closed
  await open();
  assert.deepEqual(await ev(`[__tp.game.pets.length,__tp.game.pets.filter((p)=>p.speciesId===19).length,__tp.game.world.trip.offer,!!__tp.ui.bt]`), [n0 + 1, 1, null, false]);
  await ev(`__tp.goTo('trip')`); await sleep(300); await tap(154, 325);
  assert.equal(await ev('__tp.game.pets.length'), n0 + 1, 'nothing to capture twice');
});

test('expressions: the companion thinks of food and shows a face when petted, in portraits; two that play show theirs together; cards show a face', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const me = `'p'+__tp.game.companion.uid`, shown = (who) => `(()=>{const e=__tp.expr.of(${who},Date.now());return e?[e.kind,e.small]:null})()`;
  await ev(`(()=>{const {game,actors,expr}=__tp,p=game.companion,a=actors.get(p.uid);Object.assign(p,{speciesId:25,sleeping:false,fullness:10,hygiene:80,energy:80,joy:80});a.mode=0;a.until=Date.now()+60000;a.x=233;a.y=260;expr.feelAt.clear()})()`);
  await until(`!!${shown(me)}`, 8000);
  assert.deepEqual(await ev(shown(me)), ['hungry', false], 'a need: a thought bubble with its portrait');
  assert.equal(await ev(`'say' in __tp.actors.get(__tp.game.companion.uid)`), false, 'no words');
  await until(`[...__tp.faceCache.values()].some((f)=>f&&f.loaded&&f.has('Worried'))`);   // its portraits came with its sprites
  // the bubble is on the screen: white pixels above its head that are not there without it
  const white = `(()=>{const c=document.getElementById('screen'),k=c.width/466,d=c.getContext('2d').getImageData(200*k|0,140*k|0,66*k|0,70*k|0).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]>245&&d[i+1]>245&&d[i+2]>245)n++;return n})()`;
  await ev(`(()=>{const e=__tp.expr;e.clear();e.cool.clear();e.show(${me},'hungry',Date.now(),{ms:30000})})()`);  // long enough to look at
  await sleep(400); const withBubble = await ev(white);
  await ev('__tp.game.companion.fullness=80;__tp.expr.clear()'); await sleep(250); assert.ok(withBubble - await ev(white) > 150, 'a bubble is drawn'); await ev('__tp.game.companion.fullness=10;__tp.expr.clear()');
  await ev(`__tp.expr.show(${me},'hungry',Date.now(),{cool:0})`);  // petting answers at once, also while it shows a need
  assert.equal(await ev(`(()=>{const e=__tp.expr,p=__tp.game.companion;let n=0;for(let t=Date.now();t<Date.now()+50000;t+=500)if(e.feel('p'+p.uid,p,t))n++;return n})()`), 0, 'the same need does not come back within a minute');
  // petting: tap it (its buttons open), tap it again
  await tap(233, 235); await tap(233, 235);
  assert.equal((await ev(shown(me)))[0], 'petted');
  await ev(`__tp.game.companion.fullness=80`);
  // out exploring: playing with a wild one, both portraits; a third one only gets its symbol
  const wild = (id, o) => `{id:'${id}',dex:16,lv:3,type:'flying',behavior:'friendly',hidden:false,spot:0,until:Date.now()/1000+3600,friend:0,socialAt:0,fed:0,...${JSON.stringify(o || {})}}`;
  await ev(`(()=>{const G=__tp.game,p=G.companion;p.energy=90;p.sleeping=false;__tp.ui.sel=0;G.startTrip('entrance');__tp.trek.enter('entrance');__tp.goTo('trip');Object.assign(__tp.RULES.explore.auto,{gather:0,path:0,rustle:0,social:0});
    Object.assign(G.world.nodes.entrance??={bushes:{}},{wild:[${wild('w1')},${wild('w2', { dex: 13, behavior: 'territorial' })}],finds:[],next:Date.now()/1000+3600,seq:2});__tp.trek.seen=0;__tp.trek.nextIdea=Date.now()+9e6})()`);
  await ev(`__tp.expr.cool.set('ww2:territorial',Infinity)`);  // if they come near it, it would warn them just now
  await until('__tp.trek.mobs.size===2');
  assert.equal(await ev(`__tp.trek.play('w1',Date.now())`), true);
  await until(`!!${shown(me)}&&!!${shown(`'ww1'`)}`, 4000);
  assert.deepEqual(await ev(`(()=>{const pair=[${shown(me)},${shown(`'ww1'`)}],e=__tp.expr.show('ww2','curious',Date.now());return [...pair,!!e&&e.small,__tp.expr.list.filter((x)=>!x.small&&!x.cut).length]})()`),
    [['social', false], ['social', false], true, 2]);
  await until(`__tp.trek.state!=='social'`, 8000);
  // the card of a wild Pokemon: its face, no sentence about its mood; feeding shows on the card, with no words
  await ev(`(()=>{__tp.game.bag.pecha=1;__tp.ui.enc={id:'w1',view:'card'}})()`); await sleep(300);
  await tap(312, 238); assert.equal(await ev(`__tp.ui.enc.fedUntil>Date.now()&&__tp.ui.toastUntil<Date.now()`), true);
  await ev(`__tp.ui.enc={id:'w2',view:'card'}`); await sleep(300); await ev(`__tp.ui.enc=null`);
  // leaving the screen empties the bubbles
  await ev(`(()=>{__tp.expr.show(${me},'discover',Date.now());__tp.ui.screen='apps'})()`); await sleep(200); assert.equal(await ev('__tp.expr.list.length'), 0);
  await ev(`(()=>{__tp.game.endTrip('home');__tp.goTo('world');__tp.game.dismissReport&&__tp.game.world.report&&__tp.game.dismissReport()})()`);
});
test('pasture: no words; a petted Pokemon shows a face, and two that meet to play show theirs together', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`__tp.goTo('pasture')`); await sleep(600);
  const uid = await ev(`__tp.game.pasture.find((p)=>!p.isEgg()&&!p.sleeping)?.uid`);
  assert.ok(uid, 'somebody awake in the pasture');
  await ev(`(()=>{const p=__tp.game.pets.find((q)=>q.uid===${'${uid}'});p.sleeping=false;const a=__tp.actors.get(p.uid);a.mode=0;a.tx=a.x;a.ty=a.y;a.until=Date.now()+60000})()`.replace('${uid}', uid));
  await ev(`(()=>{const G=__tp.game;let i=0;for(const p of G.pasture){Object.assign(p,{fullness:90,hygiene:90,energy:90,joy:90});__tp.yardLife.drop(p.uid);const a=__tp.actors.get(p.uid),[x,y]=p.uid===${uid}?[290,300]:[100+30*i++,260];Object.assign(a,{x,y,tx:x,ty:y,mode:0,until:Date.now()+60000})}})()`);  // nobody walks in front of it
  const [x, y] = await ev(`(()=>{const a=__tp.actors.get(${uid});return [a.x,a.y-20]})()`);
  await tap(x, y); await tap(x, y);
  assert.ok(['petted', 'liked'].includes(await ev(`__tp.expr.of('p${uid}',Date.now())?.kind`)), 'a face, in the pasture too');
  // two meet to play: both faces at once (the pasture's play, play.js)
  const two = await ev(`__tp.game.pasture.filter((p)=>!p.isEgg()).slice(0,2).map((p)=>p.uid)`);
  if (two.length === 2) {
    await ev(`(()=>{const e=__tp.expr,n=Date.now();e.clear();e.show('p${two[0]}','greet',n,{with:'p${two[1]}'});e.show('p${two[1]}','friendly',n,{with:'p${two[0]}'})})()`);
    assert.equal(await ev(`__tp.expr.active(Date.now()).filter((x)=>!x.small).length`), 2);
  }
  assert.equal(await ev(`[...__tp.actors.values()].some((a)=>'say' in a)`), false, 'nobody keeps a line to say');
});

test('mart and equipment: buy (once per tap), not enough money, arrange a spot, tap it to suggest, passive training switches', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const money = () => ev('__tp.game.purse.money');
  assert.equal(await money(), 250);
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('mart')); assert.equal(await ev('__tp.ui.screen'), 'mart');
  await sleep(300); await shot('mart'); await tap(150, 160); assert.equal(await ev('__tp.ui.mart.ask'), 'ball'); await shot('mart-one');
  await tap(140, 330); await tap(140, 330);  // a double tap buys one
  assert.equal(await money(), 200); assert.equal(await ev('__tp.game.gear.own.ball'), 1);
  assert.equal(JSON.parse(await ev(`localStorage.getItem('tp.save7')`)).purse.money, 200, 'written at once');
  await sleep(600); await ev('__tp.game.purse.money=20'); await shot('mart-own'); await tap(140, 330);
  assert.deepEqual([await money(), await ev('__tp.game.gear.own.ball')], [20, 1], 'not enough money: nothing changes');
  await tap(335, 330); assert.equal(await ev('__tp.ui.mart.ask'), ''); await tap(348, 388); assert.equal(await ev('__tp.ui.mart.page'), 1); await tap(118, 388); assert.equal(await ev('__tp.ui.mart.page'), 0);
  await ev('__tp.game.bag={oran:7,pecha:4,sitrus:2};__tp.game.purse.money=0'); await tap(296, 70); assert.equal(await ev('__tp.ui.mart.tab'), 'sell'); await sleep(200); await shot('mart-sell'); await tap(150, 160); assert.equal(await ev('__tp.ui.mart.ask'), 'sell:oran'); await shot('mart-sell-one');
  await tap(154, 254); const one = await money(); assert.deepEqual([await ev('__tp.game.bag.oran'), one > 0], [6, true]); await sleep(600); await tap(312, 254); assert.deepEqual([await ev('__tp.game.bag.oran||0'), await money(), await ev('__tp.ui.mart.ask')], [0, one * 7, '']); await sleep(600); await ev('__tp.game.purse.money=20');
  // put it in the habitat
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('items'));
  assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.arrange.where]'), ['world', 'home']);
  const [sx, sy] = await ev('__tp.gearSlots(__tp.currentScene())[0]');
  await tap(sx, sy - 10); assert.equal(await ev('__tp.ui.arrange.menu'), 'pick'); await shot('arrange-pick');
  await tap(150, 150); assert.equal(await ev('__tp.game.gear.home[0]'), 'ball');
  await tap(233, 402); assert.equal(await ev('__tp.ui.arrange'), null);
  await sleep(300);
  // tapping it: the companion goes over to play
  await ev(`(()=>{const p=__tp.game.companion;p.sleeping=false;p.gearCd={fun:0,rest:0,wash:0,train:0};const [x]=__tp.gearSlots(__tp.currentScene())[0];Object.assign(__tp.actors.get(p.uid),{x:x<233?320:146,y:300,mode:0})})()`);  // not on top of the piece: a tap there would be for the Pokemon
  await tap(sx, sy - 12);
  assert.equal(await ev(`(__tp.homeGear.task(__tp.game.companion.uid)||{}).id`), 'ball');
  // and back into storage
  await ev(`__tp.ui.screen='apps'`); await tap(...await app('items')); await tap(sx, sy - 10);
  assert.equal(await ev('__tp.ui.arrange.menu'), 'slot');
  await sleep(200); await shot('spot-menu'); await tap(312, 262); assert.deepEqual(await ev('[__tp.game.gear.home[0],__tp.game.gear.own.ball]'), [null, 1]);
  await tap(233, 402);
  // passive training: off until the player turns it on, a stat at a time
  const uid = await ev('__tp.game.companion.uid');
  await ev(`(()=>{__tp.ui.cardUid=${uid};__tp.ui.screen='card';__tp.ui.cardPage=2;__tp.ui.cardSub='auto'})()`);
  assert.equal(await ev('__tp.game.companion.pt.on'), false);
  await tap(326, 190); assert.equal(await ev('__tp.game.companion.pt.atk'), false, 'stats wait for the main switch');
  await tap(233, 411); assert.equal(await ev('__tp.ui.cardSub'), ''); await tap(268, 287); assert.equal(await ev('__tp.ui.cardSub'), 'auto', 'on, nothing chosen yet: it asks what'); await tap(326, 190);
  assert.deepEqual(await ev('[__tp.game.companion.pt.on,__tp.game.companion.pt.atk,__tp.game.companion.pt.def]'), [true, true, false]);
  await open(); assert.deepEqual(await ev('[__tp.game.companion.pt.on,__tp.game.companion.pt.atk]'), [true, true]);
  // every app tile is still inside the round screen
  const tiles = await ev(`['mart','items','settings','battle','pasture'].map((id)=>__tp.appSpot(id))`);
  for (const [x, y] of tiles) assert.ok(Math.hypot(x - 233, y - 233) < 190, `a tile at ${x},${y}`);
});
test('the world: ten regions on a map, landmarks, the journal, candy, the special one, by hand', opt, async () => {
  const t0 = errors.length, C = `for(const p of __tp.game.pets)p.natKnown=true;__tp.ui.found=null;__tp.ui.join=null;__tp.game.player.news=null;__tp.game.xpNews=[];__tp.ui.xpPop=null;__tp.ui.toastUntil=0;`;
  await send('Page.navigate', { url: `${base}test.html?hour=13` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`);
  await ev(`(async()=>{window.T=await import('./js/testtools.js');T.everything(__tp.game);T.newMap(__tp.game);${C}__tp.ui.screen='explore';__tp.ui.region='';__tp.ui.journal=-1})()`);
  await tap(134, 312); assert.equal(await ev('__tp.ui.region'), '', 'not found yet'); await tap(233, 350); assert.equal(await ev('__tp.ui.region'), 'forest'); await tap(233, 414); assert.equal(await ev('__tp.ui.region'), '');
  await tap(338, 398); assert.equal(await ev('__tp.ui.journal'), 0); await tap(362, 376); assert.equal(await ev('__tp.ui.journal'), 1); await shot('world-journal'); await tap(233, 414);
  // every area can be entered and drawn
  await ev('T.allMarks(__tp.game)'); for (const id of await ev(`__tp.game.world.areas`)) { await ev(`${C}__tp.game.world.trip||T.goRegion(__tp.game,'forest');__tp.game.companion.energy=100;__tp.game.world.trip.area='${id}';__tp.trek.enter('${id}');__tp.ui.home=__tp.ui.screen='trip'`); await sleep(60); }
  await ev(`${C}__tp.ui.screen='explore';__tp.ui.region=''`); await sleep(120); await shot('world-map');
  // the ability: on the card with a tap, and at a treasure of another ability; a landmark goes into the journal
  await ev(`${C}__tp.ui.cardUid=__tp.game.companion.uid;__tp.ui.cardPage=0;__tp.ui.cardSub='';__tp.ui.screen='card'`); await sleep(100); await tap(292, 74); assert.equal(await ev('__tp.ui.cardSub'), 'ability'); await shot('world-ability'); await tap(233, 348); assert.deepEqual(await ev('[__tp.ui.cardSub,__tp.ui.screen]'), ['', 'card']);
  const send2 = (kind, id) => until(`(()=>{const t=__tp.trek;if(__tp.ui.sight)return true;${C}__tp.ui.enc=null;const q=[...t.things(),...t.hid].find((x)=>x.kind==='${kind}'&&x.id==='${id}');if(!(t.goal&&t.goal.id==='${id}'))t.point(q,performance.now());return false})()`, 25000);
  await ev(`__tp.game.world.trip.area='entrance';__tp.game.world.x.marks=['deep'];__tp.trek.enter('entrance');__tp.ui.home=__tp.ui.screen='trip'`); await sleep(150); await send2('bush', 'entrance*'); assert.deepEqual(await ev('[__tp.ui.sight.kind,__tp.ui.sight.skill]'), ['locked', 'flora']); await sleep(400); await shot('world-locked'); await tap(233, 348); assert.equal(await ev('__tp.ui.sight'), null);
  await send2('mark', 'entrance!'); assert.equal(await ev('__tp.ui.sight.kind'), 'found'); await sleep(1100); await shot('world-found'); await tap(233, 300); assert.equal(await ev('__tp.ui.sight'), null); assert.deepEqual(await ev('__tp.game.world.x.marks'), ['deep', 'entrance']); await ev('T.allMarks(__tp.game)');
  // things are hidden in the forest: a tap on the ground and it searches there; the landmark can be seen from the start
  await ev(`(()=>{${C}const w=__tp.game.world;w.trip.area='trail';w.nodes.trail={bushes:{},wild:[],finds:[],next:9e9};w.x.items={herb:1};__tp.trek.enter('trail');__tp.trek.list=__tp.trek.list.filter((b)=>!b.skill);__tp.ui.home=__tp.ui.screen='trip';__tp.trek.nextIdea=Infinity;__tp.trek.until=Infinity;__tp.game.companion.energy=100})()`); await sleep(300); await shot('world-hidden');
  assert.deepEqual(await ev(`(()=>{const t=__tp.trek;return [t.hid.length>3,t.hints.size,t.things().some((q)=>q.kind==='mark')]})()`), [true, 4, true]);
  const [hx, hy] = await ev(`(()=>{const t=__tp.trek;t.a.x=150;t.a.y=310;for(let y=200;y<330;y+=6)for(let x=150;x<320;x+=6)if(!t.thingAt(x,y)&&Math.hypot(x-150,y-295)>75&&t.field.walkable(x,y))return [x,y]})()`); await tap(hx, hy); assert.deepEqual(await ev('[__tp.trek.goal.kind,__tp.trek.goal.by]'), ['ground', 'player']); await until(`__tp.trek.state!=='walk'`, 15000); await until(`__tp.trek.state==='idle'`, 8000); await ev(`__tp.trek.search(232,330,Date.now())`); await until(`!__tp.trek.hid.some((h)=>h.id==='t3')`, 15000); assert.ok(await ev(`__tp.game.world.nodes.trail.bushes.t3>0`));
  // the trail of a special one: the map glows, a tap on the sign and it happens, the next day the next one, then it is there
  await ev(`(()=>{${C}T.startTrail(__tp.game,144);__tp.trek.enter('mountain1');__tp.ui.home=__tp.ui.screen='trip';__tp.game.companion.energy=100})()`); await until('!!__tp.trek.sign', 5000);
  for (let i = 0; i < 3; i++) {
    await until(`(()=>{const t=__tp.trek;if(__tp.ui.trail&&__tp.ui.trail.n===${i})return true;${C}__tp.ui.enc=null;if(t.sign&&!(t.goal&&t.goal.kind==='sign')){t.a.x=t.sign.x-60;t.a.y=t.sign.y+8}if(t.sign&&!(t.goal&&t.goal.kind==='sign'))t.point(t.sign,performance.now());return false})()`, 25000); await sleep(900); await shot('world-trail' + i);
    assert.equal(await ev('__tp.game.world.x.leg[144].signs'), i + 1); assert.equal(await ev('__tp.trek.sign'), null); await ev(`(()=>{${C}T.trailDay(__tp.game);__tp.trek.enter(__tp.game.world.trip.area)})()`); await sleep(1200);
  }
  assert.ok(await ev(`[...__tp.trek.mobs.values()].some((m)=>m.dex===144)`));
  // the first thing of its kind flies into the journal; the next one is only a big picture over the companion. No words
  await ev(`(()=>{${C}const w=__tp.game.world;w.trip.area='meadow1';w.x.items={};if(w.nodes.meadow1)w.nodes.meadow1.bushes={};__tp.trek.enter('meadow1');__tp.ui.home=__tp.ui.screen='trip'})()`); const fl = await ev(`import('/js/areas.js').then((m)=>m.AREAS.meadow1.bushes.find((b)=>b.item==='flower'&&!b.skill).id)`);
  await send2('bush', fl); assert.deepEqual(await ev('[__tp.ui.sight.kind,__tp.ui.sight.item,__tp.game.world.x.items.flower,__tp.ui.toastUntil]'), ['find', 'flower', 1, 0]); await sleep(1100); await shot('world-first'); await tap(233, 300); assert.equal(await ev('__tp.ui.sight'), null);
  await ev(`__tp.game.world.nodes.meadow1.bushes={}`); await until(`(()=>{const t=__tp.trek;if(__tp.ui.gain&&__tp.ui.gain.until>Date.now())return true;${C}__tp.ui.enc=null;const q=[...t.things(),...t.hid].find((x)=>x.kind==='bush'&&x.id==='${fl}');if(q&&!(t.goal&&t.goal.id==='${fl}'))t.point(q,performance.now());return false})()`, 25000);
  assert.deepEqual(await ev('[__tp.ui.sight,__tp.ui.gain.item,__tp.ui.toastUntil]'), [null, 'flower', 0]); await sleep(500); await shot('world-again');
  // a pathway: grown over, then found: the way is on the ground, and the sign points along it
  const px = (x, y) => ev(`(()=>{const c=document.getElementById('screen'),k=c.width/466;return [...c.getContext('2d').getImageData(${x}*k,${y}*k,1,1).data].slice(0,3)})()`), far = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0);
  await ev(`(()=>{${C}const w=__tp.game.world;w.trip.area='entrance';w.paths=w.paths.filter((p)=>p!=='entrance~meadow1');__tp.ui.sight=__tp.ui.enc=null;__tp.trek.enter('entrance');__tp.ui.home=__tp.ui.screen='trip'})()`); await sleep(200); const grown = await px(60, 301);
  await until(`(()=>{const t=__tp.trek;if(__tp.ui.opening)return true;${C}__tp.ui.enc=null;const q=[...t.things(),...t.hid].find((x)=>x.kind==='path'&&x.id==='meadow1');if(!(t.goal&&t.goal.id==='meadow1'))t.point(q,performance.now());return false})()`, 25000); assert.equal(await ev('__tp.ui.opening.to'), 'meadow1'); await until('!__tp.ui.opening', 5000); await ev(`${C}__tp.ui.tripAsk=''`); await sleep(150); assert.ok(far(grown, await px(60, 301)) > 60, 'the way is open'); await shot('world-path');
  // the map on an expedition: a tap on a place found goes there, the expedition stays the same one
  await ev(`(()=>{${C}const w=__tp.game.world;w.trip.area='entrance';w.trip.offer=null;__tp.trek.enter('entrance');__tp.ui.home=__tp.ui.screen='trip'})()`); const since = await ev('[__tp.game.world.trip.since,__tp.game.world.trip.hp]'); await tap(233, 40); assert.equal(await ev('__tp.ui.screen'), 'explore'); await tap(134, 312); assert.equal(await ev('__tp.ui.region'), 'meadow'); await shot('world-goto');
  await tap(233, 210); assert.deepEqual(await ev('[__tp.ui.screen,__tp.game.world.trip.area,__tp.trek.area]'), ['trip', 'meadow2', 'meadow2']); assert.deepEqual(await ev('[__tp.game.world.trip.since,__tp.game.world.trip.hp]'), since);
  // the special one: waiting on the summit, five hearts, a fight is possible too
  await ev(`__tp.game.world.trip.area='mountain3';__tp.trek.enter('mountain3');__tp.ui.screen='trip';T.callLegend(__tp.game)`); await until(`__tp.trek.mobs.has('L144')`); const m = await ev(`(()=>{const m=__tp.trek.mobs.get('L144');return [m.x,m.y]})()`); assert.ok(m[1] > 150, 'in plain sight');
  await ev(`${C}__tp.ui.enc={id:'L144',view:'card'}`); await sleep(120); await shot('world-legend'); await tap(153, 334); assert.equal(await ev('__tp.ui.enc.view'), 'vs');
  await ev(`__tp.ui.enc=null;__tp.game.world.trip.area='safari1';__tp.trek.enter('safari1');__tp.game.world.nodes.safari1.wild=[{id:'q1',dex:128,lv:18,type:'normal',behavior:'curious',hidden:false,spot:0,until:9e9,friend:2,socialAt:0,fed:0}];__tp.ui.enc={id:'q1',view:'card'}`); await sleep(150); await tap(120, 334); assert.equal(await ev('__tp.ui.enc&&__tp.ui.enc.view'), 'vs', 'fights in the Safari Zone too');
  // a candy, with a yes
  await ev(`__tp.ui.enc=null;__tp.game.endTrip('home');__tp.game.world.report=null;__tp.game.bag={candy:2};${C}__tp.ui.bagPage=0;__tp.ui.home='world';__tp.ui.screen='bag'`); await sleep(150); const lv = await ev('__tp.game.pets.map((p)=>p.lv)');
  await ev(`(()=>{const p=__tp.game.pets[0];p.lv=Math.min(p.lv,30)})()`); lv[0] = Math.min(lv[0], 30); await tap(233, 190); assert.equal(await ev('__tp.ui.candy'), -1); await tap(130, 210); assert.ok(await ev('__tp.ui.candy>0')); await tap(150, 330); assert.equal(await ev('__tp.game.pets[0].lv'), lv[0] + 1); assert.equal(await ev('__tp.game.bag.candy'), 1);
  assert.equal(errors.length, t0, errors.slice(t0).join());
});

test('the Cake Pop Station: coffee sold, station and recipe bought, an order made by hand and paid; one for the companion', opt, async () => {
  const t0 = errors.length; await send('Page.navigate', { url: `${base}test.html?hour=13` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`);
  const C = '__tp.ui.toastUntil=0;__tp.ui.xpPop=null;__tp.game.xpNews=[];__tp.game.player.news=null;';
  await ev(`(async()=>{window.T=await import('/js/testtools.js');${C}const G=__tp.game,n=Date.now()/1000|0;G.companion.sleeping=false;G.companion.fullness=40;Object.assign(G.cafe,{next:n+9999,came:3,guests:[{id:901,seat:0,dex:1,want:'espresso',at:n-900}]});G.purse.money=492;__tp.ui.home=__tp.ui.screen='cafe'})()`); await sleep(400);
  const S = () => ev('__tp.ui.cafe&&(__tp.ui.cafe.step==="brew"?__tp.ui.cafe.brew.phase:__tp.ui.cafe.step)'), money = () => ev('__tp.game.purse.money');
  await tap(233, 172); assert.equal(await S(), 'bakery'); await tap(233, 340); assert.equal(await money(), 492, 'not enough yet'); await tap(233, 412); assert.equal(await S(), null);
  await tap(112, 230); assert.equal(await S(), 'order'); await tap(233, 270); assert.equal(await S(), 'grind'); await ev(`(()=>{const b=__tp.ui.cafe.brew;b.phase='done';b.tick=()=>'done';b.stars=()=>3;})()`); await until(`['berry','done'].includes(__tp.ui.cafe.step)`); if ((await S()) === 'berry') await tap(233, 372); await sleep(700); await tap(233, 410); assert.ok((await money()) >= 500, 'the coffee paid');
  await ev(C); await tap(233, 172); const m = await money(); await tap(233, 340); assert.equal(await money(), m - 500); await tap(233, 340); assert.equal(await money(), m - 500, 'once'); await until('__tp.ui.cafe.got===undefined', 4000);
  await ev('__tp.game.purse.money=200'); await tap(233, 220); await sleep(80); assert.equal(await ev('__tp.ui.cafe.card'), 'strawberry'); await tap(233, 340); assert.equal(await money(), 50); assert.deepEqual(await ev('__tp.game.cafe.pops'), { chocolate: 0, strawberry: 0 }); await until('__tp.ui.cafe.got===undefined', 4000); await tap(233, 412);
  await ev(`__tp.game.cafe.guests=[{id:902,seat:2,dex:133,want:'pop_strawberry',at:1}];${C}`); await until(`(__tp.cafeFloor.list.get(902)||{}).phase==='sit'`, 9000); await shot('cafe-case'); await tap(233, 290); assert.equal(await S(), 'order'); await tap(233, 270);
  const byHand = async () => {
    const [l, t, w] = await ev(`(()=>{const r=document.getElementById('screen').getBoundingClientRect();return [r.left,r.top,r.width]})()`), m = (type, x, y) => send('Input.dispatchMouseEvent', { type, x: l + (x * w) / 466, y: t + (y * w) / 466, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); assert.equal(await S(), 'roll'); await m('mousePressed', 233, 236); for (let i = 0; i < 160 && !(await ev('__tp.ui.cafe.brew.round')); i++) await m('mouseMoved', 233 + 70 * Math.cos(i / 2), 236 + 45 * Math.sin(i / 2)); await m('mouseReleased', 233, 236); await until(`__tp.ui.cafe.brew.phase==='stick'`);
    await m('mousePressed', 356, 276); for (let i = 0; i <= 12; i++) { await m('mouseMoved', 356 - i * 10, 276 + i * 3); await sleep(25); } await until('__tp.ui.cafe.brew.stuck>0'); await m('mouseReleased', 233, 312); await until(`__tp.ui.cafe.brew.phase==='dip'`);
    await m('mousePressed', 233, 180); await m('mouseMoved', 233, 310); await until('__tp.ui.cafe.brew.coated>0'); await m('mouseReleased', 233, 310); await until(`__tp.ui.cafe.brew.phase==='deco'`); for (const [x, y] of [[200, 200], [240, 180], [265, 220], [210, 240], [250, 250], [225, 215]]) await tap(x, y); await tap(394, 228); await until(`__tp.ui.cafe.step==='done'`); await sleep(700);
  };
  await byHand(); await shot('pop-done'); assert.deepEqual(await ev('[__tp.game.purse.money,__tp.game.cafe.guests.length,__tp.game.cafe.pops.strawberry]'), [50 + 13 + 6 + 2, 0, 3]); await tap(233, 410); assert.equal(await S(), null);
  assert.deepEqual(await ev(`(()=>{const o=JSON.parse(localStorage.getItem('tp.save7'));return [o.cafe.station,o.cafe.pops.strawberry,o.purse.money]})()`), [1, 3, 71], 'written at once');
  await ev(C); const more = await ev('__tp.game.pasture.filter((p)=>!p.isEgg()).length'); await tap(151, 392); assert.equal(await S(), more ? 'mine' : 'treat'); if (more) await shot('cafe-mine'); await tap(233, 412); await ev('__tp.ui.cafe=null'); await tap(293, 110); assert.equal(await S(), 'menu', 'the coffee maker'); await tap(233, 412); await tap(200, 120); assert.equal(await S(), 'treat'); await tap(312, 240); assert.equal(await S(), 'bakery'); await tap(115, 220); await byHand(); await tap(233, 410); await until(`__tp.ui.cafe.step==='enjoy'`, 4000); assert.deepEqual(await ev('[__tp.game.companion.pops,__tp.game.companion.fullness>50,__tp.game.purse.money]'), [1, true, 71]);
  assert.equal(errors.length, t0, errors.slice(t0).join());
});
test('test version: its own save and clock; the real save is never changed, not even by starting over', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(400);  // the real game is closed
  const real = () => ev(`JSON.stringify(Object.keys(window.localStorage).filter((k)=>!k.startsWith('test')).sort().map((k)=>[k,window.localStorage[k]]))`);
  const before = await real();
  assert.ok(before.includes('tp.save7'));
  const go = async () => { await send('Page.navigate', { url: `${base}test.html` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`); };
  const press = (label) => ev(`(()=>{const b=[...document.querySelectorAll('#lab button')].find((x)=>x.textContent===${JSON.stringify(label)});if(!b)throw new Error('no button '+${JSON.stringify(label)});b.click();return document.getElementById('lab-say').textContent})()`);
  await go();
  assert.equal(await ev('localStorage.isTest'), true);
  assert.equal(await ev('__tp.game.pets.length'), 3);
  // every button works without errors
  const labels = await ev(`[...document.querySelectorAll('#lab button')].map((b)=>b.textContent)`), errs = errors.length;
  for (const l of labels) if (!['Remove', 'Empty the PC', 'Fill with everything', 'New game from the first egg'].includes(l) && !/^(Ten regions|Play for fun)/.test(l)) { await press(l); await sleep(40); }
  assert.equal(errors.length, errs, errors.slice(errs).join());
  assert.ok(await ev('__tp.game.box.length') >= 10); await press('Empty the PC'); await press('Tap again to confirm'); assert.equal(await ev('__tp.game.box.length'), 0);
  // the clock: a day later the game has lived it
  await press('Fill with everything'); await press('Tap again to confirm');
  await press('All full'); const t0 = await ev('Date.now()'), age = await ev('__tp.game.companion.ageMinutes');
  await press('+1 day'); await sleep(500);
  assert.ok(await ev('Date.now()') - t0 >= 864e5);
  assert.ok(await ev('__tp.game.companion.ageMinutes') - age >= 1400, 'it lived that day');
  assert.ok(await ev('__tp.game.companion.fullness') < 60);
  await go();  // the save and the clock are kept
  assert.ok(await ev('Date.now()') - t0 >= 864e5); assert.equal(await ev('__tp.game.pets.length'), 3);
  await press('New game from the first egg'); await press('Tap again to confirm'); await sleep(600); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`);
  assert.equal(await ev('!!__tp.game.starterPet()'), true);
  await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(400);
  assert.equal(await real(), before, 'the real save is exactly as it was');
});
test('update: a resumed app finds the new version, keeps the save and waits for a quiet moment', opt, async () => {
  await seed(v3()); await open('&sw=1');
  await until('navigator.serviceWorker.ready.then(()=>true)'); await open('&sw=1');
  await until('!!navigator.serviceWorker.controller'); await okNews();
  assert.equal(await ev(BUILD), 'v1');
  await ev(`window.__old=1;__tp.ui.trainUid=1;__tp.ui.screen='train'`); await tap(310, 177);
  assert.equal(await ev('!!__tp.ui.train'), true);
  version = 'v2';
  // Chrome also looks for updates by itself now and then, so count the app's own checks
  await ev(`(()=>{window.__checks=0;const P=ServiceWorkerRegistration.prototype,u=P.update;P.update=function(){window.__checks++;return u.call(this)}})()`);
  // back from the background two minutes later
  await ev(`(()=>{const n=Date.now;Date.now=()=>n()+120000;document.dispatchEvent(new Event('visibilitychange'))})()`);
  assert.equal(await ev('window.__checks'), 1, 'coming back to the app must check for updates');
  await until(`caches.keys().then((k)=>k.includes('tp-v2')&&!k.includes('tp-v1'))`);
  await sleep(1200);
  assert.equal(await ev('!!window.__old&&!!__tp.ui.train'), true);  // not in the middle of a session
  await tap(233, 420);  // leave the session
  await until(`!window.__old&&${READY}`);
  assert.equal(await ev(BUILD), 'v2');
  assert.deepEqual(await ev('[__tp.game.ownedCount(),__tp.game.pets[0].lv,__tp.game.pets[0].energy<=70]'), [6, 16, true]);
});
test('offline: the app starts without a connection and keeps the save', opt, async () => {
  online = false;
  await open('&sw=1');
  assert.deepEqual(await ev('[__tp.game.ownedCount(),__tp.game.pets[0].lv]'), [6, 16]);
  await until(`[...__tp.faceCache.values()].some((f)=>f&&f.loaded&&f.has('Normal'))`);  // portraits it saw online are there offline
  online = true;
});

test('one-time cards: every kind draws, says little and goes away with OK', opt, async () => {
  await seed(v3()); await open(); await okNews();
  for (const [n, news] of Object.entries({ growth: { list: [5, 8, 2, 25].map((dex, i) => ({ dex, was: 30 + i, now: 9 + i })) }, pasture: { kind: 'pasture' }, combat: { kind: 'combat' }, cap: { kind: 'cap' }, above: { kind: 'cap', above: [{ dex: 6, lv: 63 }] }, mart: { kind: 'mart', money: 250 } })) {
    await ev(`__tp.game.player.news=${JSON.stringify(news)}`); await sleep(400); await shot(`news-${n}`); await tap(233, 200); assert.ok(await ev('!!__tp.game.player.news')); await tap(233, 366); assert.equal(await ev('__tp.game.player.news'), null, n);
  }
  await ev(`__tp.ui.screen='settings';__tp.ui.resetAsk=true`); await sleep(200); await shot('reset'); await ev(`__tp.ui.resetAsk=false;__tp.ui.screen='scenes'`); await sleep(300); await shot('scenes');
});
test('no script errors in any of it', opt, () => assert.deepEqual(errors, []));

// ---- the Animation Studio (studio.html)
const studio = async () => { await send('Page.navigate', { url: `${base}studio.html` }); await sleep(300); await until(`!!window.__studioPage&&!!__studioPage.S.set&&document.querySelectorAll('#anims .item').length>0`); };
const pressIn = (box, label) => ev(`(()=>{const b=[...document.querySelectorAll('${box} button')].find((x)=>(x.classList.contains('item')?x.firstChild.textContent:x.textContent)===${JSON.stringify(label)});if(!b)throw new Error('no button '+${JSON.stringify(label)});b.click()})()`);
const setField = (label, value) => ev(`(()=>{const l=[...document.querySelectorAll('#editor label')].find((x)=>x.firstChild.textContent.startsWith(${JSON.stringify(label)})),f=l.querySelector('input,select');f.value=${JSON.stringify(String(value))};f.dispatchEvent(new Event('change'))})()`);
const pickMon = async (n) => { await ev(`(()=>{const f=document.querySelector('#left input[type=search]');f.value='${n}';f.dispatchEvent(new Event('input'))})()`); await pressIn('#species', await ev(`document.querySelector('#species .item').firstChild.textContent`)); await until('!!__studioPage.S.set'); };

test('studio: every native animation of the seven sample species, drawn exactly as in the sheet', opt, async () => {
  await studio();
  for (const dex of [25, 9, 6, 143, 12, 92, 95]) {
    await pickMon(dex); assert.equal(await ev('__studioPage.S.dex'), dex);
    const bad = await ev(`(async()=>{const {S,now}=__studioPage,set=S.set,out=[],N=await import('./js/native.js');
      const names=[...document.querySelectorAll('#anims .item')].map((b)=>b.firstChild.textContent),up=(await (await fetch('mons/native.json')).json())[S.dex];
      if(names.join()!==Object.keys(up).join())out.push('list '+names);
      const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true}),d=document.createElement('canvas'),q=d.getContext('2d',{willReadFrequently:true});
      for(const n of names){await set.load(n);const a=set.anims.get(n),img=set.sheet(n).img;if(img.width<a.w*a.ticks.length||img.height!==a.h*a.dirs)out.push(n+' size');
        for(const f of [0,a.ticks.length>>1,a.ticks.length-1])for(const r of [0,a.dirs-1]){c.width=d.width=a.w;c.height=d.height=a.h;
          N.drawNative(g,set,n,r,f,a.w/2,a.h/2+set.ground,1);q.drawImage(img,-f*a.w,-r*a.h);
          const x=g.getImageData(0,0,a.w,a.h).data,y=q.getImageData(0,0,a.w,a.h).data;if(x.some((v,i)=>v!==y[i])&&Math.floor(set.ground)===set.ground&&a.w%2===0&&a.h%2===0)out.push(n+' '+r+' '+f)}}
      return out})()`);
    assert.deepEqual(bad, [], `#${dex}`);
  }
  assert.ok((await ev(`document.getElementById('what').textContent`)).startsWith('NATIVE: nothing added'));
  // shiny, and finding by name
  await ev(`document.querySelector('#left input[type=checkbox]').click()`); await until('__studioPage.S.set?.shiny===true'); await ev(`document.querySelector('#left input[type=checkbox]').click()`); await until('__studioPage.S.set?.shiny===false');
  await ev(`(()=>{const f=document.querySelector('#left input[type=search]');f.value='gast';f.dispatchEvent(new Event('input'))})()`); assert.deepEqual(await ev(`[...document.querySelectorAll('#species .item')].map((b)=>b.firstChild.textContent)`), ['92 Gastly']);
});
test('studio: playing, stepping, once or in a loop, directions', opt, async () => {
  await studio(); await pickMon(25); await pressIn('#anims', 'Attack'); await until(`document.querySelectorAll('#strip button').length===10`);
  const f = () => ev('__studioPage.now().frame');
  await pressIn('#middle', 'Pause'); await sleep(200); await pressIn('#strip', '1'); assert.equal(await f(), 0);
  for (let i = 1; i <= 9; i++) { await pressIn('#middle', '+1'); assert.equal(await f(), i); }
  await pressIn('#middle', '+1'); assert.equal(await f(), 0, 'round again'); await pressIn('#middle', '−1'); assert.equal(await f(), 9);
  await sleep(300); assert.equal(await f(), 9, 'paused'); await until(`document.getElementById('what').textContent.includes('frame 10 of 10')`, 2000);
  await ev(`document.getElementById('loop').click()`); await sleep(900); assert.equal(await f(), 9, 'once: it stays at the end'); await pressIn('#middle', '↖'); assert.equal(await ev('__studioPage.S.dir'), 5);
  await ev(`document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))`); assert.equal(await f(), 8);
});
test('studio: assign for all and for one, missing ones, reload, export, import, resets; no save is touched', opt, async () => {
  await seed(v3()); await open(); await okNews(); await send('Page.navigate', { url: `${base}icon.svg` }); await sleep(400);
  const saves = () => ev(`JSON.stringify(Object.keys(localStorage).filter((k)=>!k.startsWith('studio:')).sort().map((k)=>[k,localStorage[k]]))`), before = await saves();
  assert.ok(before.includes('tp.save7'));
  await ev(`localStorage['studio:review']='{"150:fight.charged:Shoot":"set"}'`);  // Mewtwo's was put in before
  await studio(); await pickMon(25); await pressIn('#acts', 'Celebration'); await pressIn('#anims', 'Pose');
  await ev(`document.getElementById('addall').click()`); await pressIn('#anims', 'Shock'); await ev(`document.getElementById('addown').click()`);
  const cfg = () => ev(`JSON.parse(localStorage['studio:draft'])`);
  let c = await cfg(); assert.deepEqual([c.global.celebrate.anims[0].anim, c.species[25].celebrate.anims[0].anim], ['Pose', 'Shock']);
  await setField('Speed', 0.5); await setField('First frame', 3); await setField('Last frame', 8); await setField('Times in a row', 2); await setField('Pause between', 250); await setField('Afterwards', 'stay');
  assert.deepEqual((await cfg()).species[25].celebrate.anims[0], { anim: 'Shock', dir: -1, speed: 0.5, from: 2, to: 7, reps: 2, pause: 250, loop: false, idle: false, shift: 100 });
  // Onix has no Pose: said clearly, and it stands
  await pickMon(95); assert.match(await ev(`document.getElementById('missing').textContent`), /Onix does not have Pose.*its Idle/);
  await pressIn('#middle', 'As in the game'); await until(`/Idle.*nothing assigned fits/.test(document.getElementById('what').textContent)`, 5000);
  // equipment with its own art, moved by hand
  await pickMon(6); await pressIn('#acts', 'Punching bag'); await pressIn('#anims', 'Attack'); await ev(`document.getElementById('addall').click()`);
  await setField('Away from', 6); await setField('Drawn', 'behind'); assert.deepEqual((await cfg()).global['gear.bag'].place, { dx: 6, dy: 0, way: 'auto', hit: -1, layer: 'behind' });
  await until(`/your position/.test(document.getElementById('what').textContent)`, 5000); assert.match(await ev(`document.getElementById('files').textContent`), /3 assignments changed/);
  // a reload keeps it; the file goes out and comes back the same
  c = await cfg(); await studio(); assert.deepEqual(await ev('__studioPage.draft.cfg'), c); assert.equal(await ev('__studioPage.S.dex'), 6);
  const file = await ev('__studioPage.draft.export()'); assert.deepEqual(JSON.parse(file), c);
  await ev(`(()=>{const t=document.getElementById('json');t.value='{"a":1}'})()`); await pressIn('#files', 'Import what is in the box'); assert.match(await ev(`document.getElementById('status').textContent`), /Nothing was changed/); assert.deepEqual(await cfg(), c);
  await pressIn('#files', 'Restore the published defaults'); await pressIn('#files', 'Press again to confirm'); assert.deepEqual((await cfg()).global, {});
  await ev(`document.getElementById('json').value=${JSON.stringify(file)}`); await pressIn('#files', 'Import what is in the box'); assert.deepEqual(await cfg(), c);
  // one activity, one species
  await pressIn('#acts', 'Punching bag'); await pressIn('#editor', 'Reset this activity'); assert.equal((await cfg()).global['gear.bag'], undefined); await pressIn('#files', 'Undo'); assert.deepEqual(await cfg(), c);
  await pickMon(25); await pressIn('#files', "Reset Pikachu's own (1)"); await pressIn('#files', 'Press again to confirm'); assert.deepEqual((await cfg()).species, {}); assert.ok((await cfg()).global.celebrate);
  assert.equal(await saves(), before, 'no save was touched'); assert.deepEqual(errors, []);
});
test('studio: choosing an activity or a species shows what is set for it', opt, async () => {
  await studio(); await ev(`localStorage.clear()`); await studio(); await pickMon(25);
  const at = () => ev(`[__studioPage.S.anim,__studioPage.S.level,document.getElementById('nowset').textContent]`), use = async (act, anim, id) => { await pressIn('#acts', act); await pressIn('#anims', anim); await ev(`document.getElementById('${id}').click()`); };
  await pressIn('#anims', 'Swing'); await pressIn('#acts', 'Punching bag'); let q = await at(); assert.equal(q[0], 'Attack'); assert.match(q[2], /set to:Attack.*automatic/);
  await pressIn('#anims', 'Swing'); assert.match((await at())[2], /set to:Attack.*watching Swing, which is not set/);
  await use('Punching bag', 'Double', 'addall'); await use('Punching bag', 'Swing', 'addown'); await use('Celebration', 'Pose', 'addall'); await ev(`__studioPage.draft.add('global',0,'celebrate',{anim:'Rotate'})`);
  await pressIn('#acts', 'Sleeping'); assert.equal((await at())[0], 'Sleep');
  await pressIn('#acts', 'Punching bag'); q = await at(); assert.deepEqual(q.slice(0, 2), ['Swing', 'species']); assert.match(q[2], /set to:Swingyour choice for Pikachu/);
  await pressIn('#editor', 'All species'); assert.equal((await at())[0], 'Double');
  await pickMon(9); await until(`__studioPage.S.set.dex===9`); q = await at(); assert.deepEqual(q.slice(0, 2), ['Double', 'global']); assert.match(q[2], /your choice for all species/);
  await pressIn('#acts', 'Celebration'); q = await at(); assert.equal(q[0], 'Rotate', 'Blastoise has no Pose'); assert.match(q[2], /does not have Pose/);
  await pressIn('#acts', 'Victory celebration'); q = await at(); assert.equal(q[0], 'Rotate'); assert.match(q[2], /the same as Celebration/);
  await pickMon(25); await until(`__studioPage.S.set.dex===25`); await pressIn('#acts', 'Celebration'); assert.match((await at())[2], /set to:PoseRotate.*by chance/);
  await ev(`localStorage.clear()`); await studio();
  // "automatic: ..." is what the game's own code draws, for every activity (the ball's list also has what two do there)
  for (const dex of [25, 9, 6, 143, 12, 92, 95]) {
    await pickMon(dex); await until(`__studioPage.S.set?.dex===${dex}`);
    const bad = await ev(`(async()=>{const {SceneView,usedNow}=await import('./js/studioscene.js'),{ACTIVITIES,emptyConfig}=await import('./js/anims.js'),set=__studioPage.S.set,by=usedNow(${dex},set).by,out=[],cfg=emptyConfig(),g=document.createElement('canvas').getContext('2d');
      for(const a of set.list)await set.load(a.name);
      for(const a of ACTIVITIES){const v=new SceneView(),seen=new Set();for(let i=0;i<130;i++){v.setup({dex:${dex},shiny:false,set,cfg,id:a.id,yard:true,spot:0,dir:0,moves:true});const s=v.draw(g,100);if(s&&!s.resting)seen.add(s.name)}
        const said=by.get(a.id),real=[...seen].filter((n)=>n!=='Idle');if(!seen.size||real.some((n)=>!said.includes(n))||(!real.length&&said[0]!=='Idle'&&a.id!=='gear.ball'))out.push(a.id+': says '+said+' draws '+[...seen])}
      return out})()`);
    assert.deepEqual(bad, [], `#${dex}`);
  }
  assert.deepEqual(errors, []);
});
test('studio: saves by itself; the test game always shows it, the real game once switched on', opt, async () => {
  await studio(); await ev(`localStorage.clear()`); await studio();
  await ev(`(()=>{const d=__studioPage.draft;for(const id of ['idle','walk','look'])d.add('global',0,id,{anim:'Rotate',loop:true});d.add('global',0,'gear.bag',{anim:'Attack'});d.place('global',0,'gear.bag',{dx:10})})()`);
  await send('Page.navigate', { url: `${base}test.html` }); await sleep(300); await until(`!!window.__tp&&document.querySelectorAll('#lab button').length>30`);
  assert.equal(await ev('__tp.hands.any'), true); await until('[...__tp.hands.sets.values()].some((s)=>s.list)', 8000);
  const drawn = () => ev(`(()=>{const p=__tp.game.companion,a=__tp.actors.get(p.uid),h=__tp.hands.playing.get(a);return h?h.play.e.anim:''})()`);
  await ev('__tp.homeGear.clear()'); await until(`(()=>{const h=__tp.hands.playing.get(__tp.actors.get(__tp.game.companion.uid));return !!h&&h.play.e.anim==='Rotate'})()`, 8000); assert.equal(await drawn(), 'Rotate');
  // everything goes on by itself with it: fights, the pasture, no errors
  await ev(`__tp.goTo('pasture')`); await sleep(1500); assert.deepEqual(errors, []);
  await send('Page.navigate', { url: base }); await sleep(300); await until(READY); assert.equal(await ev('__tp.hands.any'), false);
  // switched on once in the studio: from then on every change is there, without sending anything
  await studio(); await ev(`document.getElementById('live').click()`); await until(`document.getElementById('saved').textContent.includes('Saved')`); assert.equal(await ev(`localStorage['studio:live']`), '1');
  await send('Page.navigate', { url: base }); await sleep(300); await until(READY); assert.equal(await ev('__tp.hands.any'), true); assert.equal(await ev(`__tp.hands.cfg.global.idle.anims[0].anim`), 'Rotate');
  // changed in another tab while the game is open
  await ev(`(()=>{const c=JSON.parse(localStorage['studio:draft']);c.global.idle.anims[0].anim='Hop';localStorage['studio:draft']=JSON.stringify(c);window.dispatchEvent(new Event('focus'))})()`); assert.equal(await ev(`__tp.hands.cfg.global.idle.anims[0].anim`), 'Hop');
  await ev(`localStorage['studio:draft']='broken';window.dispatchEvent(new Event('focus'))`); await sleep(300); assert.equal(await ev('__tp.hands.any'), false, 'not readable: the published ones');
  await ev(`localStorage.removeItem('studio:draft');localStorage.removeItem('studio:live')`); assert.deepEqual(errors, []);
});
test('studio: the edited idle of Blastoise is there, marked as edited, and plays in the game', opt, async () => {
  await studio(); await ev(`localStorage.clear()`); await studio(); await pickMon(9); await until(`__studioPage.S.set?.dex===9`); await pressIn('#acts', 'Idle'); assert.equal(await ev('__studioPage.S.anim'), 'Idle', 'nothing is assigned by itself');
  await pressIn('#anims', 'CalmIdle'); await until(`/EDITED for this game.*CalmIdle/.test(document.getElementById('what').textContent)`); await ev(`document.getElementById('addown').click()`);
  await pressIn('#middle', 'As in the game'); await until(`/AS IN THE GAME CalmIdle/.test(document.getElementById('what').textContent)`); assert.deepEqual(errors, []); await ev(`localStorage.clear()`);
});

test('studio on a phone: each list is one closed row that opens, searches and closes again', opt, async () => {
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  try {
    await studio();
    const seen = (q) => ev(`(()=>{const e=document.querySelector(${JSON.stringify(q)});return !!e&&e.getClientRects().length>0})()`), rows = () => ev(`[...document.querySelectorAll('.picker')].map((b)=>b.children[1].textContent)`);
    const openRow = (i) => ev(`document.querySelectorAll('.picker')[${i}].click()`), search = (q) => ev(`(()=>{const f=document.querySelector('#sheet input[type=search]');f.value='${q}';f.dispatchEvent(new Event('input'));return [...document.querySelectorAll('#sheetlist .item')].map((b)=>b.firstChild.textContent)})()`), first = () => ev(`document.querySelector('#sheetlist .item').click()`);
    for (const q of ['#species', '#anims', '#acts', '#sheet']) assert.equal(await seen(q), false, q);
    await openRow(0); assert.equal(await seen('#sheet'), true); assert.deepEqual(await search('onix'), ['95 Onix']); assert.deepEqual(await search('143'), ['143 Snorlax']); await first();
    assert.equal(await seen('#sheet'), false); await until('__studioPage.S.set?.dex===143');
    await openRow(1); assert.deepEqual(await search('punch'), ['Punching bag']); await first(); assert.deepEqual(await rows(), ['143 Snorlax', 'Punching bag', 'Attack']);
    await openRow(2); assert.deepEqual(await search('swi'), ['Swing']); await first();
    assert.deepEqual(await rows(), ['143 Snorlax', 'Punching bag', 'Swing']); assert.match(await ev(`document.querySelectorAll('.picker')[2].textContent`), /not set/);
    await ev(`document.getElementById('addown').click()`); assert.equal(await ev(`__studioPage.draft.cfg.species[143]['gear.bag'].anims[0].anim`), 'Swing');
    for (const t of ['Play', 'Assign', 'Save / export']) { await pressIn('#tabs', t); assert.ok(await ev('document.documentElement.scrollWidth<=390'), `${t}: nothing sticks out`); assert.equal(await seen('#files'), t === 'Save / export'); assert.equal(await seen('#editor'), t === 'Assign'); }
    assert.deepEqual(errors, []);
  } finally { await send('Emulation.clearDeviceMetricsOverride'); }
});

test('studio: suggestions are used only once kept, never over a choice made by hand', opt, async () => {
  await studio(); await ev(`localStorage.clear()`); await studio();
  const n = () => ev(`__studioPage.draft.open(__studioPage.offers).length`), cfg = () => ev(`(()=>{const c=JSON.parse(JSON.stringify(__studioPage.draft.cfg));delete c.species[150]?.['fight.charged'];if(c.species[150]&&!Object.keys(c.species[150]).length)delete c.species[150];return c})()`), tap1 = (id) => ev(`document.getElementById('${id}').click()`), at = () => ev(`__studioPage.R.at&&[__studioPage.R.at.dex,__studioPage.R.at.ids[0]]`), ready = (d) => until(`__studioPage.R.at?.dex===${d}&&__studioPage.S.set?.dex===${d}&&!!document.getElementById('ryes')`);
  const all = await n(); assert.ok(all >= 170); assert.deepEqual((await cfg()).species, {}, 'nothing by itself');
  await ev(`__studioPage.draft.add('species',8,'idle',{anim:'Walk'});__studioPage.draft.add('species',8,'look',{anim:'Walk'})`); assert.equal(await n(), all - 1, 'Wartortle has its own now');
  await tap1('startreview'); await ready(9); const drawn = () => ev(`(()=>{const c=document.getElementById('stage');return c.getContext('2d').getImageData(180,180,110,110).data.reduce((a,b)=>a+b,0)})()`);
  await sleep(300); assert.ok(await drawn() > 0); await tap1('rold'); assert.equal(await ev('__studioPage.R.show'), 'old'); await tap1('rnew');
  await tap1('ryes'); await ready(14); const c = await cfg(); assert.deepEqual([c.species[9].idle.anims[0].anim, c.species[9].look.anims[0].anim, c.species[9].idle.anims[0].loop], ['CalmIdle', 'CalmIdle', true]);
  await tap1('rno'); await ready(17); assert.equal((await cfg()).species[14], undefined); assert.equal(await n(), all - 3);
  await tap1('rback'); await ready(14); assert.equal(await n(), all - 2); await tap1('rback'); await ready(9); assert.equal((await cfg()).species[9], undefined); assert.equal(await n(), all - 1);
  await tap1('rlater'); await ready(14); assert.equal(await n(), all - 1);
  await ev(`(()=>{const k=document.getElementById('kind');k.value='fight.charged';k.dispatchEvent(new Event('change'))})()`); await ready(1); assert.deepEqual(await at(), [1, 'fight.charged']); await sleep(1500);
  // as in the game: who shoots stays where it is, who strikes runs in
  const moved = (dex) => ev(`(async()=>{const {SceneView}=await import('./js/studioscene.js'),{NativeSet}=await import('./js/native.js'),set=await NativeSet.fetch(${dex}),cfg=__studioPage.draft.cfg,g=document.createElement('canvas').getContext('2d'),v=new SceneView();await set.load('Attack');await set.load('Charge');await set.load('Idle');let far=0;const was=v.sprite;v.sprite=function(...a){far=Math.max(far,Math.abs(a[8]?.move?.[0]||0));return was.apply(this,a)};for(let i=0;i<20;i++){v.setup({dex:${dex},shiny:false,set,cfg,id:'fight.charged',yard:true,spot:0,dir:0,moves:true});v.draw(g,60)}return far})()`);
  assert.ok(await moved(25) < 10, 'Thunderbolt'); assert.ok(await moved(107) > 60, 'Dynamic Punch');
  await tap1('rall'); assert.equal((await cfg()).species[25], undefined, 'asks first'); await tap1('rall'); await sleep(200); const d = await cfg(); assert.equal(Object.values(d.species).filter((t) => t['fight.charged']).length, 136); assert.ok(!JSON.stringify(d).includes('Swing')); assert.equal(d.species[25]['fight.charged'].anims[0].anim, 'Shock'); assert.equal(d.species[8].idle.anims[0].anim, 'Walk');
  await ev('__studioPage.draft.undo()'); assert.equal((await cfg()).species[25], undefined, 'one undo'); assert.deepEqual(errors, []); await ev(`localStorage.clear()`);
});

test('studio: offers taken back (Swing) go away once where kept as offered; a choice made by hand stays', opt, async () => {
  await studio(); await ev(`localStorage.clear()`); await studio();
  await ev(`(async()=>{localStorage.removeItem('studio:review');const o=await (await fetch('suggest.json')).json(),d=__studioPage.draft;for(const s of o.withdrawn)if(s.dex!==95)d.add('species',s.dex,'fight.charged',s.entry);d.add('species',95,'fight.charged',{anim:'Swing',speed:1});d.add('species',25,'fight.charged',{anim:'Shock'});localStorage['studio:review']=JSON.stringify({'32:fight.charged':'no','1:fight.charged':'no'})})()`);
  await studio(); const c = await ev(`__studioPage.draft.cfg.species`); assert.deepEqual(Object.keys(c), ['25', '95', '150']); assert.match(await ev(`document.getElementById('status').textContent`), /36 Swing choices taken out/);
  const open = await ev(`__studioPage.draft.open(__studioPage.offers).filter((s)=>s.ids[0]==='fight.charged').map((s)=>s.dex)`); assert.ok(open.includes(32), 'its new one is offered'); assert.ok(!open.includes(1)); assert.ok(!open.includes(95)); assert.ok(!open.includes(133));
  await ev(`__studioPage.draft.add('species',133,'fight.charged',{anim:'Swing',speed:0.5})`); await studio(); assert.equal(await ev(`__studioPage.draft.cfg.species[133]['fight.charged'].anims[0].anim`), 'Swing', 'only once');
  await ev(`localStorage['studio:draft']='broken'`); await studio(); assert.match(await ev(`document.getElementById('status').textContent`), /could not be read/, 'a problem is said, not hidden'); assert.deepEqual(errors, []); await ev(`localStorage.clear()`);
});

test('studio: "Use" replaces what was set; a second one only when asked; Mewtwo got its Shoot once', opt, async () => {
  await studio(); await ev(`localStorage.clear()`); await ev(`localStorage['studio:draft']=JSON.stringify({format:'tamapoke-anims',version:1,global:{},species:{150:{'fight.charged':{anims:[{anim:'SpAttack',speed:0.7},{anim:'Shoot'}],pick:'random'}}}})`); await studio();
  const mine = () => ev(`(__studioPage.draft.cfg.species[150]?.['fight.charged']?.anims||[]).map((e)=>[e.anim,e.speed])`), click = (id) => ev(`document.getElementById('${id}').click()`);
  assert.deepEqual(await mine(), [['Shoot', 0.7]]); assert.match(await ev(`document.getElementById('status').textContent`), /Mewtwo: Shoot is set for Charged attack/);
  await pickMon(150); await until(`__studioPage.S.set?.dex===150`); await pressIn('#acts', 'Charged attack'); assert.equal(await ev('__studioPage.S.anim'), 'Shoot');
  await pressIn('#anims', 'Punch'); assert.equal(await ev(`document.getElementById('addown').textContent`), 'Use Punch for Mewtwo'); await click('addown'); assert.deepEqual(await mine(), [['Punch', 0.7]]); assert.equal(await ev(`!!document.getElementById('addown')`), false);
  await pressIn('#anims', 'Shoot'); await click('addmore'); assert.deepEqual((await mine()).map((e) => e[0]), ['Punch', 'Shoot']);
  await studio(); assert.equal((await mine()).length, 2, 'only once'); assert.deepEqual(errors, []); await ev(`localStorage.clear()`);
});

test('personality: habits on screen, the discovery card once, its picture by the name', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`import('./js/testtools.js').then((T)=>{window.T=T;const G=__tp.game;T.everything(G);[['cuddly',0],['shy',1],['brave',2]].forEach(([n,i])=>T.setNature(G,G.pets[i],n));for(const p of G.pets){p.fullness=p.joy=p.energy=p.hygiene=90;p.gearCd={fun:2e9,rest:2e9,wash:2e9,train:2e9};}__tp.goTo('world')})`);
  // a touch on the ground: the cuddly one comes to the finger
  await sleep(400); const [x, y] = await ev(`(()=>{const a=__tp.actors.get(__tp.game.companionUid);a.x=170;a.y=330;a.tx=170;a.ty=330;a.mode=0;a.until=1e12;return [300,335]})()`);
  await tap(x, y); assert.ok(await ev('__tp.homeHabits.busy(__tp.game.companionUid)')); await until(`Math.abs(__tp.actors.get(__tp.game.companionUid).x-300)<70`, 8000); await until(`__tp.expr.active(performance.now()).some((e)=>e.kind==='cuddle')||!__tp.homeHabits.busy(__tp.game.companionUid)`, 8000); await shot('come');
  // enough care: the card, once
  assert.equal(await ev('!!__tp.ui.found'), false); await ev('T.discover(__tp.game,__tp.game.companion)'); await until('!!__tp.ui.found', 8000); await sleep(1000); await shot('found');
  await swipe(350, 233, 100, 233); assert.equal(await ev('__tp.ui.screen'), 'world', 'it waits for the tap'); await tap(233, 357); await sleep(300);
  assert.deepEqual(await ev('[!!__tp.ui.found,__tp.game.companion.natKnown]'), [false, true]); await sleep(1500); assert.equal(await ev('!!__tp.ui.found'), false);
  const it = () => ev(`(()=>{const a=__tp.actors.get(__tp.game.companionUid);return [a.x,a.y-25]})()`);
  await tap(...await it()); await until('__tp.ui.sel===__tp.game.companionUid'); await sleep(400); await shot('tag');
  await tap(...await it()); await until('__tp.actors.get(__tp.game.companionUid).love>0', 3000); await sleep(500); await shot('love');
  await ev(`__tp.ui.cardUid=__tp.game.companionUid;__tp.ui.cardPage=0;__tp.ui.screen='card'`); await sleep(300); await shot('card'); await tap(364, 150); assert.match(await ev('__tp.ui.toast'), /petted/); await shot('card2');
  // a shy one that trusts the player: a little closer, never up to the finger, and no hearts
  await ev(`(()=>{const p=__tp.game.companion,a=__tp.actors.get(p.uid);__tp.goTo('world');Object.assign(p,{nature:'shy',bond:100});a.x=130;a.y=330;a.tx=130;a.ty=330;a.mode=0;a.until=1e12;a.react=null})()`);
  await sleep(2500); await tap(300, 335); await until(`__tp.expr.active(performance.now()).some((e)=>e.kind==='peek')`, 15000); const far = await ev(`(()=>{const a=__tp.actors.get(__tp.game.companionUid);return Math.hypot(a.x-300,a.y-335)})()`); assert.ok(far > 45, `${far}`); await sleep(300); await shot('shy');
  // the pasture: one habit after the other, and nothing given for it
  await ev(`(()=>{const G=__tp.game;__tp.goTo('pasture');__tp.RULES.nature.everySec=[1,2];__tp.yardHabits.next.clear();window.was=G.pets.map((p)=>[p.xp,JSON.stringify(p.train),p.bond])})()`);
  await until('__tp.yardHabits.tasks.size>0', 15000); await until(`[...__tp.yardHabits.tasks.values()].some((t)=>t.t>300)`, 20000); await shot('yard'); await sleep(2500); await shot('yard2');
  assert.deepEqual(await ev('__tp.game.pets.map((p)=>[p.xp,JSON.stringify(p.train),p.bond])'), await ev('window.was'));
  for (const n of ['playful', 'sleepy', 'hungry']) { await ev(`(()=>{const p=__tp.game.pasture[0];p.nature='${n}';p.natCare=8;p.natKnown=false})()`); await until('!!__tp.ui.found', 15000); await sleep(1000); await shot(`found-${n}`); await tap(233, 357); await sleep(300); }
  assert.deepEqual(errors, []);
});

test('best friends: the card once, a walk together, the friend on the stat card', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`import('./js/testtools.js').then((T)=>{window.T=T;const G=__tp.game;T.everything(G);for(const p of G.pets){p.fullness=p.joy=p.energy=p.hygiene=90;p.gearCd={fun:2e9,rest:2e9,wash:2e9,train:2e9};}__tp.RULES.friends.everySec=[1,1.5];__tp.meadow.nextTry=1e12;__tp.goTo('pasture')})`);
  await sleep(1500); assert.equal(await ev('!!__tp.ui.found'), false); await ev('T.makeBuddies(__tp.game,null)'); await until('!!__tp.ui.found?.mate', 10000); await sleep(1100); await shot('pals');
  await tap(233, 357); await sleep(400); assert.deepEqual(await ev('[!!__tp.ui.found,Object.values(__tp.game.pals.best)]'), [false, [true]]);
  await until('!!__tp.buddies.task', 20000); await ev(`__tp.buddies.task.kind='walk'`); await until(`__tp.buddies.task?.phase==='walk'&&__tp.buddies.task.t>2500`, 20000); await shot('pals-walk');
  await until(`__tp.expr.active(performance.now()).filter((e)=>e.kind==='bestie').length===2`, 30000); await sleep(300); await shot('pals-share');
  await until('!!__tp.buddies.task', 20000); await ev(`Object.assign(__tp.buddies.task,{phase:'nap',t:0})`); await sleep(900); await shot('pals-nap');
  await ev(`__tp.ui.cardUid=__tp.game.pasture[0].uid;__tp.ui.cardPage=0;__tp.ui.screen='card'`); await sleep(300); await tap(102, 150); assert.match(await ev('__tp.ui.toast'), /Best friends with/); await sleep(2400); await shot('pals-card');
  await ev(`__tp.goTo('world')`); await sleep(200); assert.equal(await ev('__tp.buddies.task'), null); assert.deepEqual(errors, []);
});

test('the bag, trained by itself: a sign with the points over its head, then it is gone; in the real game none', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const run = (on) => ev(`(()=>{const {RULES,ui,game}=__tp,p=game.companion,L=__tp.homeGear;RULES.lively.on=${on};RULES.lively.home.firstSec=RULES.lively.visit.firstSec=[900,901];Object.assign(p,{speciesId:25,sleeping:false,fullness:90,hygiene:90,energy:90,joy:90,ptFrac:{hp:0,atk:0,def:0,spe:0},pt:{on:true,hp:true,atk:true,def:true,spe:true},gearCd:{fun:0,rest:0,wash:0,train:0}});game.gear.own.bag=1;game.gear.home[1]='bag';ui.gains=[];return p.train.atk})()`);
  const was = await run(true); await until('__tp.gearNow.home.some((i)=>i.id==="bag")');
  const done = `(()=>{const T=__tp,p=T.game.companion,it=T.gearNow.home.find((i)=>i.id==='bag'),a=T.actors.get(p.uid);a.x=it.spots[0].x;a.y=it.spots[0].y;T.homeGear.tasks.set(p.uid,{id:'bag',slot:it.slot,spot:0,path:[],phase:'do',t:0,total:60,by:'self',laps:0,n:0})})()`;
  await ev(done); await until('__tp.ui.gains.length===1', 3000);
  assert.deepEqual(await ev('[__tp.ui.gains[0].k,__tp.ui.gains[0].n,__tp.game.companion.train.atk]'), ['atk', 2, was + 2]);
  await until('__tp.ui.gains.length===0', 5000);
  await run(false); await ev(done); await until('!__tp.homeGear.tasks.size', 3000); assert.equal(await ev('__tp.ui.gains.length'), 0);
});

test('care buttons along the bottom: always at the same places, with the menu button', opt, async () => {
  await seed(v3()); await open(); await okNews();
  await ev(`(()=>{const T=__tp;T.RULES.careRow.on=true;const p=T.game.companion;Object.assign(p,{speciesId:25,sleeping:false,energy:60,fullness:40,hygiene:80,joy:60})})()`);
  const uid = await ev('__tp.game.companion.uid'), put = (x, y) => ev(`(()=>{const a=__tp.actors.get(${uid});a.x=${x};a.y=${y};a.mode=0;a.pose=null;a.react=null;a.until=Date.now()+60000})()`);
  const openAt = async (x, y) => { await put(x, y); await tap(x, y - 12); await sleep(300); assert.equal(await ev('__tp.ui.sel'), uid); };
  const spots = () => ev('__tp.careSpots(__tp.game.companion).spots');
  await openAt(233, 250); const s = await spots(); await shot('care-row');
  await tap(...s[0]); assert.equal(await ev('__tp.ui.feeding'), true); const f0 = await ev('__tp.game.companion.fullness');
  await sleep(200); await shot('care-row-food'); await tap(...s[3]); assert.equal(await ev('__tp.game.companion.fullness') - f0, 10);
  await tap(233, 408); assert.deepEqual(await ev('[__tp.ui.screen,__tp.ui.sel]'), ['apps', 0], 'the menu, while they are open');
  await ev(`__tp.goTo('world')`); await until('!__tp.game.companion.eating()');
  await openAt(180, 250); assert.deepEqual(await spots(), s, 'the same places, wherever it is');
  await tap(...s[2]); assert.equal(await ev('__tp.game.companion.sleeping'), true);
  await openAt(180, 250); await tap(...s[2]); assert.equal(await ev('__tp.game.companion.sleeping'), false);
  await openAt(233, 370); await ev(`__tp.actors.get(${uid}).y=400`); await sleep(500);
  assert.ok(await ev(`__tp.actors.get(${uid}).y`) <= 373, 'it steps out from behind the buttons');
  await ev(`Object.assign(__tp.actors.get(${uid}),{x:300,y:112})`); await sleep(700); assert.ok(await ev(`__tp.actors.get(${uid}).y`) > 150, 'and down from under the pasture button');
  await tap(120, 230); await openAt(200, 250);
  await tap(352, 96); assert.deepEqual(await ev('[__tp.ui.screen,__tp.game.companionUid]'), ['pasture', 0], 'to the pasture');
});

test('stat card: a switch beside each bar of the training page, kept after a restart; the old page in the real game', opt, async () => {
  await seed(v3()); await open(); await okNews();
  const show = (on) => ev(`(()=>{const T=__tp,p=T.game.companion;T.RULES.trainRow.on=${on};T.ui.cardUid=p.uid;T.ui.cardSub='';T.ui.cardPage=2;T.ui.screen='card'})()`), pt = () => ev(`(()=>{const q=__tp.game.companion.pt;return [q.on,q.hp,q.atk,q.def,q.spe].map(Number).join('')})()`);
  await ev(`__tp.game.companion.pt={on:false,hp:true,atk:true,def:false,spe:false}`); await show(true); await sleep(200); await shot('train-row');
  await tap(334, 163); assert.equal(await pt(), '10100'); await tap(334, 265); assert.equal(await pt(), '10101'); await tap(372, 284); assert.equal(await pt(), '10100'); assert.equal(await ev('__tp.ui.cardSub'), '');
  await tap(130, 287); assert.equal(await ev('__tp.ui.cardSub'), '', 'nothing behind the words any more'); await tap(396, 306); assert.equal(await ev('__tp.ui.cardSub'), 'numbers');
  await sleep(200); await open(); assert.equal(await pt(), '10100');
  await show(false); await tap(130, 287); assert.equal(await ev('__tp.ui.cardSub'), 'auto');
});
