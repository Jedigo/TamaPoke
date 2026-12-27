// The Battle Tester (battle.html): two teams, many battles at once with the game's own rules
// (battle.js, teams.js), or one of them watched in the test game. It never writes to a game's save.
import { DEX } from './data.js';
import { RULES } from './rules.js';
import { SPECIES_TYPES } from './types.js';
import { makeFighter, simulate } from './battle.js';
import { newTeam, teamBattle, wildTeam, PICKS } from './teams.js';
import { BOOK, kitOf, unlocked, equip } from './movebook.js';
import { TENDS } from './combat.js';
import { trainerAt, trainerTeam } from './journey.js';

const KEEP = 'test:battle', GAME = { ...RULES.battle.effect }, RUNS = 1000, MAX = RULES.battle.team, TOP = RULES.growth.maxLevel;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const say = document.getElementById('lab-say'), panel = document.getElementById('lab'), name = (d) => DEX[d].name, cap = (s) => s[0].toUpperCase() + s.slice(1);
const btn = (label, fn) => el('button', { type: 'button', textContent: label, onclick: fn }), any = (a) => a[Math.floor(Math.random() * a.length)];
const box = (title, ...kids) => el('section', {}, el('h2', { textContent: title }), ...kids);
const pct = (x) => `${Math.round(100 * x)}%`;

// one of a team: { dex, lv, type, tr: points in each stat, or all four; k: strength of a ladder opponent }
const mon = (dex, lv, type = SPECIES_TYPES[dex][0], tr = 0, k = 1) => ({ dex, lv, type, tr, k });
const finals = DEX.map((_, i) => i).filter((i) => i && !DEX[i].evolvesTo && DEX[i].rarity !== 3);
const randomTeam = (lv = 30) => { const out = []; while (out.length < MAX) { const d = any(finals); if (!out.some((m) => m.dex === d)) out.push(mon(d, lv, any(SPECIES_TYPES[d]), 10)); } return out; };
const start = () => ({ a: [mon(25, 30, 'electric', 10), mon(6, 30, 'fire', 10), mon(9, 30, 'water', 10)], b: [mon(3, 30, 'grass', 10), mon(130, 30, 'water', 10), mon(76, 30, 'rock', 10)], pick: 'type', v2: true, friends: 0, up: GAME.super, down: GAME.weak, stage: 10 });
const good = (m) => m && DEX[m.dex] && m.dex > 0 && SPECIES_TYPES[m.dex].includes(m.type) && m.lv >= 1 && m.lv <= TOP;
function load() { try { const s = JSON.parse(localStorage.getItem(KEEP)); if (s && [s.a, s.b].every((t) => Array.isArray(t) && t.length && t.length <= MAX && t.every(good))) return { ...start(), ...s }; } catch { /* a new one */ } return start(); }
const S = load(), keep = () => localStorage.setItem(KEEP, JSON.stringify(S));
const four = (tr) => (typeof tr === 'object' ? tr : { hp: tr, atk: tr, def: tr, spe: tr });
const fighter = (m) => ({ ...makeFighter(m.dex, m.lv, four(m.tr), { type: m.type, boss: m.k || 1, kit: m.kit }), name: name(m.dex), shiny: false, ...(S.v2 ? { nature: m.nature || '' } : {}) });
// friends (Combat V2): your whole team are strangers, friends or best friends
const fighters = (side) => { const t = S[side], fs = t.map(fighter); if (S.v2 && side === 'a' && S.friends && t.length > 1) fs.forEach((f, i) => { const o = t[(i + 1) % t.length]; f.friend = { best: S.friends > 1, dex: o.dex, shiny: false }; }); return fs; };
const rules = () => { RULES.v2.on = !!S.v2; return Object.assign(RULES.battle.effect, { super: S.up, weak: S.down, immune: Math.min(GAME.immune, S.down) }); };

