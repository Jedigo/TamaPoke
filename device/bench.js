// Puts the running game in a known state and reports. __bench(n) is called by the firmware / host.
import { addPokemon } from './testtools.js';
import { sceneCanvas, PASTURE } from './scenes.js';
import { drawRoom } from './cafeui.js';
import { audio, sfx } from './audio.js';
import { Pop } from './cakepop.js';
const T = window.__tp;
// fights at an angle (the user, 2026-12-27), if their sprites are on the flash drive (nativepack.py, send.py)
T.ui.angled = !!__dev.read('mons/a025.bin');
globalThis.__setup = () => {
  const { game } = T, st = game.starterPet();
  if (st) st.chooseStarter(4);
  if (!st && game.companion && game.companion.isEgg()) game.companion.chooseStarter?.(4);
  game.player.news = null;
  for (const d of [25, 7, 133, 143, 94]) addPokemon(game, d, 20);
  const pika = game.pets.find((p) => p.speciesId === 25); game.companionUid = pika.uid; game.pets = game.pets.filter((p) => !p.isEgg());
  return `pets ${game.pets.length} companion ${game.companion && game.companion.speciesId} starter ${!!game.starterPet()}`;
};
globalThis.__go = (place) => { T.game.player.news = null; T.goTo(place); return T.ui.screen; };
// the big backgrounds, drawn while it says 'starting...' instead of at the first swipe
globalThis.__warm = () => { drawRoom(0, new Date().getHours()); sceneCanvas(PASTURE); sceneCanvas(T.currentScene()); };
// one of the signs of a special one (legendtrail.js), wherever the expedition is
globalThis.__sign = (dex, n) => { const w = T.game.world; for (const q of Object.values(w.nodes)) Object.assign(q, { wild: [], finds: [], next: 9e9 }); T.trek.mobs.clear(); T.ui.trail = { dex, n, x: 240, y: 250, area: w.trip.area, t0: Date.now() }; return 'sign'; };
// taps and swipes all over the place, for as long as asked: does it hold?
globalThis.__stress = (sec, seed = 1) => {
  __dev.tone = () => {};  // silent until the board restarts (the user, 2026-12-28)
  let a = seed, n = 0; const r = (lo, hi) => lo + ((a = (a * 16807) % 2147483647) % (hi - lo)), end = __dev.ms() + sec * 1000, pl = ['world', 'pasture', 'cafe', 'apps', 'mart', 'bag', 'gallery', 'settings', 'scenes', 'card', 'explore', 'nest'];
  const id = setInterval(() => {
    if (__dev.ms() > end) { clearInterval(id); console.log(`STRESS done: ${n} taps`); return; }
    if (n++ % 6 === 0) { T.game.player.news = null; T.goTo(pl[r(0, pl.length)]); }
    const x = r(60, 406), y = r(60, 430); __touch('pointerdown', x, y); if (n % 7 === 0) { __touch('pointermove', x + 60, y); __touch('pointermove', x + 130, y); __touch('pointerup', x + 130, y); } else __touch('pointerup', x, y);
  }, 70);
  return 'stress';
};
// the bath, scrubbed and rinsed by a finger that never stops. Nothing of it is saved until the board restarts
globalThis.__bath = (dex) => {
  __dev.tone = () => {};  // silent until the board restarts (the user, 2026-12-28)
  localStorage.setItem = () => {};
  const { game, ui } = T; if (dex) { addPokemon(game, dex, 20); game.companionUid = game.pets[game.pets.length - 1].uid; }
  const p = game.companion; game.player.news = null; p.sleeping = false; p.hygiene = 5; T.goTo('world'); ui.sel = p.uid;
  let n = 0, down = false, was = 'scrub';
  const id = setInterval(() => {
    const b = ui.bath;
    if (!b) { if (n > 60) { clearInterval(id); console.log('BATH over'); } n++; if (down) { __touch('pointerup', 233, 200); down = false; } if (n % 15 === 1 && n < 50) { ui.sel = p.uid; ui.feeding = false; ui.selT0 = ui.lastTouch = Date.now(); const [x, y] = T.careSpots(p).spots[3]; __touch('pointerdown', x, y); __touch('pointerup', x, y); } return; }
    n = Math.max(n, 60) + 1; if (b.phase !== was) { was = b.phase; if (down) __touch('pointerup', 233, 200); down = false; return; }
    const q = b.spots.filter((o) => o.dirt > 0)[0], k = Math.sin(n / 2.5) * 30;
    const [x, y] = b.phase === 'scrub' && q ? [q.x + k, q.y] : [233 + Math.sin(n / 12) * 140, 120];
    __touch(down ? 'pointermove' : 'pointerdown', x, y); down = true;
  }, 30);
  return `bath ${p.speciesId}`;
};

