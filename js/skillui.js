// The abilities and landmarks in pictures (DESIGN.md §19g, h): what a Pokemon can open, who can open a treasure, what was found.
import { g, W, CX, fillRound, strokeRound, fillCircle, ctext } from './gfx.js';
import { UI } from './data.js';
import { sign, GOOD } from './signs.js';
import { popup, tile, title as bigTitle, big, CREAM } from './bigui.js';
import { drawSkill, drawMark, drawFind, drawSpot, drawRegion, markIn } from './regionart.js';
import { REGIONS, REGION_IDS, SKILLS, regionOf } from './regions.js';
import { ITEMS } from './items.js';
import { art } from './icons.js';
import { AREAS, AREA_IDS } from './areas.js';

export const LOOK_OK = { x: CX - 75, y: 316, w: 150, h: 66 };
export const FOUND_MS = 900;  // until a landmark is in its place
export const skillBadge = (k, x, y, r) => drawSkill(g, k, x, y, r);
const treasure = (k, x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); drawSpot(g, { x: 0, y: 0, skill: k }, true, true, 0, false, true); g.restore(); };

// a tap on the badge of the stat card: the Pokemon, its sign, what it opens, and where (known regions in colour)
export function drawAbility(o) {
  popup(62, 330); o.face(CX - 108, 82, 1.9); drawSkill(g, o.skill, CX + 66, 120, 36); bigTitle(SKILLS[o.skill], 176, 2.7);
  treasure(o.skill, CX - 88, 276, 1.45); sign('next', CX - 24, 256, 16, '#8b8794'); const f = [...new Set(AREA_IDS.flatMap((id) => AREAS[id].bushes.filter((b) => b.skill === o.skill).map((b) => b.item)))].slice(0, 3);
  f.forEach((id, i) => drawFind(g, id, CX + 24 + i * 46, 256, 20));
  big(LOOK_OK, 'back', 'BACK', CREAM, UI.UI_INK, 2.2);
}
// a treasure this companion can't open: the sign, and whose it is. own: faces of the player's own, others: examples
export function drawLocked(o) {
  popup(62, 330); treasure(o.skill, CX - 62, 146, 1.5); drawSkill(g, o.skill, CX + 62, 118, 36);
  bigTitle(o.own.length ? 'TAKE ONE OF THESE' : 'FIND ONE OF THESE', 172, 2.2); const l = (o.own.length ? o.own : o.others).slice(0, 3);
  l.forEach((q, i) => { const x = CX + (i - (l.length - 1) / 2) * 98; tile({ x: x - 44, y: 206, w: 88, h: 96 }, o.own.length ? GOOD : UI.UI_TRACK, 3); q(x - 34, 213, 1.7); skillBadge(o.skill, x + 28, 286, 12); });
  big(LOOK_OK, 'back', 'OK', CREAM, UI.UI_INK, 2.2);
}
const paper = () => { fillRound(CX - 152, 158, 304, 146, 16, '#a5583a'); fillRound(CX - 143, 164, 286, 134, 9, '#fffdf4'); for (let i = 0; i < 5; i++) { fillCircle(CX - 120 + i * 60, 160, 5, '#7a3c26'); fillRound(CX - 122.5 + i * 60, 148, 5, 18, 2.5, '#d9d2c4'); } };
// a landmark seen for the first time goes into the journal: k 0..1 how far it has flown
export function drawFound(o, k) {
  const rid = regionOf(o.area), areas = REGIONS[rid].areas.map((a) => a[0]), i = areas.indexOf(o.area), e = 1 - (1 - k) ** 3, at = (j) => CX + (j - 1) * 92, y = 236;
  popup(62, 330); drawRegion(g, rid, CX, 96, 25); bigTitle(AREAS[o.area].name, 128, 2.3);
  paper();
  areas.forEach((id, j) => { const x = at(j); fillRound(x - 40, y - 42, 80, 84, 12, o.marks.includes(id) || id === o.area ? '#e4f3dc' : '#eee4cc'); strokeRound(x - 40, y - 42, 80, 84, 12, o.marks.includes(id) && id !== o.area ? GOOD : '#cfc4ac', 2.5); if (o.marks.includes(id) && id !== o.area) drawMark(g, markIn(id), x, y + 2, 32); else if (id !== o.area) ctext('?', y - 17, 4, '#b9ab8c', x); });
  const s = 32 + 40 * (1 - e); drawMark(g, markIn(o.area), CX + (at(i) - CX) * e, 176 + (y + 2 - 176) * e, s); if (k >= 1) { fillCircle(at(i) + 34, y - 36, 14, '#fff'); sign('check', at(i) + 34, y - 36, 11, GOOD); }
  const n = areas.filter((id) => o.marks.includes(id) || id === o.area).length; fillRound(CX - 74, 345, 148, 40, 20, '#f1e8d4'); for (let j = 0; j < 3; j++) fillCircle(CX - 48 + j * 22, 365, 8, j < n ? GOOD : '#cfc4ac'); sign('next', CX + 16, 365, 9, '#8b8794'); drawFind(g, 'candy', CX + 46, 365, 18);
}
// the first of a thing of the region, in the same way. has: what is in the journal (with this one)
export function drawFirst(o, k) {
  const rid = REGION_IDS.find((r) => REGIONS[r].items.includes(o.item)), items = REGIONS[rid].items, i = items.indexOf(o.item), e = 1 - (1 - k) ** 3, y = 232, at = (j) => CX + (j - (items.length - 1) / 2) * 128;
  popup(62, 330); drawRegion(g, rid, CX, 96, 25); bigTitle(ITEMS[o.item].name, 128, 2.3); paper();
  items.forEach((id, j) => { const x = at(j), has = !!o.has[id]; fillRound(x - 54, y - 50, 108, 100, 12, has ? '#e4f3dc' : '#eee4cc'); strokeRound(x - 54, y - 50, 108, 100, 12, has && j !== i ? GOOD : '#cfc4ac', 2.5); if (j === i) return; if (has) drawFind(g, id, x, y + 2, 34); else ctext('?', y - 20, 4.6, '#b9ab8c', x); });
  drawFind(g, o.item, CX + (at(i) - CX) * e, 180 + (y + 2 - 180) * e, 62 - 26 * e); if (k >= 1) { fillCircle(at(i) + 46, y - 42, 14, '#fff'); sign('check', at(i) + 46, y - 42, 11, GOOD); }
  fillRound(CX - 74, 345, 148, 40, 20, '#f1e8d4'); items.forEach((id, j) => fillCircle(CX - 42 + j * 24, 365, 8, j < items.filter((q) => o.has[q]).length ? GOOD : '#cfc4ac')); sign('next', CX + 14, 365, 9, '#8b8794'); art('sign_coin', CX + 46, 365, 32);
}
