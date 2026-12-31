// Liczy, które zestawy drożeją: zmiana ceny typowej karty w miesiąc, kwartał, rok i od początku, osobno w USA i w Europie.
// Użycie: node narzedzia/rzadkosci/ruch.mjs --zrodlo katalog/data/pokemon --wynik ruch.json [--historia historia.json] [--europa katalog]
// --zrodlo: https://github.com/novaoc/rarebox-price-history (TCGplayer, od lutego 2024)
// --historia: własny zapis cennika Cardmarket z gałęzi "dane-cardmarket", od 31 grudnia 2026
// --europa: wcześniejsze dni cennika Cardmarket, od 9 września 2026: https://github.com/pamatechapps-png/pokepoke-prices
//   (zebrał je CardCorpus, CC BY 4.0). Od kwietnia 2027 własny zapis wystarczy i tę część można usunąć.
// Do pliku trafiają tylko wyliczone zmiany, bez cen poszczególnych kart.
import { writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { wczytaj, json, dzien, tekst, mediana } from './karty.mjs';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; };
const { K } = wczytaj(arg('zrodlo'));
const US0 = dzien('2024-02-08'), OKRESY = { m: [28, 14], k: [91, 13], r: [364, 26] }, PO_PREMIERZE = 14, MIN_KART = 4;

/* ---------- ceny w Europie ---------- */
for (const k of K) k.e = [];
const poCm = new Map(); for (const k of K) if (k.cm) (poCm.get(k.cm) || poCm.set(k.cm, []).get(k.cm)).push(k);
const wlasna = arg('historia') && existsSync(arg('historia')) ? json(arg('historia')) : null, W0 = wlasna?.d?.[0] ?? Infinity;
if (arg('europa')) {
  const kat = join(arg('europa'), 'cardmarket');
  for (const rok of existsSync(kat) ? readdirSync(kat).sort() : []) for (const f of readdirSync(join(kat, rok)).sort()) {
    const m = f.match(/^(\d{4}-\d\d-\d\d)\.json\.gz$/), d = m && dzien(m[1]); if (!m || d >= W0) continue;
    const C = JSON.parse(gunzipSync(readFileSync(join(kat, rok, f))));
    for (const [cm, L] of poCm) { const c = C[cm]?.normal || C[cm]?.foil; if (c > 0) for (const k of L) k.e.push([d, c / 100]); }
  }
}
if (wlasna) for (const [cm, L] of poCm) (wlasna.c[cm] || []).forEach((c, i) => { if (c > 0) for (const k of L) k.e.push([wlasna.d[i], c / 100]); });

const ostatni = p => K.reduce((m, k) => Math.max(m, k[p][k[p].length - 1]?.[0] || 0), 0);
const US = ostatni('s'), EU = ostatni('e'), E0 = K.reduce((m, k) => Math.min(m, k.e[0]?.[0] ?? Infinity), Infinity);
if (!US) throw new Error('Brak cen z USA w ' + arg('zrodlo'));
// „Dziś” to środek ostatniego tygodnia z cenami w USA
const KON = US - 3;

/* ---------- zmiany ---------- */
// Cena około danego dnia: mediana zapisów z tygodnia, a gdy ich nie ma, z dwóch tygodni. Archiwum zapisuje zmiany,
// więc bez zapisu obowiązuje jeszcze ostatni, ale nie sprzed premiery i nie starszy niż 45 dni.
function cena(k, p, d) {
  const s = k[p]; let a = [];
  for (const o of [3, 7]) { a = s.filter(([t]) => Math.abs(t - d) <= o).map(x => x[1]); if (a.length) return mediana(a); }
  a = s.filter(([t]) => t < d && t >= d - 45 && t >= k.d);
  return a.length ? a[a.length - 1][1] : null;
}
// W archiwum są przerwy: gdy około tego dnia ceny nie ma większość kart zestawu, tego dnia nie znam
const znam = (L, p, d) => L.filter(k => k[p].some(([t]) => Math.abs(t - d) <= 7)).length >= L.length * .4;
function rynek(L, p, a, n) {
  if (KON - a < 28 || !znam(L, p, a) || !znam(L, p, KON)) return null;
  const C0 = new Map(L.map(k => [k, cena(k, p, a)])), M = L.filter(k => C0.get(k));
  if (M.length < Math.max(3, L.length / 2)) return null;
  const zm = new Map(), w = [];
  for (let i = 0; i <= n; i++) {
    const d = Math.round(a + (KON - a) * i / n), R = !znam(L, p, d) ? [] : M.map(k => { const c = cena(k, p, d), r = c && c / C0.get(k); if (r && i === n) zm.set(k, r); return r; }).filter(Boolean);
    w.push(R.length >= Math.max(3, L.length / 2) ? mediana(R) : 0);
  }
  return w[n] ? { a, w, zm } : null;
}
// Kiedy od początku było najtaniej (szukam co tydzień) i o ile typowa karta zdrożała od tamtej pory: [ile dni temu, zmiana]
function dno(L, p, a) {
  const C0 = new Map(L.map(k => [k, cena(k, p, a)])), M = L.filter(k => C0.get(k)), ind = d => mediana(M.map(k => (cena(k, p, d) || C0.get(k)) / C0.get(k)));
  let gdzie = KON, ile = ind(KON);
  for (let d = KON - 7; d >= a; d -= 7) { if (!znam(L, p, d)) continue; const v = ind(d); if (v < ile) { ile = v; gdzie = d; } }
  const R = M.map(k => cena(k, p, KON) / cena(k, p, gdzie)).filter(r => r > 0 && Number.isFinite(r));
  return [gdzie - KON, Math.round(100 * mediana(R)) - 100];
}
// Od początku: od drugiego tygodnia po premierze, a gdy wtedy nie było jeszcze cen, od pierwszych, jakie są
function start(L, p, od) { for (let d = Math.max(L[0].d + PO_PREMIERZE, od); d <= KON - 28; d += 7) if (znam(L, p, d)) return d; return null; }

