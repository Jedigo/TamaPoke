// The Animation Studio (studio.html, DESIGN.md §9f): look at every native animation of every
// species and choose which ones the game shows for which activity. A developer tool: it opens
// no game and touches no save. Its draft lives under its own keys (studiodata.js) until it is
// exported. The test version plays with it; the real game too, once that is switched on here.
import { DEX } from './data.js';
import { ACTIVITIES, GROUPS, DIRS, activity, emptyConfig, newPlace, resolve, frameOf, strip, newEntry } from './anims.js';
import { NativeSet, drawNative } from './native.js';
import { SceneView, IN_GAME, LASTS, usedNow } from './studioscene.js';
import { Draft, nameOf } from './studiodata.js';

const $ = (id) => document.getElementById(id), W = 466;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k); return e; };
const press = (b, on) => { b.setAttribute('aria-pressed', !!on); return b; };
const btn = (text, onclick, o = {}) => el('button', { type: 'button', textContent: text, onclick, ...o });
const opt = (value, text, chosen) => el('option', { value, textContent: text, selected: String(value) === String(chosen) });
const tag = (text, cls) => el('span', { className: `tag ${cls}`, textContent: text });
const ARROW = ['↓', '↘', '→', '↗', '↑', '↖', '←', '↙'], WAY = ['down', 'down right', 'right', 'up right', 'up', 'up left', 'left', 'down left'];
const title = (dex) => DEX[dex].name.charAt(0) + DEX[dex].name.slice(1).toLowerCase();

const S = {
  dex: 25, shiny: false, set: null, anim: 'Idle', dir: 0, only: 'all', find: '',
  view: 'native', play: true, t: 0, speed: 1, loop: true, range: false, size: 0, guides: false,
  id: 'idle', level: 'global', entry: 0, yard: true, spot: 0, moves: true, tab: 'play',
};
let draft, index = {}, scene = new SceneView(), used = new Map(), stage, g, failed = '';
const sets = new Map();
const say = (text, bad = false) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
const remember = () => { try { localStorage.setItem('studio:view', JSON.stringify(Object.fromEntries(['dex', 'shiny', 'anim', 'dir', 'speed', 'loop', 'id', 'level', 'tab', 'view', 'yard'].map((k) => [k, S[k]])))); } catch { /* only where it was */ } };

// ---------------------------------------------------------------- species
async function choose(dex, shiny = S.shiny, level = '') {
  if (dex !== S.dex) fresh = level || 'any';
  Object.assign(S, { dex, shiny, set: null, t: 0, entry: 0 }); failed = '';
  const key = `${dex}${shiny ? 's' : ''}`;
  drawAll();
  let set = sets.get(key);
  if (!set) {
    try { set = await NativeSet.fetch(dex, shiny); } catch { if (S.dex === dex && S.shiny === shiny) { failed = `The sprites of ${title(dex)} could not be loaded. Choose it again to retry.`; drawAll(); } return; }
    sets.set(key, set); if (sets.size > 12) sets.delete(sets.keys().next().value);  // one species at a time, the last few kept
  }
  if (S.dex !== dex || S.shiny !== shiny) return;
  S.set = set; used = usedNow(dex, set);
  if (fresh) showSet(fresh);
  if (!set.has(S.anim)) S.anim = 'Idle';
  await set.load(S.anim);
  drawAll();
}
// What is set for an activity is what the preview shows, whenever another activity or species is chosen
let fresh = '';  // still to do, once the species is loaded
function current(id = S.id) {  // what this species shows for it: { names, level, pick, missing }
  const r = resolve(draft.cfg, S.dex, id, has);
  return r ? { names: [...new Set(r.entries.map((e) => e.anim))], level: r.level, from: r.from, pick: r.pick, missing: r.missing } : { names: autoNames(id), level: 'auto', from: id, pick: '', missing: [] };
}
function showSet(level = 'any') {
  if (!S.set) { fresh = level; return; }
  fresh = '';
  const at = level !== 'any' ? level : draft.get('species', S.dex, S.id)?.anims.length ? 'species' : 'global', own = list(at), i = own.findIndex((e) => has(e.anim));
  Object.assign(S, { level: at, entry: Math.max(0, i), anim: i >= 0 ? own[i].anim : current().names[0] || 'Idle', t: 0, play: true, range: false });
}
function show(anim, o = {}) { Object.assign(S, { anim, t: 0, view: 'native', play: true, range: false, ...o }); drawAll(); }
function step(by) {
  const a = S.set && S.set.anims.get(S.anim);
  if (!a || S.view !== 'native') return;
  const e = shownEntry(), s = strip(e, a.ticks), n = s.to - s.from + 1, f = ((now().frame - s.from + by) % n + n) % n;
  goTo(s.from + f);
}
function goTo(frame) {
  const e = shownEntry(), s = strip(e, S.set.ticks(S.anim)), i = Math.max(0, Math.min(s.to, frame) - s.from);
  S.play = false; S.t = s.ms.slice(0, i).reduce((a, b) => a + b, 0) + 0.01; drawMiddle();
}

