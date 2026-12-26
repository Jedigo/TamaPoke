// TamaPoke web game on the Waveshare ESP32-S3-Touch-AMOLED-1.75C: SPEED TEST 1.
// Runs the real game code (app/js) in QuickJS; drawing calls are counted, not painted.
#include <Arduino.h>
#include <LittleFS.h>
#include <esp_heap_caps.h>
#include <esp_timer.h>
#include <esp_random.h>
#include <sys/time.h>
#include <map>
#include <string>
extern "C" {
#include "engine/quickjs.h"
}
#include <Arduino_GFX_Library.h>
#include "pack.h"   // the game's files, inside the program: made by build.sh

// ---- the screen, on before anything else, so the device never looks dead (pins: ../../pin_config.h, 1.75C)
static Arduino_DataBus *bus = new Arduino_ESP32QSPI(12, 38, 4, 5, 6, 7);
static Arduino_CO5300 *panel = new Arduino_CO5300(bus, 1, 0, 466, 466, 6, 0, 0, 0);
static int lineY = 150;
static void title(const char *t, uint16_t col) { panel->fillScreen(0x0000); panel->setTextColor(col); panel->setTextSize(3); panel->setCursor(233 - (int)strlen(t) * 9, 95); panel->print(t); lineY = 150; }
static void say(const char *t) { panel->setTextColor(0xFFFF); panel->setTextSize(2); panel->setCursor(233 - (int)strlen(t) * 6, lineY); panel->print(t); lineY += 26; }

static JSRuntime *rt; static JSContext *cx;
static size_t used = 0, peak = 0;
static uint32_t nCalls = 0;

