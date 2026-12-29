// The game's JavaScript with a canvas to paint on. Shared by the board (PokeDevice.ino) and the
// computer (../host.cpp); each gives the plat* functions.
#pragma once
#include <map>
#include <string>
#include "raster.h"
#include "replay.h"
extern "C" {
#include "engine/quickjs.h"
}
#ifdef PACK_H
#include PACK_H
#else
#include "pack.h"
#endif

double platMs(); bool platCold(); void platClock(double);  // cold: it was off, not only restarted; clock: seconds
void platLog(const char *s);
bool platRead(const char *name, uint8_t **buf, size_t *len);  // *buf from BIG_ALLOC
int platPlaces(bool big);  // free places for a background; big: is the one free that a very big sprite fits into
size_t platSize(const char *name);  // of a sprite file, 0 if there is none
int platRoom(bool one);  // free memory for pictures, KB: all, or the biggest piece
void platRestart();
void platSave(const std::string &text);  // the save changed
void platTone(float hz, double at, float ms, float vol, bool soft);

static JSRuntime *rt; static JSContext *cx;
static JSClassID ctxClass, gradClass;
static JSAtom atomC;
static std::map<std::string, std::string> kept;
static SurfP screenSurf; static Painter *screenP = nullptr; static Rec *rec = nullptr;  // rec: the screen's commands; without it the screen is painted at once (tests)
extern const int EMOJI_PX, EMOJI_N; extern const uint32_t EMOJI_CODES[]; extern const uint8_t EMOJI_RGBA[];

static const PackFile *packed(const char *n) { for (int i = 0; i < PACK_N; i++) if (!strcmp(PACK[i].name, n)) return &PACK[i]; return nullptr; }
static void fail(const char *where) {
  JSValue e = JS_GetException(cx); const char *s = JS_ToCString(cx, e); JSValue st = JS_GetPropertyStr(cx, e, "stack"); const char *t = JS_ToCString(cx, st);
  std::string m = std::string("ERR ") + where + ": " + (s ? s : "?") + "\n" + (t ? t : ""); platLog(m.c_str()); JS_FreeCString(cx, s); JS_FreeCString(cx, t); JS_FreeValue(cx, st); JS_FreeValue(cx, e);
}

// ---- colours
static int hex1(char c) { return c <= '9' ? c - '0' : (c | 32) - 'a' + 10; }
static bool colour(const char *s, Col &c) {
  if (*s == '#') { size_t n = strlen(s + 1); if (n == 3 || n == 4) { c.r = hex1(s[1]) * 17; c.g = hex1(s[2]) * 17; c.b = hex1(s[3]) * 17; c.a = 256; } else if (n >= 6) { c.r = hex1(s[1]) * 16 + hex1(s[2]); c.g = hex1(s[3]) * 16 + hex1(s[4]); c.b = hex1(s[5]) * 16 + hex1(s[6]); c.a = n == 8 ? (hex1(s[7]) * 16 + hex1(s[8])) * 256 / 255 : 256; } else return false; return true; }
  if (!strncmp(s, "rgb", 3)) { while (*s && *s != '(') s++; if (*s) s++; float v[4] = { 0, 0, 0, 1 }; for (int i = 0; i < 4 && *s && *s != ')'; i++) { char *e; v[i] = strtof(s, &e); if (e == s) return false; s = e; while (*s == ',' || *s == ' ') s++; } auto q = [](float f) { return (uint8_t)std::max(0.0f, std::min(255.0f, f + 0.5f)); }; c.r = q(v[0]); c.g = q(v[1]); c.b = q(v[2]); c.a = (uint16_t)(std::max(0.0f, std::min(1.0f, v[3])) * 256); return true; }
  if (!strcmp(s, "transparent")) { c = Col(); c.a = 0; return true; }
  return false;
}

// ---- the context
struct GradJS { std::shared_ptr<Grad> g; std::vector<std::pair<float, Col>> stops; };
static Painter *P(JSValueConst v) { return (Painter *)JS_GetOpaque(v, ctxClass); }
static JSValue newCtx(SurfP s) { JSValue o = JS_NewObjectClass(cx, ctxClass); Painter *p = new Painter(); p->attach(s); JS_SetOpaque(o, p); return o; }
static SurfP newSurf(int w, int h) { auto s = std::make_shared<Surf>(); w = std::max(1, w); h = std::max(1, h); int k = w > 600 ? 2 : 1; bool ok = s->make(w / k, h / k, !(w >= 300 && h >= 300)); s->k = k; if (!ok) { char b[80]; snprintf(b, sizeof b, "ERR no room for a picture of %d x %d (%d KB, %d in one piece)", w, h, platRoom(false), platRoom(true)); platLog(b); }; return s; }
enum { SAVE, RESTORE, BEGIN, CLOSE, MOVE, LINE, QUAD, BEZIER, ARC, ELLIPSE, RECT, ROUND, FILL, STROKE, CLIP, FILLRECT, STROKERECT, CLEARRECT, IMAGE, TEXT, TRANSLATE, ROTATE, SCALE, SETT, DASH, PUT, NOPS };
static const char *OPS[] = { "save", "restore", "beginPath", "closePath", "moveTo", "lineTo", "quadraticCurveTo", "bezierCurveTo", "arc", "ellipse", "rect", "roundRect", "fill", "stroke", "clip", "fillRect", "strokeRect", "clearRect", "drawImage", "fillText", "translate", "rotate", "scale", "setTransform", "setLineDash", "putImageData" };
static uint32_t opN[NOPS]; static int64_t opT[NOPS]; static int64_t (*opClock)() = nullptr;  // where the time goes (tests)

