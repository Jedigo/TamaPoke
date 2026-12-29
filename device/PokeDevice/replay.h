// The screen is not painted while the game draws: each frame becomes a list of commands, which is compared with the
// list before. Only where the two differ (in squares of 16 pixels) is painted, so what stands still costs nothing.
#pragma once
#include "raster.h"
struct Mix { uint64_t h = 1469598103934665603ull; inline void u(uint32_t v) { h = (h ^ v) * 0x9E3779B97F4A7C15ull; h ^= h >> 29; } inline void f(float v) { uint32_t u_; memcpy(&u_, &v, 4); u(u_); } void c(const Col &q) { u(q.r | q.g << 8 | q.b << 16); u(q.a); } };
struct Tiles {
  uint32_t r[30]; void none() { memset(r, 0, sizeof r); } void all() { for (auto &v : r) v = 0x3FFFFFFF; }
  bool any() const { for (auto v : r) if (v) return true; return false; }
  static uint32_t cols(int a, int b) { return (0xFFFFFFFFu >> (31 - (b >> 4))) & (0xFFFFFFFFu << (a >> 4)); }
};
struct Box { int16_t x0, y0, x1, y1; bool on() const { return x0 < x1 && y0 < y1; }
  void add(Tiles &t) const { if (!on()) return; uint32_t m = Tiles::cols(x0, x1 - 1); for (int y = y0 >> 4; y <= (y1 - 1) >> 4; y++) t.r[y] |= m; }
  bool hits(const Tiles &t) const { if (!on()) return false; uint32_t m = Tiles::cols(x0, x1 - 1); for (int y = y0 >> 4; y <= (y1 - 1) >> 4; y++) if (t.r[y] & m) return true; return false; } };

class Rec {
 public:
  enum { P_BEGIN, P_CLOSE, P_MOVE, P_LINE, P_QUAD, P_ELL, P_RECT, P_ROUND, P_M, P_BEZ };
  enum { C_FILL, C_STROKE, C_RECT, C_CLEAR, C_IMAGE, C_TEXT };
  struct Cmd { int16_t big; uint8_t op; bool eo; Box b; uint64_t h; uint32_t at, n; State st; SurfP img; float f[8]; };
  struct Was { uint64_t h; Box b; int16_t big; };
  std::vector<Tiles> bigNow, bigWas;  // long thin lines (the foam on the beach): the squares they go through, not the whole box around them
  std::vector<Cmd> list; size_t n = 0; std::vector<Was> old; std::vector<float> A; std::vector<uint32_t> T; uint32_t pathAt = 0, frame = 1; float lm[6]; bool mSet = false, sharp = false; float bx0, by0, bx1, by1;
  Tiles now, prev; Painter brush; int W = 0; uint32_t painted = 0, cmds = 0;
  Rec() { prev.all(); newPath(); list.reserve(600); old.reserve(600); A.reserve(16000); T.reserve(4000); }  // never in need of a big piece of memory while playing

