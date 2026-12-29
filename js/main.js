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
import { ATTRS, STATS, TRAINED_BY, evolveLevel, badgesOf } from './growth.js';
import { MOVES, moveSlots } from './moves.js';
import { typeIcon, typeChip, chipRows, defends, button, outline, EFFECT, TYPE_COL } from './typeui.js';
import { art } from './icons.js';
import { itemIcon } from './itemicon.js';
import { NATURES, natureOf, knownNature, movesLike, mindOf, discoverable, Habits } from './nature.js';
import { Buddies, friendIn, friendOf, played as playedTogether, news as palNews, told } from './friends.js';
import { badge, BADGE, natureSign, sign, signButton, yesButton, noButton, backSign, okSign, meter, signRow, easeSign, EASE, GOOD, BAD } from './signs.js';
import { drawMove, shake, TIMING, CONTACT, SOUND, LIGHT } from './battlefx.js';
import { moveOf } from './movebook.js';
import { trainerAt, trainerTeam } from './journey.js';
import { hasTrainer, stand as standTrainer } from './trainerpic.js';
import * as V2 from './combatui.js';
import { drawTrail, trailTap, pageOf, STOPS } from './trail.js';
import { TOWARD, lunge, flinch, sidestep } from './fightmove.js';
import { Playground, canPlay, heading, heading8 } from './play.js';
import { careLayout, BTN_R, TAG_H, ROW_R, ROW_SPOTS, ROW_TAG_Y, ROW_MENU, ROW_PASTURE, rowFloor } from './radial.js';
import { paint } from './paint.js';
import { MINIGAMES } from './minigames.js';
import { batteryLow, drawBattery } from './battery.js';
import { DRAW, GUARD_AT } from './trainui.js';
import { RULES } from './rules.js';
import { wakeUp, playedMinute } from './morning.js';
import { BUILD } from './version.js';
import { icon, big, tile, arrow, onArrow, popup, title as bigTitle, countDot, CREAM, BLUE, LEAF } from './bigui.js';
import { fighterFromPet, simulate, whyCantFight, cooldownLeftS, matchup } from './battle.js';
import { bout, newTeam, standing as stillIn, teamBattle, wildTeam, pickTeam } from './teams.js';
import {
  PMD_CHARGE, PMD_FAINT, PmdMon, Thumbs, drawPmd, pmdScale, placeScale, PMD_IDLE, PMD_WALKL, PMD_WALKR, PMD_WALKD, PMD_WALKU, PMD_SLEEP, PMD_EAT, PMD_HURT, PMD_POSE, PMD_ATTACK, PMD_HOP, PMD_NOD,
} from './sprites.js';
import { profileOf, present, stand, walkAct, isWay, gesturesOf, gestureMs, agrees } from './motion.js';
import { Hands, whatOf } from './hands.js';
import { drawNative } from './native.js';
import { drawEvolve, EVO, EVO_SFX, GROUND as EVO_GROUND } from './evolveui.js';
import { DIRS, shiftAt, wayAt } from './anims.js';
import { followDraft } from './studiodata.js';
import { Bath } from './bath.js';
import { BATH_DONE, bathBody, drawBathScreen, drawBig, smudged } from './bathui.js';
import { SPECIES_TYPES } from './types.js';
import { RECIPES, RECIPE_IDS, TABLES, Floor, knows, whyNot as whyNotDrink, whyNoDrink, drinksLeft, favoriteOf, canTry, withBerry, payFor } from './cafe.js';
import { Brew } from './brew.js';
import { drawForSale, drawCase, drawStars, MACHINE, BARISTA, STOP, BACK, CARD, panel, backButton, drawRoom, drawCounter, drawTable, drawCafeLight, drawWish, drawDrink, drawBrew, drawDone, drawCard, drawArtCup } from './cafeui.js';
import { YardLife } from './yardlife.js';
import {
  SCENES, PASTURE, PASTURE_SPOTS, FEEDER, depthAt, sceneCanvas, sceneAnim, drawLighting, walkable, clearPath, randomSpot, openSpot, wayIsFree, boxedIn,
  gearSlots, setSolids, warmSpots,
} from './scenes.js';
import { GEAR, GEAR_IDS, WHY, owned, stored, placed as placedGear, allowed, flipStat, whyNot as whyNotGear, placeSpots, solidsOf } from './gear.js';
import { GearLife, tiltOf, BLOWS } from './gearlife.js';
import { Visits } from './visit.js';
import { drawArt, drawArtIn, artSize, spriteState, FEEDER_LEVELS } from './gearart.js';
import { price, sellPrice, canSell } from './economy.js';
import { drawBall,
  W, CX, CY, canvas, g, INK_K, resize, C, lerpCol, fillRect, fillRound, strokeRound, fillCircle, strokeCircle,
  fillEllipse, fillTri, line, textW, text, ctext, fmt, emoji, drawMap, drawThumb, drawPixels, CALM, still,
} from './gfx.js';
import { contents, ITEMS } from './items.js';
import { AREAS, DESTINATIONS } from './areas.js';
import { friendMax, canGather, markMet, whyCantExplore, bushReady, maxHp, clearAway, setMinuteSeconds, pathKnown, awayCount, tripHelp } from './explore.js';
import { Trek } from './trek.js';
import { wayOut, areaCanvas, areaAnim, drawBush, drawPath, drawRustle, drawHint } from './areaart.js';
import { wildById, wildOf, meet, foeOf, meOf, whyCantBattle, whyCantUse, healOf, canBefriend, wantsToJoin, whyCantSocial, whyCantFeed } from './wild.js';
import { count } from './items.js';
import { worldOn, pageOf as journalPage, cluesOf, isLegend, callsNow as callsAt, signsOf } from './world.js';
import { drawSign, drawOmen, drawOmenFloor, TRAIL_MS } from './legendtrail.js';
import { REGION_IDS, regionOf, skillOf } from './regions.js';
import { drawFind, drawSpot, drawLandmark, drawRegion, drawSkill } from './regionart.js';
import { stamp, calm } from './stamp.js';
import { skillBadge, drawAbility, drawLocked, drawFound, drawFirst, FOUND_MS } from './skillui.js';
import { drawMap as drawWorldMap, mapTap, drawJournal, journalTap, drawXp } from './worldui.js';
import { Pop, isPop, popId, popName, flavorOf, FLAVORS, hasStation, knowsPop, recipePrice, whyNoPop, popsLeft } from './cakepop.js';
import { MINE, lock as drawLock, drawMine, drawMyList, drawStation, drawBubble, ORDER, drawOrder, WHO, drawWho, TREAT, TREAT_BACK, drawTreat, BUY, drawShop, FLAVOR, drawBakery, CARD_BUY, drawRecipe, drawBought } from './cakepopui.js';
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
  gains: [], sight: null, opening: null, region: '', journal: -1, xpPop: null, bagPage: 0, candy: null, thing: '',  // World Expansion V2: the region looked at, the journal's page, ...
  tripFade: 0,            // coming into another area: fades in from here
  enc: null,              // a wild Pokemon the companion went up to: { id, view: 'card' | 'vs' | 'join' }
  bagAsk: '',             // the bag asks: use this item?
  gain: null, leap: null, tripWas: '',
  cardUid: 0,             // whose stat card is open
  type: null,             // the type chooser: {uid, pick, sure, back}
  galleryPage: 0, galleryDetail: 0, galleryPmd: null,
  faces: { dex: 25, shiny: false, pick: 0 },  // the portrait preview (Settings)
  cardPage: 0, cardSub: '', cardMove: 0, credits: false, appsPage: 0, resetAsk: false, vsMore: false,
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
function goTo(place) { ui.sight = null; if (place === 'trip' && !game.world.trip) place = 'world'; ui.home = ui.screen = place; ui.tripAsk = ''; ui.enc = null; ui.arrange = null; ui.cafe = null; closeCare(); }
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

const sceneFor = {};
function currentScene() {
  if (game.player.scene >= 0 && game.player.scene < SCENES.length) return game.player.scene;
  const first = game.companion;
  const biome = first && !first.isEgg() ? DEX[first.speciesId].biome : 0;
  return (sceneFor[biome] ??= Math.max(0, SCENES.findIndex((s) => s.biome === biome)));  // asked many times for every picture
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
const visits = new Visits();  // one from the pasture is here to see the companion
const visitor = () => (visits.v && petByUid(visits.v.uid)) || null;
const sceneOf = (p) => (inPasture(p) && !visits.is(p.uid) ? PASTURE : currentScene());
function actorOf(p) {
  let a = actors.get(p.uid);
  const sc = sceneOf(p);
  if (!a || a.scene !== sc) {  // new, or it just moved between the habitat and the pasture
    const [x, y] = openSpot(sc, neighbors(p, sc), RULES.pasture.minGap);
    a = { scene: sc, x, y, tx: x, ty: y, mode: 0, act: PMD_IDLE, t0: millis(), until: 0, walkLast: 0, poops: [] };
    actors.set(p.uid, a);
  }
  // poop piles live next to their owner (the pasture has none)
  const piles = sc === PASTURE || inPasture(p) ? 0 : p.poops;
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
  const idle = m && m.acts[PMD_IDLE]; if (!idle) return placeScale(idle, far);
  return far ? (idle.farScale ??= placeScale(idle, true)) : (idle.homeScale ??= placeScale(idle, false));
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
  const sc = where === 'yard' ? PASTURE : currentScene(), s = where === 'yard' ? 2 : 3, look = `${sc}:${game.gear[where].join()}`, had = gearPlaced[where];
  if (had && had.look === look) { setSolids(sc, had.solids); return gearNow[where]; }  // nothing has changed: this runs with every picture
  const slots = gearSlots(sc);
  const list = placedGear(game.gear, where).filter((q) => slots[q.slot]).map(({ id, slot }) => ({ id, slot, x: slots[slot][0], y: slots[slot][1], s }));
  const put = () => setSolids(sc, list.flatMap(solidsOf));
  put();
  for (const it of list) { Object.assign(it, placeSpots(it.id, it.x, it.y, s, (x, y) => walkable(sc, x, y), (...q) => clearPath(sc, ...q))); put(); }
  const solids = list.flatMap(solidsOf); setSolids(sc, solids); gearPlaced[where] = { look, solids };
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
    } else if (e.kind === 'done' && e.fun) { if (e.id !== 'cushion') expr.show(P, e.id === 'basin' ? 'liked' : 'played', now); } else if (e.kind === 'done' && e.r) {
      const kind = e.r.kind === 'train' ? 'trained' : e.r.kind === 'fun' ? 'played' : 'liked';
      expr.show(P, kind, now);
      if (RULES.lively.on && e.r.points) ui.gains.push({ uid: e.p.uid, k: e.r.stat, n: e.r.points, t0: now });
    }
  }
}
// trained by itself: what it got rises over its head, with the picture of the stat
const REWARD_MS = 2600;
function drawReward(q, x, top, now) {
  const t = now - q.t0, k = Math.min(1, t / 220), y = Math.max(84, top - 4) - 26 * Math.min(1, t / REWARD_MS), s = `+${q.n}`, w = 46 + textW(s, 3), u = Math.max(110, Math.min(356, x));
  g.save(); g.globalAlpha = Math.min(1, (REWARD_MS - t) / 400); g.translate(u, y); g.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
  fillRound(-w / 2, -21, w, 42, 21, '#fff'); strokeRound(-w / 2, -21, w, 42, 21, 'rgba(42,42,54,0.85)', 2);
  badge(q.k, -w / 2 + 21, 0, 16); text(s, -w / 2 + 41, -12.5, 3, UI.UI_INK); g.restore();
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
  if (!homeOn) { stopGear(homeGear); stopGear(homeHabits); if (visits.v) { playground.pairs = []; visits.clear(); } visits.next = 0; }
  if (!watching('pasture')) { stopGear(yardGear); stopGear(yardHabits); buddies.clear(actors); }
  // places that aren't on screen are paused
  if (homeOn) {
    const p = game.companion, a = actorOf(p); if (RULES.lively.on) warmSpots(sc);
    if (held(p) && playground.busy(p.uid)) { a.pose = { act: 'idle' }; return; }  // the ball waits until its buttons close
    const field = { walkable: (x, y) => walkable(sc, x, y), clearPath: (...q) => clearPath(sc, ...q), randomSpot: () => randomSpot(sc) };
    const two = [p], at = new Map([[p.uid, a]]), v = visitor(); playground.nextTry = Infinity;  // at home nobody is asked by chance
    if (v) { two.push(v); at.set(v.uid, actorOf(v)); }
    for (const e of playground.update(two, at, field, now, dt)) { if (e.kind === 'toyDone' && expr.show(pk(e.a), 'played', now)) sfx('ex_pos'); if (e.kind === 'played') { expr.show(pk(e.a), 'played', now, { with: pk(e.b) }); expr.show(pk(e.b), 'played', now, { with: pk(e.a) }); settle(e.b); } settle(e.a); }
    if (!p.isEgg()) gearEvents(homeGear.update(two, at, gearNow.home, field, now, dt, epochNow(), (uid) => !playground.busy(uid) && !held(p) && (uid === p.uid ? !visits.meeting() : visits.settled(uid)), (uid) => uid !== p.uid), now);
    if (RULES.lively.on && !p.isEgg()) updateVisit(p, a, field, now, dt);
    habitEvents(homeHabits.update([p], new Map([[p.uid, a]]), field, habitPlace('home'), now, dt, (uid) => !playground.busy(uid) && !homeGear.busy(uid) && !visits.meeting() && !held(p) && !ui.arrange && !(a.react && now < a.react.until)), now);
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
      if (e.kind === 'met') { expr.show(A, 'greet', now, { with: B }); expr.show(B, 'friendly', now, { with: A }); } else { expr.show(A, 'played', now, { with: B }); expr.show(B, 'played', now, { with: A }); settle(e.a); settle(e.b); if (e.counts) playedTogether(game.pals, e.a.uid, e.b.uid); game.save(); }
    }
    yardLife.update(pets, yard, PASTURE_FIELD, game.yard, now, dt, (uid) => !meadow.busy(uid) && !yardGear.busy(uid) && ui.sel !== uid);
    gearEvents(yardGear.update(pets, yard, gearNow.yard, PASTURE_FIELD, now, dt, epochNow(), (uid) => !meadow.busy(uid) && !yardLife.busy(uid) && ui.sel !== uid), now);
    const idle = (uid) => !busy(uid) && ui.sel !== uid && !ui.arrange && !(yard.get(uid).react && now < yard.get(uid).react.until);
    for (const e of buddies.update(game.pals, pets, yard, PASTURE_FIELD, now, dt, (uid) => idle(uid) && !yardHabits.busy(uid))) for (const [u, v] of [[e.a, e.b], [e.b, e.a]]) expr.show(pk({ uid: u }), e.mind, now, { with: pk({ uid: v }) });
    habitEvents(yardHabits.update(pets, yard, PASTURE_FIELD, habitPlace('yard'), now, dt, (uid) => idle(uid) && !buddies.busy(uid)), now);
  }
}
let habitScene = -1;
function updateVisit(p, a, field, now, dt) {
  const list = [...game.pasture].filter((q) => !q.isEgg() && !q.away), best = friendOf(game.pals, p.uid), busy = (uid) => playground.busy(uid) || homeGear.busy(uid);
  list.sort((u, w) => (w.uid === best) - (u.uid === best));
  if (visits.v && visits.v.phase === 'come' && !visits.v.fade && visitor() && !monOf(visitor())) { visits.v.t0 = now; return; }  // its pictures are still on their way
  if (visits.v && held(p)) { const q = visitor(); if (q) actorOf(q).pose = { act: 'idle' }; return; }  // the player looks at the companion: it waits
  for (const e of visits.update(p, a, list, actorOf, field, now, dt, !busy(p.uid) && !held(p) && !ui.arrange && !p.eating(), busy)) {
    const A = pk(p), B = pk(e.p);
    if (e.kind === 'come') { getMon(e.p.speciesId, e.p.shiny); expr.show(A, 'friendly', now, { with: B }); }
    else if (e.kind === 'met') {
      expr.show(B, 'greet', now, { with: A }); sfx('ex_pos');
      for (const q of [p, e.p]) playground.joyAt.set(q.uid, Infinity);  // only for show
      playground.startSocial(e.p, p, actorOf(e.p), a, field, Math.random() < 0.5 ? 'hop' : 'chase');
      for (const q of [p, e.p]) homeGear.plays.set(q.uid, { at: now + 14000 + (q === p ? 3500 : 0), last: '' });  // then something together, if there is anything
    } else if (e.kind === 'bye') { expr.show(B, 'friendly', now, { with: A }); expr.show(A, 'friendly', now, { with: B }); } else if (e.kind === 'gone') actors.delete(e.p.uid);
  }
  if (visits.meeting()) { const b = actorOf(visitor()); a.way = a.way8 = b.x < a.x ? 'left' : 'right'; a.pose = { act: 'stand', way: a.way, t: 0 }; }  // it waits for its friend, and looks after it
}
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
  const h = hands.get(who, dex, shiny, what, now, o), n = m.acts[PMD_IDLE] ? o.dirt || 0 : 0, on = (k) => (n ? smudged(m, x, y, k, n) : g);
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
    if (ui.sel === p.uid && !inPasture(p) && !p.isEgg()) clearOfRow(p, a);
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
  if (paint(g, ['egg-whole', 'egg-small-crack', 'egg-big-cracks'][Math.min(2, p.eggCracks())], x + wob, y, 23 * s, { foot: true })) return;
  const x0 = x - 16 * s + wob, y0 = y - 30 * s;
  drawMap('EGG', x0, y0, s);
  if (p.eggCracks() >= 1) for (const [cx, cy] of CRACK1) fillRect(x0 + cx * s, y0 + cy * s, s, s, INK_K);
  if (p.eggCracks() >= 2) for (const [cx, cy] of CRACK2) fillRect(x0 + cx * s, y0 + cy * s, s, s, INK_K);
}