static Surf *surfOf(JSContext *c, JSValueConst v, SurfP &hold) { JSValue q = JS_GetProperty(c, v, atomC); Painter *p = P(q); if (p) hold = p->s; JS_FreeValue(c, q); return hold.get(); }
static std::map<uint32_t, SurfP> &emojis() { static std::map<uint32_t, SurfP> m; return m; }
static Surf *emojiOf(uint32_t code) {
  auto &m = emojis(); auto i = m.find(code); if (i != m.end()) return i->second.get(); int k = 0; while (k < EMOJI_N && EMOJI_CODES[k] != code) k++; if (k == EMOJI_N) return nullptr;
  auto s = std::make_shared<Surf>(); int n = EMOJI_PX; if (!s->make(n, n, true)) return nullptr; const uint8_t *q = EMOJI_RGBA + (size_t)k * n * n * 4; for (int j = 0; j < n * n; j++, q += 4) { s->px[j] = to565(q[0], q[1], q[2]); s->a[j] = q[3]; } m[code] = s; return s.get();
}
static SurfP emojiAt(uint32_t code, int w) {  // at the size it is shown, made once
  auto &m = emojis(); uint32_t k = code | (uint32_t)w << 20; auto i = m.find(k); if (i != m.end()) return i->second; Surf *e = emojiOf(code); auto s = std::make_shared<Surf>(); if (!e || !s->make(w, w, true)) return nullptr;
  Painter q; q.attach(s); q.st.smooth = true; q.image(*e, 0, 0, e->w, e->h, 0, 0, w, w); m[k] = s; return s;
}
static int decode(const char *s, uint32_t *out, int max) { int n = 0; const uint8_t *p = (const uint8_t *)s; while (*p && n < max) { uint32_t c = *p++; if (c > 127) { int k = c > 239 ? 3 : c > 223 ? 2 : 1; c &= 63 >> k; while (k-- && *p) c = (c << 6) | (*p++ & 63); } if (c != 0xFE0F) out[n++] = c; } return n; }
static uint8_t *bytes(JSContext *c, JSValueConst v, size_t *n) { size_t off, len, bpe, all; JSValue b = JS_GetTypedArrayBuffer(c, v, &off, &len, &bpe); if (JS_IsException(b)) return nullptr; uint8_t *p = JS_GetArrayBuffer(c, &all, b); JS_FreeValue(c, b); *n = len; return p ? p + off : nullptr; }

