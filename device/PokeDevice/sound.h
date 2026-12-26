// The speaker: ES8311 (over I2C) and an amplifier. The chip's settings are those of ../../audio.cpp, known to work on this board.
// Notes come from the game (audio.js, by way of shim.js) and are mixed here, in a task of their own.
#pragma once
#include <ESP_I2S.h>
static const int RATE = 16000, AMP = 46;
struct Note { float hz, ms, vol; double at; bool soft; float ph; };
static I2SClass i2s; static QueueHandle_t noteQ = nullptr;
static void soundPower(bool on) { digitalWrite(AMP, on && noteQ); }
void platTone(float hz, double at, float ms, float vol, bool soft) { Note n = { hz, ms, vol, at, soft, 0 }; if (noteQ && hz > 0 && ms > 0) xQueueSend(noteQ, &n, 0); }
static void soundTask(void *) {
  static Note on[24]; int k = 0; double clock = 0, shift = 0; static int16_t out[128 * 2]; const float step = 1000.0f / RATE;
  for (;;) {
    Note n; while (k < 24 && xQueueReceive(noteQ, &n, k ? 0 : portMAX_DELAY)) { if (!k) { clock = n.at; shift = 0; } if (n.at + shift < clock) shift = clock - n.at; n.at += shift; on[k++] = n; }  // late ones move together, so a tune keeps its rhythm
    for (int i = 0; i < 128; i++) {
      float v = 0; double t = clock + i * step;
      for (int j = 0; j < k; j++) { Note &q = on[j]; float d = t - q.at; if (d < 0 || d >= q.ms) continue; q.ph += q.hz / RATE; if (q.ph >= 1) q.ph -= (int)q.ph; float w = q.soft ? (q.ph < 0.5f ? 4 * q.ph - 1 : 3 - 4 * q.ph) : q.ph < 0.5f ? 1 : -1; float e = std::min(1.0f, std::min(d / 3, (q.ms - d) / 5)); v += w * e * q.vol; }
      int s = (int)(v * 2.5f * 32767); out[i * 2] = out[i * 2 + 1] = std::max(-20000, std::min(20000, s));
    }
    i2s.write((uint8_t *)out, sizeof out); clock += 128 * step; int m = 0; for (int j = 0; j < k; j++) if (on[j].at + on[j].ms > clock) on[m++] = on[j]; k = m;
    if (!k) { memset(out, 0, sizeof out); for (int i = 0; i < 12; i++) i2s.write((uint8_t *)out, sizeof out); }  // silence behind it, or the last bit would be heard again
  }
}
static bool esW(uint8_t reg, uint8_t v) { Wire.beginTransmission(0x18); Wire.write(reg); Wire.write(v); return Wire.endTransmission() == 0; }
static uint8_t esR(uint8_t reg) { Wire.beginTransmission(0x18); Wire.write(reg); Wire.endTransmission(false); Wire.requestFrom(0x18, 1); return Wire.available() ? Wire.read() : 0; }
static void soundBegin() {
  pinMode(AMP, OUTPUT); digitalWrite(AMP, LOW); i2s.setPins(9, 45, 8, 10, 16);
  if (!i2s.begin(I2S_MODE_STD, RATE, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO, I2S_STD_SLOT_BOTH)) { Serial.println("ERR sound: i2s"); return; }
  Wire.beginTransmission(0x18); if (Wire.endTransmission() != 0) { Serial.println("ERR sound: no answer"); return; }
  static const uint8_t A[][2] = { {0x0D,0xFA},{0x44,0x08},{0x44,0x08},{0x01,0x30},{0x02,0x00},{0x03,0x10},{0x16,0x24},{0x04,0x10},{0x05,0x00},{0x0B,0x00},{0x0C,0x00},{0x10,0x1F},{0x11,0x7F},{0x00,0x80},{0x00,0x80},{0x01,0xBF} };
  for (auto &a : A) esW(a[0], a[1]); esW(0x06, esR(0x06) & ~0x20);
  static const uint8_t B[][2] = { {0x13,0x10},{0x1B,0x0A},{0x1C,0x6A},{0x44,0x58},{0x02,0x18},{0x05,0x00},{0x03,0x10},{0x04,0x20} };
  for (auto &a : B) esW(a[0], a[1]); esW(0x07, esR(0x07) & 0xC0); esW(0x08, 0xFF); esW(0x06, (esR(0x06) & 0xE0) | 0x03);
  static const uint8_t C[][2] = { {0x09,0x0C},{0x0A,0x0C},{0x00,0x80},{0x01,0xBF},{0x09,0x0C},{0x0A,0x0C},{0x17,0xBF},{0x0E,0x02},{0x12,0x00},{0x14,0x1A},{0x0D,0x01},{0x15,0x40},{0x37,0x08},{0x45,0x00},{0x32,0xBF} };
  for (auto &a : C) esW(a[0], a[1]); esW(0x31, esR(0x31) & 0x9F);
  noteQ = xQueueCreate(32, sizeof(Note)); xTaskCreatePinnedToCore(soundTask, "sound", 4096, nullptr, 7, nullptr, 0); soundPower(true); Serial.println("SOUND ok");
}
