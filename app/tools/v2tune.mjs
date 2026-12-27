// How strong the trainers of the journey must be to be about as hard as the old ladder (RULES.v2.tune).
// node tools/v2tune.mjs <from> <to>     prints "n: tune" and the win rates (anybody sent / by type)
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location ??= { search: '' };
const { RULES } = await import('../js/rules.js'), B = await import('../js/battle.js'), X = await import('../js/teams.js'), J = await import('../js/journey.js'), { DEX } = await import('../js/data.js'), { SPECIES_TYPES } = await import('../js/types.js');
const [from, to] = process.argv.slice(2).map(Number), fin = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3 && i !== 132), base = DEX.map((_, d) => d).filter((d) => d && DEX[d].rarity === 1 && d !== 132);
const N = +process.env.N || 1500;
for (let n = from; n <= to; n++) {
  const lv = B.stageLevel(n), t = Math.round(25 * Math.min(1, lv / 18)), pool = lv < 16 ? base : fin;
  const rate = (on, pick, N) => { RULES.v2.on = on; const r = B.rng(n + 50), any = (a) => a[Math.floor(r() * a.length)], foe = on ? J.trainerTeam(n, 3) : X.wildTeam(n, 3); let w = 0; for (let k = 0; k < N; k++) { const me = [0, 1, 2].map(() => { const d = any(pool); return { ...B.makeFighter(d, lv, { hp: t, atk: t, def: t, spe: t }, { type: any(SPECIES_TYPES[d]) }), nature: '' }; }); w += X.teamBattle(me, foe, { rand: r, pick: X.PICKS[pick] }).winner === 0; } return w / N; };
  const old = rate(false, 'any', N), kind = J.trainerAt(n).kind, goal = Math.min(0.88, Math.max(0.3, old - (kind === 'gym' ? 0.05 : 0)));
  if (!process.env.CHECK) { let lo = 0.6, hi = 1.6; for (let q = 0; q < 8; q++) { const m = (lo + hi) / 2; RULES.v2.tune[n] = m; if (rate(true, 'any', N) > goal) lo = m; else hi = m; } RULES.v2.tune[n] = Math.round(lo * 100) / 100; }
  console.log(`${n}: ${RULES.v2.tune[n]},  // ${kind} old any ${old.toFixed(2)} type ${rate(false, 'type', N).toFixed(2)} | new any ${rate(true, 'any', N).toFixed(2)} type ${rate(true, 'type', N).toFixed(2)}`);
}
