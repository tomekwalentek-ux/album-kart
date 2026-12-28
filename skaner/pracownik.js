// Rozpoznawanie karty poza głównym wątkiem: najpierw po obrazie (odcisk.wasm), potem odczyt numeru z dołu karty (PP-OCRv4).
// Zdjęcia nie opuszczają telefonu i nigdzie się nie zapisują.
import * as ort from './ort.wasm.min.mjs';

const PROP = 88 / 63;
let W = null, N = 0, braki = [], czytnik = null, wykrywacz = null, znaki = null, ladowanie = null;

const plik = u => new URL(u, import.meta.url).href;
async function pobierz(u, postep, gz) {
  const r = await fetch(plik(u));
  if (!r.ok) throw new Error('Nie pobrano ' + u);
  let s = r.body;
  if (postep) s = s.pipeThrough(new TransformStream({ transform(c, k) { postep(c.length); k.enqueue(c); } }));
  const b = await new Response(s).arrayBuffer(), g = new Uint8Array(b, 0, 2);
  // serwer może rozpakować plik po drodze, dlatego patrzę na jego początek
  return gz && g[0] === 0x1f && g[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}

// ---- etap 1: po obrazie ----
async function start() {
  const [m, b] = await Promise.all([pobierz('odcisk.wasm'), pobierz('odciski.bin')]);
  W = (await WebAssembly.instantiate(m)).instance.exports;
  W.start();
  const t = new Int32Array(b);
  N = t.length / 4;
  new Int32Array(W.memory.buffer, W.buforBazy(), t.length).set(t);
  W.ustawBaze(N);
  for (let i = 0; i < N; i++) if (!(t[4 * i] | t[4 * i + 1] | t[4 * i + 2] | t[4 * i + 3])) braki.push(i);
}

const plotno = new OffscreenCanvas(8, 8), pt = plotno.getContext('2d', { willReadFrequently: true });
function piksele(bmp, sx, sy, sw, sh, w, h) {
  if (plotno.width !== w || plotno.height !== h) { plotno.width = w; plotno.height = h; }
  pt.imageSmoothingQuality = 'medium';
  pt.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  return pt.getImageData(0, 0, w, h).data;
}

// ramka = gdzie na zdjęciu ma być karta (tryb na żywo); bez ramki przeszukuję całe zdjęcie
function poObrazie(bmp, ramka, dokladnie) {
  const sk = Math.min(1, ramka ? 150 / ramka.w : 640 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * sk), h = Math.round(bmp.height * sk);
  const px = piksele(bmp, 0, 0, bmp.width, bmp.height, w, h);
  new Uint8Array(W.memory.buffer, W.buforObrazu(), px.length).set(px);
  W.obraz(w, h);
  const wy = () => new Float32Array(W.memory.buffer, W.buforWyniku(), 4096), kand = new Map(), zbierz = ile => {
    const n = W.najlepsze(ile), o = wy();
    for (let i = 0; i < n; i++) { const [k, d, x, y, s, a] = o.slice(6 * i, 6 * i + 6); if (!kand.has(k) || kand.get(k).d > d) kand.set(k, { k, d, x, y, s, a }); }
  };
  const st = Math.PI / 180;
  if (ramka) {
    const rw = ramka.w * sk, cx = (ramka.x + ramka.w / 2) * sk, cy = (ramka.y + ramka.h / 2) * sk;
    W.szukaj(rw * .8, rw * 1.1, 1.085, 5 * st, 3, cx - rw * .09, cx + rw * .09, cy - rw * .13, cy + rw * .13, .06, 40);
    zbierz(6);
  } else {
    const s1 = Math.min(w, h / PROP * 1.05), [krok, ds, nk] = dokladnie ? [.05, 1.08, 7] : [.07, 1.11, 3];
    for (let s = s1; s >= w * .3; s /= ds) {
      const mx = Math.max(0, (w - s) / 2) + s * .02, my = Math.max(0, (h - s * PROP) / 2) + s * .03;
      W.szukaj(s, s, 2, (dokladnie ? 9 : 6) * st, nk, w / 2 - mx, w / 2 + mx, h / 2 - my, h / 2 + my, krok, 38);
      zbierz(12);
    }
  }
  const naj = [...kand.values()].sort((a, b) => a.d - b.d).slice(0, ramka ? 6 : 14).map(c => {
    const m = W.dostroj(c.k, c.x, c.y, c.s, c.a, 400, 56), o = wy().slice(0, 10 + 2 * m);
    return { d: o[0], z: o[1], q: Array.from(o.slice(2, 10), v => v / sk), lista: Array.from({ length: m }, (_, i) => [o[10 + 2 * i], o[11 + 2 * i]]) };
  }).sort((a, b) => a.d - b.d || b.z - a.z);
  return naj[0] || null;
}

// ---- etap 2: tekst z karty ----
function wczytajCzytnik() {
  return ladowanie ??= (async () => {
    let n = 0;
    const calosc = 9.6e6, p = d => { n += d; postMessage({ co: 'postep', ile: Math.min(1, n / calosc) }); };
    const [w, r, d, z] = await Promise.all([pobierz('ort-wasm-simd-threaded.wasm.gz', p, true), pobierz('czytnik.onnx.gz', p, true), pobierz('wykrywacz.onnx.gz', p, true), fetch(plik('znaki.json')).then(x => x.json())]);
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = w;
    ort.env.wasm.wasmPaths = { mjs: plik('ort-wasm-simd-threaded.mjs') };
    const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    czytnik = await ort.InferenceSession.create(r, o);
    wykrywacz = await ort.InferenceSession.create(d, o);
    znaki = z;
    postMessage({ co: 'czytnik' });
  })().catch(e => { ladowanie = null; throw e; });
}

function homografia([x0, y0, x1, y1, x2, y2, x3, y3]) {
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, a = x1 - x2, b = x3 - x2, c = y1 - y2, d = y3 - y2, e = a * d - b * c, G = (sx * d - b * sy) / e, H = (a * sy - sx * c) / e;
  return [x1 - x0 + G * x1, x3 - x0 + H * x3, x0, y1 - y0 + G * y1, y3 - y0 + H * y3, y0, G, H];
}

// Wyprostowany pas karty od v0 do v1 (ułamek wysokości), jako RGB 0..255
function pas(bmp, q, v0, v1, szer) {
  const H = homografia(q), P = (u, v) => { const z = H[6] * u + H[7] * v + 1; return [(H[0] * u + H[1] * v + H[2]) / z, (H[3] * u + H[4] * v + H[5]) / z]; };
  const r = [P(0, v0), P(1, v0), P(1, v1), P(0, v1)], xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2), x1 = Math.min(bmp.width, Math.ceil(Math.max(...xs)) + 2), y1 = Math.min(bmp.height, Math.ceil(Math.max(...ys)) + 2);
  if (x1 - x0 < 20 || y1 - y0 < 8) return null;
  const sk = Math.min(1, szer * 1.15 / (x1 - x0)), sw = Math.max(8, Math.round((x1 - x0) * sk)), sh = Math.max(8, Math.round((y1 - y0) * sk));
  const t = piksele(bmp, x0, y0, x1 - x0, y1 - y0, sw, sh), w = szer, h = Math.max(16, Math.round(szer * PROP * (v1 - v0))), o = new Float32Array(w * h * 3), kx = sw / (x1 - x0), ky = sh / (y1 - y0);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const [X, Y] = P((i + .5) / w, v0 + (j + .5) / h * (v1 - v0));
    const x = Math.max(0, Math.min(sw - 1.001, (X - x0) * kx - .5)), y = Math.max(0, Math.min(sh - 1.001, (Y - y0) * ky - .5)), a = x | 0, b = y | 0, p = x - a, r = y - b, m = 4 * (b * sw + a), k = 3 * (j * w + i);
    for (let c = 0; c < 3; c++) o[k + c] = (t[m + c] * (1 - p) + t[m + 4 + c] * p) * (1 - r) + (t[m + 4 * sw + c] * (1 - p) + t[m + 4 * sw + 4 + c] * p) * r;
  }
  return { o, w, h };
}

