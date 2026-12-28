# engine/quickjs-rom.c: the engine with PokeDevice/romnames.h (code that runs from the flash). engine.py <engine folder>
import sys, os
d = sys.argv[1]; t = open(d + '/quickjs-amalgam.c').read()
def put(was, now, n):
    global t
    assert t.count(was) == n, 'the engine changed: ' + was
    t = t.replace(was, now)
put('s->first_atom = JS_ATOM_END;', 's->first_atom = JS_ATOM_END + js_rom_names;', 2)
put('            bc_put_u8(s, type);\n            JS_WriteString(s, p);', '            js_rom_note(rt, atom, type);\n            bc_put_u8(s, type);\n            JS_WriteString(s, p);', 1)
put('static int JS_WriteObjectAtoms(BCWriterState *s)\n{', 'static void js_rom_note(JSRuntime *rt, uint32_t atom, int type);\nstatic int JS_WriteObjectAtoms(BCWriterState *s)\n{', 1)
t = 'static unsigned js_rom_names;  // how many names have fixed numbers\n' + t + '\n#include "../romnames.h"\n'
p = d + '/quickjs-rom.c'
if not os.path.exists(p) or open(p).read() != t: open(p, 'w').write(t)
