// Pobiera publiczny cennik Cardmarket i robi z niego cztery pliki:
// cardmarket.json: ceny kart z poprawki.json, czyli tych, którym baza TCGdex przypisała cenę innej karty
//   albo nie podaje żadnej europejskiej ceny. { v: 1, t: dzień cennika, c: { produkt: [[avg, low, trend, avg1, avg7, avg30], [to samo dla reverse holo]] } }
// radar-ceny.json: cena każdej karty z „Radaru”, liczona tak samo jak na stronie karty. { v: 1, t: dzień cennika, c: { produkt: centy } }
// ceny-kart.json: jedna cena dla każdej karty katalogu, na listy. { v: 1, t: dzień cennika, c: { zestaw: { numer: centy } } }
// historia.json: cena kart z wyścigu rzadkości i z Radaru dzień po dniu, z niej ruch.mjs i radar.mjs liczą zmiany w Europie.
//   { v: 1, d: [dni od 1970], c: { produkt: [centy, 0 gdy nie było ceny] } }
// Użycie: node narzedzia/cardmarket/zbierz.mjs --wynik katalog [--historia dotychczasowa historia.json] [--radar radar.json] [--cennik plik.json]
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { wczytaj, dzien, tekst } from '../rzadkosci/karty.mjs';
import { srodek, ranga, glowna } from '../../ceny.js';

const ADRES = 'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json';
const POLA = ['avg', 'low', 'trend', 'avg1', 'avg7', 'avg30'];
const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; };
const kwota = x => { const n = Number(x); return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };

async function cennik() {
  if (arg('cennik')) return JSON.parse(await readFile(arg('cennik'), 'utf8'));
  const r = await fetch(ADRES, { headers: { 'user-agent': 'Holoklaser/1.0 (+https://github.com/tomekwalentek-ux/album-kart)' }, signal: AbortSignal.timeout(12e4) });
  if (!r.ok) throw new Error(`Cennik Cardmarket odpowiada kodem ${r.status}`);
  return r.json();
}

const { zle } = JSON.parse(await readFile(new URL('../../poprawki.json', import.meta.url), 'utf8'));
const szukane = new Set(Object.values(zle).flatMap(s => Object.values(s)).map(x => x[1]).filter(Boolean));
const d = await cennik(), L = d?.priceGuides, t = String(d?.createdAt || '').slice(0, 10);
if (!Array.isArray(L) || L.length < 1e4 || !/^\d{4}-\d\d-\d\d$/.test(t)) throw new Error('Cennik ma inną budowę niż zwykle, zostawiam poprzednie ceny');

const c = {};
for (const p of L) {
  if (!szukane.has(p.idProduct)) continue;
  const n = POLA.map(k => kwota(p[k])), h = POLA.map(k => kwota(p[k + '-holo']));
  if (n.some(Boolean) || h.some(Boolean)) c[p.idProduct] = h.some(Boolean) ? [n, h] : [n];
}
const ile = Object.keys(c).length;
console.log(`Cennik z ${t}, produktów ${L.length}. Szukanych ${szukane.size}, z ceną ${ile}.`);
if (ile < szukane.size / 2) throw new Error('Za mało trafień, zostawiam poprzednie ceny');

/* ---------- wszystkie karty ---------- */
// Ta sama wersja karty i ten sam produkt, które wybiera strona: najzwyklejszy wariant z numerem Cardmarket, a gdy baza ma zły numer, ten z poprawki.json
const czytaj = async n => JSON.parse(await readFile(new URL('../../' + n, import.meta.url), 'utf8')), SL = await czytaj('slowniki.json'), P = new Map(L.map(p => [p.idProduct, p])), ck = {};
let zc = 0, bez = 0;
for (const k of await czytaj('karty.json')) {
  const z = SL.zestawy[k[0]].id, W = k[8].map(v => [SL.warianty[v[0]], v[1]]).sort((a, b) => ranga(a[0]) - ranga(b[0])), w = glowna(W), [zly, dobry] = zle[z]?.[k[1]] || [];
  const p = P.get(w[1] && w[1] !== zly ? w[1] : dobry || 0), ce = h => p ? srodek(POLA.map(x => kwota(p[x + h]))) : null, s = /^reverse/.test(w[0]) ? ce('-holo') || ce('') : ce('') || ce('-holo');
  if (s) { (ck[z] ??= {})[k[1]] = Math.round(100 * s.eur); zc++; } else bez++;
}
console.log(`Wszystkie karty: z ceną ${zc}, bez ceny ${bez}.`);
if (arg('pokaz')) for (const i of arg('pokaz').split(',')) console.log(i, JSON.stringify(P.get(+i) || null));

