// The device's game on a computer, to look at its pictures: host <mons folder> then commands on stdin:
//   go <place> | tick <n> | shot <file.ppm> | tap x y | full <n> | lit | swipe x0 y0 x1 y1 | js <code> | time | compile <folder>
#include <chrono>
#include <fstream>
#include <iostream>
#include <sstream>
#include <cstdlib>
static int full_ = 0;  // "full n": the next n whole-screen pictures find no room, as on a board that is short of memory
static void *hostAlloc(size_t n) { if (n == 466 * 466 * 2 && full_ > 0) { full_--; return nullptr; } return malloc(n); }
#define BIG_ALLOC(n) hostAlloc(n)
#define BIG_FREE(p) free(p)
#include "PokeDevice/gamejs.h"
extern "C" void JS_RomList(const char *), JS_RomListEnd();
static double now_ = 1000; static std::string mons;
double platMs() { return now_; }
bool platCold() { return getenv("COLD"); } void platClock(double t) { printf("CLOCK %.0f\n", t); }
int platRoom(bool one) { return getenv("TIGHT") ? one ? 400 : 900 : 4000; }  // TIGHT: always short of memory
int platPlaces(bool) { return getenv("TIGHT") ? 0 : 1; }
size_t platSize(const char *) { return 300000; }
void platLog(const char *s) { std::cout << "LOG " << s << "\n"; }
bool platRead(const char *n, uint8_t **b, size_t *len) { std::string f = n; if (f.rfind("mons/", 0)) return false; std::ifstream i((f[5] == 'a' ? std::string(getenv("HOME")) + "/.local/share/esp/native" : mons) + f.substr(4), std::ios::binary); if (!i) return false; std::string s((std::istreambuf_iterator<char>(i)), {}); *len = s.size(); *b = (uint8_t *)malloc(s.size() + 1); memcpy(*b, s.data(), s.size()); return true; }
void platSave(const std::string &) {}
void platRestart() { platLog("restart"); }
static int64_t us() { return std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
void platTone(float hz, double at, float ms, float vol, bool soft) { printf("TONE %.0f Hz at %.0f for %.0f, %.3f%s\n", hz, at - now_, ms, vol, soft ? " soft" : ""); }
static uint16_t *other;  // two pictures in turn, as on the board; PLAIN paints everything at once, without comparing
static bool moved;
static void ticks(int n) { for (int i = 0; i < n; i++) { now_ += 50; if (!tick()) exit(1); if (rec) { std::swap(screenSurf->px, other); moved = rec->finish(screenSurf); if (!moved) std::swap(screenSurf->px, other); } } }
int main(int, char **v) {
  mons = v[1]; screenSurf = std::make_shared<Surf>(); screenSurf->make(466, 466, false); other = (uint16_t *)calloc(466 * 466, 2); if (!getenv("PLAIN")) { rec = new Rec(); rec->W = 466; } JSRuntimeOptions op = {}; op.version = JS_RUNTIME_OPTIONS_VERSION; op.random_bytes = [](void *, uint8_t *b, size_t n) -> int { memset(b, 7, n); return 0; }; op.realtime_clock = [](void *) -> int64_t { return 1798282800LL * 1000000000 + (int64_t)(now_ * 1e6); }; rt = JS_NewRuntime3(&op); JS_SetMaxStackSize(rt, 0);
  if (const char *n = getenv("NAMES")) { std::ifstream i(n, std::ios::binary); static std::string s((std::istreambuf_iterator<char>(i)), {}); if (!JS_RomNames(rt, (const uint8_t *)s.data(), s.size())) { puts("ERR names"); return 1; } }
  if (!startGame()) return 1; std::string l;
  while (std::getline(std::cin, l)) {
    std::istringstream s(l); std::string c, a; s >> c;
    if (c == "go") { s >> a; std::cout << call(("__go('" + a + "')").c_str()) << "\n"; } else if (c == "tick") { int n; s >> n; ticks(n); }
    else if (c == "js") { std::getline(s, a); std::cout << call(a.c_str()) << "\n"; }
    else if (c == "full") s >> full_;
    else if (c == "lit") { int n = 0; for (int y = 60; y < 400; y++) for (int x = 60; x < 400; x++) n += !screenSurf->px[y * 466 + x]; if (n > 340 * 340 / 10) { std::cout << "ERR the background is black (" << n * 100 / (340 * 340) << "%)\n"; } }
    else if (c == "tap") { int x, y; s >> x >> y; touchAt("pointerdown", x, y); ticks(1); touchAt("pointerup", x, y); ticks(1); }
    else if (c == "swipe") { int x, y, X, Y; s >> x >> y >> X >> Y; touchAt("pointerdown", x, y); for (int i = 1; i <= 4; i++) { ticks(1); touchAt("pointermove", x + (X - x) * i / 4, y + (Y - y) * i / 4); } touchAt("pointerup", X, Y); ticks(1); }
    else if (c == "shot") { s >> a; std::ofstream o(a, std::ios::binary); o << "P6 466 466 255\n"; for (int i = 0; i < 466 * 466; i++) { uint16_t p = screenSurf->px[i]; char q[3] = { (char)((p >> 11) * 255 / 31), (char)(((p >> 5) & 63) * 255 / 63), (char)((p & 31) * 255 / 31) }; o.write(q, 3); } }
    else if (c == "cost") { int64_t sum = 0, us0 = us(); int most = 0; for (int i = 0; i < 200; i++) { ticks(1); int k = 0; if (rec && moved) for (auto v : rec->prev.r) k += __builtin_popcount(v); sum += k; most = std::max(most, k); } printf("COST %.1f%% of the screen changes in a frame, most %.0f%%; %.2f ms here\n", sum / 200.0 / 9, most / 9.0, (us() - us0) / 2e8); fflush(stdout); }  // what has to be painted again
    else if (c == "what") { rec->spy = us; rec->spyOut = [](const char *t) { puts(t); }; ticks(1); rec->spy = nullptr; }  // one frame: every thing painted
    else if (c == "time") { opClock = us; memset(opN, 0, sizeof opN); memset(opT, 0, sizeof opT); int64_t t = us(); ticks(100); t = us() - t; printf("100 frames: %.1f us each;", t / 1e5); for (int i = 0; i < NOPS; i++) if (opN[i]) printf(" %s %u=%.0fus", OPS[i], opN[i] / 100, opT[i] / 1e5); puts(""); fflush(stdout); opClock = nullptr; }
    else if (c == "compile") { s >> a; bool first = !getenv("NAMES"); if (first) JS_RomList((a + "/names.bin").c_str()); for (int i = 0; i < PACK_N; i++) { std::string n = PACK[i].name; if (n.rfind("js/", 0) || n.back() != 's') continue; JSValue m = JS_Eval(cx, (const char *)PACK[i].data, PACK[i].len, n.c_str(), JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY); size_t z; uint8_t *b = JS_WriteObject(cx, &z, m, JS_WRITE_OBJ_BYTECODE | JS_WRITE_OBJ_STRIP_SOURCE | (getenv("KEEP_LINES") ? 0 : JS_WRITE_OBJ_STRIP_DEBUG)); std::ofstream(a + "/" + n.substr(3) + "c", std::ios::binary).write((char *)b, z); js_free(cx, b); } if (first) JS_RomListEnd(); }
  }
}
