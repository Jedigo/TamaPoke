// A small 2D painter with the parts of the browser's canvas the game uses. No device code in
// here: the same file runs on the board and in the picture tests on a computer (../host.cpp).
// Pixels are RGB565, plus one byte of alpha each in the small pictures (not premultiplied).
#pragma once
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <algorithm>
#include <memory>
#include <map>
#include <vector>
#ifndef BIG_ALLOC  // big, slow memory for pictures; the board gives its own
#define BIG_ALLOC(n) malloc(n)
#define BIG_FREE(p) free(p)
#endif
#ifndef HOT  // the board keeps these in its fast memory; each needs its own name
#define HOT(n)
#endif

static std::map<uint32_t, int> &surfKinds() { static std::map<uint32_t, int> m; return m; }  // how many pictures of each size there are: __pics()
struct Surf {
  uint32_t id = 0, held = 0;  // id: changes whenever the picture does; held: the frame that still has to paint it (replay.h)
  static uint32_t fresh() { static uint32_t n = 0; return ++n; }
  int w = 0, h = 0, k = 1;      // k: real pixels are 1/k of what the page asked for (very big canvases)
  uint16_t *px = nullptr; uint8_t *a = nullptr;
  const uint8_t *ix = nullptr; std::shared_ptr<std::vector<uint16_t>> pal;  // or: a sprite frame as it is in its file, one byte per pixel (255: nothing)
  int cx = 0, cy = 0, cw = -1, ch = 0;  // ix may hold only the part that shows: cw x ch at (cx, cy) of the w x h (spritepack.py). -1: all of it
  inline uint8_t dot(int X, int Y) const { if (cw < 0) return ix[(size_t)Y * w + X]; X -= cx; Y -= cy; return X < 0 || Y < 0 || X >= cw || Y >= ch ? 255 : ix[(size_t)Y * cw + X]; }
  bool solid() {  // a frame that is to be painted on, or read
    if (!ix) return px; Surf q; q.ix = ix; q.w = w; q.h = h; q.cx = cx; q.cy = cy; q.cw = cw; q.ch = ch; auto p = pal; int W = w, H = h; if (!make(W, H, true)) return false; cw = -1; for (int y = 0, i = 0; y < H; y++) for (int x = 0; x < W; x++, i++) { int v = q.dot(x, y); if (v != 255) { px[i] = (*p)[v]; a[i] = 255; } } return true;
  }
  bool make(int W, int H, bool alpha) {
    drop(); id = fresh(); w = W; h = H; size_t n = (size_t)std::max(1, W) * std::max(1, H);
    px = (uint16_t *)BIG_ALLOC(n * 2); if (alpha) a = (uint8_t *)BIG_ALLOC(n);
    if (!px || (alpha && !a)) { w = 0; drop(); return false; }
    memset(px, 0, n * 2); if (a) memset(a, 0, n); surfKinds()[w << 16 | h << 1 | alpha]++; return true;
  }
  void drop() { if (px) { if (w) surfKinds()[w << 16 | h << 1 | (a ? 1 : 0)]--; BIG_FREE(px); } if (a) BIG_FREE(a); px = nullptr; a = nullptr; ix = nullptr; w = h = 0; }
  ~Surf() { drop(); }
};
typedef std::shared_ptr<Surf> SurfP;

struct Col { uint8_t r = 0, g = 0, b = 0; uint16_t a = 256; };  // a: 0..256
static inline uint16_t to565(int r, int g, int b) { return ((r & 0xF8) << 8) | ((g & 0xFC) << 3) | (b >> 3); }
static inline uint16_t mix565(uint16_t d, uint16_t s, int a32) {  // a32: 0..32
  uint32_t D = (d | ((uint32_t)d << 16)) & 0x07E0F81F, S = (s | ((uint32_t)s << 16)) & 0x07E0F81F;
  D = (D + (((S - D) * a32) >> 5)) & 0x07E0F81F; return (uint16_t)(D | (D >> 16));
}
struct Grad { float x, y, r0, r1; Col lut[65]; uint64_t id = 0; };
enum Comp { OVER, SRC_IN, SRC_ATOP, SOFT };
static const int MAXH = 480;
static const int RUNS = 6;
struct Clip { int y0 = 0, y1 = 0; uint64_t id = 0; int16_t s[MAXH][RUNS * 2]; };  // up to six stretches per row, the first empty one ends them
struct Edge { float x0, y0, y1, k; int dir; };  // k: how far x moves per row

struct State {
  float m[6] = { 1, 0, 0, 1, 0, 0 };
  Col fill, stroke; std::shared_ptr<Grad> grad;
  float lw = 1, alpha = 1, font = 10; int cap = 0, join = 0, base = 0, align = 0, comp = OVER; bool smooth = true;
  float dash[4]; int nDash = 0; std::shared_ptr<Clip> clip;
};

