// The care buttons around a pet must always fit the round screen (DESIGN.md §5f).
import test from 'node:test';
import assert from 'node:assert/strict';
import { careLayout, BTN_R, TAG_H, ROW_R, ROW_SPOTS, ROW_MENU, ROW_PASTURE, rowFloor } from '../js/radial.js';

const C = 233, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
test('care buttons fit the round screen, never overlap and leave room for the clock', () => {
  for (const bottom of [466, 364]) for (const [w, h] of [[50, 50], [80, 75], [110, 120], [160, 130]]) for (const tagW of [80, 190, 250]) {
    for (let x = 48; x <= 418; x += 10) for (let y = 48; y <= 418; y += 10) {
      if (dist([x, y], [C, C]) > 185) continue;  // where pets can stand
      const at = `${x},${y} ${w}x${h} tag ${tagW} bottom ${bottom}`, { spots, tag } = careLayout(x, y, w, h, tagW, bottom);
      for (const s of spots) {
        assert.ok(dist(s, [C, C]) + BTN_R <= C, `cut off: ${at}`);
        assert.ok(s[1] + BTN_R <= bottom, `over the bottom button: ${at}`);
        assert.ok(s[1] - BTN_R >= tag[1] + TAG_H, `under the name: ${at}`);
      }
      for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(dist(spots[i], spots[j]) >= 2 * BTN_R + 10, `too close: ${at}`);
      assert.ok(tag[1] >= 74 && dist([tag[0] - tagW / 2, tag[1]], [C, C]) <= C && dist([tag[0] + tagW / 2, tag[1]], [C, C]) <= C, `name cut off: ${at}`);
    }
  }
});
test('in the open the buttons are centered on the pet', () => {
  const { spots } = careLayout(233, 290, 80, 80, 120);
  assert.equal((spots[0][0] + spots[1][0]) / 2, 233);
  assert.equal((spots[0][1] + spots[2][1]) / 2, 250);
});
test('along the bottom: on the round screen, nothing touches, and the pet stands clear of them', () => {
  const all = [...ROW_SPOTS.map(([x, y]) => ({ x, y, r: ROW_R })), ROW_MENU, ROW_PASTURE];
  for (const [i, a] of all.entries()) {
    assert.ok(Math.hypot(a.x - 233, a.y - 233) + a.r <= 233, `cut off: ${i}`);
    for (const b of all.slice(0, i)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r + 14, `too close: ${i}`);
  }
  for (let x = 40; x <= 426; x += 6) { const y = rowFloor(x, 25); for (const b of all.slice(0, 5)) for (const q of [x - 25, x, x + 25]) assert.ok(y > 460 || Math.hypot(q - b.x, y - b.y) >= b.r, `${x}`); }
});