// Próbkowanie prostokąta z obrazu RGB do tensora BGR (tak uczono oba modele)
function tensor({ o, w, h }, x0, y0, x1, y1, W2, H2, sred, odch) {
  const t = new Float32Array(3 * W2 * H2), kx = (x1 - x0) / W2, ky = (y1 - y0) / H2;
  for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
    const x = Math.max(0, Math.min(w - 1.001, x0 + (i + .5) * kx - .5)), y = Math.max(0, Math.min(h - 1.001, y0 + (j + .5) * ky - .5)), a = x | 0, b = y | 0, p = x - a, r = y - b, m = 3 * (b * w + a), n = j * W2 + i;
    for (let c = 0; c < 3; c++) { const v = (o[m + c] * (1 - p) + o[m + 3 + c] * p) * (1 - r) + (o[m + 3 * w + c] * (1 - p) + o[m + 3 * w + 3 + c] * p) * r, k = 2 - c; t[k * W2 * H2 + n] = (v / 255 - sred[k]) / odch[k]; }
  }
  return new ort.Tensor('float32', t, [1, 3, H2, W2]);
}

async function linie(ob) {
  const W2 = Math.max(64, Math.round(ob.w / 32) * 32), H2 = Math.max(64, Math.round(ob.h / 32) * 32);
  const r = await wykrywacz.run({ [wykrywacz.inputNames[0]]: tensor(ob, 0, 0, ob.w, ob.h, W2, H2, [.485, .456, .406], [.229, .224, .225]) }), p = r[wykrywacz.outputNames[0]].data;
  const zn = new Uint8Array(W2 * H2), st = new Int32Array(W2 * H2), o = [];
  for (let i = 0; i < p.length; i++) if (p[i] > .3 && !zn[i]) {
    let n = 1, x0 = W2, x1 = 0, y0 = H2, y1 = 0, s = 0, a = 0; st[0] = i; zn[i] = 1;
    while (n) {
      const k = st[--n], x = k % W2, y = k / W2 | 0; s += p[k]; a++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy, l = Y * W2 + X; if (X >= 0 && Y >= 0 && X < W2 && Y < H2 && !zn[l] && p[l] > .3) { zn[l] = 1; st[n++] = l; } }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1; if (bw < 5 || bh < 4 || s / a < .5) continue;
    const m = a * 1.7 / (2 * (bw + bh)), kx = ob.w / W2, ky = ob.h / H2;
    o.push([Math.max(0, (x0 - m) * kx), Math.max(0, (y0 - m) * ky), Math.min(ob.w, (x1 + 1 + m) * kx), Math.min(ob.h, (y1 + 1 + m) * ky)]);
  }
  return o;
}

