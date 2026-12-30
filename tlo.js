// Plik składany przez narzedzia/wydaj.py z ceny.js, oferty.js i alerty.js. Zmieniaj tamte pliki.
'use strict';
const Ceny = (() => {
// Ceny z Cardmarket podawane przez otwartą bazę TCGdex i kurs euro z NBP.
const API = 'https://api.tcgdex.net/v2/en/cards/';
const POLA = ['avg', 'low', 'trend', 'avg1', 'avg7', 'avg30'];
const GODZINA = 36e5;

// Ile ceny karty prawie idealnej zostaje przy gorszym stanie. To założenia, nie notowania.
const STAN_M = { MT: 1, NM: 1, EX: .85, GD: .65, LP: .5, PL: .35, PO: .2 };

const mediana = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const cena = (p, k) => { const n = Number(p[k]); return Number.isFinite(n) && n > 0 ? n : null; };

// Zapis w albumie: v = { idProduktu: { n: [zwykłe pola], h: [pola wersji reverse] } }, u = data notowań, o = czy baza ma obraz
function odczytajKarte(d) {
  const v = {};
  let u = '';
  for (const p of [...(d.variants_detailed || []).map(x => x?.pricing?.cardmarket), d.pricing?.cardmarket]) {
    if (!p?.idProduct || v[p.idProduct]) continue;
    v[p.idProduct] = { n: POLA.map(k => cena(p, k)), h: POLA.map(k => cena(p, k + '-holo')) };
    if (String(p.updated) > u) u = String(p.updated);
  }
  return { v, u: u.slice(0, 10), o: !!d.image, g: d.pricing?.cardmarket?.idProduct || 0 };
}

async function pobierz(id, sygnal) {
  const r = await fetch(API + encodeURIComponent(id), { signal: sygnal });
  if (r.status === 404) return { v: {}, u: '', o: false, g: 0 };
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return odczytajKarte(await r.json());
}

// Historia: najwyżej jeden wpis na dzień notowań, dla głównego produktu karty [dzień, cena, cena reverse].
function zHistoria(nowa, stara) {
  const h = [...(stara?.h || [])], p = nowa.v[nowa.g];
  if (p && nowa.u) {
    const w = [nowa.u, srodek(p.n)?.eur ?? null, srodek(p.h)?.eur ?? null], i = h.findIndex(x => x[0] === nowa.u);
    if (i >= 0) h[i] = w; else h.push(w);
  }
  return { ...nowa, h: h.slice(-400), t: Date.now(), ...(stara?.d && { d: stara.d }) };
}

function srodek([avg, low, trend, a1, a7, a30]) {
  const b = [trend, a7, a30].filter(Boolean), m = b.length ? mediana(b) : avg || a1 || low;
  if (!m) return null;
  const rozrzut = b.length > 1 ? (Math.max(...b) - Math.min(...b)) / m : 1;
  return { eur: m, low, a1, a7, a30, trend, pewnosc: rozrzut <= .15 ? 2 : rozrzut <= .4 ? 1 : 0 };
}

// Jedna bardzo droga sprzedaż podbija trend i średnią z tygodnia, choć w ofertach karta dalej kosztuje grosze.
const podbita = c => !!(c && c.a30 && c.low && c.eur > 2 * c.a30 && c.low < .25 * c.eur);

// Cena rynkowa wariantu: mediana trendu oraz średnich z 7 i 30 dni.
function rynek(c, cm, wariant) {
  if (!c?.v) return null;
  const p = c.v[cm] || c.v[c.g];
  if (!p) return null;
  const rev = /^reverse/.test(wariant || ''), a = srodek(rev ? p.h : p.n), b = a || srodek(rev ? p.n : p.h);
  if (!b) return null;
  return { ...b, pewnosc: a && c.v[cm] && !/1st-edition/.test(wariant || '') ? b.pewnosc : 0, u: c.u };
}

async function kursEuro() {
  const zrodla = [
    ['https://api.nbp.pl/api/exchangerates/rates/a/eur/?format=json', d => [d.rates[0].mid, d.rates[0].effectiveDate, 'NBP']],
    ['https://api.frankfurter.dev/v1/latest?base=EUR&symbols=PLN', d => [d.rates.PLN, d.date, 'EBC']],
  ];
  for (const [u, f] of zrodla) try {
    const r = await fetch(u);
    if (!r.ok) continue;
    const [k, d, z] = f(await r.json());
    if (k > 1 && k < 20) return { k, d, z, t: Date.now() };
  } catch { }
  return null;
}

return { pobierz, rynek, kursEuro, zHistoria };
})();
const Oferty = (() => {
// Ceny boosterów i boxów z polskich sklepów, jak w porównywarce: zestaw, rodzaj produktu, sklep, cena, link.
// Zbiera je zadanie „Ceny ze sklepów” (folder narzedzia/oferty) i zapisuje w gałęzi "dane" repozytorium.
const ADRES = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane/oferty.json', WAZNE = 2 * 36e5;
// rodzaj: [nazwa, ile boosterów w środku (0 = nie przeliczam)]
const TYPY = { booster: ['Booster', 1], box: ['Booster box', 36], pol: ['Pół boxa', 18], etb: ['Elite Trainer Box', 0], bundle: ['Booster Bundle', 6], blister3: ['3-Pack Blister', 3], blister: ['Blister', 0], bnb: ['Build & Battle', 0], etbpc: ['ETB Pokémon Center', 0] };
let D = null, pobrano = 0, proba = 0, trwa = null;

const dobre = d => d?.v === 1 && d.o && d.s ? d : null;
function zPamieci(ls) { const x = ls.get('oferty'); if (dobre(x?.d)) { D = x.d; pobrano = x.t; } }
// Zwraca true, gdy przyszły nowe ceny.
function wczytaj(ls, wymus = false, teraz = Date.now()) {
  if (trwa) return trwa; if (!wymus && (D?.a && teraz - pobrano < WAZNE || teraz - proba < 6e4)) return Promise.resolve(false); proba = teraz;
  trwa = (async () => { try { const r = await fetch(ADRES, { cache: 'no-cache' }); if (!r.ok) return false; const d = dobre(await r.json()); if (!d) return false; const nowe = d.t !== D?.t; D = d; pobrano = Date.now(); ls.set('oferty', { t: pobrano, d }); return nowe; } catch { return false; } finally { trwa = null; } })();
  return trwa;
}
const jest = () => !!D, ileSklepow = () => D ? Object.keys(D.s).length : 0, kiedy = () => D ? new Date(D.t) : null;
const typy = id => Object.keys(TYPY).filter(t => D?.o[id]?.[t]?.length);
const od = (id, t) => D?.o[id]?.[t]?.[0]?.[1] ?? null;
// stan: 1 dostępny, 2 przedsprzedaż, 0 sklep nie podaje
const dla = (id, t) => (D?.o[id]?.[t] || []).map(([s, cena, url, stan]) => ({ sklep: D.s[s]?.[0] || s, cena, url, stan }));
// akcesoria: najtańsza oferta każdego sklepu, z nazwą produktu
const akc = r => (D?.a?.[r] || []).map(([s, cena, url, stan, nazwa]) => ({ sklep: D.s[s]?.[0] || s, cena, url, stan, nazwa }));
// zdjęcie produktu od sklepu, który się na to zgodził (program zbiera je tylko z takich sklepów)
const zdjecie = k => { const x = D?.f?.[k]; return x && /^https:/.test(x[0]) ? { p: x[0], z: D.s[x[1]]?.[0] || x[1], b: 1 } : null; };
const zaBooster = (t, cena) => TYPY[t]?.[1] > 1 ? cena / TYPY[t][1] : 0;
const srodek = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
// Okazja: dostępny produkt wyraźnie tańszy niż w pozostałych sklepach (co najmniej trzy inne sklepy, od 12% do 50% poniżej środkowej ceny reszty; większa różnica to zwykle pomyłka w danych).
function okazje(ile = 6, prog = .12) {
  const O = []; if (!D) return O;
  for (const [id, T] of Object.entries(D.o)) for (const [t, L] of Object.entries(T)) { const d = L.filter(x => x[3] !== 2); if (d.length < 4 || d[0][3] !== 1) continue; const reszta = srodek(d.slice(1).map(x => x[1])), taniej = 1 - d[0][1] / reszta; if (taniej >= prog && taniej <= .5) O.push({ id, typ: t, sklep: D.s[d[0][0]]?.[0], cena: d[0][1], url: d[0][2], reszta, taniej, sklepow: d.length }); }
  return O.sort((a, b) => b.taniej - a.taniej).slice(0, ile);
}
// Najtańsza dostępna oferta z datą zebrania cen, do pilnowania spadków
function najtaniej(id, t) {
  const x = (D?.o[id]?.[t] || []).find(x => x[3] === 1); if (!x) return null;
  const k = okazje(1e3).find(o => o.id === id && o.typ === t);
  return { c: x[1], zl: x[1], s: D.s[x[0]]?.[0] || x[0], okazja: k ? { reszta: k.reszta } : null, t: Date.parse(D.t) || 0 };
}
// Najniższa cena z ostatnich 30 dni, gdy historia ma co najmniej 7 dni
function min30(id, t, teraz = new Date()) { const g = new Date(teraz - 30 * 864e5).toISOString().slice(0, 10), h = (D?.h?.[id + '.' + t] || []).filter(x => x[0] >= g); return h.length >= 7 ? Math.min(...h.map(x => x[1])) : null; }

return { wczytaj, najtaniej };
})();
const Alerty = (() => {
// Kiedy cena z listy życzeń „potaniała”. Ten sam kod działa na stronie i w tle (plik tlo.js), żeby oba miejsca mówiły to samo.
// Wpis: maks = limit w zł, ref = cena odniesienia {c,d}, byl = czy ostatnio był w limicie i na okazji, spr = data sprawdzonych cen,
// alarm = {typ, zl, bylo, s, d, nowy}
const DZIEN = 864e5;
const klucz = (id, typ) => 'p:' + id + '.' + typ;
const zKlucza = k => { const m = /^p:(.+)\.([a-z0-9]+)$/.exec(k || ''); return m ? [m[1], m[2]] : null; };
const gr = n => Math.round(n * 100) / 100;
const kwota = n => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';

// n = {c: cena w walucie źródła, zl: cena w zł, s: sklep, okazja: {reszta} albo null, t: z kiedy są dane}. Zwraca zmiany wpisu albo null.
// Spadek liczy się od 5% przy produktach i 10% przy kartach (ich notowania bardziej skaczą), co najmniej 2 zł.
function ocen(w, n, teraz = Date.now()) {
  if (!n?.c || !(n.t > (w.spr || 0))) return null;
  const produkt = !!zKlucza(w.karta), d = new Date(teraz).toISOString(), byl = w.byl || {}, r = w.ref, l = w.maks ? n.zl <= w.maks : null, o = produkt ? !!n.okazja : null, z = { spr: n.t, byl: { l, o } };
  const typ = l && byl.l === false ? 'limit' : r && n.c <= r.c * (produkt ? .95 : .9) && n.zl * (r.c / n.c - 1) >= 2 ? 'spadek' : o && byl.o === false ? 'okazja' : '';
  if (typ) { z.ref = { c: n.c, d }; z.alarm = { typ, zl: gr(n.zl), bylo: typ === 'okazja' ? gr(n.okazja.reszta) : r ? gr(n.zl * r.c / n.c) : 0, s: n.s || '', d, nowy: true }; }
  else {
    if (!r || teraz - Date.parse(r.d) > 30 * DZIEN) z.ref = { c: n.c, d };
    if (w.alarm && (n.zl > w.alarm.zl * 1.05 || teraz - Date.parse(w.alarm.d) > 14 * DZIEN)) z.alarm = null;
  }
  return z;
}
// L = lista życzeń, produkt(id, typ) i karta(wpis) podają dzisiejszą cenę
const przejrzyj = (L, { produkt, karta }, teraz = Date.now()) => L.flatMap(w => { const p = zKlucza(w.karta), z = ocen(w, p ? produkt(...p) : karta(w), teraz); return z ? [{ id: w.id, w, zmiana: z }] : []; });

const nazwa = w => zKlucza(w.karta) ? `${w.nazwa}, ${w.numer}` : `${w.nazwa} ${w.numer}`;
const procent = a => a.bylo > a.zl ? Math.round((1 - a.zl / a.bylo) * 100) : 0;
function opis(w, a = w.alarm) {
  const p = procent(a);
  return a.typ === 'limit' ? `w Twoim limicie ${kwota(w.maks || a.zl)}` : a.typ === 'okazja' ? `${p}% taniej niż zwykle w innych sklepach` : `${p}% taniej, było ${kwota(a.bylo)}`;
}
const powiadomienie = (w, a) => ({ tytul: `${nazwa(w)}: ${kwota(a.zl)}`, tresc: opis(w, a).replace(/^./, x => x.toUpperCase()) + (a.s ? `. Sklep: ${a.s}` : zKlucza(w.karta) ? '' : '. Cena z Cardmarket') + '.' });

return { przejrzyj, powiadomienie, zKlucza };
})();
