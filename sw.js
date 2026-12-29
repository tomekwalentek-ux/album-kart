// Praca bez internetu: powłoka aplikacji i katalog w pamięci telefonu, obrazy kart w miarę oglądania.
const WERSJA = 'ac0cb03ec6';
// Duże pliki skanera (ok. 9,5 MB) mają osobną pamięć i osobny numer, żeby nowa wersja strony nie pobierała ich od nowa.
const CZYTNIK = 'czytnik-d0b1248d57';
const POWLOKA = 'powloka-' + WERSJA, OBRAZY = 'obrazy-1', LIMIT = 4000;
const DUZE = ["skaner/ort.wasm.min.mjs", "skaner/ort-wasm-simd-threaded.mjs", "skaner/ort-wasm-simd-threaded.wasm.gz", "skaner/czytnik.onnx.gz", "skaner/wykrywacz.onnx.gz"];
const PLIKI = ["./", "styl.css", "wyglad.js", "app.js", "folia.js", "magazyn.js", "ceny.js", "skaner.js", "sklepy.js", "katalog.js", "oferty.js", "partnerzy.js", "partnerzy.json", "karty.json", "slowniki.json", "manifest.webmanifest", "zasady.html", "prywatnosc.html", "ikony/ikona-192.png", "skaner/pracownik.js", "skaner/decyzja.js", "skaner/odcisk.wasm", "skaner/odciski.bin", "skaner/znaki.json", "czcionki/cabin-condensed-latin-600-normal.woff2", "czcionki/cabin-condensed-latin-700-normal.woff2", "czcionki/cabin-condensed-latin-ext-600-normal.woff2", "czcionki/cabin-condensed-latin-ext-700-normal.woff2", "czcionki/cabin-latin-400-normal.woff2", "czcionki/cabin-latin-600-normal.woff2", "czcionki/cabin-latin-ext-400-normal.woff2", "czcionki/cabin-latin-ext-600-normal.woff2"];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(POWLOKA);
  await c.addAll(PLIKI.map(u => new Request(u, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('powloka-') && k !== POWLOKA || k.startsWith('czytnik-') && k !== CZYTNIK) await caches.delete(k);
  await self.clients.claim();
})()));

const OBRAZKI = ['assets.tcgdex.net', 'tcgplayer-cdn.tcgplayer.com'], bezCors = new Set();
let licznik = 0;
async function obraz(req) {
  const c = await caches.open(OBRAZY), jest = await c.match(req.url), h = new URL(req.url).hostname;
  if (jest) return jest;
  if (!bezCors.has(h)) try {
    const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
    if (r.ok) {
      c.put(req.url, r.clone()).catch(() => { });
      if (++licznik % 200 === 0) { const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - LIMIT))) await c.delete(x); }
    }
    return r;
  } catch { if (self.navigator.onLine) bezCors.add(h); }
  return fetch(req);
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (OBRAZKI.includes(u.hostname)) return e.respondWith(obraz(e.request));
  if (u.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const duzy = DUZE.some(x => u.pathname.endsWith('/' + x)), c = await caches.open(duzy ? CZYTNIK : POWLOKA), strona = e.request.mode === 'navigate' && /\/(index\.html)?$/.test(u.pathname);
    const jest = await c.match(strona ? './' : e.request, { ignoreSearch: true });
    if (jest) return jest;
    const r = await fetch(e.request);
    if (r.ok && (duzy || u.pathname.includes('/lib/'))) c.put(e.request, r.clone()).catch(() => { });
    return r;
  })());
});
