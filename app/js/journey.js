// Combat V2 (DESIGN.md §18): the 30 stages of the ladder as a journey - trainers with a way of fighting, five gyms,
// a rival who grows, the championship - and rematches. Same stages, levels and unlocks as before: who has beaten a
// stage has beaten its trainer and has its badge. Only while RULES.v2.on. Pure logic; main.js draws it.
import { RULES } from './rules.js';
import { DEX } from './data.js';
import { SPECIES_TYPES, SPECIAL } from './types.js';
import { makeFighter, stageLevel, stageTraining } from './battle.js';
import { evolveLevel } from './growth.js';
import { line, unlocked, learnset, BOOK, autoKit, slotsOk } from './movebook.js';

// ways to fight: the kinds of moves (movebook.js roles) they pick, in this order, and the tendency they fight with
export const STYLES = {
  speed: { word: 'QUICK', roles: ['quick', 'build'], nature: 'playful' }, wall: { word: 'GUARDED', roles: ['guard', 'heal'], nature: 'shy' },
  status: { word: 'TRICKY', roles: ['status'], nature: 'sleepy' }, power: { word: 'HEAVY HITTER', roles: ['power', 'focus'], nature: 'brave' },
  heal: { word: 'LASTING', roles: ['heal', 'guard'], nature: 'hungry' }, team: { word: 'TEAMWORK', roles: ['team'], nature: 'cuddly' }, mix: { word: 'BALANCED', roles: ['steady', 'focus', 'status'], nature: '' },
};
// stage: 'kind name style team [again]': team in the order it fights, the strongest last; dex or dex/type.
// again (gyms, the rival): the team of a rematch, fully grown (formAt picks the form for the level). What a rematch asks for is in GOALS
const T = (kind, name, style, team, more = {}) => ({ kind, name, style, team, ...more });
const STAGES = [null,
  T('trainer', 'YOUNGSTER JOEY', 'mix', '16/normal 21 19'), T('trainer', 'BUG CATCHER RICK', 'status', '10 13/bug 46/bug'),
  T('rival', 'RIVAL KAI', 'mix', '16/flying 63 133', { again: '18/flying 65 136' }), T('trainer', 'LASS JANICE', 'heal', '43 39 35'),
  T('gym', 'LEADER FLINT', 'wall', '74/rock 111/rock 95/rock', { type: 'rock', badge: 'BOULDER', again: '76/rock 139/rock 142/rock' }),
  T('trainer', 'FISHERMAN DALE', 'power', '129 98 118'), T('trainer', 'JUGGLER IRWIN', 'team', '100 63 122'),
  T('rival', 'RIVAL KAI', 'speed', '17/flying 63 133', { again: '18/flying 65 134' }), T('trainer', 'HIKER MARCOS', 'wall', '74/ground 66 95/ground'),
  T('gym', 'LEADER MARINA', 'heal', '60 118 120', { type: 'water', badge: 'CASCADE', again: '134/water 131/water 121/water' }),
  T('trainer', 'CHANNELER HOPE', 'status', '92/ghost 96 93/ghost'), T('trainer', 'BIKER LUKAS', 'speed', '109 88 110'),
  T('rival', 'RIVAL KAI', 'status', '17/flying 64 58', { again: '18/flying 65 59' }), T('trainer', 'PICNICKER ISABEL', 'team', '69/grass 113 114'),
  T('gym', 'LEADER VOLTA', 'speed', '100 25 26', { type: 'electric', badge: 'THUNDER', again: '101 125 135/electric' }),
  T('trainer', 'BLACK BELT KOICHI', 'power', '66 56 106'), T('trainer', 'BIRD KEEPER ROBIN', 'speed', '22/flying 84/flying 123/flying'),
  T('rival', 'RIVAL KAI', 'power', '18/flying 64 135', { again: '18/flying 65 135' }), T('trainer', 'NURSE EVELYN', 'heal', '35 40/fairy 113'),
  T('gym', 'LEADER FLORA', 'status', '70/grass 114 45/grass', { type: 'grass', badge: 'RAINBOW', again: '71/grass 47/grass 3/grass' }),
  T('trainer', 'ENGINEER BRAXTON', 'team', '82/steel 101 125'), T('trainer', 'NINJA KOGA', 'status', '89 49/poison 110'),
  T('rival', 'RIVAL KAI', 'team', '18/flying 65 59', { again: '18/flying 65 59' }), T('trainer', 'SAILOR HUEY', 'wall', '91/water 80/water 9'),
  T('gym', 'LEADER SAFFRON', 'mix', '122/psychic 97 65', { type: 'psychic', badge: 'SOUL', again: '80/psychic 103/psychic 65' }),
  T('trainer', 'SKIER LORELEI', 'heal', '87/ice 91/ice 131/ice'), T('trainer', 'SCIENTIST TED', 'mix', '137 82/electric 142/rock'),
  T('rival', 'RIVAL KAI', 'mix', '18/flying 65 130/water', { again: '18/flying 65 130/water' }), T('trainer', 'TAMER CLYDE', 'power', '128 112/ground 59'),
  T('cup', 'CHAMPION LANCE', 'mix', '143 149/dragon 146/fire'),
];
// who comes to take the title from a champion, in turn
const TITLE = [T('cup', 'RIVAL KAI', 'team', '65 59 6/fire'), T('cup', 'LEADER FLORA', 'status', '45/grass 94/ghost 3/grass'), T('cup', 'LEADER FLINT', 'wall', '76/rock 143 112/ground'), T('cup', 'LEADER VOLTA', 'speed', '135 121/water 145/electric'), T('cup', 'CHAMPION LANCE', 'power', '130/water 6/flying 149/dragon')];
// what a rematch asks for: a star, once per stage
export const GOALS = {
  all: { line: 'Nobody faints', ok: (r) => r.sent.every((x) => !x.out) }, types: { line: 'Three different types', ok: (r) => new Set(r.team.map((x) => x.f.type)).size >= 3 },
  two: { line: 'Only two Pokemon', ok: (r) => r.team.length === 2 }, one: { line: 'With just one', ok: (r) => r.team.length === 1 },
  help: { line: 'Win with a team move', ok: (r) => r.helped }, same: { line: 'One of its own type', ok: (r, t) => r.sent.some((x) => x.f.type === t.type) },
};
const goalOf = (n, t) => (t.kind === 'gym' ? 'same' : t.kind === 'rival' ? 'all' : ['types', 'help', 'two', 'all'][n % 4]);
export const BADGES = STAGES.map((t, n) => (t && t.kind === 'gym' ? { n, type: t.type, name: t.badge } : null)).filter(Boolean);
export const last = () => RULES.battle.stages;
export const newJourney = () => ({ stars: {}, cups: 0 });
export function cleanJourney(o) { const j = newJourney(); for (const [k, v] of Object.entries((o && o.stars) || {})) if (STAGES[+k] && v) j.stars[+k] = 1; j.cups = Math.max(0, Math.floor(+(o && o.cups)) || 0); return j; }
export const cleared = (pl, n) => n < pl.challengeStage;
export const isChampion = (pl) => pl.challengeStage > last();

