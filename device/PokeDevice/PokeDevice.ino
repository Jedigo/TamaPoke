// The TamaPoke web game on the Waveshare ESP32-S3-Touch-AMOLED-1.75C. The game itself is app/js, unchanged;
// gamejs.h runs it and raster.h paints it. Here: screen, touch, files, clock, save, and what happens when it goes wrong.
#include <Arduino.h>
#include <LittleFS.h>
#include <vector>
#include <Wire.h>
#include <esp_task_wdt.h>
#include <Arduino_GFX_Library.h>
#include "TouchDrvCSTXXX.hpp"
#include <esp_heap_caps.h>
#include <esp_random.h>
#include <esp_sleep.h>
#include <driver/gpio.h>
#include <hal/usb_serial_jtag_ll.h>
#include <esp_timer.h>
#include <miniz.h>
#include <sys/time.h>
// After an hour of playing free memory is in many small pieces, none big enough for a background (424 KB). So there are two places
// for backgrounds, taken once at the start: one on the screen, one to come (a third is made while there is plenty of memory). The first is a bit bigger: the biggest sprites (Onix, Gyarados: 484 KB) go there if there is no other piece
struct Place { uint8_t *p; size_t n; bool used; };
static const int PLACES = 2;
static Place places[PLACES] = { { nullptr, 496 * 1024, false }, { nullptr, 466 * 466 * 2, false } };
static void makePlaces() { for (Place &q : places) q.p = (uint8_t *)heap_caps_malloc(q.n, MALLOC_CAP_SPIRAM); }
static void *bigAlloc(size_t n) {
  if (n == 466 * 466 * 2) for (int i = PLACES - 1; i >= 0; i--) if (places[i].p && !places[i].used) { places[i].used = true; return places[i].p; }
  void *p = heap_caps_malloc(n, MALLOC_CAP_SPIRAM); if (p || n < 200 * 1024 || n > places[0].n || !places[0].p || places[0].used) return p;
  places[0].used = true; return places[0].p;
}
static void bigFree(void *p) { for (Place &q : places) if (p && p == q.p) { q.used = false; return; } heap_caps_free(p); }
#define BIG_ALLOC(n) bigAlloc(n)
#define BIG_FREE(p) bigFree(p)
#define HOT(n) __attribute__((section(".iram1.ras_" #n)))
#include "gamejs.h"
#include "sound.h"
#include "buttons.h"
#include "battery.h"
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
static uint16_t *showing; static Tiles changed;  // the squares that differ from what the screen shows
static SemaphoreHandle_t go, sent; static uint32_t sendUs = 0;
static void sendTiles() {
  static uint16_t *strip = (uint16_t *)heap_caps_malloc(16 * W * 2, MALLOC_CAP_INTERNAL | MALLOC_CAP_DMA); panel->startWrite();
  for (int r = 0; r < 30; r++) for (int x = 0; x < 30; ) {
    uint32_t m = changed.r[r]; if (!(m >> x & 1)) { x++; continue; } int e = x + 1; for (int k = e; k < 30 && k < e + 4; k++) if (m >> k & 1) e = k + 1;  // small gaps are sent along
    int X = x * 16, w = std::min(W, e * 16) - X, y = r * 16, h = std::min(W, y + 16) - y; const uint16_t *p = showing + y * W + X; x = e;
    if (w < W && strip) { for (int i = 0; i < h; i++) memcpy(strip + i * w, p + i * W, w * 2); p = strip; } else if (w < W) continue; panel->writeAddrWindow(X, y, w, h); bus->writePixels((uint16_t *)p, w * h);
  }
  panel->endWrite();
}
static void sender(void *) { for (;;) { xSemaphoreTake(go, portMAX_DELAY); int64_t t = esp_timer_get_time(); sendTiles(); sendUs = esp_timer_get_time() - t; xSemaphoreGive(sent); } }

