// Praca bez internetu: powłoka aplikacji i katalog w pamięci telefonu, obrazy kart w miarę oglądania.
importScripts('tlo.js');
const WERSJA = 'd8e6b97ff4';
const ZDNIA = '2027-01-02T15:13Z';
// Duże pliki skanera (ok. 9,5 MB) mają osobną pamięć i osobny numer, żeby nowa wersja strony nie pobierała ich od nowa.
const CZYTNIK = 'czytnik-d0b1248d57';
const POWLOKA = 'powloka-' + WERSJA, OBRAZY = 'obrazy-1', LIMIT = 4000;
const DUZE = ["skaner/ort.wasm.min.mjs", "skaner/ort-wasm-simd-threaded.mjs", "skaner/ort-wasm-simd-threaded.wasm.gz", "skaner/czytnik.onnx.gz", "skaner/wykrywacz.onnx.gz"];
const PLIKI = ["./", "styl.css", "wyglad.js", "app.js", "rodzaj-opis.js", "szukaj.js", "szukaj-okno.js", "folia.js", "boki.js", "historia.js", "staty.js", "grading.js", "rzadkosci.js", "rzadkosci-widok.js", "rzadkosci.json", "ruch.js", "trendy.js", "radar.js", "radar-licz.js", "radar-filtry.js", "radar-wykresy.js", "oplaca.js", "oplaca-widok.js", "wersja.js", "wymiana.js", "wymiana-widok.js", "wymiana-siec.js", "alerty.js", "tlo.js", "magazyn.js", "ceny.js", "skaner.js", "sklepy.js", "katalog.js", "oferty.js", "partnerzy.js", "partnerzy.json", "zdjecia.json", "poprawki.json", "karty.json", "slowniki.json", "manifest.webmanifest", "zasady.html", "prywatnosc.html", "ikony/ikona-192.png", "ikony/znak-96.png", "skaner/pracownik.js", "skaner/decyzja.js", "skaner/odcisk.wasm", "skaner/odciski.bin", "skaner/znaki.json", "czcionki/cabin-condensed-latin-600-normal.woff2", "czcionki/cabin-condensed-latin-700-normal.woff2", "czcionki/cabin-condensed-latin-ext-600-normal.woff2", "czcionki/cabin-condensed-latin-ext-700-normal.woff2", "czcionki/cabin-latin-400-normal.woff2", "czcionki/cabin-latin-600-normal.woff2", "czcionki/cabin-latin-ext-400-normal.woff2", "czcionki/cabin-latin-ext-600-normal.woff2"];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(POWLOKA);
  await c.addAll(PLIKI.map(u => new Request(u, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('message', e => { if (e.data?.co === 'wersja') e.ports[0]?.postMessage({ w: WERSJA, z: ZDNIA }); });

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
    if (r.ok && (duzy || u.pathname.includes('/lib/') || u.pathname.includes('/zdjecia/'))) c.put(e.request, r.clone()).catch(() => { });
    return r;
  })());
});