// ---------------------------------------------------------------- the native preview
const list = (level = S.level) => (draft.get(level, S.dex, S.id)?.anims || []);
const chosenEntry = () => list()[S.entry] || null;
// all frames once, or only those of the chosen assignment
const shownEntry = () => { const e = S.range && chosenEntry(); return newEntry({ anim: S.anim, speed: 1, from: e ? e.from : 0, to: e ? e.to : -1 }); };
function now() {
  const e = shownEntry(), ticks = S.set.ticks(S.anim), len = Math.max(1, strip(e, ticks).len), t = S.loop ? S.t % len : Math.min(S.t, len);
  return { ...frameOf(e, ticks, t), len };
}
function autoSize(a) { const m = Math.max(a.w, a.h); return Math.max(2, Math.min(8, Math.floor(430 / m))); }
function drawStage() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  g.fillStyle = '#30343f'; g.fillRect(0, 0, W, W);
  const word = (t) => { g.fillStyle = '#a7adbb'; g.font = '18px system-ui'; g.textAlign = 'center'; g.fillText(t, W / 2, W / 2); };
  if (!S.set) { word(failed ? 'Not loaded' : 'Loading...'); return; }
  const a = S.set.anims.get(S.anim), s = S.size || autoSize(a), f = now().frame;
  if (S.guides) {
    g.strokeStyle = '#59607a'; g.lineWidth = 1; g.strokeRect(W / 2 - (a.w * s) / 2, W / 2 - (a.h * s) / 2, a.w * s, a.h * s);
    g.strokeStyle = '#f2c14e'; g.beginPath(); g.moveTo(40, W / 2 + S.set.ground * s); g.lineTo(W - 40, W / 2 + S.set.ground * s); g.stroke();
  }
  // the sheet's own frame, its middle in the middle: nothing is added
  if (!drawNative(g, S.set, S.anim, S.dir, f, W / 2, W / 2 + S.set.ground * s, s)) word('Loading...');
}
function describe() {
  if (!S.set) return [failed || 'Loading...'];
  const a = S.set.anims.get(S.anim), n = now(), t = a.ticks[n.frame];
  return [a.edit ? tag('EDITED for this game', 'mod') : tag('NATIVE: nothing added', 'raw'), ' ', el('b', { textContent: S.anim }), ` · frame ${n.frame + 1} of ${a.ticks.length} · ${t}/60 s (${Math.round(t * 1000 / 60)} ms) · all ${Math.round(a.ticks.reduce((x, y) => x + y, 0) * 1000 / 60)} ms`];
}
const LEVEL = { species: 'its own assignment', global: 'the one for all species', fallback: 'the written fallback', idle: 'nothing assigned fits: its Idle' };
function describeScene(seen) {
  if (!S.set) return [failed || 'Loading...'];
  if (!seen) return ['Loading...'];
  const why = seen.resting ? 'the wait before it starts again' : seen.by === 'hand' ? LEVEL[seen.level] : "the game's automatic choice";
  return [tag('AS IN THE GAME', 'game'), ' ', el('b', { textContent: seen.name }), ` · frame ${seen.frame + 1} · ${why}`, seen.added.length ? ` · added: ${seen.added.join(', ')}` : ' · nothing added'];
}
let last = 0, words = '';
function tick(at) {
  const dt = Math.min(250, at - (last || at)); last = at;
  if (S.play && S.set) S.t += dt * S.speed;
  let line;
  try {
    if (S.view === 'native') { drawStage(); line = describe(); } else {
      if (!S.set) { drawStage(); line = describe(); } else {
        scene.setup({ dex: S.dex, shiny: S.shiny, set: S.set, cfg: S.tab === 'review' && R.show === 'new' && R.cfg ? R.cfg : draft.cfg, id: S.id, yard: S.yard, spot: S.spot, dir: S.dir, moves: S.moves });
        line = describeScene(scene.draw(g, S.play ? dt * S.speed : 0));
      }
    }
  } catch (e) { line = [el('span', { className: 'bad', textContent: `This could not be drawn: ${e.message}` })]; }
  const text = line.map((x) => (x.textContent !== undefined ? x.textContent : x)).join('');
  if (text !== words) { words = text; $('what')?.replaceChildren(...line); mark(); }
  requestAnimationFrame(tick);
}
// the frame shown, in the strip
function mark() {
  if (!S.set || !$('strip')) return;
  const f = S.view === 'native' ? now().frame : -1;
  [...$('strip').children].forEach((b, i) => press(b, i === f));
}

