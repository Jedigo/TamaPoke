// The JavaScript engine (quickjs-ng, MIT), as one file: fetched by build.sh into engine/.
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <sys/time.h>
#include <time.h>
#include <malloc.h>
#pragma GCC diagnostic ignored "-Wformat-truncation"
#include "engine/quickjs-amalgam.c"
