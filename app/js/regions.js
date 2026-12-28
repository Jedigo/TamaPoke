// World Expansion V2 (DESIGN.md §19): ten regions of three areas. Only data and how it becomes areas.js
// entries. Nothing of this exists in the game until openRegions() is called: that is done only when
// RULES.world.on is set (the test version, testlab.js). Names, levels and who lives where are provisional.
//
//   look    how it is drawn (regionart.js)      items  [common, rare] of the region (items.js style, below)
//   areas   [id, name, levels, layout (mirrored if negative), wild, landmark, skill of its treasure spot, berry]
//   wild    'dex weight behavior ...'  f friendly, c curious, t territorial; levels come from the area
import { AREAS, AREA_IDS, DESTINATIONS } from './areas.js';
import { ITEMS, ITEM_IDS } from './items.js';
import { RULES } from './rules.js';
import { SPECIES_TYPES } from './types.js';

// where things are: made by tools/layouts.mjs. ob obstacles, b things to gather, t treasure, m landmark, g grass, p pathways
const LAYOUTS = [
  {spawn: [233,310], ob: [[255,205,30],[355,265,26],[114,307,20],[160,191,15]], b: [[281,132],[185,141],[180,236]], t: [223,311], m: [320,203], g: [[372,197],[171,313],[306,305],[100,234],[332,127]], p: [[379,149],[101,149],[362,325]]},
  {spawn: [233,300], ob: [[374,210,30],[121,282,26],[128,167,20],[240,176,15]], b: [[237,314],[290,158],[178,201]], t: [311,301], m: [184,133], g: [[315,254],[256,249],[182,261],[184,307],[105,214]], p: [[65,253],[355,131],[381,270]]},
  {spawn: [233,300], ob: [[361,229,30],[181,247,26],[157,144,20],[245,172,15]], b: [[275,209],[296,144],[213,296]], t: [132,323], m: [300,332], g: [[216,135],[369,169],[262,269],[119,183],[184,189]], p: [[92,144],[387,291],[76,276]]},
  {spawn: [233,300], ob: [[114,209,30],[318,198,26],[221,182,20],[181,317,15]], b: [[293,250],[192,140],[119,138]], t: [162,256], m: [273,159], g: [[266,319],[328,297],[369,249],[225,278],[340,144]], p: [[393,173],[104,306],[371,317]]},
  {spawn: [233,320], ob: [[128,319,30],[88,226,26],[193,223,20],[321,298,15]], b: [[215,128],[271,312],[288,133]], t: [164,179], m: [300,214], g: [[290,259],[381,235],[133,125],[330,178],[203,283]], p: [[393,281],[358,139],[95,155]]},
  {spawn: [233,320], ob: [[336,156,30],[127,164,26],[367,281,20],[126,327,15]], b: [[192,332],[259,183],[297,261]], t: [324,325], m: [156,242], g: [[190,198],[239,136],[251,281],[192,134],[105,242]], p: [[387,213],[73,195],[91,296]]},
  {spawn: [233,310], ob: [[286,175,30],[147,154,26],[196,236,20],[281,320,15]], b: [[222,282],[228,140],[303,262]], t: [144,231], m: [161,318], g: [[358,208],[232,332],[332,135],[352,263],[112,305]], p: [[403,236],[66,238],[356,326]]},
  {spawn: [233,330], ob: [[142,170,30],[158,296,26],[349,254,20],[277,175,15]], b: [[292,311],[291,219],[182,233]], t: [351,144], m: [230,129], g: [[297,131],[217,200],[224,267],[246,334],[344,190]], p: [[395,211],[78,264],[359,311]]},
];
export const REGIONS = {
  forest: { name: 'FOREST', items: ['herb', 'mushroom'], areas: [['entrance', '', 0, 0, '1 5 f 114 6 c', 'tree', 'flora'], ['trail', '', 0, 0, '', 'ring', 'water'], ['deep', '', 0, 0, '127 5 t', 'nest', 'force']] },
  meadow: { name: 'MEADOW', items: ['flower', 'honey'], areas: [
    ['meadow1', 'FLOWER FIELDS', [3, 9], 1, '29 24 f 32 24 f 39 20 f 52 14 c 56 12 t 133 4 c', 'hive', 'flora', 'oran'],
    ['meadow2', 'ROLLING HILLS', [8, 14], 2, '29 18 f 32 18 c 56 20 t 52 18 c 128 6 t 133 5 f', 'mill', 'force', 'pecha'],
    ['meadow3', 'HIDDEN GROVE', [13, 20], 3, '30 20 f 33 20 t 39 20 f 113 7 f 115 6 t 133 6 c', 'well', 'sense', 'sitrus']] },
  coast: { name: 'COAST', items: ['shell', 'pearl'], areas: [
    ['coast1', 'SANDY BEACH', [5, 11], 4, '98 26 t 120 22 c 72 18 c 116 16 f 102 14 f 7 5 f', 'castle', 'dig', 'oran'],
    ['coast2', 'TIDE POOLS', [10, 18], 5, '90 24 c 120 22 f 98 18 t 129 18 f 116 14 f 7 6 c', 'boat', 'water', 'pecha'],
    ['coast3', 'SECLUDED COVE', [17, 25], 6, '102 22 f 72 22 c 90 20 c 129 16 f 99 8 t 131 6 f', 'light', 'water', 'sitrus']] },
  wetlands: { name: 'WETLANDS', items: ['lily', 'root'], areas: [
    ['wetlands1', 'RIVERBANK', [10, 17], 7, '54 24 c 60 24 f 118 20 f 23 16 t 83 8 f 79 10 f', 'bridge', 'water', 'oran'],
    ['wetlands2', 'MARSH', [15, 23], 8, '23 22 t 60 22 f 79 18 f 108 12 c 54 18 c 24 6 t', 'hut', 'flora', 'pecha'],
    ['wetlands3', 'MISTY LAKE', [22, 30], -1, '118 24 f 79 22 f 61 16 c 55 14 c 108 12 c 147 6 f', 'bell', 'sense', 'sitrus']] },
  caverns: { name: 'CAVERNS', items: ['stone', 'fossil'], areas: [
    ['caverns1', 'CAVE ENTRANCE', [15, 21], -2, '41 26 c 74 24 t 50 20 f 27 18 c 95 6 t 35 6 f', 'paint', 'dig', 'oran'],
    ['caverns2', 'CRYSTAL CAVERN', [20, 28], -3, '35 20 f 74 22 t 41 22 c 95 14 t 138 7 c 140 7 t', 'geode', 'force', 'pecha'],
    ['caverns3', 'UNDERGROUND LAKE', [27, 35], -4, '42 24 t 138 16 f 140 16 c 95 18 t 28 14 c 142 4 t', 'bones', 'dig', 'sitrus']] },
  ruins: { name: 'ANCIENT RUINS', items: ['shard', 'relic'], areas: [
    ['ruins1', 'FORGOTTEN GARDEN', [20, 26], -5, '96 24 c 63 20 f 104 22 t 92 20 c 122 8 f', 'statue', 'flora', 'oran'],
    ['ruins2', 'OLD SANCTUARY', [25, 33], -6, '92 22 c 104 20 t 63 18 f 96 18 c 106 9 t 107 9 t', 'altar', 'force', 'pecha'],
    ['ruins3', 'HIDDEN CHAMBER', [32, 40], -7, '93 20 t 97 20 c 122 16 f 64 14 c 106 12 t 107 12 t', 'clock', 'sense', 'sitrus']] },
  mountain: { name: 'MOUNTAIN', items: ['snowberry', 'crystal'], areas: [
    ['mountain1', 'FOOTHILLS', [25, 31], -8, '21 26 t 66 24 c 84 20 f 111 18 t 22 8 t', 'cairn', 'dig', 'oran'],
    ['mountain2', 'SNOWY PASS', [30, 38], 1, '86 26 f 66 20 c 124 18 c 84 18 f 67 10 t 143 6 f', 'cabin', 'force', 'pecha'],
    ['mountain3', 'FROZEN SUMMIT', [37, 45], 3, '124 26 c 86 22 f 87 16 t 143 12 f 112 12 t', 'plume:#7cc8f0', 'sense', 'sitrus']] },
  volcanic: { name: 'VOLCANIC HIGHLANDS', items: ['mineral', 'warm'], areas: [
    ['volcanic1', 'HOT SPRINGS', [30, 36], 5, '37 22 f 58 22 f 77 24 c 4 9 f 126 8 t', 'spring', 'water', 'oran'],
    ['volcanic2', 'ASHLANDS', [35, 43], 7, '77 24 t 58 20 c 37 18 f 126 18 t 4 10 c', 'print', 'dig', 'pecha'],
    ['volcanic3', 'VOLCANIC CRATER', [42, 50], -2, '126 26 t 78 18 c 5 16 t 59 10 t 38 10 c', 'plume:#f0803c', 'force', 'sitrus']] },
  lab: { name: 'RESEARCH FACILITY', items: ['part', 'chip'], areas: [
    ['lab1', 'EXTERIOR GROUNDS', [35, 40], 4, '81 26 c 88 22 t 100 24 t 109 20 c 82 8 c', 'dish', 'spark', 'oran'],
    ['lab2', 'RESEARCH WING', [38, 45], 6, '81 20 c 100 20 t 125 16 t 110 16 c 132 8 f 137 10 f', 'plume:#f2d13c', 'spark', 'pecha'],
    ['lab3', 'RESTRICTED CHAMBER', [43, 50], 8, '125 22 t 137 14 f 132 14 f 89 20 t 101 18 t 82 12 c', 'tube', 'sense', 'sitrus']] },
  safari: { name: 'SAFARI ZONE', items: ['feather', 'photo'], areas: [
    ['safari1', 'OPEN GRASSLANDS', [15, 23], 2, '128 22 c 84 24 f 111 20 c 115 14 f 83 14 f 113 6 f', 'tower', 'sense', 'oran'],
    ['safari2', 'WATERING HOLE', [22, 31], -5, '115 18 f 128 20 c 83 18 f 123 10 c 127 10 c 134 4 f', 'print', 'water', 'pecha'],
    ['safari3', 'QUIET SANCTUARY', [30, 40], -7, '113 18 f 123 16 f 127 16 c 40 10 f 36 8 f 148 4 f', 'arch', 'flora', 'sitrus']] },
};
export const REGION_IDS = Object.keys(REGIONS);
// the way from region to region; inside one they go 1-2-3
const LINKS = [['entrance', 'meadow1'], ['trail', 'wetlands1'], ['meadow1', 'coast1'], ['meadow2', 'safari1'], ['coast1', 'ruins1'], ['wetlands1', 'caverns1'], ['caverns1', 'mountain1'], ['mountain1', 'volcanic1'], ['volcanic1', 'lab1']];
export const ROADS = LINKS.map((l) => l.map((id) => REGION_IDS.find((r) => REGIONS[r].areas.some((a) => a[0] === id))));
// the forest's three areas stay as they are; they get these
const FOREST = {
  entrance: { path: { to: 'meadow1', x: 84, y: 284 }, bush: [250, 218], treasure: [180, 262], mark: [150, 128] },
  trail: { path: { to: 'wetlands1', x: 384, y: 296 }, bush: [262, 214], treasure: [264, 334], mark: [204, 132] },
  deep: { bush: [160, 196], treasure: [290, 322], mark: [300, 140] },
};

