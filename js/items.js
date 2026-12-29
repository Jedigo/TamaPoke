// Items and the shared bag (DESIGN.md §7c). The bag belongs to the player, not to a pet:
// one plain object {itemId: quantity} in the save. Pure functions: no drawing, no storage.
//
// An item: name, description, icon (a 12x12 pixel map, the stand-in for its picture, itemicon.js), category, the
// contexts it can be used in, and what it does. More items, categories or contexts (shops,
// stones, TMs, equipment) only need data here plus the code for their effect.
//
// contexts: 'trip' = during an expedition, outside a fight; 'encounter' = offered to a wild
// Pokemon from the encounter screen. Habitat food (the care buttons, the feeder) is not an
// item and never comes from the bag.
export const ITEMS = {
  oran: {
    name: 'ORAN BERRY', category: 'healing', use: ['trip'], effect: { heal: 0.2 },
    desc: ['Restores 20% of HP', 'during an expedition.'],
    icon: ['....gg......', '.....gG.....', '...kkkGk....', '..kbbbbBk...', '.kbwbbbbBk..', '.kbbbbbbBk..', '.kbbbbbBBk..', '.kBbbbBBNk..', '..kBBBBNk...', '...kkNNk....', '.....kk.....', '............'],
  },
  sitrus: {
    name: 'SITRUS BERRY', category: 'healing', use: ['trip'], effect: { heal: 0.4 },
    desc: ['Restores 40% of HP', 'during an expedition.'],
    icon: ['.....gg.....', '....gGk.....', '...kkkkk....', '..kyyyyYk...', '.kywyyyyYk..', '.kyyyyyfYk..', '.kyyfyyyYk..', '.kyyyyyYYk..', '.kYyyyYYYk..', '..kYYYYYk...', '...kkkkk....', '............'],
  },
  pecha: {
    name: 'PECHA BERRY', category: 'friendship', use: ['encounter'], effect: { friendship: 1 },
    desc: ['A sweet gift for a wild', 'Pokemon that is friendly.'],
    icon: ['.....gk.....', '....gGk.....', '..kkk.kkk...', '.kpppkpppk..', '.kpwpppppPk.', '.kpppppppPk.', '.kppppppPPk.', '..kppppPPk..', '...kpPPPk...', '....kPPk....', '.....kk.....', '............'],
  },
};
export const ITEM_IDS = Object.keys(ITEMS);
const whole = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export const count = (bag, id) => whole(bag[id]);
// what is in the bag, in the order of the list above: [{id, n, ...item}]
export const contents = (bag) => ITEM_IDS.filter((id) => count(bag, id) > 0).map((id) => ({ id, n: count(bag, id), ...ITEMS[id] }));
export const canUse = (id, context) => !!ITEMS[id] && ITEMS[id].use.includes(context);

// Puts n of an item in the bag; returns how many were added (0 for an unknown item).
export function addItem(bag, id, n = 1) {
  if (!ITEMS[id]) return 0;
  n = whole(n);
  bag[id] = count(bag, id) + n;
  return n;
}
// Takes n out, all or nothing: false (and nothing changes) if there aren't enough. A
// quantity can never go below zero.
export function takeItem(bag, id, n = 1) {
  n = whole(n);
  if (!ITEMS[id] || n < 1 || count(bag, id) < n) return false;
  bag[id] = count(bag, id) - n;
  if (!bag[id]) delete bag[id];
  return true;
}
// a bag read from a save: whole numbers, nothing negative. Items this version doesn't know
// (a save from a newer one) stay in it untouched.
export function cleanBag(o) {
  const bag = {};
  for (const [id, v] of Object.entries(o && typeof o === 'object' ? o : {})) if (whole(v)) bag[id] = whole(v);
  return bag;
}