/* ---------- historia ---------- */
const S = arg('historia') && existsSync(arg('historia')) ? JSON.parse(await readFile(arg('historia'), 'utf8')) : { v: 1, d: [], c: {} };
if (S.v !== 1 || !Array.isArray(S.d) || !Object.values(S.c).every(w => w.length === S.d.length)) throw new Error('Dotychczasowa historia ma inną budowę, więc jej nie ruszam');
/* ---------- Radar ---------- */
// gdy lista kart akurat się nie pobrała, biorę wszystkie karty z historii, żeby strona nie została bez cen
const RA = arg('radar') && existsSync(arg('radar')) ? JSON.parse(await readFile(arg('radar'), 'utf8')) : null, zRadaru = new Set(RA?.z ? [...Object.values(RA.z).flat().map(w => w[3]), ...RA.x || []].filter(Boolean) : Object.keys(S.c).map(Number)), rc = {};
for (const p of L) if (zRadaru.has(p.idProduct)) { const s = srodek(POLA.map(k => kwota(p[k]))) || srodek(POLA.map(k => kwota(p[k + '-holo']))); if (s) rc[p.idProduct] = Math.round(100 * s.eur); }
console.log(`Radar: kart ${zRadaru.size}, z ceną ${Object.keys(rc).length}.`);

/* ---------- zapis dnia ---------- */
// Trend karty bez świeżych sprzedaży bywa pusty: Cardmarket wpisuje wtedy 0,02 €, choć karta kosztuje setki. Zastępuje go cena liczona tak jak na stronie karty.
const dnia = p => { for (const h of ['', '-holo']) { const s = srodek(POLA.map(k => kwota(p[k + h]))), x = kwota(p['trend' + h]); if (s) return Math.round(100 * (x > s.eur / 3 && x < s.eur * 3 ? x : s.eur)); } return 0; };
const dz = dzien(t), trend = new Map(L.map(p => [p.idProduct, dnia(p)]));
const wyscig = [...new Set(wczytaj().K.map(k => k.cm).filter(Boolean))], zCena = wyscig.filter(i => trend.get(i)).length, ids = new Set([...wyscig, ...zRadaru]);
if (zCena < wyscig.length * .8) throw new Error(`Tylko ${zCena} z ${wyscig.length} kart z wyścigu ma cenę, zostawiam poprzednie dane`);
// karta, która wypadła z Radaru, dalej ma swój zapis
for (const i in S.c) ids.add(+i);
// ostatnie pięć tygodni dzień po dniu, a wcześniej jeden dzień z każdego tygodnia
const dni = [...new Set([...S.d, dz])].sort((a, b) => a - b).filter((x, i, D) => D[D.length - 1] - x <= 35 || Math.floor(D[i + 1] / 7) !== Math.floor(x / 7)), nr = dni.map(x => S.d.indexOf(x)), h = {};
for (const i of ids) { const w = dni.map((x, j) => x === dz ? trend.get(i) || 0 : S.c[i]?.[nr[j]] || 0); if (w.some(Boolean)) h[i] = w; }
console.log(`Historia: ${dni.length} dni, od ${tekst(dni[0])} do ${tekst(dni[dni.length - 1])}, kart ${Object.keys(h).length}.`);

const kat = arg('wynik') || '.';
await writeFile(join(kat, 'cardmarket.json'), JSON.stringify({ v: 1, t, c }));
if (Object.keys(rc).length > 1000) await writeFile(join(kat, 'radar-ceny.json'), JSON.stringify({ v: 1, t, c: rc }));
if (zc > 15000) await writeFile(join(kat, 'ceny-kart.json'), JSON.stringify({ v: 1, t, c: ck }));
await writeFile(join(kat, 'historia.json'), JSON.stringify({ v: 1, d: dni, c: h }));