// the evolution over the whole screen (evolveui.js)
function drawEvolveFX(p, now) {
  const t = p.evolveT() * EVO.end, d = DEX[p.speciesId], old = evoFrom.get(p.uid) || getMon(p.prevSpeciesId, p.shiny), type = p.ctype || (SPECIES_TYPES[p.speciesId] || ['normal'])[0];
  if (ui.evo?.uid !== p.uid || t < ui.evo.t) ui.evo = { uid: p.uid, t: -1 };
  for (const [at, s] of EVO_SFX) if (ui.evo.t < at && t >= at && t < at + 500) sfx(s);
  ui.evo.t = t;
  drawEvolve(t, { col: TYPE_COL[type], light: LIGHT[type], name: `${d.name.toUpperCase()}!`, mon(which, ms, o) {
    const m = which === 'old' ? old : monOf(p), dex = which === 'old' ? p.prevSpeciesId : p.speciesId, ground = EVO_GROUND;
    if (!m || !m.loaded) return;  // still coming: the light shows meanwhile
    const s = pmdScale(m, 5) + 2;
    g.save(); g.translate(CX, ground); g.scale(o.k, o.k); g.translate(-CX, -ground);
    if (o.white) drawWhite(m, PMD_IDLE, CX, ground, s, false, s);
    else {
      const cheer = o.voice >= 0, h = hands.get(EVO_WHO[which], dex, p.shiny, cheer ? 'celebrate' : 'idle', ms, { dir: 0, again: ms >= EVO.voice2 ? 2 : 1 });
      const pr = cheer ? present(dex, m, 'celebrate', o.voice, { now: ms, way: 'down' }) : { act: PMD_IDLE, t: ms, loop: true };
      if (!h || !drawNative(g, h.set, h.anim, h.dir, h.frame, CX, ground, s)) drawPmd(g, m, m.has(pr.act) ? pr.act : PMD_IDLE, CX, ground, pr.t || 0, !!pr.loop, false, 5, { ...pr, s });
    }
    g.restore();
  } });
}
// a tap meanwhile closes it, once the roar was heard; nothing else gets the tap
function evolveTap() {
  const p = here().find((q) => q.evolving());
  if (p && p.evolveT() * EVO.end > EVO.voice + 700) p.evolveUntil = 0;
  return !!p;
}
const EVO_WHO = { old: {}, new: {} };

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
  const evo = here().find((q) => q.evolving()); if (evo && evo.evolveT() * EVO.end > 520) { drawEvolveFX(evo, now); return; }  // it hides everything: nothing else is drawn
  const far = ui.home === 'pasture', sc = far ? PASTURE : currentScene();
  g.drawImage(sceneCanvas(sc), 0, 0);
  sceneAnim(sc, g, now);

  // pets + eggs, depth sorted by y
  const list = [...here(), ...(!far && visitor() && monOf(visitor()) ? [visitor()] : [])].map((p) => ({ p, a: actorOf(p), m: monOf(p) }));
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
    const faint = visits.is(p.uid) && visits.fade() < 1; if (faint) { g.save(); g.globalAlpha = visits.fade(); }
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
    if (!far && p.hygiene < RULES.dirt.shows && !p.sleeping && !inPasture(p)) drawFlies(x, y, (m.acts[PMD_IDLE]?.base || 30) * worldScale(m, far), now);
    if (a.pose?.what === 'gear.basin') drawSplash({ x, y }, { kind: 'wash' }, now + 450);  // it gets the bubbles too
    if (toy && toy.ball.y >= a.y) drawToyOnGround(toy.ball);
    if (now - (a.love || -9999) < 1800) drawLove(a, now);
    if (p.showHeart() && !expr.of(pk(p), now)) drawHearts(p, a, now);  // its bubble already has the heart
    if (faint) g.restore();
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
    ui.gains = ui.gains.filter((q) => now - q.t0 < REWARD_MS); const got = ui.gains.find((q) => q.uid === p.uid); if (got) { drawReward(got, a.x, top, now); continue; }
    const alert = !far && !inPasture(p) && !p.isEgg() && (p.wantEvolveButton() || p.canRunawayNow() || p.wantFarewellButton() || p.lowestStat() < 25);
    if (!p.isEgg() && m) {  // what it feels: a portrait bubble, clear of the top, its name tag and its buttons
      const idle = m.acts[PMD_IDLE], bw = idle ? idle.w * worldScale(m, far) * 0.7 : 50, blocked = far ? [...HUD_PASTURE] : [...HUD_HOME];
      if (p.uid === ui.sel && !far) { const c = careSpots(p); blocked.push({ x: c.tag[0] - 70, y: c.tag[1] - 2, w: 140, h: TAG_H + 4 }, ...c.spots.map(([bx, by]) => ({ x: bx - c.r, y: by - c.r, w: c.r * 2, h: c.r * 2 }))); }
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

  if (far) { ctext('PASTURE', 25.5, 2, 'rgba(0,0,0,0.35)', CX + 1); ctext('PASTURE', 24, 2, '#fff'); }

  if (ui.arrange) { drawArrange(now); return; }  // arranging equipment: nothing else on top
  const p = selected(), changing = here().find((q) => q.evolving());  // to the end, whoever is chosen
  if (changing) { drawEvolveFX(changing, now); return; }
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
const ARR_DONE = { x: CX - 80, y: 370, w: 160, h: 56 };
const arrRow = (i) => ({ x: 74 + (i % 2) * 162, y: 94 + Math.floor(i / 2) * 122, w: 154, h: 114 });
const ARR_PREV = { x: 126, y: 372 }, ARR_NEXT = { x: 340, y: 372 }, PICK_NO = { x: CX - 60, y: 344, w: 120, h: 56 }, ARR_CANCEL = { x: CX - 73, y: 316, w: 146, h: 66 };
const ARR_REPLACE = { x: CX - 152, y: 220, w: 146, h: 84 }, ARR_REMOVE = { x: CX + 6, y: 220, w: 146, h: 84 }, ARR_SHOP = { x: CX - 100, y: 246, w: 200, h: 76 };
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
  if (!A.menu) { fillRound(CX - 86, 58, 172, 40, 20, 'rgba(42,42,54,0.85)'); ctext('TAP A SPOT', 69, 2.2, '#fff'); big(ARR_DONE, 'yes', 'DONE', GOOD); return; }
  if (A.menu === 'pick') { drawPick(A, where); return; }
  popup(66, 334); drawArtIn(g, game.gear[where][A.slot], CX - 90, 82, 180, 124, 6);
  big(ARR_REPLACE, 'swap', 'SWAP', BLUE); big(ARR_REMOVE, 'cross', 'REMOVE', BAD); big(ARR_CANCEL, 'back', 'BACK', CREAM, UI.UI_INK, 2.1);
}
// what to put in a spot: pictures. Green: one is in storage; the others would be moved here
function drawPick(A, where) {
  const list = arrList(where, A.slot), pages = Math.max(1, Math.ceil(list.length / 4)); A.page = Math.min(A.page, pages - 1);
  fillRect(0, 0, W, W, UI.UI_BG_DAY); bigTitle('PUT HERE', 44, 2.4);
  if (!list.length) { pic('🎒', CX, 160, 90); big(ARR_SHOP, 'coin', 'MART', GOOD); }
  list.slice(A.page * 4, A.page * 4 + 4).forEach((id, i) => { const r = arrRow(i); tile(r, stored(game.gear, id) ? GOOD : UI.UI_TRACK, 3); drawArtIn(g, id, r.x + 10, r.y + 10, 134, 94, 5); });
  if (pages > 1) { arrow(ARR_PREV, -1, A.page > 0); arrow(ARR_NEXT, 1, A.page < pages - 1); }
  big(PICK_NO, 'no', '', BAD);
}
function arrangeTap(x, y) {
  const A = ui.arrange, where = A.where;
  if (!A.menu) {
    if (inBox(ARR_DONE, x, y)) { ui.arrange = null; sfx('tap'); return; }
    const i = slotSpots(where).findIndex(([sx, sy]) => Math.abs(x - sx) <= 40 && y >= sy - 70 && y <= sy + 18);
    if (i < 0) return;
    A.slot = i; A.page = 0; A.menu = game.gear[where][i] ? 'slot' : 'pick'; sfx('tap');
    return;
  }
  if (inBox(A.menu === 'pick' ? PICK_NO : ARR_CANCEL, x, y)) { A.menu = ''; A.slot = -1; sfx('tap'); return; }
  if (A.menu === 'slot') {
    if (inBox(ARR_REPLACE, x, y)) { A.menu = 'pick'; A.page = 0; sfx('tap'); }
    else if (inBox(ARR_REMOVE, x, y)) { game.removeGear(where, A.slot); toast('Back in storage'); A.menu = ''; A.slot = -1; sfx('tap'); }
    return;
  }
  const list = arrList(where, A.slot), pages = Math.max(1, Math.ceil(list.length / 4));
  if (!list.length && inBox(ARR_SHOP, x, y)) { ui.arrange = null; openMart(); return; }
  if (pages > 1 && onArrow(ARR_PREV, x, y)) { A.page = Math.max(0, A.page - 1); return; }
  if (pages > 1 && onArrow(ARR_NEXT, x, y)) { A.page = Math.min(pages - 1, A.page + 1); return; }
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
const HUD_TRIP = [{ x: CX - 126, y: 14, w: 252, h: 66 }, { x: CX - 112, y: 362, w: 224, h: 90 }];

// ---- dock (nothing selected)
const DOCK_APPS = { x: CX, y: 408, r: 30 };
const DOCK_NEST = { x: CX - 78, y: 394, r: 24 };
const DOCK_GO = { x: CX + 78, y: 394, r: 22 };  // to the other place, like swiping
// the picture for one of these, or the emoji itself
const PICS = { '📖': 'app_pokedex', '🌳': 'app_pasture', '🎒': 'app_bag', '⚔️': 'app_battle', '🧭': 'app_explore' };
function pic(e, x, y, d) { if (!PICS[e] || !art(PICS[e], x, y, d)) emoji(e, x, y, Math.round(d * 0.85)); }
function drawMenuButton() {
  fillCircle(DOCK_APPS.x, DOCK_APPS.y + 2, DOCK_APPS.r, 'rgba(0,0,0,0.25)');
  fillCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, '#f2efe1');
  strokeCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, UI.UI_INK, 2);
  for (let i = 0; i < 9; i++) fillRound(DOCK_APPS.x - 15 + (i % 3) * 11, DOCK_APPS.y - 15 + Math.floor(i / 3) * 11, 8, 8, 2, UI.UI_INK);
}
function drawDock(now) {
  drawMenuButton();
  if (ui.home === 'cafe') {
    if (!worldOn()) { fillCircle(BOOK.x, BOOK.y + 2, BOOK.r - 2, 'rgba(0,0,0,0.25)'); fillCircle(BOOK.x, BOOK.y, BOOK.r - 2, 'rgba(242,239,225,0.92)'); pic('📖', BOOK.x, BOOK.y + 1, 26); }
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
const ASK_YES = { x: CX - 152, y: 286, w: 146, h: 78 }, ASK_NO = { x: CX + 6, y: 286, w: 146, h: 78 };  // on every card that asks
const CHOOSE = { x: CX - 130, y: 232, w: 260, h: 80 };
function drawChoose(now) {
  const hatched = game.pets.some((p) => !p.isEgg());
  if (ui.home === 'pasture') {
    const s = hatched ? 'TAP A POKEMON' : 'TAP THE EGG', w = textW(s, 2.1) + 30;
    fillRound(CX - w / 2, 68, w, 34, 17, 'rgba(42,42,54,0.85)'); ctext(s, 76, 2.1, '#fff');
    return;
  }
  const b = CHOOSE, k = 2 * Math.sin(now / 300);
  big({ x: b.x - k, y: b.y - k, w: b.w + 2 * k, h: b.h + 2 * k }, 'pasture', 'CHOOSE', GOOD);
}
// the companion is out exploring: say so, and offer the way there
function drawAway(now) {
  const p = game.companion, t = game.world.trip, b = CHOOSE, k = 2 * Math.sin(now / 300);
  if (!t) return;
  faceIn(p.speciesId, p.shiny, CX - 50, b.y - 136, 2.5); fillCircle(CX + 58, b.y - 124, 26, '#fff'); pic('🧭', CX + 58, b.y - 124, 42);
  big({ x: b.x - k, y: b.y - k, w: b.w + 2 * k, h: b.h + 2 * k }, 'explore', 'GO THERE', LEAF);
  const note = tripNote(t);
  if (note) { const n = fit(note, BIG, 300), nw = textW(note, n) + 26; fillRound(CX - nw / 2, b.y + b.h + 10, nw, 30, 15, 'rgba(226,85,122,0.95)'); ctext(note, b.y + b.h + 25 - 4.25 * n, n, '#fff'); }
}
// one line about what waits on the expedition, for the habitat: never more than a hint
function tripNote(t) {
  const pal = wildOf(game.world, t.area).find((x) => !x.hidden && wantsToJoin(x));
  if (t.offer) return `CATCH ${DEX[t.offer.dex].name}?`;
  if (pal) return `${DEX[pal.dex].name} WANTS TO JOIN!`;
  if (awayCount(t.away)) return 'It has something to show you';
  return '';
}
// a pasture pet was tapped: its name, and what can be done
const VISIT = { stats: { x: CX - 150, y: 340, w: 96, h: 68 }, choose: { x: CX - 44, y: 340, w: 194, h: 68 } };
function drawVisit(p) {
  const name = careTag(p), kn = knownNature(p), tw = textW(name, BIG) + 20 + (kn ? TAG_SIGN : 0), a = actorOf(p), m = monOf(p);
  const top = a.y - (m ? (m.acts[PMD_IDLE]?.base || 30) * worldScale(m, true) : 48), half = tw / 2;
  const ty = Math.max(74, top - TAG_H - 6), room = Math.sqrt(Math.max(0, 226 ** 2 - (ty - CY) ** 2)) - half;
  const tx = Math.max(CX - room, Math.min(CX + room, a.x));
  fillRound(tx - half, ty, tw, TAG_H, TAG_H / 2, 'rgba(42,42,54,0.85)');
  ctext(name, ty + 4, BIG, '#fff', tx + (kn ? TAG_SIGN / 2 : 0)); if (kn) natureSign(p.nature, tx - half + TAG_H / 2 + 2, ty + TAG_H / 2, TAG_H * 0.42);
  if (p.isEgg()) return;
  big(VISIT.stats, '', 'STATS', BLUE); big(VISIT.choose, 'home', 'CHOOSE', GOOD);  // the house: it comes to live there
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
const DECIDE = { x: CX - 128, y: 360, w: 256, h: 60 }, DECIDE_TOP = { ...DECIDE, y: 68, h: 56 };  // evolve / goodbye: at the bottom, or under the name when the care buttons are there
const careRow = () => RULES.careRow.on, decideBox = () => (careRow() ? DECIDE_TOP : DECIDE);
const TO_PASTURE = { x: CX - 105, y: 350, w: 210, h: 62 };
const FAT_NOTE = { y: 416, h: 28, label: 'TOO HEAVY' };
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
  if (careRow()) return { spots: ROW_SPOTS, tag: [CX, ROW_TAG_Y], r: ROW_R };
  const a = actorOf(p), m = monOf(p), idle = m && m.acts[PMD_IDLE], s = m ? worldScale(m) : 1;
  return { r: BTN_R, ...careLayout(a.x, a.y, idle ? idle.w * s : 80, idle ? (idle.base || idle.h) * s : 75, textW(careTag(p), 1.8) + 20 + (knownNature(p) ? TAG_SIGN : 0), (deciding(p) ? DECIDE.y : TO_PASTURE.y) - 8) };
}
// it steps out from behind the buttons while they are open
function clearOfRow(p, a) {
  if (!careRow() || homeGear.busy(p.uid)) return;
  const m = monOf(p), idle = m && m.acts[PMD_IDLE], s = m ? worldScale(m) : 1, half = idle ? idle.w * s * 0.3 : 30, low = rowFloor(a.x, half);
  // under its name, the pasture button and EVOLVE
  const top = deciding(p) ? DECIDE_TOP.y + DECIDE_TOP.h + (p.overweight() ? 40 : 8) : a.x + half > ROW_PASTURE.x - ROW_PASTURE.r - 4 ? ROW_PASTURE.y + ROW_PASTURE.r + 4 : p.overweight() ? 98 : ROW_TAG_Y + TAG_H + 4, high = top + (idle ? (idle.base || idle.h) * s : 75);
  if (a.y > low) a.y = Math.max(low, a.y - 4); else if (a.y < Math.min(high, low)) a.y = Math.min(high, low, a.y + 4);
}
function careButtonAt(p, x, y) {  // 0..3, or -1
  if (p.isEgg()) return -1;
  const c = careSpots(p), far = c.spots.map(([bx, by]) => Math.hypot(x - bx, y - by)), i = far.indexOf(Math.min(...far));  // the nearest one, also a little beside it: small fingers
  return far[i] <= c.r + 14 ? i : -1;
}
const inDecide = (p, x, y) => deciding(p) && inBox(decideBox(), x, y);
const inPastureButton = (p, x, y) => !p.isEgg() && !deciding(p) && (careRow() ? Math.hypot(x - ROW_PASTURE.x, y - ROW_PASTURE.y) <= ROW_PASTURE.r + 8 : inBox(TO_PASTURE, x, y));
const inRowMenu = (x, y) => careRow() && Math.hypot(x - ROW_MENU.x, y - ROW_MENU.y) <= ROW_MENU.r + 6;

function drawCare(p, now) {
  if (ui.choiceKind || ui.confirmUntil) return;  // a question is on top
  const row = careRow(), { spots, tag: [tx, ty], r } = careSpots(p), z = r / BTN_R, name = careTag(p), kn = knownNature(p), nf = row ? fit(name, BIG, 206 - (kn ? TAG_SIGN : 0)) : BIG, tw = textW(name, nf) + 20 + (kn ? TAG_SIGN : 0);
  if (row) drawMenuButton();
  fillRound(tx - tw / 2, ty, tw, TAG_H, TAG_H / 2, 'rgba(42,42,54,0.85)');
  ctext(name, ty + 4 + 4.25 * (BIG - nf), nf, '#fff', tx + (kn ? TAG_SIGN / 2 : 0)); if (kn) natureSign(p.nature, tx - tw / 2 + TAG_H / 2 + 2, ty + TAG_H / 2, TAG_H * 0.42);
  if (p.isEgg()) return;
  if (!deciding(p)) {
    if (row) { const q = ROW_PASTURE; fillCircle(q.x, q.y + 2, q.r, 'rgba(0,0,0,0.25)'); fillCircle(q.x, q.y, q.r, CREAM); pic('🌳', q.x, q.y, q.r * 1.35); }
    else big(TO_PASTURE, 'pasture', 'PASTURE', CREAM, UI.UI_INK);
  }
  const mx = row ? ROW_MENU.x : (spots[0][0] + spots[1][0]) / 2, my = row ? ROW_MENU.y : (spots[0][1] + spots[2][1]) / 2;
  const k = Math.min(1, 0.4 + (now - ui.selT0) / 200);  // they pop out from the pet, or from the menu button
  spots.forEach(([bx, by], i) => {
    const x = mx + (bx - mx) * k, y = my + (by - my) * k, off = p.sleeping && i !== 2, v = p[CARE[i].need];
    fillCircle(x, y + 2, r, 'rgba(0,0,0,0.25)');
    fillCircle(x, y, r, '#fffdf4');
    if (ui.feeding) { carePic(FOODS[i], x - 24 * z, y - 24 * z, 3 * z); strokeCircle(x, y, r - 1, UI.UI_INK, 2); return; }
    g.globalAlpha = off ? 0.3 : 1;
    if (i === 1) drawToy(x, y, 19 * z, 0.4); else carePic(CARE[i].icon, x - 22 * z, y - 22 * z, 2.75 * z);
    g.globalAlpha = 1;
    strokeCircle(x, y, r - 3, UI.UI_TRACK, 6);
    if (v > 0) {
      g.beginPath(); g.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(100, v)) / 100);
      g.strokeStyle = v >= 50 ? UI.UI_BAR_OK : v >= 25 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD; g.lineWidth = 6; g.stroke();
    }
  });
  if (p.overweight()) {
    const f = row ? { ...FAT_NOTE, y: deciding(p) ? 130 : 66 } : FAT_NOTE, w = textW(f.label, BIG) + 40;
    fillRound(CX - w / 2, f.y, w, f.h, f.h / 2, 'rgba(42,42,54,0.85)');
    drawWeight(CX - w / 2 + 16, f.y + 14);
    text(f.label, CX - w / 2 + 30, f.y + 6, BIG, '#fff');
  }
  if (!deciding(p)) return;
  const b = decideBox(), evo = p.wantEvolveButton(), run = !evo && p.canRunawayNow();
  const label = evo ? STR.EVO_TAP : fmt(run ? STR.RUNAWAY_BTN : STR.FAREWELL_BTN, petName(p));
  const n = evo ? 2.8 : fit(label, 2.2, b.w - 20);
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
const KEEP = { x: CX - 152, y: 280, w: 146, h: 86 }, LET_GO = { x: CX + 6, y: 280, w: 146, h: 86 };
function drawConfirm(p) {
  if (!ui.confirmUntil) return;
  if (!timeLeft(ui.confirmUntil) || !p) { ui.confirmUntil = 0; return; }
  popup(72, 322); faceIn(p.speciesId, p.shiny, CX - 48, 92, 2.4);
  bigTitle(`LET ${petName(p).toUpperCase()} GO?`, 208, 2.6); ctext('FOR EVER', 240, 2.2, BAD);
  big(KEEP, 'pokeball', 'KEEP', GOOD); big(LET_GO, 'openball', 'LET GO', BAD);  // green is the safe one
}
// answers it; returns true if it was the YES button
function confirmTap(p, x, y) {
  const yes = RULES.allowRelease && timeLeft(ui.confirmUntil) && inBox(LET_GO, x, y);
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
  const have = worldOn() && hasStation(c) ? FLAVORS.filter((f) => knowsPop(c, f)) : [];
  drawRoom(now, hour, have.length);
  const p = COOK(), pm = p && monOf(p);
  if (pm) {
    const react = cafeReact && cafeReact.uid === p.uid && now - cafeReact.t0 < 1600 ? cafeReact : null;
    const pr = p.sleeping ? present(p.speciesId, pm, 'doze', 0, { now }) : react ? present(p.speciesId, pm, 'happy', now - react.t0, { now, way: 'down', n: 0 }) : { act: PMD_IDLE, t: now, loop: true };
    drawShown(cafeFloor, p.speciesId, p.shiny, pm, p.sleeping ? 'sleep' : react ? 'pet' : 'idle', pr, BARISTA.x, BARISTA.y, guestScale(pm), now, { dir: 0, dirt: smudgesOf(p) });
  }
  drawCounter(now, true); if (have.length) drawCase(have); else if (worldOn()) drawForSale(RULES.world.pop.station, drawLock, (x, y, d) => art('sign_coin', x, y, d)); if (worldOn() && hasStation(c)) drawStation(154, 143, 1.02, FLAVORS.filter((f) => knowsPop(c, f)));
  const items = [...TABLES.map((t, seat) => ({ y: t.y, draw: () => drawTable(t, [...cafeFloor.list.values()].find((a) => a.seat === seat && a.phase === 'drink')?.cup, now) })),
    ...[...cafeFloor.list.values()].map((a) => ({ y: a.y, draw: () => drawCustomer(a, now) }))].sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  drawCafeLight(hour, [...TABLES.map((t) => [t.x, t.y - 14, 84]), [CX, 130, 130]]);
  const blocked = [...HUD_HOME];
  for (const a of cafeFloor.list.values()) {
    const m = getMon(a.dex, false), top = a.y - monTop(m) - 2;
    if (a.phase === 'sit') { if (worldOn()) drawBubble(a.want, Math.round(a.x), Math.round(Math.max(84, top + 6) + Math.sin(now / 420) * 1.5), 60, drawDrink); else drawWish(a.want, a.x, top, now); }
    else if (a.phase === 'drink') { drawExpression(`c${a.id}`, a.dex, false, { x: a.x, top, bottom: a.y, w: 44 }, now, blocked); drawCoins(a, now); }
  }
  if (p && pm) { if (p.sleeping) text('Zz', BARISTA.x + 14, 92, 2, UI.UI_INK); drawExpression(pk(p), p.speciesId, p.shiny, { x: BARISTA.x, top: BARISTA.y - monTop(pm), bottom: BARISTA.y, w: 50 }, now, blocked); }
  fillRound(CX - 54, 16, 108, 34, 16, 'rgba(58,42,36,0.72)'); drawMoney(game.purse.money, CX, 26, 1.7, '#fff');
  if (!cafeFloor.list.size) { const s = c.came >= RULES.cafe.perDay ? 'ALL DONE FOR TODAY' : worldOn() ? 'NOBODY HERE YET' : 'TAP THE MACHINE', w = textW(s, 2.1) + 34; fillRound(CX - w / 2, 206, w, 36, 18, 'rgba(58,42,36,0.85)'); ctext(s, 215, 2.1, '#fff'); }
  const own = worldOn() && cafePets()[0]; if (own) drawMine(faceAt(own.speciesId, own.shiny), drawDrink);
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
  if (ui.cafe) { if (!worldOn() || !stationTap(x, y)) drinkTap(x, y); return; }
  if (worldOn() && Math.hypot(x - MINE.x, y - MINE.y) <= MINE.r + 4) { openMine(); return; }
  if (!worldOn() && Math.hypot(x - BOOK.x, y - BOOK.y) <= BOOK.r + 6) { sfx('tap'); ui.cafe = { step: 'menu', for: {} }; return; }
  if (dockTap(x, y)) return;
  let hit = null;
  for (const a of cafeFloor.list.values()) {
    const top = a.y - monTop(getMon(a.dex, false)) - 52;
    if ((a.phase === 'sit' || a.phase === 'in') && Math.abs(x - a.x) < 42 && y > top && y < a.y + 40 && (!hit || a.y > hit.y)) hit = a;
  }
  if (hit) { sfx('tap'); ui.cafe = { step: worldOn() ? 'order' : 'menu', for: { guest: hit.id } }; return; }
  if (worldOn() && ((x > 126 && x < 340 && y > 144 && y < 200) || (hasStation(game.cafe) && x > 122 && x < 176 && y > 86 && y < 145))) { sfx('tap'); ui.cafe = { step: 'bakery', for: {} }; return; }  // the counter's front: the display case
  const p = COOK();
  if (p && Math.abs(x - BARISTA.x) < 44 && y > 72 && y < 192) { treatFor(p); return; }
  if (inBox({ x: MACHINE.x - 12, y: MACHINE.y - 10, w: MACHINE.w + 24, h: 104 }, x, y)) { sfx('tap'); ui.cafe = { step: worldOn() ? 'menu' : 'who', for: {} }; }
}
const treatName = (id) => (isPop(id) ? popName(id) : RECIPES[id].name);
function drinkFor(p) {
  const e = whyNoDrink(p, secs());
  if (e) { toast(e); sfx('deny'); return; }
  sfx('tap'); ui.cafe = { step: 'menu', for: { pet: p.uid } };
}

// ---- choosing: who for, which drink (without anybody: the recipe book), a berry at the end
const cafePets = () => [...(game.companion ? [game.companion] : []), ...game.pasture].filter((p) => !p.isEgg()).slice(0, 6);
const whoRow = (i, n) => (n > 4 ? { x: 72 + (i % 2) * 164, y: 76 + Math.floor(i / 2) * 102, w: 158, h: 96 } : { x: 72 + (i % 2) * 164, y: 76 + Math.floor(i / 2) * 152, w: 158, h: 142 });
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
    if (b.snd) { sfx({ pick: 'tap', dot: 'tap', good: 'ex_pos', splash: 'cafe_drip' }[b.snd]); b.snd = ''; }
    if (e === 'done') { if (!b.pop && !b.r.berry && canTry(c, game.bag).length) { s.step = 'berry'; sfx('cafe_step'); } else drinkReady(now); }
    if (ui.cafe === s && s.step === 'brew') { drawBrew(b, now); return; }
    renderDrink(now); return;
  }
  if (s.step === 'enjoy') { drawEnjoy(s, now); return; }
  if (s.step === 'done') { drawDone(s.brew, now, s.title, s.lines, s.fresh); backButton(s.gone ? 'OK' : 'SERVE'); return; }
  if (worldOn() && renderStation(s, now)) return;
  panel();
  if (s.step === 'who') {
    bigTitle('A DRINK FOR...', 40, 2.4, '#fff6e4');
    const list = cafePets(), at = secs();
    list.forEach((p, i) => {  // greyed: not now, a tap says why. Cups: what it can still have today
      const r = whoRow(i, list.length), off = !!whyNoDrink(p, at), z = r.h > 100 ? 1.8 : 1.1, left = drinksLeft(p, at);
      fillRound(r.x, r.y, r.w, r.h, 20, off ? '#d9cbb5' : '#fff6e4');
      g.globalAlpha = off ? 0.5 : 1; faceIn(p.speciesId, p.shiny, r.x + 12, r.y + 12, z);
      for (let k = 0; k < RULES.cafe.ownPerDay; k++) { g.globalAlpha = k < left ? 1 : 0.2; if (z > 1.5) drawDrink('espresso', r.x + 126, r.y + 48 + k * 42, 1.3); else drawDrink('espresso', r.x + 84 + k * 42, r.y + 48, 1.3); }
      g.globalAlpha = 1; sign('bolt', r.x + 22, r.y + r.h - 22, 12); thickBar(r.x + 40, r.y + r.h - 32, 106, 20, p.energy / 100, '#eda21b');
    });
    if (!list.length) bigTitle('HATCH YOUR EGG FIRST', 220, 2.1, '#fff6e4');
    backButton('BACK'); return;
  }
  if (s.step === 'berry') {
    drawDrink(s.brew.recipe, CX, 150, 4); bigTitle('ADD A BERRY?', 176, 2.6, '#fff6e4');
    berryChoices().forEach((q) => {
      if (!q.id) { big(q, 'no', 'NO', BAD); return; }
      fillRound(q.x, q.y, q.w, q.h, 20, '#fff6e4'); itemIcon(q.id, q.x + 22, q.y + 22, 5);
    });
    return;
  }
  // the menu, and the recipe book
  const f = cafeFor(), dex = f && (f.guest ? f.guest.dex : f.pet.speciesId), fav = f && f.pet && c.fav[dex] ? favoriteOf(dex) : '';
  if (!f) { bigTitle('DRINKS', 40, 2.4, '#fff6e4'); bigTitle(`${RECIPE_IDS.filter((id) => knows(c, id)).length}/${RECIPE_IDS.length}`, 68, 2.4, '#ffe9a8'); }
  else faceIn(dex, !!(f.pet && f.pet.shiny), CX - 30, 26, 1.5);
  RECIPE_IDS.forEach((id, i) => {
    const known = knows(c, id);
    drawCard(id, i, { known, off: known ? whyNotDrink(c, game.bag, id) : '', stars: c.book[id] || 0, want: !!(f && f.guest && f.guest.want === id), fav: fav === id });
  });
  backButton('BACK');
}
function berryChoices() {
  const l = canTry(game.cafe, game.bag);
  return [...l.map((id, i) => ({ id, x: CX + (i - l.length / 2) * 114 + 4, y: 216, w: 106, h: 106 })), { id: '', x: CX - 85, y: 338, w: 170, h: 70 }];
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
  if (!s.for.guest && !s.for.pet) { if (worldOn() && !e) Object.assign(s, { step: 'for', item: id }); else toast(e || RECIPES[id].name); sfx('tap'); return; }  // the book: only to look at
  const f0 = cafeFor(), full = f0 && f0.pet && whyNoDrink(f0.pet, secs());
  if (e || full) { toast(e || full); sfx('deny'); return; }
  sfx('tap'); s.brew = new Brew(id, now); s.step = 'brew';
}
// ---- the Cake Pop Station (World Expansion V2; cakepop.js, cakepopui.js): orders, the bakery, recipe cards, for whom
const whyNotItem = (id) => (isPop(id) ? (!hasStation(game.cafe) ? 'You need the station first' : !knowsPop(game.cafe, flavorOf(id)) ? 'You need the recipe' : '') : whyNotDrink(game.cafe, game.bag, id));
const needsBerry = (id) => (x, y) => { const b = !isPop(id) && RECIPES[id].berry; if (b) itemIcon(b, x, y, 3); };
const faceAt = (dex, shiny = false) => (x, y, s) => faceIn(dex, shiny, x, y, s);
const whoFor = (id) => [...game.cafe.guests.map((q) => ({ guest: q.id, want: q.want, face: faceAt(q.dex) })),
  ...cafePets().map((p) => ({ pet: p.uid, off: (isPop(id) ? whyNoPop : whyNoDrink)(p, secs()), left: (isPop(id) ? popsLeft : drinksLeft)(p, secs()), face: faceAt(p.speciesId, p.shiny) }))].slice(0, 9);