/* ---------- powiadomienia o cenach ---------- */
// Telefon budzi ten plik najwyżej dwa razy na dobę. Lista życzeń nie opuszcza telefonu: pobieram ceny i porównuję je tutaj.
const magazyn = () => new Promise((ok, no) => { const q = indexedDB.open('album-kart'); q.onupgradeneeded = () => q.transaction.abort(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const wynik = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
async function sprawdzCeny() {
  let b; try { b = await magazyn(); } catch { return []; }
  try {
    const t0 = b.transaction(['zyczenia', 'karty', 'ceny']), [ids, dane, karty, stareId, stare] = await Promise.all([wynik(t0.objectStore('zyczenia').getAllKeys()), wynik(t0.objectStore('zyczenia').getAll()), wynik(t0.objectStore('karty').getAll()), wynik(t0.objectStore('ceny').getAllKeys()), wynik(t0.objectStore('ceny').getAll())]);
    const mam = new Set(karty.filter(r => r.status !== 'sprzedana').map(r => r.karta)), L = dane.map((w, i) => ({ ...w, id: ids[i] })).filter(w => !mam.has(w.karta)), K = L.filter(w => !Alerty.zKlucza(w.karta)).slice(0, 60), C = new Map();
    if (!L.length) return [];
    let kurs = null;
    await Promise.all([K.length < L.length && Oferty.wczytaj({ get() { }, set() { } }, true), K.length && Ceny.kursEuro().then(k => { kurs = k; Ceny.ustawDolara(k); })]);
    const st = new Map(stareId.map((id, i) => [id, stare[i]])), kolej = [...K];
    await Promise.all(Array.from({ length: 4 }, async () => { for (let w; w = kolej.shift();) try { C.set(w.karta, Ceny.zHistoria(await Ceny.pobierz(w.karta), st.get(w.karta))); } catch { } }));
    const Z = Alerty.przejrzyj(L, { produkt: Oferty.najtaniej, karta: w => { const p = C.get(w.karta), c = p && Ceny.rynek(p, w.cm); return c && kurs ? { c: c.eur, zl: c.eur * kurs.k, t: p.t, z: c.dol ? 'usa' : '' } : null; } });
    const t = b.transaction(['zyczenia', 'ceny'], 'readwrite'), s = t.objectStore('zyczenia'), gotowe = new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
    for (const [id, c] of C) t.objectStore('ceny').put(c, id);
    for (const { id, zmiana } of Z) { const q = s.get(id); q.onsuccess = () => { if (q.result) s.put({ ...q.result, ...zmiana }, id); }; }
    await gotowe;
    if (typeof BroadcastChannel === 'function') { const k = new BroadcastChannel('album-kart'); k.postMessage('ceny'); k.postMessage('zyczenia'); k.close(); }
    await (await caches.open('ustawienia')).put('tlo', new Response(JSON.stringify({ t: Date.now(), ile: L.length })));
    const N = Z.filter(x => x.zmiana.alarm), nowe = N.length + L.filter(w => w.alarm?.nowy && !N.some(x => x.id === w.id)).length;
    if (nowe) await self.navigator.setAppBadge?.(nowe).catch(() => { });
    return N.map(x => ({ id: x.id, ...Alerty.powiadomienie(x.w, x.zmiana.alarm) }));
  } finally { b.close(); }
}
const pokaz = (tytul, tresc, id) => self.registration.showNotification(tytul, { body: tresc, icon: 'ikony/ikona-192.png', badge: 'ikony/znak-96.png', lang: 'pl', tag: 'cena-' + id, data: { id } });
async function wTle() {
  const N = await sprawdzCeny();
  if (N.length > 3) return pokaz(`Potaniało z Twojej listy: ${N.length}`, N.slice(0, 4).map(x => x.tytul).join('\n'), '');
  for (const x of N) await pokaz(x.tytul, x.tresc, x.id);
}
self.addEventListener('periodicsync', e => { if (e.tag === 'ceny') e.waitUntil(wTle()); });
// Serwer dopasowań wysyła samo „obudź się”, a treść pobieram stąd, kluczem zapisanym przy włączeniu wymiany.
self.addEventListener('push', e => e.waitUntil((async () => {
  let w = {};
  try { const u = await (await (await caches.open('ustawienia')).match('wymiana')).json(); w = await (await fetch(u.serwer, { method: 'POST', body: JSON.stringify({ co: 'wiesc', klucz: u.klucz }) })).json(); } catch { }
  await self.registration.showNotification(w.tytul || 'Wymiana kart', { body: w.tresc || 'Masz nową wiadomość. Otwórz, żeby ją zobaczyć.', icon: 'ikony/ikona-192.png', badge: 'ikony/znak-96.png', lang: 'pl', tag: 'wymiana', renotify: true, data: { wymiana: true } });
})()));
self.addEventListener('notificationclick', e => {
  const id = e.notification.data?.id || '', wym = !!e.notification.data?.wymiana; e.notification.close();
  e.waitUntil((async () => {
    const o = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => new URL(c.url).pathname.startsWith(new URL(self.registration.scope).pathname));
    if (o) { o.postMessage(wym ? { wymiana: true } : { cena: id }); return o.focus(); }
    return self.clients.openWindow(wym ? './#wymiana' : './#cena=' + encodeURIComponent(id));
  })());
});
