// Ceny z Cardmarket podawane przez otwartą bazę TCGdex i kurs euro z NBP.
const API = 'https://api.tcgdex.net/v2/en/cards/';
const POLA = ['avg', 'low', 'trend', 'avg1', 'avg7', 'avg30'];
export const GODZINA = 36e5;

// Ile ceny karty prawie idealnej zostaje przy gorszym stanie. To założenia, nie notowania.
export const STAN_M = { MT: 1, NM: 1, EX: .85, GD: .65, LP: .5, PL: .35, PO: .2 };

const mediana = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const cena = (p, k) => { const n = Number(p[k]); return Number.isFinite(n) && n > 0 ? n : null; };

// Zapis w albumie: v = { idProduktu: { n: [zwykłe pola], h: [pola wersji reverse] } }, u = data notowań, o = czy baza ma obraz
export function odczytajKarte(d) {
  const v = {};
  let u = '';
  for (const p of [...(d.variants_detailed || []).map(x => x?.pricing?.cardmarket), d.pricing?.cardmarket]) {
    if (!p?.idProduct || v[p.idProduct]) continue;
    v[p.idProduct] = { n: POLA.map(k => cena(p, k)), h: POLA.map(k => cena(p, k + '-holo')) };
    if (String(p.updated) > u) u = String(p.updated);
  }
  return { v, u: u.slice(0, 10), o: !!d.image, g: d.pricing?.cardmarket?.idProduct || 0 };
}

export async function pobierz(id, sygnal) {
  const r = await fetch(API + encodeURIComponent(id), { signal: sygnal });
  if (r.status === 404) return { v: {}, u: '', o: false, g: 0 };
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return odczytajKarte(await r.json());
}

// Historia: najwyżej jeden wpis na dzień notowań, dla głównego produktu karty [dzień, cena, cena reverse].
export function zHistoria(nowa, stara) {
  const h = [...(stara?.h || [])], p = nowa.v[nowa.g];
  if (p && nowa.u) {
    const w = [nowa.u, srodek(p.n)?.eur ?? null, srodek(p.h)?.eur ?? null], i = h.findIndex(x => x[0] === nowa.u);
    if (i >= 0) h[i] = w; else h.push(w);
  }
  return { ...nowa, h: h.slice(-400), t: Date.now(), ...(stara?.d && { d: stara.d }) };
}

export function srodek([avg, low, trend, a1, a7, a30]) {
  const b = [trend, a7, a30].filter(Boolean), m = b.length ? mediana(b) : avg || a1 || low;
  if (!m) return null;
  const rozrzut = b.length > 1 ? (Math.max(...b) - Math.min(...b)) / m : 1;
  return { eur: m, low, a1, a7, a30, trend, pewnosc: rozrzut <= .15 ? 2 : rozrzut <= .4 ? 1 : 0 };
}

// Jedna bardzo droga sprzedaż podbija trend i średnią z tygodnia, choć w ofertach karta dalej kosztuje grosze.
export const podbita = c => !!(c && c.a30 && c.low && c.eur > 2 * c.a30 && c.low < .25 * c.eur);

// Cena rynkowa wariantu: mediana trendu oraz średnich z 7 i 30 dni.
export function rynek(c, cm, wariant) {
  if (!c?.v) return null;
  const p = c.v[cm] || c.v[c.g];
  if (!p) return null;
  const rev = /^reverse/.test(wariant || ''), a = srodek(rev ? p.h : p.n), b = a || srodek(rev ? p.n : p.h);
  if (!b) return null;
  return { ...b, pewnosc: a && c.v[cm] && !/1st-edition/.test(wariant || '') ? b.pewnosc : 0, u: c.u };
}

export async function kursEuro() {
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
