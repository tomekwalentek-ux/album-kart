// Zbiera ceny kart z oceną PSA (PokeInvest) i ceny surowych kart (Cardmarket przez TCGdex).
// Użycie: POKEINVEST_KEY=... node narzedzia/grading/zbierz.mjs --wynik katalog [--poprzednie katalog] [--ile 110]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { odczytajKarte, srodek } from '../../ceny.js';

const E = process.env, arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const PI = E.POKEINVEST_BAZA || 'https://www.pokeinvest.io', TD = E.TCGDEX_BAZA || 'https://api.tcgdex.net', NBP = E.NBP_BAZA || 'https://api.nbp.pl';
const MIESIECZNIE = 495, OD_CENY = 8, ODSTEP = Number(E.ODSTEP ?? 300), MIN_OCENIONYCH = 30, DNI = 864e5;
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
const wybrane = kat.filter(c => { const z = slo.zestawy[c[0]]; return z.sid && z.d >= '2023-01-01' && z.d <= dzis && !ZWYKLE.test(c[4]); }).map(c => ({ id: slo.zestawy[c[0]].id + '-' + c[1], nazwa: c[2], nr: c[1], z: slo.zestawy[c[0]], w: c[8].map(v => slo.warianty[v[0]].split('/')[0]) }));

// 2. Cena surowa i numer produktu; odświeżam po 25 dniach
const tcg = o => { if (!o || typeof o !== 'object') return 0; for (const [k, v] of Object.entries(o)) { if (k === 'productId' && +v) return +v; const x = tcg(v); if (x) return x; } return 0; };
const kolejka = wybrane.filter(c => !S[c.id] || wiek(S[c.id][1]) > 25);
let bledy = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (kolejka.length && bledy < 30) {
    const c = kolejka.shift();
    try {
      const r = await fetch(`${TD}/v2/en/cards/${encodeURIComponent(c.id)}`, { headers: UA });
      if (r.ok) { const d = await r.json(), k = odczytajKarte(d), p = k.v[k.g], e = p && (srodek(p.n) || srodek(p.h)); S[c.id] = [e ? zl2(e.eur) : 0, dzis, tcg(d.pricing?.tcgplayer) || S[c.id]?.[2] || 0, S[c.id]?.[3] || '', S[c.id]?.[4] || '']; }
      else bledy++;
    } catch { bledy++; }
    await czekaj(ODSTEP / 4);
  }
}));

// 3. Kolejność: najpierw karty bez danych od najdroższej, potem najstarsze dane
const uz = D.uz?.m === dzis.slice(0, 7) ? D.uz : { m: dzis.slice(0, 7), n: 0 };
const ile = Math.max(0, Math.min(Number(arg('ile') || 110), MIESIECZNIE - uz.n));
const lista = wybrane.filter(c => S[c.id]?.[0] >= OD_CENY && !(S[c.id][3] && S[c.id][4] && wiek(S[c.id][3]) < 45) && !(D.k[c.id] && wiek(D.k[c.id][7]) < 20))
  .sort((a, b) => !!D.k[a.id] - !!D.k[b.id] || (D.k[a.id] ? D.k[a.id][7].localeCompare(D.k[b.id][7]) : S[b.id][0] - S[a.id][0]));
