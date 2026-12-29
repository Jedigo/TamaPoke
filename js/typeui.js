// How types look: a color, a small pixel icon and a chip with the name (DESIGN.md §5i).
import { TYPES } from './types.js';
import { effectKind } from './battle.js';
import { UI } from './data.js';
import { g, fillRound, strokeRound, fillCircle, text, textW, ctext } from './gfx.js';

export const TYPE_COL = {
  normal: '#8f8f78', fighting: '#b8382c', flying: '#7d8fdc', poison: '#9a4aa0', ground: '#b9913f', rock: '#9c8a3a', bug: '#83991f', ghost: '#65518f', steel: '#7f8ea3',
  fire: '#e5702a', water: '#4a86dd', grass: '#4f9f3c', electric: '#cf9a09', psychic: '#e24f7d', ice: '#45a9b0', dragon: '#5b3ee0', dark: '#5c493c', fairy: '#d8689f',
};
const ICON = {  // 8x8 each
  normal: '..####...#....#.#......##......##......##......#.#....#...####..', fighting: '.#.#.#...######.########################.######...####....####..',
  flying: '......##....####..#####.#######..######...####....###.....#.....', poison: '..####...######.##.##.####.##.##.######...####....#..#...#.##.#.',
  ground: '...........##......###....#####..######.########........########', rock: '...###....#####..#######.###############.#######..#####.........',
  bug: '.#....#...#..#....####..#.####.#.######.#.####.#.######.#..##..#', ghost: '..####...######.##.##.####.##.########################.#.##.#.#.',
  steel: '...##....######..##..##.##....####....##.##..##..######....##...', fire: '...#.......##.....###....####.#.#######.###.###.##...##..####...',
  water: '...##......##.....####...######.########.#######.######...####..', grass: '......##...#####..######.###.##.###.###.##.####.#.####..#.......',
  electric: '....###....###....###....######....###....###.....##......#.....', psychic: '..####...#....#.#..##..##.#..#.##.#..#.##..#...#.#......#.####..',
  ice: '...##....#.##.#...####..########..####...#.##.#....##...........', dragon: '#.....#.##...##..#####..#.#.#.#..#####...#####....###......#....',
  dark: '...####...###....###.....###.....###.....###......###......####.', fairy: '...##......##....######.########..####...######..##..##..#....#.',
};
export function typeIcon(type, x, y, r) {  // centered
  fillCircle(x, y, r, TYPE_COL[type]);
  const s = (r * 1.3) / 8, o = -4 * s;
  g.fillStyle = '#fff';
  for (let i = 0; i < 64; i++) if (ICON[type][i] === '#') g.fillRect(x + o + (i % 8) * s, y + o + (i >> 3) * s, s + 0.2, s + 0.2);
}
export const CHIP_W = 78;
export function typeChip(type, x, y, w = CHIP_W, h = 19) {  // top left corner
  fillRound(x, y, w, h, h / 2, TYPE_COL[type]);
  typeIcon(type, x + h / 2, y + h / 2, h / 2 - 1);
  const s = type.toUpperCase(), n = Math.min(1.25, (1.25 * (w - h - 7)) / textW(s, 1.25));
  text(s, x + h + 1 + (w - h - 6 - textW(s, n)) / 2, y + h / 2 - 4.2 * n, n, '#fff');
}
export const EFFECT = {
  super: { label: 'SUPER', col: '#2f9e44', sign: '+' }, neutral: { label: 'NEUTRAL', col: '#6c6a72', sign: '=' },
  weak: { label: 'WEAK', col: '#d9480f', sign: '-' }, immune: { label: 'RESISTED', col: '#a51111', sign: '--' },
};
// what a defending type is weak to, resists, and (normally) is immune to
export function defends(type) {
  const by = (k) => TYPES.filter((t) => effectKind(t, type) === k);
  return { weak: by('super'), resists: by('weak'), strong: by('immune') };
}
// rows of chips under a heading; returns the next free y
export function chipRows(label, types, y, col, perRow = 4) {
  ctext(label, y, 1.3, col); y += 15;
  if (!types.length) { ctext('nothing', y + 2, 1.3, '#6c6a72'); return y + 20; }
  for (let i = 0; i < types.length; i += perRow) {
    const row = types.slice(i, i + perRow), x0 = 233 - (row.length * (CHIP_W + 4) - 4) / 2;
    row.forEach((t, k) => typeChip(t, x0 + k * (CHIP_W + 4), y)); y += 22;
  }
  return y + 3;
}
export function button(b, label, col, n = 1.8, ink = '#fff') {
  fillRound(b.x, b.y + 2, b.w, b.h, 13, 'rgba(0,0,0,0.2)');
  fillRound(b.x, b.y, b.w, b.h, 13, col);
  ctext(label, b.y + b.h / 2 - 4.25 * n, n, ink, b.x + b.w / 2);
}
export const outline = (b, col = UI.UI_INK, lw = 3) => strokeRound(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 14, col, lw);