// something for one's own: which one (if there are more), then a drink or, with the station, a cake pop
const whyNoTreat = (p) => [whyNoDrink(p, secs()), hasStation(game.cafe) ? whyNoPop(p, secs()) : null];
function openMine() { const l = cafePets(); if (l.length === 1) treatFor(l[0]); else if (l.length) { sfx('tap'); ui.cafe = { step: 'mine', for: {} }; } }
function treatFor(p) {
  if (!worldOn() || !hasStation(game.cafe)) { drinkFor(p); return; }
  const no = whyNoTreat(p); if (no.every(Boolean)) { toast(no[0]); sfx('deny'); return; }
  sfx('tap'); ui.cafe = { step: 'treat', for: { pet: p.uid } };
}
function makeItem(id) {
  const s = ui.cafe, now = millis(), f = cafeFor(), e = whyNotItem(id) || (f && f.pet && (isPop(id) ? whyNoPop : whyNoDrink)(f.pet, secs()));
  if (e) { toast(e); sfx('deny'); return; }
  sfx('tap'); s.brew = isPop(id) ? new Pop(now, id) : new Brew(id, now); s.step = 'brew';
}
function renderStation(s, now) {
  const c = game.cafe, P = RULES.world.pop, f = cafeFor(), drink = drawDrink, money = game.purse.money;
  if (s.step === 'order' || s.step === 'treat') {
    ui.cafe = null; renderCafe(now); ui.cafe = s;
    if (s.step === 'treat') drawTreat({ face: faceAt(f.pet.speciesId, f.pet.shiny), drink, no: [whyNoDrink(f.pet, secs()), whyNoPop(f.pet, secs())] });
    else drawOrder({ want: f.guest.want, name: treatName(f.guest.want), no: whyNotItem(f.guest.want), own: hasStation(c), face: faceAt(f.guest.dex), drink, berry: needsBerry(f.guest.want) }, now);
    return true;
  }
  if (s.step === 'mine') { panel(); drawMyList(cafePets().map((p) => ({ face: faceAt(p.speciesId, p.shiny), no: whyNoTreat(p) })), drink); }
  else if (s.step === 'for') { panel(); drawWho(s.item, whoFor(s.item), { drink }); }
  else if (s.step === 'bakery') {
    if (s.got !== undefined) { if (now - s.gotAt < 2600) { drawBought(s.got, now - s.gotAt, now); return true; } s.got = undefined; }
    if (!hasStation(c)) drawShop({ money, price: P.station }, now); else if (s.card) drawRecipe(s.card, { money, price: recipePrice(s.card) });
    else drawBakery({ has: (k) => knowsPop(c, k), stars: (k) => c.pops[k] || 0, want: f && f.guest ? f.guest.want : '', price: recipePrice, stars3: drawStars }, now);
  } else return false;
  backButton('BACK'); return true;
}
function stationTap(x, y) {
  const s = ui.cafe, c = game.cafe, back = inBox({ x: BACK.x - 8, y: BACK.y - 4, w: BACK.w + 16, h: BACK.h + 14 }, x, y), f = cafeFor(), shut = () => { sfx('tap'); ui.cafe = null; };
  if (!['order', 'treat', 'mine', 'for', 'bakery'].includes(s.step)) return false;
  if ((s.for.guest || s.for.pet) && !f) { ui.cafe = null; return true; }
  if (s.step === 'order') {
    if (inBox(ORDER.make, x, y)) makeItem(f.guest.want); else if (inBox(ORDER.back, x, y) || !inBox({ x: 68, y: 80, w: 330, h: 306 }, x, y)) shut();
    else if (inBox(ORDER.drinks, x, y)) { sfx('tap'); s.step = 'menu'; } else if (inBox(ORDER.bakery, x, y)) { sfx('tap'); s.step = 'bakery'; }
  } else if (s.step === 'treat') {
    const i = [0, 1].findIndex((k) => inBox(TREAT(k), x, y)), no = i >= 0 && (i ? whyNoPop : whyNoDrink)(f.pet, secs());
    if (inBox(TREAT_BACK, x, y)) shut(); else if (no) { toast(no); sfx('deny'); } else if (i >= 0) { sfx('tap'); s.step = i ? 'bakery' : 'menu'; }
  } else if (s.step === 'mine') {
    const l = cafePets(), q = l.find((_, k) => inBox(WHO(k, l.length), x, y)); if (back) shut(); else if (q) treatFor(q);
  } else if (s.step === 'for') {
    const l = whoFor(s.item), q = l.find((_, k) => inBox(WHO(k, l.length), x, y));
    if (back) { sfx('tap'); s.step = isPop(s.item) ? 'bakery' : 'menu'; } else if (q && q.off) { toast(q.off); sfx('deny'); } else if (q) { s.for = q.guest ? { guest: q.guest } : { pet: q.pet }; makeItem(s.item); }
  } else {
    const bought = (e, got) => { if (e) { toast(e); sfx('deny'); } else { Object.assign(s, { got, gotAt: millis(), card: '' }); sfx('medal'); } };
    if (s.got !== undefined) { if (millis() - s.gotAt > 700) s.got = undefined; return true; }
    if (back) { if (s.card) { sfx('tap'); s.card = ''; } else shut(); } else if (!hasStation(c)) { if (inBox(BUY, x, y)) bought(game.buyStation(), ''); }
    else if (s.card) { if (inBox(CARD_BUY, x, y)) bought(game.buyPopRecipe(s.card), s.card); }
    else {
      const k = FLAVORS.find((_, i) => inBox(FLAVOR(i), x, y)); if (!k) return true;
      if (!knowsPop(c, k)) { sfx('tap'); s.card = k; } else if (f) makeItem(popId(k)); else { sfx('tap'); Object.assign(s, { step: 'for', item: popId(k) }); }
    }
  }
  return true;
}
// it is made: it counts at once (money, energy, the berry), whatever happens to the page afterwards
function drinkReady(now) {
  const s = ui.cafe, b = s.brew, f = cafeFor(), id = b.recipe, stars = b.stars(), name = treatName(id);
  const r = !f ? { error: 'It is gone' } : b.pop ? (f.guest ? game.sellPop(f.guest.id, id, stars) : game.givePop(f.pet, id, stars)) : f.guest ? game.serveGuest(f.guest.id, id, stars) : game.giveDrink(f.pet, id, stars);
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
  const plus = r.pop ? r.food : r.energy, was = (r.pop ? p.fullness : p.energy) - plus, v = was + plus * drunk;
  meter(r.pop ? 'berry' : 'bolt', CX - 84, 50, 146, v, 20, r.pop ? '#d9689a' : '#eda21b');
  if (after > 0) text(`+${plus}`, CX + 88, 41, 2.2, UI.UI_INK);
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
  toast(r.pop ? `${petName(p)} loves it!` : r.loved ? `${petName(p)} loves it! +${r.energy} energy` : `${petName(p)}: +${r.energy} energy`); sfx(r.loved ? 'heart' : 'ex_pos');
  if (p === COOK()) { cafeReact = { uid: p.uid, t0: now }; expr.show(pk(p), r.loved ? 'fed' : 'liked', now); }
}
function brewMove(x, y) {
  const s = ui.cafe, now = millis(), was = s.brew.phase;
  if (s.brew.move(x, y) && now - (s.sang || 0) > 110) { s.sang = now; sfx(was === 'grind' || was === 'roll' ? 'cafe_grind' : was === 'deco' ? 'tap' : 'cafe_steam'); }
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
  if (!ui.appsPage) drawBattery(CX, 25, 44);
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
  else { ui.screen = id; ui.region = ''; ui.journal = -1; ui.bagPage = 0; ui.candy = null; ui.thing = ''; }
}

// ---------------------------------------------------------------- the PC (DESIGN.md §16)
// The team on top, the others below, all as framed faces. A tap opens one, big, with what can be done.
// ui.pc: { page, sel: uid, swap: uid that wants to come out while the team is full }
const PC_LIST = { x: 48, y: 131, w: 370, h: 182 }, PC_CARD = { x: 74, y: 58, w: 318, h: 356 }, PC_PREV = { x: 120, y: 350, r: 27 }, PC_NEXT = { x: 346, y: 350, r: 27 };
const PC_MOVE = { x: 88, y: 232, w: 290, h: 62 }, PC_STATS = { x: 88, y: 302, w: 140, h: 54 }, PC_CLOSE = { x: 238, y: 302, w: 140, h: 54 }, PC_FREE = { x: 118, y: 366, w: 230, h: 38 };
const pcPages = () => Math.max(1, Math.ceil(Math.max(game.box.length, RULES.pc.places) / RULES.pc.perPage));
function pcTeamAt(i) { const n = Math.max(RULES.maxOwned, game.pets.length), w = n > 4 ? 48 : 74; return { x: CX - (n * w) / 2 + i * w, y: 44, w, h: 80, s: n > 4 ? 0.95 : 1.35 }; }  // more than four: only in old saves
const pcBoxAt = (i) => ({ x: 53 + (i % 4) * 90, y: 134 + Math.floor(i / 4) * 88, w: 90, h: 88, s: 1.5 });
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
  const x = r.x + r.w / 2, d = 40 * r.s, y = r.y + (r.h - d) / 2 - 5 - hop;
  if (!p) { strokeRound(x - d / 2, y, d, d, 10, 'rgba(255,255,255,0.5)', 2); return; }
  if (p.isEgg()) { fillRound(x - d / 2 - 3, y - 3, d + 6, d + 6, 8, '#fff'); strokeRound(x - d / 2 - 3, y - 3, d + 6, d + 6, 8, UI.UI_INK, 1.6); drawEgg(p, x, y + d - 4, now, 1.2 * r.s); return; }
  faceIn(p.speciesId, p.shiny, x - d / 2, y, r.s);
  const s = `${p.shiny ? '*' : ''}${p.level()}`, n = r.s < 1 ? 1.5 : BIG, w = textW(s, n) + 14;
  fillRound(x - w / 2, y + d - 9, w, 23, 11, UI.UI_INK); ctext(s, y + d + 2.5 - 4.25 * n, n, '#fff', x);
}
function renderPc(now) {
  const s = ui.pc, coming = s.swap && game.box.find((p) => p.uid === s.swap);
  if (s.swap && !coming) s.swap = 0;
  s.page = Math.min(s.page, pcPages() - 1);
  fillRect(0, 0, W, W, '#dfe7f2');
  drawPcSign(CX, 25, 15);
  const n = Math.max(RULES.maxOwned, game.pets.length), a = pcTeamAt(0), z = pcTeamAt(n - 1);
  fillRound(a.x - 4, 44, z.x + z.w - a.x + 8, 80, 18, '#5aa96f');
  for (let i = 0; i < n; i++) {
    const p = game.pets[i], r = pcTeamAt(i), can = coming && p && !p.isEgg();
    pcCell(p, r, now, can ? Math.abs(Math.sin(now / 260 + i * 0.7)) * 5 : 0);
    if (p && p.uid === game.companionUid) { const hx = r.x + r.w / 2 + 20 * r.s; fillCircle(hx, r.y + 11, 11, '#fff'); sign('home', hx, r.y + 11, 8, GOOD); }
  }
  const L = PC_LIST;
  fillRound(L.x, L.y, L.w, L.h, 18, '#5b7fb8');
  if (coming) {  // the one that comes out, and that it goes up there
    sign('up', CX, L.y + 28, 16, '#fff'); faceIn(coming.speciesId, coming.shiny, CX - 40, L.y + 54, 2);
    { const nm = `${petName(coming)} Lv ${coming.level()}`; ctext(nm, L.y + 149, fit(nm, 2.2, 330), '#fff'); } ctext('WHO SWAPS WITH IT?', 338, 2.2, UI.UI_INK);
    backSign(411); return;
  }
  const from = s.page * RULES.pc.perPage;
  for (let i = 0; i < RULES.pc.perPage; i++) pcCell(game.box[from + i], pcBoxAt(i), now);
  for (const [b, k, on] of [[PC_PREV, -1, s.page > 0], [PC_NEXT, 1, s.page < pcPages() - 1]]) {
    fillCircle(b.x, b.y, b.r, on ? '#fff' : '#cfd8e6'); strokeCircle(b.x, b.y, b.r, on ? '#5b7fb8' : '#b9c4d6', 2.5);
    fillTri(b.x - 7 * k, b.y - 13, b.x - 7 * k, b.y + 13, b.x + 13 * k, b.y, on ? '#2f4a7a' : '#9aa8bf');
  }
  ctext(`${game.box.length}/${RULES.pc.places}`, 331, 2.2, UI.UI_INK);
  for (let i = 0; i < pcPages(); i++) { const x = CX + (i - (pcPages() - 1) / 2) * 20; if (i === s.page) fillCircle(x, 364, 5.5, UI.UI_INK); else strokeCircle(x, 364, 4.5, UI.UI_INK, 1.5); }
  backSign(411);
  const p = anyPet(s.sel);
  if (!p) { s.sel = 0; return; }
  const c = PC_CARD, d = DEX[p.speciesId], stored = boxed(p), name = `${p.shiny ? '*' : ''}${petName(p)}`;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.45)');
  tile({ ...c, h: stored ? c.h : c.h - 44 }, UI.UI_INK, 2.5);
  ctext(name, 70, fit(name, 2.5, 230), d.accent); ctext(`Lv ${p.level()}`, 96, 2.1, GREY);
  drawPmd(g, monOf(p), PMD_IDLE, CX, 222, now, true, false, 3.5);
  if (p.ctype) typeIcon(p.ctype, 112, 140, 20);
  const kn = knownNature(p); if (kn) natureSign(p.nature, 354, 140, 20);
  big(PC_MOVE, stored ? 'up' : 'down', stored ? 'TAKE IT OUT' : 'INTO THE PC', stored ? GOOD : '#5b7fb8');
  big(PC_STATS, '', 'STATS', BLUE); big(PC_CLOSE, 'back', 'BACK', CREAM, UI.UI_INK, 2.1);
  if (stored && RULES.allowRelease) {  // only here, and only by holding: nobody is let go by accident
    const b = PC_FREE, k = holdingRelease() ? Math.min(1, (now - touch.t0) / HOLD_MS) : 0;
    fillRound(b.x, b.y, b.w, b.h, 11, UI.UI_TRACK);
    if (k > 0.04) fillRound(b.x, b.y, Math.max(22, b.w * k), b.h, 11, UI.UI_BAR_BAD);
    ctext('HOLD TO LET GO', b.y + 10, 2.1, k > 0.5 ? '#fff' : UI.UI_INK);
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
  if (Math.hypot(x - PC_PREV.x, y - PC_PREV.y) < PC_PREV.r + 10) { pcPage(-1); sfx('tap'); } else if (Math.hypot(x - PC_NEXT.x, y - PC_NEXT.y) < PC_NEXT.r + 10) { pcPage(1); sfx('tap'); } else if (y > 388) goHome();
}

