// The JavaScript engine (quickjs-ng, MIT), as one file: fetched by build.sh into engine/.
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <sys/time.h>
#include <time.h>
#include <malloc.h>
#pragma GCC diagnostic ignored "-Wformat-truncation"
#include "engine/quickjs.h"
// the busiest parts run from the fast inner memory instead of the flash
#define FAST(n) __attribute__((section(".iram1.js" #n)))
static JSValue FAST(1) JS_CallInternal(JSContext *, JSValueConst, JSValueConst, JSValueConst, int, JSValueConst *, int);
static JSValue FAST(2) JS_GetPropertyInternal(JSContext *, JSValueConst, JSAtom, JSValueConst, bool);
static JSValue FAST(3) js_call_c_function(JSContext *, JSValueConst, JSValueConst, int, JSValueConst *, int);
void *FAST(4) js_malloc_rt(JSRuntime *, size_t);
void FAST(5) js_free_rt(JSRuntime *, void *);
JSValue FAST(6) JS_GetPropertyValue(JSContext *, JSValueConst, JSValue);
#include "engine/quickjs-rom.c"  // made by ../engine.py