// PokeInvest nie zna części numerów TCGplayer. Wtedy szukam karty po nazwie, zestawie i numerze; wyszukiwarka nie zużywa limitu.
// Karty z 30th Classic Collection mają u nich numer z pierwszego wydania, więc tam numeru nie porównuję, ale nazwa musi być jedyna.
const plaski = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), nrK = s => String(s).split('/')[0].replace(/^0+(?=\d)/, '').toLowerCase();
async function szukaj(c) {
  const klasyk = c.z.id === '30th-c', zestaw = klasyk ? '30th Celebration' : c.z.n, moj = plaski(zestaw);
  const r = await fetch(`${PI}/api/search?q=${encodeURIComponent(`${c.nazwa} ${zestaw}${klasyk ? '' : ' ' + c.nr}`)}`, { headers: UA });
  if (!r.ok) return '';
  const L = ((await r.json()).cards || []).filter(x => {
    const m = /^(.*?)(?:\s*#\s*(\S+))?$/.exec(x.name), ich = plaski(x.set).replace(/^pokemon /, ''), stosunek = x.ungraded_usd * naEuro / S[c.id][0];
    return !/\[/.test(x.name) && plaski(m[1]) === plaski(c.nazwa) && (klasyk || nrK(m[2] ?? x.number ?? '') === nrK(c.nr)) && (ich.includes(moj) || moj.includes(ich) || /promo/.test(ich) && /promo/.test(moj)) && stosunek > 1 / 3 && stosunek < 3;
  });
  return L.length === 1 ? L[0].id : '';
}

const naStart = uz.n; let nowe = 0, puste = 0, znalezione = 0, stop = '';
const zapytaj = async id => {
  const r = await fetch(`${PI}/api/prices/${id}`, { headers: { ...UA, 'X-API-Key': E.POKEINVEST_KEY } });
  if ([401, 403, 429].includes(r.status)) { stop = 'PokeInvest odmówił: ' + r.status; return null; }
  uz.n = Math.max(uz.n + 1, +r.headers.get('x-calls-used') || 0);
  return r.ok ? r.json() : null;
};
for (const c of lista) {
  if (uz.n >= MIESIECZNIE || uz.n - naStart >= ile) break;
  const s = S[c.id]; let d = null;
  if (/^pi_/.test(s[4])) d = await zapytaj(s[4]);
  else {
    if (s[2] && !s[3]) d = await zapytaj(s[2]);
    if (!d && !stop) { s[4] = await szukaj(c) || '-'; if (s[4] !== '-') { znalezione++; if (uz.n < MIESIECZNIE) d = await zapytaj(s[4]); } }
  }
  if (stop) break;
  const g = o => d?.graded?.find(x => x.grader === 'PSA' && String(x.grade) === o), a = g('10'), b = g('9'), p = d?.population, sprzedazy = x => x.basis === 'last' ? 1 : x.sales ?? null;
  if (a?.median_usd > 0 && b?.median_usd > 0 && p?.psa_10 > 0 && p.psa_total >= MIN_OCENIONYCH) {
    D.k[c.id] = [zl2(a.median_usd * naEuro), zl2(b.median_usd * naEuro), sprzedazy(a), sprzedazy(b), Math.round(1e3 * p.psa_10 / p.psa_total) / 1e3, p.psa_total, s[0], dzis, c.w[0] || ''];
    s[3] = ''; nowe++;
  } else { s[3] = dzis; s[4] ||= '-'; puste++; if (d) console.log('Brak kompletu:', c.id, c.nazwa, 'PSA 10', !!a, 'PSA 9', !!b, 'ocenionych', p?.psa_total); }
  await czekaj(ODSTEP);
}
for (const [id, x] of Object.entries(D.k)) if (S[id]?.[0]) x[6] = S[id][0];

await mkdir(wynik, { recursive: true });
await writeFile(wynik + '/grading.json', JSON.stringify({ v: 1, t: new Date().toISOString(), zrodlo: 'Prices by PokeInvest, https://www.pokeinvest.io', uz, k: D.k }));
await writeFile(wynik + '/surowe.json', JSON.stringify(S));
console.log(`Karty: ${wybrane.length} bez zwykłych, ${nowe + puste} w tej turze, ${lista.length - nowe - puste} czeka, nowe ceny PSA: ${nowe}, bez danych: ${puste}, odnalezione po nazwie: ${znalezione}, razem w pliku: ${Object.keys(D.k).length}. Zapytania w tym miesiącu: ${uz.n} z ${MIESIECZNIE}.${bledy ? ' Błędy TCGdex: ' + bledy + '.' : ''}${stop ? ' ' + stop : ''}`);
if (stop && !nowe) process.exit(1);