static JSValue cOp(JSContext *c, JSValueConst self, int n, JSValueConst *a, int op) {
  Painter *p = P(self); if (!p || !p->s) return JS_UNDEFINED; int64_t t0 = opClock ? opClock() : 0; Rec *R = p == screenP ? rec : nullptr;
  if (!R && ((op >= FILL && op <= TEXT && op != CLIP) || op == PUT)) {  // a picture is painted on: it becomes another, also for a frame that has yet to paint it
    if (rec && p->s->held == rec->frame) { auto q = std::make_shared<Surf>(); Surf &o = *p->s; q->k = o.k; if (o.ix) { q->w = o.w; q->h = o.h; q->ix = o.ix; q->pal = o.pal; q->cx = o.cx; q->cy = o.cy; q->cw = o.cw; q->ch = o.ch; } else if (q->make(o.w, o.h, o.a)) { memcpy(q->px, o.px, (size_t)o.w * o.h * 2); if (o.a) memcpy(q->a, o.a, (size_t)o.w * o.h); } p->s = q; }
    if (p->s->ix) p->s->solid(); if (!p->s->px) return JS_UNDEFINED; p->s->id = Surf::fresh();
  }
  float f[9] = { 0 }; int nf = 0;
  if (op != TEXT && op != PUT && op != DASH && op != FILL && op != CLIP && !(op == STROKE)) for (int i = op == IMAGE ? 1 : 0; i < n && nf < 9; i++) { double d; if (JS_ToFloat64(c, &d, a[i])) return JS_EXCEPTION; f[nf++] = (float)d; if (d != d) return JS_UNDEFINED; }
  if (R) switch (op) {
    case BEGIN: R->newPath(); goto done; case CLOSE: R->path(p->st, Rec::P_CLOSE, f, 0); goto done; case MOVE: R->path(p->st, Rec::P_MOVE, f, 2); goto done; case LINE: R->path(p->st, Rec::P_LINE, f, 2); goto done;
    case QUAD: R->path(p->st, Rec::P_QUAD, f, 4); goto done; case BEZIER: R->path(p->st, Rec::P_BEZ, f, 6); goto done; case RECT: R->path(p->st, Rec::P_RECT, f, 4); goto done; case ROUND: R->path(p->st, Rec::P_ROUND, f, 5); goto done;
    case ARC: { float q[8] = { f[0], f[1], f[2], f[2], 0, f[3], f[4], nf > 5 && f[5] ? 1.0f : 0 }; R->path(p->st, Rec::P_ELL, q, 8); goto done; } case ELLIPSE: f[7] = nf > 7 && f[7] ? 1 : 0; R->path(p->st, Rec::P_ELL, f, 8); goto done;
    case STROKE: R->stroke(p->st, p->scale()); goto done; case FILLRECT: R->rect(p->st, f, false); goto done; case CLEARRECT: R->rect(p->st, f, true); goto done; case STROKERECT: R->frameOf(p->st, f, p->scale()); goto done;
    default: break;
  }
  switch (op) {
    case SAVE: p->save(); break; case RESTORE: p->restore(); break; case BEGIN: p->begin(); break; case CLOSE: p->close(); break;
    case MOVE: p->move(f[0], f[1]); break; case LINE: p->line(f[0], f[1]); break; case QUAD: p->quad(f[0], f[1], f[2], f[3]); break;
    case BEZIER: p->bezier(f); break;
    case ARC: p->ellipse(f[0], f[1], f[2], f[2], 0, f[3], f[4], nf > 5 && f[5]); break;
    case ELLIPSE: p->ellipse(f[0], f[1], f[2], f[3], f[4], f[5], f[6], nf > 7 && f[7]); break;
    case RECT: p->rect(f[0], f[1], f[2], f[3]); break; case ROUND: p->round(f[0], f[1], f[2], f[3], f[4]); break;
    case FILL: case CLIP: { bool eo = false; if (n) { const char *s = JS_ToCString(c, a[0]); eo = s && !strcmp(s, "evenodd"); JS_FreeCString(c, s); } if (R) { if (op == FILL) R->fill(p->st, eo); else R->clip(*p, eo); } else if (op == FILL) p->fill(eo); else p->clip(eo); break; }
    case STROKE: p->stroke(); break;
    case FILLRECT: p->fillRect(f[0], f[1], f[2], f[3]); break; case CLEARRECT: p->fillRect(f[0], f[1], f[2], f[3], true); break;
    case STROKERECT: { auto k = p->path; bool h = p->has; p->begin(); p->rect(f[0], f[1], f[2], f[3]); p->stroke(); p->path.swap(k); p->has = h; break; }
    case IMAGE: { SurfP hold; Surf *q = surfOf(c, a[0], hold); if (!q || (!q->px && !q->ix)) break; float w = q->w * q->k, h = q->h * q->k; float e[8] = { 0, 0, w, h, f[0], f[1], nf == 2 ? w : f[2], nf == 2 ? h : f[3] }; if (nf > 4) memcpy(e, f, sizeof e); if (R) R->image(p->st, hold, e); else p->image(*q, e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7]); break; }
    case TEXT: {
      const char *s = JS_ToCString(c, a[0]); if (!s) return JS_EXCEPTION; double x, y; JS_ToFloat64(c, &x, a[1]); JS_ToFloat64(c, &y, a[2]); uint32_t t[128]; int k = decode(s, t, 128); JS_FreeCString(c, s); float z = p->st.font;
      if (k && emojiOf(t[0])) { int w = std::max(4, (int)(z * 1.25f * p->scale() + 0.5f)); SurfP e = emojiAt(t[0], w); if (!e) break; float d = w / p->scale(), k = p->scale(); bool sm = p->st.smooth; p->st.smooth = false; float q[8] = { 0, 0, (float)w, (float)w, floorf((x - (p->st.align ? d / 2 : 0)) * k + 0.5f) / k, floorf((y - d / 2) * k + 0.5f) / k, d, d }; if (R) R->image(p->st, e, q); else p->image(*e, q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]); p->st.smooth = sm; break; }
      if (p->st.align) x -= k * z * 0.602f / (p->st.align == 1 ? 2 : 1); y += p->st.base == 1 ? z * 0.76f : p->st.base == 2 ? z * 0.35f : 0; if (R) R->text(p->st, t, k, x, y); else p->text(t, k, x, y); break; }
    case TRANSLATE: p->mul(1, 0, 0, 1, f[0], f[1]); break; case SCALE: p->mul(f[0], 0, 0, f[1], 0, 0); break;
    case ROTATE: { float k = cosf(f[0]), q = sinf(f[0]); p->mul(k, q, -q, k, 0, 0); break; }
    case SETT: p->setT(f[0], f[1], f[2], f[3], f[4], f[5]); break;
    case DASH: { JSValue l = JS_GetPropertyStr(c, a[0], "length"); int32_t k = 0; JS_ToInt32(c, &k, l); k = std::min<int32_t>(4, k); for (int i = 0; i < k; i++) { JSValue v = JS_GetPropertyUint32(c, a[0], i); double d; JS_ToFloat64(c, &d, v); p->st.dash[i] = d; JS_FreeValue(c, v); } p->st.nDash = k; break; }
    case PUT: { JSValue w = JS_GetPropertyStr(c, a[0], "width"), h = JS_GetPropertyStr(c, a[0], "height"), d = JS_GetPropertyStr(c, a[0], "data"); int32_t W, H; JS_ToInt32(c, &W, w); JS_ToInt32(c, &H, h); size_t len; uint8_t *q = bytes(c, d, &len); Surf &s = *p->s; if (q) for (int y = 0; y < std::min<int>(H, s.h); y++) for (int x = 0; x < std::min<int>(W, s.w); x++) { uint8_t *e = q + (y * W + x) * 4; size_t i = (size_t)y * s.w + x; s.px[i] = to565(e[0], e[1], e[2]); if (s.a) s.a[i] = e[3]; } JS_FreeValue(c, d); break; }
  }
  done:
  opN[op]++; if (opClock) opT[op] += opClock() - t0; return JS_UNDEFINED;
}
enum { FSTYLE, SSTYLE, LW, FONT, ALPHA, BASE, ALIGN, SMOOTH, LCAP, LJOIN, COMP, QUALITY };
static const char *PROPS[] = { "fillStyle", "strokeStyle", "lineWidth", "font", "globalAlpha", "textBaseline", "textAlign", "imageSmoothingEnabled", "lineCap", "lineJoin", "globalCompositeOperation", "imageSmoothingQuality" };
static JSValue cSet(JSContext *c, JSValueConst self, JSValueConst v, int k) {
  Painter *p = P(self); if (!p) return JS_UNDEFINED; State &s = p->st;
  if (k == LW || k == ALPHA) { double d; JS_ToFloat64(c, &d, v); if (d == d) { if (k == LW) { if (d > 0) s.lw = d; } else if (d >= 0 && d <= 1) s.alpha = d; } return JS_UNDEFINED; }
  if (k == SMOOTH) { s.smooth = JS_ToBool(c, v); return JS_UNDEFINED; }
  if (k == FSTYLE && JS_IsObject(v)) { GradJS *g = (GradJS *)JS_GetOpaque(v, gradClass); if (g) { auto &st = g->stops; if (st.size()) for (int i = 0; i <= 64; i++) { float t = i / 64.0f; size_t j = 0; while (j + 1 < st.size() && st[j + 1].first < t) j++; const auto &a = st[j], &b = st[std::min(j + 1, st.size() - 1)]; float q = b.first > a.first ? std::max(0.0f, std::min(1.0f, (t - a.first) / (b.first - a.first))) : 0; Col &o = g->g->lut[i]; o.r = a.second.r + (b.second.r - a.second.r) * q; o.g = a.second.g + (b.second.g - a.second.g) * q; o.b = a.second.b + (b.second.b - a.second.b) * q; o.a = a.second.a + ((int)b.second.a - a.second.a) * q; } Mix x; x.f(g->g->x); x.f(g->g->y); x.f(g->g->r0); x.f(g->g->r1); for (auto &q : g->g->lut) x.c(q); g->g->id = x.h; s.grad = g->g; } return JS_UNDEFINED; }
  const char *t = JS_ToCString(c, v); if (!t) return JS_EXCEPTION;
  switch (k) {
    case FSTYLE: if (colour(t, s.fill)) s.grad = nullptr; else platLog((std::string("colour? ") + t).c_str()); break; case SSTYLE: if (!colour(t, s.stroke)) platLog((std::string("colour? ") + t).c_str()); break;
    case FONT: { const char *q = strstr(t, "px"); if (q) { while (q > t && ((q[-1] >= '0' && q[-1] <= '9') || q[-1] == '.')) q--; s.font = strtof(q, nullptr); } break; }
    case BASE: s.base = !strcmp(t, "top") ? 1 : !strcmp(t, "middle") ? 2 : 0; break; case ALIGN: s.align = !strcmp(t, "center") ? 1 : !strcmp(t, "right") || !strcmp(t, "end") ? 2 : 0; break;
    case LCAP: s.cap = *t == 'r' ? 1 : *t == 's' ? 2 : 0; break; case LJOIN: s.join = *t == 'r' ? 1 : *t == 'b' ? 2 : 0; break;
    case COMP: s.comp = !strcmp(t, "source-in") ? SRC_IN : !strcmp(t, "source-atop") ? SRC_ATOP : !strcmp(t, "soft-light") ? SOFT : OVER; break;
  }
  JS_FreeCString(c, t); return JS_UNDEFINED;
}
// a shape and its colour in one call (pack.py puts these into gfx.js): the same as fillStyle, beginPath, arc.. and fill
enum { S_RECT, S_ROUND, S_CIRCLE, S_ELLIPSE };
static JSValue cShape(JSContext *c, JSValueConst self, int n, JSValueConst *a, int op) {
  static const int L[] = { FILLRECT, ROUND, ARC, ELLIPSE }; if (n < 4) return JS_UNDEFINED; JSValue e = cSet(c, self, a[0], FSTYLE); if (JS_IsException(e)) return e; if (op == S_RECT) return cOp(c, self, n - 1, a + 1, FILLRECT);
  double r[2]; cOp(c, self, 0, nullptr, BEGIN); JSValue q[8]; for (int i = 1; i < n && i < 8; i++) q[i - 1] = a[i];
  if (op == S_CIRCLE) { JS_ToFloat64(c, r, a[3]); q[2] = JS_NewFloat64(c, r[0] > 0 ? r[0] : 0); q[3] = JS_NewInt32(c, 0); q[4] = JS_NewFloat64(c, 2 * M_PI); cOp(c, self, 5, q, ARC); }
  else if (op == S_ELLIPSE) { if (n < 5) return JS_UNDEFINED; q[4] = q[5] = JS_NewInt32(c, 0); q[6] = JS_NewFloat64(c, 2 * M_PI); cOp(c, self, 7, q, ELLIPSE); } else cOp(c, self, n - 1, a + 1, L[op]);
  return cOp(c, self, 0, nullptr, FILL);
}
static JSValue cWidth(JSContext *c, JSValueConst self, int, JSValueConst *a) { Painter *p = P(self); double z = 0; JS_ToFloat64(c, &z, a[1]); if (p) p->st.font = z; const char *s = JS_ToCString(c, a[0]); uint32_t t[256]; int n = s ? decode(s, t, 256) : 0; JS_FreeCString(c, s); return JS_NewFloat64(c, n * 0.602 * z); }
static JSValue cGet(JSContext *c, JSValueConst self, int k) { Painter *p = P(self); if (!p) return JS_UNDEFINED; return k == LW ? JS_NewFloat64(c, p->st.lw) : k == ALPHA ? JS_NewFloat64(c, p->st.alpha) : k == SMOOTH ? JS_NewBool(c, p->st.smooth) : JS_UNDEFINED; }
static JSValue cMeasure(JSContext *c, JSValueConst self, int, JSValueConst *a) { const char *s = JS_ToCString(c, a[0]); uint32_t t[256]; int n = s ? decode(s, t, 256) : 0; JS_FreeCString(c, s); Painter *p = P(self); JSValue o = JS_NewObject(c); JS_SetPropertyStr(c, o, "width", JS_NewFloat64(c, n * 0.602 * (p ? p->st.font : 10))); return o; }
static JSValue cMatrix(JSContext *c, JSValueConst self, int, JSValueConst *) { Painter *p = P(self); JSValue o = JS_NewObject(c); const char *N[] = { "a", "b", "c", "d", "e", "f" }; for (int i = 0; i < 6; i++) JS_SetPropertyStr(c, o, N[i], JS_NewFloat64(c, p ? p->st.m[i] * p->s->k : 0)); return o; }
static JSValue cResize(JSContext *c, JSValueConst self, int, JSValueConst *a) { Painter *p = P(self); int32_t w, h; JS_ToInt32(c, &w, a[0]); JS_ToInt32(c, &h, a[1]); if (p->s == screenSurf) { p->reset(); return JS_UNDEFINED; } if (p->s && p->s->w * p->s->k == w && p->s->h * p->s->k == h && p->s.use_count() == 1) { size_t n = (size_t)w * h; if (p->s->a) memset(p->s->a, 0, n / (p->s->k * p->s->k)); p->s->id = Surf::fresh(); p->reset(); } else { p->s = nullptr; p->attach(newSurf(w, h)); } return JS_UNDEFINED; }
static JSValue imageData(JSContext *c, int w, int h, uint8_t **out) { JSValue o = JS_NewObject(c), g = JS_GetGlobalObject(c), k = JS_GetPropertyStr(c, g, "Uint8ClampedArray"), n = JS_NewInt32(c, w * h * 4), d = JS_CallConstructor(c, k, 1, &n); size_t len; if (out) *out = bytes(c, d, &len); JS_SetPropertyStr(c, o, "data", d); JS_SetPropertyStr(c, o, "width", JS_NewInt32(c, w)); JS_SetPropertyStr(c, o, "height", JS_NewInt32(c, h)); JS_FreeValue(c, k); JS_FreeValue(c, g); return o; }
static JSValue cNewData(JSContext *c, JSValueConst, int, JSValueConst *a) { int32_t w, h; JS_ToInt32(c, &w, a[0]); JS_ToInt32(c, &h, a[1]); return imageData(c, w, h, nullptr); }
static JSValue cGetData(JSContext *c, JSValueConst self, int, JSValueConst *a) {
  int32_t v[4]; for (int i = 0; i < 4; i++) JS_ToInt32(c, &v[i], a[i]); uint8_t *q = nullptr; JSValue o = imageData(c, v[2], v[3], &q); Painter *p = P(self); if (!q || !p) return o; Surf &s = *p->s; if (s.ix && !s.solid()) return o;
  for (int y = 0; y < v[3]; y++) for (int x = 0; x < v[2]; x++, q += 4) { int X = x + v[0], Y = y + v[1]; if (X < 0 || Y < 0 || X >= s.w || Y >= s.h) continue; size_t i = (size_t)Y * s.w + X; uint16_t e = s.px[i]; q[0] = (e >> 11) * 255 / 31; q[1] = ((e >> 5) & 63) * 255 / 63; q[2] = (e & 31) * 255 / 31; q[3] = s.a ? s.a[i] : 255; }
  return o; }