// ---- files: z.pak on the flash drive, made by ../spritepack.py
struct ZRow { char name[12]; uint32_t at, z, n; };
struct Pak {
  File f; ZRow *r = nullptr; uint32_t n = 0;
  bool open(const char *path) {
    if (!LittleFS.exists(path)) return false; f = LittleFS.open(path); char h[8]; if (!f || f.read((uint8_t *)h, 8) != 8 || memcmp(h, "ZPK1", 4)) return false;
    memcpy(&n, h + 4, 4); r = (ZRow *)BIG_ALLOC(n * sizeof(ZRow)); if (r && f.read((uint8_t *)r, n * sizeof(ZRow)) == n * sizeof(ZRow)) return true; n = 0; return false;
  }
};
static Pak paks[2];  // z.pak: all sprites; a.pak: those of fights at an angle (../nativepack.py), sent over USB
double platMs() { return esp_timer_get_time() / 1000.0; }
bool platCold() { return esp_reset_reason() == ESP_RST_POWERON; }  // the power was gone, and with it the time
int platRoom(bool one) { return (one ? heap_caps_get_largest_free_block(MALLOC_CAP_SPIRAM) : heap_caps_get_free_size(MALLOC_CAP_SPIRAM)) / 1024; }
int platPlaces(bool big) { int n = 0; for (int i = 0; i < (big ? 1 : PLACES); i++) n += places[i].p && !places[i].used; return n; }
void platLog(const char *s) { Serial.println(s); }
size_t platSize(const char *name) {
  const char *n = strrchr(name, '/'); n = n ? n + 1 : name; Pak &k = paks[n[0] == 'a']; int lo = 0, hi = (int)k.n - 1;
  while (lo <= hi) { int m = (lo + hi) / 2, c = strncmp(n, k.r[m].name, 12); if (!c) return k.r[m].n; if (c < 0) hi = m - 1; else lo = m + 1; }
  return 0;
}
bool platRead(const char *name, uint8_t **b, size_t *len) {
  const char *n = strrchr(name, '/'); n = n ? n + 1 : name; Pak &k = paks[n[0] == 'a']; int lo = 0, hi = (int)k.n - 1;
  while (lo <= hi) {
    int m = (lo + hi) / 2, c = strncmp(k.r[m].name, n, 12); if (c < 0) { lo = m + 1; continue; } if (c > 0) { hi = m - 1; continue; }
    ZRow &q = k.r[m]; uint8_t *o = (uint8_t *)BIG_ALLOC(q.n + 1), *z = (uint8_t *)BIG_ALLOC(q.z); bool good = z && o && k.f.seek(q.at) && k.f.read(z, q.z) == q.z && tinfl_decompress_mem_to_mem(o, q.n, z, q.z, 0) == q.n;
    if (z) BIG_FREE(z); if (!good) { if (o) BIG_FREE(o); Serial.printf("ERR file %s\n", n); return false; } *b = o; *len = q.n; return true;
  }
  return false;
}
// ---- the save: written at most every 5 s (2 KB each; the flash wears, but has 29 MB to spread it over), with the clock's
// time, as there is no clock chip. The other processor writes it, as that can take most of a second.
static bool unsaved = false, tell = false; static uint32_t savedAt = 0; static SemaphoreHandle_t saveGo, saveDone; static std::string saveText;
void platSave(const std::string &) { unsaved = true; }
void platClock(double t) { timeval tv = { (time_t)t, 0 }; settimeofday(&tv, nullptr); unsaved = true; Serial.printf("NEW MORNING %lld\n", (long long)t); }
static void saver(void *) { for (;;) {
  xSemaphoreTake(saveGo, portMAX_DELAY); uint32_t t0 = millis(); File f = LittleFS.open("/pokeweb.new", "w"); bool good = f && f.write((const uint8_t *)saveText.data(), saveText.size()) == saveText.size(); if (f) f.close();
  if (good) good = LittleFS.rename("/pokeweb.new", "/pokeweb.sav"); if (!good) { Serial.println("ERR save"); unsaved = true; } else if (tell || millis() - t0 > 3000) Serial.printf("SAVED in %u ms\n", millis() - t0); xSemaphoreGive(saveDone);
} }
static void writeSave() {  // hands it over; if the last one is still being written, next time
  if (!xSemaphoreTake(saveDone, 0)) return; saveText = std::to_string((long long)time(nullptr)) + "\n"; for (auto &k : kept) { saveText += k.first + " " + std::to_string(k.second.size()) + "\n"; saveText += k.second; saveText += "\n"; } unsaved = false; savedAt = millis(); xSemaphoreGive(saveGo);
}
static void saveWait() { if (xSemaphoreTake(saveDone, pdMS_TO_TICKS(20000))) xSemaphoreGive(saveDone); }  // still writing after that: leave its text alone
void platRestart() { saveWait(); writeSave(); saveWait(); ESP.restart(); }
static time_t readSave() {
  if (!LittleFS.exists("/pokeweb.sav")) return 0; File f = LittleFS.open("/pokeweb.sav"); time_t t = strtoll(f.readStringUntil('\n').c_str(), nullptr, 10);
  while (f.available()) { String h = f.readStringUntil('\n'); int sp = h.lastIndexOf(' '); if (sp < 1) break; size_t n = h.substring(sp + 1).toInt(); if (n > 400000) break; std::string v(n, 0); if (f.read((uint8_t *)&v[0], n) != n) break; f.read(); kept[h.substring(0, sp).c_str()] = v; }
  f.close(); return t;
}

