// Representative saves from before v4. `now` keeps them from aging on load.
const now = () => Math.floor(Date.now() / 1000);
export const oldPet = (o) => ({
  uid: 1, fullness: 70, joy: 60, energy: 80, hygiene: 90, poops: 1, weight: 5, geneAtk: 104, geneDef: 93, geneSpe: 110,
  trAtk: 0, trDef: 0, trSpe: 0, berryKnown: true, shiny: false, eggShiny: false, starterPick: false, ageMinutes: 600,
  speciesId: 10, eggTarget: 10, eggTaps: 3, careMistakes: 2, sleeping: false, lastSeenEpoch: now(), bond: 42, medals: 9, nick: '',
  mistakeCooldown: 0, neglectTicks: 0, goodTicks: 100, bondToday: 3, evoDeclinedLv: 0, farDeclinedAge: 0, ceremony: 0,
  ceremonyUntil: 0, battleWins: 0, battleLosses: 0, battleReadyAt: 0, ...o,
});
const player = (o) => ({
  dexReg: [255, 3, ...Array(17).fill(0)], dexShinyReg: Array(19).fill(0), streak: 4, bestStreak: 6, lastCareDay: 20000, lastMilestone: 3,
  gameHi: 22, strHi: 71, totalMedals: 5, lastEnd: 0, scene: 2, nestReadyAt: 123, nextUid: 9, challengeStage: 12, ...o,
});
export const v3 = () => ({
  v: 3, player: player(),
  pets: [
    oldPet({ uid: 1, speciesId: 5, ageMinutes: 2400, battleWins: 12, battleLosses: 6, trAtk: 60, trDef: 3, trSpe: 30, nick: 'EMBER', evoDeclinedLv: 40 }),
    oldPet({ uid: 2, speciesId: 9, ageMinutes: 3000, trDef: 4 }),
    oldPet({ uid: 3, speciesId: 6, ageMinutes: 12000, battleWins: 60, battleLosses: 20, trAtk: 100, trDef: 100, trSpe: 100, shiny: true }),
  ],
  reserve: [
    oldPet({ uid: 4, speciesId: 10, ageMinutes: 3600 }),
    oldPet({ uid: 5, speciesId: 10, ageMinutes: 600, battleWins: 2, battleLosses: 1, trAtk: 18, trSpe: 4 }),  // duplicate species
    oldPet({ uid: 6, speciesId: -1, ageMinutes: 1, eggTarget: 25, medals: 0 }),
  ],
});
export const v2 = () => ({ v: 2, player: player(), pets: [1, 4, 7, 10].map((speciesId, i) => oldPet({ uid: i + 1, speciesId })) });
export const v1 = () => ({ ...player({ nextUid: 1 }), ...oldPet({ uid: 0, speciesId: 2, ageMinutes: 1500, trAtk: 40 }) });
