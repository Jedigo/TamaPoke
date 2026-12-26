// The TamaPoke web game on the Waveshare ESP32-S3-Touch-AMOLED-1.75C. The game itself is app/js, unchanged;
// gamejs.h runs it and raster.h paints it. Here: screen, touch, files, clock, save, and what happens when it goes wrong.
#include <Arduino.h>
#include <LittleFS.h>
#include <Wire.h>
#include <Arduino_GFX_Library.h>
#include "TouchDrvCSTXXX.hpp"
#include <esp_heap_caps.h>
#include <esp_random.h>
#include <esp_timer.h>
#include <miniz.h>
#include <sys/time.h>
#define BIG_ALLOC(n) heap_caps_malloc((n), MALLOC_CAP_SPIRAM)
#define BIG_FREE(p) heap_caps_free(p)
#define HOT(n) __attribute__((section(".iram1.ras_" #n)))
#include "gamejs.h"
#include "buildtime.h"

// ---- the screen (pins: ../../pin_config.h, 1.75C)
static const int W = 466;
static Arduino_DataBus *bus = new Arduino_ESP32QSPI(12, 38, 4, 5, 6, 7);
static Arduino_CO5300 *panel = new Arduino_CO5300(bus, 1, 0, W, W, 6, 0, 0, 0);
static int lineY = 150;
static void title(const char *t, uint16_t col) { panel->fillScreen(0); panel->setTextColor(col); panel->setTextSize(3); panel->setCursor(233 - (int)strlen(t) * 9, 110); panel->print(t); lineY = 165; }
static void say(const char *t) { panel->setTextColor(0xFFFF); panel->setTextSize(2); panel->setCursor(233 - (int)strlen(t) * 6, lineY); panel->print(t); lineY += 26; }
static void stopHere(const char *why) { title("GAME STOPPED", 0xFD20); say("Something went wrong."); say("Hold the power button 4 s,"); say("then turn it on again."); say(""); say(why); Serial.printf("STOPPED %s\n", why); }

// ---- the other processor sends finished pictures to the screen while the next one is painted
static uint16_t *showing; static Track tracks[2]; static int cur = 0; static uint8_t rowsOn[W];  // rowsOn: rows that differ from what the screen shows
static SemaphoreHandle_t go, sent; static uint32_t sendUs = 0;
static void sender(void *) { for (;;) { xSemaphoreTake(go, portMAX_DELAY); int64_t t = esp_timer_get_time(); for (int y = 0; y < W; ) { if (!rowsOn[y]) { y++; continue; } int e = y; while (e < W && rowsOn[e]) e++; panel->draw16bitRGBBitmap(0, y, showing + y * W, W, e - y); y = e; } sendUs = esp_timer_get_time() - t; xSemaphoreGive(sent); } }

// ---- files: z.pak on the flash drive, made by ../spritepack.py
struct ZRow { char name[12]; uint32_t at, z, n; };
static ZRow *zr = nullptr; static uint32_t zn = 0; static File zf;
double platMs() { return esp_timer_get_time() / 1000.0; }
void platLog(const char *s) { Serial.println(s); }
bool platRead(const char *name, uint8_t **b, size_t *len) {
  const char *n = strrchr(name, '/'); n = n ? n + 1 : name; int lo = 0, hi = (int)zn - 1;
  while (lo <= hi) {
    int m = (lo + hi) / 2, c = strncmp(zr[m].name, n, 12); if (c < 0) { lo = m + 1; continue; } if (c > 0) { hi = m - 1; continue; }
    uint8_t *z = (uint8_t *)BIG_ALLOC(zr[m].z), *o = (uint8_t *)BIG_ALLOC(zr[m].n + 1); bool good = z && o && zf.seek(zr[m].at) && zf.read(z, zr[m].z) == zr[m].z && tinfl_decompress_mem_to_mem(o, zr[m].n, z, zr[m].z, 0) == zr[m].n;
    if (z) BIG_FREE(z); if (!good) { if (o) BIG_FREE(o); Serial.printf("ERR file %s\n", n); return false; } *b = o; *len = zr[m].n; return true;
  }
  return false;
}
// ---- the save: written at most every 5 s (2 KB each; the flash wears, but has 29 MB to spread it over), with the clock's time, as there is no clock chip
static bool unsaved = false; static uint32_t savedAt = 0;
void platSave(const std::string &) { unsaved = true; }
static void writeSave() {
  File f = LittleFS.open("/pokeweb.new", "w"); if (!f) { Serial.println("ERR save"); return; } f.printf("%lld\n", (long long)time(nullptr)); bool good = true;
  for (auto &k : kept) { f.printf("%s %u\n", k.first.c_str(), k.second.size()); good &= f.write((const uint8_t *)k.second.data(), k.second.size()) == k.second.size(); f.print("\n"); }
  f.close(); if (good) LittleFS.rename("/pokeweb.new", "/pokeweb.sav"); unsaved = false; savedAt = millis();
}
static time_t readSave() {
  if (!LittleFS.exists("/pokeweb.sav")) return 0; File f = LittleFS.open("/pokeweb.sav"); time_t t = strtoll(f.readStringUntil('\n').c_str(), nullptr, 10);
  while (f.available()) { String h = f.readStringUntil('\n'); int sp = h.lastIndexOf(' '); if (sp < 1) break; size_t n = h.substring(sp + 1).toInt(); if (n > 400000) break; std::string v(n, 0); if (f.read((uint8_t *)&v[0], n) != n) break; f.read(); kept[h.substring(0, sp).c_str()] = v; }
  f.close(); return t;
}