// ---------------------------------------------------------------- bag (the shared inventory)
// What the player owns, with how many and what each is for. Things are used where they
// apply: healing during an expedition, gifts from the encounter screen.
const bagRow = (i, n) => ({ x: i === n - 1 && n % 2 ? 156 : 74 + (i % 2) * 164, y: 76 + Math.floor(i / 2) * 160, w: 154, h: 150 });
// World Expansion V2: many more things, so pages; the special ones first
const bagAll = () => { const l = contents(game.bag); return worldOn() ? [...l.filter((q) => ['candy', 'key'].includes(q.category)), ...l.filter((q) => !['candy', 'key'].includes(q.category))] : l; };
const bagPages = () => (worldOn() ? Math.max(1, Math.ceil(bagAll().length / 4)) : 1), bagList = () => { ui.bagPage = worldOn() ? Math.min(ui.bagPage, bagPages() - 1) : 0; return bagAll().slice(ui.bagPage * 4, ui.bagPage * 4 + 4); };
const BAG_PREV = { x: 128, y: 414 }, BAG_NEXT = { x: 338, y: 414 }, eaters = () => game.pets.filter((p) => !p.isEgg()).slice(0, 6);
const eaterAt = (i, n) => ({ x: CX - (Math.min(3, n) * 104) / 2 + (i % 3) * 104 + 2, y: (n > 3 ? 116 : 160) + Math.floor(i / 3) * 104, w: 100, h: 98 }), THING_OK = { x: CX - 85, y: 300, w: 170, h: 72 };
function drawBagCard() {  // a closer look: who gets the candy, or what a thing is
  if (ui.thing) {
    const d = ITEMS[ui.thing]; popup(78, 310); itemIcon(ui.thing, CX - 54, 96, 9); bigTitle(d.name, 218, 2.5);
    if (sellPrice(ui.thing)) drawMoney(sellPrice(ui.thing), CX, 256, 2.5); big(THING_OK, 'back', 'BACK', CREAM, UI.UI_INK); return;
  }
  const p = petByUid(ui.candy);
  popup(66, 334);
  if (!p) { const l = eaters(); itemIcon('candy', CX - 24, 70, 4); l.forEach((q, i) => { const r = eaterAt(i, l.length); tile(r, game.whyNoCandy(q) ? UI.UI_TRACK : GOOD, 3); faceIn(q.speciesId, q.shiny, r.x + 26, r.y + 10, 1.2); ctext(`Lv ${q.lv}`, r.y + 70, 2, UI.UI_INK, r.x + 50); }); big(THING_OK.y < 320 ? { ...THING_OK, y: 326, h: 62 } : THING_OK, 'back', 'BACK', CREAM, UI.UI_INK); return; }
  faceIn(p.speciesId, p.shiny, CX - 44, 90, 2.2); ctext(`Lv ${p.lv}`, 212, 3, UI.UI_INK, CX - 84); sign('next', CX, 224, 17, GREY); ctext(`Lv ${p.lv + 1}`, 212, 3, '#7a5cf0', CX + 84);
  big(ASK_YES, 'yes', '', GOOD); big(ASK_NO, 'no', '', BAD);
}
function bagCardTap(x, y) {
  if (ui.thing) { if (inBox(THING_OK, x, y) || !inBox({ x: 68, y: 78, w: 330, h: 310 }, x, y)) { ui.thing = ''; sfx('tap'); } return; }
  const p = petByUid(ui.candy);
  if (!p) { const l = eaters(), i = l.findIndex((_, k) => inBox(eaterAt(k, l.length), x, y)); if (i < 0) { if (y > 322 || y < 66) { ui.candy = null; sfx('tap'); } return; } const e = game.whyNoCandy(l[i]); if (e) { toast(e); sfx('deny'); } else { ui.candy = l[i].uid; sfx('tap'); } return; }
  if (inBox(ASK_NO, x, y)) { ui.candy = -1; sfx('tap'); return; } if (!inBox(ASK_YES, x, y)) return;
  const e = game.useCandy(p); if (e) { toast(e); sfx('deny'); } else { toast(`${petName(p)} is level ${p.lv}!`); sfx('medal'); } ui.candy = null;
}
function renderBag() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  bigTitle('BAG', 32, 2.8);
  const list = worldOn() ? bagList() : contents(game.bag).slice(0, 4), p = game.tripPet(), t = game.world.trip;
  if (!list.length) { pic('🎒', CX, 184, 110); bigTitle('NOTHING YET', 262, 2.4); }
  list.forEach((it, i) => {
    const r = bagRow(i, list.length), usable = p && !whyCantUse(game.world, p, game.bag, it.id);
    tile(r, usable ? GOOD : UI.UI_TRACK, 3);
    if (it.id === 'share') { const on = game.sharing(); itemIcon('share', r.x + 41, r.y + 14, 6); fillRound(r.x + 32, r.y + 98, 90, 38, 19, on ? GOOD : UI.UI_TRACK); fillCircle(r.x + (on ? 103 : 51), r.y + 117, 15, '#fff'); ctext(on ? 'ON' : 'OFF', r.y + 108, 2, on ? '#fff' : GREY, r.x + (on ? 62 : 90)); return; }
    itemIcon(it.id, r.x + 10, r.y + 40, 6); const s = `x${it.n}`; text(s, r.x + 92, r.y + 62, fit(s, 3, 56), UI.UI_INK);
  });
  if (bagPages() > 1) { arrow(BAG_PREV, -1, ui.bagPage > 0); arrow(BAG_NEXT, 1, ui.bagPage < bagPages() - 1); }
  backSign(414);
  if (worldOn() && (ui.thing || ui.candy)) { drawBagCard(); return; }
  if (ui.bagAsk && p && t && ITEMS[ui.bagAsk]) {  // nothing from the bag is ever used without a yes
    const max = maxHp(p), to = Math.min(max, Math.round(t.hp) + healOf(p, ui.bagAsk));
    popup(78, 310);
    itemIcon(ui.bagAsk, 94, 112, 6.2); sign('next', CX - 14, 154, 17, GREY); faceIn(p.speciesId, p.shiny, CX + 20, 110, 2.2);
    sign('heart', 120, 244, 17); thickBar(146, 230, 226, 28, to / max, '#a6d9b5');  // now, and with the berry
    const w = Math.max(28, (226 * Math.min(t.hp, max)) / max); fillRound(146, 230, w, 28, 14, GOOD);
    big(ASK_YES, 'yes', '', GOOD); big(ASK_NO, 'no', '', BAD);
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
  if (worldOn()) {
    if (ui.thing || ui.candy) { bagCardTap(x, y); return; }
    if (bagPages() > 1) for (const [b, d] of [[BAG_PREV, -1], [BAG_NEXT, 1]]) if (onArrow(b, x, y)) { ui.bagPage = Math.max(0, Math.min(bagPages() - 1, ui.bagPage + d)); sfx('tap'); return; }
    const l = bagList(), k = l.findIndex((_, j) => inBox(bagRow(j, l.length), x, y)), it = l[k];
    if (!it) { if (y > 388) goHome(); return; }
    if (it.id === 'share') { game.toggleShare(); toast(game.sharing() ? 'The whole team learns' : 'Only who does it learns'); sfx('tap'); return; }
    if (it.id === 'candy') { ui.candy = -1; sfx('tap'); return; }
    if (!p || it.drawn || !it.use.includes('trip')) { ui.thing = it.id; sfx('tap'); return; }
    const why = whyCantUse(game.world, p, game.bag, it.id); if (why) { toast(why); sfx('deny'); } else { ui.bagAsk = it.id; sfx('tap'); }
    return;
  }
  const list = contents(game.bag).slice(0, 4), i = list.findIndex((_, k) => inBox(bagRow(k, list.length), x, y));
  if (i < 0) { if (y > 388) goHome(); return; }
  if (!p) { toast('For expeditions'); return; }
  const id = contents(game.bag)[i].id, why = whyCantUse(game.world, p, game.bag, id);
  if (why) { toast(why); sfx('deny'); } else { ui.bagAsk = id; sfx('tap'); }
}

// ---------------------------------------------------------------- Poke Mart (economy.js, gear.js)
// Buy equipment, sell berries. Every purchase and sale is written at once; after one, taps are
// ignored for a moment so a double tap can't buy twice.
const MART_TABS = { buy: { x: CX - 122, y: 50, w: 118, h: 42 }, sell: { x: CX + 4, y: 50, w: 118, h: 42 } }, MART_N = 4;
const martRow = (i, n = 4) => ({ x: i === n - 1 && n % 2 ? 153 : 70 + (i % 2) * 166, y: 102 + Math.floor(i / 2) * 126, w: 160, h: 120 });
const MART_PREV = { x: 118, y: 388 }, MART_NEXT = { x: 348, y: 388 };
const MART_CLOSE = { x: CX + 52, y: 286, w: 100, h: 86 }, SELL_CLOSE = { x: CX - 73, y: 318, w: 146, h: 66 };
const martBuy = (more) => ({ x: CX - 152, y: 286, w: more ? 118 : 194, h: 86 }), MART_PLACE = { x: CX - 26, y: 286, w: 70, h: 86 };  // more: one is in storage, it can be placed
const SELL_ONE = { x: CX - 152, y: 206, w: 146, h: 96 }, SELL_ALL = { x: CX + 6, y: 206, w: 146, h: 96 };
function drawMoney(n, cx, y, size = 1.9, col = UI.UI_INK) {
  const t = String(n), tw = textW(t, size), cs = Math.max(2, Math.round(size));
  const w = 11 * cs + 6 + tw, x = cx - w / 2;
  if (!art('sign_coin', x + (11 * cs) / 2, y + 4.25 * size, 12 * cs)) drawArt(g, 'coin', x + (11 * cs) / 2, y + 11 * cs - 1 + (8.5 * size - 11 * cs) / 2, cs, { shadow: false });
  text(t, x + 11 * cs + 6, y, size, col);
}
function openMart() { ui.screen = 'mart'; ui.mart = { tab: 'buy', page: 0, ask: '' }; }
const WARES = () => (worldOn() ? ['candy', 'share'] : []), isWare = (id) => WARES().includes(id), martIds = () => [...WARES(), ...GEAR_IDS];  // World Expansion V2: two more things to buy
const martPages = () => Math.max(1, ui.mart.tab === 'buy' ? Math.ceil(martIds().length / MART_N) : worldOn() ? Math.ceil(sellable().length / MART_N) : 1);
function martPage(d) { if (ui.mart.ask) return; ui.mart.page = Math.max(0, Math.min(martPages() - 1, ui.mart.page + d)); }
const sellable = () => contents(game.bag).filter((it) => canSell(it.id));
// what a thing helps with: a picture
function helps(d, x, y) { if (d.stat) badge(d.stat, x, y, 20); else sign({ fun: 'ball', rest: 'bolt', wash: 'bubbles' }[d.kind], x, y, 22); }
function renderMart() {
  const M = ui.mart;
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  drawMoney(game.purse.money, CX, 22, 2.3);
  for (const [k, b] of Object.entries(MART_TABS)) { fillRound(b.x, b.y, b.w, b.h, 21, M.tab === k ? UI.UI_INK : UI.UI_TRACK); ctext(k.toUpperCase(), b.y + 12, 2.2, M.tab === k ? '#fff' : UI.UI_INK, b.x + b.w / 2); }
  if (M.tab === 'buy') {
    martIds().slice(M.page * MART_N, M.page * MART_N + MART_N).forEach((id, i) => {
      if (isWare(id)) { const r = martRow(i), cost = RULES.world.price[id], n = count(game.bag, id), has = id === 'share' && n; tile(r, '#ffc93c', 3); itemIcon(id, r.x + 44, r.y + 8, 6); if (has) sign('check', r.x + r.w / 2, r.y + 99, 13, GOOD); else drawMoney(cost, r.x + r.w / 2, r.y + 88, 2.3, game.purse.money >= cost ? UI.UI_INK : BAD); if (n && !has) countDot(n, r.x + 142, r.y + 18); return; }
      const d = GEAR[id], r = martRow(i), n = owned(game.gear, id);
      tile(r); drawArtIn(g, id, r.x + 10, r.y + 8, 140, 70, 5);
      drawMoney(d.price, r.x + r.w / 2, r.y + 88, 2.3, game.purse.money >= d.price ? UI.UI_INK : BAD);
      if (n) countDot(n, r.x + 142, r.y + 18);
    });
    const pages = martPages();
    if (pages > 1) { arrow(MART_PREV, -1, M.page > 0); arrow(MART_NEXT, 1, M.page < pages - 1); }
  } else {
    M.page = Math.min(M.page, martPages() - 1); const list = sellable().slice(M.page * MART_N, M.page * MART_N + 4);
    if (martPages() > 1) { arrow(MART_PREV, -1, M.page > 0); arrow(MART_NEXT, 1, M.page < martPages() - 1); }
    if (!list.length) { pic('🎒', CX, 190, 90); bigTitle('NO BERRIES', 252, 2.4); }
    list.forEach((it, i) => {
      const r = martRow(i, list.length), s = `x${it.n}`;
      tile(r); itemIcon(it.id, r.x + 20, r.y + 12, 4.6); text(s, r.x + 86, r.y + 32, fit(s, 2.8, 66), UI.UI_INK);
      drawMoney(sellPrice(it.id), r.x + r.w / 2, r.y + 88, 2.3, '#b8860b');
    });
  }
  backSign(404);
  if (!M.ask) return;
  // a closer look: buy (or place what was bought), or sell
  popup(66, 334);
  if (M.ask.startsWith('sell:')) {
    const id = M.ask.slice(5), n = count(game.bag, id), s = `x${n}`;
    itemIcon(id, CX - 92, 90, 6.5); text(s, CX + 20, 124, fit(s, 4, 110), UI.UI_INK);
    [[SELL_ONE, 1, GOOD], [SELL_ALL, n, '#e39a1c']].forEach(([b, k, col]) => { big(b, '', '', col); ctext(`x${k}`, b.y + 14, 2.6, '#fff', b.x + b.w / 2); drawMoney(`+${k * sellPrice(id)}`, b.x + b.w / 2, b.y + 56, 2.3, '#fff'); });
    big(SELL_CLOSE, 'no', '', BAD);
    return;
  }
  if (isWare(M.ask)) {
    const id = M.ask, cost = RULES.world.price[id], can = game.purse.money >= cost && !(id === 'share' && count(game.bag, id)), b = martBuy(false);
    itemIcon(id, CX - 60, 80, 10); if (count(game.bag, id)) countDot(count(game.bag, id), CX + 90, 100, 20); bigTitle(ITEMS[id].name, 208, 2.6);
    if (id === 'candy') { ctext('Lv', 246, 2.6, UI.UI_INK, CX - 22); sign('up', CX + 22, 257, 16, GOOD); } else eaters().slice(0, 4).forEach((p, i, l) => faceIn(p.speciesId, p.shiny, CX + (i - l.length / 2) * 46 + 4, 238, 0.95));
    big(b, '', '', can ? GOOD : UI.UI_TRACK); drawMoney(cost, b.x + b.w / 2, b.y + 30, 3, can ? '#fff' : GREY); big(MART_CLOSE, 'no', '', BAD); return;
  }
  const id = M.ask, d = GEAR[id], more = stored(game.gear, id) > 0, afford = game.purse.money >= d.price, b = martBuy(more), n = owned(game.gear, id);
  drawArtIn(g, id, CX - 90, 82, 180, 104, 6); if (n) countDot(n, CX + 118, 104, 20);
  bigTitle(d.name, 196, 2.5);
  helps(d, CX - 22, 247); sign('up', CX + 26, 247, 18, GOOD);
  big(b, '', '', afford ? GOOD : UI.UI_TRACK); drawMoney(d.price, b.x + b.w / 2, b.y + 30, more ? 2.3 : 3, afford ? '#fff' : GREY);
  if (more) big(MART_PLACE, 'home', '', BLUE);
  big(MART_CLOSE, 'no', '', BAD);
}
function martTap(x, y) {
  const M = ui.mart;
  if (millis() < ui.lockUntil) return;  // just bought or sold: no double transactions
  const lock = () => { ui.lockUntil = millis() + RULES.economy.lockMs; };
  if (M.ask) {
    if (inBox(M.ask.startsWith('sell:') ? SELL_CLOSE : MART_CLOSE, x, y)) { M.ask = ''; sfx('tap'); return; }
    if (M.ask.startsWith('sell:')) {
      const id = M.ask.slice(5), n = count(game.bag, id), k = inBox(SELL_ONE, x, y) ? 1 : inBox(SELL_ALL, x, y) ? n : 0;
      if (!k) return;
      const r = game.sellItem(id, k);
      if (r.error) { toast(r.error); sfx('deny'); return; }
      lock(); toast(`+${r.money} coins`); sfx('eat');
      if (!count(game.bag, id)) M.ask = '';
      return;
    }
    if (isWare(M.ask)) { if (inBox(martBuy(false), x, y)) { const e = game.buyWare(M.ask); if (e) { toast(e); sfx('deny'); } else { lock(); toast(`Bought: ${title(ITEMS[M.ask].name)}`); sfx('medal'); if (M.ask === 'share') M.ask = ''; } } return; }
    if (inBox(martBuy(stored(game.gear, M.ask) > 0), x, y)) {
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
    if (onArrow(MART_PREV, x, y)) { martPage(-1); return; }
    if (onArrow(MART_NEXT, x, y)) { martPage(1); return; }
    const i = [0, 1, 2, 3].find((k) => inBox(martRow(k), x, y)), id = i === undefined ? null : martIds()[M.page * MART_N + i];
    if (id) { M.ask = id; sfx('tap'); return; }
  } else {
    if (martPages() > 1 && onArrow(MART_PREV, x, y)) { martPage(-1); return; } if (martPages() > 1 && onArrow(MART_NEXT, x, y)) { martPage(1); return; }
    const list = sellable().slice(M.page * MART_N, M.page * MART_N + 4), i = list.findIndex((_, k) => inBox(martRow(k, list.length), x, y));
    if (i >= 0) { M.ask = `sell:${list[i].id}`; sfx('tap'); return; }
  }
  if (y > 380) goHome();
}

// ---------------------------------------------------------------- battle (automatic 1v1)
// Pick a stage; the companion fights. The fight is resolved up front (battle.js) and
// the result applied immediately, then played back as an animation. Tap = 3x speed.
const INTRO_MS = 1600, OUTRO_MS = 2200;
const BT_ME = { x: 146, y: 352 }, BT_FOE = { x: 320, y: 200 };

function openBattle() {
  startEffort();
  ui.screen = 'battle';
  ui.bt = { phase: 'pick', ids: ui.teamIds, stage: Math.min(game.player.challengeStage, RULES.battle.stages) };
}
// A battle of teams (teams.js). Each fight is resolved when it begins, and the battle's result is
// written as soon as it is decided, before it is seen. o: { stage } on the ladder, { free } to try out
const v2 = () => RULES.v2.on;  // Combat V2 (DESIGN.md §18): on in the game since 2026-12-27; a switch in the test version
RULES.v2.on = true; ui.angled = !globalThis.__dev;  // fights seen at an angle: not on the device, it hasn't got those pictures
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
const sendCard = (i, n) => ({ x: CX - (n * 118 - 6) / 2 + i * 118, y: 186, w: 112, h: 190 });
const hpBar = (x, y, w, share, h = 12) => { fillRound(x, y, w, h, h / 2, UI.UI_TRACK); if (share > 0) fillRound(x, y, Math.max(h, w * share), h, h / 2, share > 0.5 ? UI.UI_BAR_OK : share > 0.2 ? UI.UI_BAR_WARN : UI.UI_BAR_BAD); };
function renderChoose() {
  const bt = ui.bt, foe = bt.foes[bt.at], n = bt.team.length;
  g.drawImage(sceneCanvas(currentScene()), 0, 0); fillRect(0, 0, W, W, 'rgba(20,20,40,0.55)');
  fillRound(113, 26, 240, 116, 22, 'rgba(255,255,255,0.96)'); faceIn(foe.f.dex, !!foe.f.shiny, 130, 42, 2);
  typeIcon(foe.f.type, 248, 54, 15); text(`Lv ${foe.f.level}`, 272, 45, 2.2, UI.UI_INK); hpBar(232, 76, 106, foe.hp / foe.f.maxHp, 20); teamDots(bt.foes, 285, 118);
  if (v2()) { if (bt.team.gift) V2.mark(bt.team.gift.kind, 396, 164, 13); if (bt.team.trap) V2.mark(bt.team.trap.kind, 70, 164, 13); if (foe.st && foe.st.cond) V2.mark(foe.st.cond, 209, 50, 12); }
  bigTitle('WHO GOES NEXT?', 156, 2.4, '#fff', 280);
  bt.team.forEach((x, i) => {
    const r = sendCard(i, n), mid = r.x + r.w / 2, stays = x === bt.cur && !x.out, m = matchup(x.f, foe.f), mine = bestOf(m.mine), its = bestOf(m.theirs);
    g.globalAlpha = x.out ? 0.5 : 1;
    tile(r, stays ? '#ffc93c' : UI.UI_INK, stays ? 5 : 2); faceIn(x.f.dex, !!x.f.shiny, mid - 28, r.y + 12, 1.4); hpBar(r.x + 12, r.y + 77, 88, x.hp / x.f.maxHp, 13);
    typeIcon(x.f.type, r.x + 20, r.y + 108, 11); text(`Lv ${x.f.level}`, r.x + 38, r.y + 100, 2, UI.UI_INK);
    // the swords: its best attack on the other one; the shield: the other one's best attack on it
    if (mine) { icon('battle', r.x + 22, r.y + 138, 12); effectChip(mine, r.x + 70, r.y + 138, false, 0.76); } if (its) { natureSign('brave', r.x + 22, r.y + 169, 12); effectChip(its, r.x + 70, r.y + 169, true, 0.76); }
    g.globalAlpha = 1;
    if (x.out) sign('cross', mid, r.y + 42, 28, BAD); else if (v2() && x.st && x.st.cond) V2.mark(x.st.cond, r.x + r.w - 16, r.y + 18, 12);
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

// ui.angled (a switch in the test version): in a fight both face each other along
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
  // a badge, a cup, a star: on the devices the fight behind it is one still picture (a whole screen to paint in every frame)
  if (CALM && bt.prizeAt && !bt.baking && prizeOf(bt)) {
    bt.last = now; still(`prize${bt.prizeAt}`, () => { bt.baking = true; try { renderBattle(now); } finally { bt.baking = false; } });
    V2.drawPrize(prizeOf(bt), now - bt.prizeAt, 'front'); return;
  }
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
  const box = (f, cur, full, x, y, boss) => {
    const meter = f.moves.length > 2, h = meter ? 74 : 61, name = `${f.shiny ? '*' : ''}${f.name.slice(0, 11)}`, lv = `Lv ${f.level}`, room = 154 - textW(lv, BIG);
    fillRound(x, y, 206, h, 14, 'rgba(255,255,255,0.95)'); strokeRound(x, y, 206, h, 14, boss ? '#e0a818' : UI.UI_INK, boss ? 4 : 2);
    typeIcon(f.type, x + 20, y + 19, 12); { const n = fit(name, 1.95, room); text(name, x + 37, y + 19 - 4.25 * n, n, UI.UI_INK); } text(lv, x + 196 - textW(lv, BIG), y + 11, BIG, GREY);
    hpBar(x + 12, y + 35, 182, cur / f.maxHp, 18);
    if (meter) thickBar(x + 12, y + 58, 182, 9, full / 100, full >= 100 && Math.floor(now / 120) % 2 ? '#ffd35a' : '#7a5cf0');  // the charge: from the level that has a charged attack
  };
  box(bt.foe, hp[1], charge[1], 66, 82, bt.foe.stage && bt.foe.stage.boss); box(bt.me, hp[0], charge[0], 196, 326);
  if (bt.foes && bt.foes.length > 1) teamDots(bt.foes, CX, 60, over || !v2() ? null : bt.foes[bt.at]);
  if (bt.team && bt.team.length > 1) teamDots(bt.team, 290, 416, over || !v2() ? null : bt.cur);

  if (v2()) { V2.drawStates(bt.onNow[1], 288, 96); V2.drawStates(bt.onNow[0], 414, 338, -1); if (pops.length) V2.drawPops(pops, mid.map((q) => ({ x: q.x, y: q.y - 34 })), te - HIT_AT); }
  // the attack's name, next to whoever uses it
  if (move) {
    const mine = evs[idx].who === 0, charged = move.kind === 'charged', n = fit(move.name, 2.4, 170), h = 40, w2 = textW(move.name, n) + 62, x = mine ? 48 : 418 - w2, y = 214;
    fillRound(x, y, w2, h, 20, TYPE_COL[move.type]); strokeRound(x, y, w2, h, 20, charged ? '#ffe27a' : '#fff', charged ? 4 : 2); typeIcon(move.type, x + 22, y + 20, 14);
    text(move.name, x + 46, y + h / 2 - 4.25 * n, n, '#fff');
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
    ctext(label, 204, fit(label, BIG, 280), UI.UI_BAR_WARN);
    ctext(`${bt.foe.name}!`, 229, 2.6, '#fff');
  }
  if (bt.fast && !over) ctext('>> x3', 24, BIG, '#fff');
  if (v2() && bt.me.friend && (over || (idx < 0 && bt.isNew[0] && bt.clock > ballAt + 900))) moodOf(bt.me.friend.dex, bt.me.friend.shiny, !over || bt.won ? 'Joyous' : 'Worried', 52, 262, 1.1, 'heart');
  const prize = over && bt.final && bt.clock - bt.endAt > OUTRO_MS ? prizeOf(bt) : null;
  if (prize) { V2.drawPrize(prize, now - (bt.prizeAt ||= now), bt.baking ? 'back' : ''); return; }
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
const gainWord = (r, p) => (r.gained ? `LEVEL ${r.level}!` : p && !p.xpNeeded() ? 'TOP LEVEL' : `+${r.amount} XP`);
const xpShare = (p) => { const need = p ? p.xpNeeded() : 0; return need ? Math.min(1, p.xp / need) : 1; };
const RES_OK = { x: CX - 80, y: 312, w: 160, h: 62 };
const winWord = (won, y, n) => ctext(won ? 'YOU WIN!' : 'LOST...', y, n, won ? GOOD : BAD);
// one fought: its face, the bar up to the next level, and the coins (or what else there is to show)
function drawResult(head, r, p, below) {
  popup(70, 326); head();
  if (p) faceIn(p.speciesId, p.shiny, 94, 140, 1.8);
  const s = gainWord(r, p); text(s, 184, 146, fit(s, 2.8, 190), r.gained ? GOOD : UI.UI_INK); thickBar(184, 182, 190, 28, xpShare(p), r.gained ? '#ffc93c' : GOOD);
  if (r.learned.length) { const l = `NEW: ${r.learned.join(', ')}`; bigTitle(l, 226, 2.2, '#7a5cf0'); }
  below(r.learned.length ? 278 : 264); big(RES_OK, 'yes', 'OK', GOOD);
}
const coinsWon = (n, y) => { if (n) { const s = `+${n}`, w = textW(s, 3.4) + 54; art('sign_coin', CX - w / 2 + 24, y, 46); text(s, CX - w / 2 + 54, y - 14, 3.4, '#b8860b'); } };
function renderBattleResult() {
  if (ui.bt.wild) return renderWildResult();
  const bt = ui.bt;
  if (bt.free) { popup(120, 230); winWord(bt.won, 170, 3.7); big({ ...RES_OK, y: 260 }, 'yes', 'OK', GOOD); return; }
  const list = bt.reward.list, money = bt.reward.money + bt.reward.first;
  if (list.length > 1) return renderTeamResult(bt, list, money);
  drawResult(() => winWord(bt.won, 90, 3.7), list[0], petByUid(list[0].uid), (y) => coinsWon(money, y));
}

// several fought: a row for each, with its experience
function renderTeamResult(bt, list, money) {
  popup(54, 360, 312); winWord(bt.won, money ? 68 : 84, 3);
  if (money) { const s = `+${money}`, w = textW(s, 2.6) + 42; art('sign_coin', CX - w / 2 + 17, 117, 34); text(s, CX - w / 2 + 42, 106, 2.6, '#b8860b'); }
  list.slice(0, 3).forEach((r, i) => {
    const p = petByUid(r.uid), y = 144 + i * 64; if (!p) return;
    faceIn(p.speciesId, p.shiny, 92, y, 1.25);
    const s = r.learned.length ? `NEW: ${r.learned.join(', ')}` : gainWord(r, p); text(s, 160, y, fit(s, 2.2, 210), r.learned.length ? '#7a5cf0' : r.gained ? GOOD : UI.UI_INK);
    thickBar(160, y + 25, 210, 24, xpShare(p), r.gained ? '#ffc93c' : GOOD);
  });
  big({ ...RES_OK, y: 342, h: 58 }, 'yes', 'OK', GOOD);
}

// after a fight out there: what it brought and how much HP is left for the rest of the trip
function renderWildResult() {
  const bt = ui.bt, r = bt.reward, p = petByUid(bt.uid), offer = wildOffer(bt);
  if (offer) { drawCatch(offer, 'YOU WIN!', r); return; }  // beaten: it may come along. No chance involved, only room
  drawResult(() => (bt.fainted ? ctext('FAINTED', 90, 3.7, BAD) : winWord(bt.won, 90, 3.7)), r, p, (y) => {
    if (bt.fainted) { pic('🏠', CX - 24, y, 50); pic('💤', CX + 30, y, 38); }  // it goes home to rest
    else if (r.money) coinsWon(r.money, y);
    else { const k = Math.max(0, bt.hp) / bt.maxHp; sign('heart', 114, y, 17); hpBar(142, y - 14, 210, k, 28); }
  });
}
const WIN_TAKE = { x: CX - 152, y: 286, w: 168, h: 84 }, WIN_GO = { x: CX + 28, y: 286, w: 124, h: 84 };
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
function drawWhite(m, act, cx, groundY, s, mirror, exact = 0) {
  const a = m && (m.acts[act] || m.acts[PMD_IDLE]);
  if (!a) return;
  const fr = a.frames[a.frames.length - 1];
  let c = whiteOf.get(fr);
  if (!c) {
    const src = fr.sil; c = document.createElement('canvas'); c.width = a.w; c.height = a.h;
    const x = c.getContext('2d'); x.drawImage(src, 0, 0, a.w, a.h); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, a.w, a.h);
    whiteOf.set(fr, c);
  }
  const sc = exact || pmdScale(m, s);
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
  popup(76, 314); cardFace(c.dex, 'joined', CX - 40, 98); if (c.pc) toPcDot(CX - 62, 112);
  bigTitle('CAPTURED!', 202, 3.2, GOOD); bigTitle(`${name} Lv ${c.lv}`, 242, 2.3); big({ ...FOUND_OK, y: 294 }, 'yes', 'OK', GOOD);
  g.globalAlpha = 1;
}

// Before the fight: both sides, how every attack works on the other, energy. The numbers
// come from the functions the fight itself uses (battle.js matchup).
const BT_FIGHT = { x: 238, y: 306, w: 160, h: 66 }, BT_SWAP = { x: 68, y: 306, w: 160, h: 66 };
const WILD_FIGHT = { x: 204, y: 350, w: 188, h: 52 }, WILD_BACK = { x: 74, y: 350, w: 120, h: 52 };
const STAGE_PREV = { x: 122, y: 62 }, STAGE_NEXT = { x: 344, y: 62 }, STAGE_PICK = { x: 158, y: 12, w: 150, h: 58 };
const ON_ME = { super: 'weak', neutral: 'neutral', weak: 'super', immune: 'super' };  // colors of what hits the player
// how hard an attack hits: up or down, and how many times. Green is good for the player
const times = (mult) => (mult === 0.5 ? '/2' : `x${mult}`);
function effectChip(o, x, y, onMe = false, k = 1) {
  const up = o.kind === 'super', flat = o.kind === 'neutral', c = flat ? '#8b8794' : up !== onMe ? GOOD : BAD, n = k > 0.9 ? 2.2 : BIG, w = 68 * k, h = 36 * k;
  fillRound(x - w / 2, y - h / 2, w, h, h / 2, c); if (!flat) sign(up ? 'up' : 'down', x - w * 0.24, y, 11 * k, '#fff');
  const s = times(o.mult); ctext(s, y - 4.25 * n, Math.min(n, (n * w * 0.52) / textW(s, n)), '#fff', flat ? x : x + w * 0.2);
}
const FORCE = { super: 2, neutral: 1, weak: 0, immune: -1 };
// the attack that works best on the other one
const bestOf = (rows) => rows.filter((o) => !o.move.job).sort((a, b) => FORCE[b.kind] - FORCE[a.kind])[0];
// who comes along: chosen on the TEAM screen, else the companion and whoever is ready
const teamList = () => [game.companion, ...game.pasture].filter((p) => p && !p.isEgg() && !p.away);
function teamOf(bt) {
  return pickTeam(game.pets, game.companion, bt.ids, ui.teamSize, typeLater);
}
const typeLater = new Set();  // LATER was the answer to choosing a type: not asked again for a team until the app is closed
// the chosen team, in order; kept until the app is closed. Taking somebody out makes it smaller (`size`), only a new order doesn't
function setTeam(ids, size = ui.teamSize) { ui.bt.ids = ui.teamIds = ids; ui.teamSize = size; }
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
// the road of stages: who waits where (its strongest one), and what is known about it
const stops = new Map();
function stopOf(n) {
  const pl = game.player, lv = Math.round(teamLevel(teamOf(ui.bt))), k = `${v2()}/${n}/${lv}/${n < pl.challengeStage}/${pl.journey.cups}/${pl.journey.stars[n]}`;
  if (!stops.has(k)) {
    if (stops.size > 80) stops.clear();
    const t = v2() ? trainerAt(n, pl, lv) : null, l = t ? trainerTeam(n, 3, pl, lv) : wildTeam(n, 3);
    stops.set(k, { t, dex: l[l.length - 1].dex, kind: t ? t.kind : 'trainer', type: t ? t.type : '', star: !!t && t.star });
  }
  return stops.get(k);
}
function trailOf(bt) {
  bt.mapPage ??= pageOf(bt.stage || 1);
  const end = (bt.mapPage + 1) * STOPS, b = v2() && V2.badgeName(end), all = RULES.battle.stages;
  return { page: bt.mapPage, pages: Math.ceil(all / STOPS), now: bt.stage, best: Math.min(game.player.challengeStage, all), all: game.player.challengeStage > all, stop: stopOf, scene: sceneCanvas, badge: V2.badge, cup: V2.cup,
    name: b ? `${b} GYM` : v2() && end === all ? 'THE CUP' : `${end - STOPS + 1} - ${end}`, face: (d, x, y, s) => faceIn(d, false, x, y, s), shadow: shadowIn,
    stand: (x, y) => { const p = teamOf(bt)[0], m = p && getMon(p.speciesId, p.shiny), a = m && m.acts[PMD_IDLE]; if (!a) return; fillEllipse(x, y, 24, 7, 'rgba(0,0,0,0.28)'); drawPmd(g, m, PMD_IDLE, x, y, millis(), true, false, Math.min(2.4, 66 / a.h, 60 / a.w)); } };
}
function trailPage(d) { const bt = ui.bt, n = Math.max(0, Math.min(trailOf(bt).pages - 1, bt.mapPage + d)); if (n !== bt.mapPage) { bt.mapPage = n; sfx('tap'); } }
function renderBattlePick(now) {
  const bt = ui.bt;
  if (bt.swap) return renderTeam();
  if (bt.map) return drawTrail(trailOf(bt));
  const b = RULES.battle, team = teamOf(bt), p = team[0], trainer = v2() ? trainerAt(bt.stage, game.player, teamLevel(team)) : null, foes = foesOf(bt.stage, Math.max(1, team.length), teamLevel(team)), foe = foes[0], boss = foes[foes.length - 1].stage.boss;
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const best = Math.min(game.player.challengeStage, b.stages), cleared = bt.stage < game.player.challengeStage;
  const stageHead = () => {  // the stage; a tap on it opens the list of all stages
    const s = trainer ? (trainer.kind === 'cup' ? 'FINAL' : trainer.kind === 'trainer' ? `STAGE ${bt.stage}` : `${bt.stage} ${V2.KIND[trainer.kind][0]}`) : `${boss ? 'BOSS' : 'STAGE'} ${bt.stage}`;
    fillRound(STAGE_PICK.x, 22, STAGE_PICK.w, 40, 20, 'rgba(255,255,255,0.95)'); const n = fit(s, 2.2, 104); ctext(s, 42 - 4.25 * n, n, boss ? '#c2701a' : UI.UI_INK, CX - 12);
    fillTri(CX + 52, 37, CX + 68, 37, CX + 60, 48, UI.UI_INK); if (cleared) { fillCircle(STAGE_PICK.x + 8, 28, 12, '#fff'); sign('check', STAGE_PICK.x + 8, 28, 10, GOOD); }
    if (bt.stage > 1) arrow(STAGE_PREV, -1, true); if (bt.stage < best) arrow(STAGE_NEXT, 1, true);
    if (trainer) V2.drawTrainer(trainer);
  };
  if (!p) { stageHead(); ctext('NOBODY CAN FIGHT', 200, 2.2, UI.UI_INK); backSign(403); return; }
  if (!p.ctype) ui.vsMore = false;
  const why = whyCantFight(p, true), me = fighterFromPet(p), ask = team.find((q) => q.needsType());  // ask: its type comes first
  drawMatch(p, me, foe, sceneCanvas(currentScene()), team.length > 1 && !why && !ask ? teamEase(team, foes, bt.stage) : undefined, ask, trainer);
  if (ui.vsMore) return;
  stageHead();
  big(BT_SWAP, '', '', BLUE); team.forEach((q, i) => { const x = BT_SWAP.x + 80 - team.length * 25 + 7 + i * 50, y = BT_SWAP.y + 15; faceIn(q.speciesId, q.shiny, x, y, 0.9); faceMark(q, x + 34, y + 2); });
  const status = why === 'Resting' ? `REST ${Math.ceil(cooldownLeftS(p) / 60)}m` : why && why.toUpperCase();
  if (ask) big(BT_FIGHT, '', 'PICK A TYPE', UI.UI_BAR_WARN, UI.UI_INK, 2.2);
  else if (status) big(BT_FIGHT, '', status, UI.UI_TRACK, GREY, 2.2); else big(BT_FIGHT, 'battle', 'FIGHT!', GOOD, '#fff', 2.2);
  backSign(403);
}
// both fighters and how each one's attacks work on the other: the ladder and wild fights
// first the simple view: who, and how it will probably go. "..." shows every attack and number
const VS_MORE = { x: 365, y: 246, w: 46, h: 46 };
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
  const sure = () => teamOdds.won >= 12 || teamOdds.n - teamOdds.won > 10 || teamOdds.n >= 16;  // the rest of the 16 can't change the answer any more
  if (!sure()) { teamOdds.n++; teamOdds.won += teamBattle(mine, foes, { first: 0 }).winner === 0; }
  return !sure() ? null : teamOdds.won >= 12 ? 'easy' : teamOdds.won >= 6 ? 'fair' : 'hard';
}
const standing = [{}, {}];
function drawMatch(p, me, foe, bg, ease, ask = p.ctype ? null : p, trainer = null) {
  if (ui.vsMore) return drawVersus(p, me, foe, trainer);
  const now = millis(), GROUND = 176;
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
    const label = f.name.slice(0, 11), n = fit(label, BIG, 112), w = Math.max(textW(label, n), 60) + 54, x = cx - w / 2;
    fillRound(x, 188, w, 48, 16, 'rgba(255,255,255,0.95)'); if (f.type) typeIcon(f.type, x + 20, 212, 14);
    text(label, x + 41, 203 - 4.25 * n, n, UI.UI_INK); text(`Lv ${f.level}`, x + 41, 215, 2, GREY);
  };
  if (trainer && hasTrainer(trainer)) { fillEllipse(CX, 158, 34, 8, 'rgba(0,0,0,0.28)'); standTrainer(trainer, CX, 160, 1.5); }  // behind the two
  side(me, p.speciesId, p.shiny, 144, 0); side(foe, foe.dex, false, 322, 1);
  if (ask) return;
  if (ease === null) { fillRound(CX - 144, 245, 240, 48, 24, 'rgba(255,255,255,0.94)'); ctext('...', 258, 2.5, GREY, CX - 24); } else easeSign(ease || easeOf(me, foe), CX - 24, 245, 240, 48, 2.5);
  const b = VS_MORE; fillCircle(b.x + 23, b.y + 25, 23, 'rgba(0,0,0,0.18)'); fillCircle(b.x + 23, b.y + 23, 23, '#fff'); sign('dots', b.x + 23, b.y + 23, 14, UI.UI_INK);
}
// on a face of the team: asleep (it wakes up for the fight), or its type is still to be chosen
function faceMark(p, x, y) {
  if (!p.sleeping && !p.needsType()) return;
  fillCircle(x, y, 12, p.sleeping ? '#dfe4fb' : UI.UI_BAR_WARN); if (p.sleeping) sign('moon', x, y, 9); else ctext('?', y - 8, 1.9, UI.UI_INK, x);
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
  if (ui.vsMore || p.ctype && inBox({ x: VS_MORE.x - 8, y: VS_MORE.y - 8, w: 62, h: 60 }, x, y)) { ui.vsMore = !ui.vsMore; sfx('tap'); return true; }
  return false;
}
function drawVersus(p, me, foe, trainer) {
  const m = matchup(me, foe), goal = trainer && V2.goalLine(trainer);
  fillRect(0, 0, W, W, UI.UI_BG_DAY); if (goal) sign('star', CX, 24, 13, '#ffc93c', true); bigTitle(goal ? goal.toUpperCase() : 'WHO HITS HARDER?', goal ? 43 : 36, 2.3, UI.UI_INK, 280);
  [[77, me, foe, m.mine, p.shiny], [239, foe, me, m.theirs, false]].forEach(([x, f, o, rows, shiny], i) => {
    tile({ x, y: 72, w: 150, h: 304 }); faceIn(f.dex ?? p.speciesId, shiny, x + 39, 86, 1.8); ctext(`Lv ${f.level}`, 168, 2.2, UI.UI_INK, x + 75);
    sign('next', x + 42, 216, 14, GREY); faceIn(o.dex ?? p.speciesId, !i ? false : p.shiny, x + 72, 196, 1);
    rows.slice(0, 3).forEach((r, k) => { const y = 267 + k * 42; typeIcon(r.move.type, x + 34, y, 17); if (r.move.job) V2.mark(r.move.role, x + 100, y, 16); else effectChip(r, x + 100, y, !!i); });
  });
  backSign(404);
}
// who comes along and in which order: a tap puts somebody in or takes it out. The companion stays the companion
const teamRow = (i, n) => (n > 4 ? { x: 65 + (i % 3) * 114, y: 74 + Math.floor(i / 3) * 154, w: 108, h: 146 } : { x: 74 + (i % 2) * 164, y: 66 + Math.floor(i / 2) * 160, w: 154, h: 150 });
function renderTeam() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  bigTitle('YOUR TEAM', 30, 2.5);
  const list = teamList(), team = teamOf(ui.bt);
  list.forEach((p, i) => {  // the number is the order they fight in: the order they were tapped
    const r = teamRow(i, list.length), at = team.indexOf(p), wide = r.w > 120, z = wide ? 2 : 1.6, fx = r.x + r.w / 2 - 20 * z - (wide ? 7 : 0), s = `Lv ${p.level()}`;
    tile(r, at >= 0 ? GOOD : UI.UI_TRACK, at >= 0 ? 5 : 2);
    g.globalAlpha = whyCantFight(p, true) && p.ctype ? 0.5 : 1; faceIn(p.speciesId, p.shiny, fx, r.y + 18, z); g.globalAlpha = 1; faceMark(p, fx + 2, r.y + 22);
    if (p.ctype) typeIcon(p.ctype, r.x + (wide ? 30 : 20), r.y + r.h - 24, wide ? 14 : 11); else { fillCircle(r.x + (wide ? 30 : 20), r.y + r.h - 24, 13, UI.UI_BAR_WARN); ctext('?', r.y + r.h - 34, 2.4, '#fff', r.x + (wide ? 30 : 20)); }
    text(s, r.x + (wide ? 54 : 36), r.y + r.h - 32, fit(s, 2, 68), UI.UI_INK);
    const cx = r.x + r.w - (wide ? 24 : 16), cy = r.y + (wide ? 28 : 18);
    if (at >= 0) countDot(at + 1, cx, cy, wide ? 21 : 18); else strokeCircle(cx, cy, wide ? 18 : 15, UI.UI_TRACK, 4);
  });
  backSign(412);
}
function teamTap(x, y) {
  const bt = ui.bt, list = teamList(), p = list.find((_, i) => inBox(teamRow(i, list.length), x, y)), ids = teamOf(bt).map((q) => q.uid);
  if (!p) { if (y > 384) { bt.swap = false; sfx('tap'); } return; }
  const why = whyCantFight(p, true);
  if (p.needsType()) openType(p);
  else if (why) { toast(why); sfx('deny'); }
  else if (!ids.includes(p.uid)) { if (ids.length >= RULES.battle.team) { toast(`Only ${RULES.battle.team} can come`); sfx('deny'); return; } setTeam([...ids, p.uid], ids.length + 1); sfx('play'); }
  else if (ids.length > 1) { setTeam(ids.filter((u) => u !== p.uid), ids.length - 1); sfx('tap'); }
  else { toast('Somebody has to fight'); sfx('deny'); }
}