// ---- the teams
const byName = new Map(DEX.slice(1, 152).map((d, i) => [d.name.toLowerCase(), i + 1]));
document.getElementById('species').append(...DEX.slice(1, 152).map((d) => el('option', { value: d.name })));
const rows = { a: el('div'), b: el('div') };
function drawTeam(side) {
  const team = S[side];
  rows[side].replaceChildren(...team.map((m, i) => {
    const who = el('input', { type: 'text', value: name(m.dex), autocomplete: 'off', spellcheck: false, ariaLabel: `Pokemon ${i + 1}` }); who.setAttribute('list', 'species');
    who.onfocus = () => { who.value = ''; };  // so the list shows everybody, and typing searches
    who.onblur = () => { who.value = name(m.dex); };
    who.oninput = () => { const d = byName.get(who.value.trim().toLowerCase()); if (!d || d === m.dex) return; Object.assign(m, mon(d, m.lv, undefined, m.tr)); who.blur(); drawTeam(side); changed(); };
    const lv = el('input', { type: 'number', inputMode: 'numeric', min: 1, max: TOP, value: m.lv, ariaLabel: 'Level' });
    lv.onchange = () => { m.lv = Math.max(1, Math.min(TOP, Math.round(+lv.value) || 1)); lv.value = m.lv; if (S.v2) drawTeam(side); changed(); };
    const ty = el('select', { ariaLabel: 'Type', onchange: () => { m.type = ty.value; changed(); } }, ...SPECIES_TYPES[m.dex].map((t) => el('option', { value: t, textContent: cap(t) }))); ty.value = m.type;
    const off = btn('✕', () => { if (team.length > 1) { team.splice(i, 1); drawTeam(side); changed(); } else say.textContent = 'A team needs at least one'; }); off.ariaLabel = `Remove ${name(m.dex)}`;
    if (!S.v2) return el('div', { className: 'mon' }, who, lv, ty, off);
    // Combat V2: its three moves and its personality
    const kit = kitOf(m.dex, m.lv, m.type, m.kit), all = unlocked(m.dex, m.lv), ROLE = { steady: '', power: 'strong', quick: 'quick', build: 'charges', status: 'status', guard: 'guard', focus: 'boost', heal: 'heals', team: 'team' };
    const slot = (k) => { const id = k === 2 ? kit.find((x) => BOOK[x].kind === 'charged') : kit.filter((x) => BOOK[x].kind === 'basic')[k]; if (!id) return null; const s = el('select', { ariaLabel: `Move ${k + 1} of ${name(m.dex)}` }, ...all.filter((x) => (x.kind === 'charged') === (k === 2)).map((x) => el('option', { value: x.id, textContent: `${x.name.toLowerCase()} (${x.type}${ROLE[x.role] ? `, ${ROLE[x.role]}` : ''})` }))); s.value = id;
      s.onchange = () => { const now = equip(m.dex, m.lv, m.type, m.kit, k, s.value); if (now) m.kit = now; else say.textContent = 'One of the two has to be an attack'; drawTeam(side); changed(); }; return s; };
    const ch = el('select', { ariaLabel: `Personality of ${name(m.dex)}`, onchange: () => { m.nature = ch.value; changed(); } }, el('option', { value: '', textContent: 'no personality' }), ...Object.entries(TENDS).map(([id, t]) => el('option', { value: id, textContent: `${id}: ${t.word.toLowerCase()}` }))); ch.value = m.nature || '';
    return el('div', {}, el('div', { className: 'mon' }, who, lv, ty, off), el('div', { className: 'kit' }, ...[0, 1, 2].map(slot).filter(Boolean), ch));
  }), ...(team.length < MAX ? [btn('+ Add one', () => { team.push(randomTeam(team[0].lv)[0]); drawTeam(side); changed(); })] : []));
}
const setTeam = (side, team) => { S[side] = team; if (side === 'b') S.trainer = null; drawTeam(side); changed(); };
// the player's own Pokemon, read from the real game's save in this browser; nothing is written there
function mine() {
  let pets = []; try { pets = JSON.parse(localStorage.getItem('tp.save7')).pets; } catch { /* none */ }
  const team = (pets || []).filter((p) => p && p.speciesId > 0 && DEX[p.speciesId] && p.lv >= 1).map((p) => mon(p.speciesId, Math.min(TOP, p.lv), p.ctype || undefined, { hp: 0, atk: 0, def: 0, spe: 0, ...p.train })).filter(good).slice(0, MAX);
  if (!team.length) { say.textContent = 'No Pokemon found: play the game in this browser first'; return; }
  setTeam('a', team);
}
const stage = el('input', { type: 'number', inputMode: 'numeric', min: 1, max: RULES.battle.stages, value: S.stage, ariaLabel: 'Ladder stage' });
function ladder() {
  const n = S.stage = Math.max(1, Math.min(RULES.battle.stages, Math.round(+stage.value) || 1)); stage.value = n;
  if (S.v2) { const t = trainerAt(n, { challengeStage: 1 }); setTeam('b', trainerTeam(n, S.a.length).map((f) => ({ ...mon(f.dex, f.level, f.type, f.trained, RULES.v2.tune[n] || 1), nature: f.nature, kit: f.moves.map((x) => x.id), free: true }))); S.trainer = t; keep(); say.textContent = `${t.name}, stage ${n}`; return; }
  const foes = wildTeam(n, S.a.length), ace = foes[foes.length - 1];
  setTeam('b', foes.map((f) => { const plain = makeFighter(f.dex, f.level, four(ace.trained), { type: f.type }); return mon(f.dex, f.level, f.type, ace.trained, f.atk / plain.atk); }));
}

