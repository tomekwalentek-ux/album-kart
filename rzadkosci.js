// Które rzadkości drożeją: nazwy, symbole i dane z pliku rzadkosci.json. Ekran jest w rzadkosci-widok.js.
// Plik liczy narzedzia/rzadkosci/policz.mjs. Zadanie „Rzadkości” powtarza to co miesiąc i zapisuje w gałęzi "dane-rzadkosci".
const ADRES = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane-rzadkosci/rzadkosci.json', DOBA = 864e5;

// s: gwiazdki przy numerze karty (c czarna, s srebrna, z złota); kr: krótka nazwa na tabliczkę pod kartą
export const ERY = {
  ex: {
    n: 'Era ex', lata: 'od 2023', baza: 'zestawów z 2023 roku', g: {
      DR: { n: 'Double rare', kr: 'Double', s: 'cc', o: 'Zwykła karta Pokémona ex. Przy numerze ma dwie czarne gwiazdki.' },
      UR: { n: 'Ultra rare', kr: 'Ultra', s: 'ss', o: 'Pokémon ex albo trener na całej karcie, na prostym tle. Dwie srebrne gwiazdki.' },
      IR: { n: 'Illustration rare', kr: 'Illustration', s: 'z', o: 'Ilustracja na całą kartę: Pokémon w lesie, w mieście albo w domu. Jedna złota gwiazdka.' },
      SIR: { n: 'Special illustration rare', kr: 'Special', s: 'zz', o: 'Ilustracja na całą kartę z Pokémonem ex albo trenerem. Dwie złote gwiazdki.' },
      HR: { n: 'Hyper rare', kr: 'Hyper', s: 'zzz', o: 'Cała karta w złocie, z trzema złotymi gwiazdkami. W serii Mega Evolution to Mega Hyper Rare.' }
    }
  },
  v: {
    n: 'Era V', lata: '2022', baza: 'zestawów od lutego 2022 do stycznia 2023', g: {
      V: { n: 'Pokémon V', kr: 'V', o: 'Zwykła karta z literą V przy nazwie.' },
      VMAX: { n: 'VMAX i VSTAR', kr: 'VMAX', o: 'Mocniejsza wersja karty V, z napisem VMAX albo VSTAR przy nazwie.' },
      FA: { n: 'Full art', kr: 'Full art', o: 'Pokémon V albo trener na całej karcie, na prostym tle. W bazie to Ultra Rare.' },
      SEC: { n: 'Secret rare', kr: 'Secret', o: 'Karty tęczowe i złote. Numer jest wyższy niż liczba kart w zestawie, np. 178/172.' },
      ALT: { n: 'Alternate art', kr: 'Alternate', o: 'Pokémon V w scenie na całą kartę. Z tego pomysłu wzięły się Special illustration rare.' },
      GAL: { n: 'Trainer i Galarian Gallery', kr: 'Gallery', o: 'Osobna galeria ilustracji w zestawie. Numer zaczyna się od TG albo GG.' }
    }
  }
};
// Symbole wszystkich rzadkości w albumie: o kółko, r romb, gwiazdki jak wyżej
const SYMBOLE = { Common: 'o', Uncommon: 'r', Rare: 'c', 'Holo Rare': 'c', 'Double rare': 'cc', 'Ultra Rare': 'ss', 'Illustration rare': 'z', 'Special illustration rare': 'zz', 'Hyper rare': 'zzz' };
export const symbol = r => SYMBOLE[r] || '';

const EX = { 'Double rare': 'DR', 'Ultra Rare': 'UR', 'Illustration rare': 'IR', 'Special illustration rare': 'SIR', 'Hyper rare': 'HR', 'Mega Hyper Rare': 'HR' };
const V = { 'Holo Rare V': 'V', 'Holo Rare VMAX': 'VMAX', 'Holo Rare VSTAR': 'VMAX', 'Ultra Rare': 'FA', 'Secret Rare': 'SEC' };
let D = null, alt = new Set();
// Do której rzadkości z wyścigu należy karta: [era, grupa] albo null
export function grupa(zestaw, id, rzadkosc) {
  if (/^(sv|me)\d/.test(zestaw) || zestaw === '30th') return EX[rzadkosc] ? ['ex', EX[rzadkosc]] : null;
  if (!/^swsh\d/.test(zestaw)) return null;
  const g = /(tg|gg)$/.test(zestaw) ? 'GAL' : alt.has(id) ? 'ALT' : V[rzadkosc];
  return g ? ['v', g] : null;
}