static JSValue cRadial(JSContext *c, JSValueConst self, int, JSValueConst *a) { double v[6]; for (int i = 0; i < 6; i++) JS_ToFloat64(c, &v[i], a[i]); Painter *p = P(self); auto *g = new GradJS(); g->g = std::make_shared<Grad>(); float *m = p->st.m, z = p->scale(); *g->g = Grad(); g->g->x = m[0] * v[0] + m[2] * v[1] + m[4]; g->g->y = m[1] * v[0] + m[3] * v[1] + m[5]; g->g->r0 = v[2] * z; g->g->r1 = v[5] * z; JSValue o = JS_NewObjectClass(c, gradClass); JS_SetOpaque(o, g); return o; }
static JSValue gStop(JSContext *c, JSValueConst self, int, JSValueConst *a) { GradJS *g = (GradJS *)JS_GetOpaque(self, gradClass); double t; JS_ToFloat64(c, &t, a[0]); const char *s = JS_ToCString(c, a[1]); Col q; colour(s, q); JS_FreeCString(c, s); g->stops.push_back({ (float)t, q }); return JS_UNDEFINED; }

// ---- __dev: files, time, the save, and the slow loops of the sprite reader done here
static std::map<void *, std::pair<std::string, size_t>> filesHeld;
static void *bigBuf(JSRuntime *, void *, void *p, size_t n) { if (!n) { filesHeld.erase(p); BIG_FREE(p); } return nullptr; }  // only ever freed
static JSValue dRead(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *n = JS_ToCString(c, a[0]); uint8_t *b = nullptr; size_t len = 0; bool ok = false; const PackFile *f = packed(n); if (f) { b = (uint8_t *)BIG_ALLOC(f->len); len = f->len; ok = b; if (b) memcpy(b, f->data, len); } else ok = platRead(n, &b, &len); if (ok) filesHeld[b] = { n, len }; JS_FreeCString(c, n); return ok ? JS_NewArrayBuffer(c, b, len, 0, bigBuf, nullptr, false) : JS_NULL; }
static JSValue dMs(JSContext *c, JSValueConst, int, JSValueConst *) { return JS_NewFloat64(c, platMs()); }
static JSValue dLog(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *s = JS_ToCString(c, a[0]); platLog(s ? s : "?"); JS_FreeCString(c, s); return JS_UNDEFINED; }
static JSValue dLoad(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *k = JS_ToCString(c, a[0]); auto i = kept.find(k); JS_FreeCString(c, k); return i == kept.end() ? JS_NULL : JS_NewStringLen(c, i->second.data(), i->second.size()); }
static JSValue dStore(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *k = JS_ToCString(c, a[0]), *v = JS_ToCString(c, a[1]); kept[k] = v; platSave(kept[k]); JS_FreeCString(c, k); JS_FreeCString(c, v); return JS_UNDEFINED; }
static JSValue dDrop(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *k = JS_ToCString(c, a[0]); kept.erase(k); JS_FreeCString(c, k); return JS_UNDEFINED; }
static JSValue dCtx(JSContext *c, JSValueConst, int, JSValueConst *a) { int32_t w, h; JS_ToInt32(c, &w, a[1]); JS_ToInt32(c, &h, a[2]); bool main = JS_ToBool(c, a[3]); if (main) { JSValue o = newCtx(screenSurf); screenP = P(o); return o; } SurfP s = newSurf(w, h); JSValue o = newCtx(s); if (!s->px) JS_SetPropertyStr(c, o, "lost", JS_TRUE); return o; }  // lost: there was no room, it stays empty
static JSValue dPalette(JSContext *c, JSValueConst, int, JSValueConst *a) {  // RGB565 colours -> a palette object: as they are, or all ink
  size_t m; uint8_t *p = bytes(c, a[0], &m); auto v = std::make_shared<std::vector<uint16_t>>(256, to565(0x1b, 0x1b, 0x25)); if (p && !JS_ToBool(c, a[1])) memcpy(v->data(), p, std::min<size_t>(510, m)); auto s = std::make_shared<Surf>(); s->pal = v; return newCtx(s); }
