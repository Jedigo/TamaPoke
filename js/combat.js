// Combat V2 (DESIGN.md §18): the fight of battle.js with conditions, tactics, tendencies and things left for
// a teammate. Runs while RULES.v2.on: the game turns it on (main.js), the test version has a switch.
// Pure logic. Like battle.js it settles a whole fight into events, which main.js plays back.
//
// Events: { who, kind, move, eff, stab, dmg, crit, hp: [a, b], charge: [a, b], on: [[..], [..]] }
//   kind  hit | dodge | tactic (a move without damage worked) | asleep | tired (a turn is missed) | poison, burn (it hurts)
//   also  gave: condition the other one got · self: what the user got · heal · hurt: what the user lost
//   on    what is on each of them now, for the little pictures: poison burn para sleep guard focus endure decoy
import { RULES } from './rules.js';
import { effectKind, effectMult, hasStab, useEngine } from './battle.js';

const V = () => RULES.v2, B = () => RULES.battle;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const CONDS = ['poison', 'burn', 'para', 'sleep'];
export const OWN = ['guard', 'focus', 'drum', 'endure', 'decoy'];
// what each personality (nature.js) likes to use, a little more often than others would. Never stats
export const TENDS = {
  brave: { word: 'BOLD', likes: ['power', 'focus'] }, shy: { word: 'CAREFUL', likes: ['guard', 'heal'] }, sleepy: { word: 'CLEVER', likes: ['status'] },
  playful: { word: 'LIVELY', likes: ['quick', 'build'] }, cuddly: { word: 'HELPER', likes: ['team', 'guard'] }, hungry: { word: 'STRONG WILL', likes: ['build', 'heal'] },
};
const likes = (f, m) => (TENDS[f.nature] && TENDS[f.nature].likes.includes(m.role) ? V().choose.likes : 1);

// how somebody is, from one fight to the next: conditions stay, what helps it ends with the fight
export const fresh = () => ({ cond: '', left: 0, rest: 0, used: {}, boost: {}, tired: false });
const pair = (m) => (m.cat === 'special' ? ['spa', 'spd'] : ['atk', 'def']);
const power = (f) => B().power.base + B().power.perLevel * f.level;
export const needOf = (m) => m.need || B().charge.max;

