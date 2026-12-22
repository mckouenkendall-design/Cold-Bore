// Sculpts the kill camera's anatomy as solid shapes (signed distance fields), turns each into a
// mesh, and works out how much open air each point can see (soft shading for crevices).
// Build: gcc -O3 -march=native -ffast-math -o sculpt sculpt.c -lm     Use: ./sculpt <outdir>
// Axes: x toward the person's left, y up, z forward, metres, the same frames the game uses.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x, y, z; } V;
#define PI 3.14159265f
static inline V v(float x, float y, float z) { V r = { x, y, z }; return r; }
static inline V add(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V sub(V a, V b) { return v(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V mul(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V nrm(V a) { float l = len(a); return l > 1e-9f ? mul(a, 1 / l) : v(0, 1, 0); }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float mix(float a, float b, float t) { return a + (b - a) * t; }
static inline float mn(float a, float b) { return a < b ? a : b; }
static inline float mx(float a, float b) { return a > b ? a : b; }
static inline float smin(float a, float b, float k) { float h = mx(k - fabsf(a - b), 0) / k; return mn(a, b) - h * h * k * 0.25f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
static float ell(V p, V c, V r) { p = sub(p, c); float k0 = sqrtf(p.x * p.x / (r.x * r.x) + p.y * p.y / (r.y * r.y) + p.z * p.z / (r.z * r.z)), k1 = sqrtf(p.x * p.x / (r.x * r.x * r.x * r.x) + p.y * p.y / (r.y * r.y * r.y * r.y) + p.z * p.z / (r.z * r.z * r.z * r.z)); return k1 < 1e-6f ? -mn(r.x, mn(r.y, r.z)) : k0 * (k0 - 1) / k1; }
static float cap(V p, V a, V b, float ra, float rb) { V pa = sub(p, a), ba = sub(b, a); float h = cl(dot(pa, ba) / mx(1e-9f, dot(ba, ba)), 0, 1); return len(sub(pa, mul(ba, h))) - mix(ra, rb, h); }
static float box(V p, V c, V h, float r) { V q = v(fabsf(p.x - c.x) - h.x + r, fabsf(p.y - c.y) - h.y + r, fabsf(p.z - c.z) - h.z + r); return len(v(mx(q.x, 0), mx(q.y, 0), mx(q.z, 0))) + mn(mx(q.x, mx(q.y, q.z)), 0) - r; }
static float hashf(int n) { double x = sin(n * 127.1 + 11.7) * 43758.5453; return (float)(x - floor(x)); }
static V rotx(V p, float a) { float c = cosf(a), s = sinf(a); return v(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
static V roty(V p, float a) { float c = cosf(a), s = sinf(a); return v(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
static V rotz(V p, float a) { float c = cosf(a), s = sinf(a); return v(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
static float TINT; // set by the shape functions: what the surface is made of at this point (0..1)
static V catmull(const V *P, int n, float t) { int i = (int)t; if (i > n - 2) i = n - 2; float u = t - i; V a = P[i > 0 ? i - 1 : 0], b = P[i], c = P[i + 1], d = P[i + 2 < n ? i + 2 : n - 1]; float u2 = u * u, u3 = u2 * u;
  return mul(add(add(mul(b, 2), mul(sub(c, a), u)), add(mul(add(sub(mul(a, 2), mul(b, 5)), sub(mul(c, 4), d)), u2), mul(add(sub(mul(b, 3), a), sub(d, mul(c, 3))), u3))), 0.5f); }
typedef struct { V p[400]; float r[400]; int n; V lo, hi; } Tube;
static void tube(Tube *T, const V *P, const float *R, int n, int per) { T->n = 0; T->lo = v(9, 9, 9); T->hi = v(-9, -9, -9); int N = (n - 1) * per; for (int i = 0; i <= N; i++) { float t = (float)i / per; int k = (int)t; if (k > n - 2) k = n - 2; V q = catmull(P, n, t); float r = mix(R[k], R[k + 1], t - k); T->p[T->n] = q; T->r[T->n++] = r; T->lo = v(mn(T->lo.x, q.x - r), mn(T->lo.y, q.y - r), mn(T->lo.z, q.z - r)); T->hi = v(mx(T->hi.x, q.x + r), mx(T->hi.y, q.y + r), mx(T->hi.z, q.z + r)); } }
static float dtube(V p, const Tube *T, float *at) { // distance to a tube; at = how far along (0..1)
  V o = v(mx(mx(T->lo.x - p.x, p.x - T->hi.x), 0), mx(mx(T->lo.y - p.y, p.y - T->hi.y), 0), mx(mx(T->lo.z - p.z, p.z - T->hi.z), 0)); float od = len(o); if (od > 0.02f) return od;
  float best = 9; for (int i = 0; i < T->n - 1; i++) { V a = T->p[i], ba = sub(T->p[i + 1], a), pa = sub(p, a); float h = cl(dot(pa, ba) / mx(1e-12f, dot(ba, ba)), 0, 1), d = len(sub(pa, mul(ba, h))) - mix(T->r[i], T->r[i + 1], h); if (d < best) { best = d; if (at) *at = (i + h) / (T->n - 1); } } return best; }

// ---- head -------------------------------------------------------------------------------------
static float vault(V p, float in) { float z = p.z + 0.022f; float k = 1 - 0.2f * ss(-0.02f, 0.1f, p.z) + 0.03f * ss(0.02f, -0.08f, p.z); (void)z; V q = v(p.x / k, p.y, p.z); return ell(q, v(0, 0.04f, -0.022f), v(0.094f - in, 0.093f - in, 0.119f - in)); }
static float skull(V p0) {
  V p = v(fabsf(p0.x), p0.y, p0.z);
  float d = vault(p, 0);
  d = smax(d, -(p.y + 0.034f) + 0.25f * mx(0, p.z - 0.02f), 0.03f);                       // the base is flatter than an egg
  d = smax(d, -ell(p, v(0.118f, 0.008f, 0.032f), v(0.034f, 0.036f, 0.042f)), 0.03f);      // temples
  d = smin(d, ell(p, v(0.030f, 0.024f, 0.082f), v(0.030f, 0.009f, 0.013f)), 0.016f);      // brow
  d = smin(d, ell(p, v(0, -0.022f, 0.060f), v(0.040f, 0.034f, 0.034f)), 0.02f);           // middle of the face
  d = smin(d, ell(p, v(0, -0.051f, 0.064f), v(0.033f, 0.020f, 0.033f)), 0.014f);          // upper jaw
  d = smin(d, ell(rotz(sub(p, v(0.054f, -0.020f, 0.066f)), 0.45f), v(0, 0, 0), v(0.020f, 0.012f, 0.017f)), 0.014f); // cheekbone
  d = smin(d, cap(p, v(0.066f, -0.022f, 0.052f), v(0.0835f, -0.017f, 0.004f), 0.0058f, 0.0048f), 0.006f);  // cheek arch
  d = smin(d, cap(p, v(0.0835f, -0.017f, 0.004f), v(0.080f, -0.012f, -0.018f), 0.0048f, 0.006f), 0.01f);
  d = smin(d, cap(p, v(0.053f, 0.018f, 0.078f), v(0.060f, -0.010f, 0.068f), 0.0058f, 0.006f), 0.01f);  // outer rim of the eye
  d = smin(d, ell(p, v(0.066f, -0.034f, -0.034f), v(0.013f, 0.020f, 0.015f)), 0.014f);    // the bump behind the ear
  d = smin(d, ell(p, v(0, 0.01f, -0.135f), v(0.02f, 0.012f, 0.009f)), 0.02f);
  d = smax(d, -ell(rotz(rotx(sub(p, v(0.0335f, 0.001f, 0.094f)), 0.08f), 0.18f), v(0, 0, 0), v(0.0205f, 0.0180f, 0.040f)), 0.006f); // eye sockets
  { V q = sub(p, v(0, -0.030f, 0.1f)); float w = mix(0.0125f, 0.0045f, ss(-0.012f, 0.017f, q.y)); d = smax(d, -mx(ell(q, v(0, 0, 0), v(0.0135f, 0.0175f, 0.032f)), q.x - w), 0.004f); } // nose opening
  d = smin(d, cap(p, v(0, 0.012f, 0.094f), v(0, -0.010f, 0.1045f), 0.0062f, 0.0045f), 0.007f); // bridge
  d = smin(d, box(p, v(0, -0.032f, 0.076f), v(0.0012f, 0.014f, 0.016f), 0.001f), 0.002f);
  // hollow, with the brain's room inside and the hole for the spine
  d = smax(d, -smax(vault(p, 0.0085f), -(p.y + 0.024f - 0.052f * ss(0.015f, 0.055f, p.z)), 0.02f), 0.004f);
  d = smax(d, -cap(p, v(0, -0.08f, -0.046f), v(0, 0.0f, -0.040f), 0.016f, 0.016f), 0.005f);
  // upper teeth
  float tt = 9; for (int i = 0; i < 7; i++) { float an = (i + 0.5f) * 0.205f, sx = sinf(an) * 0.0295f, sz = 0.050f + cosf(an) * 0.0440f - 0.006f * (i > 3); float w = i < 1 ? 0.0044f : i < 4 ? 0.0038f : 0.0048f, h = i == 2 ? 0.0092f : 0.0080f; V q = roty(sub(p, v(sx, -0.0690f, sz)), -an * 0.95f); q.x *= 1 + 12.f * mx(0, q.y) * 1.5f; float e = box(q, v(0, 0, 0), v(w * 0.93f, h, i > 3 ? 0.0052f : 0.0032f + 0.10f * mx(0, q.y + 0.004f)), 0.0022f); if (e < tt) tt = e; }
  { float an = atan2f(p.x, mx(1e-4f, p.z - 0.050f)); if (an > 1.45f) an = 1.45f; V g = v(sinf(an) * 0.0278f, -0.0590f, 0.050f + cosf(an) * 0.0415f - 0.004f * ss(0.7f, 1.0f, an)); V q = sub(p, g); q.y *= 0.7f; d = smin(d, len(q) - 0.0062f, 0.009f); } // the gum ridge
  TINT = tt < d ? 0.9f : 0.0f;
  return smin(d, tt, 0.0025f);
}
static Tube TJaw;
static void jawInit(void) { V P[] = { v(-0.012f, 0, 0.0835f), v(0.0f, 0, 0.0850f), v(0.014f, 0, 0.0810f), v(0.028f, 0.0004f, 0.066f), v(0.041f, 0.0012f, 0.044f), v(0.052f, 0.004f, 0.020f), v(0.058f, 0.009f, 0.004f) }; float R[] = { .0072f, .0074f, .0070f, .0066f, .0064f, .0060f, .0050f }; tube(&TJaw, P, R, 7, 8); }
static float jaw(V p0) {
  V p = v(fabsf(p0.x), p0.y, p0.z);
  float d = 9;
  { V q = v(p.x, (p.y + 0.1005f) * 0.50f, p.z); d = dtube(q, &TJaw, 0); if (d > 0.02f) d = 0.02f + (d - 0.02f) * 0.7f; }
  d = smin(d, ell(p, v(0, -0.1105f, 0.0875f), v(0.013f, 0.008f, 0.007f)), 0.014f); // chin
  { V q = sub(p, v(0.060f, -0.056f, 0.006f)); q = rotx(q, -0.22f); q = rotz(q, 0.16f); d = smin(d, box(q, v(0, 0, 0), v(0.0040f, 0.034f, 0.0165f), 0.004f), 0.016f); } // the upright part
  d = smin(d, cap(p, v(0.063f, -0.034f, -0.006f), v(0.068f, -0.020f, -0.008f), 0.006f, 0.0062f), 0.008f);
  d = smin(d, cap(p, v(0.062f, -0.032f, 0.020f), v(0.063f, -0.016f, 0.022f), 0.0045f, 0.002f), 0.008f);
  float tt = 9; for (int i = 0; i < 7; i++) { float an = (i + 0.5f) * 0.21f, sx = sinf(an) * 0.0272f, sz = 0.049f + cosf(an) * 0.0415f - 0.006f * (i > 3); float w = i < 2 ? 0.0032f : i < 4 ? 0.0037f : 0.0047f; V q = roty(sub(p, v(sx, -0.0865f, sz)), -an * 0.95f); float e = box(q, v(0, 0, 0), v(w * 0.93f, 0.0078f, i > 3 ? 0.0050f : 0.0032f), 0.0021f); if (e < tt) tt = e; }
  TINT = tt < d ? 0.9f : 0;
  return smin(d, tt, 0.0025f);
}
// The brain's folds: a sum of waves of one length pointing every way makes a maze of ridges.
#define NW 26
static V WK[NW]; static float WP[NW];
static void wavesInit(void) { for (int i = 0; i < NW; i++) { float z = 1 - 2 * (i + 0.5f) / NW, a = i * 2.39996f, r = sqrtf(1 - z * z); float k = 2 * PI / (0.0205f * (0.92f + 0.16f * hashf(i * 3 + 1))); WK[i] = v(cosf(a) * r * k, sinf(a) * r * k, z * k); WP[i] = hashf(i * 7 + 2) * 6.2832f; } }
static float waves(V p) { float s = 0; for (int i = 0; i < NW; i++) s += cosf(dot(WK[i], p) + WP[i]); return s / sqrtf(NW * 0.5f); }
static float brain(V p0) {
  float sg = p0.x < 0 ? -1 : 1; V p = v(fabsf(p0.x), p0.y, p0.z);
  float k = 1 - 0.16f * ss(0.0f, 0.09f, p.z);
  float d = ell(v(p.x / k, p.y, p.z), v(0, 0.046f, -0.024f), v(0.079f, 0.077f, 0.100f));
  d = smax(d, -(p.y + 0.004f - 0.1f * mx(0, p.z)), 0.03f);
  float tl = ell(rotx(sub(p, v(0.047f, 0.006f, 0.006f)), 0.12f), v(0, 0, 0), v(0.027f, 0.022f, 0.052f));
  float syl = fabsf(p.y - 0.026f - 0.18f * (p.z)) ; // the long cleft over the temple lobe
  d = smin(d, tl, 0.008f);
  float cleft = mx(0, 1 - syl / 0.0035f) * ss(0.035f, 0.055f, p.x) * ss(-0.05f, -0.02f, p.z);
  d += 0.005f * cleft;
  V q = p0; q.x += sg * 0.013f; // the two halves are not copies of each other
  q = add(q, mul(v(sinf(q.y * 60), sinf(q.z * 55), sinf(q.x * 58)), 0.0035f));
  float w = waves(q), g = expf(-w * w / 0.075f);
  d += 0.0040f * g - 0.0012f * (1 - g);
  d = smax(d, 0.0022f - p.x - 0.02f * mx(0, 0.02f - p.y), 0.006f);  // down the middle
  float cb = ell(p, v(0.024f, -0.012f, -0.076f), v(0.036f, 0.024f, 0.031f));
  float st = sinf((p.y + 0.25f * p.z + 0.004f * sinf(p.x * 90)) * 2 * PI / 0.0042f); cb += 0.0009f * st;
  cb = smax(cb, 0.0015f - p.x, 0.006f);
  float bs = smin(cap(p, v(0, 0.012f, -0.036f), v(0, -0.030f, -0.044f), 0.015f, 0.0125f), cap(p, v(0, -0.030f, -0.044f), v(0, -0.078f, -0.050f), 0.0115f, 0.0085f), 0.01f);
  float r = mn(d, cb); TINT = cb < d ? 0.45f : 0.0f; if (bs < r) TINT = 0.75f; else if (TINT == 0) TINT = 0.25f * g;
  return smin(r, bs, 0.004f);
}
// ---- trunk (y measured up from the hip joints; the neck is at 0.56) ------------------------------------
#define L0 0.56f
static const float RB[12][5] = { { .95, .058, .04, 1, .55 }, { .905, .087, .06, 1, .74 }, { .86, .106, .076, 1, .86 }, { .815, .119, .09, 1, .94 }, { .77, .128, .102, 1, 1 }, { .725, .134, .112, 1, 1 }, { .68, .136, .12, 1, 1 }, { .635, .134, .124, .92, 1 }, { .59, .129, .124, .87, 1 }, { .545, .12, .118, .82, 1 }, { .5, .106, .075, .56, .95 }, { .455, .09, .05, .44, .9 } };
static V ribPt(int i, float q) { const float *r = RB[i]; float an = q * PI; return v(0.02f + r[1] * sinf(an), L0 * r[0] - r[2] * (1 - cosf(an)) / 2 + 0.012f * sinf(mn(an, 1.5f) * 2.1f), 0.0165f - 0.0715f * r[4] * cosf(an)); }
static V RP[12][25]; static float vertC(float b) { return -0.05f + 0.009f * cosf((b - 0.18f) * 5.2f); }
static void ribInit(void) { for (int i = 0; i < 12; i++) for (int j = 0; j <= 24; j++) { float q = RB[i][3] * j / 24.f; V a = ribPt(i, q); if (j < 3) { a.x *= 0.45f + 0.18f * j; } RP[i][j] = a; } }
static float ribs(V p0) {
  V p = v(fabsf(p0.x), p0.y, p0.z); float best = 9, bq = 0;
  for (int i = 0; i < 12; i++) for (int j = 0; j < 24; j++) {
    V a = RP[i][j], ba = sub(RP[i][j + 1], a), pa = sub(p, a); if (dot(pa, pa) > 0.0016f) continue;
    float h = cl(dot(pa, ba) / dot(ba, ba), 0, 1); V q = sub(pa, mul(ba, h)); q.y *= 0.62f; // taller than it is thick
    float t = (j + h) / 24 * RB[i][3], d = len(q) - (0.0043f - 0.0006f * (i > 9)) * (1 + 0.25f * ss(0.1f, 0.0f, t)); if (d < best) { best = d; bq = i < 10 ? t : 0; } }
  if (best > 8) best = 0.035f;
  TINT = ss(0.70f, 0.76f, bq) * 0.5f;
  // breastbone
  V a = v(0, 0.500f, 0.056f), b = v(0, 0.462f, 0.071f), c = v(0, 0.300f, 0.092f), e = v(0, 0.272f, 0.090f); V q = v(p.x * 0.42f, p.y, p.z);
  float s = smin(cap(v(p.x * 0.30f, p.y, p.z), a, b, 0.0068f, 0.0058f), cap(q, b, c, 0.0058f, 0.0066f), 0.012f); s = smin(s, cap(p, c, e, 0.006f, 0.003f), 0.01f);
  if (s < best) TINT = 0; best = smin(best, s, 0.006f);
  return best;
}
static Tube TCl; static void girdleInit(void) { V P[6] = { v(0.018f, 0.506f, 0.058f), v(0.05f, 0.517f, 0.063f), v(0.09f, 0.524f, 0.042f), v(0.125f, 0.527f, 0.012f), v(0.152f, 0.522f, -0.004f), v(0.166f, 0.516f, -0.004f) }; float R[6] = { .0085f, .0062f, .0056f, .0058f, .007f, .006f }; tube(&TCl, P, R, 6, 10); }
static float girdle(V p0) { // collarbones and shoulder blades
  V p = v(fabsf(p0.x), p0.y, p0.z); TINT = 0; float d = dtube(p, &TCl, 0);
  V q = sub(p, v(0.098f, 0.418f, -0.074f)); q = roty(q, 0.50f); q = rotz(q, 0.10f); // the blade: a thin triangle
  float tri = mx(mx(-q.x - 0.030f + 0.12f * q.y, q.x * 0.80f + -q.y * 0.42f - 0.034f), q.y - 0.058f - 0.1f * q.x); float bl = smax(tri, fabsf(q.z + 1.6f * q.x * q.x) - 0.0022f, 0.004f); bl -= 0.0012f;
  bl = smin(bl, cap(p, v(0.074f, 0.446f, -0.090f), v(0.160f, 0.500f, -0.044f), 0.004f, 0.0068f), 0.008f); // its ridge
  bl = smin(bl, cap(p, v(0.160f, 0.500f, -0.044f), v(0.168f, 0.514f, -0.012f), 0.0068f, 0.006f), 0.008f);
  bl = smin(bl, ell(p, v(0.148f, 0.478f, -0.026f), v(0.010f, 0.018f, 0.014f)), 0.012f);
  return mn(d, bl);
}
static float vert(V p) { // one backbone, about its own middle, 0.022 high
  V q = p; q.x *= 0.80f; float r = len(v(q.x, 0, q.z)) ; float waist = 0.0016f * (1 - ss(0, 0.008f, fabsf(p.y))); float body = smax(r - 0.0178f + waist, fabsf(p.y) - 0.0092f, 0.004f);
  TINT = 0; float disc = smax(r - 0.0162f, fabsf(p.y - 0.0132f) - 0.0040f, 0.003f);
  V a = v(fabsf(p.x), p.y, p.z); float arch = smin(cap(a, v(0.011f, 0.002f, -0.014f), v(0.013f, 0.0f, -0.028f), 0.0045f, 0.004f), cap(a, v(0.013f, 0, -0.028f), v(0, 0.0f, -0.036f), 0.004f, 0.004f), 0.006f);
  float sp = cap(v(p.x, p.y, p.z), v(0, 0, -0.036f), v(0, -0.011f, -0.058f), 0.0040f, 0.0034f), tr = cap(a, v(0.013f, 0.001f, -0.025f), v(0.034f, 0.003f, -0.033f), 0.0042f, 0.0034f);
  float art = ell(a, v(0.013f, 0.008f, -0.031f), v(0.005f, 0.0085f, 0.005f));
  float d = smin(smin(body, arch, 0.006f), smin(sp, smin(tr, art, 0.004f), 0.006f), 0.006f); if (disc < d) { TINT = 0.5f; } return mn(d, disc);
}
static float pelvis(V p0) {
  V p = v(fabsf(p0.x), p0.y, p0.z); TINT = 0;
  V q = rotz(sub(p, v(0.050f, 0.052f, -0.012f)), -0.30f); float o = ell(q, v(-0.012f, 0, 0), v(0.062f, 0.070f, 0.068f)), sh = fabsf(o + 0.003f) - 0.0032f; // the wings: part of a bowl
  sh = smax(sh, -(q.x - 0.004f), 0.006f); sh = smax(sh, -(p.y + 0.004f), 0.01f); sh = smax(sh, q.z - 0.046f, 0.008f); float rim = 0; (void)rim;
  float d = sh;
  d = smin(d, ell(p, v(0.082f, 0.0f, 0.004f), v(0.020f, 0.022f, 0.021f)), 0.02f); // round the hip socket
  d = smax(d, -ell(p, v(0.103f, -0.003f, 0.006f), v(0.017f, 0.017f, 0.017f)), 0.004f);
  d = smin(d, cap(p, v(0.070f, -0.006f, 0.018f), v(0.010f, -0.020f, 0.050f), 0.0075f, 0.0075f), 0.012f);
  d = smin(d, cap(p, v(0.078f, -0.014f, -0.004f), v(0.056f, -0.060f, -0.012f), 0.010f, 0.0095f), 0.012f);
  d = smin(d, cap(p, v(0.056f, -0.060f, -0.012f), v(0.012f, -0.030f, 0.047f), 0.008f, 0.007f), 0.01f);
  { V s = v(p.x * 0.62f, p.y, p.z); float sc = smin(cap(s, v(0, 0.072f, -0.046f), v(0, 0.030f, -0.066f), 0.022f, 0.016f), cap(s, v(0, 0.030f, -0.066f), v(0, -0.022f, -0.056f), 0.015f, 0.005f), 0.02f); // the sacrum
    sc += 0.0014f * (0.5f + 0.5f * cosf((p.y - 0.06f) * 2 * PI / 0.019f)) * ss(0.012f, 0.02f, p.x); sc = smax(sc, -(len(v(p.x - 0.013f, fmodf(p.y + 0.0815f + 0.19f, 0.019f) - 0.0095f, (p.z + 0.03f) * 0.2f)) - 0.0028f), 0.003f); d = smin(d, sc, 0.010f); }
  d = smin(d, ell(p, v(0.0f, -0.022f, 0.052f), v(0.010f, 0.015f, 0.008f)), 0.006f);
  return d;
}
static float bone(V p) { // a long bone from y = 0 (its ball) to y = 1; only the ends are to scale (see the game's shader)
  TINT = 0; float y = p.y; // ends stretch over 0.12 each; radius in units of 0.02 m = 0.05 here
  float r = mix(0.034f, 0.030f, ss(0.15f, 0.8f, y)) + 0.030f * ss(0.17f, 0.03f, y) + 0.034f * ss(0.84f, 0.97f, y); V q = p; q.x *= mix(1.0f, 0.80f, ss(0.8f, 0.97f, y));
  float d = smax(len(v(q.x, 0, q.z)) - r, mx(-y, y - 1) , 0.05f);
  d = smax(d, -(len(v(p.x, (y - 1.03f), 0)) - 0.045f) , 0.03f); d = smin(d, len(v(p.x + 0.035f, (y - 0.03f), p.z)) - 0.045f, 0.03f); return d;
}
// organs, each about its own middle as src/21_killcam.js places it
static Tube THv[8]; static int NHv; static float THt[8];
static void heartInit(void) { NHv = 0;
#define TB(t, n, ...) { V P[] = { __VA_ARGS__ }; tube(&THv[NHv], P, (float[]) n, sizeof(P) / sizeof(V), 10); THt[NHv++] = t; }
#define R5(...) { __VA_ARGS__ }
  { V P[] = { v(-0.006f, 0.012f, -0.004f), v(-0.012f, 0.044f, 0.002f), v(-0.012f, 0.074f, -0.006f), v(0.0f, 0.092f, -0.026f), v(0.008f, 0.082f, -0.052f), v(0.008f, 0.045f, -0.062f), v(0.006f, 0.0f, -0.066f) }; float R[] = { .013f, .0125f, .012f, .0115f, .0105f, .0098f, .0092f }; tube(&THv[NHv], P, R, 7, 10); THt[NHv++] = 0.42f; }       // aorta
  { V P[] = { v(0.010f, 0.012f, 0.014f), v(0.012f, 0.042f, 0.010f), v(0.014f, 0.058f, -0.008f), v(0.040f, 0.062f, -0.026f) }; float R[] = { .013f, .0115f, .010f, .0072f }; tube(&THv[NHv], P, R, 4, 10); THt[NHv++] = 0.62f; } // to the lungs
  { V P[] = { v(0.012f, 0.056f, -0.010f), v(-0.012f, 0.058f, -0.024f), v(-0.044f, 0.058f, -0.026f) }; float R[] = { .009f, .0078f, .0065f }; tube(&THv[NHv], P, R, 3, 10); THt[NHv++] = 0.62f; }
  { V P[] = { v(-0.032f, 0.010f, -0.008f), v(-0.034f, 0.046f, -0.012f), v(-0.032f, 0.090f, -0.012f) }; float R[] = { .010f, .0092f, .0085f }; tube(&THv[NHv], P, R, 3, 10); THt[NHv++] = 0.62f; } // great vein
  { V P[] = { v(-0.010f, 0.086f, -0.012f), v(-0.018f, 0.105f, -0.012f), v(-0.022f, 0.135f, -0.012f) }; float R[] = { .0065f, .0055f, .005f }; tube(&THv[NHv], P, R, 3, 8); THt[NHv++] = 0.42f; }
  { V P[] = { v(0.002f, 0.092f, -0.026f), v(0.006f, 0.108f, -0.026f), v(0.010f, 0.135f, -0.022f) }; float R[] = { .0062f, .0055f, .005f }; tube(&THv[NHv], P, R, 3, 8); THt[NHv++] = 0.42f; }
}
static float heartBody(V p) { V q = rotz(p, -0.52f); q = rotx(q, 0.28f); float k = 1 + 0.35f * ss(0.02f, -0.055f, q.y); float d = ell(v(q.x * k, q.y, q.z * k), v(0, -0.012f, 0.002f), v(0.040f, 0.056f, 0.036f)); d = smin(d, ell(p, v(-0.030f, 0.016f, 0.0f), v(0.019f, 0.024f, 0.021f)), 0.012f); d = smin(d, ell(p, v(0.026f, 0.030f, -0.016f), v(0.018f, 0.016f, 0.018f)), 0.012f); return d; }
static float heart(V p) {
  float d = heartBody(p); V q = rotx(rotz(p, -0.52f), 0.28f); TINT = 0;
  // the grooves with their fat and arteries: down the front between the chambers, and round the top
  float g1 = fabsf(q.x - 0.010f + 0.12f * q.y + 0.0035f * sinf(q.y * 160)), fr = ss(-0.004f, 0.012f, q.z); float g2 = fabsf(q.y - 0.017f + 0.12f * q.x + 0.002f * sinf(q.x * 170));
  float fat = mx(expf(-g1 * g1 / 2.6e-5f) * fr, expf(-g2 * g2 / 4.2e-5f)); d -= 0.0016f * fat; float art = mn(mx(g1 - 0.0016f, 0.004f - q.z), g2 - 0.0016f);
  for (int i = 0; i < 5; i++) { float y0 = 0.004f - i * 0.0125f, s = i & 1 ? -1 : 1, x = (q.x - 0.010f) * s, b = fabsf(q.y - y0 + 0.75f * x + 0.003f * sinf(x * 150)); if (x > 0 && x < 0.034f && q.z > -0.01f) art = mn(art, b * 0.8f - mix(0.0012f, 0.0002f, x / 0.034f)); }
  if (art < 0.0004f) d -= 0.0010f; TINT = mx(0.20f * fat, 0); if (art < 0.0002f) TINT = 0.36f;
  for (int i = 0; i < NHv; i++) { float e = dtube(p, &THv[i], 0); if (e < d) TINT = THt[i]; d = smin(d, e, 0.004f); }
  return d;
}
static float lungS(V p, int left) { // p.x > 0 is away from the spine
  float top = ss(0.0f, 0.12f, p.y), k = 1 - 0.42f * top * top; float d = ell(v(p.x / k, p.y, p.z / (1 - 0.25f * top * top)), v(0, 0, 0), v(0.053f, 0.124f, 0.068f));
  d = smax(d, -ell(p, v(-0.070f, -0.02f, 0.012f), v(0.040f, 0.13f, 0.045f)), 0.02f);                     // the inner face is hollow for the heart
  if (left) d = smax(d, -ell(p, v(-0.046f, -0.045f, 0.046f), v(0.045f, 0.055f, 0.042f)), 0.012f);
  d = smax(d, -ell(p, v(-0.005f, -0.150f, 0.0f), v(0.090f, 0.082f, 0.10f)), 0.012f);                       // the dome of the diaphragm
  float f1 = fabsf(p.y + 0.012f - 0.85f * -p.z * -1.0f + 0.0f) ; f1 = fabsf(p.y + 0.02f + 0.95f * p.z + 0.003f * sinf(p.x * 70)) * 0.72f; float gr = mx(0, 1 - f1 / 0.0028f); if (!left) { float f2 = fabsf(p.y - 0.022f - 0.004f * sinf(p.z * 60)); if (p.z > -0.045f) gr = mx(gr, mx(0, 1 - f2 / 0.0025f)); }
  d += 0.0048f * gr; TINT = 0.3f * gr; return d; }
static float lungL(V p) { return lungS(p, 1); }
static float lungR(V p) { return lungS(v(-p.x, p.y, p.z), 0); }
static float liver(V p) { V q = p; float t = ss(-0.06f, 0.085f, q.x); float h = mix(1.0f, 0.34f, t); float d = ell(v(q.x - 0.012f, (q.y - 0.016f * t) / h, q.z / mix(1, 0.75f, t)), v(0, 0, 0), v(0.094f, 0.050f, 0.062f)) * 0.7f; d = smax(d, -ell(p, v(0.02f, -0.075f, -0.012f), v(0.11f, 0.058f, 0.060f)), 0.012f); float g = fabsf(q.x - 0.018f - 0.1f * q.y); d += 0.004f * mx(0, 1 - g / 0.003f) * ss(0.0f, 0.03f, q.z); TINT = 0; float gb = ell(rotx(sub(p, v(-0.020f, -0.030f, 0.036f)), 0.6f), v(0, 0, 0), v(0.012f, 0.012f, 0.024f)); if (gb < d) TINT = 0.6f; return smin(d, gb, 0.004f); }
static Tube TSt; static void stInit(void) { V P[] = { v(-0.016f, 0.070f, -0.022f), v(-0.004f, 0.040f, -0.016f), v(0.020f, 0.018f, -0.006f), v(0.022f, -0.012f, 0.008f), v(0.000f, -0.036f, 0.016f), v(-0.036f, -0.034f, 0.014f), v(-0.056f, -0.020f, 0.006f) }; float R[] = { .0075f, .010f, .029f, .029f, .021f, .013f, .010f }; tube(&TSt, P, R, 7, 12); }
static float stomach(V p) { float t = 0, d = dtube(p, &TSt, &t); d = smin(d, ell(p, v(0.026f, 0.030f, -0.012f), v(0.026f, 0.028f, 0.026f)), 0.02f); d += 0.0009f * sinf(atan2f(p.z, p.x - 0.02f) * 9 + p.y * 60) * ss(0.15f, 0.3f, t); TINT = 0; return d; }
static float kidney(V p) { float d = ell(p, v(0, 0, 0), v(0.020f, 0.036f, 0.018f)); d = smax(d, -ell(p, v(-0.024f, 0, 0), v(0.014f, 0.014f, 0.020f)), 0.012f); TINT = 0; float u = cap(p, v(-0.008f, 0, 0), v(-0.030f, 0.004f, 0), 0.0048f, 0.0042f); if (u < d) TINT = 0.62f; return smin(d, u, 0.004f); }
static Tube TG1, TG2; static void gutInit(void) { // about (0, 0.09, 0.02)
  V P[33]; float R[33]; int n = 0; for (int r = 0; r < 6; r++) for (int j = 0; j < 5; j++) { float s = r & 1 ? -1 : 1, x = s * (-1 + j * 0.5f), y = 0.050f - r * 0.0205f + 0.0075f * sinf(j * 2.6f + r * 1.7f), w = 0.056f * (1 - 0.10f * r * (r > 3)); P[n] = v(x * w, y, 0.026f * sqrtf(mx(0, 1 - x * x * 0.8f)) + 0.012f * sinf(j * 2.1f + r * 2.9f)); R[n++] = 0.0112f; } tube(&TG1, P, R, n, 9);
  V C[] = { v(-0.066f, -0.052f, 0.010f), v(-0.079f, -0.020f, 0.004f), v(-0.080f, 0.030f, 0.0f), v(-0.070f, 0.068f, 0.008f), v(-0.030f, 0.074f, 0.030f), v(0.030f, 0.076f, 0.030f), v(0.072f, 0.078f, 0.006f), v(0.082f, 0.035f, -0.004f), v(0.080f, -0.022f, 0.0f), v(0.055f, -0.060f, 0.008f), v(0.012f, -0.066f, -0.012f), v(0.0f, -0.092f, -0.03f) }; float Rc[] = { .018f, .0185f, .0175f, .0175f, .0165f, .0165f, .0165f, .015f, .0145f, .014f, .0135f, .012f }; tube(&TG2, C, Rc, 12, 14); }
static float gut(V p) { float t = 0, a = dtube(p, &TG1, 0), b = dtube(p, &TG2, &t); a += 0.0004f * sinf(p.x * 900 + p.y * 500); float s = sinf(t * 2 * PI * 25); b += 0.0022f * (1 - fabsf(s)) * (1 - fabsf(s)) * 1.4f; TINT = b < a ? 0.45f : 0; return mn(a, b); }
static Tube TVs[10]; static int NVs; static float TVt[10];
static void vesInit(void) { NVs = 0; // trunk frame
  { V P[] = { v(0.036f, 0.367f, -0.026f), v(0.018f, 0.30f, -0.026f), v(0.008f, 0.20f, -0.024f), v(0.004f, 0.10f, -0.020f) }; float R[] = { .0092f, .009f, .0085f, .0078f }; tube(&TVs[NVs], P, R, 4, 10); TVt[NVs++] = 0.42f; }
  for (int s = -1; s <= 1; s += 2) { V P[] = { v(0.004f, 0.10f, -0.020f), v(0.022f * s, 0.070f, -0.014f), v(0.052f * s, 0.030f, 0.008f), v(0.072f * s, -0.01f, 0.026f), v(0.085f * s, -0.05f, 0.026f) }; float R[] = { .0066f, .0056f, .005f, .0047f, .0044f }; tube(&TVs[NVs], P, R, 5, 8); TVt[NVs++] = 0.42f; V Q[] = { v(-0.016f, 0.095f, -0.024f), v(0.022f * s - 0.012f, 0.062f, -0.020f), v(0.050f * s - 0.006f, 0.024f, 0.002f), v(0.066f * s, -0.014f, 0.020f), v(0.077f * s, -0.05f, 0.020f) }; float R2[] = { .007f, .006f, .0054f, .005f, .0046f }; tube(&TVs[NVs], Q, R2, 5, 8); TVt[NVs++] = 0.62f; }
  { V P[] = { v(-0.012f, 0.375f, 0.016f), v(-0.014f, 0.33f, -0.004f), v(-0.017f, 0.24f, -0.024f), v(-0.016f, 0.095f, -0.024f) }; float R[] = { .010f, .010f, .0095f, .008f }; tube(&TVs[NVs], P, R, 4, 10); TVt[NVs++] = 0.62f; }
  { V P[] = { v(0, 0.60f, 0.012f), v(0, 0.52f, 0.004f), v(0, 0.45f, -0.012f), v(0.0f, 0.43f, -0.014f) }; float R[] = { .0098f, .0095f, .0092f, .009f }; tube(&TVs[NVs], P, R, 4, 12); TVt[NVs++] = 0.8f; } // windpipe
  for (int s = -1; s <= 1; s += 2) { V P[] = { v(0, 0.43f, -0.014f), v(0.026f * s, 0.41f, -0.014f), v(0.05f * s, 0.392f, -0.010f) }; float R[] = { .0075f, .006f, .005f }; tube(&TVs[NVs], P, R, 3, 8); TVt[NVs++] = 0.8f; } }
static float vessels(V p) { float d = 9; TINT = 0.42f; for (int i = 0; i < NVs; i++) { float e = dtube(p, &TVs[i], 0); if (TVt[i] > 0.7f) e += 0.0008f * sinf(p.y * 2 * PI / 0.0062f); if (e < d) { d = e; TINT = TVt[i]; } } return d; }
// the outside: a soft mannequin trunk that the thin limbs join (y up from the hip, arms and legs are drawn as tubes)
static float trunk(V p0) { V p = v(fabsf(p0.x), p0.y, p0.z); TINT = 0; float d = ell(p, v(0, 0.385f, 0.0f), v(0.158f, 0.175f, 0.108f)); d = smin(d, ell(p, v(0, 0.12f, 0.004f), v(0.128f, 0.20f, 0.094f)), 0.10f); d = smin(d, ell(p, v(0.03f, 0.0f, 0.0f), v(0.105f, 0.095f, 0.092f)), 0.09f); d = smin(d, cap(p, v(0.0f, 0.505f, -0.004f), v(0.150f, 0.500f, -0.004f), 0.056f, 0.044f), 0.05f); d = smin(d, cap(p, v(0, 0.50f, 0), v(0, 0.64f, 0.006f), 0.052f, 0.043f), 0.05f); return d; }

// ---- turning a shape into a mesh -------------------------------------------------------------------
typedef float (*Sdf)(V);
static V grad(Sdf f, V p, float e) { return nrm(v(f(v(p.x + e, p.y, p.z)) - f(v(p.x - e, p.y, p.z)), f(v(p.x, p.y + e, p.z)) - f(v(p.x, p.y - e, p.z)), f(v(p.x, p.y, p.z + e)) - f(v(p.x, p.y, p.z - e)))); }
static void mesh(const char *dir, const char *name, Sdf f, V lo, V hi, float h, float aoR) {
  int nx = (int)ceilf((hi.x - lo.x) / h) + 1, ny = (int)ceilf((hi.y - lo.y) / h) + 1, nz = (int)ceilf((hi.z - lo.z) / h) + 1; size_t N = (size_t)nx * ny * nz;
  float *g = malloc(N * 4); int *id = malloc(N * 4);
#define I(x, y, z) ((size_t)(z) * ny * nx + (size_t)(y) * nx + (x))
  #pragma omp parallel for
  for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) g[I(x, y, z)] = f(v(lo.x + x * h, lo.y + y * h, lo.z + z * h));
  int nv = 0, ni = 0, cv = 1 << 20, ci = 1 << 22; float *P = malloc(cv * 32); int *T = malloc(ci * 4); memset(id, 255, N * 4);
  for (int z = 0; z < nz - 1; z++) for (int y = 0; y < ny - 1; y++) for (int x = 0; x < nx - 1; x++) { // one point in every cell the surface passes through
    float c[8]; int m = 0; for (int i = 0; i < 8; i++) { c[i] = g[I(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2))]; if (c[i] < 0) m |= 1 << i; } if (m == 0 || m == 255) continue;
    V s = v(0, 0, 0); int n = 0; for (int i = 0; i < 8; i++) for (int a = 0; a < 3; a++) { int j = i | 1 << a; if (j == i || (c[i] < 0) == (c[j] < 0)) continue; float t = c[i] / (c[i] - c[j]); V q = v(i & 1, i >> 1 & 1, i >> 2); if (a == 0) q.x += t; else if (a == 1) q.y += t; else q.z += t; s = add(s, q); n++; }
    s = mul(s, 1.f / n); V p = v(lo.x + (x + s.x) * h, lo.y + (y + s.y) * h, lo.z + (z + s.z) * h);
    for (int k = 0; k < 3; k++) { float d = f(p); V gr = grad(f, p, h * 0.3f); d = cl(d, -h * 0.4f, h * 0.4f); p = sub(p, mul(gr, d * 0.8f)); }
    if (nv >= cv) { cv *= 2; P = realloc(P, cv * 32); } float *o = P + nv * 8; o[0] = p.x; o[1] = p.y; o[2] = p.z; id[I(x, y, z)] = nv++; }
  for (int z = 1; z < nz - 1; z++) for (int y = 1; y < ny - 1; y++) for (int x = 1; x < nx - 1; x++) { float a = g[I(x, y, z)]; for (int ax = 0; ax < 3; ax++) { float b = g[I(x + (ax == 0), y + (ax == 1), z + (ax == 2))]; if ((a < 0) == (b < 0)) continue; int q[4]; if (ax == 0) { q[0] = id[I(x, y - 1, z - 1)]; q[1] = id[I(x, y, z - 1)]; q[2] = id[I(x, y, z)]; q[3] = id[I(x, y - 1, z)]; } else if (ax == 1) { q[0] = id[I(x - 1, y, z - 1)]; q[1] = id[I(x - 1, y, z)]; q[2] = id[I(x, y, z)]; q[3] = id[I(x, y, z - 1)]; } else { q[0] = id[I(x - 1, y - 1, z)]; q[1] = id[I(x, y - 1, z)]; q[2] = id[I(x, y, z)]; q[3] = id[I(x - 1, y, z)]; } if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) continue; if (ni + 6 > ci) { ci *= 2; T = realloc(T, ci * 4); } if (a < 0) { T[ni++] = q[0]; T[ni++] = q[1]; T[ni++] = q[2]; T[ni++] = q[0]; T[ni++] = q[2]; T[ni++] = q[3]; } else { T[ni++] = q[0]; T[ni++] = q[2]; T[ni++] = q[1]; T[ni++] = q[0]; T[ni++] = q[3]; T[ni++] = q[2]; } } }
  for (int i = 0; i < nv; i++) { float *o = P + i * 8; V p = v(o[0], o[1], o[2]), n = grad(f, p, h * 0.6f); f(p); float tn = TINT; o[3] = n.x; o[4] = n.y; o[5] = n.z; o[7] = tn;
    float oc = 0; int K = 40; for (int k = 0; k < K; k++) { float zz = 1 - (k + 0.5f) / K, a = k * 2.39996f, r = sqrtf(1 - zz * zz); V t = fabsf(n.y) < 0.9f ? nrm(v(n.z, 0, -n.x)) : v(1, 0, 0), b = v(n.y * t.z - n.z * t.y, n.z * t.x - n.x * t.z, n.x * t.y - n.y * t.x); V d = add(add(mul(t, cosf(a) * r), mul(b, sinf(a) * r)), mul(n, zz)); float s = aoR * 0.06f, vis = 1; for (int j = 0; j < 14 && s < aoR; j++) { float e = f(add(p, mul(d, s))); if (e < 0.0002f) { vis = mn(1, s / aoR); vis *= vis; break; } s += mx(e, aoR * 0.04f); } oc += vis * 1; }
    o[6] = oc / K; }
  char fn[256]; snprintf(fn, 256, "%s/%s.bin", dir, name); FILE *F = fopen(fn, "wb"); fwrite(&nv, 4, 1, F); fwrite(&ni, 4, 1, F); fwrite(P, 32, nv, F); fwrite(T, 4, ni, F); fclose(F); printf("%-9s %7d points %7d triangles\n", name, nv, ni / 3); free(g); free(id); free(P); free(T);
}
int main(int c, char **a) { const char *d = c > 1 ? a[1] : "."; const char *only = c > 2 ? a[2] : 0; wavesInit(); ribInit(); jawInit(); girdleInit(); heartInit(); stInit(); gutInit(); vesInit();
#define M(n, f, x0, y0, z0, x1, y1, z1, h, ao) if (!only || strstr(only, n)) mesh(d, n, f, v(x0, y0, z0), v(x1, y1, z1), h, ao)
  M("skull", skull, -.105, -.09, -.155, .105, .145, .125, .0014, .03); M("jaw", jaw, -.085, -.13, -.03, .085, -.005, .11, .0013, .025); M("brain", brain, -.095, -.095, -.14, .095, .135, .09, .0013, .016);
  M("ribs", ribs, -.17, .16, -.075, .17, .56, .11, .0014, .05); M("girdle", girdle, -.19, .32, -.12, .19, .55, .085, .0015, .04); M("vert", vert, -.045, -.022, -.07, .045, .025, .03, .0009, .02); M("pelvis", pelvis, -.135, -.09, -.10, .135, .14, .075, .0015, .04); M("bone", bone, -.12, -.05, -.12, .12, 1.05, .12, .008, .1);
  M("heart", heart, -.07, -.09, -.09, .07, .145, .06, .0011, .025); M("lungL", lungL, -.07, -.14, -.085, .07, .14, .085, .0018, .04); M("lungR", lungR, -.07, -.14, -.085, .07, .14, .085, .0018, .04); M("liver", liver, -.12, -.08, -.08, .13, .075, .085, .0018, .04);
  M("stomach", stomach, -.08, -.07, -.06, .065, .085, .055, .0015, .03); M("kidney", kidney, -.04, -.045, -.03, .03, .045, .03, .0012, .02); M("gut", gut, -.11, -.115, -.05, .11, .11, .06, .0014, .025); M("vessels", vessels, -.1, -.065, -.05, .1, .615, .045, .0016, .03); M("trunk", trunk, -.23, -.13, -.14, .23, .7, .14, .006, .12);
  float w[NW * 4]; (void)w; return 0; }
