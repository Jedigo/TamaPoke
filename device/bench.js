// Puts the running game in a known state and reports. __bench(n) is called by the firmware / host.
import { addPokemon } from './testtools.js';
import { sceneCanvas, PASTURE } from './scenes.js';
import { drawRoom } from './cafeui.js';
import { audio, sfx } from './audio.js';
const T = window.__tp;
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
// taps and swipes all over the place, for as long as asked: does it hold?
globalThis.__stress = (sec, seed = 1) => {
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