// ---- touch
static TouchDrvCST92xx touch; static volatile bool touchIrq = false; static bool down = false; static int tx, ty; static uint32_t lastTouch = 0; static bool dim = false;
static void IRAM_ATTR onTouch() { touchIrq = true; }
static void bright(bool full) { if (dim == !full) return; dim = !full; xSemaphoreTake(sent, portMAX_DELAY); panel->setBrightness(full ? 180 : 25); xSemaphoreGive(sent); }
static void readTouch() {
  if (!touchIrq && !down) { if (millis() - lastTouch > 120000) bright(false); return; } touchIrq = false;
  Wire.beginTransmission(0x5A); if (Wire.endTransmission() != 0) return;  // wakes it: without this a read can hang (../../TamaPoke.ino)
  int16_t x, y; bool on = touch.getPoint(&x, &y, 1) > 0; lastTouch = millis();
  if (on && dim) { bright(true); }
  if (on && !down) touchAt("pointerdown", x, y); else if (on && (abs(x - tx) > 1 || abs(y - ty) > 1)) touchAt("pointermove", x, y); else if (!on && down) touchAt("pointerup", tx, ty);
  if (on) { tx = x; ty = y; } down = on;
}

// ---- words from the computer, over USB: TIME <seconds, local> | STAT | SHOT | OPS | JS <code> | SAVE
static uint32_t frames = 0; static int64_t busy = 0, statT = 0, worst = 0;
static void stat() {
  int64_t t = esp_timer_get_time(); if (frames) Serial.printf("STAT %.1f frames/s, game+painting %.1f ms (worst %.1f), sending %.1f ms | psram free %u KB, inner %u KB, stack spare %u\n", frames * 1e6 / (t - statT), busy / 1000.0 / frames, worst / 1000.0, sendUs / 1000.0, heap_caps_get_free_size(MALLOC_CAP_SPIRAM) / 1024, heap_caps_get_free_size(MALLOC_CAP_INTERNAL) / 1024, uxTaskGetStackHighWaterMark(nullptr));
  statT = t; frames = 0; busy = worst = 0;
}
static String word_;
static void listen() {
  while (Serial.available()) {
    char c = Serial.read(); if (c != '\n') { if (word_.length() < 4000) word_ += c; continue; } String w = word_; word_ = ""; w.trim();
    if (w.startsWith("TIME ")) { timeval tv = { (time_t)atoll(w.c_str() + 5), 0 }; settimeofday(&tv, nullptr); unsaved = true; Serial.println("TIME ok"); }
    else if (w == "STAT") stat(); else if (w == "SAVE") { writeSave(); Serial.println("SAVE ok"); }
    else if (w == "WIPE") { LittleFS.remove("/pokeweb.sav"); Serial.println("WIPE ok"); Serial.flush(); delay(200); ESP.restart(); }
    else if (w == "OPS") { opClock = opClock ? nullptr : (int64_t(*)())esp_timer_get_time; if (!opClock && frames) for (int i = 0; i < NOPS; i++) if (opN[i]) Serial.printf("OP %-12s %5.1f a frame %7.2f ms\n", OPS[i], (float)opN[i] / frames, opT[i] / 1000.0 / frames); memset(opN, 0, sizeof opN); memset(opT, 0, sizeof opT); if (opClock) stat(); }
    else if (w == "SHOT") { xSemaphoreTake(sent, portMAX_DELAY); Serial.println("SHOT"); const uint8_t *p = (const uint8_t *)showing; size_t n = W * W * 2, at = 0; uint32_t t0 = millis(); while (at < n && millis() - t0 < 10000) { size_t k = Serial.write(p + at, std::min<size_t>(2048, n - at)); at += k; if (!k) delay(1); } Serial.println(); xSemaphoreGive(sent); }
    else if (w.startsWith("JS ")) { Serial.printf("= %s\n", call(w.c_str() + 3).c_str()); }
  }
}