/* ---------- dane ---------- */
const liczby = a => Array.isArray(a) && a.every(Number.isFinite);
function dobre(d) {
  if (d?.v !== 1 || !/^\d{4}-\d\d$/.test(d.od) || !/^\d{4}-\d\d-\d\d$/.test(d.t) || !(d.ile > 11)) return null;
  for (const e in ERY) { const G = d.ery?.[e]?.grupy; if (!Array.isArray(G) || !G.length || !G.every(g => ERY[e].g[g.id] && liczby(g.os) && g.os.length === d.ile && Number.isFinite(g.n))) return null; }
  return d;
}
const przyjmij = d => { D = d; alt = new Set(d.alt || []); };
export const dane = () => D;
let trwa = null;
// Najpierw to, co jest pod ręką: plik ze strony albo nowszy, zapisany w tej przeglądarce
export const lokalne = ls => D ? Promise.resolve() : trwa ??= (async () => {
  const p = dobre(ls.get('rzadkosci')?.d);
  if (p) przyjmij(p);
  try { const r = await fetch('rzadkosci.json'), d = r.ok && dobre(await r.json()); if (d && (!D || d.t > D.t)) przyjmij(d); } catch { }
})().finally(() => { trwa = null; });
// Raz na dobę sprawdzam świeższy plik w gałęzi z danymi. Oddaje true, gdy przyszły nowe liczby.
export async function swieze(ls) {
  const p = ls.get('rzadkosci');
  if (Date.now() - p?.k < DOBA) return false;
  try {
    const r = await fetch(ADRES, { cache: 'no-cache' }), d = r.ok && dobre(await r.json()), nowe = !!d && (!D || d.t > D.t);
    if (nowe) przyjmij(d);
    ls.set('rzadkosci', { k: Date.now(), d: nowe ? d : p?.d }); return nowe;
  } catch { return false; }
}

export const grupy = e => D.ery[e].grupy;
export const jedna = (e, g) => grupy(e).find(x => x.id === g);
// zmiana ceny konkretnej karty w procentach; brak, gdy od premiery minęło za mało czasu
export const karty = (zestaw, nr) => { const x = D?.karty?.[zestaw]?.[nr]; return Number.isFinite(x) ? x : null; };
// miesiąc na osi: numer liczony od lutego 2024
const DOP = 'stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split(' '), MIA = 'styczeń luty marzec kwiecień maj czerwiec lipiec sierpień wrzesień październik listopad grudzień'.split(' ');
export function miesiac(i, dopelniacz) { const [r, m] = D.od.split('-').map(Number), x = r * 12 + m - 1 + i; return `${(dopelniacz ? DOP : MIA)[x % 12]} ${Math.floor(x / 12)}`; }
// numer miesiąca, w którym zaczyna się rok, albo -1
export function poczatekRoku(rok) { const [r, m] = D.od.split('-').map(Number), i = (rok - r) * 12 - m + 1; return i >= 0 && i < D.ile ? i : -1; }
export const lataOsi = () => { const [r, m] = D.od.split('-').map(Number), k = Math.floor((r * 12 + m - 2 + D.ile) / 12); return Array.from({ length: k - r + 1 }, (_, i) => r + i); };
// wartość między miesiącami, do płynnego ruchu słupków
export const wPunkcie = (os, p) => { const i = Math.min(os.length - 1, Math.max(0, Math.floor(p))), j = Math.min(os.length - 1, i + 1); return os[i] + (os[j] - os[i]) * (p - i); };
