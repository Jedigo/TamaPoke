// Puts the running game in a known state and reports. __bench(n) is called by the firmware / host.
import { addPokemon } from './testtools.js';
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