  // ---- the path, as it was asked for: it is only worked out if it has to be painted
  void newPath() { pathAt = A.size(); mSet = false; sharp = false; bx0 = by0 = 1e9f; bx1 = by1 = -1e9f; }
  void pt(const float *m, float x, float y, float ex = 0, float ey = 0) { float X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5]; bx0 = std::min(bx0, X - ex); bx1 = std::max(bx1, X + ex); by0 = std::min(by0, Y - ey); by1 = std::max(by1, Y + ey); }
  void path(const State &st, int op, const float *f, int k) {
    if (!mSet || memcmp(lm, st.m, sizeof lm)) { memcpy(lm, st.m, sizeof lm); mSet = true; A.push_back(P_M); A.insert(A.end(), lm, lm + 6); }
    A.push_back(op); A.insert(A.end(), f, f + k); const float *m = st.m;
    switch (op) {
      case P_MOVE: pt(m, f[0], f[1]); break; case P_LINE: sharp = true; pt(m, f[0], f[1]); break; case P_QUAD: sharp = true; pt(m, f[0], f[1]); pt(m, f[2], f[3]); break;
      case P_BEZ: sharp = true; pt(m, f[0], f[1]); pt(m, f[2], f[3]); pt(m, f[4], f[5]); break;
      case P_ELL: { float r = std::max(fabsf(f[2]), fabsf(f[3])); pt(m, f[0], f[1], r * hypotf(m[0], m[2]), r * hypotf(m[1], m[3])); break; }
      case P_RECT: case P_ROUND: pt(m, f[0], f[1]); pt(m, f[0] + f[2], f[1]); pt(m, f[0], f[1] + f[3]); pt(m, f[0] + f[2], f[1] + f[3]); break;
    }
  }
  void build(Painter &q, uint32_t at, uint32_t len) const {
    static const uint8_t K[] = { 0, 0, 2, 2, 4, 8, 4, 5, 6, 6 }; float keep[6]; memcpy(keep, q.st.m, sizeof keep); q.begin();
    for (uint32_t i = at; i < at + len; ) { int op = (int)A[i++]; const float *f = &A[i]; i += K[op]; switch (op) {
      case P_CLOSE: q.close(); break; case P_MOVE: q.move(f[0], f[1]); break; case P_LINE: q.line(f[0], f[1]); break; case P_QUAD: q.quad(f[0], f[1], f[2], f[3]); break;
      case P_ELL: q.ellipse(f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7]); break; case P_RECT: q.rect(f[0], f[1], f[2], f[3]); break; case P_BEZ: q.bezier(f); break; case P_ROUND: q.round(f[0], f[1], f[2], f[3], f[4]); break; case P_M: memcpy(q.st.m, f, sizeof keep); break; } }
    memcpy(q.st.m, keep, sizeof keep);
  }
  uint64_t pathHash() const { Mix x; for (size_t i = pathAt; i < A.size(); i++) x.f(A[i]); return x.h; }

  // ---- clips: the same few come back every frame
  std::vector<std::shared_ptr<Clip>> clips; size_t clipNext = 0;
  void clip(Painter &p, bool eo) {
    Mix x; x.h = pathHash(); x.u(eo); x.u(p.st.clip ? (uint32_t)p.st.clip->id : 0); x.u(p.st.clip ? (uint32_t)(p.st.clip->id >> 32) : 0);
    for (auto &c : clips) if (c->id == x.h) { p.st.clip = c; return; }
    build(p, pathAt, A.size() - pathAt); p.clip(eo); p.begin(); p.st.clip->id = x.h; if (clips.size() < 6) clips.push_back(p.st.clip); else { clips[clipNext] = p.st.clip; clipNext = (clipNext + 1) % 6; }
  }

  // ---- commands
  Cmd &put(int op, const State &st, float x0, float y0, float x1, float y1, Mix &x) {
    if (n == list.size()) list.emplace_back(); Cmd &c = list[n]; c.op = op; c.eo = false; c.big = -1; c.st = st; c.at = pathAt; c.n = 0;
    int a = std::max(0.0f, floorf(std::max(-9.0f, x0)) - 1), b = std::max(0.0f, floorf(std::max(-9.0f, y0)) - 1), d = std::min((float)W, ceilf(std::min(9999.0f, x1)) + 1), e = std::min((float)W, ceilf(std::min(9999.0f, y1)) + 1); if (st.clip) { b = std::max(b, st.clip->y0); e = std::min(e, st.clip->y1); }
    c.b = { (int16_t)a, (int16_t)b, (int16_t)std::max(a, d), (int16_t)std::max(b, e) };
    x.u(op); x.f(st.alpha); x.u(st.comp); if (st.clip) { x.u((uint32_t)st.clip->id); x.u((uint32_t)(st.clip->id >> 32)); } c.h = x.h; if (c.b.on()) n++; return c;  // what lies outside is forgotten (its place is used again)
  }
  static void ink(Mix &x, const State &st) { if (st.grad) { x.u((uint32_t)st.grad->id); x.u((uint32_t)(st.grad->id >> 32)); } else x.c(st.fill); }
  void fill(const State &st, bool eo) { if (!st.grad && (!st.fill.a || st.alpha <= 0)) return; Mix x; x.h = pathHash(); ink(x, st); x.u(eo); Cmd &c = put(C_FILL, st, bx0, by0, bx1, by1, x); c.eo = eo; c.n = A.size() - pathAt; }
  void stroke(const State &st, float k) {
    Mix x; x.h = pathHash(); x.c(st.stroke); x.f(st.lw * k); x.u(st.cap | st.join << 4 | st.nDash << 8); for (int i = 0; i < st.nDash; i++) x.f(st.dash[i]);
    float hw = std::max(0.3f, st.lw * k / 2) * (sharp && !st.join ? 10 : 1.6f); Cmd &c = put(C_STROKE, st, bx0 - hw, by0 - hw, bx1 + hw, by1 + hw, x); c.n = A.size() - pathAt;
  }
  void area(const State &st, float x, float y, float w, float h, float *o) { float a = bx0, b = by0, c = bx1, d = by1; bx0 = by0 = 1e9f; bx1 = by1 = -1e9f; pt(st.m, x, y); pt(st.m, x + w, y); pt(st.m, x, y + h); pt(st.m, x + w, y + h); o[0] = bx0; o[1] = by0; o[2] = bx1; o[3] = by1; bx0 = a; by0 = b; bx1 = c; by1 = d; }
  void rect(const State &st, const float *f, bool clear) { Mix x; for (int i = 0; i < 6; i++) x.f(st.m[i]); for (int i = 0; i < 4; i++) x.f(f[i]); if (!clear) ink(x, st); float o[4]; area(st, f[0], f[1], f[2], f[3], o); Cmd &c = put(clear ? C_CLEAR : C_RECT, st, o[0], o[1], o[2], o[3], x); memcpy(c.f, f, 16); }
  void image(const State &st, const SurfP &q, const float *f) {  // f: from x y w h, to x y w h
    Mix x; for (int i = 0; i < 6; i++) x.f(st.m[i]); for (int i = 0; i < 8; i++) x.f(f[i]); x.u(q->id); x.u(st.smooth); float o[4], d[4] = { f[4], f[5], f[6], f[7] };
    if (q->ix && q->cw >= 0) {  // only what shows of it has to be painted again
      if (!q->cw || !f[2] || !f[3]) return; float a = std::max(f[0], q->cx - 1.0f), b = std::min(f[0] + f[2], q->cx + q->cw + 1.0f), k = f[6] / f[2], g = std::max(f[1], q->cy - 1.0f), h = std::min(f[1] + f[3], q->cy + q->ch + 1.0f), l = f[7] / f[3]; if (a >= b || g >= h) return;
      d[0] = f[4] + (a - f[0]) * k; d[1] = f[5] + (g - f[1]) * l; d[2] = (b - a) * k; d[3] = (h - g) * l;
    }
    area(st, d[0], d[1], d[2], d[3], o); Cmd &c = put(C_IMAGE, st, o[0], o[1], o[2], o[3], x); memcpy(c.f, f, 32); if (c.b.on()) { c.img = q; q->held = frame; }
  }
  void text(const State &st, const uint32_t *t, int k, float X, float Y) {
    Mix x; for (int i = 0; i < 6; i++) x.f(st.m[i]); x.f(X); x.f(Y); x.f(st.font); x.c(st.fill); uint32_t at = T.size(); for (int i = 0; i < k; i++) { x.u(t[i]); T.push_back(t[i]); }
    float o[4], z = st.font; area(st, X - z * 0.3f - 2, Y - z * 1.2f - 2, k * z * 0.602f + z * 0.7f + 4, z * 1.7f + 4, o); Cmd &c = put(C_TEXT, st, o[0], o[1], o[2], o[3], x); c.at = at; c.n = k; c.f[0] = X; c.f[1] = Y;
  }
  void frameOf(const State &st, const float *f, float k) {  // strokeRect: beside the open path, which goes on after it
    std::vector<float> p(A.begin() + pathAt, A.end()); float b[4] = { bx0, by0, bx1, by1 }; bool ms = mSet, sh = sharp; float m[6]; memcpy(m, lm, sizeof m);
    newPath(); path(st, P_RECT, f, 4); stroke(st, k); pathAt = A.size(); A.insert(A.end(), p.begin(), p.end()); bx0 = b[0]; by0 = b[1]; bx1 = b[2]; by1 = b[3]; mSet = ms; sharp = sh; memcpy(lm, m, sizeof m);
  }

  void forget() { for (size_t i = 0; i < n; i++) list[i].img.reset(); n = 0; A.clear(); T.clear(); newPath(); }
  int64_t (*spy)() = nullptr; void (*spyOut)(const char *) = nullptr;  // tests: what is painted, and how long each takes

  void along(Cmd &c) {
    if (c.op != C_STROKE || (c.b.x1 - c.b.x0) * (c.b.y1 - c.b.y0) < 9000 || c.st.join == 0 && c.st.nDash) return; Painter &q = brush; std::swap(q.st, c.st); auto keep = q.st.clip; q.st.clip = nullptr; q.s = nullptr; build(q, c.at, c.n);
    float hw = std::max(0.3f, q.st.lw * q.scale() / 2) * 1.6f + 2; Tiles t; t.none(); bool sharp = false; float px = 0, py = 0;
    auto dot = [&](float x, float y) { Box b = { (int16_t)std::max<float>(c.b.x0, x - hw), (int16_t)std::max<float>(c.b.y0, y - hw), (int16_t)std::min<float>(c.b.x1, x + hw + 1), (int16_t)std::min<float>(c.b.y1, y + hw + 1) }; b.add(t); };
    for (auto &p : q.path) { size_t n = p.size() / 2; for (size_t i = 0; i + 1 < n; i++) { float x = p[i * 2], y = p[i * 2 + 1], dx = p[i * 2 + 2] - x, dy = p[i * 2 + 3] - y, l = sqrtf(dx * dx + dy * dy); if (l < 1e-3f) continue; if (i && (dx * px + dy * py) < 0.5f * l) sharp = true; px = dx / l; py = dy / l; for (float d = 0; d < l; d += 8) dot(x + px * d, y + py * d); dot(x + dx, y + dy); } }
    q.st.clip = keep; std::swap(q.st, c.st); q.path.clear(); if (sharp) return; c.big = bigNow.size(); bigNow.push_back(t);  // corners may stick out: then the box
  }
  void mark(Cmd &c) { along(c); if (c.big < 0) c.b.add(now); else for (int i = 0; i < 30; i++) now.r[i] |= bigNow[c.big].r[i]; }
  void mark(const Was &w) { if (w.big < 0) w.b.add(now); else for (int i = 0; i < 30; i++) now.r[i] |= bigWas[w.big].r[i]; }
  void same(Cmd &c, const Was &w) { if (w.big >= 0) { c.big = bigNow.size(); bigNow.push_back(bigWas[w.big]); } }

  // ---- the end of a frame: true if anything is different, and then s holds the whole new picture
  bool finish(const SurfP &s) {
    now.none(); size_t i = 0, j = 0, N = n, M = old.size();
    while (i < N && j < M) {
      if (list[i].h == old[j].h) { same(list[i++], old[j++]); continue; } size_t d = 1; bool found = false;  // the nearest place where both go on alike
      for (; d < 40 && (i + d < N || j + d < M); d++) { if (j + d < M && list[i].h == old[j + d].h) { while (d--) mark(old[j++]); found = true; break; } if (i + d < N && list[i + d].h == old[j].h) { while (d--) mark(list[i++]); found = true; break; } }
      if (!found) { mark(list[i++]); mark(old[j++]); }
    }
    for (; i < N; i++) mark(list[i]); for (; j < M; j++) mark(old[j]); std::swap(bigNow, bigWas); bigNow.clear();
    bool any = now.any(); painted = 0; cmds = N;
    if (any) { Tiles t; for (int y = 0; y < 30; y++) t.r[y] = now.r[y] | prev.r[y]; paint(s, t); prev = now; }
    old.resize(N); for (i = 0; i < N; i++) { old[i] = { list[i].h, list[i].b, list[i].big }; list[i].img.reset(); }
    A.clear(); T.clear(); n = 0; newPath(); frame++; return any;
  }
  bool covers(const Cmd &c) const {
    const float *m = c.st.m, *f = c.f; if ((c.op != C_IMAGE && c.op != C_RECT) || c.st.alpha < 1 || c.st.comp != OVER || m[1] || m[2]) return false; if (c.op == C_IMAGE ? c.img->a || c.img->ix : c.st.grad || c.st.fill.a < 256) return false;
    const float *r = c.op == C_IMAGE ? f + 4 : f; return m[0] * r[0] + m[4] <= 0 && m[3] * r[1] + m[5] <= 0 && m[0] * (r[0] + r[2]) + m[4] >= W && m[3] * (r[1] + r[3]) + m[5] >= W;
  }
  Clip region; std::vector<std::shared_ptr<Clip>> cuts; std::vector<const Clip *> cutOf; size_t cutN = 0;
  void paint(const SurfP &s, const Tiles &t) {
    region.y0 = MAXH; region.y1 = 0; memset(region.s, 0, sizeof region.s);
    for (int r = 0; r < 30; r++) { uint32_t m = t.r[r]; if (!m) continue; int16_t q[8] = { 0 }; int k = 0; for (int x = 0; x < 30; ) { if (!(m >> x & 1)) { x++; continue; } int e = x; while (e < 30 && (m >> e & 1)) e++; if (k < 4) { q[k * 2] = x * 16; q[k * 2 + 1] = std::min(W, e * 16); k++; } else q[7] = std::min(W, e * 16); x = e; }
      for (int y = r * 16; y < std::min(W, r * 16 + 16); y++) { memset(region.s[y], 0, sizeof region.s[y]); memcpy(region.s[y], q, sizeof q); } region.y0 = std::min(region.y0, r * 16); region.y1 = std::min(W, r * 16 + 16); }
    cutN = 0; brush.s = s; uint32_t at = 0, len = 0; Tiles g = t; for (int r = 0; r < 30; r++) { uint32_t m = t.r[r]; int k = 0; for (int x = 0; x < 30; x++) if ((m >> x & 1) && !(x && (m >> (x - 1) & 1))) k++; if (k > 4) g.r[r] = 0x3FFFFFFF; }  // stretches run together: test against all of them
    size_t from = 0; for (size_t i = n; i-- > 0 && !from; ) if (covers(list[i])) from = i;  // what a full-screen picture or colour hides is left out
    const Clip *whole = n ? list[from].st.clip.get() : nullptr;
    for (size_t i = 0; i < n; i++) {
      Cmd &c = list[i]; if ((i < from && c.st.clip.get() == whole) || !c.b.hits(g)) continue; painted++; int64_t t0 = spy ? spy() : 0; auto cl = c.st.clip; c.st.clip = nullptr; std::swap(brush.st, c.st); brush.st.clip = cut(cl);
      switch (c.op) {
        case C_FILL: case C_STROKE: if (c.at != at || c.n != len) { build(brush, c.at, c.n); at = c.at; len = c.n; } if (c.op == C_FILL) brush.fill(c.eo); else brush.stroke(); break;
        case C_RECT: case C_CLEAR: len = 0; brush.fillRect(c.f[0], c.f[1], c.f[2], c.f[3], c.op == C_CLEAR); break;
        case C_IMAGE: brush.image(*c.img, c.f[0], c.f[1], c.f[2], c.f[3], c.f[4], c.f[5], c.f[6], c.f[7]); break;
        case C_TEXT: brush.text(&T[c.at], c.n, c.f[0], c.f[1]); len = 0; break;
      }
      brush.st.clip = nullptr;
      if (spy) { char b[120]; snprintf(b, sizeof b, "THING %d op %d at %d,%d-%d,%d: %d us", (int)i, c.op, c.b.x0, c.b.y0, c.b.x1, c.b.y1, (int)(spy() - t0)); spyOut(b); }
    }
  }
  std::shared_ptr<Clip> cut(const std::shared_ptr<Clip> &c) {  // the command's own clip, and only where something changed
    for (size_t i = 0; i < cutN; i++) if (cutOf[i] == c.get()) return cuts[i]; if (cutN == cuts.size()) { cuts.push_back(std::make_shared<Clip>()); cutOf.push_back(nullptr); }
    Clip &o = *cuts[cutN]; cutOf[cutN] = c.get(); if (!c) o = region; else {
      o.y0 = std::max(region.y0, c->y0); o.y1 = std::min(region.y1, c->y1);
      for (int y = o.y0; y < o.y1; y++) { const int16_t *a = region.s[y], *b = c->s[y]; int16_t *d = o.s[y]; int k = 0; memset(d, 0, sizeof o.s[y]); for (int i = 0; i < 4 && a[i * 2] < a[i * 2 + 1]; i++) for (int j = 0; j < RUNS && b[j * 2] < b[j * 2 + 1]; j++) { int u = std::max(a[i * 2], b[j * 2]), v = std::min(a[i * 2 + 1], b[j * 2 + 1]); if (u >= v) continue; if (k < RUNS) { d[k * 2] = u; d[k * 2 + 1] = v; k++; } }  // four of the region with the two a clip has: five at most
      }
    }
    return cuts[cutN++];
  }
};