async function przeczytaj(ob, [x0, y0, x1, y1]) {
  const w = Math.max(48, Math.min(720, Math.round(48 * (x1 - x0) / (y1 - y0))));
  const r = await czytnik.run({ [czytnik.inputNames[0]]: tensor(ob, x0, y0, x1, y1, w, 48, [.5, .5, .5], [.5, .5, .5]) }), t = r[czytnik.outputNames[0]], K = t.dims[2], T = t.dims[1], d = t.data;
  let s = '', c = 0, n = 0, pop = 0;
  for (let i = 0; i < T; i++) { let m = 0; for (let k = 1; k < K; k++) if (d[i * K + k] > d[i * K + m]) m = k; if (m && m !== pop) { s += znaki[m]; c += d[i * K + m]; n++; } pop = m; }
  return { t: s, p: n ? c / n : 0 };
}

// Mały, wyprostowany wycinek ze zdjęcia, do porównania z obrazem z bazy. Zostaje tylko na ekranie.
async function wycinek(bmp, q) {
  const p = pas(bmp, q, 0, 1, 260);
  if (!p) return null;
  const d = new ImageData(p.w, p.h);
  for (let i = 0; i < p.w * p.h; i++) { d.data[4 * i] = p.o[3 * i]; d.data[4 * i + 1] = p.o[3 * i + 1]; d.data[4 * i + 2] = p.o[3 * i + 2]; d.data[4 * i + 3] = 255; }
  return createImageBitmap(d);
}