// ---- the results
const out = el('div');
function run() {
  rules(); const a = fighters('a'), b = fighters('b'), pick = PICKS[S.pick], side = (t) => t.map(() => ({ ko: 0, left: 0, used: 0 })), st = [side(a), side(b)]; let won = 0, hits = 0, fights = 0;
  for (let i = 0; i < RUNS; i++) {
    const r = teamBattle(a, b, { pick }); won += r.winner === 0;
    for (const x of r.bouts) { hits += x.sim.events.length; fights++; if (x.sim.winner === 0) st[0][x.a].ko++; else st[1][x.b].ko++; }
    [r.mine, r.theirs].forEach((t, s) => t.forEach((x, k) => { st[s][k].left += !x.out; st[s][k].used += x.sent; }));
  }
  const lead = a.length > 1 ? a.map((f, k) => { let w = 0; for (let i = 0; i < RUNS / 2; i++) w += teamBattle(a, b, { pick, first: k }).winner === 0; return [f.name, w / (RUNS / 2)]; }) : [];
  const duel = a.map((x) => b.map((y) => { let w = 0; for (let i = 0; i < 300; i++) w += simulate(x, y).winner === 0; return w / 300; }));
  const table = (...r) => el('div', { className: 'wide' }, el('table', {}, ...r)), tr = (...c) => el('tr', {}, ...c), th = (t) => el('th', { textContent: t }), td = (t, c = '') => el('td', { textContent: t, className: c }), shade = (v) => (v >= 0.6 ? 'good' : v <= 0.4 ? 'bad' : '');
  const fill = el('i'); fill.style.width = pct(won / RUNS);
  const people = (t, s) => t.map((f, k) => tr(th(f.name), td(pct(st[s][k].used / RUNS)), td((st[s][k].ko / RUNS).toFixed(1)), td(pct(st[s][k].left / RUNS))));
  out.replaceChildren(
    box(`Your team wins ${pct(won / RUNS)} of ${RUNS} battles`, el('div', { className: 'bar' }, fill), el('p', { textContent: `${(fights / RUNS).toFixed(1)} fights in a battle, ${(hits / fights).toFixed(1)} attacks in a fight` }), ...(lead.length ? [el('p', { textContent: `Starting with ${lead.map(([n, w]) => `${n}: ${pct(w)}`).join(', ')}` })] : [])),
    box('One against one: how often yours wins', table(tr(th(''), ...b.map((f) => th(f.name))), ...a.map((f, i) => tr(th(f.name), ...duel[i].map((v) => td(pct(v), shade(v))))))),
    box('Who does the work', table(tr(th('Yours'), th('fights'), th('knock-outs'), th('still up')), ...people(a, 0), tr(th('Opponents'), th(''), th(''), th('')), ...people(b, 1))),
  );
  say.textContent = `Your team wins ${pct(won / RUNS)}`;
}
let timer = 0; function changed() { keep(); clearTimeout(timer); timer = setTimeout(run, 60); }
function watch() { keep(); rules(); sessionStorage.setItem(KEEP, JSON.stringify({ a: fighters('a'), b: fighters('b'), v2: S.v2, trainer: S.v2 ? S.trainer : null, effect: { ...RULES.battle.effect } })); location.href = 'test.html'; }

