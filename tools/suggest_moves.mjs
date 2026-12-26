// The charged attack each species has in the game, for tools/suggest.py: JSON { dex: { move, fx, contact } }
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location = { search: '' };
const read = (f) => readFileSync(new URL(`../app/js/${f}`, import.meta.url), 'utf8'), { MOVES } = await import('../app/js/moves.js');
const contact = new Set(read('fightmove.js').match(/CONTACT = new Set\(\[([^\]]*)\]/)[1].match(/[\w-]+/g)), out = {};
for (const line of read('moves.js').match(/SETS = `([^`]*)`/)[1].trim().split('\n')) { const [n, , , id] = line.trim().split(/\s+/); out[n] = { move: MOVES[id].name, fx: MOVES[id].fx, contact: contact.has(MOVES[id].fx) }; }
process.stdout.write(JSON.stringify(out));
