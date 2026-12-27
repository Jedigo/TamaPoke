// The move library and which species uses what (DESIGN.md §5i). Only data and lookups: the
// fight is in battle.js, the drawing in battlefx.js.
//
// Each move: type, cat (physical | special), kind (basic | charged), fx (its visual effect
// family) and optionally power / acc / charge to differ from the values in RULES.battle that
// all basic or all charged moves share. More moves, tutors or other unlock levels
// only need data here.
import { RULES } from './rules.js';

// id: 'type category kind effect'
const LIB = {
  // normal
  tackle: 'normal physical basic impact', scratch: 'normal physical basic claw', pound: 'normal physical basic impact',
  'quick-attack': 'normal physical basic dash', headbutt: 'normal physical basic impact', flail: 'normal physical basic impact',
  'fury-attack': 'normal physical basic stab', 'horn-attack': 'normal physical basic stab', 'vice-grip': 'normal physical basic claw',
  'fury-swipes': 'normal physical basic claw', swift: 'normal special basic stars', 'echoed-voice': 'normal special basic sound',
  'hyper-fang': 'normal physical charged bite', slash: 'normal physical charged claw', 'body-slam': 'normal physical charged impact',
  'take-down': 'normal physical charged impact', 'dizzy-punch': 'normal physical charged punch', 'tri-attack': 'normal special charged stars',
  'hyper-voice': 'normal special charged sound',
  // fire
  ember: 'fire special basic fire', 'fire-fang': 'fire physical basic bite', 'flame-charge': 'fire physical basic dash', 'fire-punch': 'fire physical basic punch',
  'flame-burst': 'fire special charged fire', flamethrower: 'fire special charged fire', 'fire-blast': 'fire special charged fire',
  'flame-wheel': 'fire physical charged fire', 'flare-blitz': 'fire physical charged fire',
  // water
  'water-gun': 'water special basic water', bubble: 'water special basic bubbles', 'aqua-jet': 'water physical basic dash',
  'water-pulse': 'water special charged water', surf: 'water special charged wave', 'hydro-pump': 'water special charged water',
  'aqua-tail': 'water physical charged wave', waterfall: 'water physical charged wave', crabhammer: 'water physical charged wave', 'razor-shell': 'water physical charged claw',
  // electric
  'thunder-shock': 'electric special basic bolt', spark: 'electric physical basic bolt', 'thunder-punch': 'electric physical basic punch',
  thunderbolt: 'electric special charged bolt', thunder: 'electric special charged bolt', discharge: 'electric special charged bolt', electroweb: 'electric special charged bolt',
  // grass
  'vine-whip': 'grass physical basic whip', absorb: 'grass special basic drain', 'mega-drain': 'grass special basic drain', 'bullet-seed': 'grass physical basic seeds',
  'magical-leaf': 'grass special basic leaf', 'razor-leaf': 'grass physical charged leaf', 'petal-dance': 'grass special charged petals', 'giga-drain': 'grass special charged drain',
  'solar-beam': 'grass special charged beam', 'seed-bomb': 'grass physical charged seeds', 'leaf-blade': 'grass physical charged claw', 'power-whip': 'grass physical charged whip',
  // ice
  'powder-snow': 'ice special basic ice', 'icy-wind': 'ice special basic ice', 'ice-shard': 'ice physical basic ice',
  'ice-beam': 'ice special charged beam', blizzard: 'ice special charged ice',
  // fighting
  'karate-chop': 'fighting physical basic punch', 'low-kick': 'fighting physical basic impact', 'double-kick': 'fighting physical basic impact',
  'rock-smash': 'fighting physical basic punch', 'mach-punch': 'fighting physical basic punch', 'cross-chop': 'fighting physical charged punch',
  'dynamic-punch': 'fighting physical charged punch', 'high-jump-kick': 'fighting physical charged impact',
  // poison
  'poison-sting': 'poison physical basic stab', 'poison-jab': 'poison physical basic stab', 'poison-fang': 'poison physical basic bite', acid: 'poison special basic poison',
  smog: 'poison special basic gas', venoshock: 'poison special basic poison', sludge: 'poison special charged poison', 'sludge-bomb': 'poison special charged poison',
  'gunk-shot': 'poison physical charged poison', 'cross-poison': 'poison physical charged claw',
  // ground
  'mud-slap': 'ground special basic mud', 'mud-shot': 'ground special basic mud', bulldoze: 'ground physical basic quake', 'bone-club': 'ground physical basic bone',
  dig: 'ground physical charged quake', earthquake: 'ground physical charged quake', bonemerang: 'ground physical charged bone', 'drill-run': 'ground physical charged stab',
  // flying
  gust: 'flying special basic wind', peck: 'flying physical basic stab', 'wing-attack': 'flying physical basic wind', 'aerial-ace': 'flying physical basic claw',
  fly: 'flying physical charged dive', 'drill-peck': 'flying physical charged stab', 'brave-bird': 'flying physical charged dive', bounce: 'flying physical charged dive',
  // psychic
  confusion: 'psychic special basic psychic', psybeam: 'psychic special basic beam', psychic: 'psychic special charged psychic', psystrike: 'psychic special charged psychic',
  'zen-headbutt': 'psychic physical charged psychic',
  // bug
  'bug-bite': 'bug physical basic bite', 'fury-cutter': 'bug physical basic claw', 'struggle-bug': 'bug special basic bug', twineedle: 'bug physical charged stab',
  'x-scissor': 'bug physical charged claw', 'bug-buzz': 'bug special charged bug', megahorn: 'bug physical charged stab',
  // rock
  'rock-throw': 'rock physical basic rock', 'smack-down': 'rock physical basic rock', rollout: 'rock physical basic rock', 'ancient-power': 'rock special basic rock',
  'rock-slide': 'rock physical charged rock', 'stone-edge': 'rock physical charged rock',
  // ghost, dragon, dark, steel, fairy
  lick: 'ghost physical basic ghost', hex: 'ghost special basic ghost', 'shadow-ball': 'ghost special charged ghost',
  twister: 'dragon special basic dragon', 'dragon-tail': 'dragon physical basic whip', 'dragon-pulse': 'dragon special charged dragon', outrage: 'dragon physical charged dragon',
  bite: 'dark physical basic bite', pursuit: 'dark physical basic dash', 'feint-attack': 'dark physical basic claw', crunch: 'dark physical charged bite',
  'metal-claw': 'steel physical basic claw', 'mirror-shot': 'steel special basic beam', 'iron-tail': 'steel physical charged whip', 'flash-cannon': 'steel special charged beam',
  'disarming-voice': 'fairy special basic sound', 'fairy-wind': 'fairy special basic fairy', 'draining-kiss': 'fairy special basic fairy',
  moonblast: 'fairy special charged fairy', 'dazzling-gleam': 'fairy special charged fairy',
};
// differences from the shared values, by move id: { power, acc, charge, sfx }. None yet.
const SPECIFIC = {};
export const MOVES = Object.fromEntries(Object.entries(LIB).map(([id, s]) => {
  const [type, cat, kind, fx] = s.split(' ');
  return [id, { id, name: id.toUpperCase().replace(/-/g, ' '), type, cat, kind, fx, sfx: type, ...SPECIFIC[id] }];
}));
export const movePower = (m) => m.power ?? RULES.battle.movePower[m.kind];
export const moveAcc = (m) => m.acc ?? 1;                          // multiplies the chance to hit
export const moveCharge = (m) => m.charge ?? RULES.battle.charge.max;  // charge a charged move needs