// ---- the page
const slider = (label, key, min, max) => { const o = el('span'), i = el('input', { type: 'range', min, max, step: 0.05, value: S[key], ariaLabel: label }), show = () => { o.textContent = `x${S[key]}`; }; i.oninput = () => { S[key] = +i.value; show(); changed(); }; show(); return { row: el('label', {}, `${label} `, i, o), set: (v) => { S[key] = v; i.value = v; show(); } }; };
const up = slider('Strong hit', 'up', 1, 3), down = slider('Weak hit', 'down', 0.1, 1);
const pick = el('select', { ariaLabel: 'Who is sent next', onchange: () => { S.pick = pick.value; changed(); } }, ...[['type', 'The best type'], ['any', 'Anybody'], ['order', 'In this order, never swap']].map(([value, textContent]) => el('option', { value, textContent }))); pick.value = S.pick;
const mode = btn('', () => { S.v2 = !S.v2; label(); rules(); drawTeam('a'); drawTeam('b'); changed(); }), label = () => { mode.textContent = S.v2 ? 'New combat (V2): ON' : 'New combat (V2): OFF'; }; label();
const friends = el('select', { ariaLabel: 'Your team are', onchange: () => { S.friends = +friends.value; changed(); } }, ...['strangers', 'friends', 'best friends'].map((t, i) => el('option', { value: i, textContent: `Your team: ${t}` }))); friends.value = S.friends || 0;
// the same two teams in every way there is
const versus = el('div'), both = btn('Compare old and new', () => {
  const was = [S.v2, S.up, S.down], rows = []; for (const [t, v, u, d] of [['old combat, types x2', false, 2, 0.5], ['new combat, types x2', true, 2, 0.5], ['old combat, types x1.5', false, 1.5, 0.75], ['new combat, types x1.5', true, 1.5, 0.75]]) { Object.assign(S, { v2: v, up: u, down: d }); rules(); const a = fighters('a'), b = fighters('b'); let w = 0, h = 0, n = 0; for (let i = 0; i < RUNS; i++) { const r = teamBattle(a, b, { pick: PICKS[S.pick] }); w += r.winner === 0; for (const x of r.bouts) { h += x.sim.events.length; n++; } } rows.push([t, pct(w / RUNS), (h / n).toFixed(1)]); }
  [S.v2, S.up, S.down] = was; rules(); versus.replaceChildren(box('Old and new, the same teams', el('div', { className: 'wide' }, el('table', {}, el('tr', {}, ...['', 'you win', 'turns in a fight'].map((x) => el('th', { textContent: x }))), ...rows.map((r) => el('tr', {}, el('th', { textContent: r[0] }), ...r.slice(1).map((x) => el('td', { textContent: x })))))))); say.textContent = 'Compared';
});
rules();
panel.replaceChildren(
  el('div', { className: 'row' }, btn('▶ Watch it in the game', watch), btn('Run again', run), el('a', { href: 'test.html', textContent: 'Test game' })),
  box('Your team', rows.a, el('div', { className: 'row' }, btn('My Pokemon', mine), btn('Random', () => setTeam('a', randomTeam(S.a[0].lv))), btn('Swap sides', () => { [S.a, S.b] = [S.b, S.a]; drawTeam('a'); drawTeam('b'); changed(); }))),
  box('Opponents', rows.b, el('div', { className: 'row' }, btn('Random', () => setTeam('b', randomTeam(S.b[0].lv))), stage, btn('Ladder stage', ladder), ...[['Gyms', [5, 10, 15, 20, 25]], ['Rival', [3, 8, 13, 18, 23, 28]], ['Final', [30]]].map(([w, l]) => btn(w, () => { const i = l.indexOf(S.stage); stage.value = l[(i + 1) % l.length]; ladder(); })))),
  box('Combat', el('div', { className: 'row' }, mode, friends, both)), out, versus,
  box('Rules to try (only here)', el('div', { className: 'row' }, el('label', {}, 'Sent next ', pick), up.row, down.row, btn('1.5 / 0.75', () => { up.set(1.5); down.set(0.75); changed(); }), btn('As in the game', () => { up.set(GAME.super); down.set(GAME.weak); pick.value = S.pick = 'type'; changed(); }))),
);
drawTeam('a'); drawTeam('b'); run();