// Combat V2: a fight of three against a stage, by a team of level lv. Nothing of it is saved until the board restarts
globalThis.__fight = (stage, lv = 40, dex = [6, 9, 3]) => {
  __dev.tone = () => {};  // silent until the board restarts (the user, 2026-12-28)
  localStorage.setItem = () => {};
  const { game, ui } = T; game.player.news = null; game.player.challengeStage = 30;
  for (const d of dex) addPokemon(game, d, lv);
  const team = game.pets.slice(-dex.length); for (const p of team) { p.energy = p.fullness = 100; p.sleeping = false; if (p.needsType && p.needsType()) p.chooseType(p.typeChoices()[0]); }
  game.companionUid = team[0].uid; ui.teamIds = team.map((p) => p.uid); ui.bt = { phase: 'pick', ids: ui.teamIds, stage }; ui.screen = 'battle';
  return team.map((p) => p.speciesId).join();
};
// taps through whole fights by itself: does it hold? says how each ended
globalThis.__fights = (n) => {
  T.game.world.trip = null; T.game.pets.length = 0;  // room for the team; nothing of it is saved
  let last = '', done = 0, st = [10, 13, 25, 7, 28, 20, 30, 5]; __fight(st[0]);
  const id = setInterval(() => {
    const b = T.ui.bt; if (!b) return; for (const p of T.game.pets) p.energy = p.fullness = 100;
    if (b.phase === 'pick') { if (last === 'over') { console.log(`FIGHT ${done} done`); if (done >= n) { clearInterval(id); console.log('FIGHTS over'); return; } T.ui.bt = { phase: 'pick', ids: T.ui.teamIds, stage: st[done % st.length] }; last = ''; return; } last = 'on'; __touch('pointerdown', 318, 339); __touch('pointerup', 318, 339); }
    else if (b.phase === 'choose') { const i = b.team.findIndex((x) => !x.out); __touch('pointerdown', 125 + i * 108, 300); __touch('pointerup', 125 + i * 108, 300); }
    else if (b.phase === 'end' && b.final) { if (last !== 'over') { done++; last = 'over'; } __touch('pointerdown', 233, 300); __touch('pointerup', 233, 300); }
  }, 700);
  return 'fights';
};

// ---- the two buttons on the side (PokeDevice/buttons.h)
const busy = () => { const { game } = T; return !!(game.starterPet() || game.activeCeremony() || T.ui.join || game.pets.some((p) => p.evolving())); };  // these play to their end
const hide = (h) => { document.hidden = h; document.dispatch('visibilitychange', {}); };  // as when the web page goes away: a bath counts as far as it got, all is saved
globalThis.__home = () => {
  const { ui } = T; if (busy()) return 'busy';
  hide(true); hide(false);
  Object.assign(ui, { train: null, bt: null, type: null, confirmUntil: 0, choiceKind: 0, resetAsk: false, bagAsk: '', feeding: false }); if (ui.mart) ui.mart.ask = '';
  T.goTo('world'); sfx('tap'); return 'home';
};
globalThis.__sound = () => { audio.setEnabled(!audio.enabled); T.toast(audio.enabled ? 'Sound on' : 'Sound off'); sfx('tap'); return audio.enabled ? 'sound on' : 'sound off'; };
globalThis.__away = (h) => { hide(h); return h ? 'away' : 'back'; };
// making a cake pop, at once: __pop('strawberry')
globalThis.__pop = (f = 'chocolate') => { const p = T.game.companion; p.sleeping = false; p.fullness = 40; T.game.player.news = null; Object.assign(T.game.cafe, { station: 1, pops: { chocolate: 0, strawberry: 0, vanilla: 0 } }); T.ui.home = 'world'; T.ui.screen = 'cafe'; T.ui.cafe = { step: 'brew', for: { pet: p.uid }, brew: new Pop(__dev.ms(), `pop_${f}`) }; return 1; };
