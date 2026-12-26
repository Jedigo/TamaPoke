// Puts the running game in a known state and reports. __bench(n) is called by the firmware / host.
import { addPokemon } from './testtools.js';
import { sceneCanvas, PASTURE } from './scenes.js';
import { drawRoom } from './cafeui.js';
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