// who waits at a stage. pl: the player. Gyms and the rival bring another team to a rematch, and the title is
// defended against somebody new each time: at the level of the player's own team, never below the stage. Other trainers
// keep their level for good (the user, 2026-12-27): that is where new Pokemon catch up
export function trainerAt(n, pl = { challengeStage: 1 }, level = 0) {
  const j = pl.journey || newJourney(), again = cleared(pl, n), t = again && n === last() ? TITLE[j.cups % TITLE.length] : STAGES[n], redo = again && !!(t.again || t.kind === 'cup');
  return { ...t, n, again, redo, level: Math.max(stageLevel(n), redo ? Math.min(RULES.growth.maxLevel, level) : 0), spec: redo && t.again ? t.again : t.team, goal: again && !j.stars[n] ? goalOf(n, t) : '', star: !!j.stars[n], type: t.type || '' };
}
// its moves: what its way of fighting likes among what it knows, else what suits its species. Trainers train ahead:
// one of the next moves already (early gyms have a way of fighting too)
export function styleKit(dex, level, type, style) {
  const all = [...unlocked(dex, level), ...learnset(dex).filter((q) => q.level > level && q.level <= level + RULES.v2.trainerAhead && q.move.kind === 'basic').map((q) => q.move)], like = STYLES[style].roles, auto = autoKit(dex, level, type);
  const val = (m) => (like.includes(m.role) ? 1 + (like.length - like.indexOf(m.role)) * 0.1 : 0), best = (list) => [...list].sort((x, y) => val(y) - val(x))[0], hit = BOOK[auto[0]];
  const second = best(all.filter((m) => m.kind === 'basic' && m !== hit)), big = best(all.filter((m) => m.kind === 'charged' && (m.type === type || BOOK[auto[2]]?.type !== type) && m.role !== 'team'));
  const out = [hit.id, second && val(second) ? second.id : auto[1], big && val(big) ? big.id : auto.find((id) => BOOK[id].kind === 'charged')].filter(Boolean);
  return slotsOk(out) ? out : auto;
}
// the form somebody has at a level: a rematch at Lv 20 isn't against what evolves at 40
function formAt(dex, level, type) {
  const l = line(dex); let i = l.length - 1;
  while (i > 0 && evolveLevel(l[i - 1]) > level && (!type || SPECIES_TYPES[l[i - 1]].includes(type))) i--;
  return l[i];
}
// as many as the player brings, the strongest one last
export function trainerTeam(n, size, pl, level) {
  const t = trainerAt(n, pl, level), v = RULES.v2, r = v.rematch,
    // a rematch team has the training and the strength of its own level, not of the stage
    tr = t.redo ? Math.round(r.training * Math.min(1, t.level / r.fullAt)) : stageTraining(n), k = t.redo ? r.tune[n === last() ? `cup${(pl.journey ? pl.journey.cups : 0) % TITLE.length}` : n] || 1 : v.tune[n] || 1, list = t.spec.split(' ');
  return list.slice(-size).map((s) => {
    const [d, ty] = s.split('/'), dex = t.redo ? formAt(+d, t.level, ty) : +d, type = ty || SPECIES_TYPES[dex][0], f = makeFighter(dex, t.level, { hp: tr, atk: tr, def: tr, spe: tr }, { boss: k, type });
    f.moves = styleKit(dex, t.level, type, t.style).map((id) => BOOK[id]);
    return { ...f, name: DEX[dex].name, shiny: false, cond: 0, nature: STYLES[t.style].nature, trained: tr, stage: { n, dex, level: t.level, type, boss: t.kind !== 'trainer', last: n === last() } };
  });
}
// a battle on the ladder was won: stars and title defences. r: { team, sent, helped }. Returns { star, cup, badge }
export function wonStage(pl, n, t, r) {
  pl.journey = cleanJourney(pl.journey); const j = pl.journey, out = { star: false, cup: false, badge: null };
  if (t.goal && GOALS[t.goal].ok(r, t)) { j.stars[n] = 1; out.star = true; }
  if (t.kind === 'cup') { j.cups++; out.cup = true; }
  if (t.kind === 'gym' && !t.again) out.badge = { type: t.type, name: t.badge };
  return out;
}