// a fight. a, b: fighters · start: charge · o: { st: [state, state], next: [a teammate is waiting?, ...], ahead: [this side has more left?, ...],
// team: [{ gift, trap }, { gift, trap }] }: what waits for whoever comes next on a side (teams.js)
export function fight2(a, b, rand = Math.random, start = [0, 0], o = {}) {
  const v = V(), cfg = B(), st = o.st || [fresh(), fresh()], next = o.next || [false, false], ahead = o.ahead || [false, false], team = o.team || [{}, {}], events = [];
  const form = (x) => { const k = 1 - cfg.form + rand() * 2 * cfg.form; return { ...x, atk: x.atk * k, def: x.def * k, spa: x.spa * k, spd: x.spd * k, spe: x.spe * k }; };
  const f = [form(a), form(b)], basics = [a, b].map((x) => x.moves.filter((m) => m.kind === 'basic')), big = [a, b].map((x) => x.moves.find((m) => m.kind === 'charged') || null);
  const charge = start.map((c, i) => (big[i] ? Math.min(needOf(big[i]), c) : 0)), g = [0, 0], turns = [0, 0];
  const fill = (i, n) => { if (big[i]) charge[i] = Math.min(needOf(big[i]), charge[i] + n); };
  const speed = (i) => f[i].spe * (st[i].cond === 'para' ? v.para.speed : 1);
  const stat = (i, k) => f[i][k] * (k === 'atk' && st[i].cond === 'burn' ? v.burn.atk : 1);
  const has = (i, k) => (st[i].boost[k] || 0) > 0;
  const on = () => [0, 1].map((i) => [...(st[i].cond ? [st[i].cond] : []), ...OWN.filter((k) => has(i, k)).map((k) => (k === 'drum' ? 'focus' : k)), ...(st[i].boost.cover ? ['guard'] : []), ...(st[i].boost.cheer ? ['focus'] : [])].filter((k, n, l) => l.indexOf(k) === n));
  const push = (e) => events.push({ eff: 'neutral', dmg: 0, ...e, hp: [f[0].hp, f[1].hp], charge: big.map((m, i) => (m ? Math.max(0, (100 * charge[i]) / needOf(m)) : 0)), on: on() });
  const tookMore = () => (events.length > v.tiresAfter ? 1 + v.tires * (events.length - v.tiresAfter) : 1);
  const hitting = (i) => (has(i, 'drum') ? v.drum.hit : has(i, 'focus') ? v.focus.hit : 1) * (st[i].boost.cheer ? st[i].cheerHit : 1);
  const taking = (i) => Math.min(has(i, 'guard') ? v.guard.taken : 1, st[i].boost.cover ? v.team.cover.taken : 1);  // never both
  const pow = (m, i) => m.pow * (m.brave ? 1 + m.brave * (1 - f[i].hp / f[i].maxHp) : 1) * (m.preys && st[1 - i].cond ? m.preys : 1);
  const force = (m, i) => { const j = 1 - i, [x, y] = pair(m); return power(f[i]) * pow(m, i) * (stat(i, x) / f[j][y]) * effectMult(m.type, f[j].type) * (hasStab(m, f[i].type) ? cfg.stab : 1) * hitting(i) * taking(j) * tookMore(); };
  const dodge = (i, m) => { if (m.sure) return 0; const d = cfg.dodge, me = speed(i), foe = speed(1 - i); return 1 - (1 - clamp(d.base + ((foe - me) / (foe + me)) * d.bySpeed, d.min, d.max)) * m.acc; };
  const canHave = (i) => !st[i].cond && !st[i].rest;  // a new condition: not on top of one, and not right after one

  // ---- choosing: what each basic move is worth now, as a share of a whole life. A guess that looks at power, type,
  // hits, HP and what is going on; the choice itself is drawn, so nobody is a calculator
  const hitShare = (m, i) => (Math.min(f[1 - i].hp, force(m, i)) * (1 - dodge(i, m))) / f[1 - i].maxHp;
  const outlook = (i) => { const hits = basics[i].filter((m) => !m.job).map((m) => hitShare(m, i)), best = Math.max(0.01, ...hits), bigOne = big[i] ? Math.min(cfg.maxHitShare, hitShare(big[i], i)) : 0; return { best, bigOne, turn: best + (big[i] ? (v.charge.hit / needOf(big[i])) * bigOne : 0) }; };
  const condWorth = (c, foeTurns, them, j) => (c === 'poison' ? v.poison.share * Math.min(v.poison.turns, foeTurns)
    : c === 'burn' ? (basics[j].some((m) => m.cat === 'physical') ? them.turn * (1 - v.burn.atk) * Math.min(v.burn.turns, foeTurns) : 0) + v.burn.share * Math.min(v.burn.turns, foeTurns)
    : c === 'para' ? them.turn * 0.27 * Math.min(v.para.turns, foeTurns) : them.turn * Math.min(1.5, foeTurns));
  function worth(m, i, me, them) {
    const j = 1 - i, s = st[i], hp = f[i].hp / f[i].maxHp, foeHp = f[j].hp / f[j].maxHp, mine = foeHp / me.turn, his = hp / them.turn, left = Math.max(0, Math.min(mine, his + 0.5) - 0.5);
    const load = (n) => (big[i] && charge[i] < needOf(big[i]) && mine > 1 ? (Math.min(n, needOf(big[i]) - charge[i]) / needOf(big[i])) * me.bigOne * 0.8 : 0);
    if (!m.job) {
      const h = hitShare(m, i), sure = 1 - dodge(i, m);
      return h * (h >= foeHp * 0.95 ? 1.4 : 1) + load(m.gain ?? v.charge.hit) * sure + (m.cond && canHave(j) && h < foeHp ? m.cond[1] * sure * condWorth(m.cond[0], left, them, j) : 0) + (m.drain ? Math.min(1 - hp, m.drain * h) : 0) + (m.tempo && left ? m.tempo * me.best : 0);
    }
    if ((s.used[m.id] || 0) >= (m.role === 'team' ? 1 : v.uses)) return 0;
    const c = load(v.charge.tactic), soon = Math.min(left, 3), n = next[i];
    switch (m.job) {
      case 'poison': case 'burn': case 'para': case 'sleep': return canHave(j) ? m.acc * (condWorth(m.job, left, them, j) + c) : 0;
      case 'guard': return has(i, 'guard') || s.boost.cover ? 0 : them.turn * (1 - v.guard.taken) * soon + c;
      case 'focus': return has(i, 'focus') || has(i, 'drum') ? 0 : me.turn * (v.focus.hit - 1) * Math.min(v.focus.turns, left) + c;
      case 'drum': return has(i, 'drum') || hp < 0.5 ? 0 : me.turn * (v.drum.hit - 1) * Math.min(v.drum.turns, left) - v.drum.cost * 0.6;
      case 'heal': return hp > 0.75 ? 0 : Math.min(1 - hp, v.heal.share) * 0.9;
      case 'rest': return hp > 0.45 ? 0 : v.rested.share * 0.9 - them.turn * 1.5;
      case 'endure': return has(i, 'endure') || hp > 0.45 ? 0 : them.turn * 0.9;
      case 'decoy': return has(i, 'decoy') || hp < 0.3 ? 0 : (v.decoy.takes - v.decoy.cost) * Math.min(1, left / 2);
      // for a teammate; with nobody waiting it does the same for itself, weaker
      case 'mend': return n ? (team[i].gift ? 0 : v.team.mend * 0.9) : hp > 0.75 ? 0 : v.team.mend * 0.6;
      case 'cover': return n ? (team[i].gift ? 0 : them.turn * (1 - v.team.cover.taken) * 3) : has(i, 'guard') ? 0 : them.turn * (1 - v.team.cover.taken) * soon;
      case 'cheer': return n ? (team[i].gift ? 0 : me.turn * (v.team.cheer.hit - 1) * 2.5) : has(i, 'focus') ? 0 : me.turn * (v.team.cheer.hit - 1) * soon;
      case 'relay': return n ? (team[i].gift || !big[i] ? 0 : me.bigOne * 0.6) : c * 1.5;
      case 'hazard': return next[j] ? (team[j].trap ? 0 : v.team.hazard * 1.1) : v.team.hazard * 0.5;
      case 'jam': return next[j] ? (team[j].trap ? 0 : them.bigOne * 0.6) : (Math.max(0, charge[j] + 35) / B().charge.max) * them.bigOne * 0.8;
      default: return 0;
    }
  }
  const chances = (i) => { const me = outlook(i), them = outlook(1 - i), w = basics[i].map((m) => worth(m, i, me, them)), top = Math.max(...w); return basics[i].map((m, k) => (w[k] <= 0 ? 0 : Math.pow(Math.max(w[k], top * v.choose.least), v.choose.sharp) * likes(f[i], m))); };
  function choose(i) {
    if (big[i] && charge[i] >= needOf(big[i])) return big[i];
    if (basics[i].length < 2) return basics[i][0];
    const w = chances(i), sum = w.reduce((x, y) => x + y, 0); if (!sum) return basics[i].find((m) => !m.job) || basics[i][0];
    let r = rand() * sum; for (let k = 0; k < w.length; k++) { r -= w[k]; if (r < 0) return basics[i][k]; }
    return basics[i][w.findIndex((x) => x > 0)];
  }
  if (o.peek) return { choose, chances, outlook, f, st, charge, has };  // for tests

  // ---- doing it
  const give = (i, c, own = false) => { if (!own && !canHave(i)) return ''; const s = st[i]; s.cond = c; s.left = c === 'sleep' ? v.sleep.turns[0] + Math.floor(rand() * (v.sleep.turns[1] - v.sleep.turns[0] + 1)) : v[c].turns; return c; };
  const healed = (i, share) => { const was = f[i].hp; f[i].hp = Math.min(f[i].maxHp, Math.round(f[i].hp + f[i].maxHp * share)); return f[i].hp - was; };
  const lose = (i, share) => { const was = f[i].hp; f[i].hp = Math.max(1, Math.round(f[i].hp - f[i].maxHp * share)); return was - f[i].hp; };  // never down by its own move
  const setBoost = (i, k, n) => { st[i].boost[k] = n + 1; };  // + the turn it is used in
  function tactic(i, m) {
    const j = 1 - i, s = st[i], ev = { who: i, kind: 'tactic', move: m.id }; s.used[m.id] = (s.used[m.id] || 0) + 1;
    if (CONDS.includes(m.job)) {
      if (rand() >= m.acc) { push({ who: i, kind: 'dodge', move: m.id, crit: false }); return; }
      ev.gave = give(j, m.job);
    } else if (m.job === 'guard') { setBoost(i, 'guard', v.guard.turns); ev.self = 'guard'; }
    else if (m.job === 'focus') { setBoost(i, 'focus', v.focus.turns); ev.self = 'focus'; }
    else if (m.job === 'drum') { ev.hurt = lose(i, v.drum.cost); setBoost(i, 'drum', v.drum.turns); ev.self = 'focus'; }
    else if (m.job === 'endure') { setBoost(i, 'endure', v.endure.turns); ev.self = 'endure'; }
    else if (m.job === 'decoy') { ev.hurt = lose(i, v.decoy.cost); s.boost.decoy = Math.round(f[i].maxHp * v.decoy.takes); ev.self = 'decoy'; }
    else if (m.job === 'heal') ev.heal = healed(i, v.heal.share);
    else if (m.job === 'rest') { ev.heal = healed(i, v.rested.share); give(i, 'sleep', true); s.left = 2; ev.self = 'sleep'; }
    else if (m.job === 'hazard' || m.job === 'jam') {
      if (next[j]) { team[j].trap = { kind: m.job, k: ahead[i] ? v.team.ahead : 1 }; ev.team = m.job; }
      else if (m.job === 'hazard') { ev.dmg = Math.min(f[j].hp - 1, Math.round((f[j].maxHp * v.team.hazard) / 2)); f[j].hp -= ev.dmg; } else { charge[j] = Math.max(v.team.jamTo / 2, charge[j] - v.team.jam); ev.team = 'jam'; }
    } else if (next[i]) { team[i].gift = { kind: m.job, by: f[i].uid || 0, k: ahead[i] ? v.team.ahead : 1 }; ev.team = m.job; }
    else if (m.job === 'mend') ev.heal = healed(i, v.team.mend * 0.7);
    else if (m.job === 'cover') { s.boost.cover = v.team.cover.turns + 1; ev.self = 'guard'; }
    else if (m.job === 'cheer') { s.boost.cheer = v.team.cheer.turns + 1; s.cheerHit = v.team.cheer.hit; ev.self = 'focus'; }
    else fill(i, v.charge.tactic);
    if (m.role === 'team') g[i] += v.team.tempo;
    fill(i, v.charge.tactic);
    push(ev);
  }
  function attack(i, m) {
    const j = 1 - i, foe = f[j], s = st[j], isBig = m.kind === 'charged', eff = effectKind(m.type, foe.type), ev = { who: i, move: m.id, eff, stab: hasStab(m, f[i].type) };
    if (isBig) charge[i] = 0;
    if (m.tired) st[i].tired = true;
    if (rand() < dodge(i, m)) { if (m.tempo) g[i] += m.tempo; if (m.last) ev.hurt = lose(i, 0.5); push({ ...ev, kind: 'dodge', crit: false }); return; }
    const crit = rand() < cfg.critChance + (m.crit || 0), swing = 1 - cfg.randomness + rand() * 2 * cfg.randomness;
    let dmg = Math.max(1, Math.round(Math.min(force(m, i) * swing * (crit ? cfg.critMult : 1), foe.maxHp * (m.cap || cfg.maxHitShare))));
    if (s.boost.decoy) { const d = Math.min(dmg, s.boost.decoy); s.boost.decoy -= d; dmg -= d; ev.decoy = d; }
    if (dmg >= foe.hp && has(j, 'endure')) { dmg = foe.hp - 1; s.boost.endure = 0; ev.held = true; }
    foe.hp = Math.max(0, foe.hp - dmg);
    if (!isBig) fill(i, m.gain ?? v.charge.hit);
    fill(j, v.charge.taken);
    if (m.tempo) g[i] += m.tempo;
    if (m.drain && dmg) ev.heal = healed(i, (m.drain * dmg) / f[i].maxHp);
    if (m.recoil) ev.hurt = lose(i, m.recoil);
    if (m.last && foe.hp > 0) { f[i].hp = 0; ev.last = true; } else if (m.last) ev.hurt = lose(i, 1);  // it stays up, barely, if that ended the fight
    if (m.cond && foe.hp > 0 && dmg && rand() < m.cond[1]) ev.gave = give(j, m.cond[0]);
    push({ ...ev, kind: 'hit', dmg, crit });
  }
  function act(i, planned) {
    const s = st[i]; turns[i]++;
    if (s.cond === 'sleep') { push({ who: i, kind: 'asleep' }); s.left--; }
    else if (s.tired) { s.tired = false; push({ who: i, kind: 'tired' }); }
    else { const m = planned || choose(i); if (m.job) tactic(i, m); else attack(i, m); }
    // the end of its turn: poison hurts, things run out
    if (f[i].hp > 0 && f[1 - i].hp > 0 && (s.cond === 'poison' || s.cond === 'burn')) { const dmg = Math.min(f[i].hp, Math.max(1, Math.round(f[i].maxHp * v[s.cond].share))); f[i].hp -= dmg; push({ who: 1 - i, kind: s.cond, dmg }); }
    if (s.rest) s.rest--;
    if (s.cond) { if (s.cond !== 'sleep') s.left--; if (s.left <= 0) { s.cond = ''; s.rest = v.rest; } }
    for (const k of ['guard', 'focus', 'drum', 'endure', 'cover', 'cheer']) if (s.boost[k] > 0) s.boost[k]--;
  }
  const alive = () => f[0].hp > 0 && f[1].hp > 0;
  let first = true;
  while (events.length < 90 && alive()) {
    const [x, y] = [speed(0), speed(1)], order = x === y ? (rand() < 0.5 ? [0, 1] : [1, 0]) : x > y ? [0, 1] : [1, 0], slow = order[1], slower = Math.pow(speed(slow) / speed(order[0]), cfg.extraTurns), plan = [null, null];
    if (first) {  // quick moves go first, whoever is faster
      for (const i of [0, 1]) if (st[i].cond !== 'sleep') plan[i] = choose(i);
      if (plan[slow]?.pri && !plan[order[0]]?.pri) order.reverse();
    }
    for (const i of order) {
      g[i] += first ? 1 : i === slow ? slower : 1;
      while (g[i] >= 1 - 1e-9 && alive()) { g[i] -= 1; act(i, plan[i]); plan[i] = null; }
    }
    first = false;
  }
  const share = (i) => f[i].hp / f[i].maxHp, winner = f[1].hp <= 0 ? 0 : f[0].hp <= 0 ? 1 : share(0) >= share(1) ? 0 : 1;
  return { events, winner, charge: [...charge] };
}
useEngine((a, b, rand, start) => fight2(a, b, rand, start));

