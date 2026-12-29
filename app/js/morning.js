// The device has no clock that runs while it is off (the user, 2026-12-29): the time would stand still, and with it all
// that waits for a day or an hour: customers, berries, the free egg, signs. So turning it on after it was really off is the
// next morning, once there was enough play since the last one. A web page never comes here: its clock is always right.
// dev: { cold: it was off, clock(epoch): sets the time }, given by the device (PokeDevice.ino).
import { RULES } from './rules.js';

const KEY = 'tp.played', K = () => RULES.morning;
export function nextMorning(now) { const d = new Date(now * 1000); d.setDate(d.getDate() + 1); d.setHours(K().hour, 0, 0, 0); return Math.floor(d.getTime() / 1000); }
// minutes played since the last such morning. Nothing written yet: it is due, as nobody could have known
export const played = (store) => { const v = store.getItem(KEY), n = Number(v); return v === null || !Number.isFinite(n) ? K().playMin : Math.max(0, Math.min(K().playMin, n)); };

// before the game is loaded, so that it catches up as after any time away. True: it is a new morning
export function wakeUp(dev, store, now = Math.floor(Date.now() / 1000)) {
  if (!dev || !dev.cold || played(store) < K().playMin) return false;
  store.setItem(KEY, '0'); dev.clock(nextMorning(now)); return true;
}
// Called every minute. Only minutes count in which somebody touched it
export function playedMinute(store, touched) { const n = played(store); if (touched && n < K().playMin) store.setItem(KEY, String(n + 1)); }