// what the regions give. sell: coins. They are drawn in regionart.js
const FINDS = {
  herb: ['HERB', 6], mushroom: ['BIG MUSHROOM', 16], flower: ['MEADOW FLOWER', 6], honey: ['HONEY', 16], shell: ['SHELL', 7], pearl: ['PEARL', 22], lily: ['WATER LILY', 8], root: ['MARSH ROOT', 16],
  stone: ['SHINING STONE', 11], fossil: ['FOSSIL PIECE', 24], shard: ['PAINTED SHARD', 12], relic: ['OLD RELIC', 26], snowberry: ['SNOW BERRY', 12], crystal: ['ICE CRYSTAL', 26], mineral: ['MINERAL', 13], warm: ['WARM STONE', 27],
  part: ['OLD PART', 14], chip: ['STRANGE CHIP', 30], feather: ['BRIGHT FEATHER', 11], photo: ['WILDLIFE PHOTO', 24],
};
export const FIND_IDS = Object.keys(FINDS);

// ---- abilities: one for each Pokemon, by its first type. A few for everybody; never needed, only a bonus
export const SKILLS = { water: 'SWIMMING', dig: 'DIGGING', flora: 'PLANT NOSE', force: 'STRENGTH', spark: 'SPARKS', sense: 'KEEN SENSES' };
const BY_TYPE = { water: 'water', ice: 'water', ground: 'dig', rock: 'dig', grass: 'flora', bug: 'flora', fairy: 'flora', fighting: 'force', fire: 'force', dragon: 'force', electric: 'spark', steel: 'spark', psychic: 'sense', ghost: 'sense', normal: 'sense', poison: 'dig' };
export const skillOf = (dex) => (SPECIES_TYPES[dex] ? BY_TYPE[SPECIES_TYPES[dex][0]] : '');

