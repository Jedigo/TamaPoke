// The battery, from the power chip (AXP2101, on the same wires as the touch): how full, and whether a cable is in. Only read
// here, by the task that reads the touch; its charging and voltages stay as the board sets them. engine/batcurve.h is the
// original TamaPoke's: running on battery the voltage tells how full it is, on the cable the chip's own count does.
#pragma once
#include "engine/batcurve.h"
static BatMonitor batMon; static bool batOk = false, batAlone = false; static int batPct = -1; static bool batPlugged = false;
static int pmuGet(uint8_t r) { Wire.beginTransmission(0x34); Wire.write(r); if (Wire.endTransmission(false) != 0 || Wire.requestFrom(0x34, 1) != 1) return -1; return Wire.read(); }
static bool pmuBit0(uint8_t r) { int v = pmuGet(r); if (v < 0) return false; if (v & 1) return true; Wire.beginTransmission(0x34); Wire.write(r); Wire.write(v | 1); return Wire.endTransmission() == 0; }
static void batteryBegin() { batOk = pmuBit0(0x30) && pmuBit0(0x68); if (!batOk) Serial.println("ERR battery chip"); }  // measure its voltage; notice whether one is connected
static int batteryMv() { int h = pmuGet(0x34), l = pmuGet(0x35); return h < 0 || l < 0 ? -1 : (h & 0x1F) << 8 | l; }
static bool batteryRead() {  // true: something to tell. A failed reading changes nothing
  if (!batOk) return false; int a = pmuGet(0x00), b = pmuGet(0x01); if (a < 0 || b < 0) return false;
  bool there = a & 8, plugged = (a & 0x20) && !(b & 8), alone = there && !plugged; int pct = -1;
  if (alone != batAlone) { batMon.reset(); batMon.seed(batPct); batAlone = alone; }  // the cable is out: from here on it only goes down
  if (alone) pct = batMon.sample(batteryMv(), millis()); if (there && pct < 0) { pct = pmuGet(0xA4); if (pct < 0) return false; }
  if (pct == batPct && plugged == batPlugged) return false; batPct = pct; batPlugged = plugged; return true;
}