const V0 = .885, V1 = 1.035; // pas z numerem, z zapasem na niedokładne rogi
const NUMER = /\d\s*[/|]\s*[A-Z]{0,3}\d|(SWSH|SM|XY|BW|HGSS|DP|SVP|MEP)\D{0,4}\d/;
// Dół karty: najpierw krótkie napisy, bo numer jest krótki; po znalezieniu numeru dalej nie czytam.
async function dolKarty(bmp, q) {
  await wczytajCzytnik();
  const szer = Math.round(Math.min(1500, Math.max(960, Math.hypot(q[2] - q[0], q[3] - q[1]))) / 32) * 32, ob = pas(bmp, q, V0, V1, szer);
  if (!ob) return [];
  const B = (await linie(ob)).map(b => ({ b, r: (b[2] - b[0]) / (b[3] - b[1]) })).sort((a, b) => (a.r > 11) - (b.r > 11) || a.b[0] - b.b[0]), o = [];
  for (const { b } of B.slice(0, 14)) { const x = await przeczytaj(ob, b); if (x.t) o.push({ ...x, x: b[0] / ob.w, y: V0 + b[1] / ob.h * (V1 - V0) }); if (x.p > .8 && NUMER.test(x.t)) { const l = o.at(-1); if (o.some(a => a !== l && a.x < l.x && a.x > l.x - .3)) break; } }
  return o;
}
// Cała karta, gdy obraz niczego nie wskazał: nazwa z góry i numer z dołu.
async function calaKarta(bmp, q) {
  await wczytajCzytnik();
  const o = await dolKarty(bmp, q), ob = pas(bmp, q, 0, .16, 960);
  if (ob) for (const b of (await linie(ob)).slice(0, 10)) { const x = await przeczytaj(ob, b); if (x.t && x.p > .5) o.push({ ...x, x: b[0] / ob.w, y: b[1] / ob.h * .16, w: (b[3] - b[1]) / ob.h }); }
  return o;
}

// Całe zdjęcie, gdy odblask zmylił szukanie po obrazie i nie wiadomo, gdzie leży karta: nazwa i numer, gdziekolwiek są.
async function caleZdjecie(bmp) {
  await wczytajCzytnik();
  const sk = Math.min(1, 1536 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * sk), h = Math.round(bmp.height * sk), p = piksele(bmp, 0, 0, bmp.width, bmp.height, w, h), ob = { o: new Float32Array(w * h * 3), w, h }, o = [];
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) ob.o[3 * i + c] = p[4 * i + c];
  const B = (await linie(ob)).map(b => ({ b, r: (b[2] - b[0]) / (b[3] - b[1]) })).filter(x => x.r > 1.2 && x.r < 9).slice(0, 26);
  for (const { b } of B) { const x = await przeczytaj(ob, b); if (x.t && x.p > .6) o.push({ ...x, x: b[0] / w, y: b[1] / h, w: (b[3] - b[1]) / h, pole: true }); }
  return o;
}

const gotowe = start();
gotowe.then(() => postMessage({ co: 'gotowy', braki }), e => postMessage({ co: 'blad', tekst: String(e.message || e) }));

onmessage = async ({ data: m }) => {
  if (m.co === 'czytnik') return wczytajCzytnik().catch(e => postMessage({ co: 'bladCzytnika', tekst: String(e.message || e) }));
  if (m.co !== 'karta') return;
  const { bmp, ramka, id } = m;
  try {
    await gotowe;
    const t = performance.now(), dobry = x => x && (x.d <= 20 || x.z >= 82);
    const n = poObrazie(bmp, ramka, m.dokladnie);
    const t1 = performance.now(), pewny = dobry(n);
    postMessage({ co: 'obraz', id, trafienie: pewny ? n : null, slabe: n, ms: t1 - t });
    if (!pewny && !m.czytaj) return;
    const q = pewny ? n.q : ramka ? [ramka.x, ramka.y, ramka.x + ramka.w, ramka.y, ramka.x + ramka.w, ramka.y + ramka.h, ramka.x, ramka.y + ramka.h] : n?.q || [0, 0, bmp.width, 0, bmp.width, bmp.height, 0, bmp.height];
    let l = [], b = '';
    const skan = n ? await wycinek(bmp, n.q).catch(() => null) : null, wyslij = o => postMessage({ co: 'tekst', id, trafienie: pewny ? n : null, skan, ...o }, skan ? [skan] : []);
    // na żywo nie czekam na pobranie czytnika: na razie wystarczy sam obraz
    if (!czytnik && !m.czekaj) return wyslij({ linie: [], bezCzytnika: true, ms: 0 });
    try {
      l = pewny ? await dolKarty(bmp, q) : await calaKarta(bmp, q);
      if (m.dokladnie && !(n?.d <= 14) && !l.some(x => NUMER.test(x.t))) l = [...l, ...await caleZdjecie(bmp)];
    } catch (e) { b = String(e.message || e); }
    wyslij({ linie: l, blad: b, ms: performance.now() - t1 });
  } catch (e) { postMessage({ co: 'tekst', id, trafienie: null, linie: [], blad: String(e.message || e) }); }
  finally { bmp.close?.(); }
};