const BEHAVE = { f: 'friendly', c: 'curious', t: 'territorial' };
function wildFrom(s, [lo, hi]) {
  const w = s.split(' ').filter(Boolean), out = [];
  for (let i = 0; i < w.length; i += 3) out.push({ dex: +w[i], min: lo, max: hi, weight: +w[i + 1], behavior: BEHAVE[w[i + 2]], visible: true, hidden: SPECIES_TYPES[+w[i]][0] !== 'flying' && +w[i + 1] < 25 });
  return out;
}
// the skills of a treasure spot fit its place, not a rule: any companion can also wait and find the same things elsewhere
export const regionOf = (area) => (AREAS[area] ? AREAS[area].dest : '');
export const landmark = (area) => (AREAS[area] && AREAS[area].marks ? AREAS[area].marks[0] : null);

let open = false;
export const regionsOpen = () => open;
export function openRegions() {
  if (open) return;
  open = true;
  for (const [id, [name, sell]] of Object.entries(FINDS)) { ITEMS[id] = { name, category: 'find', use: [], effect: {}, desc: ['Found on an expedition.', ''], drawn: true }; ITEM_IDS.push(id); RULES.economy.sell[id] = sell; }
  ITEMS.candy = { name: 'RARE CANDY', category: 'candy', use: ['home'], effect: { level: 1 }, desc: ['One level up.', 'No training points.'], drawn: true };
  ITEMS.share = { name: 'XP SHARE', category: 'key', use: ['home'], effect: {}, desc: ['The whole team learns', 'from what one does.'], drawn: true };
  ITEM_IDS.push('candy', 'share');
  for (const rid of REGION_IDS) {
    const R = REGIONS[rid], [common, rare] = R.items;
    DESTINATIONS[rid] = { name: R.name, areas: R.areas.map((a) => a[0]) };
    R.areas.forEach(([id, name, levels, n, wild, kind, skill, berry], i) => {
      const mark = (xy) => [{ id: `${id}!`, kind, x: xy[0], y: xy[1] }], spot = (xy) => ({ id: `${id}*`, x: xy[0], y: xy[1], item: rare, skill });
      if (rid === 'forest') {
        const A = AREAS[id], F = FOREST[id];
        if (F.path) A.paths.push(F.path);
        A.bushes.push({ id: `${id}+`, x: F.bush[0], y: F.bush[1], item: common }, spot(F.treasure)); A.marks = mark(F.mark);
        A.wild.push(...wildFrom(wild, A.levels)); A.finds.push({ item: common, weight: 25 });
        return;
      }
      const L = LAYOUTS[Math.abs(n) - 1], m = ([x, y, ...z]) => [n < 0 ? 466 - x : x, y, ...z], b = L.b.map(m), p = L.p.map(m);
      const to = [...(i ? [R.areas[i - 1][0]] : []), ...(i < 2 ? [R.areas[i + 1][0]] : []), ...LINKS.filter((l) => l.includes(id)).map((l) => l[l[0] === id ? 1 : 0])];
      AREAS[id] = {
        name, dest: rid, levels, top: 104, bottom: 378, spawn: m(L.spawn), obstacles: L.ob.map(m), grass: L.g.map(m),
        bushes: [{ id: `${id}a`, x: b[0][0], y: b[0][1], item: berry }, { id: `${id}b`, x: b[1][0], y: b[1][1], item: common }, { id: `${id}c`, x: b[2][0], y: b[2][1], item: i === 2 ? rare : common }, spot(m(L.t))],
        paths: to.map((t, k) => ({ to: t, x: p[k][0], y: p[k][1] })), marks: mark(m(L.m)), wild: wildFrom(wild, levels),
        finds: [{ item: common, weight: 40 }, { item: 'oran', weight: 25 }, { item: 'pecha', weight: 20 }, { item: 'sitrus', weight: 15 }],
      };
      AREA_IDS.push(id);
    });
  }
}
