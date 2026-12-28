// Compiled code runs straight from the flash instead of from a copy in memory. The engine can do that if every name has the same
// number in the file as in the running game. So all names of all files are in one list (names.bin, made by host 'compile'), and they
// get their numbers before anything else does. Put behind the engine by engine.py, which also makes the engine use js_rom_names.
static FILE *js_rom_list; static uint8_t *js_rom_seen; static uint32_t js_rom_seen_n;
static void js_rom_note(JSRuntime *rt, uint32_t atom, int type) {  // host: a name that a compiled file uses
    if (!js_rom_list || type != JS_ATOM_TYPE_STRING) return;
    if (atom >= js_rom_seen_n) { js_rom_seen = realloc(js_rom_seen, atom + 1000); memset(js_rom_seen + js_rom_seen_n, 0, atom + 1000 - js_rom_seen_n); js_rom_seen_n = atom + 1000; }
    if (js_rom_seen[atom]) return;
    js_rom_seen[atom] = 1;
    JSAtomStruct *p = rt->atom_array[atom]; uint16_t n = p->len | (p->is_wide_char ? 0x8000 : 0);
    fwrite(&n, 2, 1, js_rom_list); fwrite(str8(p), 1, (size_t)p->len << p->is_wide_char, js_rom_list);
}
void JS_RomList(const char *file) { js_rom_list = fopen(file, "wb"); }
void JS_RomListEnd(void) { fclose(js_rom_list); js_rom_list = NULL; }
// right after JS_NewRuntime: false if the numbers are not the ones the files were made with
bool JS_RomNames(JSRuntime *rt, const uint8_t *b, size_t len) {
    const uint8_t *end = b + len; uint32_t i = 0;
    while (b < end) {
        uint16_t n; memcpy(&n, b, 2); b += 2; int wide = n >> 15; n &= 0x7fff; size_t z = (size_t)n << wide;
        JSString *s = js_alloc_string_rt(rt, n, wide); if (!s) return false;
        memcpy(str8(s), b, z); if (!wide) str8(s)[n] = 0;
        b += z; if (__JS_NewAtom(rt, s, JS_ATOM_TYPE_STRING) != JS_ATOM_END + i++) return false;
    }
    js_rom_names = i; return true;
}