static JSValue dFrame(JSContext *c, JSValueConst, int argc, JSValueConst *a) {  // (bytes, at, w, h, palette, x, y, w, h of what is there): nothing is copied, so the page must hold on to the bytes
  size_t n; uint8_t *b = bytes(c, a[0], &n); int32_t at, w, h; JS_ToInt32(c, &at, a[1]); JS_ToInt32(c, &w, a[2]); JS_ToInt32(c, &h, a[3]); Painter *p = P(a[4]); int32_t k[4] = { 0, 0, -1, 0 }; if (argc > 5) for (int i = 0; i < 4; i++) JS_ToInt32(c, &k[i], a[5 + i]);
  if (!b || !p || at < 0 || w < 1 || h < 1 || (size_t)(at + (k[2] < 0 ? w * h : k[2] * k[3])) > n) return JS_ThrowRangeError(c, "frame");
  auto s = std::make_shared<Surf>(); s->id = Surf::fresh(); s->w = w; s->h = h; s->ix = b + at; s->cx = k[0]; s->cy = k[1]; s->cw = k[2]; s->ch = k[3]; s->pal = p->s->pal; return newCtx(s); }
static JSValue dLow(JSContext *c, JSValueConst, int, JSValueConst *a) { size_t n; uint8_t *b = bytes(c, a[0], &n); int32_t at, w, h; JS_ToInt32(c, &at, a[1]); JS_ToInt32(c, &w, a[2]); JS_ToInt32(c, &h, a[3]); if (b && (size_t)(at + w * h) <= n) for (int r = h - 1; r >= 0; r--) for (int x = 0; x < w; x++) if (b[at + r * w + x] != 0xff) return JS_NewInt32(c, r + 1); return JS_NewInt32(c, 0); }
static JSValue dBox(JSContext *c, JSValueConst, int, JSValueConst *a) { size_t n; uint8_t *b = bytes(c, a[0], &n); int32_t at, w, h, nf; JS_ToInt32(c, &at, a[1]); JS_ToInt32(c, &w, a[2]); JS_ToInt32(c, &h, a[3]); JS_ToInt32(c, &nf, a[4]); int l = w, r = -1, t = h, u = -1; if (b && (size_t)(at + w * h * nf) <= n) for (int i = 0; i < w * h * nf; i++) if (b[at + i] != 0xff) { int x = i % w, y = (i / w) % h; l = std::min(l, x); r = std::max(r, x); t = std::min(t, y); u = std::max(u, y); } JSValue o = JS_NewArray(c); int v[4] = { l, r, t, u }; for (int i = 0; i < 4; i++) JS_SetPropertyUint32(c, o, i, JS_NewInt32(c, v[i])); return o; }
static JSValue dPicture(JSContext *c, JSValueConst, int, JSValueConst *a) { const char *n = JS_ToCString(c, a[0]); const PackFile *f = packed(n); uint8_t *own = nullptr; size_t len = 0; const uint8_t *data = nullptr; if (f) { data = f->data; len = f->len; } else if (platRead(n, &own, &len)) data = own; JS_FreeCString(c, n);
  std::unique_ptr<uint8_t, void (*)(uint8_t *)> gone(own, [](uint8_t *b) { if (b) BIG_FREE(b); }); if (!data || len < 4) return JS_NULL; int w = data[0] | data[1] << 8, h = data[2] | data[3] << 8; auto s = std::make_shared<Surf>(); if (!s->make(w, h, true)) return JS_NULL;  // from the program, or a file on the drive (paint.js)

  const uint8_t *q = data + 4, *end = data + len; int n2 = w * h, i = 0; while (i < n2 && q + 1 < end) { int k = std::min<int>(q[0], n2 - i); memset(s->a + i, q[1], k); i += k; q += 2; }  // pack.py picture()
  for (i = 0; i < n2; i++) if (s->a[i] && q + 1 < end) { s->px[i] = q[0] | q[1] << 8; q += 2; } else s->px[i] = 0;
  return newCtx(s); }

