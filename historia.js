// Historia cen kart, które są w albumie: Cardmarket przez CardDex (https://carddex.dev).
// Pobieram ją dopiero po otwarciu statystyk, tylko dla kart z albumu, i zapisuję w przeglądarce razem z ceną karty:
// ceny[karta].d = { t: kiedy pobrana, n: [[dzień, euro], …], r: [[dzień, euro wersji reverse], …] }
import { srodek, podbita, GODZINA } from './ceny.js';
const API = 'https://api.carddex.dev/v1/prices/history';
export const DOBA = 864e5;
// Zmiana numeru każe pobrać historię od nowa, gdy zmienia się sposób jej liczenia.
export const WERSJA = 3;

// Dni liczę od 1970 roku: łatwo je odejmować i zajmują mało miejsca.
export const nrDnia = s => typeof s === 'string' && s.length === 10 ? Math.round(Date.parse(s) / DOBA) : (d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DOBA))(new Date(s));
export const dataDnia = n => new Date(n * DOBA).toISOString().slice(0, 10);

// CardDex ma własne skróty kilku zestawów, a dodatki TG, GG i SV trzyma w zestawie głównym.
const ZEST = { '30th': '30c', '30th-c': '30ccc' };
export function idCardDex(id) {
  const i = id.lastIndexOf('-'), z = id.slice(0, i);
  return (ZEST[z] || z.replace(/^(swsh[\d.]+)(tg|gg|sv)$/, '$1')) + id.slice(i);
}

// Ostatnie pięć tygodni dzień po dniu, potem co trzeci dzień, a starsze niż sto dni co tydzień.
export function przerzedz(p, dzis) {
  const o = [];
  for (const x of p) {
    const w = dzis - x[0], co = w <= 35 ? 1 : w <= 100 ? 3 : 7, k = Math.floor(x[0] / co) * 10 + co, y = o[o.length - 1];
    if (!y || y.k !== k) o.push({ k, x });
  }
  return o.map(y => y.x);
}
export function polacz(stare, nowe, dzis) {
  const m = new Map(stare || []);
  for (const [d, c] of nowe) m.set(d, c);
  return przerzedz([...m].filter(x => x[0] > dzis - 400).sort((a, b) => a[0] - b[0]), dzis);
}

// Pomijam dni z pojedynczą, nietypowo drogą sprzedażą oraz pierwsze dni po premierze, gdy nie ma jeszcze żadnej średniej:
// takie ceny udawałyby ogromny wzrost albo spadek.
const cenaDnia = c => c && (c.a7 || c.a30) && !podbita(c) ? c.eur : null;
const klucz = (id, rev) => idCardDex(id) + (rev ? '::reverse_holo' : '');
// prosby: [{ id, rev }], najwyżej 50 naraz; oddaje Map z tymi samymi kluczami co prosby.map(kluczProsby)
export const kluczProsby = p => p.id + (p.rev ? '|r' : '|n');
export async function pobierz(prosby, dni) {
  const q = (a, n) => a.length ? `&${n}=${a.map(encodeURIComponent).join(',')}` : '';
  const zw = prosby.filter(p => !p.rev).map(p => klucz(p.id)), re = prosby.filter(p => p.rev).map(p => klucz(p.id, true));
  const r = await fetch(`${API}?days=${dni}${q(zw, 'ids')}${q(re, 'variants')}`);
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  const d = (await r.json()).data || {}, m = new Map;
  for (const p of prosby) m.set(kluczProsby(p), (d[klucz(p.id, p.rev)] || []).map(w => [nrDnia(String(w.date).slice(0, 10)), cenaDnia(srodek([w.avg_price, w.low_price, w.trend_price, null, w.avg_7d, w.avg_30d].map(x => Number(x) > 0 ? Number(x) : null)))]).filter(x => x[1] && x[0] > 0));
  return m;
}

export const swieza = c => c?.d?.w === WERSJA && Date.now() - c.d.t < 12 * GODZINA;
export const zostalo = (c, rev, dzis) => { const p = c?.d?.w === WERSJA && c.d[rev ? 'r' : 'n']; return p?.length ? Math.min(365, dzis - p[p.length - 1][0] + 2) : 365; };

// Punkty ceny jednej karty w euro. Gdy historia z CardDex wyraźnie nie pasuje do dzisiejszej ceny (inny produkt),
// biorę tylko własne zapisy z tej przeglądarki.
export function punkty(c, rev, teraz) {
  const p = c?.d?.[rev ? 'r' : 'n'] || [], o = p[p.length - 1];
  if (o && teraz && Math.abs(Math.log(o[1] / teraz)) < .7) return p;
  return (c?.h || []).map(x => [nrDnia(x[0]), x[rev ? 2 : 1]]).filter(x => x[1]);
}
