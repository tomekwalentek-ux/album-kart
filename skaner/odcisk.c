// Szukanie karty na zdjęciu po obrazie. Odcisk to 2 x 64 bity (pHash całej karty i samej ilustracji),
// zgodny z odciskami projektu Bindtopia (licencja MIT).
// Kompilacja: clang --target=wasm32 -O3 -msimd128 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export-dynamic -Wl,-z,stack-size=65536 -o odcisk.wasm odcisk.c
#include <wasm_simd128.h>
#define EKS __attribute__((visibility("default")))
#define N 32
#define K 8
#define MAKSPIKSELI (960 * 960)
#define MAKSKART 60000
#define PROP (88.f / 63.f)
typedef float f32;
typedef int i32;
typedef unsigned char u8;

static u8 rgba[MAKSPIKSELI * 4];
static f32 pam[MAKSPIKSELI * 3 / 2];
static struct { f32 *p; int w, h; } poz[12];
static int ilePoz, ileKart;
static i32 baza[MAKSKART * 4] __attribute__((aligned(16)));
static f32 KOS[K][N] __attribute__((aligned(16))), g[N * N] __attribute__((aligned(16))), rz[K][N] __attribute__((aligned(16))), wsp[64];
static u8 najD[MAKSKART];
static f32 najP[MAKSKART][4];
static f32 wy[4096];

