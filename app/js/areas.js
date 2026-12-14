// The places of an expedition (DESIGN.md §7d). Only data: what an area is called, where
// things are, who lives there and what grows there. The logic is in explore.js, the
// scenery is drawn by areaart.js under the same ids. A new destination, a branch or a
// hidden place is one more entry here.
//
// Everything is on the 466 px round screen, like the habitat's scenes.
//   levels     wild levels of the area: fixed, never scaled to the player's pet
//   spawn      where the companion arrives when an expedition starts here
//   obstacles  [x, y, r] circles nobody walks through
//   bushes     visible resources: {id, x, y, item}
//   grass      spots where something hidden may rustle
//   paths      ways to other areas: {to, x, y, stand?}; found by exploring, then kept for good
//   wild       who may be met: {dex, min, max, weight, behavior, visible, hidden}
//              behavior: friendly | curious | territorial; visible/hidden: how it can turn up
//   finds      what a hidden find holds: {item, weight}
export const START_AREA = 'entrance';
export const DESTINATIONS = { forest: { name: 'FOREST', areas: ['entrance', 'trail', 'deep'] } };

export const AREAS = {
  entrance: {
    name: 'FOREST ENTRANCE', dest: 'forest', levels: [1, 5],
    top: 104, bottom: 378, spawn: [233, 352],
    obstacles: [[92, 168, 26], [386, 276, 26], [268, 272, 15], [146, 318, 15], [394, 198, 12]],
    bushes: [{ id: 'e1', x: 124, y: 244, item: 'oran' }, { id: 'e2', x: 322, y: 322, item: 'oran' }, { id: 'e3', x: 204, y: 140, item: 'pecha' }],
    grass: [[168, 196], [304, 236], [352, 214], [226, 312], [270, 146]],
    paths: [{ to: 'trail', x: 344, y: 124 }],
    wild: [
      { dex: 10, min: 1, max: 4, weight: 34, behavior: 'curious', visible: true, hidden: true },     // Caterpie
      { dex: 13, min: 1, max: 4, weight: 28, behavior: 'territorial', visible: true, hidden: true }, // Weedle
      { dex: 16, min: 2, max: 5, weight: 26, behavior: 'friendly', visible: true, hidden: false },   // Pidgey
      { dex: 19, min: 2, max: 5, weight: 12, behavior: 'curious', visible: true, hidden: true },     // Rattata
    ],
    finds: [{ item: 'oran', weight: 70 }, { item: 'pecha', weight: 30 }],
  },
  trail: {
    name: 'WOODLAND TRAIL', dest: 'forest', levels: [5, 10],
    top: 104, bottom: 378, spawn: [112, 326],
    obstacles: [[312, 300, 44], [156, 156, 26], [262, 124, 22], [214, 250, 14], [372, 132, 22]],
    bushes: [{ id: 't1', x: 100, y: 236, item: 'pecha' }, { id: 't2', x: 318, y: 196, item: 'oran' }, { id: 't3', x: 208, y: 340, item: 'pecha' }],
    grass: [[176, 220], [252, 190], [140, 286], [352, 226], [228, 150]],
    paths: [{ to: 'entrance', x: 96, y: 310 }, { to: 'deep', x: 392, y: 188 }],
    wild: [
      { dex: 43, min: 5, max: 9, weight: 30, behavior: 'friendly', visible: true, hidden: true },     // Oddish
      { dex: 46, min: 5, max: 9, weight: 28, behavior: 'curious', visible: true, hidden: true },      // Paras
      { dex: 11, min: 5, max: 7, weight: 14, behavior: 'curious', visible: true, hidden: true },      // Metapod
      { dex: 14, min: 5, max: 7, weight: 12, behavior: 'territorial', visible: true, hidden: true },  // Kakuna
      { dex: 69, min: 6, max: 10, weight: 10, behavior: 'curious', visible: true, hidden: true },     // Bellsprout
      { dex: 25, min: 6, max: 10, weight: 6, behavior: 'friendly', visible: true, hidden: true },     // Pikachu
    ],
    finds: [{ item: 'oran', weight: 50 }, { item: 'pecha', weight: 35 }, { item: 'sitrus', weight: 15 }],
  },
  deep: {
    name: 'DEEP WOODS', dest: 'forest', levels: [10, 15],
    top: 104, bottom: 378, spawn: [233, 322],
    obstacles: [[120, 150, 30], [344, 162, 30], [150, 300, 26], [330, 304, 24], [236, 216, 14]],
    bushes: [{ id: 'd1', x: 232, y: 138, item: 'sitrus' }, { id: 'd2', x: 96, y: 232, item: 'oran' }, { id: 'd3', x: 372, y: 240, item: 'oran' }],
    grass: [[196, 170], [280, 250], [202, 290], [296, 196], [170, 232]],
    paths: [{ to: 'trail', x: 233, y: 372, stand: [233, 348] }],
    wild: [
      { dex: 12, min: 10, max: 14, weight: 30, behavior: 'friendly', visible: true, hidden: false },     // Butterfree
      { dex: 15, min: 10, max: 14, weight: 28, behavior: 'territorial', visible: true, hidden: false },  // Beedrill
      { dex: 17, min: 11, max: 15, weight: 22, behavior: 'territorial', visible: true, hidden: false },  // Pidgeotto
      { dex: 48, min: 10, max: 14, weight: 16, behavior: 'curious', visible: true, hidden: true },       // Venonat
      { dex: 123, min: 13, max: 15, weight: 4, behavior: 'territorial', visible: true, hidden: true },   // Scyther
    ],
    finds: [{ item: 'oran', weight: 40 }, { item: 'sitrus', weight: 35 }, { item: 'pecha', weight: 25 }],
  },
};
export const AREA_IDS = Object.keys(AREAS);
// a path's own name: the same in both directions, so finding it once opens it both ways
export const pathId = (a, b) => [a, b].sort().join('~');
// where the companion stands to look at something: just below it, unless the thing says otherwise
export const standAt = (o) => (o.stand ? { x: o.stand[0], y: o.stand[1] } : { x: o.x, y: o.y + 24 });

// ---- the ground of an area: where one can walk. Pure geometry, like scenes.js.
const CX = 233, CY = 233, REACH = 185;
export function fieldOf(areaId) {
  const a = AREAS[areaId];
  const walkable = (x, y) => {
    if ((x - CX) ** 2 + (y - CY) ** 2 > REACH ** 2 || y < a.top || y > a.bottom) return false;
    for (const [ox, oy, r] of a.obstacles) if ((x - ox) ** 2 + (y - oy) ** 2 < (r + 12) ** 2) return false;
    return true;
  };
  const clearPath = (x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8);
    for (let i = 1; i <= n; i++) if (!walkable(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n)) return false;
    return true;
  };
  const randomSpot = (rand = Math.random) => {
    for (let i = 0; i < 200; i++) { const x = 50 + rand() * 366, y = a.top + rand() * (a.bottom - a.top); if (walkable(x, y)) return [x, y]; }
    return [...a.spawn];
  };
  return { walkable, clearPath, randomSpot };
}