static JSValue dTone(JSContext *c, JSValueConst, int, JSValueConst *a) { double v[5]; for (int i = 0; i < 5; i++) JS_ToFloat64(c, &v[i], a[i]); platTone(v[0], v[1], v[2], v[3], v[4] != 0); return JS_UNDEFINED; }  // Hz, from (ms), how long (ms), loudness 0..1, soft

static char *normName(JSContext *c, const char *, const char *name, void *) { if (name[0] == '.' && name[1] == '/') name += 2; std::string s = std::string("js/") + name; return js_strdup(c, s.c_str()); }
extern "C" bool JS_RomNames(JSRuntime *, const uint8_t *, size_t);  // romnames.h
// the code stays in the flash, but for these files: the busiest ones are quicker from memory
static bool inMemory(const char *n) { static const char *const L[] = { "js/gfx.js" }; for (auto s : L) if (!strcmp(n, s)) return true; return false; }
static JSModuleDef *loadMod(JSContext *c, const char *name, void *) {
  std::string bc = std::string(name) + "c"; const PackFile *f = packed(bc.c_str()); JSValue v;
  if (f) v = JS_ReadObject(c, f->data, f->len, JS_READ_OBJ_BYTECODE | (inMemory(name) ? 0 : JS_READ_OBJ_ROM_DATA)); else { f = packed(name); if (!f) { JS_ThrowReferenceError(c, "no module %s", name); return nullptr; } v = JS_Eval(c, (const char *)f->data, f->len, name, JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY); }
  if (JS_IsException(v)) return nullptr; JSModuleDef *m = (JSModuleDef *)JS_VALUE_GET_PTR(v); JS_FreeValue(c, v); return m;
}
static bool ok = true;
static void jobs() { JSContext *c; int r; while ((r = JS_ExecutePendingJob(rt, &c)) > 0) {} if (r < 0) { fail("job"); } }
static std::string call(const char *code) { JSValue v = JS_Eval(cx, code, strlen(code), "<fw>", JS_EVAL_TYPE_GLOBAL); if (JS_IsException(v)) { fail(code); return ""; } const char *s = JS_ToCString(cx, v); std::string r = s ? s : ""; JS_FreeCString(cx, s); JS_FreeValue(cx, v); jobs(); return r; }
static bool module(const char *n) {
  JSModuleDef *m = loadMod(cx, n, nullptr); if (!m) { fail(n); return false; } JSValue v = JS_DupValue(cx, JS_MKPTR(JS_TAG_MODULE, m)); if (JS_ResolveModule(cx, v) < 0) { fail(n); return false; }
  v = JS_EvalFunction(cx, v); if (JS_IsException(v)) { fail(n); return false; } jobs(); if (JS_PromiseState(cx, v) == JS_PROMISE_REJECTED) { JSValue e = JS_PromiseResult(cx, v); JS_Throw(cx, e); fail(n); return false; } JS_FreeValue(cx, v); return true;
}
static JSValue tickFn, touchFn, globalObj;
static void fn(JSValue o, const char *n, JSCFunction *f, int len) { JS_SetPropertyStr(cx, o, n, JS_NewCFunction(cx, f, n, len)); }
// everything up to the first frame. rt is made by the caller (its memory and clocks differ)
static bool startGame() {
  { const PackFile *n = packed("names.bin"); if (n && !JS_RomNames(rt, n->data, n->len)) { platLog("ERR the names do not fit the code"); return false; } }
  cx = JS_NewContext(rt); JS_SetModuleLoaderFunc(rt, normName, loadMod, nullptr); atomC = JS_NewAtom(cx, "_c");
  JSClassDef cd = { "Ctx" }; cd.finalizer = [](JSRuntime *, JSValueConst v) { delete (Painter *)JS_GetOpaque(v, ctxClass); }; JS_NewClassID(rt, &ctxClass); JS_NewClass(rt, ctxClass, &cd);
  JSClassDef gd = { "Grad" }; gd.finalizer = [](JSRuntime *, JSValueConst v) { delete (GradJS *)JS_GetOpaque(v, gradClass); }; JS_NewClassID(rt, &gradClass); JS_NewClass(rt, gradClass, &gd);
  JSValue proto = JS_NewObject(cx); for (int i = 0; i < NOPS; i++) JS_SetPropertyStr(cx, proto, OPS[i], JS_NewCFunctionMagic(cx, cOp, OPS[i], 0, JS_CFUNC_generic_magic, i));
  for (int i = 0; i < (int)(sizeof PROPS / sizeof *PROPS); i++) { JSAtom k = JS_NewAtom(cx, PROPS[i]); JSCFunctionType g, s; g.getter_magic = cGet; s.setter_magic = cSet; JS_DefinePropertyGetSet(cx, proto, k, JS_NewCFunction2(cx, g.generic, PROPS[i], 0, JS_CFUNC_getter_magic, i), JS_NewCFunction2(cx, s.generic, PROPS[i], 1, JS_CFUNC_setter_magic, i), JS_PROP_CONFIGURABLE); JS_FreeAtom(cx, k); }
  fn(proto, "measureText", cMeasure, 1); { const char *N[] = { "shapeRect", "shapeRound", "shapeCircle", "shapeEllipse" }; for (int i = 0; i < 4; i++) JS_SetPropertyStr(cx, proto, N[i], JS_NewCFunctionMagic(cx, cShape, N[i], 0, JS_CFUNC_generic_magic, i)); } fn(proto, "shapeWidth", cWidth, 2); fn(proto, "getTransform", cMatrix, 0); fn(proto, "resize", cResize, 2); fn(proto, "createImageData", cNewData, 2); fn(proto, "getImageData", cGetData, 4); fn(proto, "createRadialGradient", cRadial, 6); JS_SetClassProto(cx, ctxClass, proto);
  JSValue gp = JS_NewObject(cx); fn(gp, "addColorStop", gStop, 2); JS_SetClassProto(cx, gradClass, gp);
  globalObj = JS_GetGlobalObject(cx); JSValue d = JS_NewObject(cx);
  fn(d, "read", dRead, 1); fn(d, "ms", dMs, 0); JS_SetPropertyStr(cx, d, "cold", JS_NewBool(cx, platCold())); fn(d, "clock", [](JSContext *c, JSValueConst, int, JSValueConst *a) -> JSValue { double t = 0; JS_ToFloat64(c, &t, a[0]); if (t > 1.7e9) platClock(t); return JS_UNDEFINED; }, 1); fn(d, "log", dLog, 1); fn(d, "load", dLoad, 1); fn(d, "store", dStore, 2); fn(d, "drop", dDrop, 1); fn(d, "ctx", dCtx, 4); fn(d, "frame", dFrame, 9); fn(d, "palette", dPalette, 2); fn(d, "low", dLow, 4); fn(d, "box", dBox, 5); fn(d, "picture", dPicture, 1); fn(d, "dims", [](JSContext *c, JSValueConst, int, JSValueConst *a) -> JSValue { Painter *p = P(a[0]); JSValue o = JS_NewArray(c); JS_SetPropertyUint32(c, o, 0, JS_NewInt32(c, p ? p->s->w : 0)); JS_SetPropertyUint32(c, o, 1, JS_NewInt32(c, p ? p->s->h : 0)); return o; }, 1); fn(d, "tone", dTone, 5); fn(d, "restart", [](JSContext *, JSValueConst, int, JSValueConst *) -> JSValue { platRestart(); return JS_UNDEFINED; }, 0); fn(d, "text", [](JSContext *c, JSValueConst, int, JSValueConst *a) -> JSValue { size_t n; uint8_t *b = bytes(c, a[0], &n); return b ? JS_NewStringLen(c, (const char *)b, n) : JS_NewString(c, ""); }, 1);
  fn(d, "gc", [](JSContext *c, JSValueConst, int, JSValueConst *) -> JSValue { JS_RunGC(rt); return JS_UNDEFINED; }, 0);
  fn(d, "mem", [](JSContext *c, JSValueConst, int, JSValueConst *) -> JSValue { JSMemoryUsage u; JS_ComputeMemoryUsage(rt, &u); char b[160]; snprintf(b, sizeof b, "js %d KB, files %d KB, objects %d, code %d KB", (int)(u.malloc_size / 1024), (int)(u.binary_object_size / 1024), (int)u.obj_count, (int)(u.js_func_size + u.js_func_code_size) / 1024); return JS_NewString(c, b); }, 0);
  fn(d, "places", [](JSContext *c, JSValueConst, int n, JSValueConst *a) -> JSValue { return JS_NewInt32(c, platPlaces(n && JS_ToBool(c, a[0]))); }, 1);
  fn(d, "size", [](JSContext *c, JSValueConst, int, JSValueConst *a) -> JSValue { const char *s = JS_ToCString(c, a[0]); const PackFile *f = packed(s); size_t n = f ? f->len : platSize(s); JS_FreeCString(c, s); return JS_NewInt32(c, n); }, 1);
  // what takes the memory: files read, then pictures by size (big ones first): __held()
  fn(d, "held", [](JSContext *c, JSValueConst, int, JSValueConst *) -> JSValue {
    std::string s = "files"; size_t all = 0; char b[80]; for (auto &f : filesHeld) { all += f.second.second; snprintf(b, sizeof b, " %s:%u", f.second.first.c_str(), (unsigned)f.second.second / 1024); s += b; }
    snprintf(b, sizeof b, " = %u KB | pictures", (unsigned)all / 1024); s += b; std::multimap<size_t, std::string, std::greater<size_t>> m; all = 0;
    for (auto &k : surfKinds()) if (k.second > 0) { int w = k.first >> 16, h = k.first >> 1 & 0x7fff; size_t z = (size_t)w * h * (k.first & 1 ? 3 : 2) * k.second; all += z; snprintf(b, sizeof b, " %dx %dx%d:%u", k.second, w, h, (unsigned)z / 1024); m.insert({ z, b }); }
    int n = 0; for (auto &q : m) if (n++ < 24) s += q.second; snprintf(b, sizeof b, " = %u KB", (unsigned)all / 1024); s += b; return JS_NewStringLen(c, s.data(), s.size());
  }, 0);
  fn(d, "room", [](JSContext *c, JSValueConst, int n, JSValueConst *a) -> JSValue { return JS_NewInt32(c, platRoom(n && JS_ToBool(c, a[0]))); }, 1);
  JS_SetPropertyStr(cx, globalObj, "__dev", d);
  const PackFile *s = packed("shim.js"); JSValue v = JS_Eval(cx, (const char *)s->data, s->len, "shim.js", JS_EVAL_TYPE_GLOBAL); if (JS_IsException(v)) { fail("shim"); return false; } JS_FreeValue(cx, v);
  if (!module("js/main.js") || !module("js/_bench.js")) return false; call("__warm()"); if (rec) rec->forget(); if (screenSurf) memset(screenSurf->px, 0, (size_t)screenSurf->w * screenSurf->h * 2);
  tickFn = JS_GetPropertyStr(cx, globalObj, "__tick"); touchFn = JS_GetPropertyStr(cx, globalObj, "__touch"); return true;
}
static bool tick() { JSValue r = JS_Call(cx, tickFn, globalObj, 0, nullptr); bool good = !JS_IsException(r); if (!good) fail("frame"); JS_FreeValue(cx, r); jobs(); return good; }
static void touchAt(const char *kind, int x, int y) { JSValue a[3] = { JS_NewString(cx, kind), JS_NewInt32(cx, x), JS_NewInt32(cx, y) }; JSValue r = JS_Call(cx, touchFn, globalObj, 3, a); if (JS_IsException(r)) fail(kind); JS_FreeValue(cx, r); JS_FreeValue(cx, a[0]); jobs(); }
