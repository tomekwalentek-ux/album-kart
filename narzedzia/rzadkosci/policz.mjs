// Liczy, które rzadkości drożeją: z historii cen TCGplayer robi mały plik dla strony (rzadkosci.json).
// Użycie: node narzedzia/rzadkosci/policz.mjs --zrodlo katalog/data/pokemon --wynik rzadkosci.json
// Źródło: https://github.com/novaoc/rarebox-price-history (ceny TCGplayer przez https://tcgcsv.com).
// Do pliku trafiają tylko wyliczone procenty, bez cen poszczególnych kart.
import { writeFileSync } from 'node:fs';
import { wczytaj, dzien, tekst, mediana } from './karty.mjs';

const arg = n => process.argv[process.argv.indexOf('--' + n) + 1], ZR = arg('zrodlo'), WY = arg('wynik');
const proc = x => Math.round(x * 100);

// Początek wspólnej osi: pierwszy miesiąc, dla którego archiwum ma ceny
const START = '2024-02', PO_PREMIERZE = 90, MIN_DNI = 150;
// Baza wyścigu: zestawy, które w lutym 2024 miały za sobą pierwsze tygodnie po premierze
const BAZA = { ex: ['2023-01-31', '2023-11-30'], v: ['2022-01-01', '2023-01-31'] };

// Cena około danego dnia: mediana zapisów z sześciu tygodni, a gdy ich nie ma, ostatni zapis z dwóch miesięcy wstecz
function cena(s, d) {
  const x = s.filter(([t]) => Math.abs(t - d) <= 21).map(p => p[1]);
  if (x.length) return mediana(x);
  const w = s.filter(([t]) => t >= d - 60 && t < d);
  return w.length ? w[w.length - 1][1] : null;
}
const zmiana = (k, a, b) => { const x = cena(k.s, a), y = cena(k.s, b); return x && y ? y / x - 1 : null; };

const { K: wszystkie, alt, brak } = wczytaj(ZR), K = wszystkie.filter(k => k.s.length);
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