// dokl: przy krótkich okresach jedna cyfra po przecinku, żeby linia była gładka; 100 to cena z początku okresu
// [zestaw, 1 rośnie / 0 stoi / -1 spada, dziś wobec początku (100), ile kart podrożało, ile kart, USA, Europa]; w „od początku” jeszcze dno
function wiersz(L, us, eu, dokl) {
  if (!us && !eu) return null;
  const R = L.map(k => { const x = [us, eu].map(m => m?.zm.get(k)).filter(Boolean); return x.length ? Math.exp(x.reduce((s, r) => s + Math.log(r), 0) / x.length) : 0; }).filter(Boolean);
  const m = mediana(R), wG = R.filter(r => r > 1.005).length, g = wG / R.length, d = R.filter(r => r < .995).length / R.length;
  // rośnie albo spada: co najmniej 3% i 6 z 10 kart w tę samą stronę; przy zmianie o 10% i więcej wystarczy sama zmiana
  const st = m >= 1.1 || m >= 1.03 && g >= .6 ? 1 : m <= .9 || m <= .97 && d >= .6 ? -1 : 0, cz = x => x ? [x.a - KON, ...x.w.map((v, i) => dokl ? +(100 * v).toFixed(i < x.w.length - 1 ? 1 : 2) : Math.round(100 * v))] : 0;
  return [L[0].z, st, Math.round(100 * m), wG, R.length, cz(us), cz(eu)];
}

const G = new Map(); for (const k of K) { const g = k.era + '.' + k.g; if (!G.has(g)) G.set(g, new Map()); const Z = G.get(g); (Z.get(k.z) || Z.set(k.z, []).get(k.z)).push(k); }
const wynik = { v: 1, t: tekst(US), e: EU >= KON ? tekst(EU) : '', d: KON, g: {} };
for (const [g, Z] of G) {
  const o = wynik.g[g] = { m: [], k: [], r: [], p: [] };
  for (const L of [...Z.values()].filter(L => L.length >= MIN_KART).sort((a, b) => a[0].d - b[0].d)) {
    for (const [x, [dni, n]] of Object.entries(OKRESY)) {
      if (L[0].d + PO_PREMIERZE > KON - dni) continue;
      const w = wiersz(L, rynek(L, 's', KON - dni, n), rynek(L, 'e', KON - dni, n), x !== 'r'); if (w) o[x].push(w);
    }
    // Europę od początku pokazuję tylko w zestawach, których premierę widział już zapis cennika
    const n = a => Math.min(36, Math.max(8, Math.round((KON - a) / 7))), a = start(L, 's', US0 + 4), b = L[0].d >= E0 - 7 ? start(L, 'e', E0) : null;
    let us = a && rynek(L, 's', a, n(a)), eu = b && rynek(L, 'e', b, n(b));
    if (us && eu && Math.abs(us.a - eu.a) > 14) us.a > eu.a ? us = null : eu = null;
    const w = wiersz(L, us, eu); if (w) o.p.push([...w, us ? dno(L, 's', us.a) : dno(L, 'e', eu.a)]);
  }
}
writeFileSync(arg('wynik'), JSON.stringify(wynik));

console.log(`${arg('wynik')}: USA do ${wynik.t}, Europa ${EU ? tekst(E0) + ' do ' + tekst(EU) : 'brak'}, ${(JSON.stringify(wynik).length / 1024).toFixed(1)} kB`);
for (const [g, o] of Object.entries(wynik.g)) console.log(g.padEnd(8), Object.entries(o).map(([x, L]) => `${x}: ${L.length} zest., rośnie ${L.filter(w => w[1] > 0).length}, stoi ${L.filter(w => !w[1]).length}, spada ${L.filter(w => w[1] < 0).length}`).join(' | '));
