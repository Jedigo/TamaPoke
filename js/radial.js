// Where the care buttons go around a tapped pet (DESIGN.md §5f). Pure geometry on the
// round screen: no drawing, so it can be tested and ported to the firmware.
const C = 233;          // center (and radius) of the 466 px screen
export const BTN_R = 38;  // was 24: too small for small fingers on the 1.75 inch screen (2026-12-27)
const REACH = C - BTN_R - 4;  // how far from the center a button may be
const TOP = 74;         // the clock and the streak live above this
export const TAG_H = 24;

// The new way (the user, 2026-12-29, RULES.careRow): always at the same places along the bottom, two on each side of the
// menu button, so nothing covers the pet. Food, play, sleep, bath; the pasture is up at the right, the name on top.
export const ROW_R = 33, ROW_TAG_Y = 36, ROW_MENU = { x: C, y: 408, r: 30 }, ROW_PASTURE = { x: 352, y: 96, r: 28 };
export const ROW_SPOTS = [150, 120, 60, 30].map((d) => [C + 184 * Math.cos(d * Math.PI / 180), C + 184 * Math.sin(d * Math.PI / 180)]);
// how low the feet of a pet at x may be (half: half its width) without standing behind one of them
export function rowFloor(x, half) {
  let y = 2 * C;
  for (const [bx, by, r] of [...ROW_SPOTS.map(([u, v]) => [u, v, ROW_R]), [ROW_MENU.x, ROW_MENU.y, ROW_MENU.r]]) {
    const d = Math.max(0, Math.abs(x - bx) - half), R = r + 6; if (d < R) y = Math.min(y, by - Math.sqrt(R * R - d * d));
  }
  return y;
}

// (x, y): the pet's feet; w, h: its sprite; tagW: width of the name tag;
// bottom: lowest place a button may reach. The four spots are top left, top right,
// bottom left, bottom right. Near an edge the group slides toward the middle, and its
// rows open up so the pet stays visible between them.
export function careLayout(x, y, w, h, tagW, bottom = 2 * C) {
  const dx = Math.max(66, Math.min(98, w / 2 + 32)), dy0 = Math.max(44, Math.min(52, h / 2 - 2));
  const px = x, py = y - h / 2;
  let cx = px, cy = py, dy, tagY;
  const inside = (u, v, r) => (u - C) ** 2 + (v - C) ** 2 <= r * r;
  const place = () => {
    dy = dy0 + Math.min(18, Math.abs(cx - px) * 0.4);
    tagY = cy - Math.max(dy + BTN_R, h / 2) - TAG_H - 6;
  };
  const sideFits = () => [-1, 1].every((s) => inside(cx + s * dx, cy - dy, REACH) && inside(cx + s * dx, cy + dy, REACH) &&
    inside(cx + (s * tagW) / 2, tagY, C - 4));
  place();
  for (let i = 0; i < 300; i++) {
    const high = tagY < TOP, low = cy + dy + BTN_R > bottom;
    if (!high && !low && sideFits()) break;
    if (high) cy += 2;
    else if (low) cy -= 2;
    else {
      const d = Math.hypot(C - cx, C - cy) || 1;
      cx += (2 * (C - cx)) / d; cy += (2 * (C - cy)) / d;
    }
    place();
  }
  return { spots: [[cx - dx, cy - dy], [cx + dx, cy - dy], [cx - dx, cy + dy], [cx + dx, cy + dy]], tag: [cx, tagY] };
}
