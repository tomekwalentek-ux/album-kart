// Liczy, które rzadkości drożeją: z historii cen TCGplayer robi mały plik dla strony (rzadkosci.json).
// Użycie: node narzedzia/rzadkosci/policz.mjs --zrodlo katalog/data/pokemon --wynik rzadkosci.json
// Źródło: https://github.com/novaoc/rarebox-price-history (ceny TCGplayer przez https://tcgcsv.com).
// Do pliku trafiają tylko wyliczone procenty, bez cen poszczególnych kart.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = n => process.argv[process.argv.indexOf('--' + n) + 1], ZR = arg('zrodlo'), WY = arg('wynik');
const KAT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), json = f => JSON.parse(readFileSync(f, 'utf8'));
const slo = json(join(KAT, 'slowniki.json')), karty = json(join(KAT, 'karty.json'));

const dzien = s => Math.round(Date.parse(s) / 864e5), tekst = n => new Date(n * 864e5).toISOString().slice(0, 10);
const mediana = a => { const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
const proc = x => Math.round(x * 100);

// Początek wspólnej osi: pierwszy miesiąc, dla którego archiwum ma ceny
const START = '2024-02', PO_PREMIERZE = 90, MIN_DNI = 150;
// Baza wyścigu: zestawy, które w lutym 2024 miały za sobą pierwsze tygodnie po premierze
const BAZA = { ex: ['2023-01-31', '2023-11-30'], v: ['2022-01-01', '2023-01-31'] };

// nazwy plików w archiwum: sv03.5 → sv3pt5, me02 → me2; kilka zestawów ma własne skróty
const WLASNE = { 'sv10.5b': 'zsv10pt5', 'sv10.5w': 'rsv10pt5', 'swsh10.5': 'pgo', 'swsh4.5sv': 'swsh45sv', 'swsh4.5': 'swsh45', 'swsh3.5': 'swsh35', '30th': 'me55' };
const plik = id => WLASNE[id] || id.replace(/^(sv|me)0(\d)/, '$1$2').replace(/^(swsh\d+|sv\d+|me\d+)\.5/, '$1pt5');
const numer = n => n.toLowerCase().replace(/^([a-z]*)0+(?=\d)/, '$1');

const era = z => /^(sv|me)\d/.test(z.id) || z.id === '30th' ? 'ex' : /^swsh\d/.test(z.id) ? 'v' : '';
const EX = { 'Double rare': 'DR', 'Ultra Rare': 'UR', 'Illustration rare': 'IR', 'Special illustration rare': 'SIR', 'Hyper rare': 'HR', 'Mega Hyper Rare': 'HR' };
const V = { 'Holo Rare V': 'V', 'Holo Rare VMAX': 'VMAX', 'Holo Rare VSTAR': 'VMAX', 'Ultra Rare': 'FA', 'Secret Rare': 'SEC' };
// Alternate art nie ma w bazie własnej rzadkości. To druga z rzędu karta V albo VMAX tego samego Pokémona i tej samej rzadkości.
const drugaV = (k, p) => p && p[2] === k[2] && p[4] === k[4] && /^(Ultra|Secret) Rare$/.test(k[4]) && / V(MAX)?$/.test(k[2]);
const grupa = (z, k, p) => era(z) === 'ex' ? EX[k[4]] : /(tg|gg)$/.test(z.id) ? 'GAL' : drugaV(k, p) ? 'ALT' : V[k[4]];

// Cena około danego dnia: mediana zapisów z sześciu tygodni, a gdy ich nie ma, ostatni zapis z dwóch miesięcy wstecz
function cena(s, d) {
  const x = s.filter(([t]) => Math.abs(t - d) <= 21).map(p => p[1]);
  if (x.length) return mediana(x);
  const w = s.filter(([t]) => t >= d - 60 && t < d);
  return w.length ? w[w.length - 1][1] : null;
}
const zmiana = (k, a, b) => { const x = cena(k.s, a), y = cena(k.s, b); return x && y ? y / x - 1 : null; };

const K = [], alt = [], brak = [];
slo.zestawy.forEach((z, zi) => {
  if (!era(z)) return;
  const f = join(ZR, plik(z.id) + '.json'), H = existsSync(f) ? json(f).cards : null;
  if (!H && z.d >= '2021-12-31') brak.push(z.id);
  let p = null;
  for (const k of karty.filter(k => k[0] === zi).sort((a, b) => a[1].length - b[1].length || (a[1] < b[1] ? -1 : 1))) {
    const g = grupa(z, k, p), id = z.id + '-' + k[1]; p = k;
    if (g === 'ALT') alt.push(id);
    const h = H?.[numer(k[1])], s = h && (h.holofoil || h.normal);
    if (g && s?.length && z.d >= '2021-12-31') K.push({ id, z: z.id, nr: k[1], d: dzien(z.d), pr: z.d, era: era(z), g, s: s.filter(x => x[1] > 0) });
  }
});
if (!K.length) throw new Error('Brak danych w ' + ZR);
const ost = Math.max(...K.map(k => k.s[k.s.length - 1]?.[0] || 0));

// Miesiące od lutego 2024 do ostatniego pełnego; każdy liczę około 25. dnia
const M = [];
for (let [r, m] = START.split('-').map(Number); ; m === 12 ? (r++, m = 1) : m++) { const x = `${r}-${String(m).padStart(2, '0')}`; if (dzien(x + '-28') > ost) break; M.push(x); }
const D = M.map(m => dzien(m + '-25')), A = D[0], B = D[D.length - 1];
const odKiedy = k => Math.max(A, k.d + PO_PREMIERZE);

const wynik = { v: 1, t: tekst(ost), od: START, ile: M.length, ery: {}, karty: {}, alt };
for (const [e, G] of [['ex', ['DR', 'UR', 'IR', 'SIR', 'HR']], ['v', ['V', 'VMAX', 'FA', 'SEC', 'ALT', 'GAL']]]) {
  const wEra = K.filter(k => k.era === e), baza = wEra.filter(k => k.pr >= BAZA[e][0] && k.pr <= BAZA[e][1]);
  wynik.ery[e] = {
    zestawy: [...new Set([...baza].sort((a, b) => a.d - b.d).map(k => k.z))],
    grupy: G.map(g => {
      const L = baza.filter(k => k.g === g).map(k => ({ k, z: zmiana(k, A, B) })).filter(x => x.z !== null);
      const os = D.map(d => { const x = L.map(({ k }) => zmiana(k, A, d)).filter(x => x !== null); return Math.round(100 * (1 + mediana(x))); });
      if (!os.every(Number.isFinite)) throw new Error(`Za mało cen: ${e} ${g}`);
      // Po roku, dwóch i trzech od kupna trzy miesiące po premierze; tylko gdy tyle czasu minęło w co najmniej trzech zestawach
      const lata = [1, 2, 3].map(n => {
        const x = wEra.filter(k => k.g === g && k.d + PO_PREMIERZE >= A - 30 && k.d + PO_PREMIERZE + 365.25 * n <= ost).map(k => ({ z: k.z, r: zmiana(k, k.d + PO_PREMIERZE, Math.round(k.d + PO_PREMIERZE + 365.25 * n)) })).filter(x => x.r !== null);
        return x.length >= 8 && new Set(x.map(y => y.z)).size >= 3 ? [100 + proc(mediana(x.map(y => y.r))), x.length, x.filter(y => y.r > 0).length] : null;
      }).filter(Boolean);
      const zest = [...new Set([...wEra].sort((a, b) => a.d - b.d).map(k => k.z))].map(z => {
        const x = wEra.filter(k => k.z === z && k.g === g && B - odKiedy(k) >= MIN_DNI).map(k => zmiana(k, odKiedy(k), B)).filter(x => x !== null);
        return x.length >= 3 ? [z, proc(mediana(x)), x.length] : null;
      }).filter(Boolean);
      // rekordziści: bez kart za grosze, bo skok z 5 na 20 centów nic nie znaczy
      const rek = L.filter(({ k, z }) => z > 0 && cena(k.s, A) >= 1).sort((a, b) => b.z - a.z).slice(0, 8).map(({ k, z }) => [k.id, proc(z)]);
      return { id: g, n: L.length, wzrost: L.filter(x => x.z > 0).length, spadek: L.filter(x => x.z < 0).length, os, lata, zest, rek };
    })
  };
}
// Zmiana każdej rzadszej karty od trzech miesięcy po premierze, a starszych od lutego 2024
for (const k of K) { const a = odKiedy(k), z = B - a >= MIN_DNI ? zmiana(k, a, B) : null; if (z !== null) (wynik.karty[k.z] ??= {})[k.nr] = proc(z); }

writeFileSync(WY, JSON.stringify(wynik));
console.log(`${WY}: ${K.length} kart, ${M[0]} do ${M[M.length - 1]}, ceny do ${wynik.t}, ${(JSON.stringify(wynik).length / 1024).toFixed(1)} kB${brak.length ? '; brak w archiwum: ' + brak.join(', ') : ''}`);
for (const [e, x] of Object.entries(wynik.ery)) for (const g of x.grupy) console.log(e, g.id.padEnd(5), `n ${g.n}, wzrost ${g.wzrost}, teraz ${g.os[g.os.length - 1]}, lata ${g.lata.map(l => l[0]).join(' ') || '-'}, zestawów ${g.zest.length}, rekord ${g.rek[0]?.join(' ')}`);
