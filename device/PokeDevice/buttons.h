// The two buttons on the side. Top: power (GPIO 3, high while pressed; held 4 s its chip cuts the power, whatever the
// program does). Bottom: BOOT (GPIO 0, low while pressed). A small task looks at them, as a frame can take a while.
#pragma once
#include "engine/bootbutton.h"
enum Press : uint8_t { P_SCREEN, P_HELD, P_HOME, P_SOUND };
static QueueHandle_t pressQ = nullptr;
static void press(Press p) { if (pressQ) xQueueSend(pressQ, &p, 0); }
static void buttonTask(void *) {
  BootButton boot; boot.begin(digitalRead(0) == LOW, millis());
  bool raw = digitalRead(3) == HIGH, on = raw, armed = !raw, told = false; uint32_t changed = millis(), since = changed;  // held since it was turned on: not a press
  for (;; vTaskDelay(pdMS_TO_TICKS(5))) {
    uint32_t t = millis(); BootButton::Action a = boot.update(digitalRead(0) == LOW, t);
    if (a == BootButton::SINGLE) press(P_HOME); else if (a == BootButton::DOUBLE) press(P_SOUND);
    bool now = digitalRead(3) == HIGH; if (now != raw) { raw = now; changed = t; }
    if (on != raw && t - changed >= 25) { on = raw; if (on) { since = t; told = false; } else { if (armed && !told) press(P_SCREEN); armed = true; } }
    if (on && armed && !told && t - since > 900) { told = true; press(P_HELD); }  // on its way to off: the game is saved
  }
}
static void buttonsBegin() { pinMode(0, INPUT_PULLUP); pinMode(3, INPUT); pressQ = xQueueCreate(8, sizeof(Press)); xTaskCreatePinnedToCore(buttonTask, "buttons", 3072, nullptr, 3, nullptr, 0); }