static void *mA(void *, size_t n) { return heap_caps_malloc(n, MALLOC_CAP_SPIRAM); } static void *mC(void *, size_t c, size_t n) { return heap_caps_calloc(c, n, MALLOC_CAP_SPIRAM); } static void mF(void *, void *p) { heap_caps_free(p); } static void *mR(void *, void *p, size_t n) { return heap_caps_realloc(p, n, MALLOC_CAP_SPIRAM); } static size_t mS(const void *p) { return p ? heap_caps_get_allocated_size((void *)p) : 0; }
static const JSMallocFunctions MF = { mC, mA, mF, mR, mS };
static void game(void *) {
  int64_t t0 = esp_timer_get_time(); JSRuntimeOptions op = {}; op.version = JS_RUNTIME_OPTIONS_VERSION; op.malloc_functions = &MF;
  op.random_bytes = [](void *, uint8_t *b, size_t n) -> int { esp_fill_random(b, n); return 0; }; op.monotonic_clock = [](void *) -> int64_t { return esp_timer_get_time() * 1000; };
  op.realtime_clock = [](void *) -> int64_t { timeval t; gettimeofday(&t, nullptr); return t.tv_sec * 1000000000LL + t.tv_usec * 1000LL; }; op.timezone_offset = [](void *, int64_t) -> int { return 0; };  // the clock holds local time
  rt = JS_NewRuntime3(&op); if (!rt) { stopHere("no memory"); vTaskDelete(nullptr); } JS_SetMaxStackSize(rt, 44 * 1024); JS_SetGCThreshold(rt, 1500 * 1024);
  if (!startGame()) { stopHere("could not start"); for (;;) vTaskDelay(1000); }
  Serial.printf("GAME READY in %lld ms\n", (esp_timer_get_time() - t0) / 1000); statT = esp_timer_get_time(); lastTouch = millis();
  for (;;) {
    int64_t t = esp_timer_get_time(); listen(); readTouch(); bool good = tick(); t = esp_timer_get_time() - t; busy += t; worst = std::max(worst, t); frames++;
    xSemaphoreTake(sent, portMAX_DELAY); if (!good) { stopHere("too many errors"); for (;;) vTaskDelay(1000); }
    { const Track &n = tracks[cur], &o = tracks[cur ^ 1]; bool same = n.key && n.tint == o.tint && n.key == o.key && n.clip == o.clip ; memset(rowsOn, 0, W); for (int y = 0; y < W; y++) if (!same || n.lo[y] < n.hi[y] || o.lo[y] < o.hi[y]) rowsOn[y & ~1] = rowsOn[y | 1] = 1; }  // the screen takes rows in pairs
    std::swap(showing, screenSurf->px); cur ^= 1; screenSurf->track = &tracks[cur]; xSemaphoreGive(go);
    if (unsaved && millis() - savedAt > (down ? 15000 : 5000)) writeSave();  // a finger on the screen puts it off, but not for ever
    vTaskDelay(1);
  }
}
static bool crashed() { switch (esp_reset_reason()) { case ESP_RST_PANIC: case ESP_RST_INT_WDT: case ESP_RST_TASK_WDT: case ESP_RST_WDT: case ESP_RST_BROWNOUT: return true; default: return false; } }
void setup() {
  Serial.setRxBufferSize(4096); Serial.begin(115200); Serial.setTxTimeoutMs(50); heap_caps_malloc_extmem_enable(48);
  if (!panel->begin(80000000)) Serial.println("ERR screen"); panel->setBrightness(180);
  if (crashed()) { char b[24]; snprintf(b, sizeof b, "reason %d", esp_reset_reason()); stopHere(b); return; }  // never run into the same crash again by itself
  title("TAMAPOKE", 0xFEA0); say("starting...");
  Wire.begin(15, 14); Wire.setClock(400000); Wire.setTimeOut(50); Wire.setTimeout(20); touch.setPins(2, 11); bool t = false; for (int i = 0; i < 3 && !t; i++) { t = touch.begin(Wire, 0x5A, 15, 14); if (!t) delay(150); }
  if (!t) Serial.println("ERR touch"); touch.reset(); touch.setMaxCoordinates(W, W); touch.setMirrorXY(true, true); pinMode(11, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(11), onTouch, FALLING);
  if (!LittleFS.begin(false, "/littlefs", 10, "storage")) { stopHere("no files"); return; }
  zf = LittleFS.open("/z.pak"); char h[8]; if (!zf || zf.read((uint8_t *)h, 8) != 8 || memcmp(h, "ZPK1", 4)) { stopHere("no pictures"); return; } memcpy(&zn, h + 4, 4); zr = (ZRow *)BIG_ALLOC(zn * sizeof(ZRow)); zf.read((uint8_t *)zr, zn * sizeof(ZRow));
  time_t was = readSave(); timeval tv = { std::max<time_t>(was, BUILD_TIME), 0 }; settimeofday(&tv, nullptr);
  screenSurf = std::make_shared<Surf>(); bool ok = screenSurf->make(W, W, false); screenSurf->track = &tracks[0]; showing = (uint16_t *)heap_caps_calloc(W * W, 2, MALLOC_CAP_SPIRAM); if (!ok || !showing) { stopHere("no memory"); return; }
  go = xSemaphoreCreateBinary(); sent = xSemaphoreCreateBinary(); xSemaphoreGive(sent);
  xTaskCreatePinnedToCore(sender, "send", 6 * 1024, nullptr, 6, nullptr, 0); xTaskCreatePinnedToCore(game, "game", 64 * 1024, nullptr, 5, nullptr, 1);
}
void loop() { vTaskDelay(1000); }
