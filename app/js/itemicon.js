// The picture of a bag item: its art, or its small pixel map (items.js) as the stand-in.
import { drawIcon } from './gfx.js';
import { ITEMS } from './items.js';
import { art } from './icons.js';

// (x, y): the top left corner of a box of 12 x s
export function itemIcon(id, x, y, s) { if (!art(`berry_${id}`, x + 6 * s, y + 6 * s, 13 * s)) drawIcon(ITEMS[id].icon, x, y, s); }
