// How the two in a fight are moved about by the game, on top of their animations: the run at
// the other one, the flinch, the step aside. In px on the 466 px screen. main.js draws with
// it and the Animation Studio shows the same, so an assignment looks alike in both.
export const TIMING = { basic: { start: 0, hit: 300, end: 1100 }, charged: { start: 480, hit: 900, end: 1750 } };
export const TOWARD = [[1, -0.85], [-1, 0.85]];  // mine -> up-right, the opponent -> down-left
export const CONTACT = new Set(['impact', 'claw', 'dash', 'stab', 'bite', 'punch', 'dive']);  // the pet itself runs in
// go: ms since the attack left · contact: the Pokemon itself runs in
export function lunge(kind, go, contact) {
  const run = TIMING[kind].hit - TIMING[kind].start;
  return go > 0 && go < run ? Math.sin((go / run) * Math.PI) * (contact ? (kind === 'charged' ? 74 : 46) : 8) : 0;
}
export const flinch = (k) => Math.sin(k * 0.08) * (k < 350 ? 6 : 0);              // k: ms since the hit
export const sidestep = (k) => Math.sin(Math.min(1, k / 300) * Math.PI);          // 0..1, times 14-18 px