// ---- memory: small things in the fast inner memory while there is room, the rest in PSRAM
static size_t INNER_KEEP = 60 * 1024; static size_t SMALL = 0;
static void note(void *p, int sign) { size_t n = heap_caps_get_allocated_size(p); if (sign > 0) { used += n; if (used > peak) peak = used; } else used -= n; }
static void *mAlloc(void *, size_t n) {
  void *p = nullptr;
  if (n <= SMALL && heap_caps_get_free_size(MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT) > INNER_KEEP) p = heap_caps_malloc(n, MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  if (!p) p = heap_caps_malloc(n, MALLOC_CAP_SPIRAM); if (p) note(p, 1); return p; }
static void *mCalloc(void *o, size_t c, size_t n) { void *p = mAlloc(o, c * n); if (p) memset(p, 0, c * n); return p; }
static void mFree(void *, void *p) { if (p) { note(p, -1); heap_caps_free(p); } }
static void *mRealloc(void *o, void *p, size_t n) { if (!p) return mAlloc(o, n); if (!n) { mFree(o, p); return nullptr; } note(p, -1); void *q = heap_caps_realloc(p, n, MALLOC_CAP_SPIRAM); note(q ? q : p, 1); return q; }
static size_t mSize(const void *p) { return p ? heap_caps_get_allocated_size((void *)p) : 0; }
static const JSMallocFunctions MF = { mCalloc, mAlloc, mFree, mRealloc, mSize };

static const PackFile *packed(const char *n) { for (int i = 0; i < PACK_N; i++) if (!strcmp(PACK[i].name, n)) return &PACK[i]; return nullptr; }
static void fail(const char *where) {
  JSValue e = JS_GetException(cx); const char *s = JS_ToCString(cx, e); JSValue st = JS_GetPropertyStr(cx, e, "stack"); const char *t = JS_ToCString(cx, st);
  Serial.printf("ERR %s: %s\n%s\n", where, s ? s : "?", t ? t : ""); JS_FreeCString(cx, s); JS_FreeCString(cx, t); JS_FreeValue(cx, st); JS_FreeValue(cx, e);
}
static char *normName(JSContext *c, const char *base, const char *name, void *) {
  if (name[0] == '.' && name[1] == '/') name += 2;
  std::string s = std::string("js/") + name; return js_strdup(c, s.c_str());
}
static JSModuleDef *loadMod(JSContext *c, const char *name, void *) {
  const PackFile *f = packed(name); if (!f) { JS_ThrowReferenceError(c, "no module %s", name); return nullptr; }
  JSValue v = JS_Eval(c, (const char *)f->data, f->len, name, JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
  if (JS_IsException(v)) return nullptr;
  JSModuleDef *m = (JSModuleDef *)JS_VALUE_GET_PTR(v); JS_FreeValue(c, v); return m;
}

// ---- __dev
static std::map<std::string, std::string> kept;
static JSValue dRead(JSContext *c, JSValueConst, int, JSValueConst *a) {
  const char *n = JS_ToCString(c, a[0]); const PackFile *f = packed(n); JSValue r = JS_NULL;
  if (f) r = JS_NewArrayBufferCopy(c, f->data, f->len);
  else { std::string p = std::string("/") + n; if (LittleFS.exists(p.c_str())) { File h = LittleFS.open(p.c_str()); size_t len = h.size(); uint8_t *b = (uint8_t *)heap_caps_malloc(len, MALLOC_CAP_SPIRAM); if (b) { h.read(b, len); r = JS_NewArrayBufferCopy(c, b, len); free(b); } h.close(); } }
  JS_FreeCString(c, n); return r; }
static JSValue dMs(JSContext *c, JSValueConst, int, JSValueConst *) { return JS_NewFloat64(c, esp_timer_get_time() / 1000.0); }
static JSValue dLog(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *s = JS_ToCString(c, a[0]); Serial.printf("LOG %s\n", s); JS_FreeCString(c, s); return JS_UNDEFINED; }
static JSValue dLoad(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *k = JS_ToCString(c, a[0]); auto i = kept.find(k); JS_FreeCString(c, k); return i == kept.end() ? JS_NULL : JS_NewStringLen(c, i->second.data(), i->second.size()); }
static JSValue dStore(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *k = JS_ToCString(c, a[0]), *v = JS_ToCString(c, a[1]); kept[k] = v; JS_FreeCString(c, k); JS_FreeCString(c, v); return JS_UNDEFINED; }
static JSValue dDrop(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *k = JS_ToCString(c, a[0]); kept.erase(k); JS_FreeCString(c, k); return JS_UNDEFINED; }

// ---- the 2D context: takes every call and its numbers, paints nothing
static JSValue proto;
static JSValue cNop(JSContext *c, JSValueConst, int n, JSValueConst *a) { nCalls++; double d; for (int i = 0; i < n; i++) if (JS_IsNumber(a[i])) JS_ToFloat64(c, &d, a[i]); return JS_UNDEFINED; }
static JSValue cMeasure(JSContext *c, JSValueConst, int, JSValueConst *a) { size_t n; const char *s = JS_ToCStringLen(c, &n, a[0]); JS_FreeCString(c, s); JSValue o = JS_NewObject(c); JS_SetPropertyStr(c, o, "width", JS_NewInt32(c, n * 8)); return o; }
static JSValue cSet(JSContext *c, JSValueConst, JSValueConst v, int) { nCalls++; if (JS_IsString(v)) { const char *s = JS_ToCString(c, v); JS_FreeCString(c, s); } return JS_UNDEFINED; }
static JSValue cGet(JSContext *c, JSValueConst, int) { return JS_NewInt32(c, 1); }
static JSValue cImage(JSContext *c, JSValueConst, int, JSValueConst *a) { int32_t w, h; JS_ToInt32(c, &w, a[0]); JS_ToInt32(c, &h, a[1]); JSValue o = JS_NewObject(c), g = JS_GetGlobalObject(c), k = JS_GetPropertyStr(c, g, "Uint8ClampedArray"), n = JS_NewInt32(c, w * h * 4); JS_SetPropertyStr(c, o, "data", JS_CallConstructor(c, k, 1, &n)); JS_FreeValue(c, k); JS_FreeValue(c, g); return o; }
static JSValue dCtx(JSContext *c, JSValueConst, int, JSValueConst *) { return JS_NewObjectProto(c, proto); }
static void fn(JSValue o, const char *n, JSCFunction *f, int len) { JS_SetPropertyStr(cx, o, n, JS_NewCFunction(cx, f, n, len)); }

static void jobs() { JSContext *c; int r; while ((r = JS_ExecutePendingJob(rt, &c)) > 0) {} if (r < 0) fail("job"); }
static std::string call(const char *code) { JSValue v = JS_Eval(cx, code, strlen(code), "<fw>", JS_EVAL_TYPE_GLOBAL); if (JS_IsException(v)) { fail(code); return ""; } const char *s = JS_ToCString(cx, v); std::string r = s ? s : ""; JS_FreeCString(cx, s); JS_FreeValue(cx, v); jobs(); return r; }
static void mem(const char *t) { Serial.printf("MEM %-10s js %u KB (peak %u) | inner free %u KB | psram free %u KB\n", t, used / 1024, peak / 1024, heap_caps_get_free_size(MALLOC_CAP_INTERNAL) / 1024, heap_caps_get_free_size(MALLOC_CAP_SPIRAM) / 1024); }
static bool module(const char *n) { const PackFile *f = packed(n); int64_t t = esp_timer_get_time(); JSValue v = JS_Eval(cx, (const char *)f->data, f->len, n, JS_EVAL_TYPE_MODULE); if (JS_IsException(v)) { fail(n); return false; } JS_FreeValue(cx, v); jobs(); Serial.printf("LOADED %s in %lld ms\n", n, (esp_timer_get_time() - t) / 1000); return true; }

static void run(size_t small) {
  SMALL = small; used = peak = 0; kept.clear(); Serial.printf("\n==== small things (<= %u bytes) in the inner memory\n", small);
  JSRuntimeOptions op = {}; op.version = JS_RUNTIME_OPTIONS_VERSION; op.malloc_functions = &MF;
  op.random_bytes = [](void *, uint8_t *b, size_t n) -> int { esp_fill_random(b, n); return 0; };
  op.monotonic_clock = [](void *) -> int64_t { return esp_timer_get_time() * 1000; };
  op.realtime_clock = [](void *) -> int64_t { timeval t; gettimeofday(&t, nullptr); return t.tv_sec * 1000000000LL + t.tv_usec * 1000LL; };
  rt = JS_NewRuntime3(&op); if (!rt) { Serial.println("ERR no engine"); return; } JS_SetMaxStackSize(rt, 40 * 1024); JS_SetGCThreshold(rt, 1500 * 1024); cx = JS_NewContext(rt);
  JS_SetModuleLoaderFunc(rt, normName, loadMod, nullptr);
  proto = JS_NewObject(cx);
  for (const char *n : { "save", "restore", "beginPath", "closePath", "moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "arc", "ellipse", "rect", "roundRect", "fill", "stroke", "clip", "fillRect", "strokeRect", "clearRect", "drawImage", "fillText", "strokeText", "translate", "rotate", "scale", "setTransform", "setLineDash", "putImageData" }) fn(proto, n, cNop, 0);
  fn(proto, "measureText", cMeasure, 1); fn(proto, "createImageData", cImage, 2);
  for (const char *n : { "fillStyle", "strokeStyle", "lineWidth", "font", "globalAlpha", "textBaseline", "textAlign", "imageSmoothingEnabled", "lineCap", "lineJoin", "globalCompositeOperation", "lineDashOffset" }) {
    JSAtom k = JS_NewAtom(cx, n); JS_DefinePropertyGetSet(cx, proto, k, JS_NewCFunction2(cx, (JSCFunction *)(void *)cGet, n, 0, JS_CFUNC_getter_magic, 0), JS_NewCFunction2(cx, (JSCFunction *)(void *)cSet, n, 1, JS_CFUNC_setter_magic, 0), JS_PROP_CONFIGURABLE); JS_FreeAtom(cx, k); }
  JSValue g = JS_GetGlobalObject(cx), d = JS_NewObject(cx);
  fn(d, "read", dRead, 1); fn(d, "ms", dMs, 0); fn(d, "log", dLog, 1); fn(d, "load", dLoad, 1); fn(d, "store", dStore, 2); fn(d, "drop", dDrop, 1); fn(d, "ctx", dCtx, 3);
  JS_SetPropertyStr(cx, g, "__dev", d);
  mem("engine");
  const PackFile *s = packed("shim.js"); JSValue v = JS_Eval(cx, (const char *)s->data, s->len, "shim.js", JS_EVAL_TYPE_GLOBAL); if (JS_IsException(v)) { fail("shim"); return; } JS_FreeValue(cx, v);
  if (!module("js/main.js") || !module("js/_bench.js")) return;
  mem("loaded"); call("__tick()"); Serial.println(call("__setup()").c_str());
  JSValue tick = JS_GetPropertyStr(cx, g, "__tick");
  for (const char *p : { "world", "pasture", "cafe", "apps", "mart" }) {
    call((std::string("__go('") + p + "')").c_str());
    int64_t first = 0, sum = 0, most = 0; uint32_t calls = 0; const int WARM = 25, N = 60;
    for (int i = 0; i < WARM + N; i++) {
      nCalls = 0; int64_t t = esp_timer_get_time(); JSValue r = JS_Call(cx, tick, g, 0, nullptr); if (JS_IsException(r)) { fail(p); break; } JS_FreeValue(cx, r); jobs(); t = esp_timer_get_time() - t;
      if (!i) first = t; if (i >= WARM) { sum += t; calls += nCalls; if (t > most) most = t; } vTaskDelay(1);
    }
    { char b[40]; snprintf(b, sizeof b, "%s %.0f ms", p, sum / 1000.0 / N); say(b); }
    Serial.printf("FRAME %-8s avg %.1f ms  worst %.1f ms  first %.0f ms  drawing calls %u\n", p, sum / 1000.0 / N, most / 1000.0, first / 1000.0, calls / N);
  }
  mem("after"); JS_FreeValue(cx, tick);
  // left as it is: the next run starts from a restart (see setup)
}
// After a crash: say so on the screen and stay there. Never run the test again by itself.
static bool crashed() { switch (esp_reset_reason()) { case ESP_RST_PANIC: case ESP_RST_INT_WDT: case ESP_RST_TASK_WDT: case ESP_RST_WDT: case ESP_RST_BROWNOUT: return true; default: return false; } }
RTC_NOINIT_ATTR uint32_t pass;  // the second run, after the one restart it asks for itself
static const uint32_t SECOND = 0x5EC04D02;
static void task(void *) {
  Serial.println("BENCH start"); if (!LittleFS.begin(false, "/littlefs", 10, "storage")) Serial.println("no LittleFS");
  const bool second = esp_reset_reason() == ESP_RST_SW && pass == SECOND; pass = 0;
  Serial.printf("psram %u KB, inner %u KB\n", ESP.getPsramSize() / 1024, heap_caps_get_free_size(MALLOC_CAP_INTERNAL) / 1024);
  say(second ? "part 2 of 2" : "part 1 of 2"); say("please wait");
  run(second ? 128 : 0);
  if (!second) { pass = SECOND; Serial.flush(); delay(300); ESP.restart(); }
  say("done"); Serial.println("BENCH done"); for (;;) vTaskDelay(1000);
}
void setup() {
  Serial.begin(115200);
  if (!panel->begin(80000000)) Serial.println("ERR screen");
  panel->setBrightness(180);
  if (crashed()) { title("TEST STOPPED", 0xFD20); say("the test crashed"); say("your device is fine"); say("TamaPoke goes back on next"); delay(1500); Serial.printf("CRASHED reason %d, waiting\n", esp_reset_reason()); return; }
  title("SPEED TEST", 0x07FF); delay(1200);
  timeval tv = { 1798300800 - 6 * 3600, 0 }; settimeofday(&tv, nullptr);
  xTaskCreatePinnedToCore(task, "js", 48 * 1024, nullptr, 5, nullptr, 1);
}
void loop() { vTaskDelay(1000); }