// ---------------------------------------------------------------- type chooser
// For species with two types: each pet fights with one of them, chosen once (DESIGN.md §5i).
const TYPE_BTN = [{ x: 68, y: 146, w: 160, h: 196 }, { x: 238, y: 146, w: 160, h: 196 }], TYPE_LATER = { x: 100, y: 354, w: 84, h: 58 }, TYPE_OK = { x: 192, y: 354, w: 170, h: 58 };
const TYPE_YES = ASK_YES, TYPE_NO = ASK_NO;
function openType(p) { p.askType = false; ui.type = { uid: p.uid, pick: 0, sure: false, back: ui.screen }; ui.screen = 'type'; }
function closeType() { ui.screen = ui.type.back; ui.type = null; }
function renderType() {
  const p = anyPet(ui.type.uid);
  if (!p || !p.needsType()) { closeType(); return; }
  const types = p.typeChoices(), sel = types[ui.type.pick];
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  bigTitle('CHOOSE ITS TYPE', 34, 2.3); faceIn(p.speciesId, p.shiny, CX - 34, 64, 1.7);
  types.forEach((ty, i) => {  // up: takes less from these, down: takes more
    const b = TYPE_BTN[i], on = i === ui.type.pick, cx = b.x + b.w / 2, d = defends(ty), s = ty.toUpperCase();
    tile(b, TYPE_COL[ty], on ? 6 : 3, on ? TYPE_COL[ty] : '#fff'); if (on) strokeRound(b.x, b.y, b.w, b.h, 20, UI.UI_INK, 3);
    fillCircle(cx, b.y + 48, 37, '#fff'); typeIcon(ty, cx, b.y + 48, 32); ctext(s, b.y + 96, fit(s, 2.4, 146), on ? '#fff' : UI.UI_INK, cx);
    [['up', [...d.strong, ...d.resists], GOOD], ['down', d.weak, BAD]].forEach(([k, l, c], j) => {
      const y = b.y + 138 + j * 36; if (!l.length) return;
      fillCircle(b.x + 24, y, 14, '#fff'); sign(k, b.x + 24, y, 9, c); l.slice(0, 3).forEach((q, m) => { fillCircle(b.x + 60 + m * 34, y, 15, '#fff'); typeIcon(q, b.x + 60 + m * 34, y, 13); });
    });
  });
  big(TYPE_LATER, 'back', '', CREAM, UI.UI_INK); big(TYPE_OK, 'yes', 'OK', GOOD);
  if (!ui.type.sure) return;
  popup(92, 294); faceIn(p.speciesId, p.shiny, CX - 92, 116, 2); typeIcon(sel, CX + 52, 156, 40);
  bigTitle(`${sel.toUpperCase()}?`, 226, 3.2, TYPE_COL[sel]); big(TYPE_YES, 'yes', '', GOOD); big(TYPE_NO, 'no', '', BAD);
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
    if (bt.map) {
      const r = trailTap(trailOf(bt), x, y); if (!r) return;
      if (r.locked) { toast('Not there yet'); sfx('deny'); return; }
      sfx('tap'); if (r.page !== undefined) { bt.mapPage = r.page; return; } if (r.stage) bt.stage = r.stage; bt.map = false; return;
    }
    if (bt.swap) {
      teamTap(x, y); return;
    }
    if (ui.vsMore) { ui.vsMore = false; sfx('tap'); return; }
    if (bt.stage > 1 && onArrow(STAGE_PREV, x, y)) { bt.stage--; sfx('tap'); return; }
    if (bt.stage < Math.min(game.player.challengeStage, RULES.battle.stages) && onArrow(STAGE_NEXT, x, y)) { bt.stage++; sfx('tap'); return; }
    if (inBox(STAGE_PICK, x, y)) { bt.map = true; bt.mapPage = pageOf(bt.stage); sfx('tap'); return; }
    if (inBox(BT_SWAP, x, y)) { bt.swap = true; sfx('tap'); return; }
    const team = teamOf(bt), p = team[0];
    if (p && !team.some((q) => q.needsType()) && matchTap(p, x, y)) return;
    if (p && inBox(BT_FIGHT, x, y)) {
      const why = whyCantFight(p, true), ask = team.find((q) => q.needsType());
      if (ask) openType(ask);
      else if (why) { toast(why === 'Resting' ? `Resting: ${Math.ceil(cooldownLeftS(p) / 60)} min` : why); sfx('deny'); }
      else startBattle(asTeam(team), foesOf(bt.stage, team.length, teamLevel(team)), { stage: bt.stage, ids: bt.ids, ...(v2() ? { trainer: trainerAt(bt.stage, game.player, teamLevel(team)) } : {}) });
      return;
    }
    if (y > 381) { goHome(); ui.bt = null; }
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
const areaRow = (i) => ({ x: 68, y: 58 + i * 92, w: 330, h: 86 });
const EXPLORE_WHO = { x: 103, y: 334, w: 260, h: 46 };
const title = (s) => s.toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase());
// met on an expedition, or one of the player's own at some time
const isMet = (dex) => game.world.met.includes(dex) || game.player.isRegistered(dex);
function shadowIn(dex, x, y, s, clear = 0) {  // clear: so many signs of its trail were found, it shows a bit more each time
   // framed like a face: who this is, isn't known yet
  const d = 40 * s, t = thumbs.get(dex);
  fillRound(x - 3, y - 3, d + 6, d + 6, 8, '#ddd5c3'); strokeRound(x - 3, y - 3, d + 6, d + 6, 8, '#a9a294', 1.6);
  if (t) drawThumb(t, x, y, (d * 0.88) / Math.max(t.w, t.h), true, d);
  if (t && clear) { g.globalAlpha = 0.22 * clear; drawThumb(t, x, y, (d * 0.88) / Math.max(t.w, t.h), false, d); g.globalAlpha = 1; }
}
// a big shadow of one, its middle at (x, y): it flies over, it stands in the storm (legendtrail.js)
function shapeOf(dex, x, y, h, a) { const t = thumbs.get(dex); if (!t) return; g.globalAlpha = a; drawThumb(t, x - h / 2, y - h / 2, h / Math.max(t.w, t.h), true, h); g.globalAlpha = 1; }
// where something special can be found now, looked up once a second
let callsAtT = 0, callsList = [];
function callsNow() { const n = nowEpoch(); if (n !== callsAtT || !callsAtT) { callsAtT = n; callsList = callsAt(game.world, n); } return callsList; }
const regionKnown = (rid) => DESTINATIONS[rid].areas.some((id) => game.world.areas.includes(id));
const journalO = () => ({ q: journalPage(game.world, REGION_IDS[ui.journal]), rid: REGION_IDS[ui.journal], gifts: game.world.x.gifts, face: (d, x, y, s) => faceIn(d, false, x, y, s), shadow: shadowIn, met: isMet, clues: (d) => cluesOf(game.world, d), signs: (d) => signsOf(game.world, d) });
function renderWorldMap() {
  const t = game.world.trip, p = t ? game.tripPet() : game.companion;
  drawWorldMap({ known: regionKnown, here: t ? regionOf(t.area) : '', stand: (x, y) => { if (p) faceIn(p.speciesId, p.shiny, x - 22, y - 40, 1.1); }, glow: callsNow().map((q) => regionOf(q.area)), done: (rid) => ['marks', 'items'].every((k) => game.world.x.gifts.includes(`${rid}:${k}`)) }, millis());
}
function renderExplore() {
  if (worldOn() && ui.journal >= 0) { drawJournal(journalO()); return; }
  if (worldOn() && !ui.region) { renderWorldMap(); return; }
  const dest = DESTINATIONS[worldOn() ? ui.region : 'forest'];
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const p = game.companion, trip = game.world.trip, who = trip ? game.tripPet() || p : p, why = trip || !p ? '' : whyCantExplore(p);
  { const s = worldOn() ? dest.name : 'EXPLORE'; ctext(s, 26, fit(s, 2.5, 250), UI.UI_INK); }
  dest.areas.forEach((id, i) => {
    const r = areaRow(i), A = AREAS[id], known = game.world.areas.includes(id), here = trip && trip.area === id;
    fillRound(r.x, r.y, r.w, r.h, 18, known ? '#fff' : '#ebe4d6'); strokeRound(r.x, r.y, r.w, r.h, 18, known && (!trip || here || worldOn()) ? '#3f8a5a' : UI.UI_TRACK, known ? 3 : 2);
    if (!known) { ctext('?', r.y + 27, 3.8, '#b5ab97'); return; }
    const lv = `Lv ${A.levels[0]}-${A.levels[1]}`, n = A.wild.length, z = n > 5 ? 0.75 : n > 4 ? 0.9 : 1, step = n > 5 ? 37 : n > 4 ? 45 : 52;
    text(A.name, r.x + 14, r.y + 9, fit(A.name, BIG, 212 - textW(lv, BIG)), UI.UI_INK); text(lv, r.x + 236 - textW(lv, BIG), r.y + 9, BIG, GREY);
    A.wild.forEach((w, j) => { const x = r.x + 16 + j * step, y = r.y + (n > 5 ? 40 : 34); if (isMet(w.dex)) faceIn(w.dex, false, x, y, z); else shadowIn(w.dex, x, y, z); });
    if (here && who) faceIn(who.speciesId, who.shiny, r.x + 255, r.y + 15, 1.4);  // it is here right now
    else if (!trip || worldOn()) { fillRound(r.x + 246, r.y + 9, 74, 68, 16, why ? UI.UI_TRACK : '#3f8a5a'); sign('next', r.x + 283, r.y + 43, 17, '#fff'); }
    if (worldOn() && callsNow().some((q) => q.area === id)) { fillCircle(r.x + 312, r.y + 15, 14, '#fff'); sign('star', r.x + 312, r.y + 15, 10 + 1.5 * Math.sin(millis() / 200), '#ff9ae0', true); }  // something special is there
  });
  const b = EXPLORE_WHO;
  if (!who || who.isEgg()) { fillRound(b.x, b.y, b.w, b.h, 16, UI.UI_BAR_OK); const s = who ? 'IT MUST HATCH FIRST' : 'CHOOSE A COMPANION', n = fit(s, 2.2, 236); ctext(s, b.y + 23 - 4.25 * n, n, '#fff'); } else {
    faceIn(who.speciesId, who.shiny, 122, 336, 1); if (who.sleeping) { fillCircle(163, 338, 11, '#dfe4fb'); sign('moon', 163, 338, 8); }
    meter('bolt', 192, 356, 150, who.energy, 22);
  }
  backSign(411);
}
function exploreTap(x, y) {
  if (worldOn() && ui.journal >= 0) {
    const k = journalTap(journalO().q, x, y); if (!k) return; sfx('tap');
    if (k.page) ui.journal = (ui.journal + k.page + REGION_IDS.length) % REGION_IDS.length; else if (k.close) ui.journal = -1;
    else if (k.mark) toast(game.world.areas.includes(k.mark) ? title(AREAS[k.mark].name) : 'Not found yet'); else if (k.item) toast(game.world.x.items[k.item] ? title(ITEMS[k.item].name) : 'Not found yet'); else if (k.dex) toast(isMet(k.dex) ? DEX[k.dex].name : journalO().clues(k.dex).n < 3 ? 'Somebody special. Fill this page!' : journalO().clues(k.dex).n < journalO().clues(k.dex).of ? 'It waits for the three birds' : callsNow().some((q) => q.dex === k.dex) ? 'It left something. Look at the map!' : 'Come back tomorrow');
    return;
  }
  if (worldOn() && !ui.region) {
    const k = mapTap(regionKnown, x, y); if (!k) return;
    if (k.locked) { toast('Find the way there first'); sfx('deny'); return; }
    sfx('tap'); if (k.close) goHome(); else if (k.book) ui.journal = Math.max(0, REGION_IDS.indexOf(game.world.trip ? regionOf(game.world.trip.area) : 'forest')); else ui.region = k.region;
    return;
  }
  const p = game.companion, dest = DESTINATIONS[worldOn() ? ui.region : 'forest'];
  if (worldOn() && y > 388) { ui.region = ''; sfx('tap'); return; }
  if (game.world.trip) {  // already out there: off to the place that was tapped, or back to where it is
    const to = worldOn() && dest.areas.find((_, k) => inBox(areaRow(k), x, y));
    if (worldOn() && !to) return;
    if (to && !game.world.areas.includes(to)) { toast('Find the way there first'); sfx('deny'); return; }
    if (to && game.goThere(to)) { trek.enter(to); goTo('trip'); ui.tripFade = millis(); sfx('play'); } else { sfx('tap'); goTo('trip'); }
    return;
  }
  if ((!p || p.isEgg()) && inBox(EXPLORE_WHO, x, y)) { sfx('tap'); needCompanion(); return; }
  const i = dest.areas.findIndex((_, k) => inBox(areaRow(k), x, y));
  if (i < 0) { if (y > 388) goHome(); return; }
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
const nowEpoch = () => Math.floor(Date.now() / 1000);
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
  if (ui.leap && ui.leap.meet && now - ui.leap.t0 > LEAP_MS + 700) {
    ui.leap.meet = false; if (!ui.enc && !ui.sight && !ui.tripAsk && trek.mobs.has(ui.leap.id) && !(trek.goal && trek.goal.by === 'player')) openMeet(ui.leap.id);
  }
  for (const e of events) {
    game.tripEvent(e);
    if (e.kind === 'found') {
      sfx('medal'); expr.show(me, 'discover', now);
      ui.tripTell = { what: 'trip.found', until: now + 1600 };
      // no words (the user, 2026-12-28): the first one flies into the journal, like a landmark; after that a big picture of it
      if (e.first) ui.sight = { kind: 'find', item: e.item, t0: now }; else ui.gain = { item: e.item, n: e.n, until: now + GAIN_MS };
      p.addJoy(RULES.explore.findJoy);
      game.save();
    } else if (e.kind === 'empty') {
      ui.tripTell = { what: 'sad', until: now + 1600 };
      if (expr.show(me, 'nothing', now) && e.by === 'player') sfx('ex_neg');
      const b = AREAS[t.area].bushes.find((q) => q.id === e.bush);
      if (e.by === 'player') if (b && !canGather(game.world, b)) ui.sight = { kind: 'locked', skill: b.skill, t0: now }; else ui.gain = { item: 'empty', n: 1, until: now + GAIN_MS };  // an empty bush and a clock: later
    } else if (e.kind === 'nothing') { expr.show(me, e.close ? 'discover' : 'nothing', now); if (!e.close) sfx('ex_neg'); else sfx('ex_pos');  // nothing here, but it noticed something close by
    } else if (e.kind === 'sense') { expr.show(me, 'discover', now); sfx('ex_pos');
    } else if (e.kind === 'sign') {  // one of the signs of a special one: it happens now, no words
      ui.trail = { dex: e.dex, n: e.n, x: e.x, y: e.y, area: t.area, t0: now }; callsAtT = 0; p.addJoy(RULES.explore.findJoy); expr.show(me, 'discover', now); sfx(e.n === RULES.world.trail - 1 && e.dex !== 151 ? 'evo_roar' : 'medal'); game.save();
    } else if (e.kind === 'mark') {
      if (e.first) { ui.sight = { kind: 'found', area: e.area, t0: now }; sfx('medal'); p.addJoy(RULES.explore.findJoy); expr.show(me, 'discover', now); } else if (e.by === 'player') { sfx('ex_pos'); expr.show(me, 'liked', now); }
    } else if (e.kind === 'path') {
      // found: it is on the map for good. Going through is only ever done when the player says so.
      if (e.found && worldOn()) ui.opening = { area: game.world.trip.area, to: e.to, t0: now };
      if (e.found) { ui.gain = { item: 'path', n: 1, until: now + GAIN_MS }; sfx('medal'); p.addJoy(RULES.explore.findJoy); expr.show(me, 'discover', now); game.save(); }
      if (e.by === 'player') ui.tripAsk = `go:${e.to}`;
    } else if (e.kind === 'save') game.save();
    else if (e.kind === 'reveal') {  // it was in the grass
      ui.leap = { id: e.id, t0: now, meet: e.by === 'player' }; sfx('play'); expr.show(me, 'discover', now); game.save();  // it jumps out; its card comes after that
    } else if (e.kind === 'meet') openMeet(e.id);
    else if (e.kind === 'greet') {  // they say hello: both show it
      const mb = trek.mobs.get(e.id), o = wk(e.id);
      expr.show(me, 'greet', now, { with: o }); expr.show(o, mb && mb.behavior === 'friendly' ? 'friendly' : 'curious', now, { with: me }); sfx('ex_pos');
    }
    else if (e.kind === 'social') {  // they played: one step closer
      p.addJoy(RULES.explore.friend.joy); sfx('heart'); game.save();
      if (e.ready) expr.show(wk(e.id), 'wantsJoin', now);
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
  const t = ui.leap && ui.leap.id === mb.id ? now - ui.leap.t0 : LEAP_MS;
  if (t >= LEAP_MS || !mb.from) { drawWild(mb, now); return; }
  // out of the grass in a high arc, growing on the way, leaves all around
  const k = Math.max(0, t / LEAP_MS), s = Math.min(1, 0.25 + k * 1.2), [x, y] = mb.from, X = x + (mb.x - x) * k, Y = y + (mb.y - y) * k - Math.sin(k * Math.PI) * 38;
  g.save(); g.translate(X, Y); g.scale(s, s); g.translate(-mb.x, -mb.y); drawWild(mb, now, 1); g.restore();
  for (let i = 0; i < 9; i++) { const d = 14 + k * 46; fillRect(x + Math.cos(i * 0.7) * d - 4, y - 14 + Math.sin(i * 0.7) * d * 0.7 - 3, 8, 6, i % 2 ? '#8fdc78' : '#4f9e4a'); }
}
function drawWild(mb, now, see = 0) {
  const m = getMon(mb.dex, false), near = Math.hypot(mb.x - trek.a.x, mb.y - trek.a.y);
  if (!see) fillEllipse(mb.x, mb.y, 14, 4.5, 'rgba(0,0,0,0.22)');
  if (!m) return;
  const s = worldScale(m, true), idle = m.acts[PMD_IDLE], top = mb.y - (idle ? (idle.base || idle.h) * s : 40) - 6;
  const warns = mb.behavior === 'territorial' && near < 85 && !mb.pose;
  if (warns && !mb.warnT0) mb.warnT0 = now; else if (!warns) mb.warnT0 = 0;
  if (warns) mb.pose = { act: 'warn', t: now - mb.warnT0, way: mb.way };  // it braces itself (Charge), then stands its ground
  g.save(); g.globalAlpha = Math.max(see, ui.leap && ui.leap.id === mb.id ? 1 : 0, Math.min(1, (now - mb.born) / 600)) * (mb.fade ?? 1);
  drawOut(mb, mb.dex, false, m, mb, '', now);
  g.restore();
  mb.top = top; mb.wide = idle ? idle.w * s * 0.7 : 30;
  const lt = ui.leap && ui.leap.id === mb.id ? now - ui.leap.t0 : -1;
  if (lt >= LEAP_MS && lt < LEAP_SIGN) {  // here it is!
    const k = Math.min(1, (lt - LEAP_MS) / 160); stamp(g, `wild!${Math.round(k * 4)}`, mb.x, top - 16 - 4 * Math.abs(Math.sin(now / 220)), [-22, -22, 44, 46], (q) => { q.scale(k, k); for (const [r, c, dy] of [[19, 'rgba(0,0,0,0.25)', 2], [19, UI.UI_INK, 0], [16.5, '#ffd34d', 0]]) { q.beginPath(); q.arc(0, dy, r, 0, 7); q.fillStyle = c; q.fill(); } q.fillStyle = UI.UI_INK; q.fillRect(-2.5, -10, 5, 12); q.fillRect(-2.5, 5, 5, 5); });
    return;
  }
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
// a red ring that beats around a button, and beside it why: a berry, or the sign of a bar. side: -1 left, 1 right
const helpAt = (b, side) => ({ x: b.x + 16 * side, y: b.y - 26, r: 15 });
function helpGlow(b, side, what, now) {
  const k = 0.5 + 0.5 * Math.sin(now / 160), q = helpAt(b, side), r = q.r * (1 + 0.1 * k);
  strokeCircle(b.x, b.y, b.r + 3, BAD, 4); strokeCircle(b.x, b.y, b.r + 3 + 5 * k, 'rgba(255,255,255,0.7)', 4);
  fillCircle(q.x, q.y + 2, r, 'rgba(0,0,0,0.25)'); fillCircle(q.x, q.y, r, '#fffdf6'); strokeCircle(q.x, q.y, r, BAD, 3);
  if (ITEMS[what]) itemIcon(what, q.x - 11.7, q.y - 12, 1.9); else art(what, q.x, q.y, 20);
}
function tripBar(x, y, w, share, col, sg) {  // (x, y): the middle of its sign
  sign(sg, x, y, 12);
  fillRound(x + 16, y - 9, w, 18, 9, 'rgba(255,255,255,0.35)');
  if (share > 0.02) fillRound(x + 16, y - 9, Math.max(18, w * Math.min(1, share)), 18, 9, col);
}
// discovery: draws only what gives a thing away. False if it is there to be seen. bush: what grows on it ('' lies on the ground)
function veiled(kind, id, x, y, soft, bush = '') {
  const how = trek.looks(kind, id); if (how === 'open') return false;
  if (how) drawHint(g, kind === 'bush' && !bush ? 'ground' : kind, x, y, soft, bush, trek.area); else if (bush) drawBush(g, x, y, bush, false, soft);
  return true;
}
// just found: it pops up while the companion looks at it
function popped(kind, id, x, y, draw) {
  const k = trek.hide && trek.state === 'look' && trek.goal && trek.goal.kind === kind && trek.goal.id === id ? trek.t / 420 : 1; if (k >= 1) { draw(); return; }
  const s = Math.max(0.05, k * (1.6 - 0.6 * k)); g.save(); g.translate(x, y); g.scale(s, s); g.translate(-x, -y); draw(); g.restore();
}
function renderTrip(now) {
  const t = game.world.trip, p = game.tripPet();
  if (!t || !p) { ui.home = ui.screen = 'world'; renderPlace(now); return; }
  if (trek.area !== t.area || !trek.a) trek.enter(t.area);
  const A = AREAS[t.area], a = followTrip(p, now), at = nowEpoch();
  g.drawImage(areaCanvas(t.area, openWays(t.area)), 0, 0);
  if (ui.opening) {  // a path just found: the trees part
    const { area, to, t0 } = ui.opening, k = (now - t0 - 250) / 1300;
    if (k >= 1 || area !== t.area) ui.opening = null; else { const o = new Set(openWays(area)); o.delete(to); g.globalAlpha = 1 - Math.max(0, k); g.drawImage(areaCanvas(area, o), 0, 0); g.globalAlpha = 1; }
  }
  const soft = calm(now); areaAnim(t.area, g, soft);
  if (ui.trail && (ui.trail.area !== t.area || now - ui.trail.t0 > TRAIL_MS)) ui.trail = null;
  if (ui.trail) drawOmenFloor(g, ui.trail, now);
  // the things of the area and the companion, nearest last
  const on = (k, id) => !!trek.goal && trek.goal.kind === k && trek.goal.id === id && now < trek.mark, list = trek.bushes().map((b) => ({ y: b.y, draw: () => veiled('bush', b.id, b.x, b.y, soft, ITEMS[b.item].drawn || b.skill ? '' : b.item) || popped('bush', b.id, b.x, b.y, () => ITEMS[b.item].drawn || b.skill ? drawSpot(g, b, bushReady(game.world, t.area, b.id, at), canGather(game.world, b), soft, on('bush', b.id)) : drawBush(g, b.x, b.y, b.item, bushReady(game.world, t.area, b.id, at), now, !!trek.goal && trek.goal.kind === 'bush' && trek.goal.id === b.id && now < trek.mark)) }));
  for (const m of A.marks || []) list.push({ y: m.y, draw: () => drawLandmark(g, m, game.world.x.marks.includes(t.area), soft, on('mark', m.id)) });
  if (trek.sign) list.push({ y: trek.sign.y, draw: () => drawSign(g, trek.sign.id, trek.sign.x, trek.sign.y, soft) });
  for (const r of trek.rustles) if (trek.looks('rustle', r.id)) list.push({ y: r.y, draw: () => drawRustle(g, r.x, r.y, soft, !!trek.goal && trek.goal.kind === 'rustle' && trek.goal.id === r.id, !trek.hide) });
  for (const mb of trek.mobs.values()) list.push({ y: mb.y, draw: () => drawMob(mb, now) });
  for (const w of A.paths) list.push({ y: trek.looks('path', w.to) === 'hint' ? 0 : w.y, draw: () => veiled('path', w.to, w.x, w.y, soft) || drawPath(g, w.x, w.y, pathKnown(game.world, t.area, w.to), soft, !!trek.goal && trek.goal.kind === 'path' && trek.goal.id === w.to && now < trek.mark, worldOn() ? wayOut(w) : null, worldOn() && regionOf(w.to) !== regionOf(t.area) ? (x, y, r, q = g) => drawRegion(q, regionOf(w.to), x, y, r) : null, regionOf(w.to)) });
  list.push({ y: a.y, draw: () => drawExplorer(p, a, now) });
  list.sort((u, v) => u.y - v.y).forEach((it) => it.draw());
  drawLighting(g, now, sceneHour(), false);
  if (ui.trail) drawOmen(g, ui.trail, now, (x, y, h, k) => shapeOf(ui.trail.dex, x, y, h, k));

  // over the lighting: what the player pointed at, what it says, what it found
  const [, tall] = tripSize(p), top = a.y - tall - 4;
  if (trek.goal && trek.goal.by === 'player') {
    const mb = trek.goal.kind === 'wild' && trek.mobs.get(trek.goal.id);
    const gx = mb ? mb.x : trek.goal.x, gy = (mb ? (mb.top || mb.y - 40) + 4 : trek.goal.y - (trek.goal.kind === 'ground' ? 16 : 44)) + 3 * Math.sin(now / 160);
    fillTri(gx - 8, gy, gx + 8, gy, gx, gy + 11, '#fff'); fillTri(gx - 5, gy + 1.5, gx + 5, gy + 1.5, gx, gy + 8, UI.UI_BAR_WARN);
  }
  if (ui.join && ui.join.kind === 'trip') joinHearts(ui.join.scene, a.x, a.y, ui.join.mb.x, ui.join.mb.y, now, tall);
  // what they show: the companion first, then the wild ones, none on top of another
  const wide = tripSize(p)[0] * 0.7, blocked = [...HUD_TRIP, { x: a.x - wide / 2, y: top, w: wide, h: tall + 4 }];
  const gain = ui.gain && now < ui.gain.until ? { x: a.x, y: Math.max(122, top - 48), r: 31 } : null; if (gain) blocked.push({ x: gain.x - 34, y: gain.y - 34, w: 68, h: 68 });  // the bubble goes beside it
  for (const mb of trek.mobs.values()) if (mb.top) blocked.push({ x: mb.x - mb.wide / 2, y: mb.top, w: mb.wide, h: mb.y - mb.top });
  for (const mb of trek.mobs.values()) if (markMet(game.world, mb.dex)) { game.tripEvent({ kind: 'met' }); game.save(); }  // seen: Explore shows its picture from now on
  drawExpression(pk(p), p.speciesId, p.shiny, { x: a.x, top, bottom: a.y, w: wide }, now, blocked);
  for (const mb of trek.mobs.values()) if (mb.top) drawExpression(wk(mb.id), mb.dex, false, { x: mb.x, top: mb.top + 4, bottom: mb.y, w: mb.wide }, now, blocked);
  if (gain) {
    const k = 1 - (ui.gain.until - now) / GAIN_MS, s = Math.min(1, k * 8), id = ui.gain.item, gy = gain.y + 22 * (1 - Math.min(1, k * 3)), r = gain.r * s;
    fillCircle(gain.x, gy + 2, r, 'rgba(0,0,0,0.2)'); fillCircle(gain.x, gy, r, '#fffdf4'); strokeCircle(gain.x, gy, r, GOOD, 3);
    if (s === 1) { if (id === 'path') { g.save(); const z = worldOn() ? 0.85 : 1.4; g.translate(gain.x, gy + (worldOn() ? 22 : 20)); g.scale(z, z); drawPath(g, 0, 0, true, 0, true, worldOn() ? 0 : null); g.restore(); } else if (id === 'empty') drawLater(gain.x, gy); else if (ITEMS[id].drawn) drawFind(g, id, gain.x, gy, 20); else itemIcon(id, gain.x - 20, gy - 20, 40 / 12); }
    if (s === 1 && ui.gain.n > 1) { fillCircle(gain.x + 25, gy + 21, 14, '#fff'); ctext(`${ui.gain.n}`, gy + 13, 2, UI.UI_INK, gain.x + 25); }
  }

  // top: where this is, HP and energy
  const nw = textW(A.name, BIG) + 26;
  fillRound(CX - nw / 2, 14, nw, 28, 14, 'rgba(30,50,40,0.75)'); ctext(A.name, 21, BIG, '#fff');
  const hpMax = maxHp(p), hp = Math.min(t.hp, hpMax) / hpMax, low = p.energy <= RULES.explore.lowEnergy, blink = Math.floor(now / 350) % 2 ? UI.UI_BAR_BAD : '#ffb0a0';
  fillRound(CX - 126, 45, 252, 34, 17, 'rgba(30,50,40,0.75)');
  tripBar(CX - 106, 62, 84, hp, hp > 0.5 ? UI.UI_BAR_OK : hp > 0.25 ? UI.UI_BAR_WARN : blink, 'heart');
  tripBar(CX + 14, 62, 84, p.energy / 100, low ? blink : UI.UI_BAR_WARN, 'bolt');
  if (worldOn()) stamp(g, `skill:${t.skill}:13`, 102, 62, [-16, -16, 32, 32], (q) => drawSkill(q, t.skill, 0, 0, 13));

  // bottom: the bag, Apps, going home
  roundButton(TRIP_BAG, '🎒'); roundButton(TRIP_HOME, '🏠');
  const help = tripHelp(hp, p.energy, game.bag);  // low HP or tired: the button that helps glows, no words (the user, 2026-12-28)
  if (help.bag) helpGlow(TRIP_BAG, -1, help.bag, now);
  if (help.home) helpGlow(TRIP_HOME, 1, help.home, now);
  fillCircle(DOCK_APPS.x, DOCK_APPS.y + 2, DOCK_APPS.r, 'rgba(0,0,0,0.25)'); fillCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, '#f2efe1'); strokeCircle(DOCK_APPS.x, DOCK_APPS.y, DOCK_APPS.r, UI.UI_INK, 2);
  for (let i = 0; i < 9; i++) fillRound(DOCK_APPS.x - 15 + (i % 3) * 11, DOCK_APPS.y - 15 + Math.floor(i / 3) * 11, 8, 8, 2, UI.UI_INK);
  drawPlaceDots();
  if (now - ui.tripFade < 500) fillRect(0, 0, W, W, `rgba(16,28,22,${1 - (now - ui.tripFade) / 500})`);

  const away = awayCount(t.away) ? t.away : null;
  if (t.offer) drawCatch(t.offer);
  else if (ui.enc) drawMeet(now);
  else if (ui.sight) drawSight(now);
  else if (ui.tripAsk.startsWith('go:')) {
    const B = AREAS[ui.tripAsk.slice(3)], l = B.wild.slice(0, 6), rows = Math.ceil(l.length / 3);
    popup(82, 304); bigTitle(`${B.name}?`, 108, 2.7);
    l.forEach((w, i) => { const row = Math.floor(i / 3), n = Math.min(3, l.length - row * 3), x = CX + ((i % 3) - (n - 1) / 2) * 92 - 26, y = (rows > 1 ? 146 : 178) + row * 66; if (isMet(w.dex)) faceIn(w.dex, false, x, y, 1.3); else shadowIn(w.dex, x, y, 1.3); });
    big(ASK_YES, 'yes', 'GO', GOOD); big(ASK_NO, 'cross', 'STAY', CREAM, UI.UI_INK);
  } else if (ui.tripAsk === 'leave') {
    popup(92, 294); pic('🏠', CX, 164, 92); bigTitle('GO HOME?', 230, 3);
    big(ASK_YES, 'yes', '', GOOD); big(ASK_NO, 'no', '', BAD);
  } else if (away) {
    tripCard({ p, sg: 'star', friends: away.friends, seen: away.seen, found: away.items, paths: away.paths });
  }
}

// ---- meeting a wild Pokemon: who it is, how it behaves, what can be done. Nothing happens
// without a tap here; leaving costs nothing.
const MEET = { x: 67, y: 66, w: 332, h: 328 }, MEET_A = { x: 78, y: 292, w: 150, h: 84 }, MEET_B = { x: 238, y: 292, w: 150, h: 84 };
const MEET_C = { x: 78, y: 196, w: 150, h: 84 }, MEET_D = { x: 238, y: 196, w: 150, h: 84 }, MEET_WIDE = { x: 78, y: 196, w: 310, h: 84 };
const JOIN_YES = ASK_YES, JOIN_NO = ASK_NO;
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
// a treasure somebody else can open, or a landmark on its way into the journal (skillui.js)
let ways = { key: '', set: null };  // asked in every frame: only looked up again once there is another pathway
const LEAP_MS = 450, LEAP_SIGN = 2600;  // a wild Pokemon jumps out of the grass; how long the "!" is over it
const GAIN_MS = 1800;  // how long the picture of a find stays
// nothing to pick here now: a bare bush and a clock
function drawLater(x, y) {
  g.save(); g.translate(x, y + 13); g.scale(0.56, 0.56); drawBush(g, 0, 0, 'oran', false, 0, true); g.restore();
  fillCircle(x + 22, y + 19, 13, '#fff'); strokeCircle(x + 22, y + 19, 11.5, UI.UI_INK, 2.5); line(x + 22, y + 19, x + 22, y + 12, UI.UI_INK, 2.5); line(x + 22, y + 19, x + 27, y + 21, UI.UI_INK, 2.5);
}
const openWays = (id) => {
  if (!worldOn()) return null; const key = `${id}:${game.world.paths.length}`; if (ways.key !== key || ways.of !== game.world.paths) ways = { key, of: game.world.paths, set: new Set(AREAS[id].paths.filter((p) => pathKnown(game.world, id, p.to)).map((p) => p.to)) };
  return ways.set;
};
function drawSight(now) {
  const v = ui.sight, w = game.world, face = (d) => (x, y, s) => faceIn(d, false, x, y, s), once = (l) => [...new Set(l)];
  if (v.kind === 'found' || v.kind === 'find') { const k = Math.min(1, (now - v.t0) / FOUND_MS); if (v.kind === 'find') drawFirst({ item: v.item, has: w.x.items }, k); else drawFound({ area: v.area, marks: w.x.marks }, k); if (now - v.t0 > 7000) ui.sight = null; return; }
  const can = (d) => skillOf(d) === v.skill, own = once([...game.pets, ...game.box].filter((p) => !p.isEgg()).map((p) => p.speciesId).filter(can));
  const all = DEX.map((_, d) => d).filter((d) => d && DEX[d].rarity === 1 && can(d));  // easy ones; those met before come first
  drawLocked({ skill: v.skill, own: own.map(face), others: [...all.filter((d) => w.met.includes(d)), ...all.filter((d) => !w.met.includes(d))].map(face) });
}
function drawMeet(now) {
  const x = wildById(game.world, ui.enc.id), p = game.tripPet();
  if (!x || !p) { ui.enc = null; return; }
  if (ui.enc.view === 'vs') return drawWildVs(x, p);
  if (ui.enc.view === 'join') return drawJoin(x, 'WANTS TO JOIN!');
  const ready = wantsToJoin(x), at = nowEpoch(), name = DEX[x.dex].name;
  popup(MEET.y, MEET.h, MEET.w);
  cardFace(x.dex, now < (ui.enc.fedUntil || 0) ? 'fed' : ready ? 'wantsJoin' : x.behavior in MOOD ? x.behavior : 'curious', 88, 92);
  text(name, 188, 86, fit(name, 2.7, 196), UI.UI_INK); text(`Lv ${x.lv}`, 188, 118, 2.2, GREY); typeIcon(x.type, 288, 127, 16); if (worldOn()) skillBadge(skillOf(x.dex), 334, 127, 16);
  if (canBefriend(x)) {  // friendship: of this one, while it is around
    const m = friendMax(x), d = m > 3 ? 36 : 38; for (let i = 0; i < m; i++) { g.globalAlpha = i < x.friend ? 1 : 0.22; heartPic(204 + i * d, 160, m > 3 ? 28 : 32); }
    g.globalAlpha = 1;
  }
  if (ready) big(MEET_WIDE, 'heart', 'INVITE', '#e2557a');
  else if (canBefriend(x)) {  // grey: not now, a tap says why
    const wait = whyCantSocial(game.world, x.id, at), n = count(game.bag, 'pecha'), noFeed = whyCantFeed(game.world, game.bag, x.id, 'pecha');
    big(MEET_C, 'ball', 'PLAY', wait ? UI.UI_TRACK : LEAF, wait ? GREY : '#fff'); big(MEET_D, 'pecha', `x${n}`, noFeed ? UI.UI_TRACK : '#d9689a', noFeed ? GREY : '#fff');
  } else bigTitle('FIGHT TO WIN IT', 230, 2.3, GREY);
  big(MEET_A, 'battle', 'FIGHT', BAD); big(MEET_B, 'back', 'BYE', CREAM, UI.UI_INK);
}
// a wild Pokemon wants to come along: yes or no
function drawJoin(x, line) {
  const room = game.canTake();
  popup(76, 314); cardFace(x.dex, 'wantsJoin', CX - 40, 98); if (room && game.roomLeft() < 1) toPcDot(CX - 62, 112);
  bigTitle(DEX[x.dex].name, 208, 2.9); bigTitle(line, 244, 2.2, '#e2557a');
  big(JOIN_YES, 'yes', '', room ? GOOD : UI.UI_TRACK); big(JOIN_NO, 'no', '', BAD);
}
const toPcDot = (x, y) => { fillCircle(x, y, 20, '#5b7fb8'); drawPcSign(x, y, 13); };  // the team is full: it goes to the PC
// a beaten one: catch it? head: YOU WIN! right after the fight; r: what the fighter got
function drawCatch(offer, head = '', r = null) {
  const room = game.canTake(), extra = r && (r.learned.length ? `NEW: ${r.learned.join(', ')}` : r.gained ? `LEVEL ${r.level}!` : '');
  popup(66, 334); if (head) ctext(head, 84, 2.7, GOOD);
  faceIn(offer.dex, false, CX - 48, head ? 120 : 104, 2.4); if (room && game.roomLeft() < 1) toPcDot(CX - 70, 134);
  bigTitle(room ? `CATCH ${DEX[offer.dex].name}?` : 'NO ROOM', extra ? 226 : 232, 2.9, room ? UI.UI_INK : BAD); if (extra) bigTitle(extra, 259, BIG, r.learned.length ? '#7a5cf0' : GOOD);
  big(WIN_TAKE, 'pokeball', 'CATCH', room ? GOOD : UI.UI_TRACK, room ? '#fff' : GREY, 2.5); big(WIN_GO, 'no', 'NO', BAD);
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
  const me = meOf(game.world, p), foe = foeOf(x), why = whyCantBattle(game.world, p, x.id);
  if (!p.ctype) ui.vsMore = false;
  drawMatch(p, me, foe, areaCanvas(game.world.trip.area)); if (ui.vsMore) return;
  fillRound(CX - 60, 22, 120, 40, 20, 'rgba(255,255,255,0.95)'); ctext('WILD', 33, 2.3, LEAF);
  fillRound(CX - 120, 306, 240, 34, 17, 'rgba(255,255,255,0.95)'); meter('heart', CX - 100, 323, 190, (100 * me.hp) / me.maxHp, 20);
  big(WILD_BACK, 'back', '', CREAM, UI.UI_INK);
  if (!p.ctype) big(WILD_FIGHT, '', 'PICK A TYPE', UI.UI_BAR_WARN, UI.UI_INK); else if (why) big(WILD_FIGHT, '', why.toUpperCase(), UI.UI_TRACK, GREY); else big(WILD_FIGHT, 'battle', 'FIGHT!', GOOD);
}
function meetTap(x, y) {
  const wd = wildById(game.world, ui.enc.id), p = game.tripPet();
  if (!wd || !p) { ui.enc = null; return; }
  if (ui.enc.view === 'vs') {
    if (ui.vsMore) { ui.vsMore = false; sfx('tap'); return; }
    if (inBox(WILD_BACK, x, y)) { ui.enc.view = 'card'; sfx('tap'); return; }
    if (matchTap(p, x, y) || !inBox(WILD_FIGHT, x, y)) return;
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
    if (r.error) { toast(r.error); sfx('deny'); } else { sfx('heart'); ui.enc.fedUntil = millis() + 2400; }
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
// what an expedition brought, in pictures: the companion with a sign, whom it met (joined: ball, played with:
// heart), what it found, fights won, a new path. Meanwhile (nobody looked) and when it is home
function tripCard({ p, sg, col, word = '', joined = [], friends = [], seen = [], found = {}, wins = 0, paths = [] }) {
  const met = [...new Set([...joined, ...friends, ...seen])].slice(0, 4), got = Object.keys(found).filter((id) => ITEMS[id] && found[id] > 0).sort((a, b) => (b === 'candy') - (a === 'candy')).slice(0, wins ? 3 : 4), way = paths[0];
  const rows = (met.length ? 78 : 0) + (got.length || wins ? 58 : 0) + (way ? 56 : 0), tight = word && rows > 150 ? 12 : 0, head = word ? 130 : 98, h = head + 52 + rows - tight;
  let y = CY - h / 2;
  fillRect(0, 0, W, W, 'rgba(20,20,40,0.35)'); fillRound(62, y, 342, h, 26, '#fffdf6'); strokeRound(62, y, 342, h, 26, UI.UI_INK, 2.5);
  if (p) faceIn(p.speciesId, p.shiny, CX - 32, y + 15, 1.6);
  fillCircle(CX + 36, y + 21, 16, '#fff'); strokeCircle(CX + 36, y + 21, 16, UI.UI_INK, 1.6); sign(sg, CX + 36, y + 21, sg === 'home' ? 9 : 11, col);
  if (p && !p.away && p.wantEvolveButton()) sign('evolve', CX - 38, y + 21, 15);
  if (word) ctext(word, y + 94 - tight / 2, 2.6, UI.UI_INK);
  y += head - tight;
  met.forEach((dex, i) => {
    const x = CX + (i - (met.length - 1) / 2) * 78;
    faceIn(dex, false, x - 28, y, 1.4);
    if (joined.includes(dex)) { fillCircle(x + 28, y + 3, 14, '#fff'); drawBall(x + 28, y + 3, 0, 2); } else if (friends.includes(dex)) sign('heart', x + 28, y + 2, 14);
  });
  if (met.length) y += 78;
  const cells = [...got.map((id) => ({ id, n: found[id] })), ...(wins ? [{ n: wins }] : [])], step = Math.min(122, 318 / Math.max(1, cells.length)), n = cells.length > 3 ? 2.1 : 2.6;
  cells.forEach((c, i) => {
    const w = 46 + textW(`x${c.n}`, n), x = CX + (i - (cells.length - 1) / 2) * step - w / 2;
    if (c.id) itemIcon(c.id, x, y, 3.4); else pic('⚔️', x + 20, y + 21, 40);
    text(`x${c.n}`, x + 46, y + 21 - 4.25 * n, n, UI.UI_INK);
  });
  if (cells.length) y += 58;
  if (way) { const s = AREAS[way].name, k = fit(s, 2.1, 226); fillRound(86, y, 294, 46, 15, '#e3f0e2'); pic('🧭', 112, y + 23, 34); text(s, 140, y + 23 - 4.25 * k, k, '#2f7a4c'); y += 56; }
  okSign(y + 16);
}
// the companion is home again: why, how long it was out, what it brought
function drawReport() {
  const r = game.world.report, p = petByUid(r.uid), name = p ? petName(p) : 'Your companion';
  if (ui.join && ui.join.kind === 'guest' && ui.join.phase !== 'ask') return;  // it arrives, or celebrates and leaves: the card waits
  if (r.guest) return drawJoin(r.guest, 'WANTS TO JOIN!');
  const [sg, col] = { tired: ['moon'], fainted: ['down', BAD], home: ['home', GOOD] }[r.reason] || ['home', GOOD];
  tripCard({ p, sg, col, word: 'HOME!', joined: r.joined, friends: r.away?.friends, seen: r.away?.seen, found: r.found, wins: r.wins, paths: r.away?.paths });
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
    if (inBox(WIN_TAKE, x, y)) startCapture(t.offer.id); else if (inBox(WIN_GO, x, y)) { game.declineOffer(); sfx('tap'); }
    return;
  }
  if (ui.enc) return meetTap(x, y);
  if (ui.sight) { if (now - ui.sight.t0 > (ui.sight.kind === 'locked' ? 300 : FOUND_MS)) { ui.sight = null; sfx('tap'); } return; }  // a tap closes it, once it can be seen
  if (ui.tripAsk.startsWith('go:')) {
    const to = ui.tripAsk.slice(3), from = t.area;
    if (inBox(ASK_YES, x, y)) {
      ui.tripAsk = '';
      if (game.travel(to)) { trek.enter(to, from); ui.tripFade = now; sfx('play'); }
    } else if (inBox(ASK_NO, x, y)) ui.tripAsk = '';
    return;
  }
  if (awayCount(t.away)) { clearAway(game.world); game.save(); sfx('tap'); return; }
  if (y > 8 && y < 80 && Math.abs(x - CX) < 126) { sfx('tap'); ui.screen = 'explore'; ui.region = ''; ui.journal = -1; return; }  // the area's name: the map
  if (Math.hypot(x - DOCK_APPS.x, y - DOCK_APPS.y) <= DOCK_APPS.r + 6) { sfx('tap'); openApps(); return; }
  const tp = game.tripPet(), help = tp ? tripHelp(game.world.trip.hp / maxHp(tp), tp.energy, game.bag) : {}, onHelp = (b, side) => { const q = helpAt(b, side); return Math.hypot(x - q.x, y - q.y) <= q.r + 3; };
  if (Math.hypot(x - TRIP_BAG.x, y - TRIP_BAG.y) <= TRIP_BAG.r + 6 || (help.bag && onHelp(TRIP_BAG, -1))) { sfx('tap'); ui.screen = 'bag'; return; }
  if (Math.hypot(x - TRIP_HOME.x, y - TRIP_HOME.y) <= TRIP_HOME.r + 6 || (help.home && onHelp(TRIP_HOME, 1))) { sfx('tap'); ui.tripAsk = 'leave'; return; }
  // a tap right on a thing means the thing, also when the companion stands in front of it
  const a = trek.a, [w, h] = tripSize(p), close = trek.thingAt(x, y, 20);
  if (!close && a && x > a.x - w / 2 - 8 && x < a.x + w / 2 + 8 && y > a.y - h - 8 && y < a.y + 10) {  // petting works out here too
    const joy = p.caress();
    if (joy || p.showHeart()) sfx('heart');
    if (!p.sleeping && !beingPetted(p, now)) expr.show(pk(p), joy ? 'petted' : 'liked', now);
    return;
  }
  const thing = close || trek.thingAt(x, y);
  if (!thing) { if (trek.search(x, y, now)) { sfx('tap'); expr.show(pk(p), 'ack', now); } return; }  // the ground: it searches there if things are hidden here (trek.js), else nothing
  if (trek.point(thing, now)) { sfx('tap'); expr.show(pk(p), 'ack', now); }
}

// ---------------------------------------------------------------- scenes picker
const sceneRect = (i) => ({ x: 73 + (i % 3) * 116, y: 78 + Math.floor(i / 3) * 107, s: 88 });
function renderScenes() {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('SCENES', 38, 2.6, UI.UI_INK);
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
    ctext(it.name.toUpperCase(), r.y + r.s + 1, fit(it.name.toUpperCase(), BIG, 114), UI.UI_INK, r.x + r.s / 2);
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
const TAKE_EGG = { x: CX - 110, y: 302, w: 220, h: 74 };
function renderNest(now) {
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('NEST', 56, 3, UI.UI_INK);
  fillEllipse(CX, 250, 90, 30, '#b48a55');
  fillEllipse(CX, 244, 76, 22, '#8a6a3a');
  const ready = game.nestReady(), full = game.roomLeft() < 1;
  if (ready) drawMap('EGG', CX - 64, 112 + Math.sin(now / 300) * 3, 4);
  if (full) { bigTitle('NO ROOM', 300, 2.8); drawPcSign(CX, 352, 24); }
  else if (ready) big(TAKE_EGG, 'yes', 'TAKE IT', GOOD);
  else if (game.player.registeredCount() === 0) bigTitle('HATCH YOUR EGG FIRST', 308, 2.2);
  else { const s = game.nestWaitS(); ctext(`${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`, 312, 3.6, UI.UI_INK); }
  backSign(414);
}
function nestTap(x, y) {
  if (game.nestReady() && inBox(TAKE_EGG, x, y)) {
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
const TRAIN_TILES = [['hp', 'HP'], ['atk', 'ATTACK'], ['def', 'DEFENSE'], ['spe', 'SPEED']]
  .map(([stat, label], i) => ({ stat, label, x: 75 + (i % 2) * 162, y: 72 + Math.floor(i / 2) * 138, w: 154, h: 128 }));
function openTraining(p) { ui.trainUid = p.uid; ui.screen = 'train'; }
function renderTrainMenu() {
  const p = petByUid(ui.trainUid);
  if (!p || p.isEgg()) { goHome(); return; }
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('TRAINING', 36, 2.5, UI.UI_INK);
  const t = RULES.training, why = p.whyCantTrain();
  for (const b of TRAIN_TILES) {
    const pts = p.train[b.stat], cx = b.x + b.w / 2, col = BADGE[b.stat][1];
    fillRound(b.x, b.y, b.w, b.h, 20, why ? '#e6e1d2' : '#fff'); strokeRound(b.x, b.y, b.w, b.h, 20, why ? UI.UI_TRACK : col, 3.5);
    badge(b.stat, cx, b.y + 38, 24); if (pts >= t.statCap) sign('star', b.x + b.w - 24, b.y + 24, 14);
    ctext(b.label, b.y + 72, 2.2, UI.UI_INK, cx); thickBar(b.x + 18, b.y + 98, 118, 17, pts / t.statCap, col);
  }
  if (why) ctext(why, 358, fit(why, BIG, 340), UI.UI_BAR_BAD); else signRow([{ s: 'bolt', t: `-${t.energy}` }], 366, 2.4, 14);
  backSign(411);
}
function trainMenuTap(x, y) {
  const p = petByUid(ui.trainUid), b = TRAIN_TILES.find((r) => inBox(r, x, y));
  if (b && p) { startTraining(p, b.stat); return; }
  if (y > 388) goHome();
}

// ---------------------------------------------------------------- training sessions
// The exercise itself is in minigames.js, its drawing in trainui.js.
const TRAIN_EXIT = { x: CX, y: 416, r: 30 };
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
const TRAIN_OK = { x: CX - 80, y: 306, w: 160, h: 66 };
function trainingResult(r, p) {
  const won = r.points && r.full && p.train[r.stat] >= RULES.training.statCap, note = r.learned.length ? `NEW: ${r.learned.join(', ')}` : won ? `${BADGE[r.stat][0]}!` : r.gained ? `LEVEL ${r.level}!` : '';  // won: to the top just now, a badge
  popup(76, 314); bigTitle(`${r.rating.toUpperCase()}!`, 98, 3.5, r.rating === 'excellent' ? GOOD : r.rating === 'good' ? '#c98a12' : UI.UI_INK);
  badge(r.stat, 114, 182, won ? 31 : 27); thickBar(154, 166, 170, 32, p.train[r.stat] / RULES.training.statCap, BADGE[r.stat][1]);
  if (r.points) text(`+${r.points}`, 334, 168, fit(`+${r.points}`, 3.2, 56), GOOD); else sign('check', 352, 182, 15, GOOD);  // nothing more to gain here
  sign('star', 114, 246, 25); thickBar(154, 230, 170, 32, xpShare(p), r.gained ? '#ffc93c' : GOOD); text('XP', 336, 237, 2.4, UI.UI_INK);
  if (note) bigTitle(note, 278, 2.1, r.learned.length ? '#7a5cf0' : won ? BADGE[r.stat][1] : GOOD); big(TRAIN_OK, 'yes', 'OK', GOOD);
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
    trainingResult(t.result, p);
    return;
  }
  if (t.game.state === 'ready') ctext(MINIGAMES[t.stat].hint, 372, fit(MINIGAMES[t.stat].hint, BIG, 340), '#fff');
  fillCircle(TRAIN_EXIT.x, TRAIN_EXIT.y, 24, 'rgba(255,255,255,0.85)'); sign('cross', TRAIN_EXIT.x, TRAIN_EXIT.y, 14, BAD);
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
const MORE = { x: 396, y: 306 }, HOLD_MS = 3000, TRAIN_BTN = { x: 133, y: 317, w: 200, h: 48 }, CARD_EVO = { x: 113, y: 310, w: 240, h: 52 }, CARD_TYPE = { x: 108, y: 50, w: 250, h: 48 };
const STAT_COL = { hp: UI.UI_BAR_OK, atk: UI.UI_BAR_BAD, def: PAL.B, spe: UI.UI_BAR_WARN };
const GREY = '#6c6a72';
const fit = (s, n, w) => Math.min(n, (n * w) / textW(s, n));
function thickBar(x, y, w, h, share, col) {
  fillRound(x, y, w, h, h / 2, '#ddd5c3');
  if (share > 0) fillRound(x, y, Math.max(h, w * Math.min(1, share)), h, h / 2, col);
}
function moreButton() { const b = MORE; fillCircle(b.x, b.y + 2, 23, 'rgba(0,0,0,0.18)'); fillCircle(b.x, b.y, 23, '#fff'); strokeCircle(b.x, b.y, 23, UI.UI_TRACK, 2); sign('dots', b.x, b.y, 14, UI.UI_INK); }
function kettlebell(x, y, r, c = GREY) { if (paint(g, 'kettlebell', x, y, r * 2.1)) return; strokeCircle(x, y - r * 0.45, r * 0.42, c, r * 0.24); fillCircle(x, y + r * 0.3, r * 0.68, c); }
function flame(x, y, r) {
  if (paint(g, 'flame', x, y, r * 2.1)) return;
  fillCircle(x, y + r * 0.3, r * 0.66, '#e5562f'); fillTri(x, y - r, x - r * 0.6, y + r * 0.1, x + r * 0.6, y + r * 0.1, '#e5562f');
  fillCircle(x, y + r * 0.45, r * 0.36, '#ffc93c'); fillTri(x, y - r * 0.2, x - r * 0.33, y + r * 0.35, x + r * 0.33, y + r * 0.35, '#ffc93c');
}
function trophy(x, y, r) {
  if (paint(g, 'champions-trophy', x, y, r * 2.1)) return;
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
  if (worldOn()) skillBadge(skillOf(p.speciesId), SKILL_AT.x, SKILL_AT.y, 18);
  moreButton();
}
const SKILL_AT = { x: 292, y: 74 };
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
const AUTO_MASTER = { x: 226, y: 266, w: 84, h: 42 }, AUTO_OPEN = { x: 76, y: 262, w: 144, h: 50 }, rowSwitch = (i) => ({ x: 296, y: 93 + i * 51, w: 76, h: 38 }), autoRow = (i) => ({ x: 83, y: 90 + i * 70, w: 300, h: 60 });
const AUTO_STATS = [['hp', 'HP'], ['atk', 'ATTACK'], ['def', 'DEFENSE'], ['spe', 'SPEED']];
function toggleSwitch(b, on, dim = false) {
  fillRound(b.x, b.y, b.w, b.h, b.h / 2, dim ? UI.UI_TRACK : on ? GOOD : '#b9b7c2');
  fillCircle(on ? b.x + b.w - b.h / 2 : b.x + b.h / 2, b.y + b.h / 2, b.h / 2 - 4, '#fff');
}
function trainPage(p) {
  const cap = RULES.training.statCap, away = inPasture(p);
  if (RULES.trainRow.on) {
    ctext('TRAINING', 34, 2.5, UI.UI_INK); ctext('BY ITSELF', 72, 1.8, UI.UI_INK, 334);
    AUTO_STATS.forEach(([k], i) => {
      const b = rowSwitch(i), y = b.y + 19, v = p.train[k]; badge(k, 82, y, 19); thickBar(110, y - 12, 126, 24, v / cap, BADGE[k][1]);
      if (v >= cap) sign('star', 262, y, 16); else text(String(v), 246, y - 11, 2.6, UI.UI_INK);
      toggleSwitch(b, allowed(p, k));
    });
  } else { ctext('TRAINING', 36, 2.5, UI.UI_INK); AUTO_STATS.forEach(([k], i) => {
    const y = 98 + i * 45, v = p.train[k];
    badge(k, 90, y, 17); thickBar(120, y - 12, 210, 24, v / cap, BADGE[k][1]);
    if (v >= cap) sign('star', 356, y, 17); else text(String(v), 343, y - 11, 2.6, UI.UI_INK);
  });
  text('BY ITSELF', 82, 279, 2, UI.UI_INK); sign('next', 200, 287, 9, GREY); toggleSwitch(AUTO_MASTER, p.pt.on); }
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
const flipAuto = (p, k) => { p.ptSet = 1; p.pt = { ...p.pt, [k]: !p.pt[k] }; p.save(); sfx('tap'); };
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
    const i = moveSlots(p.speciesId).findIndex((_, k) => inBox(moveBox(k), x, y)); if (i < 0) return false;
    ui.cardSub = 'move'; ui.cardMove = i; sfx('tap'); return true;
  }
  const r = V2.movesTap(p, ui.kit, x, y); if (!r) return !!ui.kit;
  if (r.say) { toast(r.say); sfx('deny'); } else sfx(r.kit ? 'play' : 'tap');
  if (r.open !== undefined) ui.kit = { uid: p.uid, slot: r.open, page: 0 };
  if (r.page !== undefined) ui.kit.page = r.page;
  if (r.move !== undefined) ui.kit.move = r.move;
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
    if (paint(g, 'gold-medal-blank', x, y + 5, 90, ok ? {} : { tint: ['#d8cfbc', 0.82] })) { /* painted */ }
    else { if (ok) { fillTri(x - 22, y + 50, x - 4, y + 22, x + 2, y + 34, '#d0483a'); fillTri(x + 22, y + 50, x + 4, y + 22, x - 2, y + 34, '#d0483a'); }
    fillCircle(x, y, 38, ok ? '#d99a16' : '#d8cfbc'); fillCircle(x, y, 32, ok ? '#ffd35a' : '#e6dfcf'); }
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
function movePage(p) {
  const q = moveSlots(p.speciesId)[ui.cardMove]; if (!q) return;
  const m = q.move, col = TYPE_COL[m.type], off = p.level() < q.level, big = m.kind === 'charged', own = p.ctype === m.type;
  ctext(m.name, 58, fit(m.name, 2.8, 290), UI.UI_INK); typeIcon(m.type, CX, 138, 42); ctext(m.type.toUpperCase(), 190, 2.4, col);
  const rows = [[big ? 'BIG ATTACK' : 'BASIC ATTACK', (x, y) => { fillCircle(x, y, 18, big ? '#7a5cf0' : '#8b8794'); sign('star', x, y, big ? 12 : 8, '#ffe27a', true); }]];
  if (own) rows.push(['ITS OWN TYPE: +10%', (x, y) => typeIcon(m.type, x, y, 18)]);
  if (off) rows.push([`LEARNS IT AT Lv ${q.level}`, (x, y) => sign('up', x, y, 13, UI.UI_BAR_BAD)]);
  rows.forEach(([s, draw], i) => { const y = 218 + i * 56; fillRound(78, y, 310, 50, 17, '#fff'); draw(108, y + 25); text(s, 138, y + 17, 2, UI.UI_INK); });
}
const abilityPage = (p, d) => { mainPage(p, d, millis()); drawAbility({ skill: skillOf(p.speciesId), face: (x, y, s) => faceIn(p.speciesId, p.shiny, x, y, s) }); };
const SUBS = { ability: abilityPage, about: aboutPage, numbers: numbersPage, auto: autoPage, move: movePage };
function renderCard(now) {
  const p = cardPet();
  if (!p || p.isEgg()) { goHome(); return; }
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  const d = DEX[p.speciesId];
  if (SUBS[ui.cardSub]) SUBS[ui.cardSub](p, d);
  else {
    [mainPage, levelPage, trainPage, movesPage, medalsPage][ui.cardPage](p, d, now);
    if (!ui.kit) for (let i = 0; i < CARD_PAGES; i++) {
      const x = CX + (i - (CARD_PAGES - 1) / 2) * 26;
      if (i === ui.cardPage) fillCircle(x, 378, 6, UI.UI_INK); else strokeCircle(x, 378, 5, UI.UI_INK, 1.6);
    }
  }
  if (ui.cardSub !== 'ability') backSign(411);
}
const inBox = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function cardTap(x, y) {
  const p = cardPet(), pg = ui.cardPage, near = (b, r) => Math.hypot(x - b.x, y - b.y) < r, say = (s) => { toast(s); sfx('tap'); };
  if (!p) { goHome(); return; }
  if (ui.cardSub === 'ability') { ui.cardSub = ''; sfx('tap'); return; }
  if (ui.cardSub) {
    const i = ui.cardSub === 'auto' ? AUTO_STATS.findIndex((_, n) => inBox(autoRow(n), x, y)) : -1;
    if (y > 385) { ui.cardSub = ''; sfx('tap'); } else if (ui.cardSub === 'about' && y < 88) openRename(p);
    else if (i >= 0) { if (p.pt.on) flipAuto(p, AUTO_STATS[i][0]); else { toast('Turn BY ITSELF on first'); sfx('deny'); } }
    return;
  }
  if (pg === PG.moves && !(p.needsType() && !ui.kit && y < 100) && movesPageTap(p, x, y)) return;
  if (y > 388) { goHome(); return; }  // BACK; a tap beside something never closes the card
  if (pg === PG.train && RULES.trainRow.on) { const i = AUTO_STATS.findIndex((_, n) => { const b = rowSwitch(n); return inBox({ x: b.x - 12, y: b.y - 6, w: b.w + 24, h: 50 }, x, y); }); if (i >= 0) { flipStat(p, AUTO_STATS[i][0]); p.save(); sfx('tap'); return; } }
  if ((pg === PG.main || pg === PG.train) && near(MORE, 36)) { ui.cardSub = pg === PG.main ? 'about' : 'numbers'; sfx('tap'); return; }
  if (pg === PG.main) {
    if (worldOn() && near(SKILL_AT, 30)) { ui.cardSub = 'ability'; sfx('tap'); return; }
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
    if (!RULES.trainRow.on && inBox(AUTO_MASTER, x, y)) { flipAuto(p, 'on'); if (p.pt.on && !AUTO_STATS.some(([k]) => p.pt[k])) ui.cardSub = 'auto'; }  // on, but nothing chosen yet
    else if (!RULES.trainRow.on && inBox(AUTO_OPEN, x, y)) { ui.cardSub = 'auto'; sfx('tap'); }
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
// a one-time card about something new: a heading, pictures, a few words, OK
const CARD_OK = { x: CX - 85, y: 330, w: 170, h: 72 };
function newsCard(head, lines, draw) {
  fillRect(0, 0, W, W, UI.UI_BG_DAY); bigTitle(head, 48, 3); draw();
  lines.forEach((s, i) => bigTitle(s, 292 - (lines.length - 1 - i) * 30, 2.2, UI.UI_INK, 340)); big(CARD_OK, 'yes', 'OK', GOOD);
}
function renderPastureNews() {
  newsCard('THE PASTURE', ['SWIPE TO VISIT IT'], () => { arrow({ x: CX - 132, y: 184 }, -1, true); arrow({ x: CX + 132, y: 184 }, 1, true); pic('🌳', CX, 184, 150); });
}
const petName2 = (p) => (p.isEgg() ? 'The egg' : petName(p));
function renderCombatNews() {
  newsCard('NEW ATTACKS', ['EACH POKEMON FIGHTS', 'WITH ONE TYPE'], () => ['fire', 'water', 'grass', 'electric', 'psychic'].forEach((q, i) => typeIcon(q, CX + (i - 2) * 68, 160, 29)));
}
function renderCapNews() {
  const top = RULES.growth.maxLevel, above = (game.player.news.above || []).slice(0, 2);  // nothing is taken away from who is higher
  newsCard('TOP LEVEL', above.length ? above.map((e) => `${e.name || DEX[e.dex].name} STAYS ${e.lv}`) : ['ALL LEVELS ARE KEPT'], () => { sign('star', CX, 168, 78, '#ffc93c', true); ctext(String(top), 154, 4, UI.UI_INK); });
}
function renderMartNews() {
  newsCard('POKE MART', ['BUY TOYS FOR THEM'], () => { drawMoney(game.player.news.money, CX, 100, 3.4, UI.UI_BAR_OK); ['ball', 'dummy', 'mat'].forEach((id, i) => drawArtIn(g, id, CX - 162 + i * 112, 150, 100, 90, 5)); });
}
// what they did with the equipment while nobody watched: told once, short
function renderGearNews() {
  const list = game.player.news.list.filter((l) => game.pets.some((p) => p.uid === l.uid)), tot = (k) => list.reduce((a, l) => a + (l[k] || 0), 0);
  fillRect(0, 0, W, W, UI.UI_BG_DAY);
  ctext('WHILE YOU WERE AWAY', 44, 2.05, UI.UI_INK);
  signRow([['ball', 'fun'], ['moon', 'rest'], ['bubbles', 'wash']].filter(([, k]) => tot(k)).map(([s, k]) => ({ s, t: String(tot(k)) })), 90, 2.4, 15);
  const gains = list.filter((l) => Object.values(l.pts).some((v) => v > 0)).slice(0, 4), face = (l, x, y, z) => { const p = petByUid(l.uid); faceIn(p.speciesId, p.shiny, x, y, z); };
  gains.forEach((l, i) => {
    const y = 119 + i * 61, got = STATS.filter((k) => l.pts[k] > 0), step = got.length > 3 ? 62 : 78;
    face(l, 88, y, 1.2);
    got.forEach((k, j) => { const x = 176 + j * step; badge(k, x, y + 24, 16); text(`+${l.pts[k]}`, x + 23, y + 14, got.length > 3 ? 1.9 : 2.4, GOOD); });
  });
  if (!gains.length) list.slice(0, 4).forEach((l, i, a) => face(l, CX + (i - (a.length - 1) / 2) * 78 - 30, 200, 1.5));  // nobody trained: who had a good time
  const b = NEWS_OK; fillRound(b.x, b.y, b.w, b.h, 16, GOOD); fillCircle(CX, b.y + 24, 19, '#fffdf4'); sign('check', CX, b.y + 24, 13, GOOD);
}
const NEWS_OK = { x: 153, y: 368, w: 160, h: 48 };
function renderNews() {
  if (game.player.news.kind === 'mart') return renderMartNews();
  if (game.player.news.kind === 'gearAway') return renderGearNews();
  if (game.player.news.kind === 'cap') return renderCapNews();
  if (game.player.news.kind === 'combat') return renderCombatNews();
  if (game.player.news.kind === 'pasture') return renderPastureNews();
  const list = game.player.news.list.slice(0, 6), wide = list.length > 1 ? 2 : 1;
  newsCard('NEW LEVELS', [], () => list.forEach((e, i) => {  // what they were and what they are
    const x = CX - wide * 82 + (i % 2) * 164, y = 98 + Math.floor(i / 2) * 74; faceIn(e.dex, !!e.shiny, x + 8, y, 1.3);
    text(String(e.was), x + 72, y + 4, 2, GREY); sign('next', x + 80, y + 40, 9, GREY); text(String(e.now), x + 96, y + 28, 2.9, GOOD);
  }));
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
  popup(66, 334, 330, BAD, 5); bigTitle('START OVER?', 86, 2.9, BAD); sign('cross', CX, 142, 20, BAD); bigTitle('ALL POKEMON ARE LOST', 176, 2.1);
  fillRound(b.x, b.y, b.w, b.h, 18, '#e9c4bf'); if (k > 0.03) fillRound(b.x, b.y, Math.max(36, b.w * k), b.h, 18, BAD);
  ctext('HOLD TO ERASE', b.y + 24, 2.3, k > 0.5 ? '#fff' : UI.UI_INK); big(RESET_NO, 'pokeball', 'KEEP MY GAME', GOOD);
}
const RESET_HOLD = { x: CX - 146, y: 210, w: 292, h: 66 }, RESET_NO = { x: CX - 146, y: 292, w: 292, h: 84 };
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
  else { renderPlace(now); if (batteryLow() && ui.screen === ui.home) drawBattery(CX, 28, 56); }
  if (game.world.report && ui.screen === ui.home && !game.starterPet() && !game.player.news && !cer) drawReport();
  drawDiscovery(now);
  if (worldOn()) showXp(now);
  if (timeLeft(ui.toastUntil)) {
    const n = fit(ui.toast, BIG, 330), w = textW(ui.toast, n) + 28;
    fillRound(CX - w / 2, 54, w, 32, 16, 'rgba(42,42,54,0.9)');
    ctext(ui.toast, 69 - 4.25 * n, n, '#fff');
  }
  g.restore();
}

// World Expansion V2: XP without a fight, one sign after another; a level and a gift of the journal are never skipped
function showXp(now) {
  const q = game.xpNews; if (q.length > 6) game.xpNews = q.filter((e) => e.gift || e.gained).concat(q.slice(-1)).slice(0, 6);
  if (ui.xpPop && now - ui.xpPop.t0 > ui.xpPop.ms) ui.xpPop = null;
  if (!ui.xpPop && game.xpNews.length && !ui.sight && !(ui.screen === 'battle' && ui.bt && ui.bt.phase !== 'pick') && !ui.train && !(ui.screen === 'cafe' && ui.cafe && ['brew', 'done', 'enjoy'].includes(ui.cafe.step)) && !game.player.news && !game.starterPet()) { const e = game.xpNews.shift(); ui.xpPop = { ...e, t0: now, ms: e.gift ? 3200 : e.gained ? 2200 : 1100 }; if (e.gift) sfx('medal'); }
  if (ui.xpPop) drawXp(ui.xpPop, now);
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
const FOUND = { x: 73, y: 60, w: 320, h: 346 }, FOUND_OK = { x: CX - 85, y: 314, w: 170, h: 72 };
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
  const name = `${petName(p)} + ${petName(q)}`; ctext(name, 214, fit(name, 2.1, 300), UI.UI_INK);
  ctext('BEST FRIENDS!', 256, 3.1, PAL_COL);
  big(FOUND_OK, 'yes', 'OK', GOOD);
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
  ctext(`${n.word}!`, 246, 4, n.col);
  big(FOUND_OK, 'yes', 'OK', GOOD);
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

// the one that came to visit: it is pleased, nothing else (its buttons are in the pasture)
function petVisitor(x, y) {
  const q = visitor(), a = q && actorOf(q); if (!a || Math.abs(x - a.x) > 34 || y > a.y + 12 || y < a.y - 80) return false;
  a.react = { kind: 'celebrate', t0: millis(), until: millis() + 1200 }; expr.show(pk(q), 'friendly', millis()); sfx('ex_pos'); return true;
}

function pastureTap(x, y) {
  if (ui.arrange) { arrangeTap(x, y); return; }
  if (evolveTap()) return;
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
  if (evolveTap()) return;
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
    if (inRowMenu(x, y)) { closeCare(); sfx('tap'); openApps(); return; }
    const i = careButtonAt(p, x, y);
    if (i >= 0) { careTap(p, i); return; }
    if (inDecide(p, x, y)) {
      if (p.wantEvolveButton()) ui.choiceKind = 1;
      else if (p.canRunawayNow()) { p.startRunaway(); return; }
      else ui.choiceKind = 2;
      ui.choiceUntil = millis() + 12000; return;
    }
    if (inPastureButton(p, x, y)) { sendToPasture(p); return; }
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
  if (!p && petVisitor(x, y)) return;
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
  if (game.player.news) { if (y > (game.player.news.kind === 'gearAway' ? 350 : 322)) { game.dismissNews(); sfx('tap'); } return; }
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
  if (ui.screen === 'battle' && ui.bt && ui.bt.map) { trailPage(dir > 0 ? -1 : 1); return; }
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
  const s = ui.screen === 'world' ? selected() : null, onMenu = s && (careButtonAt(s, x, y) >= 0 || inDecide(s, x, y) || inPastureButton(s, x, y) || inRowMenu(x, y));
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
if (window.__dev) {  // the device: its clock stands still while it is off
  let touched = 0; wakeUp(window.__dev, localStorage); canvas.addEventListener('pointerdown', () => { touched = millis(); });
  setInterval(() => playedMinute(localStorage, touched && millis() - touched < 120e3), 60e3);
}
game.load();
setMinuteSeconds(PET_TICK_MS / 1000);  // ?speed= also shortens the expedition's waiting times
window.__tp = { visits, startTraining, testBattle: (mine, foes, o) => startBattle(mine, foes, { free: true, ...o }), buddies, homeHabits, yardHabits, toast, needAt: () => needAt, appPage: (id) => appPage(APPS.findIndex((a) => a.id === id)), hands, game, ui, actors, RULES, playground, meadow, yardLife, careSpots, cafeFloor, goTo, appSpot, trek, expr, EXPR, faceCache, homeGear, yardGear, gearNow, gearSlots, currentScene };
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
