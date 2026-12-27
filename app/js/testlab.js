// The test version's page (test.html): starts the game on its own save (testboot.js) and adds the
// panel of buttons. What they do is in testtools.js.
import { NATURES, NATURE_IDS } from './nature.js';
import * as T from './testtools.js';
import { DEX } from './data.js';

const panel = document.getElementById('lab'), say = document.getElementById('lab-say');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

async function start() {
  // without its own storage this page must not run: it could change the real game
  if (localStorage.isTest !== true || !window.__testClock) { say.textContent = 'This browser cannot keep the test save apart from your real one, so the test version did not start.'; return; }
  const first = !localStorage.getItem('tp.save7') && !localStorage.getItem('tp.fresh');
  await import('./main.js');
  const { game, ui, goTo } = window.__tp, clock = window.__testClock;
  const home = (place = 'world') => { ui.sel = 0; ui.type = null; ui.confirmUntil = 0; ui.join = null; goTo(place); };
  if (first) { T.everything(game); home(); }

  // an experiment: both face each other at an angle in battles. Can be switched during a fight
  const flips = [], turn = (on) => { ui.angled = on; localStorage.setItem('angled', on ? '1' : '0'); for (const b of flips) b.textContent = `View in battles: ${on ? 'at an angle' : 'from the side'}`; };
  const flip = () => { const b = el('button', { type: 'button', onclick: () => turn(!ui.angled) }); flips.push(b); return b; };

  const who = el('select', { ariaLabel: 'Pokemon to change' });
  const fill = () => {
    const key = game.pets.map((p) => `${p.uid}:${p.speciesId}:${p.lv}:${p.nick}:${p.uid === game.companionUid}`).join();
    if (who.dataset.key === key) return;
    const was = +who.value || game.companionUid;
    who.replaceChildren(...game.pets.map((p) => el('option', { value: p.uid, textContent: `${p.isEgg() ? 'EGG' : `${p.nick || DEX[p.speciesId].name} Lv ${p.lv}`}${p.uid === game.companionUid ? ' (companion)' : ''}` })));
    who.value = game.pets.some((p) => p.uid === was) ? was : game.pets[0]?.uid;
    who.dataset.key = key;
  };
  const chosen = () => game.pets.find((p) => p.uid === +who.value) || null;
  const tell = (text) => { say.textContent = text || 'Done'; fill(); };
  const busy = () => ui.train || ui.bath || ui.cafe || ui.join || (ui.screen === 'battle' && !!ui.bt && ui.bt.phase !== 'pick');
  const btn = (label, fn, cls = '') => el('button', { type: 'button', textContent: label, className: cls, onclick: () => { if (busy()) { tell('Finish what is on the screen first'); return; } tell(fn()); } });
  const sure = (label, fn) => { const off = () => { clearTimeout(b.timer); delete b.dataset.armed; b.textContent = label; }; const b = btn(label, () => {
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to confirm'; b.timer = setTimeout(off, 3000); return 'Tap again to confirm'; }
    off(); return fn();
  }, 'danger'); return b; };
  const box = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), el('div', { className: 'row' }, ...kids));

  const dex = el('select', { ariaLabel: 'Species' }, ...DEX.slice(1, 152).map((d, i) => el('option', { value: i + 1, textContent: `${i + 1} ${d.name}` })));
  dex.value = 6;
  const num = (value, min, max, label) => el('input', { type: 'number', inputMode: 'numeric', value, min, max, ariaLabel: label });
  const lv = num(20, 1, 50, 'Level'), stage = num(1, 1, 30, 'Ladder stage'), shiny = el('input', { type: 'checkbox' });
  const need = (label, kind) => btn(label, () => T.setNeeds(game, chosen(), kind));
  const skip = (label, h) => btn(label, () => { clock.skip(h * T.HOUR); return `${label.replace('+', '')} later`; });
  const until = (label, hour) => btn(label, () => { const d = new Date(); d.setHours(hour, 0, 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); clock.skip(d.getTime() - Date.now()); return `It is ${hour}:00`; });

  panel.replaceChildren(
    box('Chosen Pokemon', who,
      btn('Make companion', () => { const e = game.setCompanion(chosen()); if (!e) home(); return e; }),
      btn('Level +1', () => T.setLevel(game, chosen(), (chosen()?.lv || 0) + 1)), btn('Level +10', () => T.setLevel(game, chosen(), (chosen()?.lv || 0) + 10)), btn('Level 50', () => T.setLevel(game, chosen(), 50)),
      btn('Ready to evolve', () => T.readyToEvolve(game, chosen())), btn('Choose type again', () => T.askType(game, chosen())),
      btn('Training full', () => T.setTraining(game, chosen(), true)), btn('Training 0', () => T.setTraining(game, chosen(), false)), sure('Remove', () => T.removePokemon(game, chosen()))),
    box('Its personality', ...NATURE_IDS.map((id) => btn(NATURES[id].word[0] + NATURES[id].word.slice(1).toLowerCase(), () => T.setNature(game, chosen(), id))), btn('Discover it now', () => { const p = chosen(); if (p) home(p.uid === game.companionUid ? 'world' : 'pasture'); return T.discover(game, p); }), btn('Bond 0', () => T.setBond(game, chosen(), 0)), btn('Bond 100', () => T.setBond(game, chosen(), 100))),
    box('Best friends', btn('Make two best friends', () => { home('pasture'); return T.makeBuddies(game, chosen()); }), btn('Start over', () => T.noBuddies(game))),
    box('Its needs', need('All full', 'good'), need('All low', 'low'), need('Hungry', 'hungry'), need('Bored', 'bored'), need('Tired', 'tired'), need('Dirty', 'dirty'), need('Droppings', 'piles'), need('Heavy', 'heavy'), need('Asleep', 'asleep')),
    box('Add a Pokemon', dex, el('label', {}, 'Level ', lv), el('label', {}, shiny, ' shiny'), btn('Add', () => T.addPokemon(game, +dex.value, +lv.value, shiny.checked)), btn('Egg in the nest', () => T.addEgg(game))),
    box('The PC', btn('10 more in the PC', () => { const r = T.fillPc(game); home(); ui.screen = 'pc'; return r; }), sure('Empty the PC', () => T.emptyPc(game))),
    box('Equipment', btn('Everyone ready to use it', () => T.readyForGear(game)), btn('Next habitat set', () => { home(); return T.placeSet(game, 'home'); }), btn('Next pasture set', () => { home('pasture'); return T.placeSet(game, 'yard'); }),
      btn('Own 3 of each', () => T.giveGear(game)), btn('Feeder full', () => T.feeder(game, 1)), btn('Feeder half', () => T.feeder(game, 0.5)), btn('Feeder empty', () => T.feeder(game, 0))),
    box('Cafe', btn('Go to the cafe', () => { home('cafe'); return 'Tap a customer, or the coffee machine'; }), btn('Three customers', () => T.callGuests(game)), btn('Know all recipes', () => T.learnRecipes(game)), btn('New day', () => T.newCafeDay(game)), btn('Start it over', () => T.resetCafe(game))),
    box('Expeditions', btn('Open all areas', () => T.openAreas(game)), btn('Berries on every bush', () => T.growBushes(game)), btn('Call wild Pokemon', () => T.callWild(game)), btn('One wants to join', () => T.makeFriend(game)), btn('Full HP and energy', () => T.healTrip(game))),
    box('Money and progress', btn('+1000 money', () => T.giveMoney(game, 1000)), btn('Money 0', () => T.noMoney(game)), btn('+10 berries', () => T.giveBerries(game)), btn('Full Pokedex', () => T.fillDex(game)), el('label', {}, 'Ladder stage ', stage), btn('Go to stage', () => T.setStage(game, +stage.value))),
    box('Time', skip('+10 minutes', 1 / 6), skip('+1 hour', 1), skip('+8 hours', 8), skip('+1 day', 24), until('Morning', 9), until('Evening', 19), until('Night', 22)),
    box('Battles', flip(), btn('Go to the battles', () => { home(); ui.screen = 'battle'; ui.bt = { phase: 'pick', stage: Math.min(30, game.player.challengeStage) }; return 'TEAM: who comes along'; }), btn('Everyone ready to fight', () => { for (const p of game.pets) T.setNeeds(game, p, 'good'); return 'Everyone is fit'; }), el('a', { href: 'battle.html', textContent: 'Open the Battle Tester' })),
    box('Animations', el('a', { href: 'studio.html', textContent: 'Open the Animation Studio' })),
    box('Start over', sure('Fill with everything', () => { const r = T.everything(game); home(); return r; }),
      sure('New game from the first egg', () => { game.reset(); localStorage.clear(); localStorage.setItem('tp.fresh', '1'); location.reload(); return 'Starting over'; })),
  );
  panel.addEventListener('keydown', (e) => e.stopPropagation());  // the arrow keys are swipes in the game
  turn(localStorage.getItem('angled') !== '0'); fill(); setInterval(fill, 1000);
  say.textContent = 'This is a test save. Your real game is not touched.';
  // sent here by the Battle Tester (testbattle.js) to watch one battle; nobody of this save takes part
  let sent = null; try { sent = JSON.parse(sessionStorage.getItem('test:battle')); sessionStorage.removeItem('test:battle'); } catch { /* none */ }
  if (sent) { home(); game.player.news = null; Object.assign(window.__tp.RULES.battle.effect, sent.effect); window.__tp.testBattle(sent.a, sent.b); say.replaceChildren('A test battle. ', el('a', { href: 'battle.html', textContent: 'Back to the Battle Tester' })); say.after(el('div', { id: 'lab-turn' }, flip())); turn(ui.angled); }
}
start().catch((e) => { say.textContent = `The test version could not start: ${e.message}`; });