// first basic, second basic, charged; by national number. Two-type species have at
// least one move of each type; otherwise the stronger of Attack and Special Attack leads.
// gen_combat.mjs checks all of them against the canonical learnsets (132 can't learn any
// attack there, so it simply gets normal ones).
const SETS = `
1 vine-whip venoshock razor-leaf
2 vine-whip venoshock razor-leaf
3 vine-whip venoshock petal-dance
4 scratch ember flame-burst
5 metal-claw ember flame-burst
6 wing-attack ember flamethrower
7 tackle water-gun water-pulse
8 bite water-gun water-pulse
9 bite water-gun hydro-pump
10 tackle bug-bite electroweb
11 tackle bug-bite electroweb
12 gust confusion bug-buzz
13 poison-sting bug-bite twineedle
14 poison-sting bug-bite twineedle
15 poison-jab bug-bite x-scissor
16 tackle gust fly
17 quick-attack wing-attack fly
18 quick-attack wing-attack brave-bird
19 tackle bite hyper-fang
20 quick-attack bite hyper-fang
21 peck fury-attack drill-peck
22 aerial-ace fury-attack drill-peck
23 poison-sting bite sludge-bomb
24 bite poison-jab gunk-shot
25 quick-attack thunder-shock thunderbolt
26 thunder-punch thunder-shock thunder
27 scratch bulldoze dig
28 metal-claw bulldoze earthquake
29 poison-sting double-kick crunch
30 poison-fang double-kick crunch
31 poison-jab double-kick earthquake
32 poison-sting double-kick drill-run
33 poison-jab double-kick drill-run
34 poison-jab bulldoze megahorn
35 pound disarming-voice moonblast
36 swift disarming-voice moonblast
37 quick-attack ember flamethrower
38 hex ember fire-blast
39 pound disarming-voice hyper-voice
40 swift draining-kiss hyper-voice
41 bite wing-attack cross-poison
42 poison-fang bite brave-bird
43 absorb acid giga-drain
44 mega-drain acid petal-dance
45 mega-drain acid solar-beam
46 fury-cutter absorb seed-bomb
47 fury-cutter bullet-seed x-scissor
48 struggle-bug confusion sludge-bomb
49 psybeam venoshock bug-buzz
50 scratch mud-slap dig
51 scratch bulldoze earthquake
52 scratch bite slash
53 fury-swipes feint-attack slash
54 scratch water-gun water-pulse
55 confusion water-gun hydro-pump
56 scratch karate-chop cross-chop
57 karate-chop pursuit cross-chop
58 bite ember flame-wheel
59 bite fire-fang flare-blitz
60 bubble mud-shot water-pulse
61 water-gun mud-shot surf
62 low-kick water-gun dynamic-punch
63 confusion swift psychic
64 confusion psybeam psychic
65 confusion psybeam psychic
66 low-kick karate-chop cross-chop
67 low-kick karate-chop cross-chop
68 karate-chop low-kick dynamic-punch
69 vine-whip acid razor-leaf
70 vine-whip acid razor-leaf
71 vine-whip acid leaf-blade
72 acid bubble water-pulse
73 acid water-gun hydro-pump
74 rock-throw bulldoze rock-slide
75 rollout bulldoze rock-slide
76 rock-throw bulldoze stone-edge
77 tackle ember flame-wheel
78 poison-jab flame-charge flare-blitz
79 confusion water-gun water-pulse
80 confusion water-gun psychic
81 thunder-shock mirror-shot discharge
82 thunder-shock mirror-shot flash-cannon
83 aerial-ace fury-attack leaf-blade
84 peck quick-attack drill-peck
85 aerial-ace fury-attack drill-peck
86 aqua-jet icy-wind aqua-tail
87 aqua-jet icy-wind ice-beam
88 pound poison-jab gunk-shot
89 poison-jab fire-punch gunk-shot
90 tackle water-gun razor-shell
91 ice-shard water-gun razor-shell
92 hex smog shadow-ball
93 hex venoshock sludge-bomb
94 hex venoshock shadow-ball
95 rock-throw bulldoze iron-tail
96 pound confusion zen-headbutt
97 headbutt confusion psychic
98 vice-grip metal-claw crabhammer
99 metal-claw rock-smash crabhammer
100 tackle thunder-shock discharge
101 swift thunder-shock thunder
102 absorb confusion solar-beam
103 bullet-seed confusion solar-beam
104 headbutt bone-club bonemerang
105 rock-smash bone-club bonemerang
106 double-kick headbutt high-jump-kick
107 mach-punch fire-punch dynamic-punch
108 lick rollout body-slam
109 tackle smog sludge
110 rollout smog sludge-bomb
111 smack-down bulldoze drill-run
112 smack-down bulldoze earthquake
113 echoed-voice icy-wind hyper-voice
114 rock-smash vine-whip power-whip
115 bite rock-smash dizzy-punch
116 bubble twister water-pulse
117 water-gun twister hydro-pump
118 peck water-gun waterfall
119 poison-jab water-gun waterfall
120 swift water-gun water-pulse
121 swift water-gun psychic
122 confusion magical-leaf dazzling-gleam
123 fury-cutter wing-attack x-scissor
124 powder-snow confusion blizzard
125 low-kick thunder-shock thunder
126 smog ember fire-blast
127 vice-grip bug-bite x-scissor
128 horn-attack pursuit body-slam
129 tackle flail hydro-pump
130 bite water-gun bounce
131 water-gun ice-shard ice-beam
132 pound swift tri-attack
133 quick-attack bite take-down
134 quick-attack water-gun hydro-pump
135 double-kick thunder-shock thunder
136 quick-attack fire-fang flare-blitz
137 swift psybeam tri-attack
138 water-gun ancient-power surf
139 water-gun ancient-power hydro-pump
140 scratch aqua-jet rock-slide
141 aqua-jet fury-cutter stone-edge
142 wing-attack bite rock-slide
143 lick headbutt body-slam
144 powder-snow gust blizzard
145 peck thunder-shock thunder
146 wing-attack ember fire-blast
147 headbutt twister aqua-tail
148 headbutt twister outrage
149 wing-attack dragon-tail outrage
150 swift confusion psystrike
151 pound confusion psychic`;
export const MOVESETS = [[]];
for (const l of SETS.trim().split('\n')) { const [n, ...ids] = l.split(' '); MOVESETS[+n] = ids; }

// the attacks a species has at a level, in slot order
export const moveSlots = (dex) => MOVESETS[dex].map((id, i) => ({ move: MOVES[id], level: RULES.battle.moveLevels[i] }));
// Combat V2 (movebook.js) puts its own lists in here; used only while RULES.v2.on (the test version)
let book2 = null;
export const useBook = (b) => { book2 = b; };
export const movesAt = (dex, level, type, kit) => (RULES.v2.on && book2 ? book2.kitMoves(dex, level, type, kit) : null) || moveSlots(dex).filter((s) => level >= s.level).map((s) => s.move);
// attacks gained by going from one level to a higher one
export const learnedBetween = (dex, from, to) => (RULES.v2.on && book2 ? book2.learned2(dex, from, to) : null) || moveSlots(dex).filter((s) => s.level > from && s.level <= to).map((s) => s.move);
