// TamaPoke web: two round top-down places. The habitat has one pet, the companion (tap
// it: care buttons around it); the pasture has all the others (tap one: stats, or make it
// the companion). APPS for everything else.
// Gestures: swipe left/right = habitat <-> pasture, up = stat card, down = settings,
// releasing one: the last page of its stat card, held for 3 s, then a question.
import { DEX, UI, PAL, STR, MEDALS, R_RARO, R_LEGENDARIO } from './data.js';
import {
  millis, timeLeft, CER_NONE, CER_FAREWELL, CER_RUNAWAY, MED_COUNT, PET_TICK_MS,
  MOOD_SLEEPING, MOOD_EATING, MOOD_SAD, EAT_ANIM_MS,
} from './pet.js';
import { Game } from './game.js';
import { ATTRS, TRAINED_BY, evolveLevel, badgesOf } from './growth.js';
import { MOVES, moveSlots } from './moves.js';
import { typeIcon, typeChip, chipRows, defends, button, outline, EFFECT, TYPE_COL } from './typeui.js';
import { art } from './icons.js';
import { itemIcon } from './itemicon.js';
import { NATURES, natureOf, knownNature, movesLike, mindOf, discoverable, Habits } from './nature.js';
import { Buddies, friendIn, friendOf, played as playedTogether, news as palNews, told } from './friends.js';
import { badge, BADGE, natureSign, sign, signButton, yesButton, noButton, backSign, goOn, meter, signRow, easeSign, EASE, GOOD, BAD } from './signs.js';
import { drawMove, shake, TIMING, CONTACT, SOUND } from './battlefx.js';
import { moveOf } from './movebook.js';
import { trainerAt, trainerTeam } from './journey.js';
import * as V2 from './combatui.js';
import { TOWARD, lunge, flinch, sidestep } from './fightmove.js';
import { Playground, canPlay, heading, heading8 } from './play.js';
import { careLayout, BTN_R, TAG_H } from './radial.js';
import { MINIGAMES } from './minigames.js';
import { DRAW, GUARD_AT } from './trainui.js';
import { RULES } from './rules.js';
import { BUILD } from './version.js';
import { fighterFromPet, simulate, whyCantFight, cooldownLeftS, matchup } from './battle.js';
import { bout, newTeam, standing as stillIn, teamBattle, wildTeam, pickTeam } from './teams.js';
import {
  PMD_CHARGE, PMD_FAINT, PmdMon, Thumbs, drawPmd, pmdScale, placeScale, PMD_IDLE, PMD_WALKL, PMD_WALKR, PMD_WALKD, PMD_WALKU, PMD_SLEEP, PMD_EAT, PMD_HURT, PMD_POSE, PMD_ATTACK, PMD_HOP, PMD_NOD,
} from './sprites.js';
import { profileOf, present, stand, walkAct, isWay, gesturesOf, gestureMs, agrees } from './motion.js';
import { Hands, whatOf } from './hands.js';
import { drawNative } from './native.js';
import { DIRS, shiftAt, wayAt } from './anims.js';
import { followDraft } from './studiodata.js';
import { Bath } from './bath.js';
import { BATH_DONE, bathBody, drawBathScreen, drawBig, smudged } from './bathui.js';
import { SPECIES_TYPES } from './types.js';
import { RECIPES, RECIPE_IDS, TABLES, Floor, knows, whyNot as whyNotDrink, whyNoDrink, drinksLeft, favoriteOf, canTry, withBerry, payFor } from './cafe.js';
import { Brew } from './brew.js';
import { MACHINE, BARISTA, STOP, BACK, CARD, panel, backButton, drawRoom, drawCounter, drawTable, drawCafeLight, drawWish, drawDrink, drawBrew, drawDone, drawCard, drawArtCup } from './cafeui.js';
import { YardLife } from './yardlife.js';
import {
  SCENES, PASTURE, PASTURE_SPOTS, FEEDER, depthAt, sceneCanvas, sceneAnim, drawLighting, walkable, clearPath, randomSpot, openSpot, wayIsFree, boxedIn,
  gearSlots, setSolids,
} from './scenes.js';
import { GEAR, GEAR_IDS, WHY, owned, stored, placed as placedGear, allowed, whyNot as whyNotGear, placeSpots, solidsOf } from './gear.js';
import { GearLife, tiltOf, BLOWS } from './gearlife.js';
import { drawArt, drawArtIn, artSize, spriteState, FEEDER_LEVELS } from './gearart.js';
import { price, sellPrice, canSell } from './economy.js';
import { drawBall,
  W, CX, CY, canvas, g, INK_K, resize, C, lerpCol, fillRect, fillRound, strokeRound, fillCircle, strokeCircle,
  fillEllipse, fillTri, line, textW, text, ctext, fmt, emoji, drawMap, drawThumb, drawPixels,
} from './gfx.js';
import { contents, ITEMS } from './items.js';
import { AREAS, DESTINATIONS } from './areas.js';
import { whyCantExplore, bushReady, maxHp, clearAway, setMinuteSeconds, pathKnown, awayCount } from './explore.js';
import { Trek } from './trek.js';
import { areaCanvas, areaAnim, drawBush, drawPath, drawRustle } from './areaart.js';
import { wildById, wildOf, meet, foeOf, meOf, whyCantBattle, whyCantUse, healOf, canBefriend, wantsToJoin, whyCantSocial, whyCantFeed } from './wild.js';
import { count } from './items.js';
import { audio, sfx } from './audio.js';
import { FACES, FaceSet, resolveFace, hasFace, usesShinyFaces } from './faces.js';
import { Expressions, needsOf, FEEL, EXPR, BUBBLE, lookOf, bubblePhase, placeBubble, bubbleFree } from './express.js';
import { Follower, followTrek } from './follow.js';
import { Scene, CAPTURE, SHAKE_MS, BEFRIEND, GUEST, GUEST_YES, GUEST_NO, captureTap, meetSpots, wayTo, exitPoint } from './joinfx.js';

window.addEventListener('resize', resize);

const game = new Game();
const thumbs = new Thumbs();
const rand = (n) => Math.floor(Math.random() * n);
// ?hour=13 in the URL pins the time of day (for testing the lighting)
const HOUR_OVERRIDE = new URLSearchParams(location.search).get('hour');
const sceneHour = () => (HOUR_OVERRIDE !== null ? +HOUR_OVERRIDE : new Date().getHours());
const isNight = () => { const h = sceneHour(); return h < 6 || h >= 20; };

// ---------------------------------------------------------------- UI state
const ui = {
  sel: 0,                 // uid of the pet that was tapped (0 = none: the dock shows)
  feeding: false,         // the care buttons show the foods
  selT0: 0,
  screen: 'world',        // world (the habitat) | pasture | trip | apps | scenes | nest | gallery | card | settings...
  home: 'world',          // the place to go back to from the other screens: world | pasture | trip (the expedition)
  tripAsk: '',            // a question on the expedition screen: 'leave' | 'go:<area>'
  cafe: null,             // choosing or making a drink: { step, for: { guest | pet }, brew }
  puffs: [],              // where a pile was just cleared away
  tripFade: 0,            // coming into another area: fades in from here
  enc: null,              // a wild Pokemon the companion went up to: { id, view: 'card' | 'vs' | 'join' }
  bagAsk: '',             // the bag asks: use this item?
  gain: null, tripWas: '',
  cardUid: 0,             // whose stat card is open
  type: null,             // the type chooser: {uid, pick, sure, back}
  galleryPage: 0, galleryDetail: 0, galleryPmd: null,
  faces: { dex: 25, shiny: false, pick: 0 },  // the portrait preview (Settings)
  cardPage: 0, cardSub: '', credits: false, appsPage: 0, resetAsk: false, vsMore: false,
  actT0: 0, actTaps: 0,   // effort of the current battle/session, menus included
  confirmUntil: 0, choiceKind: 0, choiceUntil: 0,
  bath: null, train: null, trainUid: 0,
  mart: { tab: 'buy', page: 0, ask: '', sold: '' },  // the Poke Mart: what is open in it
  pc: { page: 0, sel: 0, swap: 0 },  // the PC: what is open in it
  arrange: null,          // arranging equipment: { where: 'home' | 'yard', slot: -1 | n, menu: '' | 'slot' | 'pick' }
  lockUntil: 0,           // after a purchase or sale: taps are ignored for a moment (no double buys)
  toast: '', toastUntil: 0,
  lastTouch: millis(),
};
const petByUid = (uid) => game.pets.find((p) => p.uid === uid) || null;
const boxed = (p) => game.box.includes(p);  // in the PC
const anyPet = (uid) => petByUid(uid) || game.box.find((p) => p.uid === uid) || null;
const selected = () => petByUid(ui.sel);
const here = () => (ui.home === 'cafe' ? [] : ui.home === 'pasture' ? game.pasture : game.companion && !game.companion.away ? [game.companion] : []);  // pets on screen
const inPasture = (p) => p.uid !== game.companionUid;
const brewing = () => !!ui.cafe && ui.cafe.step === 'brew' && ui.screen === 'cafe';
function goTo(place) { if (place === 'trip' && !game.world.trip) place = 'world'; ui.home = ui.screen = place; ui.tripAsk = ''; ui.enc = null; ui.arrange = null; ui.cafe = null; closeCare(); }
// the places one can swipe between: the expedition is the fourth while there is one
const places = () => ['world', 'pasture', 'cafe', ...(game.world.trip ? ['trip'] : [])];
const goHome = () => { ui.screen = ui.screen === 'card' && ui.cardFrom ? ui.cardFrom : ui.home; };  // a stat card opened in the PC goes back to it
// Stats, Train, Battle and Toy are about the companion. Without one: off to the pasture to
// choose (a hint there says how). Returns null then.
function needCompanion(awayToo = false) {
  const p = game.companion;
  // out exploring: it can't train, fight on the ladder or play at home until it is back
  if (p && p.away && !awayToo) { goTo('trip'); toast(`${petName(p)} is exploring`); return null; }
  if (p && !p.isEgg()) return p;
  if (p) { goTo('world'); toast('It has to hatch first'); return null; }
  goTo('pasture');
  if (!game.pets.some((q) => !q.isEgg())) toast('Your egg hatches soon');
  return null;
}
const cardPet = () => anyPet(ui.cardUid) || game.companion;
function openCard(p) { ui.confirmUntil = 0; ui.cardUid = p.uid; ui.cardFrom = ''; ui.screen = 'card'; ui.cardPage = 0; ui.cardSub = ''; }
const petName = (p) => p.nick || DEX[p.speciesId].name;
const startEffort = () => { ui.actT0 = millis(); ui.actTaps = 0; };
const endEffort = (p, kind) => { if (p) p.track(kind, (millis() - ui.actT0) / 1000, ui.actTaps); startEffort(); };
function openCare(p) {
  ui.sel = p.uid;
  ui.feeding = false; ui.selT0 = ui.lastTouch = millis();
}
function closeCare() { ui.sel = 0; ui.feeding = false; }
// a pet stands still while its buttons are open and while it's in the bath
const held = (p) => ui.sel === p.uid || (!!ui.bath && ui.bath.uid === p.uid);
// busy with the player or with a friend: it won't doze off in the middle of that
const isEngaged = (p) => p.away || held(p) || playground.busy(p.uid) || meadow.busy(p.uid) || yardLife.busy(p.uid) || homeGear.busy(p.uid) || yardGear.busy(p.uid) || (!!ui.train && ui.train.uid === p.uid) ||
  (ui.screen === 'battle' && !!ui.bt && (ui.bt.uid === p.uid || (!!ui.bt.team && ui.bt.team.some((x) => x.f.uid === p.uid))));
function toast(s) { ui.toast = s; ui.toastUntil = millis() + 2200; }

function currentScene() {
  if (game.player.scene >= 0 && game.player.scene < SCENES.length) return game.player.scene;
  const first = game.companion;
  const biome = first && !first.isEgg() ? DEX[first.speciesId].biome : 0;
  const i = SCENES.findIndex((s) => s.biome === biome);
  return i < 0 ? 0 : i;
}

// ---------------------------------------------------------------- sprites
const monCache = new Map();  // "25" / "25s" -> PmdMon (or 'loading')
function getMon(dex, shiny, prefix = 'p') {  // prefix 'b' = right-facing battle sprites
  const key = `${prefix}${dex}${shiny ? 's' : ''}`;
  const m = monCache.get(key);
  if (m === undefined) {
    monCache.set(key, 'loading');
    PmdMon.fetch(dex, shiny, prefix).then((mm) => monCache.set(key, mm));
    getFace(dex, shiny);  // its portraits come along, so they are cached for offline use like the sprites
    return null;
  }
  return m === 'loading' ? null : m;
}
const monOf = (p) => (p.isEgg() ? null : getMon(p.speciesId, p.shiny));
// emotion portraits (faces.js): one small file per species, fetched once. A failed fetch
// (offline, never seen) is tried again later; until then callers show the symbol alone.
const faceCache = new Map();  // "25" / "25s" -> FaceSet (or null while loading)
function getFace(dex, shiny) {
  const key = `${dex}${usesShinyFaces(dex, shiny) ? 's' : ''}`, f = faceCache.get(key);
  if (f === undefined || (f && f.failed && millis() - f.at > 30000)) {
    faceCache.set(key, null);
    FaceSet.fetch(dex, shiny).then((fs) => { fs.at = millis(); faceCache.set(key, fs); });
    return null;
  }
  return f && f.loaded ? f : null;
}
// one portrait, s screen px per pixel, on whole device pixels so it stays crisp
function drawFace(dex, shiny, name, x, y, s = 1) {
  const fs = getFace(dex, shiny), c = fs && fs.canvas(name);
  if (c) drawPixels(c, x, y, c.width * s, c.height * s);
  return !!c;
}
const evoFrom = new Map();  // uid -> previous form's PmdMon during the evolution flicker

// ---------------------------------------------------------------- expressions (express.js)
// What Pokemon show instead of words: a portrait and a symbol in a bubble. One set for
// whatever place is on screen; it is emptied when the screen changes.
const expr = new Expressions();
const pk = (p) => `p${p.uid}`, wk = (id) => `w${id}`;
let exprScreen = '';
// a symbol, about 16 px, centred. They mean the same everywhere (EXPR in express.js).
function drawSymbol(name, cx, cy, disc = true) {
  const plate = () => { if (disc) { fillCircle(cx, cy, 10.5, '#fff'); strokeCircle(cx, cy, 10.5, 'rgba(42,42,54,0.75)', 1.2); } };
  const mark = (col, ch) => { fillCircle(cx, cy, 9.5, '#fff'); fillCircle(cx, cy, 8.2, col); ctext(ch, cy - 7.5, 1.75, '#fff', cx); };
  switch (name) {
    case 'bang': mark('#e8912d', '!'); break;
    case 'ask': mark('#4a7fc0', '?'); break;
    case 'warn': fillTri(cx, cy - 11, cx - 11.5, cy + 8.5, cx + 11.5, cy + 8.5, '#fff'); fillTri(cx, cy - 8, cx - 8.8, cy + 7, cx + 8.8, cy + 7, '#d9483b'); ctext('!', cy - 5.5, 1.45, '#fff', cx); break;
    case 'heart': heartPic(cx, cy, 20); break;
    case 'food': plate(); carePic('ICON_FOOD', cx - 8, cy - 8, 1); break;
    case 'bath': plate(); carePic('ICON_CLEAN', cx - 8, cy - 8, 1); break;
    case 'toy': plate(); drawToy(cx, cy, 6.5, 0.4); break;
    case 'zz': plate(); ctext('Zz', cy - 6, 1.25, '#4a5fb0', cx); break;
    case 'note': plate(); ctext('\u266a', cy - 8, 1.7, '#2f9a8a', cx); break;
    case 'dots': plate(); for (const d of [-5, 0, 5]) fillCircle(cx + d, cy + 1, 1.8, '#6c6a72'); break;
    case 'blush': plate(); for (const d of [-1, 1]) { fillEllipse(cx + d * 4.8, cy + 2, 3.1, 2.2, '#f29bb4'); fillCircle(cx + d * 3, cy - 3, 1.3, '#4a4652'); } break;
    case 'star': plate(); sign('star', cx, cy, 7); break;
    case 'hurt': plate(); for (let i = 0; i < 4; i++) { const an = Math.PI / 4 + (i * Math.PI) / 2; line(cx + Math.cos(an) * 2.5, cy + Math.sin(an) * 2.5, cx + Math.cos(an) * 7.5, cy + Math.sin(an) * 7.5, '#d9483b', 2.2); } break;
    case 'dizzy': plate(); g.beginPath(); for (let i = 0; i <= 40; i++) { const an = i * 0.42, r = 0.9 + i * 0.16; g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(an) * r, cy + Math.sin(an) * r); } g.strokeStyle = '#7a5fb0'; g.lineWidth = 1.6; g.stroke(); break;
    default: break;
  }
}
// One bubble for `who` (if it has something to show): a 40 px portrait with its symbol on
// the corner, or the symbol alone. Thought bubble = a need, pointed tail = a reaction.
// body: { x, top, bottom, w }; blocked: rectangles it must not cover (it adds its own).
function drawExpression(who, dex, shiny, body, now, blocked) {
  const en = expr.of(who, now);
  if (!en) return false;
  const lk = lookOf(dex, shiny, en.kind, !!getFace(dex, shiny)), full = !en.small && !!lk.face, size = full ? BUBBLE.face : BUBBLE.symbol;
  if (!full && !lk.sym) return false;  // a face that can't be shown, and no symbol for it: nothing
  // placed once, then it follows the Pokemon; placed again if that takes it off the screen or onto something
  if (!en.pos || en.size !== size || !bubbleFree(body.x + en.pos.dx, body.top + en.pos.dy, size, blocked)) {
    const c = placeBubble(body, size, blocked);
    en.pos = { dx: c.x - body.x, dy: c.y - body.top, side: c.side }; en.size = size;
  }
  const x = Math.round(body.x + en.pos.dx), y = Math.round(body.top + en.pos.dy), side = en.pos.side, { scale, alpha } = bubblePhase(en, now);
  blocked.push({ x: x - 3, y: y - 3, w: size + 6, h: size + 6 });
  const tx = side === 'above' ? Math.max(x + 9, Math.min(x + size - 9, body.x)) : side === 'right' ? x : x + size;
  const ty = side === 'above' ? y + size : y + size / 2;
  const [ox, oy] = side === 'above' ? [0, 1] : side === 'right' ? [-1, 0] : [1, 0];  // toward the Pokemon
  g.save();
  g.globalAlpha = alpha;
  g.translate(tx + ox * 8, ty + oy * 8); g.scale(scale, scale); g.translate(-(tx + ox * 8), -(ty + oy * 8));
  const ink = 'rgba(42,42,54,0.9)', r = full ? 7 : 10;
  if (lk.style === 'thought') {
    fillCircle(tx + ox * 5, ty + oy * 5, 3.4, '#fff'); strokeCircle(tx + ox * 5, ty + oy * 5, 3.4, ink, 1.3);
    fillCircle(tx + ox * 11, ty + oy * 11, 2, '#fff'); strokeCircle(tx + ox * 11, ty + oy * 11, 2, ink, 1.2);
    fillRound(x - 1, y - 1, size + 2, size + 2, r + 5, '#fff'); strokeRound(x - 1, y - 1, size + 2, size + 2, r + 5, ink, 1.6);
  } else {
    const [px, py] = [oy * 6, ox * 6];  // across the tail
    fillTri(tx - px, ty - py, tx + px, ty + py, tx + ox * 9, ty + oy * 9, ink);
    fillRound(x - 1, y - 1, size + 2, size + 2, r, '#fff'); strokeRound(x - 1, y - 1, size + 2, size + 2, r, ink, 1.6);
    fillTri(tx - px * 0.72 - ox * 1.5, ty - py * 0.72 - oy * 1.5, tx + px * 0.72 - ox * 1.5, ty + py * 0.72 - oy * 1.5, tx + ox * 6.5, ty + oy * 6.5, '#fff');
  }
  if (full) {
    if (lk.style === 'thought') { g.save(); g.beginPath(); g.roundRect(x + 3, y + 3, 42, 42, 9); g.clip(); drawFace(dex, shiny, lk.face, x + 4, y + 4, 1); g.restore(); }
    else drawFace(dex, shiny, lk.face, x + 4, y + 4, 1);
    if (lk.sym) drawSymbol(lk.sym, x + size - 4, y + 4);
  } else drawSymbol(lk.sym, x + size / 2, y + size / 2, false);
  g.restore();
  return true;
}

// ---------------------------------------------------------------- actors (pets in the world)
const actors = new Map();
const sceneOf = (p) => (inPasture(p) ? PASTURE : currentScene());
function actorOf(p) {
  let a = actors.get(p.uid);
  const sc = sceneOf(p);
  if (!a || a.scene !== sc) {  // new, or it just moved between the habitat and the pasture
    const [x, y] = openSpot(sc, neighbors(p, sc), RULES.pasture.minGap);
    a = { scene: sc, x, y, tx: x, ty: y, mode: 0, act: PMD_IDLE, t0: millis(), until: 0, walkLast: 0, poops: [] };
    actors.set(p.uid, a);
  }
  // poop piles live next to their owner (the pasture has none)
  const piles = sc === PASTURE ? 0 : p.poops;
  while (a.poops.length < piles) {
    let q = randomSpot(sc);  // clear of the equipment, the Pokemon, the other pile and the buttons
    for (let i = 0; i < 30 && (gearNow.home.some((it) => Math.hypot(q[0] - it.x, q[1] - it.y + 14) < 58) || Math.hypot(q[0] - a.x, q[1] - a.y) < 50 || a.poops.some((o) => Math.hypot(q[0] - o[0], q[1] - o[1]) < 44) || q[1] > 350); i++) q = randomSpot(sc);
    a.poops.push(q);
  }
  if (a.poops.length > piles) a.poops.length = piles;
  return a;
}
// where the other pets of the same place are, or are walking to
function neighbors(p, sc) {
  const out = [];
  for (const [uid, b] of actors) if (uid !== p.uid && b.scene === sc) out.push(b, { x: b.tx, y: b.ty });
  return out;
}
// the pasture is seen from a bit farther away
function worldScale(m, far = false) {
  return placeScale(m && m.acts[PMD_IDLE], far);
}

// ---- play: toys and social play move the actors themselves (play.js)
const playground = new Playground();  // the habitat: toys
// equipment used in front of the player (gearlife.js); one decision a game minute, like the minute rule
const homeGear = new GearLife('home', Math.random, PET_TICK_MS), yardGear = new GearLife('yard', Math.random, PET_TICK_MS);
const meadow = new Playground(), yardLife = new YardLife();  // the pasture: friends, feeder, pond
const homeHabits = new Habits(), yardHabits = new Habits(), buddies = new Buddies();  // what each does by itself, by its personality
meadow.isFree = (uid) => !yardLife.busy(uid) && !yardGear.busy(uid) && ui.sel !== uid;
const PASTURE_FIELD = {
  walkable: (x, y) => walkable(PASTURE, x, y), clearPath: (...q) => clearPath(PASTURE, ...q), randomSpot: () => randomSpot(PASTURE), ...PASTURE_SPOTS,
  wayIsFree: (from, x, y) => wayIsFree(from, x, y, [...actors.values()].filter((o) => o.scene === PASTURE && Math.hypot(o.x - from.x, o.y - from.y) > 1), 44),
};
const watching = (place) => ui.screen === place && !ui.train && !ui.bath && !game.starterPet() && !game.player.news && !game.activeCeremony();
let playLast = 0, playScene = -1;
const epochNow = () => Math.floor(Date.now() / 1000);
// ---- equipment standing in the places (DESIGN.md §10b): where each placed piece is this frame,
// and where Pokemon can stand to use it. Solid pieces are obstacles for walking.
const gearNow = { home: [], yard: [] }, gearPlaced = { home: null, yard: null };
function gearItems(where) {
  const sc = where === 'yard' ? PASTURE : currentScene(), s = where === 'yard' ? 2 : 3, slots = gearSlots(sc);
  const list = placedGear(game.gear, where).filter((q) => slots[q.slot]).map(({ id, slot }) => ({ id, slot, x: slots[slot][0], y: slots[slot][1], s }));
  const key = `${sc}:${list.map((it) => `${it.slot}${it.id}`)}`, was = gearPlaced[where];
  if (was && was.key === key) list.forEach((it, i) => Object.assign(it, was.at[i]));  // worked out once per arrangement
  else {
    const put = () => setSolids(sc, list.flatMap(solidsOf)), at = [];
    put();
    for (const it of list) { at.push(placeSpots(it.id, it.x, it.y, s, (x, y) => walkable(sc, x, y), (...q) => clearPath(sc, ...q))); Object.assign(it, at[at.length - 1]); put(); }
    gearPlaced[where] = { key, at };
  }
  setSolids(sc, list.flatMap(solidsOf));
  return (gearNow[where] = list);
}
// leaving a place: whatever its Pokemon were doing with the equipment just ends (nothing given)
function stopGear(life) {
  if (!life.tasks.size) return;
  for (const uid of life.tasks.keys()) { const a = actors.get(uid); if (a) { a.pose = null; a.until = 0; } }
  life.clear();
}
// what they show when it goes well: their faces, never words
function gearEvents(evs, now) {
  for (const e of evs) {
    const P = pk(e.p);
    if (e.kind === 'arrive') {
      const q = e.with && petByUid(e.with);
      if (q) { expr.show(P, 'social', now, { with: pk(q) }); expr.show(pk(q), 'social', now, { with: P }); }
      if (e.id === 'music') sfx('gear_music');
    } else if (e.kind === 'done' && e.r) {
      const kind = e.r.kind === 'train' ? 'trained' : e.r.kind === 'fun' ? 'played' : 'liked';
      expr.show(P, kind, now);
    }
  }
}
function updatePlay(now) {
  const sc = currentScene(), dt = now - playLast;
  playLast = now;
  if (sc !== playScene) { playground.clear(); stopGear(homeGear); playScene = sc; }
  const settle = (p) => { const a = p && actors.get(p.uid); if (a) a.until = 0; };
  if (sc !== habitScene) { stopGear(homeHabits); habitScene = sc; }
  if (ui.sel) for (const h of [homeHabits, yardHabits]) h.drop(ui.sel, actors.get(ui.sel), now);  // the player looks at it
  if (ui.sel && buddies.busy(ui.sel)) buddies.clear(actors);
  gearItems('home'); gearItems('yard');
  const homeOn = watching('world') && game.companion && !game.companion.away && !joining();
  if (!homeOn) { stopGear(homeGear); stopGear(homeHabits); }
  if (!watching('pasture')) { stopGear(yardGear); stopGear(yardHabits); buddies.clear(actors); }
  // places that aren't on screen are paused
  if (homeOn) {
    const p = game.companion, a = actorOf(p);
    if (held(p) && playground.busy(p.uid)) { a.pose = { act: 'idle' }; return; }  // the ball waits until its buttons close
    const field = { walkable: (x, y) => walkable(sc, x, y), clearPath: (...q) => clearPath(sc, ...q), randomSpot: () => randomSpot(sc) };
    for (const e of playground.update([p], new Map([[p.uid, a]]), field, now, dt)) { if (e.kind === 'toyDone' && expr.show(pk(e.a), 'played', now)) sfx('ex_pos'); settle(e.a); }
    if (!p.isEgg()) gearEvents(homeGear.update([p], new Map([[p.uid, a]]), gearNow.home, field, now, dt, epochNow(), (uid) => !playground.busy(uid) && !held(p)), now);
    habitEvents(homeHabits.update([p], new Map([[p.uid, a]]), field, habitPlace('home'), now, dt, (uid) => !playground.busy(uid) && !homeGear.busy(uid) && !held(p) && !ui.arrange && !(a.react && now < a.react.until)), now);
    if (ui.cheer === p.uid) { ui.cheer = 0; if (p.nature === 'brave' && canPlay(p)) { a.react = { kind: 'celebrate', t0: now, until: now + 1600 }; expr.show(pk(p), 'proud', now); } }  // back from a fight
  } else if (watching('pasture')) {
    const pets = game.pasture, yard = new Map(pets.map((p) => [p.uid, actorOf(p)]));
    const busy = (uid) => meadow.busy(uid) || yardLife.busy(uid) || yardGear.busy(uid);
    if (ui.sel && busy(ui.sel)) {  // what it was doing waits while the player looks at it
      for (const p of pets) if (busy(p.uid) || yardHabits.busy(p.uid)) yard.get(p.uid).pose = { act: 'idle' };
      return;
    }
    for (const e of meadow.update(pets, yard, PASTURE_FIELD, now, dt)) {
      // two friends meet and then play: they show it in their faces, both at once
      const A = pk(e.a), B = pk(e.b);
      if (e.kind === 'met') { expr.show(A, 'greet', now, { with: B }); expr.show(B, 'friendly', now, { with: A }); } else { expr.show(A, 'played', now, { with: B }); expr.show(B, 'played', now, { with: A }); settle(e.a); settle(e.b); playedTogether(game.pals, e.a.uid, e.b.uid); game.save(); }
    }
    yardLife.update(pets, yard, PASTURE_FIELD, game.yard, now, dt, (uid) => !meadow.busy(uid) && !yardGear.busy(uid) && ui.sel !== uid);
    gearEvents(yardGear.update(pets, yard, gearNow.yard, PASTURE_FIELD, now, dt, epochNow(), (uid) => !meadow.busy(uid) && !yardLife.busy(uid) && ui.sel !== uid), now);
    const idle = (uid) => !busy(uid) && ui.sel !== uid && !ui.arrange && !(yard.get(uid).react && now < yard.get(uid).react.until);
    for (const e of buddies.update(game.pals, pets, yard, PASTURE_FIELD, now, dt, (uid) => idle(uid) && !yardHabits.busy(uid))) for (const [u, v] of [[e.a, e.b], [e.b, e.a]]) expr.show(pk({ uid: u }), e.mind, now, { with: pk({ uid: v }) });
    habitEvents(yardHabits.update(pets, yard, PASTURE_FIELD, habitPlace('yard'), now, dt, (uid) => idle(uid) && !buddies.busy(uid)), now);
  }
}
let habitScene = -1;
// what is around for the habits: pieces nobody uses, a free place at the feeder
function habitPlace(where) {
  const far = where === 'yard', life = far ? yardGear : homeGear, eating = far ? [...yardLife.tasks.values()].filter((t) => t.kind === 'eat').map((t) => t.slot) : [];
  return { items: gearNow[where], taken: (it) => life.users(it.slot) > 0, feeder: far ? PASTURE_FIELD.feeder.filter((_, i) => !eating.includes(i)) : [], feederX: FEEDER.x };
}
function habitEvents(evs, now) { for (const { p, mind } of evs) if (mind) expr.show(pk(p), mind, now); }
// a touch on the ground: some come to the finger, some step back
function touchGround(where, x, y) {
  const far = where === 'yard', H = far ? yardHabits : homeHabits, field = far ? PASTURE_FIELD : homeField();
  for (const p of here()) {
    if (p.isEgg() || meadow.busy(p.uid) || yardLife.busy(p.uid) || yardGear.busy(p.uid) || homeGear.busy(p.uid) || playground.busy(p.uid) || buddies.busy(p.uid)) continue;
    H.touched(p, actorOf(p), x, y, field, here().filter((q) => q !== p).map((q) => actorOf(q)));
  }
}
function giveToy(p) {
  if (playground.toys.has(p.uid)) { toast('Already playing'); return false; }
  if (homeGear.busy(p.uid)) { homeGear.cancel(p.uid); actorOf(p).pose = null; }  // the player's toy comes first
  if (!playground.giveToy(p, actorOf(p), { clearPath: (...q) => clearPath(currentScene(), ...q), randomSpot: () => randomSpot(currentScene()) })) {
    toast(p.sleeping ? 'It is sleeping' : p.eating() ? 'Still eating' : 'Busy right now'); sfx('deny'); return false;
  }
  sfx('play');
  return true;
}
// the toy ball; a simple two-tone one, drawn in code, is its stand-in
function drawToy(x, y, r, roll = 0) {
  if (art('need_play', x, y, r * 2.15, roll)) return;
  fillCircle(x, y, r, '#f2c14e');
  g.save(); g.translate(x, y); g.rotate(roll);
  g.beginPath(); g.arc(0, 0, r, -0.5, 0.5); g.arc(0, 0, r, Math.PI - 0.5, Math.PI + 0.5); g.closePath();
  g.fillStyle = '#3fa58e'; g.fill();
  g.restore();
  strokeCircle(x, y, r, UI.UI_INK, 1.8);
}
// its bubble already answers a stroke: more strokes don't start it again (anything else it showed gives way)
const beingPetted = (p, now) => { const e = expr.of(pk(p), now); return !!e && ['petted', 'liked', 'bashful', 'peek'].includes(e.kind); };
function petPet(p) {  // stroke or tap
  if (p.sleeping) return;
  const joy = p.caress(), now = millis();
  const a = actorOf(p);
  if (!beingPetted(p, now)) expr.show(pk(p), p.nature === 'shy' ? mindOf(p) : joy ? 'petted' : 'liked', now);
  if (p.nature === 'cuddly') a.love = now;  // it can't get enough: more hearts
  // pleased: what that looks like depends on the species (motion.js); most just stand and show it in their face
  if (!a.pose && !(a.react && now < a.react.until)) a.react = { kind: 'happy', t0: now, until: now + 1100, n: (a.pets = (a.pets || 0) + 1) };
  sfx('heart');
}
// ---- what an actor shows (motion.js decides which animation a meaning is for its species)
// a: { pose: {act, t, ...} | null, way }. Without a pose: `rest` (what it does by itself).
function presOf(dex, m, a, now, rest) {
  if (!a.pose) return rest;
  return present(dex, m, a.pose.act, a.pose.t || 0, { ...a.pose, now, way: a.pose.way || a.way, way8: a.pose.way8 || a.way8 });
}
// draws it: the action, a frame held still, a hop shown lower than drawn, a small shift
function drawPres(m, pr, x, y, s, on = g) {
  drawPmd(on, m, pr.act, x + (pr.dx || 0), y + (pr.dy || 0) * pmdScale(m, s), pr.t || 0, !!pr.loop, false, s, pr.frame !== undefined || pr.lift !== undefined ? pr : undefined);
}
// ---- animations assigned by hand (anims.js, hands.js): `what` is the activity. With one, its
// native frames are drawn; without, whatever motion.js chose (pr), as always.
const hands = new Hands();
// what was chosen in the Animation Studio in this browser (the real game: only if switched on there), else anims.json
followDraft(window.__studio || localStorage, !window.__studio, (cfg) => { if (cfg) hands.use(cfg); else hands.load(); });
const facing = (way, way8) => Math.max(0, DIRS.indexOf(agrees(way, way8) ? way8 : way));
// o: as in hands.get
function drawShown(who, dex, shiny, m, what, pr, x, y, s, now, o) {
  const h = hands.get(who, dex, shiny, what, now, o), n = o.dirt || 0, on = (k) => (n ? smudged(m, x, y, k, n) : g);
  if (!h || !drawNative(on(pmdScale(m, s)), h.set, h.anim, h.dir, h.frame, x, y, pmdScale(m, s))) drawPres(m, pr, x, y, s, on(pmdScale(m, s)));
}
// 0..4 levels of dirt, up to six smudges
const smudgesOf = (p) => [0, 1, 3, 4, 6][RULES.dirt.smudges.filter((v) => p.hygiene < v).length];
const lowEnergy = (p) => p.energy < FEEL.low && hands.assigned(p.speciesId, 'tired');
// asleep on the cushion: from its feet to the middle of its body, which lies on the middle of the cushion
const lieAt = (m, s) => { const mid = m.acts[PMD_SLEEP]?.mid, k = pmdScale(m, s); return mid ? [-mid[0] * k, mid[1] * k] : [0, 0]; };
// what a Pokemon of the habitat or the pasture is doing: [activity, the way it faces]
function doing(p, a, act, now, far) {
  const way = facing(a.pose ? a.pose.way || a.way : a.way, a.pose ? a.pose.way8 || a.way8 : a.way8);
  if (p.sleeping) return ['sleep', 0];
  if (p.eating()) return far ? ['gear.feeder', 0] : ['eat', 0];
  if (a.pose) return a.pose.act === 'idle' ? ['idle', 0] : [whatOf(a.pose), way];
  if (a.react && now < a.react.until && act === PMD_IDLE) return [a.react.kind === 'happy' ? 'pet' : a.react.kind, 0];
  if (act === PMD_WALKL || act === PMD_WALKR || a.mode === 1) return ['walk', way];
  if (act === PMD_IDLE && now < (a.faceUntil || 0)) return ['look', way];
  return [lowEnergy(p) ? 'tired' : 'idle', 0];
}
// the piece it is using this moment, if any, and how it was placed at it by hand
function usedBy(p, far) {
  if (!hands.any) return null;
  if (far && p.eating() && yardLife.tasks.get(p.uid)?.kind === 'eat') return { id: 'feeder', x: FEEDER.x, y: FEEDER.y, s: 2 };
  const t = (far ? yardGear : homeGear).task(p.uid);
  return t && t.phase === 'do' && !t.path.length ? gearNow[far ? 'yard' : 'home'].find((it) => it.slot === t.slot) || null : null;
}
// out on an expedition nothing tells an actor to stand: after walking it keeps looking
// the way it went for a moment, then turns to the camera
function restOf(dex, m, a, now) {
  if (a.pose && isWay(a.pose.act)) a.walked = now;
  return now - (a.walked || 0) < 2500 ? stand(profileOf(dex), m, a.way, now, a.way8) : { act: PMD_IDLE, t: now, loop: true };
}

function behNext(p, a, m, now) {
  a.t0 = now;
  const G = movesLike(profileOf(p.speciesId), p), low = p.mood() === MOOD_SAD;  // a need unmet: it moves about less
  const r = rand(100);
  if (r < (a.scene === PASTURE ? 30 : 45) * G.roam * (low ? 0.5 : 1) && m && (m.has(PMD_WALKL) || m.has(PMD_WALKR))) {
    const sc = a.scene, others = neighbors(p, sc);
    for (let i = 0; i < 12; i++) {
      const [x, y] = openSpot(sc, others, RULES.pasture.minGap);
      if (Math.hypot(x - a.x, y - a.y) > 40 && clearPath(sc, a.x, a.y, x, y) && (sc !== PASTURE || wayIsFree(a, x, y, others, 48))) { a.mode = 1; a.tx = x; a.ty = y; a.until = now + 15000; return; }
    }
  }
  // an idle moment: now and then one of its own gestures (a nod, a stretch, sitting down), else it stands
  const own = m ? gesturesOf(p.speciesId, m, low) : [];
  if (own.length && Math.random() < G.gesture * (low ? 1.5 : 1)) { a.mode = 2; a.act = own[rand(own.length)]; a.until = now + gestureMs(m, a.act, 2500 + rand(3000)); return; }
  a.mode = 0; a.until = now + (2000 + rand(4000)) * G.pause * (low ? 1.4 : 1);
}

function stepActor(p, a, m, now) {
  if (!held(p) && !a.pose && !p.eating()) expr.feel(pk(p), p, now, { mind: mindOf(p), ...(inPasture(p) ? {} : { dirtyAt: RULES.dirt.shows }) });  // what it feels, now and then (the habitat and the pasture alike)
  if (p.isEgg() || !m) return PMD_IDLE;
  if (a.slept && !p.sleeping) a.react = { kind: 'wake', t0: now, until: now + 1400 };  // it gets up (its own Wake, if it has one)
  a.slept = p.sleeping;
  const mood = p.mood();
  if (mood === MOOD_SLEEPING && m.has(PMD_SLEEP)) { a.mode = 0; return PMD_SLEEP; }
  if (mood === MOOD_EATING) {  // stands still and eats (drawn by its "eat" presentation)
    a.t0 = 0; a.mode = 0; a.until = now + 600;
    return m.has(PMD_EAT) ? PMD_EAT : PMD_IDLE;
  }
  // (an unmet need is not shown with the hurt animation any more: it shows in its face, in a
  // thought bubble, and in moving about less. Hurt is for being hit.)
  if (a.pose) { a.mode = 0; a.until = now + 600; return PMD_IDLE; }  // playing: drawn from its pose
  if (a.react && now < a.react.until) { a.mode = 0; a.until = Math.max(a.until, now + 400); return PMD_IDLE; }
  if (held(p)) {
    if (a.mode === 1 || now > a.until) { a.mode = 0; a.t0 = now; a.until = now + 600; }
  } else if (now > a.until) behNext(p, a, m, now);
  if (a.mode !== 1) a.walkLast = 0;
  if (a.mode === 1) {
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy);
    if (d < 3) { a.faceUntil = now + 1800 + rand(1500); behNext(p, a, m, now); return PMD_IDLE; }  // it keeps looking the way it went
    const dt = Math.min(a.walkLast ? now - a.walkLast : 16, 100);
    a.walkLast = now;
    const step = Math.min((32 * movesLike(profileOf(p.speciesId), p).speed * dt) / 1000, d);  // strolling is only for show: each species at its own pace
    a.x += (dx / d) * step; a.y += (dy / d) * step;
    a.way = heading(dx, dy, a.way);
    a.way8 = heading8(dx, dy, a.way8);
    return walkAct(m, a.way, dx, a.way8);
  }
  return a.mode === 2 && m.has(a.act) ? a.act : PMD_IDLE;
}

// ---------------------------------------------------------------- world screen
const CRACK1 = [[15, 8], [16, 9], [15, 10]];
const CRACK2 = [[11, 13], [12, 14], [11, 15], [20, 12], [19, 13], [20, 14]];

function drawEgg(p, x, y, now, s = 2.5) {
  const wob = p.eggCracks() ? Math.sin(now / 90) * p.eggCracks() * 1.5 : Math.sin(now / 700) * 0.8;
  const x0 = x - 16 * s + wob, y0 = y - 30 * s;
  drawMap('EGG', x0, y0, s);
  if (p.eggCracks() >= 1) for (const [cx, cy] of CRACK1) fillRect(x0 + cx * s, y0 + cy * s, s, s, INK_K);
  if (p.eggCracks() >= 2) for (const [cx, cy] of CRACK2) fillRect(x0 + cx * s, y0 + cy * s, s, s, INK_K);
}

function drawEvolveFX(p, now) {  // full-screen evolution sequence over the dimmed world
  fillRect(0, 0, W, W, 'rgba(10,12,30,0.75)');
  const t = p.evolveT(), cx = CX, cy = 210, ground = 300;
  const halo = 36 + t * 150 + 8 * Math.sin(now * 0.02);
  for (let k = 0; k < 4; k++) strokeCircle(cx, cy, halo - k * 7, '#fff', 1);
  const base = now * 0.004;
  for (let i = 0; i < 12; i++) {
    const ang = base + (i * Math.PI) / 6, len = 90 + 70 * (0.5 + 0.5 * Math.sin(now * 0.012 + i));
    line(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len, '#fff', 1);
  }
  const period = 60 + 220 * (1 - t), old = evoFrom.get(p.uid);
  const showOld = t < 0.9 && old && Math.floor(now / period) % 2 === 0;
  drawPmd(g, showOld ? old : monOf(p), PMD_IDLE, cx, ground, 0, true, true, 5);
  for (let i = 0; i < 10; i++) {
    const ang = (i * Math.PI) / 5 + t * 4, d = (Math.floor(now / 14) + i * 33) % 200;
    fillRect(cx + Math.cos(ang) * d - 2, cy + Math.sin(ang) * d - 2, 5, 5, i & 1 ? C(0xff, 0xe0, 0x70) : '#fff');
  }
  if (t > 0.9) fillCircle(cx, cy, (300 * (t - 0.9)) / 0.1, '#fff');
  ctext(STR.EVOLVING, 380, 2, '#fff');
}

function drawToyOnGround(b) { fillEllipse(b.x, b.y, 9, 3, 'rgba(0,0,0,0.25)'); drawToy(b.x, b.y - 9, 9, b.roll); }
function drawHearts(p, a, now) {  // three hearts floating up
  const k = 1 - timeLeft(p.heartUntil) / 1500;
  for (let i = 0; i < 3; i++) {
    const t = k * 1.4 - i * 0.2;
    if (t > 0 && t < 1) heartPic(a.x - 8 + i * 18 + 4 * Math.sin(now / 160 + i), a.y - 48 - t * 44, 17);
  }
}

function drawLove(a, now) {  // a cuddly one, petted: hearts all around it
  const k = (now - a.love) / 1800;
  for (let i = 0; i < 7; i++) {
    const t = k * 1.5 - (i % 4) * 0.12, side = (i - 3) * 15; if (t <= 0 || t >= 1) continue;
    g.globalAlpha = 1 - t * t; heartPic(a.x + side + 5 * Math.sin(now / 170 + i * 2), a.y - 14 - (i % 3) * 14 - t * 52, 12 + (i % 3) * 3); g.globalAlpha = 1;
  }
}

function drawRipples(x, y, deep, now) {  // rings going out from whoever stands in the water
  for (let i = 0; i < 2; i++) {
    const k = (now / 1500 + i / 2) % 1;
    g.beginPath(); g.ellipse(x, y, 16 + k * 16, 5 + k * 6, 0, 0, Math.PI * 2);
    g.strokeStyle = `rgba(235,248,255,${(1 - k) * 0.75 * deep})`; g.lineWidth = 1.5; g.stroke();
  }
}
function drawSplash(a, t, now) {  // at the pond: bubbles to wash, a few drops to drink
  const n = t.kind === 'wash' ? 7 : 2;
  for (let i = 0; i < n; i++) {
    const k = ((now / 900 + i / n) % 1), x = a.x + Math.sin(i * 2.4) * 24, y = a.y - 8 - k * 46;
    g.globalAlpha = 1 - k; fillCircle(x, y, t.kind === 'wash' ? 4 + (i % 3) * 2 : 3, '#eaf7ff'); strokeCircle(x, y, t.kind === 'wash' ? 4 + (i % 3) * 2 : 3, PAL.b, 1); g.globalAlpha = 1;
  }
}

// Eating must be visible for every species, and most have no eating sprite. What shows it
// is the food: it lies in front of the pet and disappears in bites, with crumbs. The pet
// itself is not squashed: it plays its eating animation, or dips its head a pixel.
const BITES = [[12, 4], [4, 5], [12, 11]];  // on the 16x16 food icon
function drawSnack(p, a, now, far) {
  const k = 4.6 * (1 - timeLeft(p.eatUntil) / EAT_ANIM_MS), bites = Math.floor(k);  // the 4th one finishes it
  const s = far ? 2 : 3, x = a.x - 8 * s, y = a.y - 5 * s;
  if (bites < 4) {
    g.save();
    for (const [bx, by] of BITES.slice(0, bites)) {
      g.beginPath(); g.rect(x, y, 16 * s, 16 * s); g.arc(x + bx * s, y + by * s, 4.5 * s, 0, Math.PI * 2); g.clip('evenodd');
    }
    carePic(a.snack || 'ICON_FOOD', x, y, s);
    g.restore();
  }
  const t = k % 1;  // crumbs fly after each bite
  if (bites < 1 || t > 0.7) return;
  for (let i = 0; i < 6; i++) {
    const dir = i - 2.5, cx = a.x + dir * (3 + t * 13) * (s / 2), cy = a.y + 2 - (Math.sin((t / 0.7) * Math.PI) * (12 + (i % 3) * 7) - t * 10) * (s / 2);
    fillRect(cx - 2, cy - 2, 4, 4, i % 2 ? '#fff3c4' : SNACK_COL[a.snack] || PAL.r);
  }
}

function renderPlace(now) {  // the habitat or the pasture
  const far = ui.home === 'pasture', sc = far ? PASTURE : currentScene();
  g.drawImage(sceneCanvas(sc), 0, 0);
  sceneAnim(sc, g, now);

  // pets + eggs, depth sorted by y
  const list = here().map((p) => ({ p, a: actorOf(p), m: monOf(p) }));
  for (const it of list) {
    it.act = stepActor(it.p, it.a, it.m, now);
    it.x = it.a.x + (it.a.pose?.lean || 0); it.y = it.a.y; it.z = it.y;
    if (it.a.pose?.lie && it.m) { const [dx, dy] = lieAt(it.m, worldScale(it.m, far)); it.x += dx * it.a.pose.lie; it.y += dy * it.a.pose.lie; }
    const at = it.m && usedBy(it.p, far), pl = at && hands.place(it.p.speciesId, `gear.${at.id}`);
    if (!pl) continue;
    const [dx, dy] = shiftAt(pl, at, it.x);
    it.x += dx; it.y += dy; it.z = pl.layer === 'front' ? Math.max(it.y, at.y + 0.5) : pl.layer === 'behind' ? Math.min(it.y, at.y - 0.5) : it.y;
    if (pl.way !== 'auto') it.way = wayAt(pl.way, at.flip);
  }
  for (const { a } of list) for (const [x, y] of a.poops) drawMap('POOP', x - 16, y - 24, 1);
  list.sort((u, v) => u.z - v.z);
  let guest = !far && ui.join && ui.join.kind === 'guest';  // the friend that followed the companion home
  // equipment (and the feeder), in depth order with the Pokemon; flat things from their far edge,
  // so whoever is on them is drawn over them
  const depth = (it) => (it.id !== 'feeder' && GEAR[it.id].flat ? it.y - artSize(it.id)[1] * it.s : it.y);
  const items = [...gearNow[far ? 'yard' : 'home'], ...(far ? [{ id: 'feeder', x: FEEDER.x, y: FEEDER.y, s: 2 }] : [])]
    .map((it) => ({ ...it, z: depth(it) })).sort((u, v) => u.z - v.z);
  let gi = 0;
  for (const { p, a, m, act, x, y, z, way } of list) {
    while (gi < items.length && items[gi].z <= z) drawGearItem(items[gi++], now, far);
    if (guest && ui.join.g.y < y) { drawGuest(now); guest = false; }
    const deep = far && yardLife.wet(p.uid) ? depthAt(x, y) : 0, down = Math.round(deep * 15);  // in the pond: that much of it is under water
    if (deep) drawRipples(x, y, deep, now); else fillEllipse(x, y, 18, 6, 'rgba(0,0,0,0.22)');
    if (p.uid === ui.sel) {
      const pulse = 2 * Math.sin(now / 200);
      g.beginPath(); g.ellipse(x, y, 24 + pulse, 9 + pulse / 2, 0, 0, Math.PI * 2);
      g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
    }
    if (p.isEgg()) { drawEgg(p, a.x, a.y, now, far ? 1.5 : 2.5); continue; }
    if (!m) { ctext('...', a.y - 30, 2, '#fff', a.x); continue; }
    const toy = playground.toys.get(p.uid);
    if (toy && toy.ball.y < a.y) drawToyOnGround(toy.ball);
    const eats = p.eating() && !p.sleeping;
    const dex = p.speciesId, G = profileOf(dex), walking = act === PMD_WALKL || act === PMD_WALKR || act === PMD_WALKU || act === PMD_WALKD;
    const pr = eats ? present(dex, m, 'eat', 0, { now })
      : a.pose ? presOf(dex, m, way ? { ...a, pose: { ...a.pose, way, way8: way } } : a, now)
        : a.react && now < a.react.until && act === PMD_IDLE ? present(dex, m, a.react.kind, now - a.react.t0, { now, way: 'down', n: a.react.n })
          : walking ? { act, t: (now - a.t0) * G.stride, loop: true }
            : a.mode === 2 && act !== PMD_IDLE ? { act, t: now - a.t0, loop: false, lift: act === PMD_HOP ? G.lift : undefined }
              : act === PMD_IDLE && now < (a.faceUntil || 0) ? stand(G, m, a.way, now, a.way8)
                : { act, t: now - a.t0, loop: true };
    const [what, dir] = doing(p, a, act, now, far);
    const leap = what === 'gear.course' ? hands.jump(dex, p.shiny, a.pose.jump, now) : null;
    if (deep) { g.save(); g.beginPath(); g.rect(0, 0, W, y + 1); g.clip(); }
    if (!leap || !drawNative(g, leap.set, leap.anim, dir, leap.frame, x, y, pmdScale(m, worldScale(m, far)))) drawShown(a, dex, p.shiny, m, what, pr, x, y + down, worldScale(m, far), now, { dirt: smudgesOf(p), dir: way ? facing(way) : dir, again: a.pose ? a.pose.blow : what === 'pet' || what === 'refuse' ? a.react?.t0 : undefined });
    if (deep) { g.restore(); fillEllipse(x, y + 1, 17, 3.5, 'rgba(150,210,240,0.75)'); }  // the water closes around it
    if (eats) drawSnack(p, a, now, far); else a.snack = '';
    const bathing = far && yardLife.washing(p.uid);
    if (bathing) drawSplash(a, bathing, now);
    if (!far && p.hygiene < RULES.dirt.shows && !p.sleeping) drawFlies(x, y, (m.acts[PMD_IDLE]?.base || 30) * worldScale(m, far), now);
    if (a.pose?.what === 'gear.basin') drawSplash({ x, y }, { kind: 'wash' }, now + 450);  // it gets the bubbles too
    if (toy && toy.ball.y >= a.y) drawToyOnGround(toy.ball);
    if (now - (a.love || -9999) < 1800) drawLove(a, now);
    if (p.showHeart() && !expr.of(pk(p), now)) drawHearts(p, a, now);  // its bubble already has the heart
  }
  while (gi < items.length) drawGearItem(items[gi++], now, far);
  if (guest) drawGuest(now);
  if (ui.arrange) drawSlots(far ? 'yard' : 'home', now);

  drawLighting(g, now, sceneHour(), false);
  if (!far) drawPuffs(now);

  // labels over the lighting so they stay readable
  needAt = null;
  for (const { p, a, m } of list) {
    const top = a.y - (m ? (m.acts[PMD_IDLE]?.base || 30) * worldScale(m, far) : far ? 48 : 80) - 4;
    if (p.sleeping) text('Zz', a.x + 12, top - 6, 2, UI.UI_INK_NIGHT);
    const alert = !far && !p.isEgg() && (p.wantEvolveButton() || p.canRunawayNow() || p.wantFarewellButton() || p.lowestStat() < 25);
    if (!p.isEgg() && m) {  // what it feels: a portrait bubble, clear of the top, its name tag and its buttons
      const idle = m.acts[PMD_IDLE], bw = idle ? idle.w * worldScale(m, far) * 0.7 : 50, blocked = far ? [...HUD_PASTURE] : [...HUD_HOME];
      if (p.uid === ui.sel && !far) { const c = careSpots(p); blocked.push({ x: c.tag[0] - 70, y: c.tag[1] - 2, w: 140, h: TAG_H + 4 }, ...c.spots.map(([bx, by]) => ({ x: bx - BTN_R, y: by - BTN_R, w: BTN_R * 2, h: BTN_R * 2 }))); }
      const says = expr.of(pk(p), now);
      if (!far && (!says || EXPR[says.kind].need) && drawNeed(p, a.x, top, now, bw)) continue;
      if (drawExpression(pk(p), p.speciesId, p.shiny, { x: a.x, top, bottom: a.y, w: bw }, now, blocked)) continue;
    }
    if (p.uid === ui.sel) continue;  // its name tag is there
    if (p.overweight()) { const wx = a.x - 22, wy = a.y + 6; fillCircle(wx, wy, 10, 'rgba(42,42,54,0.8)'); drawWeight(wx, wy); }
    if (alert) { fillCircle(a.x, top - 12, 10, p.wantEvolveButton() ? UI.UI_BAR_BAD : UI.UI_BAR_WARN); ctext('!', top - 19, 1.7, '#fff', a.x); }
  }

  if (!far && ui.join && ui.join.kind === 'guest') {
    const j = ui.join, m = getMon(j.dex, false), c = list.find((it) => it.p.uid === j.uid);
    const idle = m && m.acts[PMD_IDLE], top = j.g.y - (idle ? (idle.base || idle.h) * worldScale(m) : 60) - 4;
    if (c && j.phase === 'yes') joinHearts(j.scene, c.a.x, c.a.y, j.g.x, j.g.y, now, c.a.y - top);
    if (j.g.fade > 0.5) drawExpression('guest', j.dex, false, { x: j.g.x, top, bottom: j.g.y, w: idle ? idle.w * worldScale(m) * 0.7 : 40 }, now, [...HUD_HOME]);
  }

  if (far) { ctext('PASTURE', 25.5, 1.7, 'rgba(0,0,0,0.35)', CX + 1); ctext('PASTURE', 24, 1.7, '#fff'); }

  if (ui.arrange) { drawArrange(now); return; }  // arranging equipment: nothing else on top
  const p = selected();
  if (p && p.evolving()) { drawEvolveFX(p, now); return; }
  if (!p) drawDock(now); else if (far) drawVisit(p); else drawCare(p, now);
  if (!p && !game.companion) drawChoose(now);
  else if (!p && !far && game.companion.away) drawAway(now);
  drawPlaceDots();
  drawCelebration();
  drawOverlays(p);
}

// ---- equipment in the place (DESIGN.md §10): drawn standing on its spot, like the Pokemon
function drawGearItem(it, now, far) {
  if (it.id === 'feeder') { drawFeeder(it); return; }
  const life = far ? yardGear : homeGear, user = hands.any && [...life.tasks].find(([, t]) => t.slot === it.slot && t.phase === 'do');
  const pl = user && hands.place(petByUid(user[0])?.speciesId, `gear.${it.id}`), look = life.look(it, now, pl ? pl.hit : -1), s = it.s;
  if (it.id === 'ball' && look.ball) { drawArt(g, 'ball', look.ball.x, look.ball.y, s, { roll: look.ball.roll }); return; }
  const blow = BLOWS[it.id] ? (far ? yardHabits : homeHabits).blowAt(it.slot) : -1;
  drawArt(g, it.id, it.x, it.y, s, { tilt: look.tilt || (blow >= 0 ? tiltOf(it.id, blow) : 0), flip: it.flip });
  const [, h] = artSize(it.id);
  if (look.notes) for (let i = 0; i < 3; i++) {  // a little tune: notes drift up
    const k = (now / 1600 + i / 3) % 1, x = it.x + Math.sin(now / 500 + i * 2) * 10 + (i - 1) * 8, y = it.y - h * s - 4 - k * 40;
    g.globalAlpha = 1 - k; fillCircle(x, y, 3, UI.UI_INK); line(x + 2.5, y, x + 2.5, y - 10, UI.UI_INK, 1.5); line(x + 2.5, y - 10, x + 7, y - 7, UI.UI_INK, 1.5); g.globalAlpha = 1;
  }
  if (look.splash !== undefined) drawSplash({ x: it.x, y: it.y - 9 * s }, { kind: 'wash' }, now);
  if (look.zz) { const k = (now / 1400) % 1; g.globalAlpha = 1 - k; text('z', it.x + 10 + k * 8, it.y - h * s - 10 - k * 18, 1.4, '#fff'); g.globalAlpha = 1; }
}
// The communal feeder: its berries go down as they are eaten (empty only when none are left).
// Its stand-in is a plain bowl with a bar.
function drawFeeder({ x, y, s }) {
  const share = game.yard.food / RULES.pasture.meals;
  if (spriteState('feeder') !== 'no') { drawArt(g, 'feeder', x, y, s, { level: Math.min(FEEDER_LEVELS - 1, Math.ceil(share * (FEEDER_LEVELS - 1))) }); return; }
  fillEllipse(x, y - 4, 28, 8, 'rgba(0,0,0,0.22)'); fillEllipse(x, y - 14, 28, 14, '#7d5833'); fillEllipse(x, y - 18, 24, 9, '#4a3320');
  if (share > 0) fillEllipse(x, y - 18, 22 * Math.sqrt(share), 8 * Math.sqrt(share), '#e8503a');
}
// the piece of equipment drawn at (x, y), if any (the topmost)
function gearAt(where, x, y) {
  let best = null;
  for (const it of gearNow[where]) {
    const [w, h] = artSize(it.id), hw = Math.max(18, (w * it.s) / 2) + 4, top = it.y - Math.max(30, h * it.s) - 4;
    if (x >= it.x - hw && x <= it.x + hw && y >= top && y <= it.y + 8 && (!best || it.y > best.y)) best = it;
  }
  return best;
}
const homeField = () => { const sc = currentScene(); return { walkable: (x, y) => walkable(sc, x, y), clearPath: (...q) => clearPath(sc, ...q), randomSpot: () => randomSpot(sc) }; };
// The player tapped a piece of equipment: suggest it. In the habitat to the companion; in the
// pasture to the one that is selected, else the nearest that would go. It may say no: its face
// shows it, and a short line says why (the same limits as by itself: nothing is bypassed).
function suggestGear(where, it) {
  const life = where === 'yard' ? yardGear : homeGear, now = millis();
  let p = null;
  if (where === 'home') {
    p = game.companion;
    if (!p) { toast('Choose a companion first'); return; }
    if (p.away) { toast(`${petName(p)} is exploring`); return; }
    if (p.isEgg()) { toast('It has to hatch first'); return; }
  } else {
    const sel = selected(), pets = game.pasture.filter((q) => !q.isEgg() && actors.has(q.uid));
    const free = (q) => !meadow.busy(q.uid) && !yardLife.busy(q.uid) && !(q.uid !== sel?.uid && yardGear.busy(q.uid));
    const near = (q) => Math.hypot(actors.get(q.uid).x - it.x, actors.get(q.uid).y - it.y);
    if (sel && !sel.isEgg()) p = sel;
    else p = pets.filter((q) => free(q) && !whyNotHere(q, it)).sort((u, v) => near(u) - near(v))[0] || pets.filter((q) => !q.sleeping).sort((u, v) => near(u) - near(v))[0] || pets[0];
    if (!p) { toast('Nobody here to use it'); return; }
  }
  const a = actorOf(p), busyElse = where === 'yard' ? meadow.busy(p.uid) || yardLife.busy(p.uid) : playground.busy(p.uid);
  const why = busyElse ? 'busy' : life.suggest(p, a, it, where === 'yard' ? PASTURE_FIELD : homeField(), epochNow());
  if (!why) { closeCare(); expr.show(pk(p), 'ack', now); sfx('tap'); return; }
  toast(`${petName(p)}: ${WHY[why] || WHY.busy}`);
  if (!p.sleeping) { expr.show(pk(p), 'nothing', now); a.react = { kind: 'refuse', t0: now, until: now + 1200 }; }
  sfx('deny');
}
const whyNotHere = (p, it) => (yardGear.room(it) < 1 ? 'full' : whyNotGear(p, it.id, { place: 'yard', epoch: epochNow() }, { asked: true }));

// ---- arranging (Apps > ITEMS): spots show only now. Tap an empty spot to put something
// there, a taken one to replace or remove it. Moving is free; removed pieces go to storage.
const ARR_DONE = { x: CX - 64, y: 382, w: 128, h: 40 };
const ARR_PANEL = { x: 63, y: 88, w: 340, h: 300 }, arrRow = (i) => ({ x: 79, y: 132 + i * 52, w: 308, h: 46 });
const ARR_PREV = { x: 79, y: 344, w: 56, h: 34 }, ARR_NEXT = { x: 331, y: 344, w: 56, h: 34 }, ARR_CANCEL = { x: CX - 70, y: 344, w: 140, h: 34 };
const ARR_REPLACE = { x: 89, y: 262, w: 140, h: 44 }, ARR_REMOVE = { x: 237, y: 262, w: 140, h: 44 }, ARR_SHOP = { x: CX - 90, y: 262, w: 180, h: 44 };
const PLACE_NAME = { home: 'HABITAT', yard: 'PASTURE' };
function openArrange() {
  const where = ui.home === 'pasture' ? 'yard' : 'home';
  goTo(where === 'yard' ? 'pasture' : 'world');
  ui.arrange = { where, slot: -1, menu: '', page: 0 };
}
function slotSpots(where) { return gearSlots(where === 'yard' ? PASTURE : currentScene()); }
function drawSlots(where, now) {
  const pulse = 1.5 * Math.sin(now / 250);
  slotSpots(where).forEach(([x, y], i) => {
    const id = game.gear[where][i], on = ui.arrange.slot === i;
    g.save(); g.setLineDash(id ? [] : [6, 5]);
    g.beginPath(); g.ellipse(x, y, 30 + pulse, 12 + pulse / 2, 0, 0, Math.PI * 2); g.strokeStyle = on ? UI.UI_BAR_WARN : '#fff'; g.lineWidth = 3; g.stroke();
    g.restore();
    if (!id) { fillCircle(x, y - 22, 13, 'rgba(42,42,54,0.75)'); ctext('+', y - 32, 2.2, '#fff', x); }
  });
}
// what can go in a spot: everything owned except what is already there
const arrList = (where, slot) => GEAR_IDS.filter((id) => owned(game.gear, id) && game.gear[where][slot] !== id);
function drawArrange(now) {
  const A = ui.arrange, where = A.where;
  fillRound(CX - 112, 58, 224, 44, 14, 'rgba(42,42,54,0.85)');
  ctext(`ARRANGE ${PLACE_NAME[where]}`, 64, 1.7, '#fff');
  ctext(A.menu ? '' : 'tap a spot', 84, 1.25, '#d8d6e0');
  button(ARR_DONE, 'DONE', UI.UI_BAR_OK, 1.9);
  if (!A.menu) return;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)');
  const P = ARR_PANEL;
  fillRound(P.x, P.y, P.w, P.h, 18, '#fff'); strokeRound(P.x, P.y, P.w, P.h, 18, UI.UI_INK);
  if (A.menu === 'slot') {  // a taken spot
    const id = game.gear[where][A.slot];
    drawArtIn(g, id, CX - 40, 104, 80, 80);
    ctext(GEAR[id].name, 194, 1.8, UI.UI_INK);
    ctext(`Spot ${A.slot + 1} in the ${PLACE_NAME[where].toLowerCase()}`, 220, 1.3, GREY);
    button(ARR_REPLACE, 'REPLACE', UI.UI_BAR_OK, 1.6); button(ARR_REMOVE, 'REMOVE', UI.UI_BAR_BAD, 1.6);
    button(ARR_CANCEL, 'CANCEL', UI.UI_TRACK, 1.5, UI.UI_INK);
    return;
  }
  const list = arrList(where, A.slot);
  ctext(`SPOT ${A.slot + 1}: PUT HERE`, 100, 1.6, UI.UI_INK);
  if (!list.length) {
    ctext(GEAR_IDS.some((id) => owned(game.gear, id)) ? 'Nothing else to put here.' : 'You have no equipment yet.', 170, 1.5, UI.UI_INK);
    ctext('The POKE MART sells it.', 196, 1.4, GREY);
    button(ARR_SHOP, 'TO THE MART', UI.UI_BAR_OK, 1.6);
  }
  const pages = Math.max(1, Math.ceil(list.length / 4)); A.page = Math.min(A.page, pages - 1);
  list.slice(A.page * 4, A.page * 4 + 4).forEach((id, i) => {
    const r = arrRow(i), free = stored(game.gear, id), other = WHERE_OTHER[where], there = game.gear[other].includes(id);
    fillRound(r.x, r.y, r.w, r.h, 12, '#f6f4ec'); strokeRound(r.x, r.y, r.w, r.h, 12, UI.UI_TRACK);
    drawArtIn(g, id, r.x + 6, r.y + 3, 52, 40, 3);
    text(GEAR[id].name, r.x + 66, r.y + 7, 1.45, UI.UI_INK);
    const note = free ? `${free} in storage` : there ? `move from the ${PLACE_NAME[other].toLowerCase()}` : 'move from another spot';
    text(note, r.x + 66, r.y + 27, 1.2, free ? UI.UI_BAR_OK : GREY);
  });
  if (pages > 1) { button(ARR_PREV, '<', A.page ? UI.UI_INK : UI.UI_TRACK, 1.8); button(ARR_NEXT, '>', A.page < pages - 1 ? UI.UI_INK : UI.UI_TRACK, 1.8); }
  button(ARR_CANCEL, 'CANCEL', UI.UI_TRACK, 1.5, UI.UI_INK);
}
const WHERE_OTHER = { home: 'yard', yard: 'home' };
function arrangeTap(x, y) {
  const A = ui.arrange, where = A.where;
  if (!A.menu) {
    if (inBox(ARR_DONE, x, y)) { ui.arrange = null; sfx('tap'); return; }
    const i = slotSpots(where).findIndex(([sx, sy]) => Math.abs(x - sx) <= 40 && y >= sy - 70 && y <= sy + 18);
    if (i < 0) return;
    A.slot = i; A.page = 0; A.menu = game.gear[where][i] ? 'slot' : 'pick'; sfx('tap');
    return;
  }
  if (inBox(ARR_CANCEL, x, y)) { A.menu = ''; A.slot = -1; sfx('tap'); return; }
  if (A.menu === 'slot') {
    if (inBox(ARR_REPLACE, x, y)) { A.menu = 'pick'; A.page = 0; sfx('tap'); }
    else if (inBox(ARR_REMOVE, x, y)) { game.removeGear(where, A.slot); toast('Back in storage'); A.menu = ''; A.slot = -1; sfx('tap'); }
    return;
  }
  const list = arrList(where, A.slot), pages = Math.max(1, Math.ceil(list.length / 4));
  if (!list.length && inBox(ARR_SHOP, x, y)) { ui.arrange = null; openMart(); return; }
  if (pages > 1 && inBox(ARR_PREV, x, y)) { A.page = Math.max(0, A.page - 1); return; }
  if (pages > 1 && inBox(ARR_NEXT, x, y)) { A.page = Math.min(pages - 1, A.page + 1); return; }
  const k = list.slice(A.page * 4, A.page * 4 + 4).findIndex((_, i) => inBox(arrRow(i), x, y));
  if (k < 0) return;
  const id = list[A.page * 4 + k], e = game.placeGear(where, A.slot, id);
  if (e) { toast(e); sfx('deny'); return; }
  sfx('eat');
  makeRoom(where);
  A.menu = ''; A.slot = -1;
}
// a piece put down where a Pokemon stands: it steps aside
function makeRoom(where) {
  const items = gearItems(where), sc = where === 'yard' ? PASTURE : currentScene();
  for (const p of where === 'yard' ? game.pasture : [game.companion].filter(Boolean)) {
    const a = actors.get(p.uid);
    if (!a || (where === 'yard' && yardLife.wet(p.uid)) || (walkable(sc, a.x, a.y) && !boxedIn(sc, a.x, a.y))) continue;
    const [nx, ny] = openSpot(sc, neighbors(p, sc), RULES.pasture.minGap);
    Object.assign(a, { x: nx, y: ny, tx: nx, ty: ny, mode: 0, until: 0 });
  }
  return items;
}

// parts of the screen a bubble must not cover: what is at the top, and the dock
const HUD_HOME = [{ x: CX - 74, y: 14, w: 148, h: 36 }, { x: CX - 112, y: 362, w: 224, h: 90 }];
const HUD_PASTURE = [...HUD_HOME, { x: FEEDER.x - FEEDER.w / 2 - 4, y: FEEDER.y - FEEDER.h - 4, w: FEEDER.w + 8, h: FEEDER.h + 8 }];
const HUD_TRIP = [{ x: CX - 108, y: 14, w: 216, h: 56 }, { x: CX - 112, y: 362, w: 224, h: 90 }];

// ---- dock (nothing selected)
const DOCK_APPS = { x: CX, y: 408, r: 30 };
const DOCK_NEST = { x: CX - 78, y: 394, r: 24 };
const DOCK_GO = { x: CX + 78, y: 394, r: 22 };  // to the other place, like swiping
// the picture for one of these, or the emoji itself
const PICS = { '📖': 'app_pokedex', '🌳': 'app_pasture', '🎒': 'app_bag', '⚔️': 'app_battle', '🧭': 'app_explore' };
function pic(e, x, y, d) { if (!PICS[e] || !art(PICS[e], x, y, d)) emoji(e, x, y, Math.round(d * 0.85)); }
function drawDock(now) {
  fillCircle(DOCK_APPS.x, DOCK_APPS.y + 2, DOCK_APPS.r, 'rgba(0,0,0,0.25)');
  fillCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, '#f2efe1');
  strokeCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, UI.UI_INK, 2);
  for (let i = 0; i < 9; i++) fillRound(DOCK_APPS.x - 15 + (i % 3) * 11, DOCK_APPS.y - 15 + Math.floor(i / 3) * 11, 8, 8, 2, UI.UI_INK);
  if (ui.home === 'cafe') {
    fillCircle(BOOK.x, BOOK.y + 2, BOOK.r - 2, 'rgba(0,0,0,0.25)'); fillCircle(BOOK.x, BOOK.y, BOOK.r - 2, 'rgba(242,239,225,0.92)'); pic('📖', BOOK.x, BOOK.y + 1, 26);
  } else if (game.nestReady()) {
    const b = 3 * Math.sin(now / 250);
    fillCircle(DOCK_NEST.x, DOCK_NEST.y, DOCK_NEST.r + b / 2, 'rgba(255,220,120,0.9)');
    if (!art('app_nest', DOCK_NEST.x, DOCK_NEST.y, 28)) drawMap('EGG', DOCK_NEST.x - 16, DOCK_NEST.y - 18, 1);
  }
  fillCircle(DOCK_GO.x, DOCK_GO.y + 2, DOCK_GO.r, 'rgba(0,0,0,0.25)');
  fillCircle(DOCK_GO.x, DOCK_GO.y, DOCK_GO.r, 'rgba(242,239,225,0.92)');
  pic(ui.home === 'world' ? '🌳' : '🏠', DOCK_GO.x, DOCK_GO.y + 1, 26);
}
function drawPlaceDots() {  // which of the places this is
  const all = places();
  for (const [i, place] of all.entries()) {
    const x = CX - (all.length - 1) * 8 + i * 16;
    if (ui.home === place) fillCircle(x, 453, 4, '#fff');
    else { if (place === 'cafe' && game.cafe.guests.length) fillCircle(x, 453, 3.5, UI.UI_BAR_WARN); strokeCircle(x, 453, 3.5, 'rgba(255,255,255,0.8)', 1.5); }  // orange: somebody waits there
  }
}
// nobody in the habitat: how to choose somebody
const CHOOSE = { x: CX - 130, y: 206, w: 260, h: 56 };
function drawChoose(now) {
  const hatched = game.pets.some((p) => !p.isEgg());
  if (ui.home === 'pasture') {
    const s = hatched ? 'Tap a Pokemon to choose your companion' : 'The egg hatches soon. Tap it to help!', w = textW(s, 1.4) + 24;
    fillRound(CX - w / 2, 72, w, 24, 12, 'rgba(42,42,54,0.85)'); ctext(s, 78, 1.4, '#fff');
    return;
  }
  const b = CHOOSE, k = 2 * Math.sin(now / 300);
  fillRound(b.x - k, b.y - k, b.w + 2 * k, b.h + 2 * k, 18, UI.UI_BAR_OK);
  strokeRound(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 15, 'rgba(255,255,255,0.6)');
  ctext('CHOOSE A COMPANION', b.y + 20, 1.9, '#fff');
  const s = 'Everyone is in the pasture', w = textW(s, 1.4) + 24;
  fillRound(CX - w / 2, b.y - 34, w, 24, 12, 'rgba(42,42,54,0.85)'); ctext(s, b.y - 28, 1.4, '#fff');
}
// the companion is out exploring: say so, and offer the way there
function drawAway(now) {
  const p = game.companion, t = game.world.trip, b = CHOOSE, k = 2 * Math.sin(now / 300);
  if (!t) return;
  const th = thumbs.get(p.speciesId);
  fillCircle(CX, b.y - 86, 36, 'rgba(255,255,255,0.88)'); strokeCircle(CX, b.y - 86, 36, 'rgba(42,42,54,0.7)', 2);
  if (th) drawThumb(th, CX - 40, b.y - 126, 1.6, false);
  const s = `${petName(p)} is exploring`, w = textW(s, 1.5) + 24;
  fillRound(CX - w / 2, b.y - 38, w, 26, 13, 'rgba(42,42,54,0.85)'); ctext(s, b.y - 31, 1.5, '#fff');
  fillRound(b.x - k, b.y - k, b.w + 2 * k, b.h + 2 * k, 18, '#3f8a5a');
  strokeRound(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 15, 'rgba(255,255,255,0.6)');
  ctext('GO TO THE EXPEDITION', b.y + 12, 1.7, '#fff'); ctext(AREAS[t.area].name, b.y + 33, 1.25, 'rgba(255,255,255,0.85)');
  const note = tripNote(t);
  if (note) { const nw = textW(note, 1.25) + 22; fillRound(CX - nw / 2, b.y + b.h + 8, nw, 22, 11, 'rgba(226,85,122,0.92)'); ctext(note, b.y + b.h + 14, 1.25, '#fff'); }
}
// one line about what waits on the expedition, for the habitat: never more than a hint
function tripNote(t) {
  const pal = wildOf(game.world, t.area).find((x) => !x.hidden && wantsToJoin(x));
  if (t.offer) return `The wild ${DEX[t.offer.dex].name} waits for your answer`;
  if (pal) return `A wild ${DEX[pal.dex].name} wants to join you!`;
  if (awayCount(t.away)) return 'It has something to show you';
  return '';
}
// a pasture pet was tapped: its name, and what can be done
const VISIT = { stats: { x: CX - 138, y: 374, w: 92, h: 44 }, choose: { x: CX - 38, y: 374, w: 176, h: 44 } };
function drawVisit(p) {
  const name = careTag(p), kn = knownNature(p), tw = textW(name, 1.7) + 20 + (kn ? TAG_SIGN : 0), a = actorOf(p), m = monOf(p);
  const top = a.y - (m ? (m.acts[PMD_IDLE]?.base || 30) * worldScale(m, true) : 48), half = tw / 2;
  const ty = Math.max(74, top - TAG_H - 6), room = Math.sqrt(Math.max(0, 226 ** 2 - (ty - CY) ** 2)) - half;
  const tx = Math.max(CX - room, Math.min(CX + room, a.x));
  fillRound(tx - half, ty, tw, TAG_H, TAG_H / 2, 'rgba(42,42,54,0.85)');
  ctext(name, ty + 5, 1.7, '#fff', tx + (kn ? TAG_SIGN / 2 : 0)); if (kn) natureSign(p.nature, tx - half + TAG_H / 2 + 2, ty + TAG_H / 2, TAG_H * 0.42);
  if (p.isEgg()) return;
  for (const [k, label, col] of [['stats', 'STATS', '#6f7cb8'], ['choose', 'MAKE COMPANION', UI.UI_BAR_OK]]) {
    const b = VISIT[k];
    fillRound(b.x, b.y + 2, b.w, b.h, 15, 'rgba(0,0,0,0.25)');
    fillRound(b.x, b.y, b.w, b.h, 15, col);
    ctext(label, b.y + 15, 1.7, '#fff', b.x + b.w / 2);
  }
}
function makeCompanion(p) {
  const old = game.companion, err = game.setCompanion(p);
  if (err) { toast(err); sfx('deny'); return; }
  goTo('world');
  sfx('play');
  toast(old ? `${petName(p)} is here!` : `Hello, ${petName(p)}!`);
}
function sendToPasture(p) {
  const err = game.setCompanion(null);
  if (err) { toast(err); sfx('deny'); return; }
  goTo('pasture');
  sfx('play');
  toast(p.isEgg() ? 'The egg is in the pasture' : `${petName(p)} joined the others`);
}

// ---- care buttons around the tapped pet. Each ring shows the need its button fills.
const CARE = [
  { icon: 'ICON_FOOD', need: 'fullness' }, { icon: 'TOY', need: 'joy' },
  { icon: 'ICON_LIGHT', need: 'energy' }, { icon: 'ICON_CLEAN', need: 'hygiene' },
];
const FOODS = ['ICON_FOOD', 'ICON_BERRY_B', 'ICON_BERRY_G', 'ICON_CANDY'];
const PIC = { ICON_FOOD: 'need_food', ICON_BERRY_B: 'berry_oran', ICON_BERRY_G: 'berry_green', ICON_CANDY: 'candy', ICON_LIGHT: 'need_sleep', ICON_CLEAN: 'need_bath' };
// a food or care picture in a box of 16 x s at (x, y)
function carePic(name, x, y, s) { if (!art(PIC[name], x + 8 * s, y + 8 * s, 16 * s)) drawMap(name, x, y, s); }
// a heart around its middle, w wide
function heartPic(x, y, w) { if (!art('sign_heart', x, y, w)) drawMap('HEART', x - 0.91 * w, y - 0.79 * w, w / 17); }
const SNACK_COL = { ICON_FOOD: PAL.r, ICON_BERRY_B: PAL.b, ICON_BERRY_G: PAL.g, ICON_CANDY: PAL.p };
const CARE_MS = 10000;  // they close by themselves
const DECIDE = { x: CX - 128, y: 372, w: 256, h: 48 };  // evolve / goodbye, at the bottom of the screen
const TO_PASTURE = { x: CX - 78, y: 388, w: 156, h: 32 };
const FAT_NOTE = { y: 426, h: 20, label: 'Overweight: tires faster' };
const deciding = (p) => !p.isEgg() && (p.wantEvolveButton() || p.canRunawayNow() || p.wantFarewellButton());

function drawWeight(x, y) {  // a little kettlebell: this pet is overweight
  strokeCircle(x, y - 3, 3.5, UI.UI_BAR_WARN, 2);
  fillCircle(x, y + 2, 5, UI.UI_BAR_WARN);
}
const TAG_SIGN = 22;  // room for the picture of its personality, once it is known
function careTag(p) {
  if (!p.isEgg()) return fmt(STR.NAME_FMT, p.shiny ? '*' : '', petName(p), p.level());
  const r = p.eggRarity();
  return r === R_LEGENDARIO ? STR.EGG_LEGEND : r >= R_RARO ? STR.EGG_RARE : [STR.EGG_TOUCH, STR.EGG_MOVES][p.eggCracks()] || STR.EGG_ALMOST;
}
function careSpots(p) {
  const a = actorOf(p), m = monOf(p), idle = m && m.acts[PMD_IDLE], s = m ? worldScale(m) : 1;
  return careLayout(a.x, a.y, idle ? idle.w * s : 80, idle ? (idle.base || idle.h) * s : 75, textW(careTag(p), 1.8) + 20 + (knownNature(p) ? TAG_SIGN : 0), (deciding(p) ? DECIDE.y : TO_PASTURE.y) - 8);
}
function careButtonAt(p, x, y) {  // 0..3, or -1
  if (p.isEgg()) return -1;
  const far = careSpots(p).spots.map(([bx, by]) => Math.hypot(x - bx, y - by)), i = far.indexOf(Math.min(...far));  // the nearest one, also a little beside it: small fingers
  return far[i] <= BTN_R + 14 ? i : -1;
}
const inDecide = (p, x, y) => deciding(p) && x >= DECIDE.x && x <= DECIDE.x + DECIDE.w && y >= DECIDE.y && y <= DECIDE.y + DECIDE.h;

function drawCare(p, now) {
  if (ui.choiceKind || ui.confirmUntil) return;  // a question is on top
  const { spots, tag: [tx, ty] } = careSpots(p), name = careTag(p), kn = knownNature(p), tw = textW(name, 1.8) + 20 + (kn ? TAG_SIGN : 0);
  fillRound(tx - tw / 2, ty, tw, TAG_H, TAG_H / 2, 'rgba(42,42,54,0.85)');
  ctext(name, ty + 5, 1.8, '#fff', tx + (kn ? TAG_SIGN / 2 : 0)); if (kn) natureSign(p.nature, tx - tw / 2 + TAG_H / 2 + 2, ty + TAG_H / 2, TAG_H * 0.42);
  if (p.isEgg()) return;
  if (!deciding(p)) {
    const b = TO_PASTURE;
    fillRound(b.x, b.y, b.w, b.h, 14, 'rgba(242,239,225,0.94)');
    ctext('SEND TO PASTURE', b.y + 10, 1.4, UI.UI_INK);
  }
  const mx = (spots[0][0] + spots[1][0]) / 2, my = (spots[0][1] + spots[2][1]) / 2;
  const k = Math.min(1, 0.4 + (now - ui.selT0) / 200);  // they pop out from the pet
  spots.forEach(([bx, by], i) => {
    const x = mx + (bx - mx) * k, y = my + (by - my) * k, off = p.sleeping && i !== 2, v = p[CARE[i].need];
    fillCircle(x, y + 2, BTN_R, 'rgba(0,0,0,0.25)');
    fillCircle(x, y, BTN_R, '#fffdf4');
    if (ui.feeding) { carePic(FOODS[i], x - 24, y - 24, 3); strokeCircle(x, y, BTN_R - 1, UI.UI_INK, 2); return; }
    g.globalAlpha = off ? 0.3 : 1;
    if (i === 1) drawToy(x, y, 19, 0.4); else carePic(CARE[i].icon, x - 22, y - 22, 2.75);
    g.globalAlpha = 1;
    strokeCircle(x, y, BTN_R - 3, UI.UI_TRACK, 6);
    if (v > 0) {
      g.beginPath(); g.arc(x, y, BTN_R - 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(100, v)) / 100);
      g.strokeStyle = v >= 50 ? UI.UI_BAR_OK : v >= 25 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD; g.lineWidth = 6; g.stroke();
    }
  });
  if (p.overweight()) {
    const f = FAT_NOTE, w = textW(f.label, 1.3) + 34;
    fillRound(CX - w / 2, f.y, w, f.h, f.h / 2, 'rgba(42,42,54,0.85)');
    drawWeight(CX - w / 2 + 14, f.y + 10);
    text(f.label, CX - w / 2 + 26, f.y + 4.5, 1.3, '#fff');
  }
  if (!deciding(p)) return;
  const b = DECIDE, evo = p.wantEvolveButton(), run = !evo && p.canRunawayNow();
  const label = evo ? STR.EVO_TAP : fmt(run ? STR.RUNAWAY_BTN : STR.FAREWELL_BTN, petName(p));
  const n = evo ? 2.6 : Math.min(1.7, (1.7 * (b.w - 20)) / textW(label, 1.7));
  fillRound(b.x, b.y, b.w, b.h, 16, evo ? UI.UI_BAR_BAD : run ? C(0x3a, 0x44, 0x5a) : UI.UI_BAR_WARN);
  strokeRound(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 13, evo ? `rgba(255,255,255,${0.6 + 0.4 * Math.sin(now * 0.006)})` : 'rgba(255,255,255,0.4)');
  ctext(label, b.y + b.h / 2 - 4.25 * n, n, evo ? '#fff' : run ? C(0xc8, 0xd2, 0xe0) : UI.UI_INK);
}
// what the companion needs most: its framed face, as in every other bubble, with the thing it needs big on the
// corner. It stays until it is helped; a tap on it goes straight there
const NEED = { hungry: 'berry', dirty: 'bubbles', tired: 'moon', bored: 'ball', evolve: 'evolve' };
let needAt = null;  // { uid, kind, x, y } while it is on the screen
function drawNeed(p, x, top, now, w = 60) {
  if (p !== game.companion || p.isEgg() || p.sleeping || p.away || p.ceremony || p.eating() || ui.sel || ui.arrange || playground.toys.has(p.uid)) return false;
  const kind = needsOf(p, RULES.dirt.shows)[0]; if (!kind) return false;
  const beside = top - 66 < 76;  // no room over its head: next to it, on the side with more room
  const y = Math.round((beside ? Math.max(82, top - 8) : top - 66) + Math.sin(now / 300) * 2), u = Math.round(beside ? x + (x < CX ? 1 : -1) * (w / 2 + 38) : Math.max(CX - 140, Math.min(CX + 120, x))), pulse = Math.sin(now / 300);
  const lk = lookOf(p.speciesId, p.shiny, kind, !!getFace(p.speciesId, p.shiny)), ink = 'rgba(42,42,54,0.9)', col = kind === 'evolve' ? '#ffc93c' : BAD;
  if (lk.face) {
    if (!beside) { fillCircle(u, y + 55, 3.6, '#fff'); strokeCircle(u, y + 55, 3.6, ink, 1.3); }
    fillRound(u - 25, y, 50, 50, 11, '#fff'); strokeRound(u - 25, y, 50, 50, 11, ink, 1.6);
    g.save(); g.beginPath(); g.roundRect(u - 21, y + 4, 42, 42, 8); g.clip(); drawFace(p.speciesId, p.shiny, lk.face, u - 20, y + 5, 1); g.restore();
  }
  const [a, b, q] = lk.face ? [u + 27, y + 6, 18 + pulse] : [u, y + 25, 25 + pulse];
  fillCircle(a, b, q, '#fff'); strokeCircle(a, b, q, col, 3); sign(NEED[kind], a, b, q * 0.68);
  needAt = { uid: p.uid, kind, x: u + 8, y: y + 25 };
  return true;
}
function needTap(x, y) {
  const q = needAt, p = q && game.companion; if (!p || p.uid !== q.uid || Math.hypot(x - q.x, y - q.y) > 44) return false;
  sfx('tap');
  if (q.kind === 'hungry') { openCare(p); ui.feeding = true; } else if (q.kind === 'dirty') startBath(p); else if (q.kind === 'tired') { if (!p.sleeping) p.toggleLight(); } else if (q.kind === 'bored') giveToy(p);
  else { openCare(p); ui.choiceKind = 1; ui.choiceUntil = millis() + 12000; }
  return true;
}
function careTap(p, i) {
  if (ui.feeding) {
    const before = p.heartUntil;
    if (i === 3) p.feedCandy(); else p.feedBerry(i);
    actorOf(p).snack = FOODS[i];
    if (p.heartUntil !== before && expr.show(pk(p), 'fed', millis())) sfx('ex_pos');  // its favourite berry: it shows it
    sfx('eat'); return;  // stays open: one tap, one snack
  }
  if (p.sleeping && i !== 2) { toast('It is sleeping'); sfx('deny'); return; }
  sfx('tap');
  if (i === 0) { ui.feeding = true; return; }
  if (i === 1) { if (!giveToy(p)) return; } else if (i === 2) p.toggleLight(); else startBath(p);
  closeCare();
}

function drawCelebration() {
  let l1 = null, l2 = null;
  const medal = here().find((p) => p.showMedal());
  if (medal) {
    for (let i = 0; i < MED_COUNT; i++) if (medal.newMedal & (1 << i)) { l2 = MEDALS.name[i]; break; }
    l1 = STR.MEDAL_BANNER;
  } else if (game.player.showMilestone()) {
    l1 = STR.GREAT; l2 = fmt(STR.STREAK_DAYS_FMT, game.player.streak);
  }
  if (!l1) return;
  fillRound(73, 120, 320, 90, 16, UI.UI_BAR_WARN);
  strokeRound(73, 120, 320, 90, 16, UI.UI_INK);
  ctext(l1, 140, 3, UI.UI_INK);
  ctext(l2, 180, 2, UI.UI_INK);
}

// "release this one?", in the PC. It says exactly who.
function drawConfirm(p) {
  if (!ui.confirmUntil) return;
  if (!timeLeft(ui.confirmUntil) || !p) { ui.confirmUntil = 0; return; }
  const name = fmt(STR.RELEASE_FMT, petName(p)), n = Math.min(2.2, (2.2 * 250) / textW(name, 2.2));
  fillRound(94, 138, 278, 166, 16, '#fff');
  strokeRound(94, 138, 278, 166, 16, UI.UI_INK);
  ctext(name, 152, n, UI.UI_INK);
  ctext(`${p.shiny ? 'shiny ' : ''}${DEX[p.speciesId].name}  Lv.${p.level()}`, 180, 1.6, DEX[p.speciesId].accent);
  ctext('It leaves for good.', 204, 1.5, UI.UI_BAR_BAD);
  signButton({ x: 108, y: 234, w: 120, h: 52 }, 'check', 'RELEASE', BAD); signButton({ x: 238, y: 234, w: 120, h: 52 }, 'cross', 'KEEP', GOOD);  // green is the safe one
}
// answers it; returns true if it was the YES button
function confirmTap(p, x, y) {
  const yes = RULES.allowRelease && timeLeft(ui.confirmUntil) && x >= 118 && x <= 218 && y >= 234 && y <= 286;
  ui.confirmUntil = 0;
  if (yes) p.release();
  return yes;
}
function drawOverlays(p) {
  if (ui.choiceKind) {
    if (!timeLeft(ui.choiceUntil) || !p) ui.choiceKind = 0;
    else {
      const evo = ui.choiceKind === 1;
      const [q, o1, o2] = evo ? [STR.EVO_Q, STR.EVO_TAP, STR.EVO_KEEP] : [STR.FAR_Q, STR.FAR_GO, STR.FAR_STAY];
      const [c1, t1, c2, t2] = evo ? [UI.UI_BAR_BAD, '#fff', UI.UI_TRACK, UI.UI_INK] : [UI.UI_BAR_WARN, UI.UI_INK, UI.UI_BAR_OK, '#fff'];
      fillRound(73, 120, 320, 188, 16, '#fff');
      strokeRound(73, 120, 320, 188, 16, UI.UI_INK);
      ctext(q, 138, 2, UI.UI_INK);
      fillRound(93, 170, 280, 52, 12, c1); ctext(o1, 186, 2, t1);
      fillRound(93, 232, 280, 52, 12, c2); ctext(o2, 248, 2, t2);
    }
  }
}

// ---- the bath: close up, scrub and rinse by hand (bath.js, bathui.js)
function startBath(p) {
  if (p.isEgg() || p.sleeping || p.ceremony || ui.bath) return;
  const m = monOf(p);
  if (!m || !m.has(PMD_IDLE)) { toast('One moment...'); return; }  // its sprite is still loading
  homeGear.cancel(p.uid);
  const now = millis();
  ui.bath = Object.assign(new Bath(p.uid, p.hygiene, bathBody(m), now), { opened: now, dex: p.speciesId });
}
function endBath() {  // finished, or stopped: as clean as it got
  const b = ui.bath, p = petByUid(b.uid), now = millis(), share = b.share();
  ui.bath = null; touch = null;
  if (!p) return;
  p.bathe(share);
  if (share < 1) return;
  expr.show(pk(p), 'liked', now);  // clean again: pleased
  const a = actorOf(p), m = monOf(p);
  if (hands.assigned(p.speciesId, 'celebrate')) a.react = { kind: 'celebrate', t0: now, until: now + 1600 };
  else if (m && m.has(PMD_POSE)) { a.mode = 2; a.act = PMD_POSE; a.t0 = now; a.until = now + m.acts[PMD_POSE].total * 2; }
}
// most like it; water Pokemon love it, fire, rock and ground ones put up with it
const bathMood = (dex) => { const t = SPECIES_TYPES[dex]; return t.includes('water') ? 'Joyous' : t.some((x) => ['fire', 'rock', 'ground'].includes(x)) ? 'Worried' : 'Happy'; };
function renderBath(now) {
  const b = ui.bath, p = petByUid(b.uid), m = p && monOf(p);
  if (!p || p.sleeping || p.ceremony || p.speciesId !== b.dex) { endBath(); renderPlace(now); return; }
  if (!m) { fillRect(0, 0, W, W, '#d8ecf4'); ctext('...', 220, 3, UI.UI_INK); return; }  // its sprite is on its way (again): the bath goes on
  const f = b.finger, news = b.tick(now);
  if (news === 'rinse') sfx('ex_pos'); else if (news === 'done') sfx('heart');
  if (news === 'end') { endBath(); renderPlace(now); return; }
  if (b.phase === 'rinse' && f && now - (b.sang || 0) > 260) { b.sang = now; sfx('bath_water'); }
  drawBathScreen(b, m, now, {
    mood: bathMood(p.speciesId),
    face: (x, y, want) => {
      const r = resolveFace(p.speciesId, p.shiny, want);
      if (!r.face || !getFace(p.speciesId, p.shiny)) return;
      fillRound(x - 5, y - 5, 50, 50, 8, '#fff'); strokeRound(x - 5, y - 5, 50, 50, 8, UI.UI_INK, 2); drawFace(p.speciesId, p.shiny, r.face, x, y, 1);
    },
    show: (x, y, s, t) => {  // it shakes the water off, then it is pleased
      const h = t < 900 ? hands.get(b, p.speciesId, p.shiny, 'bath', now, { dir: 0 }) : null;
      if (!h || !drawNative(g, h.set, h.anim, h.dir, h.frame, x, y, s)) drawBig(m, t < 900 ? present(p.speciesId, m, 'wash', t, { now: t }) : present(p.speciesId, m, 'happy', t - 900, { now: t, way: 'down', n: 0 }), x, y, s);
    },
  });
}
function bathMove(x, y) {
  const b = ui.bath, now = millis();
  if (!b.move(x, y)) return;
  b.rubbedAt = now;
  if (now - (b.sang || 0) > 190) { b.sang = now; sfx('bath_rub'); }
}

// ---- droppings: tap one and it is gone
const pileAt = (x, y) => { const p = game.companion; return p && !p.away ? actorOf(p).poops.findIndex(([px, py]) => Math.hypot(x - px, y - (py - 11)) <= 24) : -1; };
function scoopPile(i) {
  const p = game.companion, [x, y] = actorOf(p).poops.splice(i, 1)[0];
  p.scoop(); sfx('scoop');
  ui.puffs.push({ x, y, t0: millis() });
}
function drawPuffs(now) {  // a little cloud and a sparkle where it was
  ui.puffs = ui.puffs.filter((q) => now - q.t0 < 600);
  for (const { x, y, t0 } of ui.puffs) {
    const k = (now - t0) / 600;
    g.globalAlpha = 1 - k;
    for (let i = 0; i < 6; i++) fillCircle(x + Math.cos(i * 1.05) * k * 24, y - 11 + Math.sin(i * 1.05) * k * 16, 7 * (1 - k * 0.6), '#fff');
    fillRect(x - 1.5, y - 26 - k * 14, 3, 13, UI.UI_BAR_WARN); fillRect(x - 6.5, y - 21 - k * 14, 13, 3, UI.UI_BAR_WARN);
    g.globalAlpha = 1;
  }
}
// in need of a bath: a few flies about it
function drawFlies(x, y, h, now) {
  for (let i = 0; i < 3; i++) {
    const t = now / (520 + i * 90) + i * 2.1, u = x + Math.cos(t) * (22 + i * 5), v = y - h * (0.55 + 0.2 * i) + Math.sin(t * 1.7) * 9;
    fillCircle(u, v, 2.2, '#2a2433'); const w = Math.floor(now / 60 + i) % 2 ? 2.4 : 1; g.globalAlpha = 0.75; fillCircle(u - 2, v - w, 1.6, '#fff'); fillCircle(u + 2, v - w, 1.6, '#fff'); g.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- the cafe (cafe.js, brew.js, cafeui.js; DESIGN.md §12)
const cafeFloor = new Floor();
let cafeSeen = 0, cafeReact = null;  // when the player was last looking at the room; the companion likes its drink
const COOK = () => { const p = game.companion; return p && !p.isEgg() && !p.away ? p : null; };  // the companion helps behind the counter
const BOOK = { x: CX - 78, y: 394, r: 24 };
const guestScale = (m) => worldScale(m, true);
const monTop = (m) => (m && m.acts[PMD_IDLE] ? (m.acts[PMD_IDLE].base || m.acts[PMD_IDLE].h) * guestScale(m) : 44);
const secs = () => Date.now() / 1000;

function renderCafe(now) {
  if (ui.cafe) { renderDrink(now); return; }
  const c = game.cafe, hour = sceneHour(), away = now - cafeSeen > 1500;
  cafeSeen = now;
  cafeFloor.sync(c.guests, (q) => away && secs() - q.at > 4);
  cafeFloor.step(now);
  drawRoom(now, hour);
  const p = COOK(), pm = p && monOf(p);
  if (pm) {
    const react = cafeReact && cafeReact.uid === p.uid && now - cafeReact.t0 < 1600 ? cafeReact : null;
    const pr = p.sleeping ? present(p.speciesId, pm, 'doze', 0, { now }) : react ? present(p.speciesId, pm, 'happy', now - react.t0, { now, way: 'down', n: 0 }) : { act: PMD_IDLE, t: now, loop: true };
    drawShown(cafeFloor, p.speciesId, p.shiny, pm, p.sleeping ? 'sleep' : react ? 'pet' : 'idle', pr, BARISTA.x, BARISTA.y, guestScale(pm), now, { dir: 0, dirt: smudgesOf(p) });
  }
  drawCounter(now, true);
  const items = [...TABLES.map((t, seat) => ({ y: t.y, draw: () => drawTable(t, [...cafeFloor.list.values()].find((a) => a.seat === seat && a.phase === 'drink')?.cup, now) })),
    ...[...cafeFloor.list.values()].map((a) => ({ y: a.y, draw: () => drawCustomer(a, now) }))].sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawCafeLight(hour, [...TABLES.map((t) => [t.x, t.y - 14, 84]), [CX, 130, 130]]);
  const blocked = [...HUD_HOME];
  for (const a of cafeFloor.list.values()) {
    const m = getMon(a.dex, false), top = a.y - monTop(m) - 2;
    if (a.phase === 'sit') drawWish(a.want, a.x, top, now);
    else if (a.phase === 'drink') { drawExpression(`c${a.id}`, a.dex, false, { x: a.x, top, bottom: a.y, w: 44 }, now, blocked); drawCoins(a, now); }
  }
  if (p && pm) { if (p.sleeping) text('Zz', BARISTA.x + 14, 92, 2, UI.UI_INK); drawExpression(pk(p), p.speciesId, p.shiny, { x: BARISTA.x, top: BARISTA.y - monTop(pm), bottom: BARISTA.y, w: 50 }, now, blocked); }
  fillRound(CX - 54, 16, 108, 34, 16, 'rgba(58,42,36,0.72)'); drawMoney(game.purse.money, CX, 26, 1.7, '#fff');
  if (!cafeFloor.list.size) { const s = c.came >= RULES.cafe.perDay ? 'All served for today. See you tomorrow!' : 'No customers yet. Tap the coffee machine!', w = textW(s, 1.25) + 24; fillRound(CX - w / 2, 212, w, 24, 12, 'rgba(58,42,36,0.85)'); ctext(s, 218, 1.25, '#fff'); }
  drawDock(now);
  drawPlaceDots();
}
function drawCustomer(a, now) {
  const m = getMon(a.dex, false);
  g.save(); g.globalAlpha = a.fade;
  fillEllipse(a.x, a.y, 16, 5, 'rgba(60,30,15,0.25)');
  if (!m) ctext('...', a.y - 30, 2, INK_K, a.x);
  else {
    const t = now - (a.t0 || 0), pr = a.moving ? { act: walkAct(m, a.way), t: now * profileOf(a.dex).stride, loop: true } : a.phase === 'drink' ? (t < 2200 ? present(a.dex, m, 'eat', 0, { now }) : present(a.dex, m, 'happy', t - 2200, { now, way: 'down', n: 0 })) : { act: PMD_IDLE, t: now, loop: true };
    drawShown(a, a.dex, false, m, a.moving ? 'walk' : a.phase !== 'drink' ? 'idle' : t < 2200 ? 'eat' : 'pet', pr, a.x, a.y, guestScale(m), now, { dir: a.moving ? facing(a.way) : 0 });
  }
  g.restore();
}
function drawCoins(a, now) {  // what it paid
  const k = (now - a.t0) / 1900;
  if (!a.paid || k > 1) return;
  g.globalAlpha = 1 - k * k; fillRound(a.x + 14, a.y - 34 - k * 26, 60, 22, 11, 'rgba(58,42,36,0.85)'); drawMoney(`+${a.paid}`, a.x + 44, a.y - 29 - k * 26, 1.35, '#ffe9a8'); g.globalAlpha = 1;
}
function cafeTap(x, y) {
  if (ui.cafe) { drinkTap(x, y); return; }
  if (Math.hypot(x - BOOK.x, y - BOOK.y) <= BOOK.r + 6) { sfx('tap'); ui.cafe = { step: 'menu', for: {} }; return; }
  if (dockTap(x, y)) return;
  let hit = null;
  for (const a of cafeFloor.list.values()) {
    const top = a.y - monTop(getMon(a.dex, false)) - 52;
    if ((a.phase === 'sit' || a.phase === 'in') && Math.abs(x - a.x) < 42 && y > top && y < a.y + 40 && (!hit || a.y > hit.y)) hit = a;
  }
  if (hit) { sfx('tap'); ui.cafe = { step: 'menu', for: { guest: hit.id } }; return; }
  const p = COOK();
  if (p && Math.abs(x - BARISTA.x) < 44 && y > 72 && y < 192) { drinkFor(p); return; }
  if (inBox({ x: MACHINE.x - 12, y: MACHINE.y - 10, w: MACHINE.w + 24, h: 104 }, x, y)) { sfx('tap'); ui.cafe = { step: 'who', for: {} }; }
}
function drinkFor(p) {
  const e = whyNoDrink(p, secs());
  if (e) { toast(e); sfx('deny'); return; }
  sfx('tap'); ui.cafe = { step: 'menu', for: { pet: p.uid } };
}

// ---- choosing: who for, which drink (without anybody: the recipe book), a berry at the end
const cafePets = () => [...(game.companion ? [game.companion] : []), ...game.pasture].filter((p) => !p.isEgg()).slice(0, 6);
const whoRow = (i, n) => ({ x: 88, y: 106 + i * Math.min(66, 264 / n), w: 290, h: Math.min(60, 264 / n - 5) });
function cafeFor() {  // { guest } or { pet }, or null if that one is gone
  const f = ui.cafe.for, guest = f.guest && game.cafe.guests.find((q) => q.id === f.guest), pet = f.pet && petByUid(f.pet);
  return guest ? { guest } : pet ? { pet } : null;
}
function renderDrink(now) {
  const s = ui.cafe, c = game.cafe;
  if (s.step !== 'done' && s.step !== 'enjoy' && (s.for.guest || s.for.pet) && !cafeFor()) { ui.cafe = null; return; }
  if (s.step === 'brew') {
    const b = s.brew, e = b.tick(now);
    if (b.marks[b.steps[b.steps.indexOf(b.phase) - 1]] !== undefined && b.saidAt !== s.told) { s.told = b.saidAt; sfx('cafe_step'); } else if (e === 'step') sfx('cafe_step');
    if (b.finger && (b.phase === 'shot' || b.phase === 'pour') && now - (s.sang || 0) > 230) { s.sang = now; sfx('cafe_drip'); }
    if (e === 'done') { if (!b.r.berry && canTry(c, game.bag).length) { s.step = 'berry'; sfx('cafe_step'); } else drinkReady(now); }
    if (ui.cafe === s && s.step === 'brew') { drawBrew(b, now); return; }
    renderDrink(now); return;
  }
  if (s.step === 'enjoy') { drawEnjoy(s, now); return; }
  if (s.step === 'done') { drawDone(s.brew, now, s.title, s.lines, s.fresh); backButton(s.gone ? 'OK' : 'SERVE'); return; }
  panel();
  if (s.step === 'who') {
    ctext('A DRINK FOR...', 58, 2.2, '#fff6e4');
    const list = cafePets();
    list.forEach((p, i) => {
      const r = whoRow(i, list.length), e = whyNoDrink(p, secs()), m = getFace(p.speciesId, p.shiny), h = r.h;
      fillRound(r.x, r.y, r.w, h, 12, e ? '#d9cbb5' : '#fff6e4');
      if (!m || !drawFace(p.speciesId, p.shiny, resolveFace(p.speciesId, p.shiny, 'Normal').face, r.x + 8, r.y + (h - 40) / 2, 1)) drawDrink('latte', r.x + 28, r.y + h / 2 + 10, 1);
      text(petName(p), r.x + 58, r.y + h / 2 - 17, 1.6, UI.UI_INK);
      if (e) text(e, r.x + 58, r.y + h / 2 + 4, 1.2, '#a5483a');
      else { fillRound(r.x + 58, r.y + h / 2 + 5, 110, 9, 4, UI.UI_TRACK); fillRound(r.x + 58, r.y + h / 2 + 5, Math.max(9, 1.1 * p.energy), 9, 4, UI.UI_BAR_OK); text('energy', r.x + 174, r.y + h / 2 + 4, 1.05, GREY); }
      for (let k = 0; k < RULES.cafe.ownPerDay; k++) { g.globalAlpha = k < drinksLeft(p, secs()) ? 1 : 0.22; drawDrink('espresso', r.x + r.w - 24 - k * 28, r.y + h / 2 + 8, 1.05); g.globalAlpha = 1; }
    });
    if (!list.length) ctext('Your egg has to hatch first', 220, 1.5, '#fff6e4');
    backButton('BACK'); return;
  }
  if (s.step === 'berry') {
    drawArtCup(s.brew, CX, 172, 62);
    ctext('ADD A BERRY?', 40, 2.1, '#fff6e4'); ctext('You might discover something', 64, 1.2, '#f0d9b8');
    berryChoices().forEach((q) => {
      fillRound(q.x, q.y, q.w, q.h, 14, '#fff6e4');
      if (q.id) { itemIcon(q.id, q.x + q.w / 2 - 18, q.y + 6, 3); ctext(ITEMS[q.id].name.split(' ')[0], q.y + 47, 1.2, UI.UI_INK, q.x + q.w / 2); } else ctext('NO, SERVE IT PLAIN', q.y + 11, 1.4, UI.UI_INK);
    });
    return;
  }
  // the menu, and the recipe book
  const f = cafeFor(), dex = f && (f.guest ? f.guest.dex : f.pet.speciesId), fav = f && f.pet && c.fav[dex] ? favoriteOf(dex) : '';
  ctext(!f ? 'RECIPES' : f.guest ? DEX[dex].name : petName(f.pet), 42, 2.1, '#fff6e4');
  ctext(!f ? `${RECIPE_IDS.filter((id) => knows(c, id)).length} of ${RECIPE_IDS.length} discovered` : f.guest ? `would like a ${RECIPES[f.guest.want].name}` : fav ? `loves ${RECIPES[fav].name}` : 'Which one will it love?', 68, 1.3, '#f0d9b8');
  RECIPE_IDS.forEach((id, i) => {
    const k = RECIPES[id], known = knows(c, id);
    drawCard(id, i, { known, off: known ? whyNotDrink(c, game.bag, id) : '', stars: c.book[id] || 0, have: k.berry ? count(game.bag, k.berry) : 0, mark: f && f.guest && f.guest.want === id ? 'WANTED' : fav === id ? 'FAVORITE' : '',
      pay: f && f.pet ? 0 : payFor(id, 1, false) });
  });
  backButton('BACK');
}
function berryChoices() {
  const l = canTry(game.cafe, game.bag);
  return [...l.map((id, i) => ({ id, x: CX + (i - l.length / 2) * 92 + 4, y: 270, w: 84, h: 66 })), { id: '', x: CX - 96, y: 348, w: 192, h: 34 }];
}
function drinkTap(x, y) {
  const s = ui.cafe, now = millis();
  if (s.step === 'done') { if (now - s.brew.t0 > 500) { if (s.result.guest || !petByUid(s.for.pet)) closeDrink(now); else Object.assign(s, { step: 'enjoy', e0: now, sips: 0 }); } return; }
  if (s.step === 'enjoy') { if (now - s.e0 > 500) closeDrink(now); return; }
  if (s.step === 'berry') {
    const q = berryChoices().find((b) => inBox(b, x, y));
    if (!q) return;
    if (q.id) s.brew.recipe = withBerry(q.id);
    s.brew.t0 = now; drinkReady(now); return;
  }
  if (inBox({ x: BACK.x - 8, y: BACK.y - 4, w: BACK.w + 16, h: BACK.h + 14 }, x, y)) { sfx('tap'); ui.cafe = null; return; }
  if (s.step === 'who') { const l = cafePets(), i = l.findIndex((_, k) => inBox(whoRow(k, l.length), x, y)); if (i >= 0) drinkFor(l[i]); return; }
  const i = RECIPE_IDS.findIndex((_, k) => inBox(CARD(k), x, y));
  if (i < 0) return;
  const id = RECIPE_IDS[i], e = whyNotDrink(game.cafe, game.bag, id);
  if (!knows(game.cafe, id)) { toast(`Add ${RECIPES[id].berry === 'oran' ? 'an' : 'a'} ${ITEMS[RECIPES[id].berry].name.toLowerCase()} to a drink`); sfx('tap'); return; }
  if (!s.for.guest && !s.for.pet) { toast(RECIPES[id].name); sfx('tap'); return; }  // the book: only to look at
  if (e) { toast(e); sfx('deny'); return; }
  sfx('tap'); s.brew = new Brew(id, now); s.step = 'brew';
}
// it is made: it counts at once (money, energy, the berry), whatever happens to the page afterwards
function drinkReady(now) {
  const s = ui.cafe, b = s.brew, f = cafeFor(), id = b.recipe, stars = b.stars(), name = RECIPES[id].name;
  const r = !f ? { error: 'It is gone' } : f.guest ? game.serveGuest(f.guest.id, id, stars) : game.giveDrink(f.pet, id, stars);
  if (r.error) { ui.cafe = null; toast(r.error); sfx('deny'); return; }
  Object.assign(s, { step: 'done', result: r, fresh: r.fresh, title: r.fresh ? 'NEW RECIPE!' : name, lines: [r.fresh ? name : r.best ? 'Your best one so far!' : ['A simple one', 'Nicely done', 'Perfect!'][stars - 1]] });
  sfx(r.fresh ? 'medal' : 'ex_pos');
}
// one of the player's own drinks it: close up, one long drink, then it shows how good that was. A tap ends it
const SIP = { from: 700, up: 700, hold: 1800, down: 650, end: 7500 }, SIPPED = SIP.from + SIP.up + SIP.hold + SIP.down;
function drawEnjoy(s, now) {
  const p = petByUid(s.for.pet), t = now - s.e0, r = s.result;
  if (!p || t > SIP.end) { closeDrink(now); return; }
  const dex = p.speciesId, m = getMon(dex, p.shiny), id = s.brew.recipe, after = t - SIPPED, FLOOR = 338;
  fillRect(0, 0, W, W, '#f1dcbb'); for (let x = 0; x < W; x += 48) fillRect(x, 0, 24, W, '#ecd3ad');
  fillRect(0, 286, W, 180, '#b98457'); for (let y = 308; y < W; y += 24) fillRect(0, y, W, 2, '#a06d42');
  // the cup goes up once, stays at its mouth while it slowly empties, and is put down again
  const part = (from, ms) => { const q = Math.max(0, Math.min(1, (t - from) / ms)); return q * q * (3 - 2 * q); }, top = SIP.from + SIP.up;
  const drunk = Math.max(0, Math.min(1, (t - top) / SIP.hold)), sip = part(SIP.from, SIP.up) - part(top + SIP.hold, SIP.down), drinks = drunk > 0 && drunk < 1;
  if (m) {
    const b = (s.fit ||= bathBody(m)), z = Math.max(2, Math.min(9, Math.floor(Math.min(215 / b.box[3], 250 / b.box[2]))));
    fillEllipse(CX, FLOOR, 74, 15, 'rgba(60,30,15,0.28)');
    const pr = after > 0 ? present(dex, m, 'happy', after, { now, way: 'down', n: 0 }) : drinks ? present(dex, m, 'eat', 0, { now }) : { act: PMD_IDLE, t: now, loop: true };
    const h = hands.get(s, dex, p.shiny, after > 0 ? 'pet' : drinks ? 'eat' : 'idle', now, { dir: 0 });
    if (!h || !drawNative(g, h.set, h.anim, h.dir, h.frame, CX, FLOOR, z)) drawBig(m, pr, CX, FLOOR, z);
    s.tall = b.box[3] * z;
  } else ctext('...', 220, 3, UI.UI_INK);
  // the table in front of it, with its cup
  fillEllipse(CX, 384, 160, 36, '#7a4d2e'); fillEllipse(CX, 378, 160, 36, '#d6a16d'); fillEllipse(CX, 376, 144, 29, '#e2b480');
  if (after < 0) { if (drinks && drunk * 2 >= s.sips) { s.sips++; sfx('cafe_drip'); } } else if (!s.glad) { s.glad = 1; sfx(r.loved ? 'heart' : 'ex_pos'); }
  g.save(); g.translate(CX + 74 - sip * 62, 388 - sip * Math.max(44, (s.tall || 120) * 0.37)); g.rotate(-sip * (0.12 + 0.26 * drunk)); drawDrink(id, 0, 0, 2.6, now); g.restore();
  if (after > 0) {
    for (let i = 0; i < (r.loved ? 9 : 5); i++) { const q = (after / 1700 + i * 0.37) % 1, a = i * 2.4; g.globalAlpha = 1 - q * q; sign('heart', CX + Math.cos(a) * (96 + (i % 3) * 22), 230 - q * 130 + Math.sin(a) * 26, 9 + (i % 3) * 3); g.globalAlpha = 1; }
    const f = Math.min(1, after / 260), lk = resolveFace(dex, p.shiny, 'Joyous'), y = 92, X = CX - 128;
    if (lk.face && getFace(dex, p.shiny)) { const q = 88 * f; fillRound(X - q / 2, y + 88 - q, q, q, 16 * f, '#fff'); strokeRound(X - q / 2, y + 88 - q, q, q, 16 * f, UI.UI_INK, 2); if (f === 1) drawFace(dex, p.shiny, lk.face, X - 40, y + 4, 2); }
  }
  // the energy it gives
  const was = p.energy - r.energy, v = was + r.energy * drunk;
  meter('bolt', CX - 84, 50, 146, v, 20, '#eda21b');
  if (after > 0) text(`+${r.energy}`, CX + 90, 42, 1.8, UI.UI_INK);
  if (after > 0 && r.loved) { const w = textW('FAVORITE!', 2) + 44; fillRound(CX - w / 2, 416, w, 32, 16, '#fff'); sign('heart', CX - w / 2 + 20, 432, 11); text('FAVORITE!', CX - w / 2 + 36, 423, 2, '#d0486f'); }
}
function closeDrink(now) {
  const s = ui.cafe, r = s.result, id = s.brew.recipe;
  ui.cafe = null; cafeSeen = now;
  if (r.guest) {
    cafeFloor.sync([...game.cafe.guests, r.guest], () => true);
    cafeFloor.served(r.guest.id, id, now); cafeFloor.list.get(r.guest.id).paid = r.money;
    expr.show(`c${r.guest.id}`, r.match || s.brew.stars() === 3 ? 'fed' : 'liked', now, { ms: 3000 }); sfx('cafe_coins');
    return;
  }
  const p = petByUid(s.for.pet); if (!p) return;
  toast(r.loved ? `${petName(p)} loves it! +${r.energy} energy` : `${petName(p)}: +${r.energy} energy`); sfx(r.loved ? 'heart' : 'ex_pos');
  if (p === COOK()) { cafeReact = { uid: p.uid, t0: now }; expr.show(pk(p), r.loved ? 'fed' : 'liked', now); }
}
function brewMove(x, y) {
  const s = ui.cafe, now = millis(), was = s.brew.phase;
  if (s.brew.move(x, y) && now - (s.sang || 0) > 110) { s.sang = now; sfx(was === 'grind' ? 'cafe_grind' : 'cafe_steam'); }
}
function brewLift() { ui.cafe.brew.lift(millis()); }

// ---------------------------------------------------------------- ceremony (one pet leaving)
function renderCeremony(p, now) {
  g.drawImage(sceneCanvas(sceneOf(p)), 0, 0);
  const m = monOf(p), t = p.ceremonyT(), y = 300;
  const d = DEX[p.speciesId];
  // what happened, told by the game (the Pokemon itself says nothing: it shows it in its face)
  const msg = p.ceremony === CER_FAREWELL ? 'It leaves, happy' : p.ceremony === CER_RUNAWAY ? STR.RUNAWAY : 'It waves goodbye';
  const feel = p.ceremony === CER_FAREWELL ? 'joined' : p.ceremony === CER_RUNAWAY ? 'bored' : 'liked';
  let x = CX, act = PMD_IDLE;
  if (p.ceremony === CER_RUNAWAY) {
    fillRect(0, 0, W, W, 'rgba(20,28,50,0.55)');
    for (let i = 0; i < 46; i++) {
      const rx = (i * 47 + Math.floor(now / 3)) % W, ry = (i * 91 + Math.floor(now / 2)) % (W + 4);
      line(rx, ry, rx - 3, ry + 12, C(0x6a, 0x84, 0xb0), 1);
    }
    let fade = false;
    if (m) {
      if (t < 0.3) { act = m.has(PMD_HURT) ? PMD_HURT : PMD_IDLE; x = CX + 4 * Math.sin(now * 0.04); }
      else { act = m.has(PMD_WALKL) ? PMD_WALKL : PMD_IDLE; x = CX - ((t - 0.3) / 0.7) * (CX + 120); fade = t > 0.6 && Math.floor(now / 160) % 2 === 0; }
      drawPmd(g, m, act, x, y, now, true, fade, 5);
    }
  } else {
    fillRect(0, 0, W, W, 'rgba(255,230,170,0.25)');
    for (let k = 0; k < 4; k++) strokeCircle(CX, y - 96, 60 + k * 34 + 10 * Math.sin(now * 0.02), C(0xff, 0xdf, 0x8a), 1);
    for (let i = 0; i < 16; i++) {
      const px = (i * 71 + 28) % W, py = 410 - ((Math.floor(now / 8) + i * 70) % 360);
      if (py < 30) continue;
      if (i % 4 === 0) heartPic(px, py, 17);
      else fillRect(px, py, 4, 4, i % 2 ? C(0xff, 0xe7, 0x9f) : C(0xff, 0x9a, 0xc0));
    }
    if (m) {
      if (t < 0.45) act = m.has(PMD_POSE) ? PMD_POSE : m.has(PMD_NOD) ? PMD_NOD : PMD_IDLE;
      else { act = m.has(PMD_WALKR) ? PMD_WALKR : PMD_IDLE; x = CX + ((t - 0.45) / 0.55) * (CX + 140); }
      drawPmd(g, m, act, x, y, now, true, false, 5);
    }
  }
  ctext(petName(p), 50, 3, d.accent);
  ctext(msg, 90, 2, '#fff');
  // its face, once, in the middle of it all
  if (t > 0.08 && t < 0.62) {
    const lk = lookOf(p.speciesId, p.shiny, feel, !!getFace(p.speciesId, p.shiny));
    const idle = m && m.acts[PMD_IDLE], sc = m ? pmdScale(m, 5) : 4, hw = idle ? (idle.w * sc) / 2 : 40, top = y - (idle ? (idle.base || idle.h) * sc : 120);
    const bx = Math.min(W - 112, x + hw * 0.6 + 6), by = Math.max(110, top - 30);
    fillRound(bx - 1, by - 1, 50, 50, 7, '#fff'); strokeRound(bx - 1, by - 1, 50, 50, 7, 'rgba(42,42,54,0.9)', 1.6);
    if (!(lk.face && drawFace(p.speciesId, p.shiny, lk.face, bx + 4, by + 4, 1)) && lk.sym) drawSymbol(lk.sym, bx + 24, by + 24, false);
    else if (lk.sym) drawSymbol(lk.sym, bx + 44, by + 4);
  }
}

// ---------------------------------------------------------------- starter pick (first run)
const STARTERS = [1, 4, 7, 25], starterRow = (i) => ({ x: 70, y: 100 + i * 74, w: 326, h: 66 });
function renderStarterSelect() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext(STR.CHOOSE_STARTER, 56, 2, UI.UI_INK);
  STARTERS.forEach((d, i) => {
    const { x, y: ry, w, h } = starterRow(i), de = DEX[d];
    fillRound(x, ry, w, h, 14, lerpCol(de.accent, '#ffffff', 6, 8));
    strokeRound(x, ry, w, h, 14, de.accent);
    const t = thumbs.get(d);
    if (t) drawThumb(t, 76, ry - 7, 2, false);
    text(de.name, 168, ry + 20, 3, UI.UI_INK);
  });
}

// ---------------------------------------------------------------- apps grid
const APPS = [
  { id: 'explore', label: 'EXPLORE', icon: '🧭', col: '#3f8a5a' },
  { id: 'cafe', label: 'CAFE', icon: '☕', col: '#a5673f' },
  { id: 'pasture', label: 'PASTURE', icon: '🌳', col: '#3fa58e' },
  { id: 'battle', label: 'BATTLE', icon: '⚔️', col: '#d9534f' },
  { id: 'mart', label: 'MART', icon: '🏪', col: '#4f7fc4' },
  { id: 'bag', label: 'BAG', icon: '🎒', col: '#b0783f' },
  { id: 'more', label: 'MORE', icon: '', col: '#787e8c' },
  { id: 'nest', label: 'NEST', icon: '🥚', col: '#e8a23c' },
  { id: 'pc', label: 'PC', icon: '', col: '#5b7fb8' },
  { id: 'gallery', label: 'POKEDEX', icon: '📖', col: '#e8503a' },
  { id: 'items', label: 'ITEMS', icon: '', col: '#9a6bc0' },
  { id: 'train', label: 'TRAIN', icon: '🥊', col: '#c75f80' },
  { id: 'card', label: 'STATS', icon: '📊', col: '#6f7cb8' },
  { id: 'toy', label: 'TOY', icon: '', col: '#58b868' },
  { id: 'scenes', label: 'SCENES', icon: '🏞️', col: '#4f93c4' },
  { id: 'settings', label: 'SETTINGS', icon: '⚙️', col: '#787e8c' },
];
// two pages: the six for every day, big, and the rest behind MORE. Rows are longer in the middle, where the round screen is widest
const APP_PAGES = [{ n: 7, rows: [2, 3, 2], w: 82, pitch: 108, y: 46, down: 112, icon: 44, size: 1.6 }, { n: 9, rows: [2, 4, 3], w: 72, pitch: 96, y: 52, down: 108, icon: 38, size: 1.45 }];
const APPS_BACK = { x: CX, y: 414, r: 24 };
const appPage = (i) => (i < APP_PAGES[0].n ? 0 : 1);
function appRect(i) {
  const P = APP_PAGES[appPage(i)]; let row = 0, k = i - (appPage(i) ? APP_PAGES[0].n : 0);
  while (k >= P.rows[row]) k -= P.rows[row++];
  return { x: CX - (P.rows[row] * P.pitch - (P.pitch - P.w)) / 2 + k * P.pitch, y: P.y + row * P.down, w: P.w, h: P.w };
}
const appSpot = (id) => { const r = appRect(APPS.findIndex((a) => a.id === id)); return [r.x + r.w / 2, r.y + r.h / 2]; };
function renderApps() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  APPS.forEach((a, i) => {
    if (appPage(i) !== ui.appsPage) return;
    const r = appRect(i), P = APP_PAGES[ui.appsPage], mx = r.x + r.w / 2, my = r.y + r.h / 2;
    fillRound(r.x, r.y + 3, r.w, r.h, 20, 'rgba(0,0,0,0.15)');
    fillRound(r.x, r.y, r.w, r.h, 20, a.col);
    if ((a.id === 'nest' || a.id === 'more') && game.nestReady()) strokeRound(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 23, UI.UI_BAR_WARN, 4);
    if (a.id === 'pc') drawPcSign(mx, my, 24);
    else if (a.id !== 'more' && art(`app_${a.id === 'gallery' ? 'pokedex' : a.id === 'card' ? 'stats' : a.id}`, mx, my, r.w - 14)) { /* drawn */ }
    else if (a.id === 'toy') drawToy(mx, my, P.icon * 0.6, 0.4);
    else if (a.id === 'more') sign('dots', mx, my, 26, '#fff');
    else if (a.id === 'items') drawArtIn(g, 'cushion', r.x + 8, r.y + 10, r.w - 16, r.h - 20, 3);
    else emoji(a.icon, mx, my + 2, P.icon);
    ctext(a.label, r.y + r.h + 7, P.size, UI.UI_INK, mx);
  });
  const b = APPS_BACK; fillCircle(b.x, b.y, b.r, '#e4dccb'); sign(ui.appsPage ? 'back' : 'home', b.x, b.y - (ui.appsPage ? 0 : 1), 13, UI.UI_INK);
}
function openApps() { ui.screen = 'apps'; ui.appsPage = 0; }
function appsTap(x, y) {
  if (ui.appsPage && Math.hypot(x - APPS_BACK.x, y - APPS_BACK.y) <= APPS_BACK.r + 10) { sfx('tap'); ui.appsPage = 0; return; }
  const i = APPS.findIndex((_, k) => { const r = appRect(k); return appPage(k) === ui.appsPage && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h + 20; });
  if (i < 0) { goHome(); return; }
  sfx('tap');
  const id = APPS[i].id;
  if (id === 'more') { ui.appsPage = 1; return; }
  ui.appsPage = 0;
  if (id === 'pasture' || id === 'cafe') goTo(id);
  else if (id === 'gallery') { ui.screen = 'gallery'; ui.galleryPage = 0; ui.galleryDetail = 0; }
  else if (id === 'battle' || id === 'card' || id === 'toy' || id === 'train') {
    const p = needCompanion(id === 'card');
    if (!p) return;
    if (id === 'battle') openBattle();
    else if (id === 'card') openCard(p);
    else if (id === 'toy') { goTo('world'); giveToy(p); }
    else openTraining(p);
  } else if (id === 'explore' && game.world.trip) goTo('trip');  // one is going on: back to it
  else if (id === 'mart') openMart();
  else if (id === 'pc') openPc();
  else if (id === 'items') openArrange();
  else ui.screen = id;
}

// ---------------------------------------------------------------- the PC (DESIGN.md §16)
// The team on top, the others below, all as framed faces. A tap opens one, big, with what can be done.
// ui.pc: { page, sel: uid, swap: uid that wants to come out while the team is full }
const PC_LIST = { x: 68, y: 128, w: 330, h: 202, cell: 62 }, PC_CARD = { x: 78, y: 66, w: 310, h: 330 };
const PC_MOVE = { x: 98, y: 252, w: 270, h: 50 }, PC_STATS = { x: 98, y: 310, w: 130, h: 40 }, PC_CLOSE = { x: 238, y: 310, w: 130, h: 40 }, PC_FREE = { x: 143, y: 360, w: 180, h: 26 };
const pcPages = () => Math.max(1, Math.ceil(Math.max(game.box.length, RULES.pc.places) / RULES.pc.perPage));
function pcTeamAt(i) { const n = Math.max(RULES.maxOwned, game.pets.length), w = n > 4 ? 50 : PC_LIST.cell; return { x: CX - (n * w) / 2 + i * w, y: 58, w, h: 62 }; }
const pcBoxAt = (i) => ({ x: PC_LIST.x + 10 + (i % 5) * PC_LIST.cell, y: PC_LIST.y + 8 + Math.floor(i / 5) * PC_LIST.cell, w: PC_LIST.cell, h: PC_LIST.cell });
function openPc(uid = 0) { ui.confirmUntil = 0; ui.pc = { page: 0, sel: uid, swap: 0 }; const i = game.box.findIndex((p) => p.uid === uid); if (i > 0) ui.pc.page = Math.floor(i / RULES.pc.perPage); ui.screen = 'pc'; }
function pcPage(d) { if (!ui.pc.sel && !ui.pc.swap) ui.pc.page = Math.max(0, Math.min(pcPages() - 1, ui.pc.page + d)); }
function drawPcSign(x, y, r) {  // a computer with a ball on its screen
  fillRound(x - r, y - r * 0.85, r * 2, r * 1.4, r * 0.2, '#f2efe1'); fillRound(x - r * 0.8, y - r * 0.67, r * 1.6, r * 1.04, r * 0.1, '#2f4a7a');
  fillRect(x - r * 0.18, y + r * 0.55, r * 0.36, r * 0.25, '#d5d0bf'); fillRound(x - r * 0.6, y + r * 0.76, r * 1.2, r * 0.18, r * 0.08, '#f2efe1');
  const by = y - r * 0.15, br = r * 0.4;
  fillCircle(x, by, br, '#f4f4f0'); g.save(); g.beginPath(); g.arc(x, by, br, 0, 7); g.clip(); fillRect(x - br, by - br, br * 2, br, '#e0433a'); g.restore();
  fillRect(x - br, by - r * 0.05, br * 2, r * 0.1, '#22222c'); fillCircle(x, by, br * 0.34, '#22222c'); fillCircle(x, by, br * 0.2, '#f4f4f0');
}
function pcCell(p, r, now, hop = 0) {
  const x = r.x + r.w / 2, y = r.y + 4 - hop;
  if (!p) { strokeRound(x - 21, y - 1, 42, 42, 8, 'rgba(255,255,255,0.45)', 1.6); return; }
  if (p.isEgg()) { fillRound(x - 23, y - 3, 46, 46, 8, '#fff'); strokeRound(x - 23, y - 3, 46, 46, 8, UI.UI_INK, 1.6); drawEgg(p, x, y + 38, now, 1.2); return; }
  faceIn(p.speciesId, p.shiny, x - 20, y);
  const s = `${p.shiny ? '*' : ''}${p.level()}`, w = textW(s, 1.15) + 10;
  fillRound(x - w / 2, y + 36, w, 15, 7, UI.UI_INK); ctext(s, y + 39, 1.15, '#fff', x);
}
function renderPc(now) {
  const s = ui.pc, coming = s.swap && game.box.find((p) => p.uid === s.swap);
  if (s.swap && !coming) s.swap = 0;
  s.page = Math.min(s.page, pcPages() - 1);
  fillRect(0, 0, W, W, '#dfe7f2');
  if (coming) ctext('WHO TAKES ITS PLACE?', 32, 1.8, UI.UI_INK); else { drawPcSign(CX - 34, 32, 15); ctext('PC', 22, 2.4, UI.UI_INK, CX + 14); }
  const n = Math.max(RULES.maxOwned, game.pets.length), a = pcTeamAt(0), z = pcTeamAt(n - 1);
  fillRound(a.x - 8, 53, z.x + z.w - a.x + 16, 66, 16, '#5aa96f');
  for (let i = 0; i < n; i++) {
    const p = game.pets[i], r = pcTeamAt(i), can = coming && p && !p.isEgg();
    pcCell(p, r, now, can ? Math.abs(Math.sin(now / 260 + i * 0.7)) * 5 : 0);
    if (p && p.uid === game.companionUid) { fillCircle(r.x + r.w / 2 + 21, r.y + 6, 10, '#fff'); sign('home', r.x + r.w / 2 + 21, r.y + 6, 7, GOOD); }
  }
  const L = PC_LIST;
  fillRound(L.x, L.y, L.w, L.h, 18, '#5b7fb8');
  if (coming) {  // the one that comes out, and that it goes up there
    sign('up', CX, L.y + 32, 18, '#fff'); faceIn(coming.speciesId, coming.shiny, CX - 40, L.y + 64, 2);
    ctext(`${petName(coming)} Lv.${coming.level()}`, L.y + 160, 1.6, '#fff');
    backSign(404); return;
  }
  const from = s.page * RULES.pc.perPage;
  for (let i = 0; i < RULES.pc.perPage; i++) pcCell(game.box[from + i], pcBoxAt(i), now);
  if (s.page > 0) sign('back', 44, 229, 14, UI.UI_INK);
  if (s.page < pcPages() - 1) sign('next', 424, 229, 13, UI.UI_INK);
  for (let i = 0; i < pcPages(); i++) { const x = CX + (i - (pcPages() - 1) / 2) * 20; if (i === s.page) fillCircle(x, 344, 5, UI.UI_INK); else strokeCircle(x, 344, 4, UI.UI_INK, 1.5); }
  ctext(`${game.box.length}/${RULES.pc.places}`, 358, 1.4, GREY);
  backSign(404);
  const p = anyPet(s.sel);
  if (!p) { s.sel = 0; return; }
  const c = PC_CARD, d = DEX[p.speciesId], stored = boxed(p), name = `${p.shiny ? '*' : ''}${petName(p)}`;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)');
  fillRound(c.x, c.y, c.w, stored ? c.h : c.h - 32, 20, '#fff'); strokeRound(c.x, c.y, c.w, stored ? c.h : c.h - 32, 20, UI.UI_INK);
  ctext(name, 80, Math.min(2.4, (2.4 * 220) / textW(name, 2.4)), d.accent); ctext(`Lv ${p.level()}`, 106, 1.5, GREY);
  drawPmd(g, monOf(p), PMD_IDLE, CX, 240, now, true, false, 3.5);
  if (p.ctype) typeChip(p.ctype, 90, 128);
  const kn = knownNature(p); if (kn) natureSign(p.nature, 356, 138, 16);
  signButton(PC_MOVE, stored ? 'up' : 'down', stored ? 'TAKE IT OUT' : 'INTO THE PC', stored ? GOOD : '#5b7fb8');
  button(PC_STATS, 'STATS', '#6f7cb8', 1.6); signButton(PC_CLOSE, 'back', 'BACK', '#e4dccb', UI.UI_INK);
  if (stored && RULES.allowRelease) {  // only here, and only by holding: nobody is let go by accident
    const b = PC_FREE, k = holdingRelease() ? Math.min(1, (now - touch.t0) / HOLD_MS) : 0;
    fillRound(b.x, b.y, b.w, b.h, 11, UI.UI_TRACK);
    if (k > 0.04) fillRound(b.x, b.y, Math.max(22, b.w * k), b.h, 11, UI.UI_BAR_BAD);
    ctext('HOLD TO RELEASE', b.y + 7, 1.3, k > 0.5 ? '#fff' : UI.UI_INK);
  }
  drawConfirm(p);
}
function pcTap(x, y) {
  const s = ui.pc, no = (e) => { toast(e); sfx('deny'); }, team = game.pets.findIndex((_, i) => inBox(pcTeamAt(i), x, y));
  if (s.swap) {
    const p = game.box.find((q) => q.uid === s.swap), old = game.pets[team];
    if (!old) { if (y > 380) { s.swap = 0; sfx('tap'); } return; }
    const e = game.swapPc(p, old);
    if (e) { no(e); return; }
    s.swap = 0; sfx('play'); toast(`${petName(p)} is out, ${petName(old)} rests`); return;
  }
  const p = anyPet(s.sel);
  if (p) {
    if (ui.confirmUntil) { if (confirmTap(p, x, y)) s.sel = 0; return; }
    if (inBox(PC_MOVE, x, y)) {
      if (!boxed(p)) { const e = game.store(p); if (e) { no(e); return; } sfx('play'); toast(`${petName(p)} rests in the PC`); s.page = Math.floor((game.box.length - 1) / RULES.pc.perPage); }
      else if (game.roomLeft() < 1) { const e = game.whyNotTakeOut(p); if (e) { no(e); return; } s.swap = p.uid; sfx('tap'); }
      else { const e = game.takeOut(p); if (e) { no(e); return; } sfx('play'); toast(`${petName(p)} is in the pasture`); }
      s.sel = 0;
    } else if (inBox(PC_STATS, x, y)) { sfx('tap'); openCard(p); ui.cardFrom = 'pc'; }
    else if (boxed(p) && onRelease(x, y)) toast('Keep holding to release');
    else if (inBox(PC_CLOSE, x, y) || !inBox(PC_CARD, x, y)) { s.sel = 0; sfx('tap'); }
    return;
  }
  const i = Array.from({ length: RULES.pc.perPage }, (_, k) => k).findIndex((k) => inBox(pcBoxAt(k), x, y)), hit = team >= 0 ? game.pets[team] : i >= 0 ? game.box[s.page * RULES.pc.perPage + i] : null;
  if (hit) { if (hit.isEgg()) toast('Eggs stay with you'); else s.sel = hit.uid; sfx('tap'); return; }
  if (x < 66 && y > 190 && y < 270) pcPage(-1); else if (x > 400 && y > 190 && y < 270) pcPage(1); else if (y > 380) goHome();
}

// ---------------------------------------------------------------- bag (the shared inventory)
// What the player owns, with how many and what each is for. Things are used where they
// apply: healing during an expedition, gifts from the encounter screen.
const bagRow = (i) => ({ x: 73, y: 92 + i * 78, w: 320, h: 70 });
function renderBag() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('BAG', 30, 2.4, UI.UI_INK);
  if (!game.tripPet()) drawMoney(game.purse.money, CX, 62, 1.6);
  const list = contents(game.bag);
  if (!list.length) {
    pic('🎒', CX, 190, 60);
    ctext('Your bag is empty', 232, 1.8, UI.UI_INK);
    ctext('Berries are found on expeditions.', 262, 1.4, GREY);
    ctext('They belong to you, not to one Pokemon.', 282, 1.4, GREY);
  }
  const p = game.tripPet(), t = game.world.trip;
  if (p && t) ctext(`${petName(p)}  HP ${Math.round(t.hp)}/${maxHp(p)}`, 68, 1.35, t.hp / maxHp(p) <= 0.25 ? UI.UI_BAR_BAD : GREY);
  list.slice(0, 4).forEach((it, i) => {
    const r = bagRow(i), usable = p && !whyCantUse(game.world, p, game.bag, it.id);
    fillRound(r.x, r.y, r.w, r.h, 14, '#fff'); strokeRound(r.x, r.y, r.w, r.h, 14, usable ? UI.UI_BAR_OK : UI.UI_TRACK);
    itemIcon(it.id, r.x + 12, r.y + 11, 4);
    text(it.name, r.x + 72, r.y + 9, 1.7, UI.UI_INK);
    const q = `x${it.n}`; text(q, r.x + r.w - 14 - textW(q, 1.9), r.y + 8, 1.9, UI.UI_INK);
    it.desc.forEach((l, k) => text(l, r.x + 72, r.y + 32 + k * 16, 1.25, GREY));
    if (usable) { fillRound(r.x + r.w - 62, r.y + 38, 50, 22, 11, UI.UI_BAR_OK); text('USE', r.x + r.w - 62 + (50 - textW('USE', 1.3)) / 2, r.y + 44, 1.3, '#fff'); }
  });
  backSign(424);
  if (ui.bagAsk && p && t && ITEMS[ui.bagAsk]) {  // nothing from the bag is ever used without a yes
    const it = ITEMS[ui.bagAsk], max = maxHp(p), to = Math.min(max, Math.round(t.hp) + healOf(p, ui.bagAsk));
    fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)');
    fillRound(84, 146, 298, 170, 18, '#fff'); strokeRound(84, 146, 298, 170, 18, UI.UI_INK);
    itemIcon(ui.bagAsk, CX - 18, 156, 3);
    ctext(`Give ${petName(p)} the ${title(it.name)}?`, 202, 1.4, UI.UI_INK);
    ctext(`HP ${Math.round(t.hp)} -> ${to} of ${max}`, 224, 1.5, UI.UI_BAR_OK);
    yesButton(ASK_YES); noButton(ASK_NO);
  }
}
function bagTap(x, y) {
  const p = game.tripPet();
  if (ui.bagAsk) {
    const id = ui.bagAsk;
    if (inBox(ASK_NO, x, y)) ui.bagAsk = '';
    else if (inBox(ASK_YES, x, y)) {
      ui.bagAsk = '';
      const r = game.useItem(id);
      if (r.error) { toast(r.error); sfx('deny'); } else { toast(`+${r.healed} HP`); sfx('heart'); }
    }
    return;
  }
  const i = contents(game.bag).slice(0, 4).findIndex((_, k) => inBox(bagRow(k), x, y));
  if (i < 0 || !p) { goHome(); return; }
  const id = contents(game.bag)[i].id, why = whyCantUse(game.world, p, game.bag, id);
  if (why) { toast(why); sfx('deny'); } else { ui.bagAsk = id; sfx('tap'); }
}

// ---------------------------------------------------------------- Poke Mart (economy.js, gear.js)
// Buy equipment, sell berries. Every purchase and sale is written at once; after one, taps are
// ignored for a moment so a double tap can't buy twice.
const KIND_NAME = { fun: 'RECREATION', train: 'TRAINING', rest: 'COMFORT', wash: 'COMFORT' };
const BENEFIT = { fun: 'Happiness', rest: 'Energy', wash: 'Hygiene', hp: 'HP', atk: 'Attack', def: 'Defense', spe: 'Speed' };
const benefitOf = (d) => BENEFIT[d.stat || d.kind];
const MART_TABS = { buy: { x: CX - 104, y: 84, w: 100, h: 30 }, sell: { x: CX + 4, y: 84, w: 100, h: 30 } };
const martRow = (i) => ({ x: 73, y: 124 + i * 70, w: 320, h: 62 });
const MART_PREV = { x: 103, y: 336, w: 52, h: 32 }, MART_NEXT = { x: 311, y: 336, w: 52, h: 32 };
const MART_BOX = { x: 73, y: 92, w: 320, h: 292 };
const MART_BUY = { x: 81, y: 326, w: 96, h: 42 }, MART_PLACE = { x: 185, y: 326, w: 96, h: 42 }, MART_CLOSE = { x: 289, y: 326, w: 96, h: 42 };
const SELL_ONE = { x: 81, y: 326, w: 96, h: 42 }, SELL_ALL = { x: 185, y: 326, w: 96, h: 42 };
function drawMoney(n, cx, y, size = 1.9, col = UI.UI_INK) {
  const t = String(n), tw = textW(t, size), cs = Math.max(2, Math.round(size));
  const w = 11 * cs + 6 + tw, x = cx - w / 2;
  if (!art('sign_coin', x + (11 * cs) / 2, y + 4.25 * size, 12 * cs)) drawArt(g, 'coin', x + (11 * cs) / 2, y + 11 * cs - 1 + (8.5 * size - 11 * cs) / 2, cs, { shadow: false });
  text(t, x + 11 * cs + 6, y, size, col);
}
function openMart() { ui.screen = 'mart'; ui.mart = { tab: 'buy', page: 0, ask: '', sold: '' }; }
const martPages = () => (ui.mart.tab === 'buy' ? Math.ceil(GEAR_IDS.length / 3) : 1);
function martPage(d) { if (ui.mart.ask) return; ui.mart.page = Math.max(0, Math.min(martPages() - 1, ui.mart.page + d)); }
const sellable = () => contents(game.bag).filter((it) => canSell(it.id));
function renderMart() {
  const M = ui.mart;
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('POKE MART', 26, 2.3, '#4f7fc4');
  drawMoney(game.purse.money, CX, 56, 1.9);
  for (const [k, b] of Object.entries(MART_TABS)) { fillRound(b.x, b.y, b.w, b.h, 15, M.tab === k ? UI.UI_INK : UI.UI_TRACK); ctext(k.toUpperCase(), b.y + 8, 1.5, M.tab === k ? '#fff' : UI.UI_INK, b.x + b.w / 2); }
  if (M.tab === 'buy') {
    GEAR_IDS.slice(M.page * 3, M.page * 3 + 3).forEach((id, i) => {
      const d = GEAR[id], r = martRow(i), n = owned(game.gear, id), afford = game.purse.money >= d.price;
      fillRound(r.x, r.y, r.w, r.h, 14, '#fff'); strokeRound(r.x, r.y, r.w, r.h, 14, UI.UI_TRACK);
      drawArtIn(g, id, r.x + 8, r.y + 3, 84, 56, 4);
      text(d.name, r.x + 102, r.y + 12, Math.min(1.6, (1.6 * 208) / textW(d.name, 1.6)), UI.UI_INK);
      if (n) { sign('check', r.x + 112, r.y + 45, 8, GOOD); text(`x${n}`, r.x + 126, r.y + 38, 1.5, GOOD); }
      drawMoney(d.price, r.x + r.w - 50, r.y + 36, 1.9, afford ? UI.UI_INK : UI.UI_BAR_BAD);
    });
    const pages = martPages();
    button(MART_PREV, '<', M.page ? UI.UI_INK : UI.UI_TRACK, 2.6); button(MART_NEXT, '>', M.page < pages - 1 ? UI.UI_INK : UI.UI_TRACK, 2.6);
    ctext(`${M.page + 1} / ${pages}`, 344, 1.5, GREY);
  } else {
    const list = sellable();
    if (!list.length) { ctext('No berries to sell.', 170, 1.7, UI.UI_INK); ctext('Berries are found on expeditions.', 198, 1.35, GREY); }
    list.slice(0, 3).forEach((it, i) => {
      const r = martRow(i);
      fillRound(r.x, r.y, r.w, r.h, 14, '#fff'); strokeRound(r.x, r.y, r.w, r.h, 14, UI.UI_TRACK);
      itemIcon(it.id, r.x + 12, r.y + 7, 4);
      text(it.name, r.x + 72, r.y + 10, 1.5, UI.UI_INK); text(`x${it.n} in the bag`, r.x + 72, r.y + 34, 1.2, GREY);
      drawMoney(sellPrice(it.id), r.x + r.w - 52, r.y + 12, 1.45); text('each', r.x + r.w - 68, r.y + 38, 1.1, GREY);
    });
    ctext('Keep some for your expeditions!', 344, 1.25, GREY);
  }
  backSign(396);
  if (!M.ask) return;
  // a closer look: buy (or place what was bought), or sell
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)');
  const B = MART_BOX;
  fillRound(B.x, B.y, B.w, B.h, 18, '#fff'); strokeRound(B.x, B.y, B.w, B.h, 18, UI.UI_INK);
  if (M.ask.startsWith('sell:')) {
    const id = M.ask.slice(5), it = ITEMS[id], n = count(game.bag, id);
    itemIcon(id, CX - 24, 108, 4);
    ctext(`Sell ${title(it.name)}?`, 168, 1.6, UI.UI_INK);
    ctext(`You have ${n}`, 196, 1.4, GREY);
    drawMoney(sellPrice(id), CX, 222, 1.7); ctext('each', 252, 1.2, GREY);
    if (M.sold) ctext(M.sold, 286, 1.4, UI.UI_BAR_OK);
    button(SELL_ONE, 'SELL 1', n ? UI.UI_BAR_OK : UI.UI_TRACK, 1.5); button(SELL_ALL, n > 1 ? `ALL ${n}` : 'ALL', n ? UI.UI_BAR_WARN : UI.UI_TRACK, 1.5);
    noButton(MART_CLOSE, 'CLOSE');
    return;
  }
  const id = M.ask, d = GEAR[id], n = owned(game.gear, id), afford = game.purse.money >= d.price;
  drawArtIn(g, id, CX - 70, 102, 140, 76);
  ctext(d.name, 186, 1.8, UI.UI_INK);
  d.desc.forEach((l, i) => ctext(l, 212 + i * 18, 1.3, UI.UI_INK));
  ctext(`${KIND_NAME[d.kind]} · ${benefitOf(d)} · ${d.cap} at a time`, 254, 1.15, GREY);
  ctext(n ? `You own ${n} (${stored(game.gear, id)} in storage)` : 'You own none yet', 274, 1.25, n ? UI.UI_BAR_OK : GREY);
  drawMoney(d.price, CX, 294, 1.6, afford ? UI.UI_INK : UI.UI_BAR_BAD);
  signButton(MART_BUY, 'check', 'BUY', afford ? GOOD : UI.UI_TRACK, afford ? '#fff' : GREY);
  if (stored(game.gear, id)) button(MART_PLACE, 'PLACE', '#9a6bc0', 1.5);
  noButton(MART_CLOSE, 'CLOSE');
}
function martTap(x, y) {
  const M = ui.mart;
  if (millis() < ui.lockUntil) return;  // just bought or sold: no double transactions
  const lock = () => { ui.lockUntil = millis() + RULES.economy.lockMs; };
  if (M.ask) {
    if (inBox(MART_CLOSE, x, y)) { M.ask = ''; M.sold = ''; sfx('tap'); return; }
    if (M.ask.startsWith('sell:')) {
      const id = M.ask.slice(5), n = count(game.bag, id), k = inBox(SELL_ONE, x, y) ? 1 : inBox(SELL_ALL, x, y) ? n : 0;
      if (!k) return;
      const r = game.sellItem(id, k);
      if (r.error) { toast(r.error); sfx('deny'); return; }
      lock(); M.sold = `Sold ${r.n} for ${r.money}`; sfx('eat');
      if (!count(game.bag, id)) { M.ask = ''; M.sold = ''; toast(`Sold ${r.n} for ${r.money}`); }
      return;
    }
    if (inBox(MART_BUY, x, y)) {
      const e = game.buyGear(M.ask);
      if (e) { toast(e); sfx('deny'); return; }
      lock(); toast(`Bought: ${GEAR[M.ask].name}`); sfx('medal');
      return;
    }
    if (stored(game.gear, M.ask) && inBox(MART_PLACE, x, y)) { M.ask = ''; sfx('tap'); openArrange(); }
    return;
  }
  for (const [k, b] of Object.entries(MART_TABS)) if (inBox(b, x, y)) { if (M.tab !== k) { M.tab = k; M.page = 0; sfx('tap'); } return; }
  if (M.tab === 'buy') {
    if (inBox(MART_PREV, x, y)) { martPage(-1); return; }
    if (inBox(MART_NEXT, x, y)) { martPage(1); return; }
    const i = [0, 1, 2].find((k) => inBox(martRow(k), x, y)), id = i === undefined ? null : GEAR_IDS[M.page * 3 + i];
    if (id) { M.ask = id; sfx('tap'); return; }
  } else {
    const list = sellable(), i = [0, 1, 2].find((k) => inBox(martRow(k), x, y));
    if (i !== undefined && list[i]) { M.ask = `sell:${list[i].id}`; M.sold = ''; sfx('tap'); return; }
  }
  if (y > 380 || y < 80) goHome();
}

// ---------------------------------------------------------------- battle (automatic 1v1)
// Pick a stage; the companion fights. The fight is resolved up front (battle.js) and
// the result applied immediately, then played back as an animation. Tap = 3x speed.
const INTRO_MS = 1600, OUTRO_MS = 2200;
const BT_ME = { x: 160, y: 350 }, BT_FOE = { x: 306, y: 214 };

function openBattle() {
  startEffort();
  ui.screen = 'battle';
  ui.bt = { phase: 'pick', ids: ui.teamIds, stage: Math.min(game.player.challengeStage, RULES.battle.stages) };
}
// A battle of teams (teams.js). Each fight is resolved when it begins, and the battle's result is
// written as soon as it is decided, before it is seen. o: { stage } on the ladder, { free } to try out
const v2 = () => RULES.v2.on;  // Combat V2 (DESIGN.md §18): only the test version turns it on
function startBattle(mine, foes, o) {
  ui.bt = { ...o, team: newTeam(mine), foes: newTeam(foes), at: 0, fast: false }; ui.screen = 'battle';
  for (const f of [...mine, ...foes]) getMon(f.dex, !!f.shiny, 'b');
  sendOut(ui.bt.team[0], true); sfx('tap');
}
const teamPets = (bt) => bt.team.filter((x) => x.sent).map((x) => petByUid(x.f.uid)).filter(Boolean);
function sendOut(x, first = false) {
  const bt = ui.bt, pet = petByUid(x.f.uid);
  if (pet && !x.sent && !bt.free) game.sendIn(pet);
  const isNew = [first || bt.cur !== x, first || bt.foeWas !== bt.foes[bt.at]]; bt.foeWas = bt.foes[bt.at];
  const r = bout(x, bt.foes[bt.at]), starts = []; let total = 0;  // when each attack begins: charged ones take longer
  for (const e of r.sim.events) { starts.push(total); total += v2() ? V2.evTime(e) : TIMING[MOVES[e.move].kind].end; }
  const won = r.sim.winner === 0, final = won ? bt.at === bt.foes.length - 1 : !stillIn(bt.team).length;
  Object.assign(bt, { ...r, phase: 'fight', uid: x.f.uid || 0, cur: x, first, starts, total, won, final, clock: 0, last: millis(), shown: null, marks: {}, isNew });
  if (r.sim.events.some((e) => e.who === 0 && e.team)) bt.helped = true;
  if (final && !bt.free) bt.reward = game.teamResult(teamPets(bt), won, bt.stage, v2() && bt.trainer ? { trainer: bt.trainer, team: bt.team, sent: bt.team.filter((q) => q.sent), helped: !!bt.helped } : null);  // closing the app can't undo it
}
// one fight of several is over: who is next? Only a question while there is somebody to choose
function nextBout() {
  const bt = ui.bt, live = stillIn(bt.team);
  if (bt.won) bt.at++;
  if (live.length > 1) { bt.phase = 'choose'; bt.openedAt = millis(); } else sendOut(live[0]);
}
// Who fights next: what stands over there or comes next, with its type, and everybody of one's own.
// One tap on a card sends it. The one still standing may stay.
const sendCard = (i, n) => ({ x: CX - (n * 108 - 8) / 2 + i * 108, y: 232, w: 100, h: 144 });
const hpBar = (x, y, w, share, h = 12) => { fillRound(x, y, w, h, h / 2, UI.UI_TRACK); if (share > 0) fillRound(x, y, Math.max(h, w * share), h, h / 2, share > 0.5 ? UI.UI_BAR_OK : share > 0.2 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD); };
function renderChoose() {
  const bt = ui.bt, foe = bt.foes[bt.at], n = bt.team.length;
  g.drawImage(sceneCanvas(currentScene()), 0, 0); fillRect(0, 0, W, W, 'rgba(20,20,40,0.55)');
  ctext(bt.won ? 'COMING NEXT' : 'STILL STANDING', 28, 1.7, '#ffe08a');
  fillRound(103, 52, 260, 112, 18, 'rgba(255,255,255,0.95)');
  faceIn(foe.f.dex, !!foe.f.shiny, 118, 68, 2);
  const name = foe.f.name.slice(0, 11); text(name, 212, 66, Math.min(1.9, (1.9 * 138) / textW(name, 1.9)), UI.UI_INK);
  typeChip(foe.f.type, 212, 88, 138, 30); hpBar(212, 128, 138, foe.hp / foe.f.maxHp); text(`Lv.${foe.f.level}`, 212, 146, 1.2, GREY);
  teamDots(bt.foes, CX, 178);
  if (v2()) { if (bt.team.gift) V2.mark(bt.team.gift.kind, 392, 207, 13); if (bt.team.trap) V2.mark(bt.team.trap.kind, 74, 207, 13); if (foe.st && foe.st.cond) V2.mark(foe.st.cond, 340, 77, 11); }
  ctext('WHO DO YOU SEND?', 200, 2.1, '#fff');
  bt.team.forEach((x, i) => {
    const r = sendCard(i, n), mid = r.x + r.w / 2, stays = x === bt.cur && !x.out;
    g.globalAlpha = x.out ? 0.45 : 1;
    fillRound(r.x, r.y, r.w, r.h, 16, '#fff'); strokeRound(r.x, r.y, r.w, r.h, 16, stays ? '#ffc93c' : UI.UI_INK, stays ? 4 : 1.5);
    faceIn(x.f.dex, !!x.f.shiny, mid - 32, r.y + 11, 1.6);
    typeChip(x.f.type, r.x + 7, r.y + 84, r.w - 14, 22); hpBar(r.x + 10, r.y + 113, r.w - 20, x.hp / x.f.maxHp);
    const label = x.out ? 'OUT' : stays ? 'STAY' : x.f.name.slice(0, 11); ctext(label, r.y + 129, Math.min(1.25, (1.25 * 88) / textW(label, 1.25)), x.out ? BAD : stays ? '#c2701a' : UI.UI_INK, mid);
    g.globalAlpha = 1;
    if (x.out) sign('cross', mid, r.y + 43, 24, BAD); else if (v2() && x.st && x.st.cond) V2.mark(x.st.cond, r.x + r.w - 16, r.y + 18, 11);
  });
}
function chooseTap(x, y) {
  const bt = ui.bt, i = bt.team.findIndex((_, k) => inBox(sendCard(k, bt.team.length), x, y));
  if (i < 0 || millis() - bt.openedAt < 350) return;  // a tap meant for the fight before doesn't choose
  if (bt.team[i].out) { sfx('deny'); return; }
  sfx('tap'); sendOut(bt.team[i]);
}
// a dot for everybody on a side, crossed out once it is beaten
// (alive: one whose fight is still being shown, so its result isn't told early)
function teamDots(team, cx, y, alive = null) { team.forEach((q, i) => { const out = q.out && q !== alive, x = cx + (i - (team.length - 1) / 2) * 22; fillCircle(x, y, 9, '#fff'); fillCircle(x, y, 7, out ? '#8b8794' : '#e0483a'); if (!out) { fillRect(x - 7, y - 1.5, 14, 3, '#fff'); fillCircle(x, y, 2.6, '#fff'); } }); }

// EXPERIMENT, only in the test version (testlab.js sets ui.angled): in a fight both face each other along
// the diagonal they stand on, with the native sprites of that way (native.js): mine up-right, seen from
// behind, the other one down-left. The winner looks straight at the player
const NATIVE_ACT = { [PMD_IDLE]: 'Idle', [PMD_ATTACK]: 'Attack', [PMD_CHARGE]: 'Charge', [PMD_HURT]: 'Hurt', [PMD_HOP]: 'Hop', [PMD_FAINT]: 'Faint' };
function angledSet(f) {  // null until all its pictures are here, so it never changes its view in the middle
  const set = hands.set(f.dex, !!f.shiny, millis()); let all = !!set;
  if (set) for (const n of Object.values(NATIVE_ACT)) if (set.has(n) && !set.sheet(n)) all = false;
  return all ? set : null;
}
function drawAngled(f, act, dir, t, loop, x, y, s, o) {
  const set = angledSet(f); if (!set) return false;
  const name = set.has(NATIVE_ACT[act]) ? NATIVE_ACT[act] : 'Idle', ticks = set.ticks(name), len = ticks.reduce((a, b) => a + b, 0); let at = (Math.max(0, t) * 60) / 1000, i = 0;
  if (!loop && at >= len && act !== PMD_FAINT && act !== PMD_IDLE && !o.fade) return drawAngled(f, PMD_IDLE, dir, t, true, x, y, s, o);  // done: it stands again (some attacks are a turn and end the other way)
  at = loop ? at % len : Math.min(at, len - 0.01); while (i < ticks.length - 1 && at >= ticks[i]) at -= ticks[i++];
  if (o.lift !== undefined && o.rise && name === 'Hop') y += Math.round((o.rise[Math.min(i, o.rise.length - 1)] || 0) * (1 - o.lift)) * s;  // heavy ones stay on the ground (motion.js)
  if (name !== 'Faint') return drawNative(g, set, name, dir, i, x, y, s, o);
  // fainting is only ever drawn to the left: mirrored for the one who looks to the right, and without its first
  // frame (standing sideways), so nobody turns around before it falls
  g.save(); if (dir === 3) { g.translate(Math.round(x) * 2, 0); g.scale(-1, 1); }
  const ok = drawNative(g, set, name, 6, Math.max(1, i), x, y, s, o); g.restore(); return ok;
}
// how long a fight waits before it begins: whoever comes in has to come in (and the first time: who they are)
const introOf = (bt) => (!v2() || !bt.team ? INTRO_MS : bt.first ? (bt.trainer ? 3300 : 1900) : 1900);
function moodOf(dex, shiny, mood, x, y, s, symbol) {  // a friend of the team, how it feels about this
  const lk = resolveFace(dex, shiny, mood), d = 40 * s; if (!getFace(dex, shiny)) return;
  fillRound(x - 3, y - 3, d + 6, d + 6, 9, '#fff'); strokeRound(x - 3, y - 3, d + 6, d + 6, 9, UI.UI_INK, 1.6);
  if (lk.face) drawFace(dex, shiny, lk.face, x, y, s);
  sign(symbol, x + d, y, 10);
}
const prizeOf = (bt) => (v2() && bt.reward && !bt.prizeSeen && (bt.reward.badge || bt.reward.cup || bt.reward.star) ? { ...bt.reward, cups: game.player.journey.cups } : null);
function renderBattle(now) {
  const bt = ui.bt;
  if (!bt) { goHome(); return; }
  if (bt.phase === 'pick') return renderBattlePick(now);
  if (bt.phase === 'choose') return renderChoose();
  if (bt.cap) return renderCapture(now);
  // battle clock: pauses until both sprites are loaded; tap for 3x speed
  const mMe = getMon(bt.me.dex, !!bt.me.shiny, 'b'), mFoe = getMon(bt.foe.dex, !!bt.foe.shiny, 'b'), mark = (bt.marks ||= {});
  const dt = now - bt.last; bt.last = now;
  if (mMe && mFoe && (!ui.angled || (angledSet(bt.me) && angledSet(bt.foe)) || now - (bt.waits ||= now) > 5000)) bt.clock += dt * (bt.fast ? 3 : RULES.battle.playSpeed);
  const intro = introOf(bt), evs = bt.sim.events, tFight = bt.clock - intro;
  let idx = tFight < 0 ? -1 : tFight >= bt.total ? evs.length : bt.starts.length - 1;
  while (idx > 0 && idx < evs.length && bt.starts[idx] > tFight) idx--;
  const te = tFight - (bt.starts[idx] || 0);     // time into the current attack
  const event = idx >= 0 && idx < evs.length ? evs[idx] : null, move = event && event.move ? (v2() ? moveOf(event.move) : MOVES[event.move]) : null, time = move && TIMING[move.kind];
  const over = idx >= evs.length, other = event && v2() && !V2.isPlain(event);  // other: not an attack
  if (over && bt.phase === 'fight') { bt.phase = 'end'; bt.endAt = bt.clock; sfx(!bt.won ? 'deny' : bt.team && !bt.final ? 'play' : 'medal'); }

  g.save();
  if (move) g.translate(shake(move, te, evs[idx].kind === 'dodge') + (v2() && !other ? V2.shakeOf(move, te, event) : 0), 0);
  g.drawImage(bt.wild ? areaCanvas(bt.area) : sceneCanvas(currentScene()), 0, 0);
  // a charged attack: everything goes dark while the power gathers
  fillRect(-9, 0, W + 18, W, move && move.kind === 'charged' && te < time.hit + 200 ? 'rgba(12,10,34,0.62)' : 'rgba(20,20,40,0.25)');
  // arena shadows
  fillEllipse(BT_FOE.x, BT_FOE.y, 46, 12, 'rgba(0,0,0,0.25)');
  fillEllipse(BT_ME.x, BT_ME.y, 52, 14, 'rgba(0,0,0,0.25)');

  // HP shown: after the hit lands in the current event, else the previous event's
  const HIT_AT = time ? time.hit : 0;
  const hpAt = (k) => (k < 0 ? [bt.me.hp, bt.foe.hp] : evs[Math.min(k, evs.length - 1)].hp);
  const chargeAt = (k) => (k < 0 ? bt.start || [0, 0] : evs[Math.min(k, evs.length - 1)].charge);
  const charge = idx < 0 ? [...chargeAt(-1)] : over ? chargeAt(evs.length) : te >= HIT_AT ? chargeAt(idx) : [...chargeAt(idx - 1)];
  if (move && move.kind === 'charged' && te < HIT_AT) charge[evs[idx].who] = 100 * Math.max(0, 1 - te / time.start);
  const hp = idx < 0 ? hpAt(-1) : over ? hpAt(evs.length - 1) : te >= HIT_AT ? hpAt(idx) : hpAt(idx - 1);

  const pose = [{ act: PMD_IDLE, dx: 0, dy: 0, t: now, loop: true, fade: false }, { act: PMD_IDLE, dx: 0, dy: 0, t: now, loop: true, fade: false }];
  // how each side dodges and celebrates is its species' own (motion.js): heavy ones never jump
  const dexOf = (who) => (who === 0 ? bt.me.dex : bt.foe.dex), profOf = (who) => profileOf(dexOf(who));
  let pop = null; const pops = [];
  if (other) otherPose(event, te, pose, pops, mark, idx);
  else if (!over && idx >= 0) {
    const ev = evs[idx], a = ev.who, d = 1 - a;
    const dir = TOWARD[a];
    const go = te - time.start, run = lunge(move.kind, go, CONTACT.has(move.fx));  // contact attacks run in, the others stay put
    if (go > 0) pose[a] = { what: move.kind === 'charged' ? 'fight.charged' : 'fight.attack', act: PMD_ATTACK, dx: dir[0] * run, dy: dir[1] * run, t: go, loop: false };
    else if (move.kind === 'charged') pose[a] = { what: 'fight.windup', act: PMD_CHARGE, dx: 0, dy: 0, t: te, loop: true };  // it braces itself while the power gathers
    if (move.kind === 'charged' && !mark[`chg${idx}`]) { mark[`chg${idx}`] = 1; sfx('bt_charge'); }
    if (te >= HIT_AT) {
      const k = te - HIT_AT;
      const G = profOf(d), side = sidestep(k);
      if (ev.kind === 'dodge') pose[d] = G.hop && G.lift > 0 ? { act: PMD_HOP, dx: -dir[0] * 18 * side, dy: 0, t: k, loop: false, lift: G.lift } : { act: PMD_IDLE, dx: -dir[0] * 14 * side, dy: 0, t: now, loop: true };
      else pose[d] = { act: PMD_HURT, dx: flinch(k), dy: 0, t: k, loop: false, flash: k < 120 };
      pose[d].what = ev.kind === 'dodge' ? 'fight.dodge' : 'fight.hurt';
      if (!mark[`snd${idx}`]) { mark[`snd${idx}`] = 1; sfx(ev.kind === 'dodge' ? 'tap' : ev.crit ? 'play' : SOUND[move.sfx] || 'bt_hit'); }
      pop = { who: d, text: ev.kind === 'dodge' ? 'MISS' : `${ev.crit ? 'CRIT ' : ''}-${ev.dmg}`, k, crit: ev.crit, eff: ev.kind === 'dodge' ? 'neutral' : ev.eff };
      if (v2()) { if (ev.heal) pops.push({ who: a, text: `+${ev.heal}`, col: '#7ee09a' }); if (ev.hurt) pops.push({ who: a, text: `-${ev.hurt}`, col: '#ffb09a' }); if (ev.gave) pops.push({ who: d, sign: ev.gave, side: 46 }); if (ev.held) pops.push({ who: d, sign: 'endure', side: 46 }); if (ev.decoy) pops.push({ who: d, sign: 'decoy', side: 46 }); }
    }
  }
  if (over) {
    const k = bt.clock - bt.endAt, w = bt.won ? 0 : 1;
    const mw = w ? mFoe : mMe, cel = mw ? present(dexOf(w), mw, 'celebrate', k, { now, way: 'down' }) : { act: PMD_IDLE, t: now, loop: true };
    pose[w] = { what: 'fight.win', act: cel.act, dx: cel.dx || 0, dy: 0, t: cel.t, loop: !!cel.loop, lift: cel.lift };
    const ml = w ? mMe : mFoe;  // the loser: it faints, if that is one of its own animations; else as before
    pose[1 - w] = ml && ml.has(PMD_FAINT) ? { act: PMD_FAINT, dx: 0, dy: 0, t: k, loop: false } : { act: PMD_HURT, dx: 0, dy: Math.min(20, k / 30), t: 9999, loop: false, fade: Math.floor(k / 140) % 2 === 0 };
    pose[1 - w].what = 'fight.faint';
  }
  // battle sprites face right: mine as-is, the opponent mirrored to face left
  const ballAt = intro - 1900, comes = [0, 1].map((i) => (v2() && bt.team && bt.isNew[i] && idx < 0 ? [bt.clock - ballAt - (i ? 0 : 160)] : null));
  const draw = (m, pos, at, s, mirror) => {
    if (comes[mirror ? 1 : 0]) { const big = V2.comesIn(comes[mirror ? 1 : 0][0], at, mirror); if (!big) return; if (big < 1) { comes[mirror ? 1 : 0] = null; g.save(); g.translate(at.x, at.y); g.scale(big, big); g.translate(-at.x, -at.y); draw(m, pos, at, s, mirror); g.restore(); return; } }
    if (!m) { ctext('...', at.y - 40, 2, '#fff', at.x); return; }
    const act = m.has(pos.act) ? pos.act : PMD_IDLE, way = pos.what === 'fight.win' ? 0 : mirror ? 7 : 3;
    // assigned by hand: its own frames facing the other one, nothing mirrored
    const who = mirror ? 1 : 0, h = hands.get((bt.shown ||= [{}, {}])[who], dexOf(who), !!(who ? bt.foe : bt.me).shiny, pos.what || 'idle', bt.clock, { dir: ui.angled ? way : who ? 6 : 2, again: idx, hold: pos.what === 'fight.faint' });
    if (h && !(ui.angled && h.anim === 'Faint') && drawNative(g, h.set, h.anim, h.dir, h.frame, at.x + pos.dx * h.shift, at.y + (pos.what === 'fight.faint' ? 0 : pos.dy * h.shift), pmdScale(m, s), pos.flash ? { tint: PAL.k } : {})) return;
    g.save();
    if (pos.fade) g.globalAlpha = 0.35;
    if (ui.angled && drawAngled(who ? bt.foe : bt.me, act, way, pos.t, pos.loop, at.x + pos.dx, at.y + pos.dy, pmdScale(m, s), { fade: pos.what === 'fight.faint', lift: pos.lift, rise: m.acts[PMD_HOP]?.rise, ...(pos.flash ? { tint: PAL.k } : {}) })) { g.restore(); return; }
    if (mirror && m.facing === 'right') {
      g.translate(at.x + pos.dx, 0); g.scale(-1, 1);
      drawPmd(g, m, act, 0, at.y + pos.dy, pos.t, pos.loop, !!pos.flash, s, pos.lift !== undefined ? { lift: pos.lift } : undefined);
    } else drawPmd(g, m, act, at.x + pos.dx, at.y + pos.dy, pos.t, pos.loop, !!pos.flash, s, pos.lift !== undefined ? { lift: pos.lift } : undefined);
    g.restore();
  };
  draw(mFoe, pose[1], BT_FOE, 3, true);
  draw(mMe, pose[0], BT_ME, 3, false);
  const mid = [BT_ME, BT_FOE].map((at, i) => { const m = i ? mFoe : mMe, idle = m && m.acts[PMD_IDLE]; return { x: at.x, y: at.y - (idle ? ((idle.base || idle.h) * 3) / 2 : 40) }; });
  if (v2()) { const now2 = idx < 0 ? null : evs[Math.min(evs.length - 1, over || te >= HIT_AT ? idx : Math.max(0, idx - 1))]; bt.onNow = now2 && now2.on ? now2.on : [0, 1].map((i) => (bt.had && bt.had[i] ? [bt.had[i]] : [])); if (!over) bt.onNow.forEach((on, i) => { if (!comes[i]) V2.drawAura(on, mid[i], now); }); }
  if (other) { if (move) V2.drawTactic(move, mid[event.who], mid[1 - event.who], te, event); }
  else if (move) { drawMove(move, mid[evs[idx].who], mid[1 - evs[idx].who], te, evs[idx].kind === 'dodge'); if (v2()) V2.drawAccent(move, mid[event.who], mid[1 - event.who], te, event); }
  g.restore();

  // info boxes
  const box = (f, cur, full, x, y, tag) => {
    const meter = f.moves.length > 2, h = meter ? 54 : 44;
    fillRound(x, y, 170, h, 10, 'rgba(255,255,255,0.92)');
    strokeRound(x, y, 170, h, 10, UI.UI_INK, 1.5);
    typeIcon(f.type, x + 17, y + 13, 8);
    text(`${f.shiny ? '*' : ''}${f.name.slice(0, 10)}`, x + 30, y + 6, Math.min(1.7, 170 / textW(f.name.slice(0, 10), 1.7)), UI.UI_INK);
    if (tag) text(tag, x + 10, y - 16, 1.3, UI.UI_BAR_WARN);
    const share = cur / f.maxHp, bw = 130;
    sign('heart', x + 17, y + 31, 7); fillRound(x + 30, y + 23, bw, 14, 5, UI.UI_TRACK);
    if (share > 0) fillRound(x + 30, y + 23, bw * share, 14, Math.min(5, (bw * share) / 2), share > 0.5 ? UI.UI_BAR_OK : share > 0.2 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD);
    if (!meter) return;  // the charge meter: from the level that has a charged attack
    sign('star', x + 17, y + 45, 6, '#7a5cf0'); fillRound(x + 30, y + 41, bw, 7, 3, UI.UI_TRACK);
    if (full > 0) fillRound(x + 30, y + 41, Math.max(4, (bw * full) / 100), 7, 3, full >= 100 && Math.floor(now / 120) % 2 ? '#fff27a' : '#7a5cf0');
  };
  box(bt.foe, hp[1], charge[1], 70, 84, bt.foe.stage && bt.foe.stage.boss ? (bt.trainer ? V2.KIND[bt.trainer.kind][0].slice(0, 5) : 'BOSS') : '');
  box(bt.me, hp[0], charge[0], 207, 356, '');
  if (bt.foes && bt.foes.length > 1) teamDots(bt.foes, 205, 72, over || !v2() ? null : bt.foes[bt.at]);
  if (bt.team && bt.team.length > 1) teamDots(bt.team, 292, 422, over || !v2() ? null : bt.cur);

  if (v2()) { V2.drawStates(bt.onNow[1], 55, 98); V2.drawStates(bt.onNow[0], 391, 367); if (pops.length) V2.drawPops(pops, mid.map((q) => ({ x: q.x, y: q.y - 34 })), te - HIT_AT); }
  // the attack's name, next to whoever uses it
  if (move) {
    const mine = evs[idx].who === 0, big = move.kind === 'charged', n = big ? 1.9 : 1.5, w2 = textW(move.name, n) + (big ? 40 : 34), h = big ? 30 : 23;
    const x = mine ? Math.min(400 - w2, 300 - w2 / 2) : Math.max(62, 155 - w2 / 2), y = mine ? 350 - h : 144;
    fillRound(x, y, w2, h, h / 2, TYPE_COL[move.type]);
    if (big) strokeRound(x, y, w2, h, h / 2, '#fff', 2);
    typeIcon(move.type, x + h / 2 + 1, y + h / 2, h / 2 - 3);
    text(move.name, x + h + 2, y + h / 2 - 4.2 * n, n, '#fff');
  }

  if (pop) {
    const at = pop.who === 0 ? BT_ME : BT_FOE, rise = Math.min(30, pop.k / 12);
    const mm = pop.who === 0 ? mMe : mFoe, top = mm && mm.acts[PMD_IDLE] ? (mm.acts[PMD_IDLE].base || mm.acts[PMD_IDLE].h) * 3 : 90;
    const n = pop.crit ? 2.4 : 2, w2 = textW(pop.text, n);
    for (const [ox, oy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 2]]) text(pop.text, at.x - w2 / 2 + ox, at.y - top - 24 - rise + oy, n, '#1b1b25');
    text(pop.text, at.x - w2 / 2, at.y - top - 24 - rise, n, pop.text === 'MISS' ? '#fff' : pop.crit ? UI.UI_BAR_WARN : '#ff6b5a');
    if (pop.eff !== 'neutral') {
      const e = pop.eff === 'super' ? 'STRONG!' : 'WEAK', ew = textW(e, 1.9) + 40, col = (pop.who === 0 ? EFFECT[ON_ME[pop.eff]] : EFFECT[pop.eff]).col;
      const ex = Math.max(50, Math.min(pop.who === 0 ? 203 - ew : 416 - ew, at.x - ew / 2)), ey = at.y + 12;
      fillRound(ex, ey, ew, 28, 14, col); sign(pop.eff === 'super' ? 'up' : 'down', ex + 17, ey + 14, 9, '#fff'); text(e, ex + 31, ey + 6, 1.9, '#fff');
    }
  }
  if (idx < 0 && v2() && bt.team) battleIntro(bt, ballAt);
  else if (idx < 0) {
    const label = bt.wild ? AREAS[bt.area].name : bt.free ? 'TEST BATTLE' : bt.team && !bt.first ? `${bt.me.name.slice(0, 11)} AGAINST` : bt.foe.stage.last ? 'FINAL STAGE' : `STAGE ${bt.stage}${bt.foe.stage.boss ? ' BOSS' : ''}`;
    fillRound(83, 196, 300, 70, 16, 'rgba(42,42,54,0.9)');
    ctext(label, 206, 1.6, UI.UI_BAR_WARN);
    ctext(`${bt.foe.name}!`, 229, 2.6, '#fff');
  }
  if (bt.fast && !over) ctext('>> x3', 40, 1.5, '#fff');
  if (v2() && bt.me.friend && (over || (idx < 0 && bt.isNew[0] && bt.clock > ballAt + 900))) moodOf(bt.me.friend.dex, bt.me.friend.shiny, !over || bt.won ? 'Joyous' : 'Worried', 52, 262, 1.1, 'heart');
  const prize = over && bt.final && bt.clock - bt.endAt > OUTRO_MS ? prizeOf(bt) : null;
  if (prize) { V2.drawPrize(prize, now - (bt.prizeAt ||= now)); return; }
  if (over && bt.team && !bt.final) { if (bt.clock - bt.endAt > 1500) nextBout(); } else if (over && bt.clock - bt.endAt > OUTRO_MS) renderBattleResult();
}

// what is not an attack: a move without damage, a turn missed, poison. Their own animations: it braces itself
// (the windup chosen in the Animation Studio), or uses its attack without running in
function otherPose(ev, te, pose, pops, mark, idx) {
  const a = ev.who, d = 1 - a, once = (s) => { if (!mark[`o${idx}`]) { mark[`o${idx}`] = 1; sfx(s); } }, m = ev.move && moveOf(ev.move);
  if (ev.kind === 'poison' || ev.kind === 'burn') { once('bt_soft'); pose[d] = { what: 'fight.hurt', act: PMD_HURT, dx: flinch(te) * 0.6, dy: 0, t: te, loop: false, flash: te < 90 }; pops.push({ who: d, text: `-${ev.dmg}`, col: ev.kind === 'poison' ? '#e0a3ea' : '#ffb347', sign: ev.kind }); return; }
  if (ev.kind === 'asleep' || ev.kind === 'tired') { pops.push({ who: a, sign: ev.kind === 'asleep' ? 'sleep' : 'tired' }); return; }
  const at = ['poison', 'burn', 'para', 'sleep', 'hazard', 'jam'].includes(m.job);
  if (te < 800) pose[a] = at ? { what: 'fight.attack', act: PMD_ATTACK, dx: 0, dy: 0, t: te, loop: false } : { what: 'fight.windup', act: PMD_CHARGE, dx: 0, dy: 0, t: te, loop: true };
  if (te < TIMING.basic.hit) return;
  once(SOUND[m.type] || 'bt_soft');
  if (ev.kind === 'dodge') { pops.push({ who: d, text: 'MISS' }); return; }
  if (ev.gave) pops.push({ who: d, sign: ev.gave }); if (ev.heal) pops.push({ who: a, text: `+${ev.heal}`, col: '#7ee09a' }); if (ev.hurt) pops.push({ who: a, text: `-${ev.hurt}`, col: '#ffb09a' });
  if (ev.dmg) { pops.push({ who: d, text: `-${ev.dmg}`, col: '#ff6b5a' }); pose[d] = { what: 'fight.hurt', act: PMD_HURT, dx: flinch(te - 300), dy: 0, t: te - 300, loop: false }; }
  if (ev.self) pops.push({ who: a, sign: ev.self }); if (ev.team) pops.push({ who: a, sign: ev.team, side: 0 }, ...(['hazard', 'jam'].includes(ev.team) ? [] : [{ who: a, sign: 'team', side: 34 }]));
}
// before a fight: the trainer, the balls (V2.comesIn), and what was left for whoever comes in
function battleIntro(bt, ballAt) {
  if (bt.first && bt.trainer && bt.clock < ballAt) { const ace = bt.foes[bt.foes.length - 1].f; V2.drawIntro(bt.trainer, ace, bt.clock, (x, y, s) => faceIn(ace.dex, false, x, y, s)); return; }
  const t = bt.clock - ballAt - 950; if (t < 0 || !bt.came) return;
  V2.drawCame(bt.came[1], BT_FOE, t); V2.drawCame(bt.came[0], { x: BT_ME.x, y: BT_ME.y - 14 }, t);
}

// "+45 XP" or "+45 XP   LEVEL UP! Lv.12"
const coin = (x, y) => art('sign_coin', x, y, 23) || drawArt(g, 'coin', x, y + 10, 2, { shadow: false });
// the experience it got: a number and the bar that fills up to the next level
function drawGain(r, p, y) {
  if (r.gained) { sign('star', CX - 92, y + 9, 13); ctext(`LEVEL ${r.level}!`, y, 2.3, GOOD, CX + 8); } else ctext(p && !p.xpNeeded() ? 'TOP LEVEL' : `+${r.amount} XP`, y, 2, UI.UI_INK);
  const need = p ? p.xpNeeded() : 0, k = need ? Math.min(1, p.xp / need) : 1;
  fillRound(CX - 110, y + 25, 220, 14, 7, UI.UI_TRACK); fillRound(CX - 110, y + 25, Math.max(14, 220 * k), 14, 7, r.gained ? '#ffc93c' : GOOD);
}
function learnedLine(r, y) { const s = `NEW: ${r.learned.join(', ')}`; ctext(s, y, Math.min(1.8, (1.8 * 290) / textW(s, 1.8)), '#7a5cf0'); }
const xpLine = (r, p) => (r.gained ? `+${r.amount} XP  LEVEL UP! Lv.${r.level}` : p && !p.xpNeeded() ? 'Top level' : `+${r.amount} XP`);
function renderBattleResult() {
  if (ui.bt.wild) return renderWildResult();
  const bt = ui.bt, cleared = bt.won && !bt.free && bt.stage === game.player.challengeStage - 1;
  if (bt.free) { fillRound(73, 168, 320, 110, 18, 'rgba(255,255,255,0.95)'); strokeRound(73, 168, 320, 110, 18, UI.UI_INK); ctext(bt.won ? 'YOU WIN!' : 'LOST...', 196, 3.2, bt.won ? UI.UI_BAR_OK : UI.UI_BAR_BAD); goOn(254); return; }
  const list = bt.reward.list;
  if (list.length > 1) return renderTeamResult(bt, list, cleared);
  const r = { ...list[0], money: bt.reward.money + bt.reward.first };
  fillRound(73, 118, 320, 200, 18, 'rgba(255,255,255,0.95)');
  strokeRound(73, 118, 320, 200, 18, UI.UI_INK);
  ctext(bt.won ? 'YOU WIN!' : 'LOST...', 134, 3.2, bt.won ? UI.UI_BAR_OK : UI.UI_BAR_BAD);
  if (cleared) { const s = bt.stage >= RULES.battle.stages ? 'ALL STAGES!' : `STAGE ${bt.stage}`, w = textW(s, 1.7); sign('check', CX - w / 2 - 12, 181, 9, GOOD); ctext(s, 174, 1.7, UI.UI_INK, CX + 6); }
  const p = petByUid(r.uid), y = cleared ? 204 : 190;
  drawGain(r, p, y);
  signRow([...(r.money ? [{ draw: coin, t: `+${r.money}`, c: '#b8860b' }] : []), { s: 'heart', t: `+${r.bond}` }, ...(r.joy ? [{ s: 'ball', t: `${r.joy > 0 ? '+' : ''}${r.joy}` }] : [])], y + 56);
  if (r.learned.length) learnedLine(r, y + 77); else signRow([{ s: 'bolt', t: `-${RULES.battle.cost.energy}`, c: GREY }, { s: 'berry', t: `-${RULES.battle.cost.fullness}`, c: GREY }], y + 82, 1.4, 8);
  goOn(307);
}

// several fought: a row for each, with its experience
function renderTeamResult(bt, list, cleared) {
  const h = 128 + list.length * 46, top = CY - h / 2, pay = bt.reward.money + bt.reward.first;
  fillRound(63, top, 340, h, 18, 'rgba(255,255,255,0.95)'); strokeRound(63, top, 340, h, 18, UI.UI_INK);
  ctext(bt.won ? 'YOU WIN!' : 'LOST...', top + 14, 3, bt.won ? UI.UI_BAR_OK : UI.UI_BAR_BAD);
  signRow([...(cleared ? [{ s: 'check', t: bt.stage >= RULES.battle.stages ? 'ALL STAGES!' : `STAGE ${bt.stage}`, c: GOOD }] : []), ...(pay ? [{ draw: coin, t: `+${pay}`, c: '#b8860b' }] : []), { s: 'bolt', t: `-${RULES.battle.cost.energy}`, c: GREY }], top + 62, 1.5, 9);
  list.forEach((r, i) => {
    const p = petByUid(r.uid), y = top + 80 + i * 46, need = p ? p.xpNeeded() : 0, k = need ? Math.min(1, p.xp / need) : 1; if (!p) return;
    faceIn(p.speciesId, p.shiny, 86, y, 0.85);
    const s = r.learned.length ? `NEW: ${r.learned.join(', ')}` : r.gained ? `LEVEL ${r.level}!` : need ? `+${r.amount} XP` : 'TOP LEVEL'; text(s, 134, y, Math.min(1.6, (1.6 * 240) / textW(s, 1.6)), r.learned.length ? '#7a5cf0' : r.gained ? GOOD : UI.UI_INK);
    fillRound(134, y + 20, 240, 13, 6, UI.UI_TRACK); fillRound(134, y + 20, Math.max(13, 240 * k), 13, 6, r.gained ? '#ffc93c' : GOOD);
  });
  goOn(top + h - 20);
}

// after a fight out there: what it brought and how much HP is left for the rest of the trip
function renderWildResult() {
  const bt = ui.bt, r = bt.reward, p = petByUid(bt.uid), name = p ? petName(p) : 'It';
  fillRound(73, 112, 320, 212, 18, 'rgba(255,255,255,0.95)');
  strokeRound(73, 112, 320, 212, 18, UI.UI_INK);
  ctext(bt.won ? 'YOU WIN!' : bt.fainted ? 'FAINTED' : 'LOST...', 126, 3.2, bt.won ? UI.UI_BAR_OK : UI.UI_BAR_BAD);
  const offer = wildOffer(bt), hp = [Math.max(0, (100 * bt.hp) / bt.maxHp)], y = 170;
  if (bt.fainted) ctext(`${name} goes home to rest`, y, 1.4, UI.UI_INK);
  drawGain(r, p, bt.fainted ? y + 24 : y);
  if (offer) {  // beaten: it may come along. No chance involved, only room.
    const room = game.canTake() ? 1 : 0;
    if (r.learned.length) ctext(`NEW: ${r.learned.join(', ')}`, 156, 1.25, '#7a5cf0');
    faceIn(offer.dex, false, 98, 218);
    ctext(room > 0 ? 'TAKE IT ALONG?' : 'NO ROOM', 220, 1.8, room > 0 ? UI.UI_INK : BAD, CX + 26);
    placeFor(CX + 26, 252);
    if (room > 0) yesButton(WIN_TAKE, 'CAPTURE'); else button(WIN_TAKE, 'NO ROOM', UI.UI_TRACK, 1.5, GREY);
    noButton(WIN_GO, 'NO');
    return;
  }
  const below = bt.fainted ? y + 84 : y + 56;
  signRow([...(r.money ? [{ draw: coin, t: `+${r.money}`, c: '#b8860b' }] : []), { s: 'heart', t: `+${r.bond}` }, ...(r.joy ? [{ s: 'ball', t: `${r.joy > 0 ? '+' : ''}${r.joy}` }] : []), { s: 'bolt', t: `-${RULES.battle.cost.energy}`, c: GREY }], below);
  if (r.learned.length) learnedLine(r, below + 17);
  else if (p && p.wantEvolveButton()) signRow([{ s: 'star', t: 'can evolve at home!', c: '#7a5cf0' }], below + 25, 1.4, 9);
  else if (!bt.fainted) { text('HP', CX - 112, below + 18, 1.6, UI.UI_INK); fillRound(CX - 82, below + 18, 192, 15, 7, UI.UI_TRACK); fillRound(CX - 82, below + 18, Math.max(15, 1.92 * hp[0]), 15, 7, hp[0] > 50 ? UI.UI_BAR_OK : hp[0] > 25 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD); }
  goOn(306);
}
// places for Pokemon: filled ones are taken
function homes(have, max, cx, y) { for (let i = 0; i < Math.max(have, max); i++) { const x = cx + (i - (Math.max(have, max) - 1) / 2) * 24; if (i < have) fillCircle(x, y, 8, UI.UI_BAR_OK); else strokeCircle(x, y, 7, GREY, 2); } }
// ... or that it goes to the PC, when the team is full
function placeFor(cx, y) {
  if (game.roomLeft() > 0 || !game.canTake()) { homes(game.ownedCount(), RULES.maxOwned, cx, y); return; }
  toPc(cx, y);
}
function toPc(cx, y, s = 'GOES TO THE PC') { const w = textW(s, 1.4); fillRound(cx - w / 2 - 22, y - 12, w + 44, 25, 12, '#5b7fb8'); drawPcSign(cx - w / 2 - 6, y, 9); ctext(s, y - 6, 1.4, '#fff', cx + 10); }
const WIN_TAKE = { x: 89, y: 270, w: 146, h: 44 }, WIN_GO = { x: 243, y: 270, w: 134, h: 44 };
// the beaten wild Pokemon of this fight, while the player hasn't decided about it
const wildOffer = (bt) => { const t = game.world.trip; return bt.won && t && t.offer && t.offer.id === bt.wildId ? t.offer : null; };

// ---- the capture (DESIGN.md §8c; joinfx.js): CAPTURE was tapped and the Pokemon is ALREADY
// in the pasture and saved. What follows only shows it: the battle is over (no bars), a ball
// flies, a flash, a white silhouette is drawn into it, it lands, shakes three times, clicks,
// stars, a jingle, the companion celebrates, then its portrait. A tap hurries it along.
function startCapture(id) {
  const t = game.world.trip, p = game.tripPet(), area = t ? t.area : '';
  const r = game.recruit(id);  // applied and written now: nothing below can undo or repeat it
  if (r.error) { toast(r.error); sfx('deny'); return false; }
  const bt = ui.bt && ui.bt.wild ? ui.bt : { wild: true, phase: 'end', area, uid: p ? p.uid : 0 };
  bt.cap = { scene: new Scene(CAPTURE, millis()), dex: r.pet.speciesId, lv: r.pet.lv, uid: r.pet.uid, pc: r.pc };
  ui.bt = bt; ui.enc = null; ui.screen = 'battle';
  getMon(r.pet.speciesId, false, 'b'); getFace(r.pet.speciesId, false);
  return true;
}
// a sprite as a white silhouette (the sprite code has black ones): tinted once per frame
const whiteOf = new WeakMap();
function drawWhite(m, act, cx, groundY, s, mirror) {
  const a = m && (m.acts[act] || m.acts[PMD_IDLE]);
  if (!a) return;
  const fr = a.frames[a.frames.length - 1];
  let c = whiteOf.get(fr);
  if (!c) {
    const src = fr.sil; c = document.createElement('canvas'); c.width = a.w; c.height = a.h;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0, a.w, a.h); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, a.w, a.h);
    whiteOf.set(fr, c);
  }
  const sc = pmdScale(m, s);
  g.save(); g.translate(cx, 0); if (mirror) g.scale(-1, 1);
  g.drawImage(c, Math.round((-a.w * sc) / 2), Math.round(groundY - (a.base || a.h) * sc), a.w * sc, a.h * sc);
  g.restore();
}
function sparkle(x, y, r, col) {  // a four-pointed star
  g.beginPath();
  for (let i = 0; i < 8; i++) { const an = (i * Math.PI) / 4 - Math.PI / 2, q = i % 2 ? r * 0.32 : r; g.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q); }
  g.closePath(); g.fillStyle = col; g.fill();
}
const CAP_SFX = { throw: 'cap_throw', flash: 'cap_pop', land: 'cap_land', shake1: 'cap_shake', shake2: 'cap_shake', shake3: 'cap_shake', click: 'cap_click', jingle: 'cap_jingle' };
function renderCapture(now) {
  const bt = ui.bt, c = bt.cap, s = c.scene, M = CAPTURE;
  const p = petByUid(bt.uid), mMe = p && getMon(p.speciesId, p.shiny, 'b'), mFoe = getMon(c.dex, false, 'b');
  // like the fight's clock, it waits for both sprites (at most 3 s: offline it goes on without them)
  if ((!mFoe || (p && !mMe)) && !c.waited) { const dt = Math.min(100, now - (c.last || now)); c.held = (c.held || 0) + dt; s.t0 += dt; if (c.held > 3000) c.waited = true; }
  c.last = now;
  const t = s.at(now);
  for (const k of s.cues(now)) if (CAP_SFX[k]) sfx(CAP_SFX[k]);
  g.drawImage(areaCanvas(bt.area), 0, 0);
  // the place darkens a little around the beaten Pokemon
  const dk = s.part(now, 0, 350), fy = BT_FOE.y - 40, grd = g.createRadialGradient(BT_FOE.x, fy, 40, BT_FOE.x, fy, 320);
  grd.addColorStop(0, `rgba(20,20,40,${0.12 * dk})`); grd.addColorStop(1, `rgba(10,10,30,${0.58 * dk})`);
  g.fillStyle = grd; g.fillRect(0, 0, W, W);
  fillEllipse(BT_FOE.x, BT_FOE.y, 46 * (1 - s.part(now, 'flash', 'pulled') * 0.6), 12, 'rgba(0,0,0,0.25)');
  fillEllipse(BT_ME.x, BT_ME.y, 52, 14, 'rgba(0,0,0,0.25)');
  const idleH = (m) => (m && m.acts[PMD_IDLE] ? (m.acts[PMD_IDLE].base || m.acts[PMD_IDLE].h) * pmdScale(m, 3) : 60);
  const hover = { x: BT_FOE.x, y: BT_FOE.y - idleH(mFoe) * 0.55 - 14 }, ground = BT_FOE.y - 12;
  // the beaten one: as the fight left it, then a white silhouette drawn into the ball
  const down = mFoe && t < M.pulled ? hands.get((bt.shown ||= [{}, {}])[1], c.dex, false, 'fight.faint', now, { dir: 6, end: true }) : null;
  const drawDown = (tint) => !!down && drawNative(g, down.set, down.anim, down.dir, down.frame, BT_FOE.x, BT_FOE.y, pmdScale(mFoe, 3), { tint });
  if (mFoe && t < M.flash) { if (!drawDown()) {
    g.save(); g.translate(BT_FOE.x, 0); if (mFoe.facing === 'right') g.scale(-1, 1);
    drawPmd(g, mFoe, mFoe.has(PMD_FAINT) ? PMD_FAINT : mFoe.has(PMD_HURT) ? PMD_HURT : PMD_IDLE, 0, BT_FOE.y, 9999, false, false, 3);
    g.restore();
  } } else if (mFoe && t < M.pulled) {
    const k = s.part(now, 'flash', 'pulled'), e = k * k, cy = BT_FOE.y - idleH(mFoe) / 2;
    g.save();
    g.translate(BT_FOE.x + (hover.x - BT_FOE.x) * e, cy + (hover.y - cy) * e); g.scale(1 - e * 0.92, 1 - e * 0.92); g.translate(-BT_FOE.x, -cy);
    g.globalAlpha = 1 - Math.max(0, k - 0.8) * 5;
    if (!drawDown('#ffffff')) drawWhite(mFoe, mFoe.has(PMD_FAINT) ? PMD_FAINT : mFoe.has(PMD_HURT) ? PMD_HURT : PMD_IDLE, BT_FOE.x, BT_FOE.y, 3, mFoe.facing === 'right');
    g.restore();
  }
  // the companion: watches, then celebrates in its own way (motion.js)
  if (mMe) {
    const pr = t >= M.jingle ? present(p.speciesId, mMe, 'celebrate', t - M.jingle, { now, way: 'down' }) : { act: PMD_IDLE, t: now, loop: true };
    const h = hands.get(c, p.speciesId, p.shiny, t >= M.jingle ? 'trip.capture' : 'idle', now, { dir: 2 });
    if (!h || !drawNative(g, h.set, h.anim, h.dir, h.frame, BT_ME.x, BT_ME.y, pmdScale(mMe, 3))) drawPmd(g, mMe, mMe.has(pr.act) ? pr.act : PMD_IDLE, BT_ME.x + (pr.dx || 0), BT_ME.y, pr.t || 0, !!pr.loop, false, 3, pr.frame !== undefined || pr.lift !== undefined ? pr : undefined);
  }
  // the ball
  if (t >= M.throw) {
    let bx, by, ang = 0;
    const from = { x: BT_ME.x + 26, y: BT_ME.y - idleH(mMe) * 0.7 };
    if (t < M.flash) {
      const q = s.part(now, 'throw', 'flash');
      bx = from.x + (hover.x - from.x) * q; by = from.y + (hover.y - from.y) * q - 120 * Math.sin(q * Math.PI); ang = q * Math.PI * 5;
    } else if (t < M.pulled) { bx = hover.x; by = hover.y + Math.sin((t - M.flash) / 60) * 1.5; }
    else if (t < M.land) { const q = s.part(now, 'pulled', 'land'); bx = hover.x; by = hover.y + (ground - hover.y) * q * q; }
    else {
      bx = hover.x; by = ground;
      const b = t - M.land; if (b < 260) by -= 9 * Math.sin((b / 260) * Math.PI);
      for (const m of [M.shake1, M.shake2, M.shake3]) if (t >= m && t < m + SHAKE_MS) { const k = (t - m) / SHAKE_MS; ang = 0.42 * Math.sin(k * Math.PI * 2) * (1 - k * 0.3); bx += 2 * Math.sin(k * Math.PI * 2); }
    }
    if (t >= M.land) fillEllipse(bx, ground + 12, 11, 3.5, 'rgba(0,0,0,0.3)');
    g.save(); g.translate(bx, by + 12); g.rotate(ang); drawBall(0, -12, 0, 2, t >= M.click ? 1 : 0); g.restore();
    // the flash where it opened
    if (t >= M.flash && t < M.flash + 320) { const k = (t - M.flash) / 320; g.globalAlpha = 1 - k; fillCircle(hover.x, hover.y, 14 + 70 * k, '#fff'); g.globalAlpha = 1; }
    // caught: stars burst from it
    if (t >= M.click && t < M.click + 900) {
      const k = (t - M.click) / 900;
      for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + (i - 2) * 0.55, d = 14 + 46 * k; g.globalAlpha = 1 - k * k; sparkle(bx + Math.cos(an) * d, by - 4 + Math.sin(an) * d, 7 - 3 * k, i % 2 ? '#fff' : '#ffd84a'); }
      g.globalAlpha = 1;
    }
  }
  if (t >= M.card) captureCard(c, s.part(now, M.card, M.card + 180));
}
// what happened, as facts: who, its level, where it went, room left
function captureCard(c, k) {
  const pet = petByUid(c.uid), name = DEX[c.dex].name;
  g.globalAlpha = k;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.35)');
  fillRound(73, 120, 320, 226, 18, 'rgba(255,255,255,0.97)'); strokeRound(73, 120, 320, 226, 18, UI.UI_INK);
  cardFace(c.dex, 'joined', CX - 40, 134);
  ctext('CAPTURED!', 226, 2.2, '#3f8a5a');
  const head = `${name} Lv.${c.lv} joined you`;
  ctext(head, 256, Math.min(1.5, (1.5 * 290) / textW(head, 1.5)), UI.UI_INK);
  if (c.pc) toPc(CX, 288, 'IT IS IN THE PC'); else homes(game.ownedCount(), RULES.maxOwned, CX, 288);
  if (pet && pet.needsType()) ctext('Choose its type next', 305, 1.2, '#7a5cf0');
  goOn(330);
  g.globalAlpha = 1;
}

// Before the fight: both sides, how every attack works on the other, energy. The numbers
// come from the functions the fight itself uses (battle.js matchup).
const BT_FIGHT = { x: 214, y: 366, w: 150, h: 42 }, BT_SWAP = { x: 102, y: 366, w: 100, h: 42 };
const ON_ME = { super: 'weak', neutral: 'neutral', weak: 'super', immune: 'super' };  // colors of what hits the player
function effectMark(kind, mult, x, y, onMe = false) {  // "SUPER x1.25": green is good for the player
  const e = EFFECT[kind];
  fillRound(x, y, 92, 18, 9, onMe ? EFFECT[ON_ME[kind]].col : e.col);
  text(`${e.label} x${mult}`, x + (92 - textW(`${e.label} x${mult}`, 1.15)) / 2, y + 4, 1.15, '#fff');
}
// who comes along: chosen on the TEAM screen, else the companion and whoever is ready
const teamList = () => [game.companion, ...game.pasture].filter((p) => p && !p.isEgg() && !p.away);
function teamOf(bt) {
  return pickTeam(game.pets, game.companion, bt.ids, ui.teamSize, typeLater);
}
const typeLater = new Set();  // LATER was the answer to choosing a type: not asked again for a team until the app is closed
// the chosen team, in order; kept until the app is closed. Taking somebody out makes it smaller (`size`), only a new order doesn't
function setTeam(ids, size = ui.teamSize) { ui.bt.ids = ui.teamIds = ids; ui.teamSize = size; }
// one tap puts somebody first; the others keep their order
function leadWith(p) { setTeam([p.uid, ...teamOf(ui.bt).map((q) => q.uid).filter((u) => u !== p.uid)].slice(0, RULES.battle.team)); sfx('play'); }
// the team's faces on the screen before a fight: the first one has a gold frame
const teamFace = (i, n) => ({ x: 146 - n * 22 + i * 44, y: 325, w: 32, h: 32 });
let foesKept = { k: '' };
const teamLevel = (team) => (team.length ? Math.round(team.reduce((n, p) => n + p.level(), 0) / team.length) : 0);
function foesOf(stage, size, lv = 0) {
  const pl = game.player, k = v2() ? `v2/${stage}/${size}/${lv}/${pl.challengeStage}/${pl.journey.cups}` : `${stage}/${size}`;
  if (foesKept.k !== k) foesKept = { k, team: v2() ? trainerTeam(stage, size, pl, lv) : wildTeam(stage, size) }; return foesKept.team;
}
const asFighter = (p) => ({ ...fighterFromPet(p), uid: p.uid });
// a team of one's own; with Combat V2 also who is whose friend
function asTeam(pets) {
  const fs = pets.map(asFighter); if (!v2()) return fs;
  for (const f of fs) { const q = friendIn(game.pals, f.uid, fs.map((x) => x.uid)), p = q && petByUid(q.uid); if (p) f.friend = { uid: q.uid, best: q.best, dex: p.speciesId, shiny: p.shiny }; }
  return fs;
}
function renderBattlePick(now) {
  const bt = ui.bt;
  if (bt.swap) return renderTeam();
  if (bt.map) return V2.drawJourney(game.player);
  const b = RULES.battle, team = teamOf(bt), p = team[0], trainer = v2() ? trainerAt(bt.stage, game.player, teamLevel(team)) : null, foes = foesOf(bt.stage, Math.max(1, team.length), teamLevel(team)), foe = foes[0], boss = foes[foes.length - 1].stage.boss;
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const best = Math.min(game.player.challengeStage, b.stages), cleared = bt.stage < game.player.challengeStage;
  const stageHead = () => {
    const s = trainer ? (trainer.kind === 'cup' ? (trainer.again ? 'TITLE DEFENCE' : 'FINAL') : trainer.again ? `${bt.stage} REMATCH` : `${bt.stage} ${V2.KIND[trainer.kind][0]}`.trim().replace(/^(\d+)$/, 'STAGE $1')) : `STAGE ${bt.stage}${boss ? ' BOSS' : ''}`, w = textW(s, 2) + (cleared ? 62 : 34);
    fillRound(CX - w / 2, 18, w, 34, 17, 'rgba(255,255,255,0.94)'); ctext(s, 26, 2, boss ? '#c2701a' : UI.UI_INK, CX - (cleared ? 12 : 0)); if (cleared) sign('check', CX + w / 2 - 20, 35, 9, GOOD);
    for (const [on, x, k] of [[bt.stage > 1, 122, -1], [bt.stage < best, 344, 1]]) if (on) { fillCircle(x, 42, 17, 'rgba(255,255,255,0.94)'); fillTri(x + k * 9, 42, x - k * 5, 33, x - k * 5, 51, UI.UI_INK); }
  };
  stageHead();
  if (!p) { ctext('No companion to fight', 200, 1.7, UI.UI_INK); return; }
  const why = whyCantFight(p, true), me = fighterFromPet(p), ask = team.find((q) => q.needsType());  // ask: its type comes first
  drawMatch(p, me, foe, sceneCanvas(currentScene()), team.length > 1 && !why && !ask ? teamEase(team, foes, bt.stage) : undefined, ask);
  if (!ui.vsMore) { stageHead(); if (team.length > 1) { team.forEach((q, i) => { const r = teamFace(i, team.length); faceIn(q.speciesId, q.shiny, r.x, r.y, 0.8); faceMark(q, r.x + r.w - 2, r.y + 2); if (!i) strokeRound(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 9, '#ffc93c', 4); }); teamDots(newTeam(foes), 326, 343); } if (trainer) V2.drawTrainer(trainer); }
  const status = why === 'Resting' ? `Rest ${Math.ceil(cooldownLeftS(p) / 60)}m` : why;
  if (ui.vsMore) ctext(`ENERGY ${p.energy}   a fight uses ${b.cost.energy}`, 336, 1.35, p.energy < b.minEnergy ? UI.UI_BAR_BAD : UI.UI_INK);
  button(BT_SWAP, 'TEAM', '#6f7cb8');
  if (ask) button(BT_FIGHT, 'CHOOSE TYPE', UI.UI_BAR_WARN, 1.6, UI.UI_INK);
  else button(BT_FIGHT, status ? status.toUpperCase() : 'FIGHT!', status ? UI.UI_TRACK : UI.UI_BAR_OK, status ? 1.5 : 2.1, status ? GREY : '#fff');
  backSign(431);
}
// both fighters and how each one's attacks work on the other: the ladder and wild fights
// first the simple view: who, and how it will probably go. "..." shows every attack and number
const VS_MORE = { x: 356, y: 270, w: 50, h: 50 };
const odds = new Map();  // how a fight will probably go: a few tries of the real thing (battle.js), worked out once per matchup
function easeOf(me, foe) {
  const k = [me.name, me.level, me.type, me.hp, me.atk, me.def, me.spa, me.spd, me.spe, foe.dex, foe.level, foe.hp, ...(v2() ? [me.nature, foe.nature, ...me.moves.map((m) => m.id), ...foe.moves.map((m) => m.id)] : [])].join();
  if (!odds.has(k)) {
    if (odds.size > 60) odds.clear();
    let won = 0; for (let i = 0; i < 16; i++) if (simulate(me, foe).winner === 0) won++;
    odds.set(k, won >= 12 ? 'easy' : won >= 6 ? 'fair' : 'hard');
  }
  return odds.get(k);
}
// the same for teams, sending by type. A few battles a frame, so a slow device doesn't stop: null until it is known
let teamOdds = { k: '' };
function teamEase(pets, foes, stage) {
  const mine = asTeam(pets), k = [stage, ...(v2() ? [foesKept.k, RULES.battle.effect.super, ...mine.flatMap((f) => [f.nature, f.friend ? f.friend.best : '', ...f.moves.map((m) => m.id)])] : []), ...mine.flatMap((f) => [f.uid, f.level, f.type, f.hp, Math.round(f.atk), Math.round(f.def), Math.round(f.spa), Math.round(f.spd), Math.round(f.spe)])].join();
  if (teamOdds.k !== k) teamOdds = { k, n: 0, won: 0 };
  if (teamOdds.n < 16) { teamOdds.n++; teamOdds.won += teamBattle(mine, foes, { first: 0 }).winner === 0; }
  return teamOdds.n < 16 ? null : teamOdds.won >= 12 ? 'easy' : teamOdds.won >= 6 ? 'fair' : 'hard';
}
const standing = [{}, {}];
function drawMatch(p, me, foe, bg, ease, ask = p.ctype ? null : p) {
  if (ui.vsMore) return drawVersus(p, me, foe);
  const now = millis(), GROUND = 218;
  g.drawImage(bg, 0, 0, W, W); fillRect(0, 0, W, W, 'rgba(20,20,40,0.18)');
  const side = (f, dex, shiny, cx, who) => {
    const m = getMon(dex, shiny, 'b'), idle = m && m.acts[PMD_IDLE];
    fillEllipse(cx, GROUND, 52, 13, 'rgba(0,0,0,0.28)');
    if (!m) ctext('...', GROUND - 50, 2, '#fff', cx);
    else {  // the sprites of the fight, whole pixels, looking at each other
      let z = pmdScale(m, 3); while (z > 2 && idle.w * z > 200) z--;
      const h = hands.get(standing[who], dex, shiny, 'idle', now, { dir: ui.angled ? (who ? 7 : 1) : who ? 6 : 2 });
      if ((!h || !drawNative(g, h.set, h.anim, h.dir, h.frame, cx, GROUND, z)) && !(ui.angled && drawAngled({ dex, shiny }, PMD_IDLE, who ? 7 : 1, now, true, cx, GROUND, z, {}))) {
        g.save(); if (who && m.facing === 'right') { g.translate(cx, 0); g.scale(-1, 1); drawPmd(g, m, PMD_IDLE, 0, GROUND, now, true, false, z); } else drawPmd(g, m, PMD_IDLE, cx, GROUND, now, true, false, z); g.restore();
      }
    }
    const label = f.name.slice(0, 11), n = Math.min(1.7, (1.7 * 118) / textW(label, 1.7)), w = textW(label, n) + 44;
    fillRound(cx - w / 2, 234, w, 26, 13, 'rgba(255,255,255,0.94)');
    if (f.type) typeIcon(f.type, cx - w / 2 + 14, 247, 9);
    text(label, cx - w / 2 + 30, 247 - 4.25 * n, n, UI.UI_INK);
  };
  side(me, p.speciesId, p.shiny, 140, 0); side(foe, foe.dex, false, 326, 1);
  if (ask) { const s = ask === p ? 'CHOOSE ITS TYPE FIRST' : `${petName(ask).slice(0, 11).toUpperCase()} NEEDS A TYPE`; fillRound(83, 276, 300, 44, 22, 'rgba(255,255,255,0.94)'); ctext(s, 291, Math.min(1.6, (1.6 * 270) / textW(s, 1.6)), UI.UI_INK); return; }
  if (ease === null) { fillRound(CX - 127, 270, 230, 50, 25, 'rgba(255,255,255,0.94)'); ctext('...', 284, 2.4, GREY, CX - 12); } else easeSign(ease || easeOf(me, foe), CX - 12, 270, 230, 50, 2.4);
  const b = VS_MORE; fillCircle(b.x + 25, b.y + 25, 20, '#f2efe1'); sign('dots', b.x + 25, b.y + 25, 13, UI.UI_INK);
}
// on a face of the team: asleep (it wakes up for the fight), or its type is still to be chosen
function faceMark(p, x, y) {
  if (!p.sleeping && !p.needsType()) return;
  fillCircle(x, y, 9, p.sleeping ? '#dfe4fb' : UI.UI_BAR_WARN); if (p.sleeping) sign('moon', x, y, 7); else ctext('?', y - 6, 1.4, UI.UI_INK, x);
}
// a framed portrait; a thumbnail while there is none
function faceIn(dex, shiny, x, y, s = 1) {
  const lk = resolveFace(dex, shiny, 'Normal'), d = 40 * s;
  fillRound(x - 3, y - 3, d + 6, d + 6, 8, '#fff'); strokeRound(x - 3, y - 3, d + 6, d + 6, 8, UI.UI_INK, 1.6);
  if (getFace(dex, shiny) && lk.face && drawFace(dex, shiny, lk.face, x, y, s)) return;
  const t = thumbs.get(dex); if (t) drawThumb(t, x, y, s, false, d);
}
// the simple view and the numbers change places. True if the tap was for that
function matchTap(p, x, y) {
  if (ui.vsMore ? y > 166 && y < 352 : p.ctype && inBox({ x: VS_MORE.x - 6, y: VS_MORE.y - 6, w: 62, h: 62 }, x, y)) { ui.vsMore = !ui.vsMore; sfx('tap'); return true; }
  return false;
}
function drawVersus(p, me, foe) {
  const m = matchup(me, foe);
  const side = (f, dex, cx, type) => {
    faceIn(dex, f === me && p.shiny, cx - 30, 58, 1.5);
    const label = `${f.name.slice(0, 11)} Lv.${f.level}`;
    ctext(label, 128, Math.min(1.35, (1.35 * 148) / textW(label, 1.35)), UI.UI_INK, cx);
    if (type) typeChip(type, cx - 44, 143, 88, 19);
    else { fillRound(cx - 44, 143, 88, 19, 9, UI.UI_BAR_BAD); ctext('NO TYPE YET', 148, 1.15, '#fff', cx); }
  };
  side(me, p.speciesId, 152, p.ctype);
  side(foe, foe.dex, 314, foe.type);
  ctext('VS', 88, 2, GREY);
  const row = (o, y, locked, onMe) => {
    typeIcon(o.move.type, 88, y + 9, 9);
    text(o.move.name, 102, y + 3, 1.35, locked ? GREY : UI.UI_INK);
    if (o.move.kind === 'charged') text('CHARGED', 222, y + 4, 1.1, '#7a5cf0');
    if (o.move.job) { V2.mark(o.move.role, 332, y + 9, 9); return; }
    if (locked) text(`at Lv.${o.level}`, 304, y + 4, 1.2, GREY); else effectMark(o.kind, o.mult, 286, y, onMe);
  };
  ctext('YOUR ATTACKS', 170, 1.2, GREY);
  (v2() ? me.moves.map(() => null) : moveSlots(p.speciesId)).forEach((s, i) => row(m.mine[i] || s, 183 + i * 21, !m.mine[i]));
  if (p.ctype) {
    ctext('ITS ATTACKS ON YOU', 250, 1.2, GREY);
    m.theirs.forEach((o, i) => row(o, 263 + i * 21, false, true));
  } else { ctext('Two types to choose from. Pick one', 268, 1.4, UI.UI_INK); ctext('before its first fight.', 286, 1.4, UI.UI_INK); }
}
// who comes along and in which order: a tap puts somebody in or takes it out. The companion stays the companion
const teamRow = (i, n) => { const step = n > 4 ? 48 : 60; return { x: 83, y: (n > 4 ? 88 : 96) + i * step, w: 300, h: step - (n > 4 ? 4 : 10) }; };
const leadBtn = (r) => ({ x: r.x + 146, y: r.y + r.h / 2 - 3, w: 98, h: 26 });
function renderTeam() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('YOUR TEAM', 32, 2.4, UI.UI_INK); ctext(`up to ${RULES.battle.team}`, 64, 1.4, GREY);
  const list = teamList(), team = teamOf(ui.bt);
  list.forEach((p, i) => {
    const r = teamRow(i, list.length), at = team.indexOf(p), why = whyCantFight(p, true), y = r.y + r.h / 2;
    fillRound(r.x, r.y, r.w, r.h, 14, '#fff'); strokeRound(r.x, r.y, r.w, r.h, 14, at >= 0 ? GOOD : UI.UI_TRACK, at >= 0 ? 3 : 1.5);
    faceIn(p.speciesId, p.shiny, r.x + 8, y - 20); faceMark(p, r.x + 47, y - 17);
    text(`${petName(p).slice(0, 11)} Lv.${p.level()}`, r.x + 60, y - 17, 1.45, UI.UI_INK);
    if (p.ctype) typeChip(p.ctype, r.x + 60, y + 1); else text('pick a type', r.x + 60, y + 4, 1.2, UI.UI_BAR_BAD);
    if (why && p.ctype) text(why, r.x + 146, y + 4, 1.2, UI.UI_BAR_BAD);
    if (at >= 0 && team.length > 1) { const b = leadBtn(r); fillRound(b.x, b.y, b.w, b.h, 13, at ? '#ece6d6' : '#ffc93c'); ctext(at ? 'GO FIRST' : 'FIRST', b.y + 8, 1.25, UI.UI_INK, b.x + b.w / 2); }
    if (at >= 0) { fillCircle(r.x + 272, y, 17, GOOD); ctext(`${at + 1}`, y - 8, 1.9, '#fff', r.x + 272); } else strokeCircle(r.x + 272, y, 16, UI.UI_TRACK, 3);
  });
  backSign(424);
}
function teamTap(x, y) {
  const bt = ui.bt, list = teamList(), p = list.find((_, i) => inBox(teamRow(i, list.length), x, y)), ids = teamOf(bt).map((q) => q.uid);
  if (!p) { bt.swap = false; sfx('tap'); return; }
  const why = whyCantFight(p, true);
  if (p.needsType()) openType(p);
  else if (why) { toast(why); sfx('deny'); }
  else if (ids.length > 1 && ids.includes(p.uid) && inBox(leadBtn(teamRow(list.indexOf(p), list.length)), x, y)) { if (ids[0] !== p.uid) leadWith(p); }
  else if (!ids.includes(p.uid)) { if (ids.length >= RULES.battle.team) { toast(`Only ${RULES.battle.team} can come`); sfx('deny'); return; } setTeam([...ids, p.uid], ids.length + 1); sfx('play'); }
  else if (ids.length > 1) { setTeam(ids.filter((u) => u !== p.uid), ids.length - 1); sfx('tap'); }
  else { toast('Somebody has to fight'); sfx('deny'); }
}

// ---------------------------------------------------------------- type chooser
// For species with two types: each pet fights with one of them, chosen once (DESIGN.md §5i).
const TYPE_BTN = [{ x: 74, y: 92, w: 106, h: 46 }, { x: 286, y: 92, w: 106, h: 46 }], TYPE_OK = { x: 133, y: 352, w: 200, h: 42 }, TYPE_LATER = { x: 173, y: 400, w: 120, h: 30 };
const TYPE_YES = { x: 104, y: 240, w: 124, h: 50 }, TYPE_NO = { x: 238, y: 240, w: 124, h: 50 };
function openType(p) { p.askType = false; ui.type = { uid: p.uid, pick: 0, sure: false, back: ui.screen }; ui.screen = 'type'; }
function closeType() { ui.screen = ui.type.back; ui.type = null; }
function renderType() {
  const p = anyPet(ui.type.uid);
  if (!p || !p.needsType()) { closeType(); return; }
  const types = p.typeChoices(), sel = types[ui.type.pick], d = defends(sel), t = thumbs.get(p.speciesId);
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('CHOOSE ITS TYPE', 30, 2.1, UI.UI_INK);
  const who = p.nick ? `${p.nick} (${DEX[p.speciesId].name})` : DEX[p.speciesId].name;
  ctext(who, 56, Math.min(1.6, (1.6 * 280) / textW(who, 1.6)), DEX[p.speciesId].accent);
  if (t) drawThumb(t, CX - 40, 74, 2, false);
  types.forEach((ty, i) => {
    const b = TYPE_BTN[i], on = i === ui.type.pick;
    g.globalAlpha = on ? 1 : 0.55;
    typeChip(ty, b.x, b.y + 6, b.w, 34);
    g.globalAlpha = 1;
    if (on) outline({ x: b.x, y: b.y + 6, w: b.w, h: 34 });
  });
  let y = chipRows('WEAK TO', d.weak, 164, EFFECT.weak.col);
  y = chipRows('RESISTS', d.resists, y, EFFECT.super.col);
  if (d.strong.length) chipRows('STRONGLY RESISTS', d.strong, y, EFFECT.super.col);
  button(TYPE_OK, `CHOOSE ${sel.toUpperCase()}`, TYPE_COL[sel], 1.8);
  ctext('later', TYPE_LATER.y + 8, 1.5, GREY);
  if (!ui.type.sure) return;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)');
  fillRound(84, 146, 298, 166, 18, '#fff'); strokeRound(84, 146, 298, 166, 18, UI.UI_INK);
  ctext(petName(p), 160, 1.7, UI.UI_INK);
  ctext(`fights as ${sel.toUpperCase()}?`, 182, 1.9, TYPE_COL[sel]);
  ctext('This can not be changed for now.', 212, 1.3, GREY);
  yesButton(TYPE_YES); noButton(TYPE_NO);
}
function typeTap(x, y) {
  const s = ui.type, p = anyPet(s.uid), types = p ? p.typeChoices() : [];
  if (s.sure) {
    if (inBox(TYPE_YES, x, y)) { p.chooseType(types[s.pick]); sfx('medal'); toast(`${petName(p)} is a ${types[s.pick].toUpperCase()} type!`); closeType(); } else if (inBox(TYPE_NO, x, y)) s.sure = false;
    return;
  }
  const i = TYPE_BTN.findIndex((b) => inBox(b, x, y));
  if (i >= 0) { s.pick = i; sfx('tap'); } else if (inBox(TYPE_OK, x, y)) { s.sure = true; sfx('tap'); } else if (inBox(TYPE_LATER, x, y)) { typeLater.add(p.uid); closeType(); }
}
// right after hatching or evolving, once things are quiet
function offerType() {
  if (ui.screen !== ui.home || joining() || ui.train || ui.bath || ui.cafe || ui.choiceKind || ui.confirmUntil || touch || game.player.news || game.starterPet() || game.activeCeremony() || game.pets.some((p) => p.evolving())) return;
  const p = game.pets.find((q) => q.askType);
  if (!p) return;
  if (p.needsType()) { closeCare(); openType(p); } else p.askType = false;
}

function battleTap(x, y) {
  const bt = ui.bt;
  if (!bt) { goHome(); return; }
  if (bt.phase === 'pick') {
    if (bt.map) { const n = V2.journeyTap(game.player, x, y); if (n < 0) { toast('Not there yet'); sfx('deny'); return; } if (n) bt.stage = n; bt.map = false; sfx('tap'); return; }
    if (v2() && !bt.swap && !ui.vsMore && inBox(V2.MAP_BTN, x, y)) { bt.map = true; sfx('tap'); return; }
    if (bt.swap) {
      teamTap(x, y); return;
    }
    if (y >= 20 && y <= 62) {
      if (x < 160 && bt.stage > 1) { bt.stage--; sfx('tap'); return; }
      if (x > 306 && bt.stage < Math.min(game.player.challengeStage, RULES.battle.stages)) { bt.stage++; sfx('tap'); return; }
    }
    if (inBox(BT_SWAP, x, y)) { bt.swap = true; sfx('tap'); return; }
    const team = teamOf(bt), p = team[0], face = ui.vsMore || team.length < 2 ? -1 : team.findIndex((_, i) => { const r = teamFace(i, team.length); return inBox({ x: r.x - 6, y: r.y - 5, w: 44, h: 45 }, x, y); });
    if (face >= 0) { if (face) leadWith(team[face]); return; }
    if (p && (ui.vsMore || !team.some((q) => q.needsType())) && matchTap(p, x, y)) return;
    if (p && inBox(BT_FIGHT, x, y)) {
      const why = whyCantFight(p, true), ask = team.find((q) => q.needsType());
      if (ask) openType(ask);
      else if (why) { toast(why === 'Resting' ? `Resting: ${Math.ceil(cooldownLeftS(p) / 60)} min` : why); sfx('deny'); }
      else startBattle(asTeam(team), foesOf(bt.stage, team.length, teamLevel(team)), { stage: bt.stage, ids: bt.ids, ...(v2() ? { trainer: trainerAt(bt.stage, game.player, teamLevel(team)) } : {}) });
      return;
    }
    if (y > 411) { goHome(); ui.bt = null; }
    return;
  }
  if (bt.phase === 'choose') { chooseTap(x, y); return; }
  if (bt.cap) {  // the capture is shown: a tap hurries it along; on its card, back to the area
    if (captureTap(bt.cap.scene, millis())) return;
    ui.bt = null;
    if (game.world.trip) ui.screen = 'trip'; else goTo('world');
    return;
  }
  if (bt.wild && bt.phase === 'end' && bt.clock - bt.endAt > OUTRO_MS) {  // back to the area, or home if it fainted
    const offer = wildOffer(bt);
    if (offer) {  // CAPTURE or CONTINUE: one of the two has to be tapped
      if (inBox(WIN_TAKE, x, y)) { startCapture(offer.id); return; } else if (inBox(WIN_GO, x, y)) { game.declineOffer(); sfx('tap'); } else return;
    }
    ui.bt = null;
    if (game.world.trip) ui.screen = 'trip'; else goTo('world');
    return;
  }
  if (bt.phase === 'end' && bt.final && bt.clock - bt.endAt > OUTRO_MS) {  // result shown: back to the ladder
    if (prizeOf(bt)) { if (millis() - (bt.prizeAt || Infinity) > 700) { bt.prizeSeen = true; sfx('tap'); } return; }
    if (bt.free) { ui.bt = null; goHome(); return; }
    const all = teamPets(bt), sec = (millis() - ui.actT0) / 1000; for (const p of all.slice(1)) p.track('battles', sec, ui.actTaps);
    endEffort(all[0], 'battles'); ui.cheer = bt.uid;
    ui.bt = { phase: 'pick', ids: bt.ids, stage: Math.min(game.player.challengeStage, RULES.battle.stages) };
    return;
  }
  bt.fast = !bt.fast;
}

// ---------------------------------------------------------------- explore: choose where to go
// The areas found so far, with the level of the wild Pokemon there, and the companion who
// will go. Any area that was found is a place to start from.
const areaRow = (i) => ({ x: 83, y: 92 + i * 62, w: 300, h: 54 });
const EXPLORE_WHO = { x: 113, y: 290, w: 240, h: 44 };
const title = (s) => s.toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase());
function renderExplore() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const dest = DESTINATIONS.forest, p = game.companion, found = game.world.areas;
  ctext('EXPLORE', 30, 2.4, UI.UI_INK);
  ctext(dest.name, 62, 1.5, '#3f8a5a');
  const trip = game.world.trip;
  dest.areas.forEach((id, i) => {
    const r = areaRow(i), A = AREAS[id], known = found.includes(id), next = dest.areas[i + 1];
    // the way on to the next area, once it was found
    if (next && pathKnown(game.world, id, next)) { fillRect(CX - 3, r.y + r.h, 6, 8, '#3f8a5a'); }
    else if (next) for (let k = 0; k < 2; k++) fillRect(CX - 2, r.y + r.h + 1 + k * 4, 4, 2, UI.UI_TRACK);
    fillRound(r.x, r.y, r.w, r.h, 14, known ? '#fff' : '#ebe4d6'); strokeRound(r.x, r.y, r.w, r.h, 14, trip && trip.area === id ? '#3f8a5a' : UI.UI_TRACK);
    if (!known) { text('? ? ?', r.x + 18, r.y + 11, 1.7, GREY); text('not found yet', r.x + 18, r.y + 33, 1.2, GREY); return; }
    text(A.name, r.x + 16, r.y + 10, 1.6, UI.UI_INK);
    text(`Wild Lv.${A.levels[0]}-${A.levels[1]}`, r.x + 16, r.y + 33, 1.25, GREY);
    if (!trip) { fillRound(r.x + r.w - 72, r.y + 10, 60, 34, 12, '#3f8a5a'); ctext('GO', r.y + 20, 1.8, '#fff', r.x + r.w - 42); }
    else if (trip.area === id) { fillRound(r.x + r.w - 76, r.y + 14, 64, 26, 13, '#3f8a5a'); ctext('HERE', r.y + 21, 1.4, '#fff', r.x + r.w - 44); }
  });
  const b = EXPLORE_WHO;
  if (trip) {  // the map, looked at from the expedition
    ctext(`${petName(game.tripPet() || p)} is exploring.`, b.y + 6, 1.4, UI.UI_INK);
    ctext('It walks to another area when you send it', b.y + 34, 1.2, GREY); ctext('to a signpost and say yes.', b.y + 51, 1.2, GREY);
  } else if (!p || p.isEgg()) {
    fillRound(b.x, b.y, b.w, b.h, 14, UI.UI_BAR_OK); ctext(p ? 'IT HAS TO HATCH FIRST' : 'CHOOSE A COMPANION', b.y + 15, 1.6, '#fff');
  } else {
    const th = thumbs.get(p.speciesId), why = whyCantExplore(p);
    if (th) drawThumb(th, b.x - 16, b.y - 6, 1.2, false, 50);
    text(`${petName(p).slice(0, 11)} Lv.${p.level()}`, b.x + 44, b.y + 3, 1.5, UI.UI_INK);
    text('ENERGY', b.x + 44, b.y + 25, 1.15, GREY);
    fillRound(b.x + 100, b.y + 25, 100, 10, 4, UI.UI_TRACK);
    if (p.energy > 1) fillRound(b.x + 100, b.y + 25, p.energy, 10, 4, p.energy < RULES.explore.startEnergy ? UI.UI_BAR_BAD : UI.UI_BAR_WARN);
    ctext(why || 'It explores by itself. Tap things to point them out.', 350, 1.2, why ? UI.UI_BAR_BAD : GREY);
    if (!why) ctext('It comes home when it gets tired.', 367, 1.2, GREY);
  }
  backSign(424);
}
function exploreTap(x, y) {
  const p = game.companion, dest = DESTINATIONS.forest;
  if (game.world.trip) { sfx('tap'); goTo('trip'); return; }  // only the map: back to the expedition
  if ((!p || p.isEgg()) && inBox(EXPLORE_WHO, x, y)) { sfx('tap'); needCompanion(); return; }
  const i = dest.areas.findIndex((_, k) => inBox(areaRow(k), x, y));
  if (i < 0) { if (y > 404 || y < 80) goHome(); return; }
  const id = dest.areas[i];
  if (!game.world.areas.includes(id)) { toast('Find the way there first'); sfx('deny'); return; }
  if (!needCompanion()) return;
  const err = game.startTrip(id);
  if (err) { toast(err); sfx('deny'); return; }
  trek.enter(id); goTo('trip'); sfx('play');
  toast(`${petName(p)} sets out!`);
}

// ---------------------------------------------------------------- the expedition
// The area is the screen. The companion explores by itself (trek.js); tapping a thing
// points it out. Nothing here moves the companion over the ground directly.
const trek = new Trek();
const TRIP_BAG = { x: CX - 78, y: 394, r: 23 }, TRIP_HOME = { x: CX + 78, y: 394, r: 23 };
const ASK_YES = { x: 104, y: 250, w: 124, h: 48 }, ASK_NO = { x: 238, y: 250, w: 124, h: 48 };
const nowEpoch = () => Math.floor(Date.now() / 1000);
const itemPhrase = (id, n) => { const nm = title(ITEMS[id].name); return n > 1 ? `${n} ${nm.replace(/y$/, 'ies')}` : `${/^[AEIOU]/.test(nm) ? 'an' : 'a'} ${nm}`; };
let trekLast = 0;
function updateTrip(now) {
  const t = game.world.trip, dt = now - trekLast;
  trekLast = now;
  const live = ui.join && ui.join.kind === 'trip';
  if (live && (!t || !watching('trip') || !game.tripPet())) endJoin();  // looked away: it is over
  if (!t || !watching('trip')) return;
  const p = game.tripPet();
  if (!p) return;
  if (trek.area !== t.area || !trek.a) trek.enter(t.area);
  if (ui.join && ui.join.kind === 'trip') { stepBefriend(p, now); return; }  // two new friends: everything else waits
  if (ui.tripAsk || ui.enc || t.offer || awayCount(t.away)) { trek.a.pose = null; return; }  // a card is open: everything waits
  const me = pk(p), events = trek.update(game.world, game.bag, now, dt, nowEpoch());
  // what the two show while they do things: a look at something, playing together
  if (trek.state !== ui.tripWas) {
    ui.tripWas = trek.state;
    if (trek.state === 'look' && trek.goal) {
      const mine = trek.goal.by === 'player';
      if (trek.goal.kind !== 'wild' && (mine || Math.random() < 0.3) && expr.show(me, 'investigate', now, { cool: mine ? 0 : 40000 }) && mine) sfx('ex_cur');
    } else if (trek.state === 'social') {
      const o = wk(trek.pal.id), ms = RULES.explore.friend.socialMs;
      expr.show(me, 'social', now, { with: o, ms }); expr.show(o, 'social', now, { with: me, ms });
    }
  }
  if (trek.state === 'idle') expr.feel(me, p, now);
  for (const e of events) {
    if (e.kind === 'found') {
      toast(`${petName(p)} found ${itemPhrase(e.item, e.n)}!`); sfx('medal'); expr.show(me, 'discover', now);
      ui.tripTell = { what: 'trip.found', until: now + 1600 };
      ui.gain = { item: e.item, n: e.n, x: trek.a.x, y: trek.a.y, until: now + 1400 };
      p.addJoy(RULES.explore.findJoy);
      game.save();
    } else if (e.kind === 'empty') {
      ui.tripTell = { what: 'sad', until: now + 1600 };
      if (expr.show(me, 'nothing', now) && e.by === 'player') sfx('ex_neg');
      if (e.by === 'player') toast('No berries here yet');
    } else if (e.kind === 'path') {
      // found: it is on the map for good. Going through is only ever done when the player says so.
      if (e.found) { toast(`A path to the ${title(AREAS[e.to].name)}!`); sfx('medal'); p.addJoy(RULES.explore.findJoy); expr.show(me, 'discover', now); game.save(); }
      if (e.by === 'player') ui.tripAsk = `go:${e.to}`;
    } else if (e.kind === 'save') game.save();
    else if (e.kind === 'reveal') {  // it was in the grass
      toast(`A wild ${DEX[e.dex].name}!`); sfx('play'); expr.show(me, 'discover', now); game.save();
      if (e.by === 'player') openMeet(e.id);
    } else if (e.kind === 'meet') openMeet(e.id);
    else if (e.kind === 'greet') {  // they say hello: both show it
      const mb = trek.mobs.get(e.id), o = wk(e.id);
      expr.show(me, 'greet', now, { with: o }); expr.show(o, mb && mb.behavior === 'friendly' ? 'friendly' : 'curious', now, { with: me }); sfx('ex_pos');
    }
    else if (e.kind === 'social') {  // they played: one step closer
      p.addJoy(RULES.explore.friend.joy); sfx('heart'); game.save();
      if (e.ready) { toast(`The wild ${DEX[e.dex].name} wants to join you!`); expr.show(wk(e.id), 'wantsJoin', now); }
      if (e.by === 'player') openMeet(e.id);
    }
  }
}
// The companion went up to a wild Pokemon because the player pointed at it: the player decides.
function openMeet(id) {
  if (!meet(game.world, id, nowEpoch())) return;
  ui.enc = { id, view: 'card' }; sfx('tap'); game.save();
}
// The companion as drawn out there: it walks the real one's paths at its species' own pace and
// is always there before anything is found or met (follow.js). The real one (trek.a) keeps
// the shared pace, so the schedule and everything that happens stay the same for every species.
const shown = new Follower(), shownActor = { x: 0, y: 0, way: 'down', pose: null };
let shownLast = 0;
function followTrip(p, now) {
  const a = trek.a, dt = Math.min(100, now - (shownLast || now));
  shownLast = now;
  const D = shownActor;
  if (!a) return D;
  if (ui.join) { shown.snap(a); shown.src = a; shown.plan = trek.goal || trek.spot; shown.real = { x: a.x, y: a.y }; }  // a scene places them itself
  else followTrek(shown, trek, RULES.explore, profileOf(p.speciesId).speed, dt);
  D.x = shown.pos.x; D.y = shown.pos.y;
  if (shown.moving) { D.way = heading(shown.dir.dx, shown.dir.dy, D.way); D.way8 = heading8(shown.dir.dx, shown.dir.dy, D.way8); D.pose = { act: D.way }; }
  else if (a.pose && isWay(a.pose.act)) D.pose = null;     // there already, the real one still on its way: it waits
  else { D.pose = a.pose; if (!ui.join || a.pose) { if (D.way !== a.way) D.way8 = a.way8; D.way = a.way; } }
  return D;
}
function tripSize(p) {  // the box of the companion's sprite out there: [width, height, scale]
  const m = monOf(p), s = m ? worldScale(m, true) : 2, idle = m && m.acts[PMD_IDLE];
  return idle ? [idle.w * s, (idle.base || idle.h) * s, s] : [44, 48, s];
}
// the companion or a wild one out there. what: what it does when nothing tells it to
function drawOut(who, dex, shiny, m, a, what, now) {
  const pr = presOf(dex, m, a, now, restOf(dex, m, a, now)), turned = a.pose || now - (a.walked || 0) < 2500;
  drawShown(who, dex, shiny, m, what || (a.pose ? whatOf(a.pose) : turned ? 'look' : 'idle'), pr, a.x, a.y, worldScale(m, true), now, { dir: turned ? facing(a.pose?.way || a.way, a.pose?.way8 || a.way8) : 0 });
}
function drawExplorer(p, a, now) {
  const m = monOf(p);
  fillEllipse(a.x, a.y, 16, 5, 'rgba(0,0,0,0.22)');
  if (!m) { ctext('...', a.y - 30, 2, '#fff', a.x); return; }
  const tell = ui.tripTell && now < ui.tripTell.until && (!a.pose || a.pose.act === 'gesture') && hands.assigned(p.speciesId, ui.tripTell.what) ? ui.tripTell.what : '';  // just after it found something, or nothing
  drawOut(a, p.speciesId, p.shiny, m, a, tell || (!a.pose && lowEnergy(p) ? 'tired' : ''), now);
  if (p.showHeart() && !expr.of(pk(p), now)) drawHearts(p, a, now);
}
// a wild Pokemon in the area: the same sprites, a little smaller than the companion's world
function drawMob(mb, now) {
  const m = getMon(mb.dex, false), near = Math.hypot(mb.x - trek.a.x, mb.y - trek.a.y);
  fillEllipse(mb.x, mb.y, 14, 4.5, 'rgba(0,0,0,0.22)');
  if (!m) return;
  const s = worldScale(m, true), idle = m.acts[PMD_IDLE], top = mb.y - (idle ? (idle.base || idle.h) * s : 40) - 6;
  const warns = mb.behavior === 'territorial' && near < 85 && !mb.pose;
  if (warns && !mb.warnT0) mb.warnT0 = now; else if (!warns) mb.warnT0 = 0;
  if (warns) mb.pose = { act: 'warn', t: now - mb.warnT0, way: mb.way };  // it braces itself (Charge), then stands its ground
  g.save(); g.globalAlpha = Math.min(1, (now - mb.born) / 600) * (mb.fade ?? 1);
  drawOut(mb, mb.dex, false, m, mb, '', now);
  g.restore();
  mb.top = top; mb.wide = idle ? idle.w * s * 0.7 : 30;
  if (expr.of(wk(mb.id), now)) return;  // its bubble is drawn over the lighting (renderTrip)
  // a territorial one warns when the companion comes close; it never starts anything.
  // Its face once, then a small sign for as long as the companion stays near.
  if (mb.behavior === 'territorial' && near < 85) {
    if (expr.show(wk(mb.id), 'territorial', now, { cool: 45000 })) return;
    const b = 2 * Math.sin(now / 120); fillCircle(mb.x, top - 8 + b, 9, '#d9483b'); fillRect(mb.x - 1.5, top - 14 + b, 3, 7, '#fff'); fillRect(mb.x - 1.5, top - 5 + b, 3, 3, '#fff');
  }
  const wd = wildById(game.world, mb.id);
  if (wd && wantsToJoin(wd)) {  // it would like to come along: a heart that stays
    const b = 2.5 * Math.sin(now / 200);
    fillCircle(mb.x, top - 9 + b, 10, 'rgba(255,255,255,0.92)'); strokeCircle(mb.x, top - 9 + b, 10, '#e2557a', 1.5); heartPic(mb.x, top - 8.5 + b, 13);
  }
}
function roundButton(b, icon, col = 'rgba(242,239,225,0.94)') {
  fillCircle(b.x, b.y + 2, b.r, 'rgba(0,0,0,0.25)'); fillCircle(b.x, b.y, b.r, col); strokeCircle(b.x, b.y, b.r, UI.UI_INK, 1.5);
  pic(icon, b.x, b.y + 1, 26);
}
function tripBar(x, y, w, share, col, label) {
  text(label, x, y + 1, 1.05, '#fff');
  fillRound(x + 20, y, w, 9, 4, 'rgba(255,255,255,0.28)');
  if (share > 0.02) fillRound(x + 20, y, Math.max(5, w * Math.min(1, share)), 9, 4, col);
}
function renderTrip(now) {
  const t = game.world.trip, p = game.tripPet();
  if (!t || !p) { ui.home = ui.screen = 'world'; renderPlace(now); return; }
  if (trek.area !== t.area || !trek.a) trek.enter(t.area);
  const A = AREAS[t.area], a = followTrip(p, now), at = nowEpoch();
  g.drawImage(areaCanvas(t.area), 0, 0);
  areaAnim(t.area, g, now);
  // the things of the area and the companion, nearest last
  const list = A.bushes.map((b) => ({ y: b.y, draw: () => drawBush(g, b.x, b.y, b.item, bushReady(game.world, t.area, b.id, at), now, !!trek.goal && trek.goal.kind === 'bush' && trek.goal.id === b.id && now < trek.mark) }));
  for (const r of trek.rustles) list.push({ y: r.y, draw: () => drawRustle(g, r.x, r.y, now, !!trek.goal && trek.goal.kind === 'rustle' && trek.goal.id === r.id) });
  for (const mb of trek.mobs.values()) list.push({ y: mb.y, draw: () => drawMob(mb, now) });
  for (const w of A.paths) list.push({ y: w.y, draw: () => drawPath(g, w.x, w.y, pathKnown(game.world, t.area, w.to), now, !!trek.goal && trek.goal.kind === 'path' && trek.goal.id === w.to && now < trek.mark) });
  list.push({ y: a.y, draw: () => drawExplorer(p, a, now) });
  list.sort((u, v) => u.y - v.y).forEach((it) => it.draw());
  drawLighting(g, now, sceneHour(), false);

  // over the lighting: what the player pointed at, what it says, what it found
  const [, tall] = tripSize(p), top = a.y - tall - 4;
  if (trek.goal && trek.goal.by === 'player') {
    const mb = trek.goal.kind === 'wild' && trek.mobs.get(trek.goal.id);
    const gx = mb ? mb.x : trek.goal.x, gy = (mb ? (mb.top || mb.y - 40) + 4 : trek.goal.y - 44) + 3 * Math.sin(now / 160);
    fillTri(gx - 8, gy, gx + 8, gy, gx, gy + 11, '#fff'); fillTri(gx - 5, gy + 1.5, gx + 5, gy + 1.5, gx, gy + 8, UI.UI_BAR_WARN);
  }
  if (ui.join && ui.join.kind === 'trip') joinHearts(ui.join.scene, a.x, a.y, ui.join.mb.x, ui.join.mb.y, now, tall);
  // what they show: the companion first, then the wild ones, none on top of another
  const wide = tripSize(p)[0] * 0.7, blocked = [...HUD_TRIP, { x: a.x - wide / 2, y: top, w: wide, h: tall + 4 }];
  if (p.energy <= RULES.explore.lowEnergy || Math.min(t.hp, maxHp(p)) / maxHp(p) <= 0.25) blocked.push({ x: CX - 130, y: 92, w: 260, h: 20 });  // the warning line
  for (const mb of trek.mobs.values()) if (mb.top) blocked.push({ x: mb.x - mb.wide / 2, y: mb.top, w: mb.wide, h: mb.y - mb.top });
  drawExpression(pk(p), p.speciesId, p.shiny, { x: a.x, top, bottom: a.y, w: wide }, now, blocked);
  for (const mb of trek.mobs.values()) if (mb.top) drawExpression(wk(mb.id), mb.dex, false, { x: mb.x, top: mb.top + 4, bottom: mb.y, w: mb.wide }, now, blocked);
  if (ui.gain && now < ui.gain.until) {
    const k = 1 - (ui.gain.until - now) / 1400, gx = ui.gain.x, gy = ui.gain.y - tall - 20 - k * 26;
    fillCircle(gx, gy + 12, 17, 'rgba(255,255,255,0.9)'); itemIcon(ui.gain.item, gx - 12, gy, 2);
    if (ui.gain.n > 1) text(`x${ui.gain.n}`, gx + 14, gy + 6, 1.4, '#fff');
  }

  // top: where this is, HP and energy
  const nw = textW(A.name, 1.45) + 22;
  fillRound(CX - nw / 2, 22, nw, 21, 10, 'rgba(30,50,40,0.6)'); ctext(A.name, 27, 1.45, '#fff');
  const hpMax = maxHp(p), hp = Math.min(t.hp, hpMax) / hpMax, low = p.energy <= RULES.explore.lowEnergy;
  fillRound(CX - 104, 47, 208, 17, 8, 'rgba(30,50,40,0.6)');
  tripBar(CX - 96, 51, 70, hp, hp > 0.5 ? UI.UI_BAR_OK : hp > 0.25 ? UI.UI_BAR_WARN : Math.floor(now / 350) % 2 ? UI.UI_BAR_BAD : '#ffb0a0', 'HP');
  tripBar(CX + 6, 51, 70, p.energy / 100, low ? (Math.floor(now / 350) % 2 ? UI.UI_BAR_BAD : '#ffb0a0') : UI.UI_BAR_WARN, 'EN');
  if (!low && hp <= 0.25) { const s = 'Low HP: a berry from the bag helps'; const w = textW(s, 1.2) + 20; fillRound(CX - w / 2, 93, w, 18, 9, 'rgba(160,50,40,0.8)'); ctext(s, 97, 1.2, '#fff'); }
  if (low) { const s = 'Getting tired: it will head home soon'; const w = textW(s, 1.2) + 20; fillRound(CX - w / 2, 93, w, 18, 9, 'rgba(160,50,40,0.8)'); ctext(s, 97, 1.2, '#fff'); }

  // bottom: the bag, Apps, going home
  roundButton(TRIP_BAG, '🎒'); roundButton(TRIP_HOME, '🏠');
  fillCircle(DOCK_APPS.x, DOCK_APPS.y + 2, DOCK_APPS.r, 'rgba(0,0,0,0.25)'); fillCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, '#f2efe1'); strokeCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, UI.UI_INK, 2);
  for (let i = 0; i < 9; i++) fillRound(DOCK_APPS.x - 15 + (i % 3) * 11, DOCK_APPS.y - 15 + Math.floor(i / 3) * 11, 8, 8, 2, UI.UI_INK);
  drawPlaceDots();
  if (now - ui.tripFade < 500) fillRect(0, 0, W, W, `rgba(16,28,22,${1 - (now - ui.tripFade) / 500})`);

  const away = awayCount(t.away) ? t.away : null;
  if (t.offer) drawJoin(t.offer, `You beat a wild ${DEX[t.offer.dex].name}.`, 'Take it along?', 'fainted');
  else if (ui.enc) drawMeet(now);
  else if (ui.tripAsk.startsWith('go:')) {
    const B = AREAS[ui.tripAsk.slice(3)];
    fillRect(0, 0, W, W, 'rgba(20,20,40,0.4)');
    fillRound(84, 150, 298, 166, 18, '#fff'); strokeRound(84, 150, 298, 166, 18, UI.UI_INK);
    ctext('GO ON TO THE', 164, 1.4, GREY); ctext(`${B.name}?`, 186, 2, UI.UI_INK);
    ctext(`Wild Pokemon there: Lv.${B.levels[0]}-${B.levels[1]}`, 220, 1.3, GREY);
    button(ASK_YES, 'GO', '#3f8a5a', 1.7); button(ASK_NO, 'STAY', UI.UI_TRACK, 1.7, UI.UI_INK);
  } else if (ui.tripAsk === 'leave') {
    fillRect(0, 0, W, W, 'rgba(20,20,40,0.4)');
    fillRound(84, 150, 298, 166, 18, '#fff'); strokeRound(84, 150, 298, 166, 18, UI.UI_INK);
    ctext('GO HOME?', 168, 2.2, UI.UI_INK);
    ctext('What you found stays in the bag.', 200, 1.3, GREY); ctext('The paths you found stay open.', 218, 1.3, GREY);
    button(ASK_YES, 'GO HOME', '#3f8a5a', 1.7); button(ASK_NO, 'STAY', UI.UI_TRACK, 1.7, UI.UI_INK);
  } else if (away) {
    foundCard('WHILE YOU WERE AWAY', [`${petName(p)} kept exploring.`, ...pathLines(away), ...seenLines(away)], away.items);
  }
}
const pathLines = (away) => (away ? away.paths.map((id) => `It found a path to the ${title(AREAS[id].name)}!`) : []);
const seenLines = (away) => [
  ...(away && away.seen.length ? [`It saw a wild ${away.seen.slice(0, 3).map((d) => title(DEX[d].name)).join(', ')}.`] : []),
  ...(away && away.friends.length ? [`It played with a wild ${away.friends.slice(0, 3).map((d) => title(DEX[d].name)).join(', ')}.`] : []),
  ...(game.world.trip && wildOf(game.world, game.world.trip.area).some((x) => !x.hidden && wantsToJoin(x)) ? ['One of them wants to join you!'] : []),
];

// ---- meeting a wild Pokemon: who it is, how it behaves, what can be done. Nothing happens
// without a tap here; leaving costs nothing.
const MEET = { x: 73, y: 126, w: 320, h: 226 }, MEET_A = { x: 89, y: 296, w: 140, h: 44 }, MEET_B = { x: 237, y: 296, w: 140, h: 44 };
const MEET_C = { x: 89, y: 246, w: 140, h: 44 }, MEET_D = { x: 237, y: 246, w: 140, h: 44 }, MEET_WIDE = { x: 89, y: 246, w: 288, h: 44 };
const JOIN = { x: 73, y: 132, w: 320, h: 214 }, JOIN_YES = { x: 89, y: 288, w: 150, h: 46 }, JOIN_NO = { x: 247, y: 288, w: 130, h: 46 };
const MOOD = {
  friendly: { label: 'FRIENDLY', col: '#3f8a5a' },
  curious: { label: 'CURIOUS', col: '#4a7fc0' },
  territorial: { label: 'TERRITORIAL', col: '#c9632e' },
};
// A wild Pokemon's portrait on a card, 80 px, with the symbol of what it shows. Without
// its portraits (not loaded): the small picture from the Pokedex, as before.
function cardFace(dex, kind, x, y) {
  const lk = lookOf(dex, false, kind, !!getFace(dex, false));
  if (!lk.face || !drawFace(dex, false, lk.face, x, y, 2)) { const th = thumbs.get(dex); if (th) drawThumb(th, x, y, 2, false, 80); } else strokeRound(x - 1, y - 1, 82, 82, 4, UI.UI_INK, 1.5);
  if (lk.sym) drawSymbol(lk.sym, x + 76, y + 6);
}
function drawMeet(now) {
  const x = wildById(game.world, ui.enc.id), p = game.tripPet();
  if (!x || !p) { ui.enc = null; return; }
  if (ui.enc.view === 'vs') return drawWildVs(x, p);
  if (ui.enc.view === 'join') return drawJoin(x, `${DEX[x.dex].name} wants to join you!`, game.roomLeft() > 0 || !game.canTake() ? 'It would live in the pasture.' : 'Your team is full');
  const b = MEET, mood = MOOD[x.behavior] || MOOD.curious, F = RULES.explore.friend;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.35)');
  fillRound(b.x, b.y, b.w, b.h, 18, 'rgba(255,255,255,0.97)'); strokeRound(b.x, b.y, b.w, b.h, 18, UI.UI_INK);
  const ready = wantsToJoin(x), at = nowEpoch();
  cardFace(x.dex, now < (ui.enc.fedUntil || 0) ? 'fed' : ready ? 'wantsJoin' : x.behavior in MOOD ? x.behavior : 'curious', b.x + 13, b.y + 11);
  text(`Wild ${DEX[x.dex].name}`, b.x + 104, b.y + 16, Math.min(1.7, (1.7 * 196) / textW(`Wild ${DEX[x.dex].name}`, 1.7)), UI.UI_INK);
  text(`Lv.${x.lv}`, b.x + 104, b.y + 40, 1.5, GREY);
  typeChip(x.type, b.x + 160, b.y + 37, 84, 19);
  fillRound(b.x + 104, b.y + 64, textW(mood.label, 1.2) + 18, 19, 9, mood.col); text(mood.label, b.x + 113, b.y + 69, 1.2, '#fff');
  if (canBefriend(x)) {  // friendship: of this one, while it is around
    for (let i = 0; i < F.max; i++) { g.globalAlpha = i < x.friend ? 1 : 0.22; heartPic(b.x + 238 + i * 22, b.y + 74, 20); }
    g.globalAlpha = 1;
  }
  // what can be done with it (a fact of the game, not something it says)
  ctext(ready ? 'It wants to join you!' : canBefriend(x) ? 'Play or share Pecha Berries to befriend it.' : 'Only a fight wins it over.', b.y + 98, 1.2, ready ? '#e2557a' : GREY);
  if (ready) button(MEET_WIDE, 'INVITE IT TO JOIN', '#e2557a', 1.7);
  else if (canBefriend(x)) {
    const wait = whyCantSocial(game.world, x.id, at), n = count(game.bag, 'pecha'), noFeed = whyCantFeed(game.world, game.bag, x.id, 'pecha');
    button(MEET_C, wait ? 'IN A MOMENT' : 'PLAY', wait ? UI.UI_TRACK : '#3f8a5a', wait ? 1.3 : 1.8, wait ? GREY : '#fff');
    button(MEET_D, '', noFeed ? UI.UI_TRACK : '#d9689a', 1.4);
    itemIcon('pecha', MEET_D.x + 10, MEET_D.y + 9, 2);
    text(noFeed && n ? 'ENOUGH' : `GIVE  x${n}`, MEET_D.x + 42, MEET_D.y + 15, 1.4, noFeed ? GREY : '#fff');
  }
  button(MEET_A, 'BATTLE', UI.UI_BAR_BAD, 1.7); button(MEET_B, 'LEAVE IT', UI.UI_TRACK, 1.6, UI.UI_INK);
}
// "take it along?": after a fight it lost, or when it became a friend. Certain with a yes,
// if there is room; never without one.
function drawJoin(x, head, sub, kind = 'wantsJoin') {
  const b = JOIN, room = game.canTake() ? 1 : 0;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.4)');
  fillRound(b.x, b.y, b.w, b.h, 18, 'rgba(255,255,255,0.97)'); strokeRound(b.x, b.y, b.w, b.h, 18, UI.UI_INK);
  cardFace(x.dex, kind, CX - 40, b.y - 4);
  ctext(head, b.y + 84, Math.min(1.5, (1.5 * 290) / textW(head, 1.5)), UI.UI_INK);
  ctext(`Lv.${x.lv}   ${sub}`, b.y + 104, 1.2, GREY);
  placeFor(CX, b.y + 133);
  if (room > 0) yesButton(JOIN_YES); else button(JOIN_YES, 'NO ROOM', UI.UI_TRACK, 1.5, GREY);
  noButton(JOIN_NO, 'NOT NOW');
}
// ---- joining as friends (DESIGN.md §8c; joinfx.js): no ball. The Pokemon is ALREADY in the
// pasture and saved when this starts; the scene only shows it, and a tap ends it at once.
// ui.join: { kind: 'trip' | 'guest', scene, ... } while one is shown.
const joinedToast = (pet) => toast(`${DEX[pet.speciesId].name} joined! It is in the ${boxed(pet) ? 'PC' : 'pasture'}.`);
const lerpXY = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
// on an expedition: YES, JOIN US on the card of a wild friend
function startBefriend(id) {
  const mb = trek.mobs.get(id), now = millis();
  const r = game.recruit(id);
  if (r.error) { toast(r.error); sfx('deny'); return false; }
  if (!mb || !trek.a) { sfx('ex_join'); joinedToast(r.pet); return true; }  // nobody to show it with: the fact alone
  trek.drop(); trek.rest(now);
  const a = trek.a, to = meetSpots(a, mb, (x, y) => trek.field.walkable(x, y));
  mb.hold = Infinity; mb.act = null;
  ui.join = { kind: 'trip', scene: new Scene(BEFRIEND, now), id, pet: r.pet, mb, from: { a: { x: a.x, y: a.y }, b: { x: mb.x, y: mb.y } }, to };
  return true;
}
function stepBefriend(p, now) {
  const j = ui.join, s = j.scene, a = trek.a, mb = j.mb, me = pk(p), o = wk(j.id);
  for (const k of s.cues(now)) {
    if (k === 'together') { expr.show(me, 'joined', now, { with: o, ms: 2300 }); expr.show(o, 'joined', now, { with: me, ms: 2300 }); sfx('ex_join'); }
    else if (k === 'notice') { j.told = true; joinedToast(j.pet); }
  }
  const t = s.at(now), B = BEFRIEND;
  if (t < B.together) {  // they walk up to each other
    const k = s.part(now, 'meet', 'together'), pa = lerpXY(j.from.a, j.to.a, k), pb = lerpXY(j.from.b, j.to.b, k);
    const wa = wayTo(j.from.a, j.to.a, a.way), wb = wayTo(j.from.b, j.to.b, mb.way);
    a.pose = Math.hypot(j.to.a.x - j.from.a.x, j.to.a.y - j.from.a.y) > 2 ? { act: wa } : null;
    mb.pose = Math.hypot(j.to.b.x - j.from.b.x, j.to.b.y - j.from.b.y) > 2 ? { act: wb } : null;
    if (a.pose) { a.way = wa; a.way8 = heading8(pa.x - a.x, pa.y - a.y, a.way8); }
    if (mb.pose) { mb.way = wb; mb.way8 = heading8(pb.x - mb.x, pb.y - mb.y, mb.way8); }
    Object.assign(a, pa); Object.assign(mb, pb);
  } else if (t < B.leave) {  // face to face: each celebrates in its own way, the new friend a moment later
    a.way = a.way8 = mb.x < a.x ? 'left' : 'right'; mb.way = mb.way8 = a.x < mb.x ? 'left' : 'right';
    a.pose = { act: 'celebrate', what: 'trip.join', t: t - B.together, way: a.way };
    mb.pose = { act: 'celebrate', what: 'trip.join', t: t - B.together - 300, way: mb.way };
  } else {  // off to the pasture: it walks away toward the edge and fades
    const k = s.part(now, 'leave', 'end'), ex = exitPoint(j.to.b.x, j.to.b.y), d = Math.min(1, 90 / Math.max(1, Math.abs(ex.x - j.to.b.x)));
    mb.way = mb.way8 = ex.x < j.to.b.x ? 'left' : 'right';
    Object.assign(mb, lerpXY(j.to.b, ex, d * k)); mb.pose = { act: mb.way }; mb.fade = 1 - k;
    a.way = mb.x < a.x ? 'left' : 'right'; a.pose = { act: 'stand', way: a.way };
  }
  if (s.done(now)) endJoin();
}
// a few small hearts rising between the two while they celebrate
function joinHearts(s, ax, ay, bx, by, now, top) {
  const t = s.at(now) - s.marks.together, len = (s.marks.leave - s.marks.together);
  if (t < 0 || t > len) return;
  for (let i = 0; i < 4; i++) {
    const k = (t / len) * 1.5 - i * 0.18;
    if (k <= 0 || k >= 1) continue;
    const x = (ax + bx) / 2 + (i - 1.5) * 12 + 5 * Math.sin(now / 170 + i), y = Math.min(ay, by) - top * 0.5 - k * 46;
    g.globalAlpha = 1 - k * k * k; heartPic(x, y, 13); g.globalAlpha = 1;
  }
}
// The friend that came home with a tired companion: it is there beside it, both pleased,
// then the yes/no card. YES: they celebrate and it heads for the pasture. NOT NOW: it leaves.
// Only in the habitat with the companion there; anywhere else the card alone, as before.
function updateGuest(now) {
  const r = game.world.report, j = ui.join && ui.join.kind === 'guest' ? ui.join : null, c = game.companion;
  const here = watching('world') && ui.home === 'world' && c && !c.away && !c.isEgg() && !ui.sel;
  if (!j) {
    if (!r || !r.guest || !here || (ui.join && ui.join.kind === 'trip')) return;
    const a = actorOf(c), sc = currentScene(), side = a.x <= CX ? 1 : -1;
    const spot = [side, -side].map((k) => ({ x: a.x + k * 58, y: a.y })).find((q) => walkable(sc, q.x, q.y) && Math.hypot(q.x - CX, q.y - CY) < 180);
    if (!spot) return;
    const again = ui.guestSeen === r.guest.id;  // it was shown already (the player looked away): straight to the card
    ui.guestSeen = r.guest.id;
    ui.join = { kind: 'guest', phase: 'arrive', scene: new Scene(GUEST, now), dex: r.guest.dex, uid: c.uid, g: { x: spot.x, y: spot.y, way: spot.x < a.x ? 'right' : 'left', pose: null, fade: 0 }, at: { ...spot } };
    if (again) { ui.join.scene.skip(now, 'ask'); ui.join.g.fade = 1; }
    getMon(r.guest.dex, false); getFace(r.guest.dex, false);
    return;
  }
  if (!here || !c || c.uid !== j.uid) { endJoin(); return; }
  const a = actorOf(c), s = j.scene, gst = j.g, me = pk(c);
  a.mode = 0; a.tx = a.x; a.ty = a.y; a.until = now + 600;
  if (j.phase === 'arrive' || j.phase === 'ask') {
    for (const k of s.cues(now)) {
      if (k === 'arrive') { expr.show('guest', 'wantsJoin', now, { with: me, ms: 2600 }); expr.show(me, 'greet', now, { with: 'guest', ms: 2600 }); sfx('ex_pos'); }
      else if (k === 'ask') j.phase = 'ask';
    }
    gst.fade = Math.min(1, s.at(now) / 350);
    gst.pose = { act: 'stand', way: gst.way }; a.way = gst.x < a.x ? 'left' : 'right'; a.pose = { act: 'stand', way: a.way };
    return;
  }
  const t = s.at(now);
  for (const k of s.cues(now)) {
    if (k === 'together' && j.phase === 'yes') { expr.show('guest', 'joined', now, { with: me, ms: 2000 }); expr.show(me, 'joined', now, { with: 'guest', ms: 2000 }); sfx('ex_join'); }
    else if (k === 'notice') { j.told = true; joinedToast(j.pet); }
  }
  a.way = gst.x < a.x ? 'left' : 'right';
  if (j.phase === 'yes' && t < GUEST_YES.leave) {
    gst.way = a.x < gst.x ? 'left' : 'right';
    a.pose = { act: 'celebrate', what: 'trip.join', t, way: a.way }; gst.pose = { act: 'celebrate', what: 'trip.join', t: t - 300, way: gst.way };
  } else {  // it walks off: toward the pasture after a yes, back the way it came after a no
    const from = j.phase === 'yes' ? GUEST_YES.leave : GUEST_NO.leave, k = s.part(now, from, 'end');
    const dir = j.phase === 'yes' ? 1 : j.at.x < a.x ? -1 : 1;
    gst.way = dir < 0 ? 'left' : 'right'; gst.x = j.at.x + dir * 100 * k; gst.pose = { act: gst.way }; gst.fade = 1 - k;
    a.pose = { act: 'stand', way: a.way };
  }
  if (s.done(now)) endJoin();
}
// the answer on the guest's card (the existing confirmation); the Pokemon is saved first
function guestAnswer(yes) {
  const j = ui.join && ui.join.kind === 'guest' ? ui.join : null, now = millis();
  if (yes) {
    const r = game.recruitGuest();
    if (r.error) { toast(r.error); sfx('deny'); return; }
    if (!j) { sfx('medal'); joinedToast(r.pet); return; }
    Object.assign(j, { phase: 'yes', pet: r.pet, scene: new Scene(GUEST_YES, now) });
  } else {
    game.dropGuest(); sfx('tap');
    if (j) Object.assign(j, { phase: 'no', scene: new Scene(GUEST_NO, now) });
  }
}
function drawGuest(now) {
  const j = ui.join, gst = j.g, m = getMon(j.dex, false);
  if (!m) return;
  g.save(); g.globalAlpha = gst.fade;
  fillEllipse(gst.x, gst.y, 18, 6, 'rgba(0,0,0,0.22)');
  drawShown(gst, j.dex, false, m, whatOf(gst.pose || { act: 'stand' }), presOf(j.dex, m, gst, now, stand(profileOf(j.dex), m, gst.way, now)), gst.x, gst.y, worldScale(m), now, { dir: facing(gst.way) });
  g.restore();
}
// a scene is over, or was tapped away: everything as it would be at its end
function endJoin() {
  const j = ui.join, now = millis();
  ui.join = null;
  if (!j) return;
  if (j.pet && !j.told) joinedToast(j.pet);
  if (j.kind === 'trip') {
    trek.mobs.delete(j.id); expr.clear();
    if (trek.a) { trek.a.pose = null; trek.rest(now); }
    ui.tripWas = '';
  } else {
    const a = actors.get(j.uid);
    if (a) { a.pose = null; a.until = 0; }
    expr.clear();
  }
}
const joining = () => !!ui.join;
// the matchup before a wild fight: the same preview as on the ladder, plus the HP it has left
function drawWildVs(x, p) {
  const me = meOf(game.world, p), foe = foeOf(x), b = RULES.battle, why = whyCantBattle(game.world, p, x.id);
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('WILD POKEMON', 26, 1.8, UI.UI_INK);
  if (ui.vsMore) ctext(`${AREAS[game.world.trip.area].name}: it starts with full HP`, 45, 1.2, GREY);
  drawMatch(p, me, foe, areaCanvas(game.world.trip.area));
  if (!ui.vsMore) { fillRound(CX - 62, 20, 124, 32, 16, 'rgba(255,255,255,0.94)'); ctext('WILD', 27, 2, '#3f8a5a'); }
  const share = me.hp / me.maxHp;
  if (!ui.vsMore) { fillRound(CX - 104, 326, 208, 28, 14, 'rgba(255,255,255,0.94)'); meter('heart', CX - 86, 340, 160, share * 100, 15); }
  else ctext(`HP ${me.hp}/${me.maxHp}   ENERGY ${p.energy} (a fight uses ${b.cost.energy})`, 336, 1.25, share <= 0.25 || p.energy < b.minEnergy ? UI.UI_BAR_BAD : UI.UI_INK);
  signButton(BT_SWAP, 'back', 'BACK', '#e4dccb', UI.UI_INK);
  if (!p.ctype) button(BT_FIGHT, 'CHOOSE TYPE', UI.UI_BAR_WARN, 1.6, UI.UI_INK);
  else button(BT_FIGHT, why ? why.toUpperCase() : 'FIGHT!', why ? UI.UI_TRACK : UI.UI_BAR_OK, why ? 1.5 : 2.1, why ? GREY : '#fff');
}
function meetTap(x, y) {
  const wd = wildById(game.world, ui.enc.id), p = game.tripPet();
  if (!wd || !p) { ui.enc = null; return; }
  if (ui.enc.view === 'vs') {
    if (inBox(BT_SWAP, x, y)) { ui.enc.view = 'card'; sfx('tap'); return; }
    if (matchTap(p, x, y) || !inBox(BT_FIGHT, x, y)) return;
    if (p.needsType()) { openType(p); return; }
    startWildFight(wd.id);
    return;
  }
  if (ui.enc.view === 'join') {
    if (inBox(JOIN_YES, x, y)) { if (startBefriend(wd.id)) ui.enc = null; } else if (inBox(JOIN_NO, x, y)) { ui.enc.view = 'card'; sfx('tap'); }
    return;
  }
  if (inBox(MEET_A, x, y)) { ui.enc.view = 'vs'; sfx('tap'); return; }
  if (inBox(MEET_B, x, y) || !inBox(MEET, x, y)) { ui.enc = null; sfx('tap'); return; }
  if (wantsToJoin(wd)) { if (inBox(MEET_WIDE, x, y)) { ui.enc.view = 'join'; sfx('tap'); } return; }
  if (!canBefriend(wd)) return;
  if (inBox(MEET_C, x, y)) {  // they play: it takes a moment, then the card is back
    const why = whyCantSocial(game.world, wd.id, nowEpoch());
    if (why) { toast(why); sfx('deny'); } else if (trek.play(wd.id, millis())) { ui.enc = null; sfx('play'); }
  } else if (inBox(MEET_D, x, y)) {  // a Pecha Berry from the bag: this tap is the yes
    const r = game.feedWild(wd.id, 'pecha');
    if (r.error) { toast(r.error); sfx('deny'); } else { sfx('heart'); ui.enc.fedUntil = millis() + 2400; if (r.ready) toast(`The wild ${DEX[r.dex].name} wants to join you!`); }
  }
}
// FIGHT! was tapped: resolved and applied now (wild.js), then played back like a ladder fight
function startWildFight(id) {
  const p = game.tripPet(), area = game.world.trip.area, r = game.fightWild(id);
  if (r.error) { toast(r.error); sfx('deny'); return; }
  const starts = []; let total = 0;
  for (const e of r.sim.events) { starts.push(total); total += v2() ? V2.evTime(e) : TIMING[MOVES[e.move].kind].end; }
  ui.bt = { phase: 'fight', wild: true, wildId: id, area, uid: p.uid, me: r.me, foe: r.foe, sim: r.sim, starts, total, won: r.won, reward: r.reward, fainted: r.fainted, hp: r.hp, maxHp: r.maxHp, t0: millis(), clock: 0, last: millis(), fast: false };
  ui.enc = null; ui.screen = 'battle';
  getMon(r.foe.dex, false, 'b'); getMon(p.speciesId, p.shiny, 'b');
  sfx('tap');
}
// a small card listing things found: on the expedition (what happened meanwhile) and at home
function foundCard(head, lines, items) {
  const ids = Object.keys(items).filter((id) => ITEMS[id]), h = 122 + lines.length * 20 + (ids.length ? 50 : 0), y = CY - h / 2;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.35)');
  fillRound(78, y, 310, h, 18, 'rgba(255,255,255,0.97)'); strokeRound(78, y, 310, h, 18, UI.UI_INK);
  ctext(head, y + 18, 1.8, UI.UI_INK);
  lines.forEach((l, i) => ctext(l, y + 50 + i * 20, 1.35, i ? GREY : UI.UI_INK));
  const iy = y + 58 + lines.length * 20, step = 78, x0 = CX - ((ids.length - 1) * step) / 2;
  ids.forEach((id, i) => { itemIcon(id, x0 + i * step - 30, iy, 3); text(`x${items[id]}`, x0 + i * step + 10, iy + 10, 1.7, UI.UI_INK); });
  goOn(y + h - 20);
}
// the companion is home again: why, how long it was out, what it brought
function drawReport() {
  const r = game.world.report, p = petByUid(r.uid), name = p ? petName(p) : 'Your companion';
  if (ui.join && ui.join.kind === 'guest' && ui.join.phase !== 'ask') return;  // it arrives, or celebrates and leaves: the card waits
  if (r.guest) return drawJoin(r.guest, `${name} came home with a friend!`, `A wild ${title(DEX[r.guest.dex].name)} wants to join.`);
  // who it met: joined (ball), played with (heart), only seen
  const a = r.away, met = [...new Set([...r.joined, ...(a ? a.friends : []), ...(a ? a.seen : [])])].slice(0, 4), paths = a ? a.paths.slice(0, 1) : [];
  const got = Object.keys(r.found).filter((id) => ITEMS[id] && r.found[id] > 0).slice(0, r.wins ? 3 : 4), rows = (met.length ? 78 : 0) + (got.length || r.wins ? 58 : 0) + (paths.length ? 56 : 0);
  const tight = rows > 150 ? 12 : 0, h = 170 + rows - tight; let y = CY - h / 2;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.35)'); fillRound(62, y, 342, h, 26, '#fffdf6'); strokeRound(62, y, 342, h, 26, UI.UI_INK, 2.5);
  if (p) faceIn(p.speciesId, p.shiny, CX - 32, y + 15, 1.6);
  const [sg, col] = { tired: ['moon'], fainted: ['down', BAD], home: ['home', GOOD] }[r.reason] || ['home', GOOD];
  fillCircle(CX + 36, y + 21, 16, '#fff'); strokeCircle(CX + 36, y + 21, 16, UI.UI_INK, 1.6); sign(sg, CX + 36, y + 21, sg === 'home' ? 9 : 11, col);
  if (p && !p.away && p.wantEvolveButton()) sign('evolve', CX - 38, y + 21, 15);
  ctext('HOME!', y + 94 - tight / 2, 2.6, UI.UI_INK); y += 130 - tight;
  met.forEach((dex, i) => {
    const x = CX + (i - (met.length - 1) / 2) * 78;
    faceIn(dex, false, x - 28, y, 1.4);
    if (r.joined.includes(dex)) { fillCircle(x + 28, y + 3, 14, '#fff'); drawBall(x + 28, y + 3, 0, 1.6); } else if (a.friends.includes(dex)) sign('heart', x + 28, y + 2, 14);
  });
  if (met.length) y += 78;
  const cells = [...got.map((id) => ({ id, n: r.found[id] })), ...(r.wins ? [{ n: r.wins }] : [])], step = Math.min(122, 318 / Math.max(1, cells.length)), n = cells.length > 3 ? 2.1 : 2.6;
  cells.forEach((c, i) => {
    const w = 46 + textW(`x${c.n}`, n), x = CX + (i - (cells.length - 1) / 2) * step - w / 2;
    if (c.id) itemIcon(c.id, x, y, 3.4); else pic('⚔️', x + 20, y + 21, 40);
    text(`x${c.n}`, x + 46, y + 21 - 4.25 * n, n, UI.UI_INK);
  });
  if (cells.length) y += 58;
  for (const id of paths) { const s = AREAS[id].name; fillRound(86, y, 294, 46, 15, '#e3f0e2'); pic('🧭', 112, y + 23, 34); const k = fit(s, 2.1, 226); text(s, 140, y + 23 - 4.25 * k, k, '#2f7a4c'); y += 56; }
  sign('next', CX, y + 17, 12, GREY);
}
function tripTap(x, y) {
  const t = game.world.trip, p = game.tripPet(), now = millis();
  if (!t || !p) return;
  if (ui.join) { endJoin(); return; }  // a joining scene: a tap ends it (the Pokemon joined already)
  if (ui.tripAsk === 'leave') {
    if (inBox(ASK_YES, x, y)) { ui.tripAsk = ''; game.endTrip('home'); goTo('world'); sfx('play'); } else if (inBox(ASK_NO, x, y)) ui.tripAsk = '';
    return;
  }
  if (t.offer) {  // a beaten one the player hasn't decided about yet
    if (inBox(JOIN_YES, x, y)) startCapture(t.offer.id); else if (inBox(JOIN_NO, x, y)) { game.declineOffer(); sfx('tap'); }
    return;
  }
  if (ui.enc) return meetTap(x, y);
  if (ui.tripAsk.startsWith('go:')) {
    const to = ui.tripAsk.slice(3), from = t.area;
    if (inBox(ASK_YES, x, y)) {
      ui.tripAsk = '';
      if (game.travel(to)) { trek.enter(to, from); ui.tripFade = now; sfx('play'); toast(title(AREAS[to].name)); }
    } else if (inBox(ASK_NO, x, y)) ui.tripAsk = '';
    return;
  }
  if (awayCount(t.away)) { clearAway(game.world); game.save(); sfx('tap'); return; }
  if (y > 40 && y < 72 && Math.abs(x - CX) < 90) { sfx('tap'); ui.screen = 'explore'; return; }  // the area's name: the map
  if (Math.hypot(x - DOCK_APPS.x, y - DOCK_APPS.y) <= DOCK_APPS.r + 6) { sfx('tap'); openApps(); return; }
  if (Math.hypot(x - TRIP_BAG.x, y - TRIP_BAG.y) <= TRIP_BAG.r + 6) { sfx('tap'); ui.screen = 'bag'; return; }
  if (Math.hypot(x - TRIP_HOME.x, y - TRIP_HOME.y) <= TRIP_HOME.r + 6) { sfx('tap'); ui.tripAsk = 'leave'; return; }
  // a tap right on a thing means the thing, also when the companion stands in front of it
  const a = trek.a, [w, h] = tripSize(p), close = trek.thingAt(x, y, 20);
  if (!close && a && x > a.x - w / 2 - 8 && x < a.x + w / 2 + 8 && y > a.y - h - 8 && y < a.y + 10) {  // petting works out here too
    const joy = p.caress();
    if (joy || p.showHeart()) sfx('heart');
    if (!p.sleeping && !beingPetted(p, now)) expr.show(pk(p), joy ? 'petted' : 'liked', now);
    return;
  }
  const thing = close || trek.thingAt(x, y);
  if (!thing) return;  // the ground: nothing. It finds its own way.
  if (trek.point(thing, now)) { sfx('tap'); expr.show(pk(p), 'ack', now); }
}

// ---------------------------------------------------------------- scenes picker
const sceneRect = (i) => ({ x: 63 + (i % 3) * 116, y: 92 + Math.floor(i / 3) * 112, s: 96 });
function renderScenes() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('SCENES', 44, 3, UI.UI_INK);
  const cur = game.player.scene;
  const items = [...SCENES.map((s, i) => ({ i, name: s.name })), { i: -1, name: 'AUTO' }];
  items.forEach((it, k) => {
    const r = sceneRect(k);
    g.save();
    g.beginPath(); g.arc(r.x + r.s / 2, r.y + r.s / 2, r.s / 2, 0, Math.PI * 2); g.clip();
    if (it.i >= 0) g.drawImage(sceneCanvas(it.i), r.x, r.y, r.s, r.s);
    else { fillRect(r.x, r.y, r.s, r.s, '#d8d2bd'); emoji('✨', r.x + r.s / 2, r.y + r.s / 2, 34); }
    g.restore();
    strokeCircle(r.x + r.s / 2, r.y + r.s / 2, r.s / 2, it.i === cur ? UI.UI_BAR_OK : UI.UI_INK, it.i === cur ? 5 : 2);
    ctext(it.name.toUpperCase(), r.y + r.s + 2, 1.3, UI.UI_INK, r.x + r.s / 2);
  });
}
function scenesTap(x, y) {
  for (let k = 0; k <= SCENES.length; k++) {
    const r = sceneRect(k);
    if (Math.hypot(x - (r.x + r.s / 2), y - (r.y + r.s / 2)) <= r.s / 2) {
      game.player.scene = k < SCENES.length ? k : -1;
      game.save();
      sfx('tap');
      goTo('world');
      return;
    }
  }
  goHome();
}

// ---------------------------------------------------------------- nest
function renderNest(now) {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('NEST', 56, 3, UI.UI_INK);
  fillEllipse(CX, 250, 90, 30, '#b48a55');
  fillEllipse(CX, 244, 76, 22, '#8a6a3a');
  const ready = game.nestReady(), full = game.roomLeft() < 1;
  if (ready) drawMap('EGG', CX - 48, 140 + Math.sin(now / 300) * 3, 3);
  if (full) { ctext(`No room: ${game.ownedCount()}/${RULES.maxOwned} Pokemon`, 296, 1.8, UI.UI_INK); ctext('Put one in the PC first', 322, 1.5, GREY); }
  else if (ready) {
    ctext('A new egg is waiting!', 296, 2, UI.UI_INK);
    fillRound(123, 330, 220, 52, 14, UI.UI_BAR_OK);
    ctext('TAKE EGG', 346, 2.2, '#fff');
  } else if (game.player.registeredCount() === 0) ctext('Hatch your first egg first', 300, 1.8, UI.UI_INK);
  else {
    const s = game.nestWaitS();
    ctext('Next egg in', 290, 1.8, UI.UI_INK);
    ctext(`${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`, 316, 3, UI.UI_INK);
  }
  backSign(414);
}
function nestTap(x, y) {
  if (game.nestReady() && x >= 123 && x <= 343 && y >= 330 && y <= 382) {
    const egg = game.takeNestEgg();
    sfx('hatch');
    goTo('pasture');
    openCare(egg);
    toast('The egg is in the pasture');
    return;
  }
  goHome();
}

function drawPlayground() {  // training happens in the current scene
  g.drawImage(sceneCanvas(currentScene()), 0, 0);
  fillRect(0, 0, W, W, 'rgba(255,255,255,0.15)');
}
// ---------------------------------------------------------------- training menu: pick an exercise
const TRAIN_TILES = [['hp', 'HP', ''], ['atk', 'ATTACK', '+ SP.ATK'], ['def', 'DEFENSE', '+ SP.DEF'], ['spe', 'SPEED', '']]
  .map(([stat, label, also], i) => ({ stat, label, also, x: CX - 150 + (i % 2) * 154, y: 126 + Math.floor(i / 2) * 112, w: 146, h: 102 }));
function openTraining(p) { ui.trainUid = p.uid; ui.screen = 'train'; }
function renderTrainMenu() {
  const p = petByUid(ui.trainUid);
  if (!p || p.isEgg()) { goHome(); return; }
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('TRAINING', 34, 2.6, UI.UI_INK);
  const t = RULES.training, why = p.whyCantTrain();
  ctext(`${petName(p)}  Lv.${p.level()}`, 66, 1.7, DEX[p.speciesId].accent);
  ctext(`POINTS ${p.trainingUsed()}/${t.totalCap}   ENERGY ${p.energy}`, 92, 1.5, UI.UI_INK);
  for (const b of TRAIN_TILES) {
    const pts = p.train[b.stat];
    fillRound(b.x, b.y, b.w, b.h, 16, why ? '#e6e1d2' : '#fff');
    strokeRound(b.x, b.y, b.w, b.h, 16, why ? UI.UI_TRACK : STAT_COL[b.stat], 3);
    const cx = b.x + b.w / 2;
    ctext(b.label, b.y + (b.also ? 8 : 14), 2, UI.UI_INK, cx);
    if (b.also) ctext(b.also, b.y + 27, 1.25, UI.UI_INK, cx);
    ctext(MINIGAMES[b.stat].name, b.y + 42, 1.2, GREY, cx);
    fillRound(b.x + 18, b.y + 60, b.w - 36, 10, 4, UI.UI_TRACK);
    if (pts) fillRound(b.x + 18, b.y + 60, Math.max(5, ((b.w - 36) * pts) / t.statCap), 10, 4, STAT_COL[b.stat]);
    ctext(pts >= t.statCap ? 'MAX (XP only)' : `${pts}/${t.statCap}`, b.y + 78, 1.3, UI.UI_INK, cx);
  }
  ctext(why || `each session: ${t.energy} energy`, 360, 1.5, why ? UI.UI_BAR_BAD : GREY);
}
function trainMenuTap(x, y) {
  const p = petByUid(ui.trainUid), b = TRAIN_TILES.find((r) => inBox(r, x, y));
  if (b && p) { startTraining(p, b.stat); return; }
  goHome();
}

// ---------------------------------------------------------------- training sessions
// The exercise itself is in minigames.js, its drawing in trainui.js.
const TRAIN_EXIT = { x: CX, y: 420, r: 22 };
function startTraining(p, stat) {
  const why = p.whyCantTrain();
  if (why) { toast(why); sfx('deny'); return; }
  startEffort();
  p.startTraining();  // energy is paid now: leaving early gives nothing back
  getMon(p.speciesId, p.shiny, 'b'); if (MINIGAMES[stat].helper) getMon(MINIGAMES[stat].helper, false);
  goHome();
  ui.train = { uid: p.uid, stat, game: MINIGAMES[stat].make(), last: millis(), result: null, resultAt: 0 };
}
// shared result box for every training session
const STAT_NAME = { hp: 'HP', atk: 'ATTACK', def: 'DEFENSE', spe: 'SPEED' };
function trainingResult(r, p, detail) {
  const won = r.points && r.full && p.train[r.stat] >= RULES.training.statCap;  // to the top just now: a badge
  fillRound(73, 108, 320, 206, 20, 'rgba(255,255,255,0.94)');
  strokeRound(73, 108, 320, 206, 20, UI.UI_INK);
  if (won) { badge(r.stat, CX, 76, 34); }
  ctext(`${r.rating.toUpperCase()}!`, 122, 3, r.rating === 'excellent' ? UI.UI_BAR_OK : r.rating === 'good' ? UI.UI_BAR_WARN : UI.UI_INK);
  ctext(detail, 156, 1.5, UI.UI_INK);
  ctext(r.points ? `${STAT_NAME[r.stat]} TRAINING +${r.points}` : 'NO TRAINING POINTS LEFT', 184, 1.8, r.points ? UI.UI_BAR_BAD : UI.UI_INK);
  const t = RULES.training;
  ctext(`${STAT_NAME[r.stat]} ${p.train[r.stat]}/${t.statCap}   TOTAL ${p.trainingUsed()}/${t.totalCap}`, 208, 1.5, UI.UI_INK);
  ctext(xpLine(r, p), 236, 1.8, r.gained ? UI.UI_BAR_OK : UI.UI_INK);
  const note = won && !r.learned.length ? `${BADGE[r.stat][0]}! ${STAT_NAME[r.stat]} is fully trained` : r.learned.length ? `New attack: ${r.learned.join(', ')}` : r.full === 'total' ? 'All training potential used. XP still counts.' : r.full === 'stat' ? `${STAT_NAME[r.stat]} is at its limit. XP still counts.` : `Energy -${t.energy}`;
  ctext(note, 266, r.learned.length || won ? 1.5 : 1.25, r.learned.length ? '#7a5cf0' : won ? BADGE[r.stat][1] : '#6c6a72');
}
function renderTraining(now) {
  const t = ui.train, p = petByUid(t.uid);
  if (!p) { ui.train = null; return; }
  const mon = getMon(p.speciesId, p.shiny, 'b'), front = monOf(p), dt = now - t.last;
  t.last = now;
  if (mon && front && !t.result) t.game.update(dt);  // waits for the sprites
  for (const e of t.game.events.splice(0)) sfx({ tap: 'tap', good: 'eat', perfect: 'play', miss: 'tap', bad: 'deny' }[e]);
  if (t.game.done && !t.result) {
    t.result = p.finishTraining(t.stat, t.game.rating());
    t.resultAt = now;
    endEffort(p, 'trainings');
    sfx(t.result.rating === 'excellent' ? 'medal' : 'play');
  }
  drawPlayground();
  const help = MINIGAMES[t.stat].helper;
  DRAW[t.stat]({ game: t.game, mon, front, now, helper: help ? getMon(help, false) : null });
  if (t.result) {
    trainingResult(t.result, p, `${MINIGAMES[t.stat].name}  ${Math.round(100 * t.game.score())}%`);
    ctext('tap to continue', 292, 1.25, '#6c6a72');
    return;
  }
  if (t.game.state === 'ready') ctext(MINIGAMES[t.stat].hint, 396, 1.4, '#fff');
  fillCircle(TRAIN_EXIT.x, TRAIN_EXIT.y, 15, 'rgba(255,255,255,0.75)');
  ctext('x', TRAIN_EXIT.y - 10, 2, UI.UI_INK);
}
// presses count on touch-down, so timing feels exact
function trainingPress(x, y) {
  const t = ui.train;
  if (t.result) {
    if (millis() - t.resultAt > 700) { ui.train = null; const p = petByUid(t.uid); if (p) openTraining(p); }  // back to the menu
    return;
  }
  if (Math.hypot(x - TRAIN_EXIT.x, y - TRAIN_EXIT.y) <= TRAIN_EXIT.r) { ui.train = null; toast('Stopped: no reward'); return; }
  t.game.tap(x - GUARD_AT.x, y - (GUARD_AT.y - 34));
}

// ---------------------------------------------------------------- stat card
// Five pages (swipe between them), pictures first; what needs words or numbers is one tap deeper
// (ui.cardSub: about, numbers, auto). DESIGN.md §13. No text here is smaller than BIG.
const PG = { main: 0, level: 1, train: 2, moves: 3, medals: 4 }, CARD_PAGES = 5, BIG = 1.9;
const NAT = { x: 364, y: 140 }, PAL_AT = { x: 102, y: 134 }, BADGE_AT = [{ x: 364, y: 200 }, { x: 102, y: 200 }];  // trained to the top: at most two
const MORE = { x: 396, y: 306 }, HOLD_MS = 3000, TRAIN_BTN = { x: 133, y: 317, w: 200, h: 48 }, CARD_EVO = { x: 113, y: 310, w: 240, h: 52 }, CARD_TYPE = { x: 123, y: 58, w: 220, h: 40 };
const STAT_COL = { hp: UI.UI_BAR_OK, atk: UI.UI_BAR_BAD, def: PAL.B, spe: UI.UI_BAR_WARN };
const GREY = '#6c6a72';
const fit = (s, n, w) => Math.min(n, (n * w) / textW(s, n));
function thickBar(x, y, w, h, share, col) {
  fillRound(x, y, w, h, h / 2, '#ddd5c3');
  if (share > 0) fillRound(x, y, Math.max(h, w * Math.min(1, share)), h, h / 2, col);
}
function moreButton() { const b = MORE; fillCircle(b.x, b.y + 2, 23, 'rgba(0,0,0,0.18)'); fillCircle(b.x, b.y, 23, '#fff'); strokeCircle(b.x, b.y, 23, UI.UI_TRACK, 2); sign('dots', b.x, b.y, 14, UI.UI_INK); }
function kettlebell(x, y, r, c = GREY) { strokeCircle(x, y - r * 0.45, r * 0.42, c, r * 0.24); fillCircle(x, y + r * 0.3, r * 0.68, c); }
function flame(x, y, r) {
  fillCircle(x, y + r * 0.3, r * 0.66, '#e5562f'); fillTri(x, y - r, x - r * 0.6, y + r * 0.1, x + r * 0.6, y + r * 0.1, '#e5562f');
  fillCircle(x, y + r * 0.45, r * 0.36, '#ffc93c'); fillTri(x, y - r * 0.2, x - r * 0.33, y + r * 0.35, x + r * 0.33, y + r * 0.35, '#ffc93c');
}
function trophy(x, y, r) {
  for (const k of [-1, 1]) strokeCircle(x + k * r * 0.6, y - r * 0.35, r * 0.32, '#e0a21c', r * 0.16);
  fillRound(x - r * 0.6, y - r * 0.85, r * 1.2, r * 1.1, r * 0.35, '#ffc93c'); fillRect(x - r * 0.12, y + r * 0.2, r * 0.24, r * 0.45, '#e0a21c'); fillRound(x - r * 0.5, y + r * 0.6, r, r * 0.26, r * 0.1, '#e0a21c');
}
// how it is, without a word to read
function mainPage(p, d, now) {
  const name = `${p.shiny ? '*' : ''}${petName(p)}`;
  ctext(name, 32, fit(name, 3, 220), d.accent); ctext(`Lv ${p.level()}`, 64, 2.1, GREY);
  drawPmd(g, monOf(p), PMD_IDLE, CX, 218, now, true, false, 5);
  const kn = knownNature(p);  // its personality, or that there is something to find out
  if (kn) natureSign(p.nature, NAT.x, NAT.y, 22); else { fillCircle(NAT.x, NAT.y, 24, UI.UI_TRACK); ctext('?', NAT.y - 11, 2.6, GREY, NAT.x); }
  const pal = anyPet(friendOf(game.pals, p.uid));  // its best friend
  if (pal) { faceIn(pal.speciesId, pal.shiny, PAL_AT.x - 20, PAL_AT.y - 20); heartPic(PAL_AT.x + 21, PAL_AT.y - 20, 21); }
  badgesOf(p.train).forEach((k, i) => { const b = BADGE_AT[i]; badge(k, b.x, b.y, 21); });  // a tap says what it is for
  const w = weightAt(p); if (w) { fillCircle(w.x, w.y, 24, '#fff'); strokeCircle(w.x, w.y, 24, UI.UI_BAR_WARN, 3); kettlebell(w.x, w.y, 14, '#c98516'); }
  [['berry', p.fullness], ['ball', p.joy], ['bolt', p.energy], ['bubbles', p.hygiene]].forEach(([s, v], i) => meter(s, 118, 244 + i * 33, 200, v, 23));
  moreButton();
}
// where the kettlebell stands while it is overweight: a place no badge or friend has
const weightAt = (p) => (!p.overweight() ? null : badgesOf(p.train).length < 2 ? BADGE_AT[1] : anyPet(friendOf(game.pals, p.uid)) ? { x: 60, y: 254 } : PAL_AT);
function levelPage(p, d) {
  const need = p.xpNeeded(), final = d.evolvesTo === 0, ready = p.canEvolveNow();
  ctext(`Lv ${p.level()}`, 50, 6.4, UI.UI_INK);
  sign('star', 92, 146, 19); thickBar(120, 132, 260, 28, need ? p.xp / need : 1, UI.UI_BAR_OK);
  if (final) { faceIn(p.speciesId, p.shiny, CX - 40, 212, 2); ctext(STR.FINAL_FORM, 314, 2.2, UI.UI_INK); return; }
  faceIn(p.speciesId, p.shiny, 92, 212, 2); sign('next', CX, 252, 20, '#8b8794');
  fillRound(291, 209, 86, 86, 12, '#e4dccb'); strokeRound(291, 209, 86, 86, 12, UI.UI_INK, 1.6);
  const t = p.speciesId === 133 ? null : thumbs.get(d.evolvesTo);  // Eevee: nobody knows yet
  if (t) drawThumb(t, 294, 212, Math.min(3, 70 / Math.max(t.w, t.h)), true, 80); else ctext('?', 234, 5, UI.UI_INK, 334);
  if (ready) signButton(CARD_EVO, 'evolve', 'EVOLVE!', GOOD, '#fff', 2.5); else ctext(`Lv ${evolveLevel(p.speciesId)}`, 312, 2.6, UI.UI_INK, 334);
}
// ---- training: four thick bars, and passive training (DESIGN.md §10d): the player's choice, per Pokemon. Off
// until turned on; then only the stats switched on. It goes with the Pokemon wherever it lives and when it evolves.
const AUTO_MASTER = { x: 226, y: 266, w: 84, h: 42 }, AUTO_OPEN = { x: 76, y: 262, w: 144, h: 50 }, autoRow = (i) => ({ x: 83, y: 90 + i * 70, w: 300, h: 60 });
const AUTO_STATS = [['hp', 'HP'], ['atk', 'ATTACK'], ['def', 'DEFENSE'], ['spe', 'SPEED']];
function toggleSwitch(b, on, dim = false) {
  fillRound(b.x, b.y, b.w, b.h, b.h / 2, dim ? UI.UI_TRACK : on ? GOOD : '#b9b7c2');
  fillCircle(on ? b.x + b.w - b.h / 2 : b.x + b.h / 2, b.y + b.h / 2, b.h / 2 - 4, '#fff');
}
function trainPage(p) {
  const cap = RULES.training.statCap, away = inPasture(p);
  ctext('TRAINING', 36, 2.5, UI.UI_INK);
  AUTO_STATS.forEach(([k], i) => {
    const y = 98 + i * 45, v = p.train[k];
    badge(k, 90, y, 17); thickBar(120, y - 12, 210, 24, v / cap, BADGE[k][1]);
    if (v >= cap) sign('star', 356, y, 17); else text(String(v), 343, y - 11, 2.6, UI.UI_INK);
  });
  text('BY ITSELF', 82, 279, 2, UI.UI_INK); sign('next', 200, 287, 9, GREY); toggleSwitch(AUTO_MASTER, p.pt.on);
  moreButton();
  const b = TRAIN_BTN, label = boxed(p) ? 'IN THE PC' : away ? 'MAKE COMPANION' : 'TRAIN';  // training is for the companion
  fillRound(b.x, b.y, b.w, b.h, 16, away ? UI.UI_BAR_OK : UI.UI_BAR_BAD); const n = fit(label, 2.5, 180); ctext(label, b.y + b.h / 2 - 4.25 * n, n, '#fff');
}
function autoPage(p) {
  ctext('TRAINS BY ITSELF', 44, 2.2, UI.UI_INK);
  AUTO_STATS.forEach(([k, name], i) => {
    const r = autoRow(i);
    fillRound(r.x, r.y, r.w, r.h, 18, '#fff'); strokeRound(r.x, r.y, r.w, r.h, 18, UI.UI_TRACK);
    badge(k, r.x + 37, r.y + 30, 19); text(name, r.x + 73, r.y + 22, 2.1, UI.UI_INK); if (p.train[k] >= RULES.training.statCap) sign('star', r.x + 180, r.y + 30, 13);
    toggleSwitch({ x: r.x + 201, y: r.y + 9, w: 84, h: 42 }, p.pt[k], !p.pt.on);
  });
}
const flipAuto = (p, k) => { p.pt = { ...p.pt, [k]: !p.pt[k] }; p.save(); sfx('tap'); };
const ATTRS_SHOWN = ['hp', 'atk', 'spa', 'def', 'spd', 'spe'];
const ATTR_NAME = { hp: 'HP', atk: 'ATTACK', spa: 'SP.ATK', def: 'DEFENSE', spd: 'SP.DEF', spe: 'SPEED' };
function numbersPage(p) {
  const top = Math.max(...ATTRS_SHOWN.map((k) => p.stat(k)));
  ctext('NUMBERS', 36, 2.5, UI.UI_INK);
  ATTRS_SHOWN.forEach((k, i) => {
    const y = 84 + i * 42, v = p.stat(k);
    text(ATTR_NAME[k], 74, y, 2, UI.UI_INK); text(String(v), 180, y - 2, 2.4, UI.UI_INK); thickBar(228, y - 1, 156, 20, v / top, STAT_COL[TRAINED_BY[k]]);
  });
  ctext(`TRAINED ${p.trainingUsed()} OF ${RULES.training.totalCap}`, 344, BIG, GREY);
}
// its combat type and the attacks it uses by itself in battle
const moveBox = (i) => ({ x: 73, y: 108 + i * 84, w: 320, h: 72 });
function movesPage(p) {
  if (v2()) {
    if (ui.kit && ui.kit.uid !== p.uid) ui.kit = null;
    V2.drawMoves(p, `${petName(p)}  Lv.${p.level()}`, ui.kit);
    if (ui.kit) return;
  } else {
    ctext('MOVES', 32, 2.5, UI.UI_INK);
    moveSlots(p.speciesId).forEach(({ move: m, level }, i) => {
      const r = moveBox(i), y = r.y + r.h / 2, off = p.level() < level, big = m.kind === 'charged', tag = off ? `Lv ${level}` : '';
      fillRound(r.x, r.y, r.w, r.h, 18, off ? '#e6e1d2' : '#fff'); strokeRound(r.x, r.y, r.w, r.h, 18, off ? UI.UI_TRACK : TYPE_COL[m.type], 3);
      g.globalAlpha = off ? 0.45 : 1; typeIcon(m.type, r.x + 40, y, 23); g.globalAlpha = 1;
      const n = fit(m.name, 2.4, off || big ? 172 : 225); text(m.name, r.x + 77, y - 4.25 * n, n, off ? GREY : UI.UI_INK);
      if (off) text(tag, r.x + r.w - 12 - textW(tag, BIG), y - 8, BIG, UI.UI_BAR_BAD); else if (big) { fillCircle(r.x + 287, y, 20, '#7a5cf0'); sign('star', r.x + 287, y, 13, '#ffe27a', true); }
    });
  }
  if (p.needsType()) { button(CARD_TYPE, 'CHOOSE ITS TYPE', UI.UI_BAR_BAD, 2); return; }
  const ty = p.ctype.toUpperCase(), w = textW(ty, 2) + 46;
  fillRound(CX - w / 2, 62, w, 32, 16, TYPE_COL[p.ctype]); typeIcon(p.ctype, CX - w / 2 + 17, 78, 12); text(ty, CX - w / 2 + 35, 70, 2, '#fff');
}
function movesPageTap(p, x, y) {
  if (!v2()) {  // what kind of attack it is
    const q = moveSlots(p.speciesId).find((_, i) => inBox(moveBox(i), x, y)); if (!q) return false;
    const m = q.move; toast(p.level() < q.level ? `It learns this at Lv.${q.level}` : `${m.kind === 'charged' ? 'Big attack' : 'Basic attack'}${p.ctype === m.type ? ', its own type: +10%' : ''}`); sfx('tap'); return true;
  }
  const r = V2.movesTap(p, ui.kit, x, y); if (!r) return false;
  if (r.say) { toast(r.say); sfx('deny'); } else sfx(r.kit ? 'play' : 'tap');
  if (r.open !== undefined) ui.kit = { uid: p.uid, slot: r.open, page: 0 };
  if (r.page !== undefined) ui.kit.page = r.page;
  if (r.close) ui.kit = null;
  if (r.kit !== undefined) { p.kit = r.kit; p.save(); ui.kit = null; }
  return true;
}
// ---- medals: a tap says in words what one is for
const medalAt = (i) => ({ x: 86 + (i % 4) * 98, y: 124 + Math.floor(i / 4) * 96 }), WINS_AT = { x: 160, y: 316 }, STREAK_AT = { x: 290, y: 316 };
function medalsPage(p) {
  ctext('MEDALS', 36, 2.6, UI.UI_INK);
  for (let i = 0; i < MED_COUNT; i++) {
    const { x, y } = medalAt(i), ok = p.hasMedal(1 << i);
    if (ok) { fillTri(x - 22, y + 50, x - 4, y + 22, x + 2, y + 34, '#d0483a'); fillTri(x + 22, y + 50, x + 4, y + 22, x - 2, y + 34, '#d0483a'); }
    fillCircle(x, y, 38, ok ? '#d99a16' : '#d8cfbc'); fillCircle(x, y, 32, ok ? '#ffd35a' : '#e6dfcf');
    g.globalAlpha = ok ? 1 : 0.38;
    if (i < 3) ctext(['10', '25', '50'][i], y - 12, 3, UI.UI_INK, x);
    else if (i === 4) { flame(x, y - 4, 20); ctext('7', y + 1, BIG, UI.UI_INK, x); }
    else if (i === 7) kettlebell(x, y, 19, UI.UI_INK);
    else sign({ 3: 'berry', 5: 'heart', 6: 'evolve' }[i], x, y, 19);
    g.globalAlpha = 1;
  }
  trophy(WINS_AT.x - 24, WINS_AT.y, 22); text(String(p.battleWins || 0), WINS_AT.x + 8, WINS_AT.y - 13, 3, UI.UI_INK);
  flame(STREAK_AT.x - 20, STREAK_AT.y - 1, 22); text(String(p.streak), STREAK_AT.x + 10, STREAK_AT.y - 13, 3, UI.UI_INK);
}
const ageText = (p) => { const d = Math.floor(p.ageMinutes / 1440), h = Math.floor((p.ageMinutes % 1440) / 60); return d ? `${d}d ${h}h` : `${h}h`; };
function aboutPage(p, d) {
  const name = `${p.shiny ? '*' : ''}${petName(p)}`;
  ctext(name, 34, fit(name, 2.8, 220), d.accent); if (p.nick) ctext(d.name, 66, 2, GREY);
  sign('heart', 100, 122, 16); thickBar(128, 110, 240, 24, p.bond / 100, C(0xd4, 0x52, 0x7e));
  kettlebell(100, 166, 14, p.overweight() ? '#c98516' : GREY); thickBar(128, 154, 240, 24, p.weight / 100, p.overweight() ? UI.UI_BAR_WARN : '#8b8794');
  [['FAVORITE', p.berryKnown ? '' : '?'], ['AGE', ageText(p)], ['SLIP-UPS', String(p.careMistakes)], ['BEST STREAK', String(p.bestStreak)]].forEach(([a, b], i) => {
    const y = 204 + i * 38;
    text(a, 94, y, 2, GREY); if (b) text(b, 372 - textW(b, 2.2), y - 1, 2.2, UI.UI_INK); else sign('berry', 356, y + 8, 14, p.lovesBerry(0) ? '#d0483a' : p.lovesBerry(1) ? '#4a7fc5' : '#5a9a3c', true);
  });
}
const SUBS = { about: aboutPage, numbers: numbersPage, auto: autoPage };
function renderCard(now) {
  const p = cardPet();
  if (!p || p.isEgg()) { goHome(); return; }
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const d = DEX[p.speciesId];
  if (SUBS[ui.cardSub]) SUBS[ui.cardSub](p, d);
  else {
    [mainPage, levelPage, trainPage, movesPage, medalsPage][ui.cardPage](p, d, now);
    for (let i = 0; i < CARD_PAGES; i++) {
      const x = CX + (i - (CARD_PAGES - 1) / 2) * 26;
      if (i === ui.cardPage) fillCircle(x, 378, 6, UI.UI_INK); else strokeCircle(x, 378, 5, UI.UI_INK, 1.6);
    }
  }
  backSign(411);
}
const inBox = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function cardTap(x, y) {
  const p = cardPet(), pg = ui.cardPage, near = (b, r) => Math.hypot(x - b.x, y - b.y) < r, say = (s) => { toast(s); sfx('tap'); };
  if (ui.cardSub) {
    const i = ui.cardSub === 'auto' ? AUTO_STATS.findIndex((_, n) => inBox(autoRow(n), x, y)) : -1;
    if (y > 385) { ui.cardSub = ''; sfx('tap'); } else if (ui.cardSub === 'about' && y < 88) openRename(p);
    else if (i >= 0) { if (p.pt.on) flipAuto(p, AUTO_STATS[i][0]); else { toast('Turn BY ITSELF on first'); sfx('deny'); } }
    return;
  }
  if (pg === PG.moves && !(p.needsType() && !ui.kit && y < 100) && movesPageTap(p, x, y)) return;
  if (y > 388) { goHome(); return; }  // BACK; a tap beside something never closes the card
  if ((pg === PG.main || pg === PG.train) && near(MORE, 36)) { ui.cardSub = pg === PG.main ? 'about' : 'numbers'; sfx('tap'); return; }
  if (pg === PG.main) {
    if (y < 88) { openRename(p); return; }
    const pal = anyPet(friendOf(game.pals, p.uid)), bg = badgesOf(p.train).find((_, i) => near(BADGE_AT[i], 30)), w = weightAt(p);
    if (w && near(w, 30)) say('Too heavy! Training helps');
    else if (pal && near(PAL_AT, 34)) say(`Best friends with ${petName(pal)}!`);
    else if (bg) say(`${BADGE[bg][0]}! ${STAT_NAME[bg]} is fully trained`);
    else if (near(NAT, 34)) say(knownNature(p)?.line || 'Care for it to find out!');
  } else if (pg === PG.level) {
    const need = p.xpNeeded();
    if (y > 120 && y < 172) say(need ? `${p.xp} of ${need} XP` : 'Top level reached');
    else if (p.canEvolveNow() && inBox(CARD_EVO, x, y)) {  // also after "Keep form"
      if (p.away) { toast('It can evolve when it is home'); return; }
      if (boxed(p)) { toast('Take it out of the PC first'); return; }
      if (inPasture(p)) { toast('Make it your companion first'); return; }
      goTo('world');
      openCare(p); ui.choiceKind = 1; ui.choiceUntil = millis() + 12000;
    }
  } else if (pg === PG.train) {
    if (inBox(AUTO_MASTER, x, y)) { flipAuto(p, 'on'); if (p.pt.on && !AUTO_STATS.some(([k]) => p.pt[k])) ui.cardSub = 'auto'; }  // on, but nothing chosen yet
    else if (inBox(AUTO_OPEN, x, y)) { ui.cardSub = 'auto'; sfx('tap'); }
    else if (inBox(TRAIN_BTN, x, y)) {
      if (p.away) { toast('It trains when it is home'); return; }
      goHome();
      if (boxed(p)) openPc(p.uid); else if (inPasture(p)) makeCompanion(p);
      else { openTraining(p); if (p.trainingUsed() >= RULES.training.totalCap) toast('Fully trained: it still gets XP'); }
    }
  } else if (pg === PG.moves) { if (p.needsType() && inBox(CARD_TYPE, x, y)) { sfx('tap'); openType(p); } }
  else {
    const i = Array.from({ length: MED_COUNT }, (_, k) => k).findIndex((k) => near(medalAt(k), 44));
    if (i >= 0) say(`${MEDALS.desc[i]}${p.hasMedal(1 << i) ? '!' : ': not yet'}`);
    else if (near(WINS_AT, 44)) say(`Won ${p.battleWins || 0}, lost ${p.battleLosses || 0}`);
    else if (near(STREAK_AT, 44)) say(`${p.streak} days in a row`);
  }
}

// ---------------------------------------------------------------- one-time message after the v4 save upgrade
function renderPastureNews() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('NEW: THE PASTURE', 48, 2.4, UI.UI_INK);
  pic('🌳', CX, 100, 54);
  const p = game.companion, n = game.pasture.length;
  [p ? `${petName2(p)} is your companion` : 'Choose a companion',
    n ? `${n} live${n > 1 ? '' : 's'} in the pasture now` : 'and has the habitat for itself'].forEach((l, i) => ctext(l, 142 + i * 24, 1.7, UI.UI_INK));
  ['Swipe left or right to visit it.', 'They eat, wash, sleep and play alone.', 'You only refill the feeder: tap it.', 'Tap a Pokemon there to swap.'].forEach((l, i) => ctext(l, 206 + i * 22, 1.5, GREY));
  ctext('The Pokedex is in Apps. Nothing was lost.', 310, 1.35, GREY);
  fillRound(163, 366, 140, 42, 12, UI.UI_BAR_OK);
  ctext('OK', 378, 2.2, '#fff');
}
const petName2 = (p) => (p.isEgg() ? 'The egg' : petName(p));
function renderCombatNews() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('NEW: TYPES & ATTACKS', 48, 2.1, UI.UI_INK);
  ['fire', 'water', 'grass', 'electric', 'psychic'].forEach((t, i) => typeIcon(t, 145 + i * 44, 100, 16));
  ['Every Pokemon has its own attacks:', 'a 2nd one at Lv.5, a charged one at Lv.10.', 'It uses them by itself.'].forEach((l, i) => ctext(l, 134 + i * 20, 1.4, UI.UI_INK));
  ['Each one fights with one type.', 'Before a fight you see what works well.'].forEach((l, i) => ctext(l, 206 + i * 20, 1.4, UI.UI_INK));
  const n = game.pets.filter((p) => p.needsType()).length;
  if (n) [`${n} of your Pokemon ${n > 1 ? 'have' : 'has'} two types:`, 'you choose which one, when you like.', 'Stats > MOVES, or before a fight.'].forEach((l, i) => ctext(l, 262 + i * 20, 1.4, i ? GREY : UI.UI_BAR_BAD));
  ctext('Levels, training and records are the same.', 334, 1.3, GREY);
  fillRound(163, 366, 140, 42, 12, UI.UI_BAR_OK);
  ctext('OK', 378, 2.2, '#fff');
}
function renderCapNews() {
  const above = game.player.news.above || [], top = RULES.growth.maxLevel;
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext(`NEW: TOP LEVEL ${top}`, 48, 2.3, UI.UI_INK);
  pic('🎒', CX, 100, 48);
  ['Every level and all XP are kept.', 'Later levels need a bit more XP.', 'The ladder has the same 30 opponents,', `with levels up to ${top}.`].forEach((l, i) => ctext(l, 136 + i * 20, 1.4, UI.UI_INK));
  if (above.length) {
    ctext(`Above Lv.${top}: nothing was taken away.`, 226, 1.35, UI.UI_BAR_BAD);
    above.slice(0, 3).forEach((e, i) => ctext(`${e.name || DEX[e.dex].name} stays Lv.${e.lv}`, 246 + i * 18, 1.35, UI.UI_INK));
  } else ['Dragonair now evolves at Lv.45.', 'Your records and unlocks are the same.'].forEach((l, i) => ctext(l, 232 + i * 20, 1.4, GREY));
  ctext('New in Apps: EXPLORE, to go on an', 304, 1.3, GREY);
  ctext('expedition, and the BAG for what you find.', 322, 1.3, GREY);
  fillRound(163, 366, 140, 42, 12, UI.UI_BAR_OK);
  ctext('OK', 378, 2.2, '#fff');
}
function renderMartNews() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('NEW: THE POKE MART', 48, 2.3, UI.UI_INK);
  drawMoney(game.player.news.money, CX, 88, 2.4, UI.UI_BAR_OK);
  ctext('to start with', 120, 1.3, GREY);
  ['Wins in battles and on expeditions earn', 'money; spare berries can be sold.', 'The MART (in Apps) sells toys, cushions,', 'basins and training equipment.'].forEach((l, i) => ctext(l, 146 + i * 20, 1.35, UI.UI_INK));
  ['ITEMS (in Apps) places them in the', 'habitat or the pasture. Your Pokemon', 'use them by themselves.'].forEach((l, i) => ctext(l, 236 + i * 20, 1.35, UI.UI_INK));
  ctext('Passive training is off until you allow', 304, 1.25, GREY);
  ctext('it: Stats > TRAINING.', 322, 1.25, GREY);
  fillRound(163, 366, 140, 42, 12, UI.UI_BAR_OK);
  ctext('OK', 378, 2.2, '#fff');
}
// what they did with the equipment while nobody watched: told once, short
function renderGearNews() {
  const n = game.player.news, list = n.list.filter((l) => game.pets.some((p) => p.uid === l.uid));
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('WHILE YOU WERE AWAY', 46, 2.1, UI.UI_INK);
  const h = Math.floor(n.mins / 60), mins = h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : h ? `${h} h ${n.mins % 60} min` : `${n.mins} min`;
  ctext(mins, 74, 1.4, GREY);
  const tot = (k) => list.reduce((a, l) => a + l[k], 0), parts = [];
  if (tot('fun')) parts.push(`played ${tot('fun')}x`);
  if (tot('rest')) parts.push(`rested ${tot('rest')}x`);
  if (tot('wash')) parts.push(`washed ${tot('wash')}x`);
  if (tot('train')) parts.push(`trained ${tot('train')}x`);
  ctext(parts.length ? `They ${parts.join(', ')}` : 'They took it easy', 104, 1.4, UI.UI_INK);
  const gains = list.filter((l) => Object.values(l.pts).some((v) => v > 0));
  gains.slice(0, 5).forEach((l, i) => {
    const p = game.pets.find((q) => q.uid === l.uid), y = 142 + i * 34;
    text(petName(p).slice(0, 11), 86, y, 1.6, DEX[p.speciesId].accent);
    text(Object.entries(l.pts).filter(([, v]) => v > 0).map(([k, v]) => `${STAT_NAME[k]} +${v}`).join('  '), 222, y + 2, 1.35, UI.UI_BAR_OK);
  });
  if (!gains.length) ctext('No new training points this time.', 150, 1.3, GREY);
  fillRound(163, 366, 140, 42, 12, UI.UI_BAR_OK);
  ctext('OK', 378, 2.2, '#fff');
}
function renderNews() {
  if (game.player.news.kind === 'mart') return renderMartNews();
  if (game.player.news.kind === 'gearAway') return renderGearNews();
  if (game.player.news.kind === 'cap') return renderCapNews();
  if (game.player.news.kind === 'combat') return renderCombatNews();
  if (game.player.news.kind === 'pasture') return renderPastureNews();
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('NEW: GROWTH', 44, 2.6, UI.UI_INK);
  ['Levels now come from battles', 'and training, not from age.', 'Your levels were recalculated:'].forEach((l, i) => ctext(l, 84 + i * 20, 1.5, UI.UI_INK));
  game.player.news.list.slice(0, 6).forEach((e, i) => {
    const y = 162 + i * 28;
    text((e.name || DEX[e.dex].name).slice(0, 11), 92, y, 1.7, DEX[e.dex].accent);
    text(`Lv.${e.was} > Lv.${e.now}`, 240, y, 1.7, UI.UI_INK);
  });
  ctext('Forms, medals and records are kept.', 342, 1.3, GREY);
  fillRound(163, 366, 140, 42, 12, UI.UI_BAR_OK);
  ctext('OK', 378, 2.2, '#fff');
}

// ---------------------------------------------------------------- Pokedex
const GAL_X = 73, GAL_Y = 84, GAL_CELL = 80;
function renderGallery(now) {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const pl = game.player;
  if (ui.galleryDetail) {
    const dex = ui.galleryDetail, d = DEX[dex], reg = pl.isRegistered(dex);
    const head = `N.${String(dex).padStart(3, '0')} ${pl.isShinyRegistered(dex) ? '*' : ''}${reg ? d.name : '???'}`;
    ctext(head, 56, textW(head, 3) <= 260 ? 3 : 2, reg ? d.accent : UI.UI_INK);
    if (ui.galleryPmd && ui.galleryPmd.loaded) drawPmd(g, ui.galleryPmd, PMD_IDLE, CX, 300, reg ? now : 0, true, !reg, 6);
    else { const t = thumbs.get(dex); if (t) drawThumb(t, CX - GAL_CELL, 135, 4, !reg); }
    ctext(STR.DETAIL_BACK, 408, 2, UI.UI_INK);
    return;
  }
  ctext(fmt(STR.POKEDEX_FMT, pl.registeredCount()), 36, 3, UI.UI_INK);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const dex = ui.galleryPage * 16 + r * 4 + c + 1;
    if (dex > 151) break;
    const x = GAL_X + c * GAL_CELL, y = GAL_Y + r * GAL_CELL, t = thumbs.get(dex);
    if (t) {
      drawThumb(t, x, y, 2, !pl.isRegistered(dex));
      if (pl.isShinyRegistered(dex)) text('*', x + 62, y + 4, 2, UI.UI_BAR_WARN);
    } else text(String(dex), x + 24, y + 32, 2, UI.UI_TRACK);
  }
  for (let i = 0; i < 10; i++) {
    if (i === ui.galleryPage) fillCircle(170 + i * 14, 436, 4, UI.UI_INK);
    else strokeCircle(170 + i * 14, 436, 3, UI.UI_INK, 1.2);
  }
}
function galleryTap(x, y) {
  if (ui.galleryDetail) { ui.galleryDetail = 0; ui.galleryPmd = null; return; }
  if (y < 72) { goHome(); return; }
  if (x < GAL_X || y < GAL_Y) return;
  const c = Math.floor((x - GAL_X) / GAL_CELL), r = Math.floor((y - GAL_Y) / GAL_CELL);
  if (c > 3 || r > 3) return;
  const dex = ui.galleryPage * 16 + r * 4 + c + 1;
  if (dex > 151) return;
  ui.galleryDetail = dex;
  ui.galleryPmd = null;
  PmdMon.fetch(dex, game.player.isShinyRegistered(dex)).then((m) => { if (ui.galleryDetail === dex) ui.galleryPmd = m; });
}

// ---------------------------------------------------------------- settings
const SET_ROWS = ['sound', 'faces', 'update', 'credits', 'reset'], setRow = (i) => ({ x: 103, y: 116 + i * 50, w: 260, h: 44 });
function renderSettings() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  if (ui.credits) {
    ctext('CREDITS', 50, 2.5, UI.UI_INK);
    [['Sprites and portraits:', GREY], ['PMD SpriteCollab', UI.UI_INK], ['CC BY-NC 4.0', UI.UI_INK], ['Every artist by name:', GREY], ['portrait-credits.txt', UI.UI_INK], ['sprite-credits.txt', UI.UI_INK], [`version ${BUILD}`, GREY]].forEach(([s, c], i) => ctext(s, 104 + i * 36, fit(s, 2, 330), c));
    backSign(411); return;
  }
  ctext('SETTINGS', 36, 2.4, UI.UI_INK);
  ctext(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }).replace(/^0(?=\d)/, ''), 66, 4, UI.UI_INK);
  const look = { sound: [audio.enabled ? 'SOUND ON' : 'SOUND OFF', audio.enabled ? GOOD : UI.UI_TRACK, audio.enabled ? '#fff' : UI.UI_INK], faces: ['PORTRAITS', '#fff', UI.UI_INK], update: ['UPDATE', '#fff', UI.UI_INK], credits: ['CREDITS', '#fff', UI.UI_INK], reset: ['RESET GAME', '#ead2cb', '#a5342a'] };
  SET_ROWS.forEach((k, i) => { const r = setRow(i), [s, bg, ink] = look[k]; fillRound(r.x, r.y, r.w, r.h, 15, bg); strokeRound(r.x, r.y, r.w, r.h, 15, UI.UI_TRACK); ctext(s, r.y + 14, 2, ink); });
  backSign(411);
  if (!ui.resetAsk) return;
  // starting over: only by holding, so it can't happen by tapping around
  const b = RESET_HOLD, k = touch && !touch.held && inBox(b, touch.x0, touch.y0) && inBox(b, touch.x, touch.y) ? Math.min(1, (millis() - touch.t0) / HOLD_MS) : 0;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.6)');
  fillRound(73, 118, 320, 236, 18, '#fff'); strokeRound(73, 118, 320, 236, 18, BAD, 4);
  ctext('START OVER?', 136, 2.4, BAD); ctext('Every Pokemon and all', 172, 1.5, UI.UI_INK); ctext('progress is lost for good.', 192, 1.5, UI.UI_INK);
  fillRound(b.x, b.y, b.w, b.h, 13, '#e9c4bf'); if (k > 0.03) fillRound(b.x, b.y, Math.max(26, b.w * k), b.h, 13, BAD);
  ctext('HOLD 3 SECONDS TO ERASE', b.y + 17, 1.4, k > 0.5 ? '#fff' : UI.UI_INK);
  signButton(RESET_NO, 'back', 'KEEP MY GAME', GOOD);
}
const RESET_HOLD = { x: 93, y: 220, w: 280, h: 46 }, RESET_NO = { x: 93, y: 282, w: 280, h: 54 };
function settingsTap(x, y) {
  if (ui.resetAsk) { if (!inBox(RESET_HOLD, x, y)) { ui.resetAsk = false; sfx('tap'); } return; }
  if (ui.credits) { if (y > 385) { ui.credits = false; sfx('tap'); } return; }
  const k = SET_ROWS[SET_ROWS.findIndex((_, i) => inBox(setRow(i), x, y))];
  if (k === 'faces') ui.screen = 'faces'; else if (k === 'sound') audio.setEnabled(!audio.enabled); else if (k === 'update') checkUpdate(true); else if (k === 'credits') ui.credits = true; else if (k === 'reset') ui.resetAsk = true;
  if (k) sfx('tap'); else if (y > 385) goHome();
}

// ---------------------------------------------------------------- portrait preview (from Settings)
// For looking at the portraits as they are: every emotion of a species at its real size,
// the chosen one enlarged, and what is shown when a species doesn't have it.
const FV = { grid: { x: 57, y: 236, pitch: 44 }, step: [{ x: 84, d: -10, s: '<<' }, { x: 140, d: -1, s: '<' }, { x: 326, d: 1, s: '>' }, { x: 382, d: 10, s: '>>' }], stepY: 348, shiny: { x: 158, y: 384, w: 150, h: 32 } };
function renderFaces() {
  const v = ui.faces, d = DEX[v.dex], want = FACES[v.pick], r = resolveFace(v.dex, v.shiny, want);
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('PORTRAITS', 30, 1.6, GREY);
  ctext(`N.${String(v.dex).padStart(3, '0')} ${d.name}${v.shiny ? ' *' : ''}`, 50, 2, UI.UI_INK);
  // the chosen emotion, as this species shows it
  const bx = CX - 60, by = 80;
  fillRound(bx - 5, by - 5, 130, 130, 10, '#fff'); strokeRound(bx - 5, by - 5, 130, 130, 10, UI.UI_INK, 2);
  if (!r.face || !drawFace(v.dex, v.shiny, r.face, bx, by, 3)) ctext(getFace(v.dex, v.shiny) || !faceCache.get(`${v.dex}${v.shiny ? 's' : ''}`) ? '...' : 'not loaded', by + 52, 1.4, GREY);
  ctext(want.toUpperCase(), 212, 1.5, UI.UI_INK);
  // all sixteen at their real size; the ones it lacks are empty
  for (let i = 0; i < FACES.length; i++) {
    const x = FV.grid.x + (i % 8) * FV.grid.pitch, y = FV.grid.y + Math.floor(i / 8) * FV.grid.pitch, has = hasFace(v.dex, v.shiny, FACES[i]);
    if (i === v.pick) fillRound(x - 3, y - 3, 46, 46, 6, UI.UI_BAR_WARN);
    if (!has || !drawFace(v.dex, v.shiny, FACES[i], x, y, 1)) { fillRect(x, y, 40, 40, '#dcd8c8'); if (!has) line(x + 8, y + 32, x + 32, y + 8, '#b9b4a2', 2); }
  }
  const n = FACES.filter((f) => hasFace(v.dex, v.shiny, f)).length;
  ctext(r.how === 'exact' ? `${n} of 16 emotions` : r.how === 'alt' ? `no ${want}: shows ${r.face}` : `no ${want}: Normal + symbol`, 328, 1.25, r.how === 'exact' ? GREY : UI.UI_BAR_BAD);
  for (const b of FV.step) { fillCircle(b.x, FV.stepY + 12, 19, UI.UI_TRACK); ctext(b.s, FV.stepY + 4, 1.7, UI.UI_INK, b.x); }
  ctext(`${v.dex} / 151`, FV.stepY + 5, 1.6, UI.UI_INK);
  const sb = FV.shiny;
  fillRound(sb.x, sb.y, sb.w, sb.h, 12, v.shiny ? UI.UI_BAR_WARN : '#fff'); strokeRound(sb.x, sb.y, sb.w, sb.h, 12, UI.UI_TRACK);
  ctext(v.shiny ? 'SHINY' : 'NORMAL', sb.y + 10, 1.5, UI.UI_INK);
  ctext('tap the top: back', 426, 1.15, GREY);
}
function facesTap(x, y) {
  const v = ui.faces;
  if (y < 72) { ui.screen = 'settings'; return; }
  const gx = Math.floor((x - FV.grid.x + 2) / FV.grid.pitch), gy = Math.floor((y - FV.grid.y + 2) / FV.grid.pitch);
  if (gx >= 0 && gx < 8 && gy >= 0 && gy < 2) { v.pick = gy * 8 + gx; sfx('tap'); return; }
  for (const b of FV.step) if (Math.hypot(x - b.x, y - FV.stepY - 12) <= 24) { v.dex = ((v.dex - 1 + b.d + 151 * 2) % 151) + 1; sfx('tap'); return; }
  if (inBox(FV.shiny, x, y)) { v.shiny = !v.shiny; sfx('tap'); }
}

// ---------------------------------------------------------------- render dispatch
function render(now) {
  g.save();
  g.beginPath(); g.arc(CX, CY, W / 2, 0, Math.PI * 2); g.clip();
  fillRect(0, 0, W, W, '#000');
  const cer = game.activeCeremony();
  if (game.starterPet()) renderStarterSelect();
  else if (game.player.news) renderNews();
  else if (ui.train) renderTraining(now);
  else if (ui.bath) renderBath(now);
  else if (cer) renderCeremony(cer, now);
  else if (ui.screen === 'apps') renderApps();
  else if (ui.screen === 'bag') renderBag();
  else if (ui.screen === 'mart') renderMart();
  else if (ui.screen === 'pc') renderPc(now);
  else if (ui.screen === 'explore') renderExplore();
  else if (ui.screen === 'trip') renderTrip(now);
  else if (ui.screen === 'train') renderTrainMenu();
  else if (ui.screen === 'battle') renderBattle(now);
  else if (ui.screen === 'type' && ui.type) renderType();
  else if (ui.screen === 'scenes') renderScenes();
  else if (ui.screen === 'nest') renderNest(now);
  else if (ui.screen === 'gallery') renderGallery(now);
  else if (ui.screen === 'card') renderCard(now);
  else if (ui.screen === 'settings') renderSettings();
  else if (ui.screen === 'faces') renderFaces();
  else if (ui.screen === 'cafe') renderCafe(now);
  else renderPlace(now);
  if (game.world.report && ui.screen === ui.home && !game.starterPet() && !game.player.news && !cer) drawReport();
  drawDiscovery(now);
  if (timeLeft(ui.toastUntil)) {
    const n = fit(ui.toast, BIG, 330), w = textW(ui.toast, n) + 28;
    fillRound(CX - w / 2, 54, w, 32, 16, 'rgba(42,42,54,0.9)');
    ctext(ui.toast, 69 - 4.25 * n, n, '#fff');
  }
  g.restore();
}

// ---- the player has got to know one: its personality, once, big and with a picture
function findOut(now) {
  const f = ui.found;
  if (f) { if (ui.screen !== ui.home || ![f.uid, f.mate || f.uid].every((u) => here().some((p) => p.uid === u))) ui.found = null; return; }  // it waits for the next time
  if (!(watching('world') || watching('pasture')) || ui.sel || ui.arrange || joining() || game.world.report || ui.choiceKind || ui.confirmUntil || touch || timeLeft(ui.toastUntil)) return;
  const p = here().find((q) => discoverable(q) && canPlay(q) && !playground.busy(q.uid) && !(expr.of(pk(q), now) && now - ui.lastTouch < 3000));
  if (p) { ui.found = { uid: p.uid, t0: now }; closeCare(); sfx('medal'); return; }
  const two = watching('pasture') && palNews(game.pals, here().filter((q) => canPlay(q)).map((q) => q.uid));  // two have become best friends
  if (two) { ui.found = { uid: two[0], mate: two[1], t0: now }; closeCare(); sfx('medal'); }
}
const FOUND = { x: 73, y: 74, w: 320, h: 318 }, FOUND_OK = { x: CX - 70, y: 336, w: 140, h: 42 };
// a framed portrait, d wide (2 px for each of its own)
function bigFace(p, kind, x, y) {
  fillRound(x, y, 92, 92, 16, '#fff'); strokeRound(x, y, 92, 92, 16, UI.UI_INK, 2);
  const face = lookOf(p.speciesId, p.shiny, kind, !!getFace(p.speciesId, p.shiny)).face;
  if (!face || !drawFace(p.speciesId, p.shiny, face, x + 6, y + 6, 2)) { const th = thumbs.get(p.speciesId); if (th) drawThumb(th, x + 6, y + 6, 2, false, 80); }
}
const PAL_COL = '#e0527e';
function drawBestFriends(f, now) {
  const p = petByUid(f.uid), q = petByUid(f.mate); if (!p || !q) return;
  const t = now - f.t0, B = FOUND, near = 1 - Math.min(1, t / 500);  // they come together, then the heart
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.5)');
  fillRound(B.x, B.y, B.w, B.h, 24, '#fffdf4'); strokeRound(B.x, B.y, B.w, B.h, 24, PAL_COL, 5);
  bigFace(p, 'bestie', Math.round(CX - 108 - near * 24), 98); bigFace(q, 'bestie', Math.round(CX + 16 + near * 24), 98);
  if (t > 400) heartPic(CX, 146, 44 * Math.min(1, (t - 400) / 200) + 3 * Math.sin(now / 220));
  const name = `${petName(p)} and ${petName(q)}`; ctext(name, 214, Math.min(1.8, (1.8 * 280) / textW(name, 1.8)), UI.UI_INK);
  ctext('BEST FRIENDS!', 246, 2.9, PAL_COL); ctext('They like to be together.', 292, 1.5, GREY);
  yesButton(FOUND_OK, 'OK');
}
function drawDiscovery(now) {
  if (ui.found && ui.found.mate) { drawBestFriends(ui.found, now); return; }
  const f = ui.found, p = f && petByUid(f.uid), n = p && natureOf(p); if (!n) return;
  const t = now - f.t0, B = FOUND, pop = Math.min(1, t / 260), k = 1 + 0.12 * Math.sin(pop * Math.PI);
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.5)');
  fillRound(B.x, B.y, B.w, B.h, 24, '#fffdf4'); strokeRound(B.x, B.y, B.w, B.h, 24, n.col, 5);
  bigFace(p, n.mind, CX - 46, 92);
  natureSign(p.nature, CX + 50, 176, 27 * pop * k);
  const name = `${petName(p)} is`; ctext(name, 212, Math.min(1.9, (1.9 * 270) / textW(name, 1.9)), UI.UI_INK);
  ctext(`${n.word}!`, 240, 3.6, n.col); ctext(n.line, 292, 1.5, GREY);
  yesButton(FOUND_OK, 'OK');
}

// ---------------------------------------------------------------- input
function petAt(x, y) {  // topmost pet whose sprite box contains the point
  let best = null;
  const far = ui.home === 'pasture';
  for (const p of here()) {
    const a = actors.get(p.uid);
    if (!a) continue;
    const m = monOf(p), s = m ? worldScale(m, far) : 2.5;
    const idle = m && m.acts[PMD_IDLE];
    const h = idle ? (idle.base || idle.h) * s : far ? 48 : 75, w = idle ? idle.w * s : far ? 44 : 80;
    if (x > a.x - w / 2 - 8 && x < a.x + w / 2 + 8 && y > a.y - h - 8 && y < a.y + 10)
      if (!best || a.y > actors.get(best.uid).y) best = p;
  }
  return best;
}

function pastureTap(x, y) {
  if (ui.arrange) { arrangeTap(x, y); return; }
  const p = selected();
  if (p && !p.isEgg()) {
    if (inBox(VISIT.stats, x, y)) { sfx('tap'); closeCare(); openCard(p); return; }
    if (inBox(VISIT.choose, x, y)) { makeCompanion(p); return; }
  }
  if (!p && dockTap(x, y)) return;
  if (Math.abs(x - FEEDER.x) <= FEEDER.w / 2 + 6 && y >= FEEDER.y - FEEDER.h - 8 && y <= FEEDER.y + 8) {
    const n = game.refillFeeder();
    toast(n ? 'The feeder is full again!' : 'The feeder is already full');
    sfx(n ? 'eat' : 'tap');
    return;
  }
  const hit = petAt(x, y), item = !hit && gearAt('yard', x, y);
  if (item) { suggestGear('yard', item); return; }  // a piece of equipment: somebody may go and use it
  if (!hit) { if (!p) touchGround('yard', x, y); closeCare(); return; }
  if (hit.isEgg()) { hit.eggTap(); sfx('tap'); openCare(hit); } else if (hit.uid === ui.sel) petPet(hit);
  else { openCare(hit); sfx('tap'); }
}
function dockTap(x, y) {
  if (Math.hypot(x - DOCK_APPS.x, y - DOCK_APPS.y) <= DOCK_APPS.r + 6) { sfx('tap'); openApps(); return true; }
  if (ui.home !== 'cafe' && game.nestReady() && Math.hypot(x - DOCK_NEST.x, y - DOCK_NEST.y) <= DOCK_NEST.r + 6) { sfx('tap'); ui.screen = 'nest'; return true; }
  if (Math.hypot(x - DOCK_GO.x, y - DOCK_GO.y) <= DOCK_GO.r + 6) { sfx('tap'); goTo(ui.home === 'world' ? 'pasture' : 'world'); return true; }
  return false;
}

function worldTap(x, y) {
  if (ui.arrange) { arrangeTap(x, y); return; }
  const p = selected();
  if (ui.choiceKind && p) {
    const b1 = x >= 93 && x <= 373 && y >= 170 && y <= 222, b2 = x >= 93 && x <= 373 && y >= 232 && y <= 284;
    if (ui.choiceKind === 1) {
      if (b1) { evoFrom.set(p.uid, monOf(p)); p.evolve(); }
      else if (b2) p.declineEvolve();
    } else if (b1) p.startFarewell();
    else if (b2) p.declineFarewell();
    ui.choiceKind = 0;
    return;
  }
  if (p) {  // care buttons
    const i = careButtonAt(p, x, y);
    if (i >= 0) { careTap(p, i); return; }
    if (inDecide(p, x, y)) {
      if (p.wantEvolveButton()) ui.choiceKind = 1;
      else if (p.canRunawayNow()) { p.startRunaway(); return; }
      else ui.choiceKind = 2;
      ui.choiceUntil = millis() + 12000; return;
    }
    if (!p.isEgg() && !deciding(p) && inBox(TO_PASTURE, x, y)) { sendToPasture(p); return; }
  }
  if (!p && (needTap(x, y) || dockTap(x, y))) return;
  const pile = pileAt(x, y);
  if (pile >= 0) { scoopPile(pile); return; }
  const item = !petAt(x, y) && !(!p && !game.companion && inBox(CHOOSE, x, y)) && gearAt('home', x, y);
  if (item) { suggestGear('home', item); return; }  // a piece of equipment: the companion may go and use it
  if (!p && !game.companion) { if (inBox(CHOOSE, x, y)) { sfx('tap'); goTo('pasture'); } return; }
  if (!p && game.companion.away) { if (inBox(CHOOSE, x, y)) { sfx('tap'); goTo('trip'); } return; }
  const hit = petAt(x, y);
  if (hit) {
    if (hit.isEgg()) { hit.eggTap(); sfx('tap'); openCare(hit); return; }
    if (hit.uid === ui.sel) petPet(hit);
    else { openCare(hit); sfx('tap'); }
    return;
  }
  if (!p) touchGround('home', x, y);
  closeCare();  // tapped the ground
}

function onTap(x, y) {
  ui.lastTouch = millis();
  const st = game.starterPet();
  if (st) {
    const i = STARTERS.findIndex((_, k) => inBox(starterRow(k), x, y));
    if (i >= 0) { st.chooseStarter(STARTERS[i]); openCare(st); sfx('tap'); }
    return;
  }
  if (game.player.news) { if (y > 350) { game.dismissNews(); sfx('tap'); } return; }
  if (game.activeCeremony()) return;
  if (ui.found) { if (millis() - ui.found.t0 > 900) { const p = petByUid(ui.found.uid); if (ui.found.mate) { told(game.pals, ui.found.uid, ui.found.mate); game.save(); } else if (p) { p.natKnown = true; p.save(); } ui.found = null; sfx('tap'); } return; }
  if (game.world.report && ui.screen === ui.home) {
    const j = ui.join && ui.join.kind === 'guest' ? ui.join : null;
    if (j && j.phase === 'arrive') { j.scene.skip(millis(), 'ask'); return; }  // a tap: the card at once
    if (j && j.phase !== 'ask') { endJoin(); return; }                     // a tap ends the goodbye
    if (game.world.report.guest) {  // the friend it brought along: yes or no, then the report
      if (inBox(JOIN_YES, x, y)) guestAnswer(true); else if (inBox(JOIN_NO, x, y)) guestAnswer(false);
      return;
    }
    game.dismissReport(); sfx('tap'); return;
  }
  switch (ui.screen) {
    case 'explore': return exploreTap(x, y);
    case 'trip': return tripTap(x, y);
    case 'apps': return appsTap(x, y);
    case 'bag': return bagTap(x, y);
    case 'mart': return martTap(x, y);
    case 'pc': return pcTap(x, y);
    case 'train': return trainMenuTap(x, y);
    case 'battle': return battleTap(x, y);
    case 'type': return typeTap(x, y);
    case 'scenes': return scenesTap(x, y);
    case 'nest': return nestTap(x, y);
    case 'gallery': return galleryTap(x, y);
    case 'settings': return settingsTap(x, y);
    case 'faces': return facesTap(x, y);
    case 'card': return cardTap(x, y);
    case 'pasture': return pastureTap(x, y);
    case 'cafe': return cafeTap(x, y);
    default: return worldTap(x, y);
  }
}

function onSwipeV(dir) {  // dir +1 = down
  if (ui.bath || ui.cafe || ui.found) return;
  ui.confirmUntil = 0;
  if (ui.arrange) return;
  if (ui.screen === 'type' || (ui.screen === 'battle' && ui.bt && ui.bt.phase !== 'pick')) return;
  if (game.starterPet() || game.player.news || ui.train || game.activeCeremony()) return;
  if (ui.screen !== ui.home) { if (ui.screen === 'card' && dir > 0) return; goHome(); return; }
  if (dir > 0) { ui.screen = 'settings'; return; }
  const p = selected() || game.companion;
  if (p && !p.isEgg()) openCard(p); else needCompanion();
}

function onSwipe(dir) {  // dir +1 = right
  if (ui.bath || ui.cafe || ui.found) return;
  ui.confirmUntil = 0;
  if (ui.arrange) return;
  if (ui.screen === 'mart') { martPage(dir > 0 ? -1 : 1); return; }
  if (ui.screen === 'pc') { pcPage(dir > 0 ? -1 : 1); return; }
  if (ui.screen === 'type' || (ui.screen === 'battle' && ui.bt && ui.bt.phase !== 'pick')) return;
  if (game.starterPet() || game.player.news || ui.train) return;
  if (ui.screen === 'card') { if (ui.cardSub) { ui.cardSub = ''; return; } ui.kit = null; ui.cardPage = Math.max(0, Math.min(CARD_PAGES - 1, ui.cardPage + (dir > 0 ? -1 : 1))); return; }
  if (ui.screen === ui.home) {
    const all = places(), i = Math.max(0, all.indexOf(ui.home));
    if (!game.activeCeremony() && !ui.tripAsk) goTo(all[(i + (dir > 0 ? -1 : 1) + all.length) % all.length]);
    return;
  }
  if (ui.screen !== 'gallery') { goHome(); return; }
  if (ui.galleryDetail) { ui.galleryDetail = 0; ui.galleryPmd = null; return; }
  const np = ui.galleryPage - dir;
  if (np < 0) { goHome(); return; }
  ui.galleryPage = Math.min(9, np);
}

let touch = null;
// petting by stroking works on the plain habitat view, with no menu on top. Not in the
// pasture: with several pets around, swipes would turn into strokes (there: tap twice)
const canStroke = () => !ui.found && !game.starterPet() && !game.player.news && !ui.train && !game.activeCeremony() &&
  !ui.choiceKind && !ui.confirmUntil && !ui.bath;
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * W) / r.height];
}
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = toLogical(e);
  ui.actTaps++;
  if (ui.bath) {
    if (ui.bath.phase !== 'done' && inBox(BATH_DONE, x, y)) { sfx('tap'); endBath(); } else ui.bath.press(x, y);
    ui.lastTouch = millis(); touch = null; return;
  }
  if (brewing()) {
    if (inBox(STOP, x, y)) { sfx('tap'); ui.cafe = null; } else ui.cafe.brew.press(x, y);
    ui.lastTouch = millis(); touch = null; return;
  }
  touch = { x0: x, y0: y, x, y, t0: millis(), held: false, pet: 0, rub: 0, stroked: false };
  const s = ui.screen === 'world' ? selected() : null, onMenu = s && (careButtonAt(s, x, y) >= 0 || inDecide(s, x, y) || inBox(TO_PASTURE, x, y));
  if (ui.screen === 'world' && canStroke() && !onMenu) { const p = petAt(x, y); if (p && canPlay(p)) touch.pet = p.uid; }
  if (ui.train) { trainingPress(x, y); touch = null; }
});
canvas.addEventListener('pointermove', (e) => {
  if (brewing()) { ui.lastTouch = millis(); if (ui.cafe.brew.finger) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) brewMove(...toLogical(q)); return; }
  if (ui.bath) { ui.lastTouch = millis(); if (ui.bath.finger) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) bathMove(...toLogical(q)); return; }
  if (!touch) return;
  const [x, y] = toLogical(e);
  if (touch.pet) {  // stroking a pet: no swipes or taps from this touch
    touch.rub += Math.hypot(x - touch.x, y - touch.y);
    if (touch.rub >= RULES.joy.pet.strokePx) {
      touch.rub = 0; touch.stroked = true;
      const p = petByUid(touch.pet);
      if (p && !p.showHeart()) petPet(p);
    }
  }
  [touch.x, touch.y] = [x, y];
});
canvas.addEventListener('pointerup', () => {
  audio.unlock();
  if (ui.bath) ui.bath.lift();
  if (brewing()) brewLift();
  if (!touch) return;
  const dx = touch.x - touch.x0, dy = touch.y - touch.y0, dt = millis() - touch.t0;
  if (!touch.held && !touch.stroked) {
    if (Math.abs(dx) > 80 && Math.abs(dy) < 70 && dt < 800) onSwipe(dx > 0 ? 1 : -1);
    else if (Math.abs(dy) > 80 && Math.abs(dx) < 70 && dt < 800) onSwipeV(dy > 0 ? 1 : -1);
    else if (dt < 1500 && Math.abs(dx) < 40 && Math.abs(dy) < 40) onTap(touch.x0, touch.y0);
  }
  touch = null;
});
canvas.addEventListener('pointercancel', () => { touch = null; if (ui.bath) ui.bath.lift(); if (brewing()) brewLift(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ui.bath) endBath(); });  // what was done counts
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// holding down: the release button in the PC
const onRelease = (x, y) => inBox({ x: PC_FREE.x, y: PC_FREE.y - 4, w: PC_FREE.w, h: PC_FREE.h + 8 }, x, y);
const holdingRelease = () => !!touch && !touch.held && !ui.confirmUntil && onRelease(touch.x0, touch.y0) && onRelease(touch.x, touch.y);
function checkHold(now) {  // 3 s = release dialog
  if (ui.screen === 'settings' && ui.resetAsk && touch && !touch.held && inBox(RESET_HOLD, touch.x0, touch.y0) && inBox(RESET_HOLD, touch.x, touch.y)) {
    if (now - touch.t0 > HOLD_MS) { touch.held = true; game.reset(); location.reload(); }
    return;
  }
  if (ui.screen === 'pc' && RULES.allowRelease && holdingRelease()) {
    const p = anyPet(ui.pc.sel);
    if (now - touch.t0 > HOLD_MS && p && boxed(p) && !p.ceremony) { ui.confirmUntil = now + 10000; touch.held = true; }
    return;
  }
}
window.addEventListener('keydown', (e) => {
  const m = { ArrowLeft: () => onSwipe(-1), ArrowRight: () => onSwipe(1), ArrowUp: () => onSwipeV(-1), ArrowDown: () => onSwipeV(1), Escape: () => { ui.confirmUntil = 0; ui.type = null; goHome(); closeCare(); } };
  if (m[e.key] && document.getElementById('rename').hidden) { audio.unlock(); m[e.key](); e.preventDefault(); }
});

// rename: native text input overlay
const renameBox = document.getElementById('rename');
const renameInput = renameBox.querySelector('input');
let renameTarget = null;
function openRename(p) {
  renameTarget = p;
  renameInput.value = p.nick;
  renameBox.hidden = false;
  renameInput.focus();
}
renameBox.addEventListener('submit', (e) => {
  e.preventDefault();
  if (renameTarget) renameTarget.rename(renameInput.value.toUpperCase().replace(/[^A-Z0-9 .\-]/g, '').trim());
  renameBox.hidden = true;
});
renameBox.querySelector('[data-cancel]').addEventListener('click', () => { renameBox.hidden = true; });

// ---------------------------------------------------------------- loop
function frame() {
  const now = millis();
  for (const p of game.pets) p.engaged = isEngaged(p);
  game.yardVisible = watching('pasture') && !document.hidden;
  game.homeVisible = watching('world') && !document.hidden;  // the habitat's equipment is played out on screen
  game.tripVisible = watching('trip') && !document.hidden;
  game.update(now);
  for (const e of game.tripNews.splice(0)) if (e.kind === 'home') sfx('play');
  // the expedition is over: home. A fight that is still being shown ends first.
  if (ui.home === 'trip' && !game.world.trip && !(ui.screen === 'battle' && ui.bt && ui.bt.wild)) goTo('world');
  if (ui.sel && !petByUid(ui.sel)) ui.sel = 0;
  for (const uid of actors.keys()) if (!petByUid(uid)) actors.delete(uid);
  if (touch) ui.lastTouch = now;
  if (ui.sel && now - ui.lastTouch > CARE_MS && !ui.choiceKind && !ui.confirmUntil) closeCare();
  checkHold(now);
  for (const p of game.hatched.splice(0)) toast(`${petName(p)} hatched in the pasture!`);
  offerType();
  if (ui.screen !== exprScreen) { exprScreen = ui.screen; expr.clear(); ui.tripWas = ''; }
  updatePlay(now);
  findOut(now);
  updateGuest(now);
  updateTrip(now);
  render(now);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const e = Math.floor(Date.now() / 1000);
    if (game.companion) game.companion.lastSeenEpoch = e;
    game.flush();
  }
});

resize();
game.load();
setMinuteSeconds(PET_TICK_MS / 1000);  // ?speed= also shortens the expedition's waiting times
window.__tp = { startTraining, testBattle: (mine, foes, o) => startBattle(mine, foes, { free: true, ...o }), buddies, homeHabits, yardHabits, toast, needAt: () => needAt, appPage: (id) => appPage(APPS.findIndex((a) => a.id === id)), hands, game, ui, actors, RULES, playground, meadow, yardLife, careSpots, cafeFloor, goTo, appSpot, trek, expr, EXPR, faceCache, homeGear, yardGear, gearNow, gearSlots, currentScene };
if (game.notes.length) toast(game.notes.join(' · '));  // debugging handle (console)
thumbs.load();
requestAnimationFrame(frame);

// ---------------------------------------------------------------- offline support and updates
// A new version is looked for on launch, whenever the app comes back to the screen
// (installed apps are usually resumed, not restarted) and every half hour. It is
// applied with one reload at a quiet moment, never in the middle of a fight or session.
let swReg = null, updateReady = false, lastCheck = 0;
const quiet = () => document.hidden || (!ui.train && !ui.bath && !ui.cafe && !ui.join && !(ui.screen === 'battle' && ui.bt && ui.bt.phase !== 'pick') &&
  document.getElementById('rename').hidden && !game.activeCeremony() && !game.pets.some((p) => p.evolving()));
function applyUpdate() {
  if (!updateReady || !quiet()) return;
  updateReady = false;
  game.flush();
  location.reload();
}
async function checkUpdate(tell = false) {
  if (!swReg) { if (tell) toast('Updates need the installed app'); return; }
  if (!tell && millis() - lastCheck < 60000) return;
  lastCheck = millis();
  if (tell) toast('Checking...');
  try {
    await swReg.update();
    if (tell) toast(swReg.installing || swReg.waiting || updateReady ? 'Updating...' : 'You have the latest version');
  } catch { if (tell) toast('No connection'); }
}
// ?sw=1 turns it on for local testing
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) updateReady = true; });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { swReg = r; checkUpdate(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  setInterval(() => { if (!document.hidden) checkUpdate(); }, 30 * 60000);
  setInterval(applyUpdate, 500);
}