// ---- touch
static TouchDrvCST92xx touch; static volatile bool touchIrq = false; static bool down = false; static int tx, ty; static uint32_t lastTouch = 0; static bool dim = false;
static void IRAM_ATTR onTouch() { touchIrq = true; }
static void bright(bool full) { if (dim == !full) return; dim = !full; soundPower(full); xSemaphoreTake(sent, portMAX_DELAY); panel->setBrightness(full ? 180 : 25); xSemaphoreGive(sent); }
static void readTouch() {
  if (!touchIrq && !down) { if (millis() - lastTouch > 120000) bright(false); return; } touchIrq = false;
  Wire.beginTransmission(0x5A); if (Wire.endTransmission() != 0) return;  // wakes it: without this a read can hang (../../TamaPoke.ino)
  int16_t x, y; bool on = touch.getPoint(&x, &y, 1) > 0; lastTouch = millis();
  if (on && dim) { bright(true); }
  if (on && !down) touchAt("pointerdown", x, y); else if (on && (abs(x - tx) > 1 || abs(y - ty) > 1)) touchAt("pointermove", x, y); else if (!on && down) touchAt("pointerup", tx, ty);
  if (on) { tx = x; ty = y; } down = on;
}

// ---- the side buttons. Screen off: the game stands still, saved; when it comes back it catches up, as after a closed web page
static bool off = false; static int waking = 0;
static uint32_t offAt = 0; static time_t offTime = 0; static int offMv = 0; static uint32_t naps = 0; static char rested[96] = "none yet";  // the last rest: RESTED tells
static void screenOff() {
  if (down) { touchAt("pointerup", tx, ty); down = false; } call("__away(true)"); saveWait(); writeSave(); saveWait();
  soundPower(false); xSemaphoreTake(sent, portMAX_DELAY); panel->setBrightness(0); panel->displayOff(); xSemaphoreGive(sent); off = true; offAt = millis(); offTime = time(nullptr); offMv = batteryMv(); naps = 0; Serial.println("SCREEN off");
}
static void screenOn() {
  usb(true);  snprintf(rested, sizeof rested, "%lld min, %u naps, %d to %d mV", (long long)(time(nullptr) - offTime) / 60, (unsigned)naps, offMv, batteryMv());
  xSemaphoreTake(sent, portMAX_DELAY); panel->displayOn(); panel->setBrightness(0); xSemaphoreGive(sent);
  off = dim = false; touchIrq = false; lastTouch = millis(); waking = 3; rec->forget(); soundPower(true); call("__away(false)"); Serial.println("SCREEN on");
}
// Screen off and no cable: the processor sleeps (its clock goes on, all stays in memory) until the top button is pressed. Once a
// minute it looks whether a cable was put in: on the cable it stays awake, or the computer could not reach it.
// secs: only for so long, whatever the cable says (NAP, a test)
// The USB plug is let go before the sleep, as if pulled out, and taken again once it stays awake: a computer that finds it
// asleep gives up on it until the cable is pulled
static bool usbOff = false; static void usb(bool on) { if (usbOff == !on) return; usbOff = !on; usb_serial_jtag_ll_phy_enable_pad(on); }
static void nap(int secs = 0) {
  static uint32_t awake = 0; if (!secs) { if (millis() - offAt < 3000 || millis() - awake < 1500) return; batteryRead(); if (!batAlone) { usb(true); awake = millis(); return; } }  // awake a moment: the button is heard when it is let go
  if (digitalRead(3) == HIGH) return; if (!usbOff) { Serial.flush(); usb(false); delay(20); } digitalWrite(AMP, LOW);
  esp_sleep_enable_timer_wakeup((secs ? secs : 60) * 1000000ULL); gpio_wakeup_enable(GPIO_NUM_3, GPIO_INTR_HIGH_LEVEL); esp_sleep_enable_gpio_wakeup();
  esp_light_sleep_start(); naps++; gpio_wakeup_disable(GPIO_NUM_3); esp_sleep_disable_wakeup_source(ESP_SLEEP_WAKEUP_ALL); if (digitalRead(3) == HIGH) awake = millis(); if (secs) usb(true);
}
static void buttons() {
  Press p; while (xQueueReceive(pressQ, &p, 0)) {
    if (p == P_SCREEN) { if (off) screenOn(); else screenOff(); }
    else if (p == P_HELD) { if (!off) { saveWait(); writeSave(); saveWait(); } Serial.println("HELD saved"); }
    else if (!off) { lastTouch = millis(); bright(true); Serial.printf("BUTTON %s\n", call(p == P_HOME ? "__home()" : "__sound()").c_str()); }
  }
}

