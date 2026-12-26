// The drawn pictures of the icon and cafe pack (DESIGN.md §13): drinks, needs, berries, signs, apps.
// They come as sheets in several sizes (icons/<px>.png, made by tools/icon_sheets.py); the one that
// fits the screen is drawn, smoothed. Until it is there, or if it can't be loaded, art() says false
// and the caller draws its simple stand-in.
import { g, W } from './gfx.js';

export const NAMES = ('drink_espresso drink_latte drink_cappuccino drink_mocha drink_coldbrew drink_pecha '
  + 'need_food need_bath need_sleep need_play need_evolve berry_oran berry_sitrus berry_pecha berry_green candy '
  + 'sign_heart sign_energy sign_star sign_coin sign_yes sign_no sign_back '
  + 'app_explore app_cafe app_pasture app_battle app_mart app_bag app_nest app_pokedex app_items app_train app_stats app_toy app_scenes app_settings').split(' ');
export const SHEETS = [32, 64, 144, 256], DRINKS = 6, COLS = 8;  // the biggest has only the drinks
const MARGIN = 464 / 448;  // a cell is a little bigger than the art in it
const at = new Map(NAMES.map((n, i) => [n, i])), sheets = new Map();
if (typeof Image !== 'undefined') for (const k of SHEETS) {
  const img = new Image(); img.onload = () => { sheets.set(k, img); }; img.src = `icons/${k}.png`;
}
// which of the loaded sheets for a cell of `px` real px: the smallest that is big enough
export function pickSheet(px, i, loaded) {
  const l = SHEETS.filter((k) => loaded.has(k) && (k < 256 || i < DRINKS));
  return l.find((k) => k >= px * 0.9) ?? l[l.length - 1];
}
// (x, y): its middle; d: how big (the longer side). True if it was drawn
export function art(name, x, y, d, turn = 0) {
  const i = at.get(name); if (i === undefined || !sheets.size) return false;
  const D = d * MARGIN, k = pickSheet((D * (g.canvas?.width || W)) / W, i, sheets); if (!k) return false;
  const smooth = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true;
  if (turn) { g.save(); g.translate(x, y); g.rotate(turn); x = y = 0; }
  g.drawImage(sheets.get(k), (i % COLS) * k, Math.floor(i / COLS) * k, k, k, x - D / 2, y - D / 2, D, D);
  if (turn) g.restore();
  g.imageSmoothingEnabled = smooth;
  return true;
}
export const artReady = () => sheets.size > 0;
// a drink standing on (x, y); s: 1 = about 30 px high. Each has its own height, and its saucer isn't in the middle of the picture
const FOOT = { espresso: [247, 410], latte: [236, 451], cappuccino: [230, 454], mocha: [235, 459], coldbrew: [256, 475], pecha: [236, 463] };
export function drinkArt(id, x, y, s) {
  const [fx, fy] = FOOT[id], k = (30 * s) / 400;
  return art(`drink_${id}`, x + (256 - fx) * k, y + 2 * s + (256 - fy) * k, 448 * k);
}