// ---------------------------------------------------------------- left: species and animations
const pick = (sel, keep) => { const box = $(sel), top = box ? box.scrollTop : 0; keep(); if ($(sel)) $(sel).scrollTop = top; };
function speciesItems(find) {
  const q = find.trim().toLowerCase(), own = draft.cfg.species;
  const hits = DEX.slice(1, 152).map((d, i) => i + 1).filter((n) => !q || (/^\d+$/.test(q) ? String(n).startsWith(String(+q)) : DEX[n].name.toLowerCase().includes(q)));
  return hits.length ? hits.map((n) => {
    const b = el('button', { type: 'button', className: 'item', onclick: () => choose(n) }, el('span', { textContent: `${n} ${title(n)}` }), own[n] && tag(`${Object.keys(own[n]).length} own`, 'mod'));
    b.setAttribute('aria-selected', n === S.dex); return b;
  }) : [el('p', { className: 'note', textContent: '  No species by that name or number' })];
}
const fillSpecies = () => $('species').replaceChildren(...speciesItems(S.find));
function shownAnims() { return S.set.list.filter((a) => S.only === 'all' || (S.only === 'used') === used.has(a.name)); }
function animItems() {
  const set = S.set ? current().names : [];
  return !S.set ? [el('p', { className: 'note', textContent: failed || 'Loading...' })] : shownAnims().map((a) => {
    const u = used.get(a.name), b = el('button', { type: 'button', className: 'item', onclick: () => show(a.name), title: u ? `The game shows it now for: ${[...u].map(nameOf).join(', ')}` : IN_GAME.has(a.name) ? 'The game has it but does not show it for this species' : 'New: the game did not have this one' },
      el('span', { textContent: a.name }), set.includes(a.name) && tag('set', 'mod'), el('small', { textContent: `${a.edit ? 'edited · ' : a.of ? `same as ${a.of} · ` : ''}${a.ticks.length} fr · ${a.dirs} dir` }), u ? tag('in use', 'game') : tag('unused', 'raw'));
    b.setAttribute('aria-selected', a.name === S.anim); return b;
  });
}
const animFilter = (after) => el('select', { ariaLabel: 'Which animations', onchange: (e) => { S.only = e.target.value; after(); } }, opt('all', 'All', S.only), opt('used', 'In use now', S.only), opt('unused', 'Unused', S.only));
function drawLeft() {
  const find = el('input', { type: 'search', placeholder: 'Name or number', value: S.find, className: 'grow', ariaLabel: 'Find a species', oninput: (e) => { S.find = e.target.value; fillSpecies(); }, onkeydown: (e) => { if (e.key === 'Enter') $('species').querySelector('button')?.click(); } });
  const typing = document.activeElement?.type === 'search';
  pick('species', () => pick('anims', () => {
    $('left').replaceChildren(
      el('div', { className: 'row' }, find, el('label', {}, el('input', { type: 'checkbox', checked: S.shiny, onchange: (e) => choose(S.dex, e.target.checked) }), 'Shiny')),
      el('div', { id: 'species', className: 'list' }),
      el('div', { className: 'row' }, el('h2', { className: 'grow', textContent: S.set ? `${title(S.dex)}: ${S.set.list.length} animations` : title(S.dex) }),
        animFilter(drawLeft)),
      el('div', { id: 'anims', className: 'list' }, animItems()));
    fillSpecies();
    if (typing) { const f = $('left').querySelector('input[type=search]'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
  }));
}

// ---------------------------------------------------------------- middle: the preview and its controls
function skip(by) { const all = shownAnims(), i = all.findIndex((a) => a.name === S.anim); if (all.length) show(all[(i + by + all.length) % all.length].name); }
const BY = { species: () => `your choice for ${title(S.dex)}`, global: () => 'your choice for all species', fallback: (c) => (c.from !== S.id ? `not set: the same as ${nameOf(c.from)}` : 'your fallback'), idle: () => 'nothing you set fits', auto: () => 'automatic: nothing set by you' };
function nowSet() {  // the line that says what is set, whatever is being watched
  const c = S.set && current(), box = el('div', { id: 'nowset' });
  if (!c) return box;
  const seen = c.names.includes(S.anim), gone = [...new Set(c.missing.map((m) => m.anim))];
  box.append(el('div', { className: 'row' }, el('b', { textContent: `${nameOf(S.id)} is set to:` }), c.names.map((n) => press(btn(n, () => { Object.assign(S, { anim: n, t: 0, play: true, range: false, entry: Math.max(0, list().findIndex((e) => e.anim === n)) }); drawAll(); }), n === S.anim)), tag(BY[c.level](c), c.level === 'auto' ? 'raw' : c.level === 'idle' ? 'bad' : 'game')));
  const notes = [c.names.length > 1 && (c.pick === 'first' ? 'Always the first.' : c.level === 'auto' ? 'It changes between these.' : 'One of these by chance, each time.'), gone.length && `${title(S.dex)} does not have ${gone.join(', ')}.`, !seen && `You are watching ${S.anim}, which is not set for this.`].filter(Boolean);
  if (notes.length) box.append(el('p', { className: `note${seen ? '' : ' other'}`, textContent: notes.join(' ') }));
  const in_ = (level) => list(level).some((e) => e.anim === S.anim);
  box.append(el('div', { className: 'row use' }, !in_('species') && btn(`Use ${S.anim} for ${title(S.dex)}`, () => addShown('species'), { id: 'addown', className: seen ? '' : 'yes' }), !in_('global') && btn('For all Pokemon', () => addShown('global'), { id: 'addall' }),
    !seen && list('species').length > 0 && btn('Add as a second', () => addShown('species', true), { id: 'addmore' })));
  return box;
}
function drawMiddle() {
  if (S.tab === 'review') {
    const parts = [reviewBox()].flat(), box = $('stagebox') || el('div', { id: 'stagebox' }, stage);
    $('middle').replaceChildren(parts[0], ...(R.at ? [box, parts[1]] : [])); words = ''; return;
  }
  const native = S.view === 'native', a = S.set && S.set.anims.get(S.anim), act = activity(S.id), e = chosenEntry();
  const fits = e && e.anim === S.anim && (e.from > 0 || e.to >= 0);
  const top = el('div', { className: 'row' }, press(btn('Native animation', () => { S.view = 'native'; drawMiddle(); drawRight(); }), native), press(btn('As in the game', () => { S.view = 'game'; S.play = true; scene.key = ''; drawMiddle(); drawRight(); }), !native));
  const controls = el('div', { className: 'row' },
    btn('⏮', () => skip(-1), { className: 'big', ariaLabel: 'Previous animation', disabled: !native || !a }),
    btn('−1', () => step(-1), { className: 'big', ariaLabel: 'One frame back', disabled: !native || !a }),
    btn(S.play ? 'Pause' : 'Play', () => { if (!S.play && native && !S.loop && now().done) S.t = 0; S.play = !S.play; drawMiddle(); }, { className: 'big grow', id: 'playpause' }),
    btn('+1', () => step(1), { className: 'big', ariaLabel: 'One frame forward', disabled: !native || !a }),
    btn('⏭', () => skip(1), { className: 'big', ariaLabel: 'Next animation', disabled: !native || !a }),
    btn('Restart', () => { S.t = 0; S.play = true; scene.key = ''; drawMiddle(); }, { className: 'big' }));
  const dirs = el('div', { className: 'row play', role: 'group', ariaLabel: 'Direction' }, ARROW.map((x, i) => press(btn(x, () => { S.dir = i; drawMiddle(); }, { ariaLabel: `Facing ${WAY[i]}`, className: 'big', disabled: native ? !a || (i > 0 && i >= a.dirs) : !!act.gear || !!act.battle || act.id === 'walk' }), i === (native && a && S.dir >= a.dirs ? 0 : S.dir))));
  const more = el('div', { className: 'row play' },
    el('label', {}, 'Speed', el('select', { id: 'speed', onchange: (x) => { S.speed = +x.target.value; } }, [0.1, 0.25, 0.5, 0.71, 1, 1.5, 2, 3].map((v) => opt(v, v === 1 ? '1 (native)' : v === 0.71 ? "0.71 (the game's pace)" : String(v), S.speed)))),
    native && el('label', {}, el('input', { type: 'checkbox', id: 'loop', checked: S.loop, onchange: (x) => { S.loop = x.target.checked; S.t = 0; S.play = true; drawMiddle(); } }), 'Loop'),
    native && el('label', {}, 'Size', el('select', { onchange: (x) => { S.size = +x.target.value; } }, opt(0, 'Fit', S.size), [2, 3, 4, 5, 6, 8].map((v) => opt(v, `${v}x`, S.size)))),
    native && el('label', {}, el('input', { type: 'checkbox', checked: S.guides, onchange: (x) => { S.guides = x.target.checked; } }), 'Frame and ground'),
    native && fits && el('label', {}, el('input', { type: 'checkbox', checked: S.range, onchange: (x) => { S.range = x.target.checked; S.t = 0; drawMiddle(); } }), 'Only the assigned frames'),
    !native && act.gear && act.gear !== 'feeder' && el('label', {}, el('input', { type: 'checkbox', checked: S.yard, onchange: (x) => { S.yard = x.target.checked; } }), 'Pasture size'),
    !native && (act.gear || act.battle) && btn(act.battle ? 'Other side' : 'Another spot', () => { S.spot++; }),
    !native && (act.battle || (act.gear && act.gear !== 'feeder')) && el('label', {}, el('input', { type: 'checkbox', checked: S.moves, onchange: (x) => { S.moves = x.target.checked; } }), act.battle ? "The game's movement" : 'The piece moves'));
  const stripBox = el('div', { id: 'strip', className: 'play' });
  const info = el('p', { className: 'note play' });
  if (native && a) {
    info.textContent = `Source: ${a.src} (PMD SpriteCollab, CC BY-NC 4.0)${a.edit ? ', edited for this game' : ''}${a.of ? `, a copy of ${a.of}` : ''}${a.hit !== null ? ` · its blow lands on frame ${a.hit + 1}` : ''} · now in the game: ${used.has(a.name) ? [...used.get(a.name)].map(nameOf).join(', ') : 'not used'}`;
    const draw = () => { if (!stripBox.isConnected || !S.set) return; const s = e && e.anim === S.anim ? strip(e, a.ticks) : null, row = S.set.row(S.anim, S.dir), img = S.set.sheet(S.anim)?.img; if (!img) return;
      stripBox.replaceChildren(...a.ticks.map((t, i) => { const c = el('canvas', { width: a.w, height: a.h }); c.getContext('2d').drawImage(img, i * a.w, row * a.h, a.w, a.h, 0, 0, a.w, a.h); return el('button', { type: 'button', className: s && i >= s.from && i <= s.to ? 'in' : '', ariaLabel: `Frame ${i + 1}`, onclick: () => goTo(i) }, c, `${i + 1}`); })); mark(); };
    S.set.load(S.anim).then(draw);
  } else if (!native) {
    const ms = LASTS[S.id];
    info.textContent = `${act.name}: ${act.where ? `${act.where}. ` : ''}${ms ? `The game shows it for about ${(ms / 1000).toFixed(1)} s; a longer animation is cut there.` : act.gear ? 'It goes on for the whole session.' : 'It goes on for as long as it lasts.'} Choosing here never changes that time.`;
  }
  const box = $('stagebox') || el('div', { id: 'stagebox' }, stage);
  $('middle').replaceChildren(reviewButton() || '', nowSet(), top, box, el('div', { id: 'what' }), controls, dirs, more, stripBox, info);
  words = '';
}
// what is being watched becomes the one for this activity, instead of what was there; more: next to it, by chance
function addShown(level, more = false) {
  const was = list(level), e = newEntry({ anim: S.anim, speed: S.speed === 1 && was.length ? was[0].speed : S.speed, loop: !LASTS[S.id] && !['gear.bag', 'gear.dummy'].includes(S.id) });
  draft.edit(level, S.dex, S.id, (a) => { a.anims = more ? [...a.anims, e] : [e]; });
  S.level = level; S.entry = list().length - 1;
  const own = level === 'global' && draft.get('species', S.dex, S.id)?.anims.length;
  say(`${nameOf(S.id)}: ${S.anim} ${more ? 'too, by chance' : 'is set'} for ${level === 'global' ? 'all Pokemon' : title(S.dex)}${own ? `. ${title(S.dex)} keeps its own` : ''}`);
  changed();
}

// ---------------------------------------------------------------- right: activities
const has = (n) => (S.set ? S.set.has(n) : !!index[S.dex]?.[n]);
const support = (anim) => Object.values(index).filter((t) => t[anim]).length;
function statusOf(id) {  // what this species shows for it
  const r = resolve(draft.cfg, S.dex, id, has);
  if (!r) { const n = autoNames(id); return { text: `automatic${n.length ? `: ${n.slice(0, 2).join(' / ')}${n.length > 2 ? '...' : ''}` : ''}`, cls: 'raw' }; }
  const names = r.entries.map((e) => e.anim).join(' / ');
  if (r.level === 'idle') return { text: `${r.missing[0]?.anim || 'It'} missing: Idle`, cls: 'bad' };
  return { text: `${r.level === 'species' ? 'own' : r.level === 'global' ? 'all' : r.from !== id ? `like ${nameOf(r.from)}` : 'fallback'}: ${names}`, cls: 'game', missing: r.missing };
}
function autoNames(id) { return S.set && used.by ? used.by.get(id).filter((n, _, all) => n !== 'Idle' || all.length === 1) : []; }
const isNew = (id) => draft.modified('global', 0, id) || draft.modified('species', S.dex, id);
const actItems = () => GROUPS.flatMap((gr) => [el('h3', { textContent: gr }), ...ACTIVITIES.filter((a) => a.group === gr).map((a) => {
    const st = statusOf(a.id), b = el('button', { type: 'button', className: 'item', onclick: () => { Object.assign(S, { id: a.id, spot: 0 }); showSet(); drawAll(); } }, el('span', { textContent: a.name }), tag(st.text, st.cls), isNew(a.id) && tag('changed', 'mod'));
    b.setAttribute('aria-selected', a.id === S.id); return b;
  })]);
function drawRight() {
  const act = activity(S.id), items = actItems();
  pick('acts', () => {
    $('right').replaceChildren(el('h2', { textContent: `Activities, as ${title(S.dex)} shows them` }), el('div', { id: 'acts', className: 'list', style: 'max-height:36vh;padding:0 8px' }, items), editor(act), files());
  });
}
function editor(act) {
  const own = S.level === 'species', as = draft.get(S.level, S.dex, S.id), entries = as?.anims || [], who = own ? title(S.dex) : 'all species';
  S.entry = Math.max(0, Math.min(S.entry, entries.length - 1));
  const set = (o) => { draft.set(S.level, S.dex, S.id, S.entry, o); changed(); }, edit = (fn) => { draft.edit(S.level, S.dex, S.id, fn); changed(); };
  const r = resolve(draft.cfg, S.dex, S.id, has), miss = r ? r.missing : [];
  const box = el('div', { className: 'box', id: 'editor' }, el('h2', { textContent: act.name }), act.where && el('p', { className: 'note', textContent: act.where }),
    act.like && el('p', { className: 'note', textContent: `Not set: it does the same as ${nameOf(act.like)}.` }),
    el('div', { className: 'row' }, press(btn('All species', () => { showSet('global'); drawAll(); }), !own), press(btn(`Only ${title(S.dex)}`, () => { showSet('species'); drawAll(); }), own), draft.modified(S.level, S.dex, S.id) && tag('changed', 'mod')),
    miss.length > 0 && el('p', { className: 'note bad', id: 'missing', textContent: `${title(S.dex)} does not have ${[...new Set(miss.map((m) => m.anim))].join(', ')}. It shows ${r.level === 'idle' ? 'its Idle' : r.entries.map((e) => e.anim).join(' / ')} instead${r.level === 'idle' ? '; you can write down a fallback, or give it its own' : ''}.` }));
  if (!entries.length) box.append(el('p', { className: 'note', textContent: `Nothing assigned for ${who}. Choose an animation in the list, watch it, then press "Use" above it.` }));
  box.append(...entries.map((e, i) => {
    const n = support(e.anim);
    return el('div', { className: 'row', style: 'margin-top:6px' }, press(btn(`${e.anim}${has(e.anim) ? '' : ' (not in this species)'}`, () => { S.entry = i; if (has(e.anim)) show(e.anim); else drawAll(); }, { className: 'grow' }), i === S.entry), !own && el('small', { className: 'note', textContent: `${n} of 151` }), btn('Remove', () => { draft.remove(S.level, S.dex, S.id, i); changed(); }));
  }));
  if (entries.length > 1) box.append(el('div', { className: 'row', style: 'margin-top:8px' }, el('label', {}, 'Which one', el('select', { onchange: (x) => edit((a) => { a.pick = x.target.value; }) }, opt('random', 'By chance, each time', as.pick), opt('first', 'Always the first it has', as.pick)))));
  const e = entries[S.entry];
  if (e) box.append(entryForm(e, set, act));
  if (!own || as?.fallback) box.append(fallbacks(as, edit, own));
  if (act.gear && act.id !== 'gear.course') box.append(placing(act, as));
  box.append(el('div', { className: 'row', style: 'margin-top:10px' }, btn('Reset this activity', () => { draft.resetActivity(S.level, S.dex, S.id); say(`${act.name}: back to the published one for ${who}`); changed(); }, { disabled: !draft.modified(S.level, S.dex, S.id) })));
  return box;
}
function number(label, value, o, set) { return el('label', {}, label, el('input', { type: 'number', inputMode: 'decimal', value, ...o, onchange: (x) => { if (x.target.value !== '' && Number.isFinite(+x.target.value)) set(+x.target.value); else drawRight(); } })); }
function entryForm(e, set, act) {
  const a = S.set && S.set.anims.get(e.anim), n = a ? a.ticks.length : 0, shown = S.set && S.view === 'native' && S.anim === e.anim;
  return el('div', {}, el('h3', { textContent: `How ${e.anim} plays` }),
    el('div', { className: 'grid' },
      number('Speed (1 = native)', e.speed, { min: 0.1, max: 4, step: 0.05 }, (v) => set({ speed: v })),
      el('label', {}, 'Direction', el('select', { onchange: (x) => set({ dir: +x.target.value }) }, opt(-1, 'The way it faces', e.dir), DIRS.map((_, i) => opt(i, `Always ${WAY[i]}`, e.dir)))),
      number(`First frame${n ? ` (1-${n})` : ''}`, e.from + 1, { min: 1, max: n || 99 }, (v) => set({ from: Math.max(0, v - 1), ...(e.to >= 0 && e.to < v - 1 ? { to: v - 1 } : {}) })),
      number('Last frame', e.to < 0 ? n || '' : e.to + 1, { min: 1, max: n || 99 }, (v) => set({ to: n && v >= n ? -1 : Math.max(e.from, v - 1) })),
      number('Times in a row', e.reps, { min: 1, max: 99 }, (v) => set({ reps: v })),
      number('Pause between (ms)', e.pause, { min: 0, max: 10000, step: 50 }, (v) => set({ pause: v })),
      el('label', {}, 'Afterwards', el('select', { onchange: (x) => set({ loop: x.target.value === 'loop', idle: x.target.value !== 'stay' }) }, opt('idle', 'Back to Idle', e.loop ? 'loop' : e.idle ? 'idle' : 'stay'), opt('stay', 'Stay on the last frame', e.loop ? 'loop' : e.idle ? 'idle' : 'stay'), opt('loop', 'Start again (loop)', e.loop ? 'loop' : e.idle ? 'idle' : 'stay'))),
      act.battle && ['fight.attack', 'fight.charged', 'fight.hurt', 'fight.dodge'].includes(act.id) && number("The game's own movement (%)", e.shift, { min: 0, max: 100, step: 10 }, (v) => set({ shift: v }))),
    shown && el('div', { className: 'row', style: 'margin-top:8px' }, btn('First = shown frame', () => { const f = now().frame; set({ from: f, ...(e.to >= 0 && e.to < f ? { to: f } : {}) }); }), btn('Last = shown frame', () => { const f = now().frame; set({ to: f === n - 1 ? -1 : f, ...(e.from > f ? { from: f } : {}) }); })),
    act.battle && el('p', { className: 'note', textContent: 'The game moves both about in a fight (running in, flinching). At 0% only the native animation moves.' }));
}
function fallbacks(as, edit, own) {
  const fb = as?.fallback || [], names = [...new Set(Object.values(index).flatMap((t) => Object.keys(t)))].sort();
  return el('div', {}, el('h3', { textContent: own ? 'If it has none of these' : 'For species that have none of these' }),
    el('div', { className: 'row' }, fb.map((n, i) => btn(`${n} ✕`, () => edit((a) => a.fallback.splice(i, 1)), { ariaLabel: `Remove the fallback ${n}` })),
      el('select', { ariaLabel: 'Add a fallback', onchange: (x) => { if (x.target.value) edit((a) => { a.fallback = [...(a.fallback || []), x.target.value]; }); } }, opt('', fb.length ? 'then...' : 'Idle (add another first)', ''), names.filter((n) => !fb.includes(n)).map((n) => opt(n, `${n} (${support(n)})`, '')))));
}
function placing(act, as) {
  const p = { ...newPlace(), ...as?.place }, set = (o) => { draft.place(S.level, S.dex, S.id, o); S.view = 'game'; changed(); }, e = resolve(draft.cfg, S.dex, S.id, has)?.entries[0], a = S.set && e && S.set.anims.get(e.anim);
  const hits = ['gear.bag', 'gear.dummy'].includes(act.id), land = hits && a && a.hit !== null && a.hit >= strip(e, a.ticks).from ? Math.round(strip({ ...e, to: Math.max(e.from, a.hit) }, a.ticks).len - (a.ticks[a.hit] * 1000 / 60) / e.speed) : -1;
  return el('div', {}, el('h3', { textContent: 'At the equipment (sprite pixels)' }), el('div', { className: 'grid' },
    number('Away from the piece', p.dx, { min: -60, max: 60 }, (v) => set({ dx: v })), number('Lower (+) or higher (−)', p.dy, { min: -60, max: 60 }, (v) => set({ dy: v })),
    el('label', {}, 'Facing', el('select', { onchange: (x) => set({ way: x.target.value }) }, opt('auto', 'As the game has it', p.way), DIRS.map((d, i) => opt(d, WAY[i], p.way)))),
    el('label', {}, 'Drawn', el('select', { onchange: (x) => set({ layer: x.target.value }) }, opt('auto', 'By how near it is', p.layer), opt('front', 'In front of the piece', p.layer), opt('behind', 'Behind the piece', p.layer))),
    hits && number('The piece answers after (ms, −1: as now)', p.hit, { min: -1, max: 1100, step: 10 }, (v) => set({ hit: v }))),
  land >= 0 && land <= 1100 && btn(`Answer when ${e.anim} lands its blow (${land} ms)`, () => set({ hit: land }), { style: 'margin-top:8px' }),
  hits && el('p', { className: 'note', textContent: `Every ${act.id === 'gear.bag' ? '2.3' : '2.8'} s the animation starts again (unless it loops).` }));
}

// ---------------------------------------------------------------- the file
// ---- looking through the suggestions, one at a time
let offers = [];
const R = { kind: 'all', at: null, cfg: null, show: 'new', past: [], later: new Set() };
const KINDS = { all: 'All', idle: 'Idles', 'fight.charged': 'Charged attacks' };
const waiting = () => { const l = draft.open(offers).filter((s) => R.kind === 'all' || s.ids[0] === R.kind); return [...l.filter((s) => !R.later.has(s)), ...l.filter((s) => R.later.has(s))]; };
async function review(s = waiting()[0] || null) {
  Object.assign(R, { at: s, show: 'new', cfg: s && draft.withThis(s) }); S.tab = 'review';
  if (!s) { drawAll(); return; }
  Object.assign(S, { id: s.ids[0], spot: 0, dir: 0 });
  await choose(s.dex);
  if (R.at !== s || S.tab !== 'review') return;
  Object.assign(S, { id: s.ids[0], anim: s.entry.anim, view: 'game', play: true, speed: 1, moves: true }); scene.key = ''; drawAll();
}
function leaveReview(tab = 'play') { S.tab = tab; S.view = 'native'; R.at = null; showSet(); drawAll(); scrollTo(0, 0); }
function reviewBox() {
  const s = R.at, left = waiting(), box = el('div', { id: 'review' });
  box.append(el('div', { className: 'row' }, el('b', { className: 'grow', textContent: left.length ? `${left.length} left` : 'Nothing left to look through' }),
    el('select', { id: 'kind', ariaLabel: 'Which suggestions', onchange: (x) => { R.kind = x.target.value; review(); } }, Object.entries(KINDS).map(([k, t]) => opt(k, t, R.kind))), btn('Close', () => leaveReview())));
  const back = btn('Back', () => { const p = R.past.pop(); if (p.kept) draft.change((c) => { for (const id of p.kept) delete c.species[p.s.dex]?.[id]; }); else draft.answer(p.s, false); changed(); review(p.s); }, { disabled: !R.past.length, id: 'rback' });
  if (!s) { box.append(el('p', { className: 'note', textContent: 'Everything here has your answer, or something you set yourself.' }), el('div', { className: 'row' }, back)); return box; }
  const was = current(s.ids[0]).names, flip = (v) => { R.show = v; S.anim = v === 'new' ? s.entry.anim : was[0] || 'Idle'; scene.key = ''; drawAll(); };
  const done = (kept) => { R.past.push({ s, kept }); R.later.delete(s); changed(); review(); };
  box.append(el('h2', { textContent: `${title(s.dex)}: ${s.ids.map(nameOf).join(' and ')}` }), el('p', { className: 'note', textContent: `${s.why}.` }),
    el('div', { className: 'row two' }, press(btn(`Old: ${was[0] || 'Idle'}`, () => flip('old'), { id: 'rold' }), R.show === 'old'), press(btn(`New: ${s.entry.anim}`, () => flip('new'), { id: 'rnew' }), R.show === 'new')));
  const all = btn(`Keep all ${left.length} new`, () => { if (!all.dataset.armed) { all.dataset.armed = 1; all.textContent = 'Press again to confirm'; setTimeout(() => { delete all.dataset.armed; all.textContent = `Keep all ${left.length} new`; }, 3000); return; } draft.keep(left); R.past = []; say(`${left.length} kept. Undo in Save / export takes them all back.`); changed(); review(); }, { id: 'rall' });
  return [box, el('div', { id: 'answers' },
    el('div', { className: 'row two' }, btn('Keep old', () => { draft.answer(s, true); done(null); }, { id: 'rno' }), btn('Keep new', () => { const ids = draft.free(s); draft.keep([s]); done(ids); }, { id: 'ryes', className: 'yes' })),
    el('div', { className: 'row two' }, btn('Change it myself', () => { S.id = s.ids[0]; leaveReview(); if ($('pickers').getClientRects().length) openSheet('anims'); }, { id: 'rchange' }), btn('Later', () => { R.later.delete(s); R.later.add(s); review(); }, { id: 'rlater', disabled: left.length < 2 })),
    el('div', { className: 'row two' }, back, all))];
}
const reviewButton = () => { const n = draft.open(offers).length; return n > 0 && S.tab !== 'review' && btn(`Look through ${n} suggestions`, () => review(), { id: 'startreview', className: 'yes' }); };

let copied = '';
function files() {
  const all = draft.changes(), mine = Object.keys(draft.cfg.species[S.dex] || {}).length;
  const sure = (label, fn, o = {}) => { const b = btn(label, () => { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Press again to confirm'; setTimeout(() => { delete b.dataset.armed; b.textContent = label; }, 3000); } else fn(); }, o); return b; };
  const paste = el('textarea', { id: 'json', ariaLabel: 'Configuration as JSON', placeholder: 'Paste a configuration here to import it', value: copied });
  const load = (text) => { try { const p = draft.import(text); say(p.length ? `Imported. Left out: ${p.slice(0, 3).join('; ')}${p.length > 3 ? '...' : ''}` : 'Imported'); copied = ''; changed(); } catch (e) { say(`${e.message}. Nothing was changed.`, true); } };
  const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (x) => { const f = x.target.files[0]; if (f) load(await f.text()); } });
  return el('div', { className: 'box', id: 'files' }, el('h2', { textContent: 'Configuration' }),
    el('p', { className: 'note', textContent: `Every change is saved in this browser by itself, for all species together. ${all.length ? `${all.length} assignment${all.length > 1 ? 's' : ''} changed from the published game` : 'So far it is the same as the published game'}.` }),
    el('label', { className: 'live' }, el('input', { type: 'checkbox', id: 'live', checked: draft.live, onchange: (x) => { draft.live = x.target.checked; say(draft.live ? 'Your real game shows your choices now' : 'Your real game is back to the published animations'); drawRight(); } }), 'Use my choices in my real game'),
    el('p', { className: 'note', textContent: `${draft.live ? 'Your real game in this browser shows every change you make here.' : 'Your real game shows the published animations.'} The test game always shows your choices. Only looks change, never your save.` }),
    draft.problem && el('p', { className: 'note bad', textContent: draft.problem }),
    all.length > 0 && el('details', {}, el('summary', { textContent: 'What changed' }), el('div', {}, all.map((c) => btn(`${nameOf(c.id)}: ${c.dex ? title(c.dex) : 'all species'}`, () => { S.id = c.id; if (c.dex && c.dex !== S.dex) choose(c.dex, S.shiny, c.level); else { showSet(c.level); drawAll(); } }, { style: 'margin:3px 4px 0 0' })))),
    el('h3', { textContent: 'Undo and backup' }),
    el('div', { className: 'row', style: 'margin-top:8px' }, btn('Undo', () => { draft.undo(); changed(); }, { disabled: !draft.undos.length }),
      btn('Export file', () => { const a = el('a', { href: URL.createObjectURL(new Blob([draft.export()], { type: 'application/json' })), download: 'anims.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); say('anims.json was downloaded'); }),
      btn('Copy', async () => { copied = draft.export(); try { await navigator.clipboard.writeText(copied); say('Copied'); } catch { say('Copy it from the box below'); } drawRight(); }), btn('Import file', () => file.click()), file),
    paste, el('div', { className: 'row' }, btn('Import what is in the box', () => load(paste.value))),
    el('h3', { textContent: 'Start over' }),
    el('div', { className: 'row' }, sure(`Reset ${title(S.dex)}'s own (${mine})`, () => { draft.resetSpecies(S.dex); changed(); }), sure('Restore the published defaults', () => { draft.restore(); say('Restored. Undo brings the draft back.'); changed(); })));
}

// ----------------------------------------------------------------
function changed() { scene.cfg = null; if (draft.problem) say(draft.problem, true); else { $('saved').textContent = ''; setTimeout(() => { $('saved').textContent = '✓ Saved'; }, 120); } drawAll(); }
function drawTabs() {
  const T = [['play', 'Play'], ['assign', 'Assign'], ['file', 'Save / export']];
  if (S.tab !== 'review' && !T.some(([id]) => id === S.tab)) S.tab = 'play';
  document.body.dataset.tab = S.tab;
  $('tabs').replaceChildren(...T.map(([id, name]) => press(btn(name, () => { if (S.tab === 'review') { leaveReview(id); return; } S.tab = id; drawTabs(); remember(); scrollTo(0, 0); }), S.tab === id)));
  // on a phone each list is one closed row; it opens over the page and closes when something is chosen
  const isSet = S.set && current().names.includes(S.anim);
  const row = (kind, label, value, mark) => el('button', { type: 'button', className: 'picker', onclick: () => openSheet(kind) }, el('small', { textContent: label }), el('span', { textContent: value }), mark, el('span', { textContent: '▾', ariaHidden: 'true' }));
  $('pickers').replaceChildren(row('species', 'Pokemon', `${S.dex} ${title(S.dex)}`), row('acts', 'Activity', nameOf(S.id)), row('anims', 'Animation', S.anim, S.set && tag(isSet ? 'set' : 'not set', isSet ? 'game' : 'mod')));
}
const closeSheet = () => { $('sheet').hidden = true; $('sheet').replaceChildren(); document.body.classList.remove('sheeted'); };
function openSheet(kind) {
  const box = el('div', { id: 'sheetlist' }), find = el('input', { type: 'search', placeholder: { species: 'Search by name or number', anims: 'Search animations', acts: 'Search activities' }[kind], ariaLabel: 'Search', autocomplete: 'off', className: 'grow', enterKeyHint: 'go' });
  const fill = () => {
    let items = kind === 'species' ? speciesItems(find.value) : kind === 'anims' ? animItems() : actItems();
    const q = find.value.trim().toLowerCase();
    if (q && kind !== 'species') items = items.filter((b) => b.classList.contains('item') && b.firstChild.textContent.toLowerCase().includes(q));
    box.replaceChildren(...(items.length ? items : [el('p', { className: 'note', textContent: 'Nothing by that name' })])); box.scrollTop = 0;
  };
  find.oninput = fill;
  find.onkeydown = (e) => { if (e.key === 'Enter') box.querySelector('.item')?.click(); };
  box.addEventListener('click', (e) => { if (e.target.closest('.item')) closeSheet(); });
  $('sheet').replaceChildren(el('div', { className: 'row' }, find, btn('Close', closeSheet)),
    kind === 'species' ? el('label', {}, el('input', { type: 'checkbox', checked: S.shiny, onchange: (e) => { choose(S.dex, e.target.checked); } }), 'Shiny') : kind === 'anims' ? animFilter(fill) : '', box);
  $('sheet').hidden = false; document.body.classList.add('sheeted'); fill();
  const at = box.querySelector('[aria-selected=true]');
  if (at) box.scrollTop = Math.max(0, at.offsetTop - box.offsetTop - box.clientHeight / 3);
}
function drawAll() { drawTabs(); drawLeft(); drawMiddle(); drawRight(); remember(); }
function reveal(...ids) { for (const id of ids) { const b = $(id), it = b?.querySelector('[aria-selected=true]'); if (it) b.scrollTop = Math.max(0, it.offsetTop - b.offsetTop - b.clientHeight / 3); } }

async function start() {
  stage = el('canvas', { id: 'stage', width: W, height: W }); g = stage.getContext('2d');
  stage.setAttribute('aria-label', 'Animation preview');
  const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} is missing`); return r.json(); };
  let published = emptyConfig(), note = '';
  try { published = await json('anims.json'); draft = new Draft(localStorage, published); } catch (e) { draft = new Draft(localStorage); note = `The published configuration could not be read (${e.message})`; }
  try { index = await json('mons/native.json'); } catch { note = 'The list of all species could not be read'; }
  try { const o = await json('suggest.json'); offers = o.items.filter((s) => index[s.dex]?.[s.entry.anim] && s.ids.every(activity)); const done = draft.asked(o.asked || []); if (done.length) note = `${done.map((s) => `${title(s.dex)}: ${s.entry.anim} is set for ${nameOf(s.ids[0])}`).join('. ')}, as you asked.`; const n = draft.withdraw(o.withdrawn || []); if (n) note = `${n} Swing choice${n > 1 ? 's' : ''} taken out, as you asked. What fits better is in the suggestions.`; } catch { /* none to offer */ }
  try { const v = JSON.parse(localStorage.getItem('studio:view')); if (v && DEX[v.dex] && activity(v.id)) Object.assign(S, v); if (S.tab === 'review') S.tab = 'play'; } catch { /* starts at Pikachu */ }
  say(note || draft.problem || (draft.live ? 'Changes save by themselves. Your real game shows them.' : 'Changes save by themselves. The test game shows them.'), !!(draft.problem || (note && !/as you asked/.test(note))));
  requestAnimationFrame(tick);
  window.__studioPage = { S, R, draft, offers, review, scene, choose, now };
  try { navigator.storage?.persist?.(); } catch { /* the browser may tidy up some day: there is the backup */ }
  await choose(S.dex, S.shiny);
  reveal('species', 'anims', 'acts');
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('sheet').hidden) { closeSheet(); return; }
  if (S.tab === 'review') return;
  if (/INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY/.test(e.target.tagName) && !(e.target.tagName === 'BUTTON' && e.key.startsWith('Arrow'))) return;
  if (e.key === ' ') { e.preventDefault(); $('playpause')?.click(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
});
start().catch((e) => say(`The studio could not start: ${e.message}`, true));
