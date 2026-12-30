// Zbiera ceny kart z oceną PSA (PokeInvest) i ceny surowych kart (Cardmarket przez TCGdex).
// Użycie: POKEINVEST_KEY=... node narzedzia/grading/zbierz.mjs --wynik katalog [--poprzednie katalog] [--ile 110]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { odczytajKarte, srodek } from '../../ceny.js';

const E = process.env, arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const PI = E.POKEINVEST_BAZA || 'https://www.pokeinvest.io', TD = E.TCGDEX_BAZA || 'https://api.tcgdex.net', NBP = E.NBP_BAZA || 'https://api.nbp.pl';
const MIESIECZNIE = 480, OD_CENY = 8, ODSTEP = Number(E.ODSTEP ?? 300), MIN_OCENIONYCH = 30, DNI = 864e5;
const dzis = new Date().toISOString().slice(0, 10), wiek = d => (Date.parse(dzis) - Date.parse(d)) / DNI;
const czekaj = ms => new Promise(f => setTimeout(f, ms)), json = async (p, inaczej) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return inaczej; } };
const R = new URL('../../', import.meta.url).pathname, UA = { 'User-Agent': 'AlbumKartBot (+https://github.com/tomekwalentek-ux/album-kart)' };
const zl2 = n => Math.round(n * 100) / 100;

if (!E.POKEINVEST_KEY) { console.log('Brak klucza POKEINVEST_KEY, nic nie zbieram.'); process.exit(0); }
const wynik = arg('wynik') || '/tmp/grading', stare = arg('poprzednie') || wynik;
const [kat, slo, D, S] = [JSON.parse(await readFile(R + 'karty.json')), JSON.parse(await readFile(R + 'slowniki.json')), await json(stare + '/grading.json', { v: 1, k: {} }), await json(stare + '/surowe.json', {})];

// Kursy z NBP: dolary na euro
const kurs = async w => (await (await fetch(`${NBP}/api/exchangerates/rates/a/${w}/?format=json`)).json()).rates[0].mid;
const naEuro = await kurs('usd') / await kurs('eur');
if (!(naEuro > .4 && naEuro < 2)) throw new Error('Dziwny kurs: ' + naEuro);

// 1. Karty, przy których grading w ogóle może się opłacać: angielskie, z zestawów od 2023 roku, bez zwykłych.
// Pusta rzadkość zostaje, bo baza nie podaje jej np. dla 30th Classic Collection.
const ZWYKLE = /^(common|uncommon|rare)$/i;
const wybrane = kat.filter(c => { const z = slo.zestawy[c[0]]; return z.sid && z.d >= '2023-01-01' && z.d <= dzis && !ZWYKLE.test(c[4]); }).map(c => ({ id: slo.zestawy[c[0]].id + '-' + c[1], w: c[8].map(v => slo.warianty[v[0]].split('/')[0]) }));

// 2. Cena surowa i numer produktu; odświeżam po 25 dniach
const tcg = o => { if (!o || typeof o !== 'object') return 0; for (const [k, v] of Object.entries(o)) { if (k === 'productId' && +v) return +v; const x = tcg(v); if (x) return x; } return 0; };
const kolejka = wybrane.filter(c => !S[c.id] || wiek(S[c.id][1]) > 25);
let bledy = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (kolejka.length && bledy < 30) {
    const c = kolejka.shift();
    try {
      const r = await fetch(`${TD}/v2/en/cards/${encodeURIComponent(c.id)}`, { headers: UA });
      if (r.ok) { const d = await r.json(), k = odczytajKarte(d), p = k.v[k.g], e = p && (srodek(p.n) || srodek(p.h)); S[c.id] = [e ? zl2(e.eur) : 0, dzis, tcg(d.pricing?.tcgplayer) || S[c.id]?.[2] || 0, S[c.id]?.[3] || '']; }
      else bledy++;
    } catch { bledy++; }
    await czekaj(ODSTEP / 4);
  }
}));

// 3. Kolejność: najpierw karty bez danych od najdroższej, potem najstarsze dane
const uz = D.uz?.m === dzis.slice(0, 7) ? D.uz : { m: dzis.slice(0, 7), n: 0 };
const ile = Math.max(0, Math.min(Number(arg('ile') || 110), MIESIECZNIE - uz.n));
const lista = wybrane.filter(c => S[c.id]?.[0] >= OD_CENY && !(S[c.id][3] && wiek(S[c.id][3]) < 90) && !(D.k[c.id] && wiek(D.k[c.id][7]) < 20))
  .sort((a, b) => !!D.k[a.id] - !!D.k[b.id] || (D.k[a.id] ? D.k[a.id][7].localeCompare(D.k[b.id][7]) : S[b.id][0] - S[a.id][0])).slice(0, ile);
// numer w stylu pokemontcg.io, gdy baza nie zna numeru TCGplayer: sv03.5-177 to sv3pt5-177
const zapas = id => id.replace(/^([a-z]+)0*(\d+)(?:\.(\d))?/, (_, a, n, p) => a + n + (p ? 'pt' + p : '')).replace(/-0+(?=\d)/, '-');

let nowe = 0, puste = 0, stop = '';
for (const c of lista) {
  const r = await fetch(`${PI}/api/prices/${S[c.id][2] || zapas(c.id)}`, { headers: { ...UA, 'X-API-Key': E.POKEINVEST_KEY } });
  if (r.status === 429 || r.status === 401 || r.status === 403) { stop = 'PokeInvest odmówił: ' + r.status; break; }
  uz.n++;
  const d = r.ok ? await r.json() : null, g = o => d?.graded?.find(x => x.grader === 'PSA' && String(x.grade) === o), a = g('10'), b = g('9'), p = d?.population;
  if (a?.median_usd > 0 && b?.median_usd > 0 && p?.psa_10 > 0 && p.psa_total >= MIN_OCENIONYCH) {
    D.k[c.id] = [zl2(a.median_usd * naEuro), zl2(b.median_usd * naEuro), a.sales ?? null, b.sales ?? null, Math.round(1e3 * p.psa_10 / p.psa_total) / 1e3, p.psa_total, S[c.id][0], dzis, c.w[0] || ''];
    S[c.id][3] = ''; nowe++;
  } else { S[c.id][3] = dzis; puste++; }
  await czekaj(ODSTEP);
}
for (const [id, x] of Object.entries(D.k)) if (S[id]?.[0]) x[6] = S[id][0];

await mkdir(wynik, { recursive: true });
await writeFile(wynik + '/grading.json', JSON.stringify({ v: 1, t: new Date().toISOString(), zrodlo: 'Prices by PokeInvest, https://www.pokeinvest.io', uz, k: D.k }));
await writeFile(wynik + '/surowe.json', JSON.stringify(S));
console.log(`Karty: ${wybrane.length} bez zwykłych, ${lista.length} w tej turze, nowe ceny PSA: ${nowe}, bez danych: ${puste}, razem w pliku: ${Object.keys(D.k).length}. Zapytania w tym miesiącu: ${uz.n} z ${MIESIECZNIE}.${bledy ? ' Błędy TCGdex: ' + bledy + '.' : ''}${stop ? ' ' + stop : ''}`);
if (stop && !nowe) process.exit(1);