// ---- words from the computer, over USB: PRESS <0 screen, 1 held, 2 home, 3 sound> | TIME <seconds, local> | STAT | BATTERY | SHOT | OPS | JS <code> | SAVE
static uint32_t frames = 0; static int64_t busy = 0, statT = 0, worst = 0, paintT = 0; static uint32_t paintN = 0, cmdN = 0;
static void stat() {
  int64_t t = esp_timer_get_time(); if (frames) Serial.printf("STAT %.1f frames/s, game %.1f ms (worst %.1f), painting %.1f ms (%u of %u things), sending %.1f ms | psram free %u KB, inner %u KB, stack spare %u\n", frames * 1e6 / (t - statT), busy / 1000.0 / frames, worst / 1000.0, paintT / 1000.0 / frames, paintN / frames, cmdN / frames, sendUs / 1000.0, heap_caps_get_free_size(MALLOC_CAP_SPIRAM) / 1024, heap_caps_get_free_size(MALLOC_CAP_INTERNAL) / 1024, uxTaskGetStackHighWaterMark(nullptr));
  statT = t; frames = 0; busy = worst = paintT = 0; paintN = cmdN = 0;
}
static String word_;
// PROF: where the processor is, 1000 times a second for 4 s (../profile.py turns the addresses into names)
extern "C" void *volatile pxCurrentTCBs[2]; static uint32_t *pcs = nullptr; static volatile int pcN = 0; static hw_timer_t *pcTimer = nullptr;
static void IRAM_ATTR onPc() { if (pcN < 4000) { XtExcFrame *f = *(XtExcFrame **)pxCurrentTCBs[1]; pcs[pcN++] = f->pc; } }
static void prof() {
  if (!pcs) pcs = (uint32_t *)heap_caps_malloc(16000, MALLOC_CAP_INTERNAL); if (!pcs) return; if (!pcTimer) { pcN = 0; pcTimer = timerBegin(1000000); timerAttachInterrupt(pcTimer, onPc); timerAlarm(pcTimer, 1000, true, 0); return; }
  if (pcN < 4000) return; timerEnd(pcTimer); pcTimer = nullptr; for (int i = 0; i < pcN; i++) { Serial.printf(i % 16 ? " %x" : "\nPC %x", pcs[i]); if (i % 64 == 63) delay(4); } Serial.println("\nPROF done"); heap_caps_free(pcs); pcs = nullptr;
}
// PUT a.pak|z.pak <bytes> <crc32>: a new one, 2 KB at a time, each answered with a dot (../send.py). The old one goes when the new one is whole, if there is room for both
static void putPak(const String &w) {
  uint32_t size = 0, crc = 0; char which = 0; if (sscanf(w.c_str(), "PUT %c.pak %u %x", &which, &size, &crc) != 3 || (which != 'a' && which != 'z')) { Serial.println("ERR put"); return; }
  Pak &pak = paks[which == 'a']; const char *to = which == 'a' ? "/a.pak" : "/z.pak";
  size_t room = LittleFS.totalBytes() - LittleFS.usedBytes(), old = pak.f ? pak.f.size() : 0;
  if (which == 'a' && size + 300000 > room && size + 300000 <= room + old) { pak.f.close(); pak.n = 0; LittleFS.remove("/a.pak"); room += old; }  // no room for both: the old one goes first. If this fails, fights are from the side until it is sent again
  if (size + 300000 > room) { Serial.printf("ERR put: room for %u\n", room); return; }  // the save needs its own room
  saveWait(); File f = LittleFS.open("/a.new", "w"); uint8_t *b = (uint8_t *)BIG_ALLOC(2048); uint32_t at = 0, sum = 0, t = millis(); bool good = f && b; Serial.println("PUT go");
  while (good && at < size) { size_t want = std::min<uint32_t>(2048, size - at), n = 0; while (n < want && millis() - t < 5000) { int k = Serial.read(b + n, want - n); if (k > 0) { n += k; t = millis(); } else delay(1); } good = n == want && f.write(b, n) == n; sum = mz_crc32(sum, b, n); at += n; Serial.write('.'); }
  if (f) f.close(); if (b) BIG_FREE(b); xSemaphoreGive(saveDone); if (!good || sum != crc) { LittleFS.remove("/a.new"); Serial.println("\nERR put: not whole"); return; }
  if (pak.f) pak.f.close(); pak.n = 0; good = LittleFS.rename("/a.new", to); Serial.println(good ? "\nPUT ok" : "\nERR put: name"); 
}
// FILES: what is on the flash drive. CLEAN old: takes away the original TamaPoke's sprites (/mons), which this game never
// reads. Only if this game's own pictures are there and the save was read back whole; nothing else is touched (../clean.py makes the backup first)
static void files(bool clean) {
  if (clean && (!paks[0].n || !LittleFS.exists("/z.pak"))) { Serial.println("ERR clean: no z.pak"); return; }
  if (clean) { saveWait(); xSemaphoreTake(saveDone, 0); }
  std::vector<String> old; size_t n = 0, sum = 0; File d = LittleFS.open("/mons"); if (d && d.isDirectory()) for (File f = d.openNextFile(); f; f = d.openNextFile()) { String q = f.name(); if (q.endsWith(".bin")) { old.push_back(String("/mons/") + q.substring(q.lastIndexOf('/') + 1)); n++; sum += f.size(); } f.close(); }
  if (d) d.close(); size_t gone = 0; if (clean) for (auto &q : old) { gone += LittleFS.remove(q.c_str()); delay(1); }
  if (clean) { if (gone == n) LittleFS.rmdir("/mons"); xSemaphoreGive(saveDone); }
  Serial.printf("FILES old %u (%u bytes), gone %u, used %u of %u, save %s\n", (unsigned)n, (unsigned)sum, (unsigned)gone, (unsigned)LittleFS.usedBytes(), (unsigned)LittleFS.totalBytes(), LittleFS.exists("/pokeweb.sav") ? "there" : "MISSING");
}
static void listen() {
  while (Serial.available()) {
    char c = Serial.read(); if (c != '\n') { if (word_.length() < 4000) word_ += c; continue; } String w = word_; word_ = ""; w.trim();
    if (w.startsWith("TIME ")) { time_t t = atoll(w.c_str() + 5), low = time(nullptr) - 3600; if (t < low) t += (low - t + 86399) / 86400 * 86400; timeval tv = { t, 0 }; settimeofday(&tv, nullptr); unsaved = true; Serial.println("TIME ok"); }  // new mornings (morning.js) may be days ahead: the hour is set, the day never goes back
    else if (w == "RESTED") Serial.printf("RESTED %s; last start: reason %d\n", rested, esp_reset_reason()); else if (w.startsWith("NAP ")) { nap(constrain(atoi(w.c_str() + 4), 1, 60)); Serial.println("NAP done"); }
    else if (w == "WIRES") { Serial.print("WIRES"); for (int a = 8; a < 120; a++) { Wire.beginTransmission(a); if (!Wire.endTransmission()) Serial.printf(" %02x", a); } Serial.println(); }
    else if (w.startsWith("PUT ")) putPak(w);
    else if (w == "FILES") files(false); else if (w == "CLEAN old") files(true);
    else if (w.startsWith("PRESS ")) press((Press)(w[6] - '0')); else if (w == "STAT") stat(); else if (w == "BATTERY") Serial.printf("BATTERY %d%%, %d mV, %s\n", batPct, batteryMv(), batPlugged ? "on the cable" : "alone"); else if (w == "PROF") prof(); else if (w == "TELL") tell = !tell; else if (w == "THINGS") { rec->spy = (int64_t(*)())esp_timer_get_time; rec->spyOut = platLog; } else if (w == "SAVE") { saveWait(); writeSave(); saveWait(); Serial.println("SAVE ok"); }
    else if (w == "WIPE") { saveWait(); xSemaphoreTake(saveDone, 0); LittleFS.remove("/pokeweb.sav"); Serial.println("WIPE ok"); Serial.flush(); delay(200); ESP.restart(); }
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
    buttons(); if (off) { listen(); nap(); vTaskDelay(pdMS_TO_TICKS(20)); continue; }
    { static uint32_t looked = 0; if (!looked || millis() - looked > 5000) { looked = millis() | 1; if (batteryRead()) { char b[40]; snprintf(b, sizeof b, "__battery(%d,%d)", batPct, batPlugged); call(b); } } }
    int64_t t = esp_timer_get_time(); listen(); if (pcTimer) prof(); readTouch(); bool good = tick(); t = esp_timer_get_time() - t; busy += t; worst = std::max(worst, t); frames++;
    if (!good && (millis() > 60000 || esp_reset_reason() != ESP_RST_SW)) { Serial.println("ERR too many errors, starting again"); platRestart(); }  // saved, and back in three seconds; if that did not help it stops
    if (!good) { xSemaphoreTake(sent, portMAX_DELAY); stopHere("too many errors"); for (;;) vTaskDelay(1000); }
    t = esp_timer_get_time(); bool any = rec->finish(screenSurf); if (any && rec->spy) { rec->spy = nullptr; for (int y = 0; y < 30; y++) Serial.printf("TILES %08x\n", rec->now.r[y]); } t = esp_timer_get_time() - t; paintT += t; paintN += rec->painted; cmdN += rec->cmds;
    if (any) { xSemaphoreTake(sent, portMAX_DELAY); changed = rec->now; if (waking) changed.all(); std::swap(showing, screenSurf->px); xSemaphoreGive(go); }  // the last picture may still be on its way while the next is painted: they are two
    if (waking && !--waking) { xSemaphoreTake(sent, portMAX_DELAY); panel->setBrightness(180); xSemaphoreGive(sent); }  // lit once the picture is there
    { static int64_t next = 0; int64_t n = esp_timer_get_time(); if (next > n) vTaskDelay(std::max<int64_t>(1, (next - n) / 1000)); else vTaskDelay(1); next = std::max(n, next) + 16000; }  // 60 a second is plenty
    if (unsaved && millis() - savedAt > (down ? 15000 : 5000)) writeSave();  // a finger on the screen puts it off, but not for ever
   }
}
static bool crashed() { switch (esp_reset_reason()) { case ESP_RST_PANIC: case ESP_RST_INT_WDT: case ESP_RST_TASK_WDT: case ESP_RST_WDT: case ESP_RST_BROWNOUT: return true; default: return false; } }
void setup() {
  std::set_terminate([] { Serial.printf("ERR out of memory? pictures %d KB (%d in one piece), inner %u KB\n", platRoom(false), platRoom(true), heap_caps_get_free_size(MALLOC_CAP_INTERNAL) / 1024); Serial.flush(); delay(100); abort(); });
  Serial.setRxBufferSize(4096); Serial.begin(115200); Serial.setTxTimeoutMs(50); heap_caps_malloc_extmem_enable(48);
  if (!panel->begin(80000000)) Serial.println("ERR screen"); panel->setBrightness(180);
  if (crashed()) { char b[24]; snprintf(b, sizeof b, "reason %d", esp_reset_reason()); stopHere(b); return; }  // never run into the same crash again by itself
  title("TAMAPOKE", 0xFEA0); say("starting...");
  Wire.begin(15, 14); Wire.setClock(400000); Wire.setTimeOut(50); Wire.setTimeout(20); touch.setPins(2, 11); bool t = false; for (int i = 0; i < 3 && !t; i++) { t = touch.begin(Wire, 0x5A, 15, 14); if (!t) delay(150); }
  if (!t) Serial.println("ERR touch"); touch.reset(); touch.setMaxCoordinates(W, W); touch.setMirrorXY(true, true); pinMode(11, INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(11), onTouch, FALLING);
  { esp_task_wdt_config_t w = { 30000, 1, true }; esp_task_wdt_reconfigure(&w); }  // on a nearly full drive a save can look for a free place for more than the usual 5 s: slow, not stuck
  soundBegin(); buttonsBegin(); batteryBegin();
  if (!LittleFS.begin(false, "/littlefs", 10, "storage")) { stopHere("no files"); return; }
  if (!paks[0].open("/z.pak")) { stopHere("no pictures"); return; } paks[1].open("/a.pak");
  time_t was = readSave(); timeval tv = { std::max<time_t>(was, BUILD_TIME), 0 }; settimeofday(&tv, nullptr);
  screenSurf = std::make_shared<Surf>(); bool ok = screenSurf->make(W, W, false); rec = new Rec(); rec->W = W; showing = (uint16_t *)heap_caps_calloc(W * W, 2, MALLOC_CAP_SPIRAM); if (!ok || !showing) { stopHere("no memory"); return; }
  makePlaces();
  saveGo = xSemaphoreCreateBinary(); saveDone = xSemaphoreCreateBinary(); xSemaphoreGive(saveDone); xTaskCreatePinnedToCore(saver, "save", 6 * 1024, nullptr, 1, nullptr, 0);
  go = xSemaphoreCreateBinary(); sent = xSemaphoreCreateBinary(); xSemaphoreGive(sent);
  xTaskCreatePinnedToCore(sender, "send", 6 * 1024, nullptr, 6, nullptr, 0); xTaskCreatePinnedToCore(game, "game", 64 * 1024, nullptr, 5, nullptr, 1);
}
void loop() { vTaskDelay(1000); }
