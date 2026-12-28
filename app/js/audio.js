// Square-wave chiptune SFX, same notes as the firmware's audio.cpp.
const NOTES = {
  tap: [[880, 35]],
  eat: [[660, 45], [0, 12], [660, 45]],
  play: [[784, 45], [988, 60]],
  heart: [[1047, 55], [1319, 90]],
  hatch: [[523, 80], [659, 80], [784, 110], [1047, 170]],
  evolve: [[523, 80], [659, 80], [784, 80], [1047, 90], [1319, 230]],
  evo_light: [[392, 90], [0, 60], [523, 90], [0, 60], [659, 140]],  // evolving (evolveui.js): light gathers, it rises, the roar
  evo_rise: Array.from({ length: 26 }, (_, i) => [[262, 330, 392][i % 3] * 2 ** (i / 13), Math.round(170 - i * 4.2)]),
  evo_roar: [[150, 50], [235, 45], [205, 40], [225, 45], [190, 45], [205, 50], [165, 55], [178, 60], [140, 70], [120, 90], [98, 130]],
  medal: [[784, 70], [0, 25], [784, 70], [0, 25], [1047, 200]],
  deny: [[300, 110], [200, 170]],
  bye: [[784, 150], [659, 150], [523, 280]],
  level: [[784, 70], [1047, 130]],
  // battle, by attack type (battlefx.js SOUND)
  bt_hit: [[220, 35], [150, 55]],
  bt_fire: [[330, 30], [247, 30], [370, 30], [196, 60]],
  bt_water: [[523, 30], [659, 30], [494, 30], [740, 45]],
  bt_zap: [[1480, 20], [740, 20], [1480, 20], [740, 20], [1760, 35]],
  bt_soft: [[880, 45], [1109, 45], [988, 70]],
  bt_leaf: [[698, 25], [880, 25], [587, 40]],
  bt_charge: [[262, 60], [330, 60], [392, 60], [523, 60], [659, 90]],
  // capture (joinfx.js): the ball flies, opens, lands, shakes, clicks shut; a short jingle
  cap_throw: [[523, 22], [659, 22], [784, 22], [988, 30]],
  cap_pop: [[1568, 25], [1175, 25], [1760, 45]],
  cap_land: [[196, 30], [0, 40], [165, 25]],
  cap_shake: [[330, 18], [0, 30], [294, 22]],
  cap_click: [[2093, 18], [0, 12], [1568, 30]],
  cap_jingle: [[659, 80], [784, 80], [1047, 80], [0, 30], [988, 70], [1175, 70], [1319, 220]],
};
// Soft ones for what a Pokemon shows (express.js): a rounder wave, quieter, and only for
// reactions to something that happened, never for what it shows by itself.
const SOFT = {
  ex_pos: [[988, 45], [1319, 70]],            // pleased
  ex_cur: [[740, 40], [0, 25], [932, 60]],    // curious, noticing
  ex_neg: [[494, 70], [415, 120]],            // let down
  ex_join: [[784, 70], [988, 70], [1175, 90], [0, 30], [1319, 70], [1568, 160]],  // a friend joins: no ball, softer than a capture
  bath_rub: [[620, 22], [0, 18], [700, 22]], bath_water: [[1180, 25], [980, 25], [1260, 30]],  // the sponge, the shower
  cafe_grind: [[180, 14], [0, 10], [150, 14]], cafe_drip: [[420, 18], [0, 30], [380, 16]], cafe_steam: [[1500, 12], [1700, 12]],
  cafe_step: [[784, 45], [1047, 80]], cafe_coins: [[1319, 45], [1760, 110]],
  scoop: [[520, 40], [0, 20], [880, 60]],
  gear_music: [[1047, 110], [1319, 110], [1568, 110], [1319, 110], [1175, 220]],  // the music box starts, once per listener
};

let ctx = null;
export const audio = {
  enabled: localStorage.getItem('tp.sound') !== '0',
  setEnabled(on) { this.enabled = on; localStorage.setItem('tp.sound', on ? '1' : '0'); },
  unlock() {  // browsers need a user gesture before audio can start
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  },
};

export function sfx(name) {
  if (!audio.enabled || !ctx || ctx.state !== 'running') return;
  let t = ctx.currentTime + 0.01;
  const soft = SOFT[name], vol = soft ? 0.085 : 0.06;
  for (const [f, ms] of soft || NOTES[name] || []) {
    const d = ms / 1000;
    if (f) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = soft ? 'triangle' : 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.setValueAtTime(vol, t + d - 0.005);
      g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + d);
    }
    t += d;
  }
}