void *memset(void *d, int c, unsigned long n) { u8 *p = d; while (n--) *p++ = c; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { u8 *p = d; const u8 *q = s; while (n--) *p++ = *q++; return d; }

EKS void *buforObrazu(void) { return rgba; }
EKS void *buforBazy(void) { return baza; }
EKS void *buforWyniku(void) { return wy; }
EKS void ustawBaze(int n) { ileKart = n; }

static f32 kosinus(f32 x) { // wystarcza dla kątów do kilkunastu stopni i dla tabeli DCT po sprowadzeniu
  const f32 PI = 3.14159265358979f;
  while (x > PI) x -= 2 * PI;
  while (x < -PI) x += 2 * PI;
  int z = 1;
  if (x < 0) x = -x;
  if (x > PI / 2) { x = PI - x; z = -1; }
  f32 y = x * x;
  return z * (1 - y / 2 * (1 - y / 12 * (1 - y / 30 * (1 - y / 56 * (1 - y / 90)))));
}
static f32 sinus(f32 x) { return kosinus(x - 1.57079632679f); }

EKS void start(void) {
  for (int u = 0; u < K; u++) for (int x = 0; x < N; x++) KOS[u][x] = kosinus((2 * x + 1) * u * 3.14159265358979f / (2 * N));
}

// Piramida jasności: kolejne poziomy dwa razy mniejsze, więc próbka jest średnią z obszaru.
EKS void obraz(int w, int h) {
  f32 *p = pam;
  poz[0].p = p; poz[0].w = w; poz[0].h = h;
  for (int i = 0; i < w * h; i++) p[i] = rgba[4 * i] * .299f + rgba[4 * i + 1] * .587f + rgba[4 * i + 2] * .114f;
  ilePoz = 1;
  while (ilePoz < 12 && w > 40 && h > 40) {
    f32 *a = p; int W = w; p += w * h; w >>= 1; h >>= 1;
    for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { int i = 2 * y * W + 2 * x; p[y * w + x] = (a[i] + a[i + 1] + a[i + W] + a[i + W + 1]) * .25f; }
    poz[ilePoz].p = p; poz[ilePoz].w = w; poz[ilePoz].h = h; ilePoz++;
  }
}

typedef struct { f32 a, b, c, d, e, f, g, h; } Hom;
static Hom homografia(const f32 *q) {
  f32 x0 = q[0], y0 = q[1], x1 = q[2], y1 = q[3], x2 = q[4], y2 = q[5], x3 = q[6], y3 = q[7];
  f32 sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, d = dx1 * dy2 - dx2 * dy1;
  f32 G = (sx * dy2 - dx2 * sy) / d, H = (dx1 * sy - sx * dy1) / d;
  return (Hom){ x1 - x0 + G * x1, x3 - x0 + H * x3, x0, y1 - y0 + G * y1, y3 - y0 + H * y3, y0, G, H };
}
// parametry okna: środek, szerokość, obrót, proporcja, dwie zbieżności
static void rogi(const f32 *p, f32 *o) {
  f32 w = p[2] / 2, h = p[2] * PROP * p[4] / 2, c = kosinus(p[3]), s = sinus(p[3]);
  static const f32 Z[4][2] = { { -1, -1 }, { 1, -1 }, { 1, 1 }, { -1, 1 } };
  for (int i = 0; i < 4; i++) { f32 x = Z[i][0], y = Z[i][1], X = x * w * (1 + p[5] * y), Y = y * h * (1 + p[6] * x); o[2 * i] = p[0] + X * c - Y * s; o[2 * i + 1] = p[1] + X * s + Y * c; }
}

// Średnia jasność w siatce 32 x 32; n = próbek na bok komórki
static void siatka(const Hom *H, int k, int n, f32 rx, f32 ry, f32 rw, f32 rh) {
  const f32 *t = poz[k].p; int w = poz[k].w; f32 wm = w - 1.001f, hm = poz[k].h - 1.001f, sk = 1.f / (1 << k);
  int S = N * n;
  memset(g, 0, sizeof g);
  for (int j = 0; j < S; j++) {
    f32 v = ry + (j + .5f) / S * rh, *R = g + (j / n) * N;
    f32 X0 = H->b * v + H->c, Y0 = H->e * v + H->f, Z0 = H->h * v + 1;
    for (int i = 0; i < S; i++) {
      f32 u = rx + (i + .5f) / S * rw, z = sk / (H->g * u + Z0), x = (H->a * u + X0) * z - .5f, y = (H->d * u + Y0) * z - .5f;
      x = x < 0 ? 0 : x > wm ? wm : x; y = y < 0 ? 0 : y > hm ? hm : y;
      int X = x, Y = y; f32 p = x - X, q = y - Y; const f32 *m = t + Y * w + X;
      R[i / n] += (m[0] * (1 - p) + m[1] * p) * (1 - q) + (m[w] * (1 - p) + m[w + 1] * p) * q;
    }
  }
}
static f32 dct(void) { // zwraca medianę współczynników bez pierwszego
  for (int j = 0; j < N; j++) for (int u = 0; u < K; u++) {
    v128_t s = wasm_f32x4_splat(0);
    for (int i = 0; i < N; i += 4) s = wasm_f32x4_add(s, wasm_f32x4_mul(wasm_v128_load(g + j * N + i), wasm_v128_load(KOS[u] + i)));
    rz[u][j] = wasm_f32x4_extract_lane(s, 0) + wasm_f32x4_extract_lane(s, 1) + wasm_f32x4_extract_lane(s, 2) + wasm_f32x4_extract_lane(s, 3);
  }
  for (int v = 0; v < K; v++) for (int u = 0; u < K; u++) {
    v128_t s = wasm_f32x4_splat(0);
    for (int j = 0; j < N; j += 4) s = wasm_f32x4_add(s, wasm_f32x4_mul(wasm_v128_load(rz[u] + j), wasm_v128_load(KOS[v] + j)));
    wsp[v * K + u] = wasm_f32x4_extract_lane(s, 0) + wasm_f32x4_extract_lane(s, 1) + wasm_f32x4_extract_lane(s, 2) + wasm_f32x4_extract_lane(s, 3);
  }
  f32 a[63];
  for (int i = 0; i < 63; i++) a[i] = wsp[i + 1];
  int l = 0, r = 62;
  while (l < r) { f32 x = a[31]; int i = l, j = r; do { while (a[i] < x) i++; while (x < a[j]) j--; if (i <= j) { f32 t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } } while (i <= j); if (j < 31) l = i; if (31 < i) r = j; }
  return a[31];
}
static void bity(f32 m, i32 *o) {
  unsigned a = 0, b = 0;
  for (int i = 0; i < 32; i++) a |= (unsigned)(wsp[i] > m) << (31 - i);
  for (int i = 32; i < 64; i++) b |= (unsigned)(wsp[i] > m) << (63 - i);
  o[0] = a; o[1] = b;
}
static int poziom(f32 szer, f32 cel) { int k = 0; while (k + 1 < ilePoz && szer > cel * 1.42f) { szer /= 2; k++; } return k; }
static void odcisk(const f32 *q, int n, i32 *o) {
  Hom H = homografia(q); f32 dx = q[2] - q[0], dy = q[3] - q[1]; int k = poziom(__builtin_sqrtf(dx * dx + dy * dy), 36.f * n);
  siatka(&H, k, n, 0, 0, 1, 1); bity(dct(), o);
  siatka(&H, k, n, .08f, .1f, .84f, .42f); bity(dct(), o + 2);
}
static inline int odl(v128_t f, int i) {
  v128_t p = wasm_i8x16_popcnt(wasm_v128_xor(f, wasm_v128_load(baza + 4 * i)));
  v128_t s = wasm_u32x4_extadd_pairwise_u16x8(wasm_u16x8_extadd_pairwise_u8x16(p));
  s = wasm_i32x4_add(s, wasm_i32x4_shuffle(s, s, 2, 3, 0, 1));
  return wasm_i32x4_extract_lane(s, 0) + wasm_i32x4_extract_lane(s, 1);
}

// Miękka zgodność z wzorcem: ciągła, więc nadaje się do dostrajania rogów. 128 = idealnie.
static f32 polowka(const i32 *t) {
  f32 m = dct(), s = 0, z = 0;
  for (int i = 1; i < 64; i++) { f32 x = wsp[i] - m; s += x < 0 ? -x : x; }
  s = 2 * 63 / (s + 1e-6f);
  for (int i = 0; i < 64; i++) { f32 x = (wsp[i] - m) * s; x = x > 1 ? 1 : x < -1 ? -1 : x; z += (t[i >> 5] >> (31 - (i & 31)) & 1) ? x : -x; }
  return z;
}
static f32 zgodnosc(const f32 *p, int karta) {
  f32 q[8]; rogi(p, q); Hom H = homografia(q); int k = poziom(p[2], 72);
  siatka(&H, k, 2, 0, 0, 1, 1); f32 z = polowka(baza + 4 * karta);
  siatka(&H, k, 2, .08f, .1f, .84f, .42f); return z + polowka(baza + 4 * karta + 2);
}

// Siatka okien: szerokości od s1 w dół do s0 (w pikselach), katy w radianach, środek x0..x1, y0..y1, krok w ułamku karty.
EKS int szukaj(f32 s0, f32 s1, f32 ds, f32 kat, int nk, f32 x0, f32 x1, f32 y0, f32 y1, f32 krok, int granica) {
  int n = 0; memset(najD, 255, ileKart);
  for (int r = 0; r < nk; r++) {
    f32 a = nk > 1 ? kat * (2.f * r / (nk - 1) - 1) : 0;
    for (f32 s = s1; s >= s0 * .999f; s /= ds) {
      f32 dx = x1 - x0, dy = y1 - y0; int nx = (int)(dx / (s * krok)) + 1, ny = (int)(dy / (s * PROP * krok)) + 1;
      for (int j = 0; j <= ny; j++) for (int i = 0; i <= nx; i++) {
        f32 p[7] = { x0 + dx * i / nx, y0 + dy * j / ny, s, a, 1, 0, 0 }, q[8]; i32 f[4] __attribute__((aligned(16))); rogi(p, q); odcisk(q, 1, f); n++;
        v128_t F = wasm_v128_load(f); int b = granica, k = -1;
        for (int c = 0; c < ileKart; c++) { int d = odl(F, c); if (d < b) { b = d; k = c; } }
        if (k >= 0 && b < najD[k]) { najD[k] = b; najP[k][0] = p[0]; najP[k][1] = p[1]; najP[k][2] = s; najP[k][3] = a; }
      }
    }
  }
  return n;
}
// Najlepsze karty z siatki: do wy[] po 6 liczb: karta, odległość, x, y, szerokość, kąt
EKS int najlepsze(int ile) {
  int n = 0;
  for (int c = 0; c < ileKart; c++) if (najD[c] < 255 && (n < ile || najD[c] < wy[6 * (n - 1) + 1])) {
    int j = n < ile ? n++ : n - 1;
    while (j && wy[6 * (j - 1) + 1] > najD[c]) { for (int t = 0; t < 6; t++) wy[6 * j + t] = wy[6 * (j - 1) + t]; j--; }
    wy[6 * j] = c; wy[6 * j + 1] = najD[c]; for (int t = 0; t < 4; t++) wy[6 * j + 2 + t] = najP[c][t];
  }
  return n;
}
// Dostrojenie okna do karty. Wynik w wy[]: odległość, zgodność, 8 współrzędnych rogów, potem pary (karta, odległość) najbliższych.
EKS int dostroj(int karta, f32 x, f32 y, f32 s, f32 a, int ile, int maks) {
  f32 p[7] = { x, y, s, a, 1, 0, 0 }, z = zgodnosc(p, karta);
  for (f32 m = 1; m > .2f; m /= 2) for (int t = 0; t < 4; t++) {
    f32 kr[7] = { p[2] * .03f * m, p[2] * .04f * m, p[2] * .04f * m, .05f * m, .03f * m, .03f * m, .03f * m }; int zm = 0;
    for (int i = 0; i < 7; i++) for (int zn = -1; zn < 2; zn += 2) { f32 st = p[i]; p[i] = st + zn * kr[i]; f32 u = zgodnosc(p, karta); if (u > z) { z = u; zm = 1; break; } p[i] = st; }
    if (!zm) break;
  }
  f32 q[8]; i32 f[4] __attribute__((aligned(16))); rogi(p, q); odcisk(q, 2, f); v128_t F = wasm_v128_load(f);
  wy[0] = odl(F, karta); wy[1] = z; for (int i = 0; i < 8; i++) wy[2 + i] = q[i];
  int n = 0; f32 *w = wy + 10;
  for (int c = 0; c < ileKart; c++) { int d = odl(F, c); if (d <= maks && (n < ile || d < w[2 * (n - 1) + 1])) { int j = n < ile ? n++ : n - 1; while (j && w[2 * (j - 1) + 1] > d) { w[2 * j] = w[2 * j - 2]; w[2 * j + 1] = w[2 * j - 1]; j--; } w[2 * j] = c; w[2 * j + 1] = d; } }
  return n;
}