// glyph outlines and emoji pictures (assets.h, made by ../assets.py)
struct Glyph { uint16_t code, at, n; };
extern const Glyph GLYPHS[]; extern const int GLYPH_N; extern const int16_t GLYPH_PTS[];
struct GlyphMask { uint16_t code; uint16_t px10; int x, y, w, h; std::vector<uint8_t> a; };

static float cov_[1024 + 4];
class Painter {
 public:
  SurfP s; State st; std::vector<State> stack; std::vector<std::vector<float>> path; float cx = 0, cy = 0; bool has = false;

  void attach(SurfP p) { s = p; reset(); }
  void reset() { st = State(); stack.clear(); path.clear(); has = false; if (s && s->k > 1) { st.m[0] = st.m[3] = 1.0f / s->k; } }
  void save() { stack.push_back(st); }
  void restore() { if (stack.size()) { st = stack.back(); stack.pop_back(); } }
  void mul(float a, float b, float c, float d, float e, float f) {
    float *m = st.m, n[6] = { m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5] };
    memcpy(m, n, sizeof n);
  }
  void setT(float a, float b, float c, float d, float e, float f) { float k = 1.0f / s->k; st.m[0] = k; st.m[1] = st.m[2] = 0; st.m[3] = k; st.m[4] = st.m[5] = 0; mul(a, b, c, d, e, f); }
  float scale() const { return sqrtf(fabsf(st.m[0] * st.m[3] - st.m[1] * st.m[2])); }

  // ---- paths, kept in real pixels
  void begin() { path.clear(); has = false; }
  void put(float x, float y) { path.back().push_back(st.m[0] * x + st.m[2] * y + st.m[4]); path.back().push_back(st.m[1] * x + st.m[3] * y + st.m[5]); }
  void move(float x, float y) { path.emplace_back(); put(x, y); cx = x; cy = y; has = true; }
  void line(float x, float y) { if (!has) { move(x, y); return; } put(x, y); cx = x; cy = y; }
  void close() { if (!has || path.back().size() < 4) return; auto &p = path.back(); float x = p[0], y = p[1]; if (p[p.size() - 2] != x || p[p.size() - 1] != y) { p.push_back(x); p.push_back(y); } path.emplace_back(); path.back().push_back(x); path.back().push_back(y); }
  void quad(float ax, float ay, float x, float y) { if (!has) move(ax, ay); float x0 = cx, y0 = cy; int n = std::max(3, std::min(16, (int)(sqrtf(hypotf(x - x0, y - y0) * scale()) * 1.2f))); for (int i = 1; i <= n; i++) { float t = (float)i / n, u = 1 - t; put(u * u * x0 + 2 * u * t * ax + t * t * x, u * u * y0 + 2 * u * t * ay + t * t * y); } cx = x; cy = y; }
  HOT(ellipse) __attribute__((noinline)) void ellipse(float x, float y, float rx, float ry, float rot, float a0, float a1, bool ccw) {
    float sw = a1 - a0; const float T = 2 * (float)M_PI;
    if (!ccw) { if (sw >= T - 1e-4f) sw = T; else { sw = fmodf(sw, T); if (sw < 0) sw += T; } } else { if (sw <= -T + 1e-4f || fabsf(sw - T) < 1e-4f) sw = -T; else { sw = fmodf(sw, T); if (sw > 0) sw -= T; } }
    int n = std::max(2, (int)ceilf(fabsf(sw) / T * std::max(10.0f, std::min(72.0f, 5.5f * sqrtf(std::max(rx, ry) * scale())))));
    float c = cosf(rot), q = sinf(rot), step = sw / n, dc = cosf(step), ds = sinf(step), ux = cosf(a0), uy = sinf(a0);
    for (int i = 0; i <= n; i++) { float ex = ux * rx, ey = uy * ry; line(x + ex * c - ey * q, y + ex * q + ey * c); float t = ux * dc - uy * ds; uy = ux * ds + uy * dc; ux = t; }
  }
  void bezier(const float *f) { float x0 = cx, y0 = cy; for (int i = 1; i <= 12; i++) { float t = i / 12.0f, u = 1 - t; line(u * u * u * x0 + 3 * u * u * t * f[0] + 3 * u * t * t * f[2] + t * t * t * f[4], u * u * u * y0 + 3 * u * u * t * f[1] + 3 * u * t * t * f[3] + t * t * t * f[5]); } }
  void rect(float x, float y, float w, float h) { move(x, y); put(x + w, y); put(x + w, y + h); put(x, y + h); close(); }
  void round(float x, float y, float w, float h, float r) {
    r = std::min(r, std::min(fabsf(w), fabsf(h)) / 2); if (r < 0.3f) { rect(x, y, w, h); return; } const float P = (float)M_PI;
    path.emplace_back(); path.back().reserve(64); has = false; bool first = true;
    auto arc = [&](float ax, float ay, float a) { int n = std::max(3, std::min(12, (int)(1.6f * sqrtf(r * scale())))); float d = P / 2 / n, dc = cosf(d), ds = sinf(d), ux = cosf(a), uy = sinf(a); for (int i = 0; i <= n; i++) { put(ax + ux * r, ay + uy * r); if (first) { cx = ax + ux * r; cy = ay + uy * r; first = false; } float t = ux * dc - uy * ds; uy = ux * ds + uy * dc; ux = t; } };
    has = true; arc(x + r, y + r, P); arc(x + w - r, y + r, 1.5f * P); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, P / 2); close();
  }

  // ---- filling: four thin lines per row, exact at both ends
  std::vector<Edge> E; std::vector<int> live; std::vector<uint16_t> order;
  HOT(edges) __attribute__((noinline)) void edges(const std::vector<std::vector<float>> &P) { E.clear(); for (auto &p : P) { size_t n = p.size() / 2; if (n < 3) continue; for (size_t i = 0; i < n; i++) { size_t j = i + 1 == n ? 0 : i + 1; add(p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1]); } } }
  void add(float x0, float y0, float x1, float y1) { if (y0 == y1) return; float k = (x1 - x0) / (y1 - y0); if (y0 < y1) E.push_back({ x0, y0, y1, k, 1 }); else E.push_back({ x1, y1, y0, k, -1 }); }

  template <class F> inline __attribute__((always_inline)) void scan(bool evenodd, F row) {  // row(y, xa, xb, cov) with cov 0..256 from xa up to xb
    if (E.empty()) return;
    float top = 1e9f, bot = -1e9f; for (auto &e : E) { top = std::min(top, e.y0); bot = std::max(bot, e.y1); }
    int ya = std::max(0, (int)floorf(top)), yb = std::min(s->h, (int)ceilf(bot)), W = std::min(s->w, 1024);
    if (st.clip) { ya = std::max(ya, st.clip->y0); yb = std::min(yb, st.clip->y1); }
    if (ya >= yb) return;
    order.resize(E.size()); { int n = E.size(), gap = 1; for (int i = 0; i < n; i++) order[i] = i; while (gap < n / 3) gap = gap * 3 + 1; for (; gap; gap /= 3) for (int i = gap; i < n; i++) { uint16_t v = order[i]; float k = E[v].y0; int j = i; while (j >= gap && E[order[j - gap]].y0 > k) { order[j] = order[j - gap]; j -= gap; } order[j] = v; } }
    live.clear(); size_t next = 0; struct X { float x; int d; }; static X xs[256];
    for (int y = ya; y < yb; y++) {
      while (next < E.size() && E[order[next]].y0 < y + 1) live.push_back(order[next++]);
      size_t k = 0; for (int i : live) if (E[i].y1 > y) live[k++] = i; live.resize(k); if (!k) continue;
      int lo = W, hi = -1;
      for (int q = 0; q < 4; q++) {
        float Y = y + 0.125f + q * 0.25f; int n = 0;
        for (int i : live) { const Edge &e = E[i]; if (e.y0 <= Y && Y < e.y1 && n < 256) { X v = { e.x0 + (Y - e.y0) * e.k, e.dir }; int j = n++; while (j && xs[j - 1].x > v.x) { xs[j] = xs[j - 1]; j--; } xs[j] = v; } }
        int wind = 0;
        for (int i = 0; i + 1 < n; i++) {
          wind += evenodd ? 1 : xs[i].d; if (evenodd ? !(wind & 1) : !wind) continue;
          float a = std::max(0.0f, xs[i].x), b = std::min((float)W, xs[i + 1].x); if (b <= a) continue;
          int ia = (int)a, ib = (int)b; float fa = (a - ia) * 64, fb = (b - ib) * 64;
          cov_[ia] += 64 - fa; cov_[ia + 1] += fa; cov_[ib] -= 64 - fb; cov_[ib + 1] -= fb;
          lo = std::min(lo, ia); hi = std::max(hi, ib + 1);
        }
      }
      if (hi < 0) continue;
      float c = 0; int from = lo, was = 0;  // stretches of equal cover, so that long ones go fast
      for (int x = lo; x <= hi; x++) { if (cov_[x] == 0) continue; c += cov_[x]; cov_[x] = 0; int v = (int)(c + 0.5f); if (v == was) continue; if (was > 2 && x > from) row(y, from, std::min(x, W), std::min(256, was)); from = x; was = v; }
      if (was > 2 && hi > from) row(y, from, std::min(hi, W), std::min(256, was));
    }
  }
  template <class F> inline void clipped(int y, int a, int b, F f) {
    if (a < 0) a = 0; if (b > s->w) b = s->w;
    if (!st.clip) { if (a < b) f(a, b); return; }
    if (y < st.clip->y0 || y >= st.clip->y1) return; const int16_t *q = st.clip->s[y];
    for (int i = 0; i < RUNS && q[0] < q[1]; i++, q += 2) { int u = std::max<int>(a, q[0]), v = std::min<int>(b, q[1]); if (u < v) f(u, v); }
  }
  // one stretch of one colour. a: 0..256
  HOT(span) void span(int y, int x0, int x1, const Col &c, int a) {
    uint16_t v = to565(c.r, c.g, c.b), *d = s->px + (size_t)y * s->w + x0; int n = x1 - x0; if (a <= 0) return;
    if (st.comp == SOFT) a >>= 2;  // a faint glow instead of the real thing, which is slow
    if (!s->a) {
      if (a >= 252) { if (((uintptr_t)d & 2) && n) { *d++ = v; n--; } uint32_t vv = v | ((uint32_t)v << 16), *e = (uint32_t *)d; for (int i = n >> 1; i; i--) *e++ = vv; if (n & 1) *(uint16_t *)e = v; return; }
      int k = (a + 4) >> 3; if (!k) return; uint32_t S = ((v | ((uint32_t)v << 16)) & 0x07E0F81F) * k; int ik = 32 - k;
      for (; n; n--, d++) { uint32_t D = (*d | ((uint32_t)*d << 16)) & 0x07E0F81F; D = ((D * ik + S) >> 5) & 0x07E0F81F; *d = (uint16_t)(D | (D >> 16)); } return;
    }
    uint8_t *q = s->a + (size_t)y * s->w + x0; for (; n; n--, d++, q++) dot(d, q, v, a);
  }
  inline void dot(uint16_t *d, uint8_t *q, uint16_t v, int a) {  // a picture with alpha
    if (st.comp == SRC_IN) { *d = v; *q = (*q * a) >> 8; return; }
    if (st.comp == SRC_ATOP) { if (*q) *d = mix565(*d, v, (a + 4) >> 3); return; }
    if (a >= 252 || !*q) { *d = v; *q = a >= 252 ? 255 : std::max<int>(0, a - (a >> 7)); return; }
    int da = *q, out = a + ((da * (256 - a)) >> 8); if (out < 1) return; *d = mix565(*d, v, std::min(32, a * 32 / out)); *q = std::min(255, out);
  }
  // a glow on the screen: colour and strength by the square of the distance, worked out once per glow
  uint64_t glowOf = 0; uint16_t glowC[258]; uint8_t glowK[258];
  void glow(int y, int a, int b, const Grad &g, int A) {
    if (uint64_t key = g.id ^ ((uint64_t)A << 40) ^ ((uint64_t)st.comp << 56); key != glowOf) { glowOf = key; for (int i = 0; i < 258; i++) { float t = (sqrtf(std::min(i + 0.5f, 256.0f) / 256) * g.r1 - g.r0) / (g.r1 - g.r0); const Col &q = g.lut[(int)(64 * std::max(0.0f, std::min(1.0f, t)))]; int v = (A * q.a) >> 8; if (st.comp == SOFT) v >>= 2; glowC[i] = to565(q.r, q.g, q.b); glowK[i] = (v + 4) >> 3; } }
    float dy = y + 0.5f - g.y, k = 256 / (g.r1 * g.r1), e = dy * dy * k, dx = a + 0.5f - g.x; uint16_t *d = s->px + (size_t)y * s->w + a;
    for (int x = a; x < b; x++, d++, dx += 1) { float v = dx * dx * k + e; int i = v < 256 ? (int)v : 257; if (glowK[i]) *d = mix565(*d, glowC[i], glowK[i]); }
  }
  inline void ink(int y, int a, int b, const Col &c, const Grad *g, int cov) {
    int A = (int)(cov * st.alpha); 
    if (!g) { int t = (A * c.a) >> 8; clipped(y, a, b, [&](int u, int v) { span(y, u, v, c, t); }); return; }
    if (!s->a && cov == 256 && st.comp != SRC_IN) { clipped(y, a, b, [&](int u, int v) { glow(y, u, v, *g, A); }); return; }
    clipped(y, a, b, [&](int u, int v) { float dy = y + 0.5f - g->y; for (int x = u; x < v; x++) { float dx = x + 0.5f - g->x, t = (sqrtf(dx * dx + dy * dy) - g->r0) / (g->r1 - g->r0); const Col &q = g->lut[(int)(64 * std::max(0.0f, std::min(1.0f, t)))]; span(y, x, x + 1, q, (A * q.a) >> 8); } });
  }
  HOT(paint) __attribute__((noinline)) void paint(bool evenodd, const Col &c, const Grad *g) { scan(evenodd, [&](int y, int a, int b, int v) { ink(y, a, b, c, g, v); }); }
  void fill(bool evenodd = false) { edges(path); paint(evenodd, st.fill, st.grad.get()); }
  void clip(bool evenodd) {
    auto c = std::make_shared<Clip>(); memset(c->s, 0, sizeof c->s); std::shared_ptr<Clip> old = st.clip; c->y0 = MAXH; c->y1 = 0; edges(path);
    scan(evenodd, [&](int y, int a, int b, int v) { if (v < 128 || y >= MAXH) return; clipped(y, a, b, [&](int u, int w) { int16_t *q = c->s[y]; if (q[0] == q[1]) { q[0] = u; q[1] = w; } else if (q[2] == q[3]) { if (u <= q[1]) q[1] = std::max<int>(q[1], w); else { q[2] = u; q[3] = w; } } else q[3] = std::max<int>(q[3], w); c->y0 = std::min(c->y0, y); c->y1 = std::max(c->y1, y + 1); }); });
    if (c->y0 > c->y1) c->y0 = c->y1 = 0; st.clip = c;
  }
  bool upright() const { return st.m[1] == 0 && st.m[2] == 0; }
  void fillRect(float x, float y, float w, float h, bool clear = false) {
    if (upright()) {
      float x0 = st.m[0] * x + st.m[4], y0 = st.m[3] * y + st.m[5], x1 = x0 + st.m[0] * w, y1 = y0 + st.m[3] * h; if (x1 < x0) std::swap(x0, x1); if (y1 < y0) std::swap(y0, y1);
      x0 = std::max(0.0f, x0); y0 = std::max(0.0f, y0); x1 = std::min((float)s->w, x1); y1 = std::min((float)s->h, y1); if (x1 <= x0 || y1 <= y0) return;
      if (clear) { for (int Y = lroundf(y0); Y < lroundf(y1); Y++) { int a = lroundf(x0), n = lroundf(x1) - a; if (n > 0) { memset(s->px + (size_t)Y * s->w + a, 0, n * 2); if (s->a) memset(s->a + (size_t)Y * s->w + a, 0, n); } } return; }
      int ix0 = (int)x0, ix1 = (int)ceilf(x1);
      for (int Y = (int)y0; Y < (int)ceilf(y1); Y++) {
        float cy = std::min(y1, Y + 1.0f) - std::max(y0, (float)Y); int c = (int)(cy * 256 + 0.5f); if (c <= 2) continue; int a = ix0, b = ix1;
        float l = std::min(x1, a + 1.0f) - x0; if (l < 0.99f) { ink(Y, a, a + 1, st.fill, st.grad.get(), (int)(c * l)); a++; }
        if (a < b) { float r = x1 - (b - 1); if (r < 0.99f) { b--; ink(Y, b, b + 1, st.fill, st.grad.get(), (int)(c * r)); } }
        if (a < b) ink(Y, a, b, st.fill, st.grad.get(), c);
      }
      return;
    }
    auto keep = path; bool h2 = has; path.clear(); rect(x, y, w, h); fill(); path.swap(keep); has = h2;
  }

  // ---- lines: a box per piece, and what fills the corners between them
  HOT(poly) __attribute__((noinline)) void poly(const float *p, int n) { float a = 0; for (int i = 0; i < n; i++) { int j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } for (int i = 0; i < n; i++) { int j = (i + 1) % n; if (a > 0) add(p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1]); else add(p[j * 2], p[j * 2 + 1], p[i * 2], p[i * 2 + 1]); } }
  void disc(float x, float y, float r) { float p[40]; int n = r < 2 ? 8 : r < 6 ? 12 : 20; for (int i = 0; i < n; i++) { float a = 2 * (float)M_PI * i / n; p[i * 2] = x + r * cosf(a); p[i * 2 + 1] = y + r * sinf(a); } poly(p, n); }
  HOT(stroke1) __attribute__((noinline)) void strokeOne(const std::vector<float> &p, bool closed, float hw) {
    int n = p.size() / 2; float px = 0, py = 0, fx = 0, fy = 0; bool any = false;
    for (int i = 0; i + 1 < n; i++) {
      float x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[i * 2 + 2], y1 = p[i * 2 + 3], dx = x1 - x0, dy = y1 - y0, l = sqrtf(dx * dx + dy * dy); if (l < 1e-3f) continue; dx /= l; dy /= l;
      float ax = x0, ay = y0, bx = x1, by = y1; if (st.cap == 2 && !closed) { if (!any) { ax -= dx * hw; ay -= dy * hw; } if (i + 2 == n) { bx += dx * hw; by += dy * hw; } }
      float q[8] = { ax - dy * hw, ay + dx * hw, bx - dy * hw, by + dx * hw, bx + dy * hw, by - dx * hw, ax + dy * hw, ay - dx * hw }; poly(q, 4);
      if (any) corner(x0, y0, px, py, dx, dy, hw); else { fx = dx; fy = dy; any = true; } px = dx; py = dy;
    }
    if (!any) { if (st.cap == 1 && n) disc(p[0], p[1], hw); return; }
    if (closed) corner(p[0], p[1], px, py, fx, fy, hw); else if (st.cap == 1) { disc(p[0], p[1], hw); disc(p[n * 2 - 2], p[n * 2 - 1], hw); }
  }
  void corner(float x, float y, float ax, float ay, float bx, float by, float hw) {
    float c = ax * by - ay * bx, d = ax * bx + ay * by; if (fabsf(c) < 0.02f && d > 0) return; if (st.join == 1) { disc(x, y, hw); return; }
    float k = c > 0 ? -hw : hw, q[8] = { x, y, x - ay * k, y + ax * k, 0, 0, x - by * k, y + bx * k }; 
    if (st.join == 0 && d > -0.98f) { float m = 1 / (1 + d); q[4] = x + (-ay - by) * k * m; q[5] = y + (ax + bx) * k * m; poly(q, 4); } else { float t[6] = { q[0], q[1], q[2], q[3], q[6], q[7] }; poly(t, 3); }
  }
  void stroke() {
    float k = scale(), hw = std::max(0.3f, st.lw * k / 2); E.clear();
    for (auto &p : path) {
      size_t n = p.size(); if (n < 2 || (n == 2 && st.cap != 1)) continue; bool closed = n > 4 && fabsf(p[0] - p[n - 2]) < 1e-3f && fabsf(p[1] - p[n - 1]) < 1e-3f;
      if (n == 2) continue;
      if (!st.nDash) { strokeOne(p, closed, hw); continue; }
      int di = 0; float left = st.dash[0] * k; std::vector<float> part = { p[0], p[1] };
      for (size_t i = 0; i + 3 < n; i += 2) { float x = p[i], y = p[i + 1], X = p[i + 2], Y = p[i + 3], l = hypotf(X - x, Y - y), at = 0; while (l - at > left) { at += left; float qx = x + (X - x) * at / l, qy = y + (Y - y) * at / l; if (!(di & 1)) { part.push_back(qx); part.push_back(qy); strokeOne(part, false, hw); } part = { qx, qy }; di++; left = std::max(0.5f, st.dash[di % st.nDash] * k); } left -= l - at; part.push_back(X); part.push_back(Y); }
      if (!(di & 1)) strokeOne(part, false, hw);
    }
    float keep = st.alpha; if (st.lw * k < 0.6f) st.alpha *= st.lw * k / 0.6f; paint(false, st.stroke, nullptr); st.alpha = keep;
  }

  // ---- pictures
  HOT(image) void image(const Surf &q, float sx, float sy, float sw, float sh, float dx, float dy, float dw, float dh) {
    if ((!q.px && !q.ix) || !sw || !sh || !dw || !dh) return; const float *m = st.m; int ga = (int)(st.alpha * 256 + 0.5f); if (ga <= 0) return;
    if (q.k > 1) { sx /= q.k; sy /= q.k; sw /= q.k; sh /= q.k; }
    if (upright()) {
      float x0 = m[0] * dx + m[4], y0 = m[3] * dy + m[5], kx = sw / (dw * m[0]), ky = sh / (dh * m[3]), x1 = x0 + dw * m[0], y1 = y0 + dh * m[3], u0 = x0, v0 = y0; if (x1 < x0) std::swap(x0, x1); if (y1 < y0) std::swap(y0, y1);
      int xa = std::max(0, (int)ceilf(x0 - 0.5f)), xb = std::min(s->w, (int)ceilf(x1 - 0.5f)), ya = std::max(0, (int)ceilf(y0 - 0.5f)), yb = std::min(s->h, (int)ceilf(y1 - 0.5f)); int32_t du = (int32_t)lrintf(kx * 65536);
      if (q.ix && q.cw >= 0) {  // only where it has something
        if (!q.cw) return; float mx = 2 + 1 / fabsf(kx), my = 2 + 1 / fabsf(ky), a = u0 + (q.cx - sx) / kx, b = u0 + (q.cx + q.cw - sx) / kx, c = v0 + (q.cy - sy) / ky, d = v0 + (q.cy + q.ch - sy) / ky;
        xa = std::max(xa, (int)floorf(std::min(a, b) - mx)); xb = std::min(xb, (int)ceilf(std::max(a, b) + mx)); ya = std::max(ya, (int)floorf(std::min(c, d) - my)); yb = std::min(yb, (int)ceilf(std::max(c, d) + my)); if (xa >= xb) return;
      }
      bool soft = st.smooth && (fabsf(fabsf(kx) - 1) > 0.02f || fabsf(fabsf(ky) - 1) > 0.02f);
      for (int y = ya; y < yb; y++) {
        float v = sy + (y + 0.5f - v0) * ky; int iv = std::max(0, std::min(q.h - 1, (int)floorf(v)));
        clipped(y, xa, xb, [&](int a, int b) {
          float uf = sx + (a + 0.5f - u0) * kx; if (soft) { for (int x = a; x < b; x++) sample(q, sx + (x + 0.5f - u0) * kx, v, x, y, ga); return; }  // not added up: the same wherever the part to paint begins
          int32_t u = (int32_t)floorf(uf * 65536), um = ((int32_t)q.w << 16) - 1; const uint16_t *p = q.px ? q.px + (size_t)iv * q.w : nullptr; uint16_t *d = s->px + (size_t)y * s->w + a; uint8_t *da = s->a ? s->a + (size_t)y * s->w + a : nullptr;
          if (!q.a && !q.ix && !da && ga >= 252 && du == 65536) { memcpy(d, p + (u >> 16), (b - a) * 2); return; }
          if (q.ix && q.cw >= 0) {
            int r = iv - q.cy, cx = q.cx, cw = q.cw; if (r < 0 || r >= q.ch) return; const uint8_t *pi = q.ix + (size_t)r * cw; const uint16_t *pl = q.pal->data(); int al = ga >= 252 ? 255 : ga;
            for (int x = a; x < b; x++, u += du, d++) { int c = ((u < 0 ? 0 : u > um ? um : u) >> 16) - cx, v = (unsigned)c < (unsigned)cw ? pi[c] : 255; if (v != 255) { if (da) dot(d, da, pl[v], al); else *d = ga >= 252 ? pl[v] : mix565(*d, pl[v], (al + 4) >> 3); } if (da) da++; }
            return;
          }
          if (q.ix) {
            const uint8_t *pi = q.ix + (size_t)iv * q.w; const uint16_t *pl = q.pal->data(); int al = ga >= 252 ? 255 : ga;
            if (!da && ga >= 252) for (int x = a; x < b; x++, u += du, d++) { int v = pi[(u < 0 ? 0 : u > um ? um : u) >> 16]; if (v != 255) *d = pl[v]; }
            else for (int x = a; x < b; x++, u += du, d++) { int v = pi[(u < 0 ? 0 : u > um ? um : u) >> 16]; if (v != 255) { if (da) dot(d, da, pl[v], al); else *d = mix565(*d, pl[v], (al + 4) >> 3); } if (da) da++; }
            return;
          }
          const uint8_t *pa = q.a ? q.a + (size_t)iv * q.w : nullptr;
          for (int x = a; x < b; x++, u += du, d++) { int i = (u < 0 ? 0 : u > um ? um : u) >> 16, al = pa ? pa[i] : 255; if (al) { al = ga == 256 ? al + (al >> 7) : (al * ga) >> 8; if (da) dot(d, da, p[i], al); else *d = al >= 252 ? p[i] : mix565(*d, p[i], (al + 4) >> 3); } if (da) da++; }
        });
      }
      return;
    }
    float det = m[0] * m[3] - m[1] * m[2]; if (fabsf(det) < 1e-6f) return; float X[4] = { dx, dx + dw, dx + dw, dx }, Y[4] = { dy, dy, dy + dh, dy + dh }, x0 = 1e9f, x1 = -1e9f, y0 = 1e9f, y1 = -1e9f;
    for (int i = 0; i < 4; i++) { float a = m[0] * X[i] + m[2] * Y[i] + m[4], b = m[1] * X[i] + m[3] * Y[i] + m[5]; x0 = std::min(x0, a); x1 = std::max(x1, a); y0 = std::min(y0, b); y1 = std::max(y1, b); }
    float kx = sw / dw, ky = sh / dh, ux = m[3] / det * kx, uy = -m[2] / det * kx, vx = -m[1] / det * ky, vy = m[0] / det * ky;
    for (int y = std::max(0, (int)y0); y < std::min(s->h, (int)ceilf(y1)); y++) clipped(y, std::max(0, (int)x0), (int)ceilf(x1), [&](int a, int b) {
      float ry = y + 0.5f - m[5], U = sx + uy * ry - dx * kx - ux * m[4], V = sy + vy * ry - dy * ky - vx * m[4];
      for (int x = a; x < b; x++) { float u = U + ux * (x + 0.5f), v = V + vx * (x + 0.5f); if (u >= sx && v >= sy && u < sx + sw && v < sy + sh) { if (st.smooth) sample(q, u, v, x, y, ga); else { int i = (int)v * q.w + (int)u, ix = q.ix ? q.dot((int)u, (int)v) : 0; int al = q.ix ? (ix != 255) * 255 : q.a ? q.a[i] : 255; if (al) one(x, y, q.ix ? (*q.pal)[ix] : q.px[i], ((al + (al >> 7)) * ga) >> 8); } } }
    });
  }
  inline void one(int x, int y, uint16_t v, int a) { size_t i = (size_t)y * s->w + x; if (s->a) dot(s->px + i, s->a + i, v, a); else s->px[i] = a >= 252 ? v : mix565(s->px[i], v, (a + 4) >> 3); }
  HOT(sample) void sample(const Surf &q, float u, float v, int x, int y, int ga) {  // smoothed: the four pixels around
    int U = (int)(u * 16 + 1016) , V = (int)(v * 16 + 1016), iu = (U >> 4) - 64, iv = (V >> 4) - 64, fu = U & 15, fv = V & 15, R = 0, G = 0, B = 0, A = 0;
    if (!q.ix && iu >= 0 && iv >= 0 && iu < q.w - 1 && iv < q.h - 1) {  // nearly always: nothing there, or all four whole. Three colours in one number
      size_t k = (size_t)iv * q.w + iu; int al = 1; if (q.a) { const uint8_t *a = q.a + k, *b = a + q.w; if (!(a[0] | a[1] | b[0] | b[1])) return; al = (a[0] & a[1] & b[0] & b[1]) == 255; }
      if (al) {
        const uint16_t *p = q.px + k, *r = p + q.w; auto X = [](uint32_t c) { return (c | c << 16) & 0x07E0F81Fu; };
        uint32_t t = ((X(p[0]) * (16 - fu) + X(p[1]) * fu) >> 4) & 0x07E0F81Fu, l = ((X(r[0]) * (16 - fu) + X(r[1]) * fu) >> 4) & 0x07E0F81Fu; t = ((t * (16 - fv) + l * fv) >> 4) & 0x07E0F81Fu; one(x, y, (uint16_t)(t | t >> 16), ga); return;
      }
    }
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { int w = (i ? fu : 16 - fu) * (j ? fv : 16 - fv), X = std::max(0, std::min(q.w - 1, iu + i)), Y = std::max(0, std::min(q.h - 1, iv + j)); size_t k = (size_t)Y * q.w + X; int ix = q.ix ? q.dot(X, Y) : 0; int al = (q.ix ? (ix != 255) * 255 : q.a ? q.a[k] : 255) * w; uint16_t p = q.ix ? (al ? (*q.pal)[ix] : 0) : q.px[k]; A += al; R += (p >> 11) * al; G += ((p >> 5) & 63) * al; B += (p & 31) * al; }
    if (A < 256) return; one(x, y, ((R / A) << 11) | ((G / A) << 5) | (B / A), ((A >> 8) * ga + 128) >> 8);
  }

  // ---- text, from outlines; the common sizes are kept as masks
  static std::vector<GlyphMask> &masks() { static std::vector<GlyphMask> m; return m; }
  static const Glyph *glyph(int code) { int a = 0, b = GLYPH_N - 1; while (a <= b) { int c = (a + b) / 2; if (GLYPHS[c].code == code) return &GLYPHS[c]; if (GLYPHS[c].code < code) a = c + 1; else b = c - 1; } return nullptr; }
  void outline(const Glyph *g, float x, float y, float k) {  // points: x, y, and 1 on the line / 0 to the side / 2 starts a new loop
    const int16_t *p = GLYPH_PTS + g->at * 3; float ax = 0, ay = 0; bool side = false;
    for (int i = 0; i < g->n; i++, p += 3) { float X = x + p[0] * k, Y = y - p[1] * k; if (p[2] == 2) { if (has) close(); move(X, Y); side = false; } else if (p[2] == 0) { ax = X; ay = Y; side = true; } else { if (side) quad(ax, ay, X, Y); else line(X, Y); side = false; } }
    close();
  }
  static float advance(int code) { return 0.602f; }
  void text(const uint32_t *t, int n, float x, float y) {  // y: the line the letters stand on
    float k = st.font / 2048.0f, z = scale(), adv = st.font * 0.602f; bool plain = upright() && st.m[0] > 0 && fabsf(st.m[0] - st.m[3]) < 1e-3f;
    for (int i = 0; i < n; i++, x += adv) {
      const Glyph *g = glyph(t[i]); if (!g || !g->n) continue;
      if (!plain) { auto keep = path; bool h = has; begin(); outline(g, x, y, k); fill(); path.swap(keep); has = h; continue; }
      int px10 = (int)(st.font * z * 10 + 0.5f); GlyphMask *m = nullptr; for (auto &q : masks()) if (q.code == t[i] && q.px10 == px10) { m = &q; break; }
      if (!m) m = bake(g, px10);
      int X = (int)floorf(st.m[0] * x + st.m[4] + 0.5f) + m->x, Y = (int)floorf(st.m[3] * y + st.m[5] + 0.5f) + m->y;
      for (int r = 0; r < m->h; r++) { int yy = Y + r; if (yy < 0 || yy >= s->h) continue; const uint8_t *a = &m->a[r * m->w]; int ca = (int)(st.alpha * st.fill.a); clipped(yy, X, X + m->w, [&](int u, int v) { int c = u; while (c < v) { int al = a[c - X], e = c + 1; while (e < v && a[e - X] == al) e++; if (al) span(yy, c, e, st.fill, ((al + 1) * ca) >> 8); c = e; } }); }
    }
  }
  GlyphMask *bake(const Glyph *g, int px10) {
    float px = px10 / 10.0f; Painter q; q.s = std::make_shared<Surf>(); int w = (int)ceilf(px * 1.1f) + 3, h = (int)ceilf(px * 1.5f) + 3, ox = 2 + (int)(px * 0.2f), oy = (int)ceilf(px * 1.1f) + 1; q.s->w = w; q.s->h = h;
    GlyphMask m; m.code = g->code; m.px10 = px10; m.x = -ox; m.y = -oy; m.w = w; m.h = h; m.a.assign(w * h, 0); q.begin(); q.outline(g, ox, oy, px / 2048); q.edges(q.path); q.scan(false, [&](int y, int a, int b, int v) { for (int x = a; x < b; x++) m.a[y * w + x] = std::min(255, v); });
    q.s->w = q.s->h = 0; if (masks().size() > 500) masks().clear(); masks().push_back(std::move(m)); return &masks().back();
  }
};
