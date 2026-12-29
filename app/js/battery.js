// The battery of the device (DESIGN.md §13; the user's choice, 2026-12-28): small at the top of the menu, and larger on
// the home screen while it is nearly empty. Only the device's firmware knows about a battery and tells it here;
// in a browser nobody does, so nothing is ever drawn.
import { fillRound } from './gfx.js';
import { UI } from './data.js';
import { sign, GOOD, BAD, FAIR } from './signs.js';
import { RULES } from './rules.js';

export const battery = { pct: -1, plugged: false };  // -1: there is none
globalThis.__battery = (pct, plugged) => { battery.pct = pct >= 0 ? Math.min(100, Math.round(pct)) : -1; battery.plugged = !!plugged; };
export const batteryLow = () => battery.pct >= 0 && battery.pct < RULES.battery.low && !battery.plugged;

export function drawBattery(x, y, w) {
  if (battery.pct < 0) return;
  const { pct, plugged } = battery, h = w * 0.5, o = Math.max(2, w * 0.06), i = o + 2, c = plugged ? GOOD : pct < RULES.battery.low ? BAD : pct < RULES.battery.half ? FAIR : GOOD;
  fillRound(x + w / 2 + 1, y - h * 0.2, w * 0.09, h * 0.4, 2, '#fff'); fillRound(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, h * 0.28 + 2, '#fff');
  fillRound(x + w / 2, y - h * 0.16, w * 0.07, h * 0.32, 2, UI.UI_INK); fillRound(x - w / 2, y - h / 2, w, h, h * 0.28, UI.UI_INK); fillRound(x - w / 2 + o, y - h / 2 + o, w - o * 2, h - o * 2, h * 0.18, '#fff');
  fillRound(x - w / 2 + i, y - h / 2 + i, Math.max(h * 0.25, ((w - i * 2) * pct) / 100), h - i * 2, h * 0.12, c);
  if (plugged) { sign('bolt', x, y, h * 0.62, UI.UI_INK, true); sign('bolt', x, y, h * 0.48, '#ffd84a', true); }
}
