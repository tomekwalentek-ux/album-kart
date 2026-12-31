// Wybiera z publicznego cennika Cardmarket ceny kart z poprawki.json, czyli tych, którym baza TCGdex
// przypisała cenę innej karty albo nie podaje żadnej europejskiej ceny.
// Użycie: node narzedzia/cardmarket/zbierz.mjs --wynik cardmarket.json [--cennik plik.json]
// Wynik: { v: 1, t: dzień cennika, c: { produkt: [[avg, low, trend, avg1, avg7, avg30], [to samo dla reverse holo]] } }
import { readFile, writeFile } from 'node:fs/promises';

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
await writeFile(arg('wynik') || 'cardmarket.json', JSON.stringify({ v: 1, t, c }));
