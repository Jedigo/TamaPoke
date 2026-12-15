// Passive training over a representative day (DESIGN.md §10e): how many training points a
// companion and a pasture Pokemon get from equipment by themselves. Runs the real rules: the
// companion's minutes with the app closed (Pet.syncClock) and the pasture's (Game.updatePasture),
// with every training item placed and passive training allowed for every stat.
//
//   node app/tools/gearsim.mjs            # 40 simulated days, averages per day
//   node app/tools/gearsim.mjs 200 home   # more days; only one place: home | yard
import '../test/env.mjs';
const { Game } = await import('../js/game.js');
const { trainingTotal } = await import('../js/growth.js');
const { RULES } = await import('../js/rules.js');

const days = +process.argv[2] || 40, only = process.argv[3] || '';
const out = (s) => process.stdout.write(s + '\n');
const S = 60, DAY = 1440;

// a v7 game: a companion and five in the pasture, all hatched, the equipment placed
function setup() {
  localStorage.clear();
  const g = new Game(); g.load();
  const egg = g.pets[0]; egg.chooseStarter(4); egg.hatch();
  for (let i = 0; i < 5; i++) { const p = g.newPet(); p.joinWild([16, 19, 25, 43, 60][i], 10); g.pets.push(p); }
  g.purse.money = 1e6;
  for (const id of ['bag', 'dummy', 'course', 'mat', 'bag', 'dummy', 'course', 'mat', 'cushion', 'basin', 'ball']) g.buyGear(id);
  ['bag', 'dummy', 'course'].forEach((id, i) => g.placeGear('home', i, id));
  ['mat', 'bag', 'dummy', 'course', 'cushion'].forEach((id, i) => g.placeGear('yard', i, id));
  for (const p of g.pets) { p.pt = { on: true, hp: true, atk: true, def: true, spe: true }; p.player = g.player; }
  g.flush();
  return g;
}

const sum = { home: 0, yard: 0, homeSessions: 0, yardSessions: 0 };
for (let d = 0; d < days; d++) {
  const g = setup(), c = g.companion, before = new Map(g.pets.map((p) => [p.uid, trainingTotal(p.train) + Object.values(p.ptFrac).reduce((a, b) => a + b, 0)]));
  const t0 = Math.floor(Date.now() / 1000);
  g.startCatch(DAY);
  if (only !== 'yard') { c.lastSeenEpoch = t0 - DAY * S; c.syncClock(t0); }
  if (only !== 'home') { g.yard.seen = t0 - DAY * S; for (const p of g.pasture) p.lastSeenEpoch = t0 - DAY * S; g.updatePasture(); }
  const log = g.catch.log; g.catch = null;
  const gained = (p) => trainingTotal(p.train) + Object.values(p.ptFrac).reduce((a, b) => a + b, 0) - before.get(p.uid);
  sum.home += gained(c);
  sum.homeSessions += (log[c.uid] || {}).train || 0;
  for (const p of g.pasture) { sum.yard += gained(p) / g.pasture.length; sum.yardSessions += ((log[p.uid] || {}).train || 0) / g.pasture.length; }
}
const T = RULES.gear.train, cap = RULES.training.totalCap;
out(`Passive training, ${days} simulated days, all four stats allowed, training equipment placed`);
out(`  per session: companion ${T.home} point, pasture ${T.yard}; wait between sessions ${RULES.gear.cooldownMin.train} min`);
if (only !== 'yard') out(`  companion: ${(sum.homeSessions / days).toFixed(1)} sessions/day, ${(sum.home / days).toFixed(2)} points/day -> ${cap} points in ~${Math.round(cap / (sum.home / days))} days`);
if (only !== 'home') out(`  pasture:   ${(sum.yardSessions / days).toFixed(1)} sessions/day, ${(sum.yard / days).toFixed(2)} points/day -> ${cap} points in ~${Math.round(cap / (sum.yard / days))} days`);
const reg = 3 * 4.5;
out(`  for comparison, interactive: a regular player (3 sessions a day, ~4.5 points each) ~${reg} points/day`);
if (only !== 'yard') out(`  companion passive = ${Math.round((100 * sum.home) / days / reg)}% of that; pasture = ${Math.round((100 * sum.yard) / days / reg)}%`);
