// Square-wave chiptune SFX, same notes as the firmware's audio.cpp.
const NOTES = {
  tap: [[880, 35]],
  eat: [[660, 45], [0, 12], [660, 45]],
  play: [[784, 45], [988, 60]],
  heart: [[1047, 55], [1319, 90]],
  hatch: [[523, 80], [659, 80], [784, 110], [1047, 170]],
  evolve: [[523, 80], [659, 80], [784, 80], [1047, 90], [1319, 230]],
  medal: [[784, 70], [0, 25], [784, 70], [0, 25], [1047, 200]],
  deny: [[300, 110], [200, 170]],
  bye: [[784, 150], [659, 150], [523, 280]],
  level: [[784, 70], [1047, 130]],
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
  for (const [f, ms] of NOTES[name] || []) {
    const d = ms / 1000;
    if (f) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.06, t);
      g.gain.setValueAtTime(0.06, t + d - 0.005);
      g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + d);
    }
    t += d;
  }
}