// ---- between fights of a team battle (teams.js)
// Somebody comes in: what a teammate left for it, what the others laid out, and a friend in the team.
// from: who stood there before (or null). Returns what happened, for showing it: [{ kind, n }]
export function arrive(x, from, team) {
  const v = V(), t = v.team, out = [], f = x.f, big = f.moves.find((m) => m.kind === 'charged'), s = (x.st ||= fresh());
  const load = (n) => { const was = x.charge; if (big) x.charge = Math.min(needOf(big), x.charge + Math.round(n)); return x.charge - was; };
  const gift = team.gift; team.gift = null;
  if (gift && from !== x) {
    if (gift.kind === 'relay') out.push({ kind: 'relay', n: load((from ? from.charge : 0) * t.relay * gift.k + t.relayPlus * gift.k) });
    if (gift.kind === 'mend') { const was = x.hp; x.hp = Math.min(f.maxHp, Math.round(x.hp + f.maxHp * t.mend * gift.k)); out.push({ kind: 'mend', n: x.hp - was }); }
    if (gift.kind === 'cover') { s.boost.cover = Math.max(1, Math.round(t.cover.turns * gift.k)); out.push({ kind: 'cover' }); }
    if (gift.kind === 'cheer') { s.boost.cheer = Math.max(1, Math.round(t.cheer.turns * gift.k)); s.cheerHit = t.cheer.hit; out.push({ kind: 'cheer' }); }
    if (gift.kind === 'relay' && from && !from.out) from.charge = 0;  // it was handed over
  }
  const trap = team.trap; team.trap = null;
  if (trap && trap.kind === 'hazard') { const was = x.hp; x.hp = Math.max(1, Math.round(x.hp - f.maxHp * t.hazard * trap.k)); out.push({ kind: 'hazard', n: was - x.hp }); }
  if (trap && trap.kind === 'jam') { const was = x.charge; x.charge = Math.max(t.jamTo * trap.k, x.charge - t.jam * trap.k); out.push({ kind: 'jam', n: was - x.charge }); }
  if (f.friend && !x.sent) {  // a friend is in the team: once, when it first comes in
    load(v.friends.charge); out.push({ kind: 'friend', best: f.friend.best, dex: f.friend.dex, shiny: !!f.friend.shiny });
    if (f.friend.best && !s.boost.cheer) { s.boost.cheer = v.friends.cheer.turns; s.cheerHit = v.friends.cheer.hit; }
  }
  return out;
}
// the fight is over: what helped somebody is gone, a condition stays
export function calm(s) { s.boost = {}; s.tired = false; }
