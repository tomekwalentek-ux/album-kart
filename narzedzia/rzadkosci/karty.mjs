// Karty z wyścigu rzadkości: do jakiej rzadkości należą, jaki mają plik z cenami w USA i jaki produkt na Cardmarket.
// Korzystają z tego policz.mjs, ruch.mjs, trendy.mjs i narzedzia/cardmarket/zbierz.mjs.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KAT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const json = f => JSON.parse(readFileSync(f, 'utf8'));
export const dzien = s => Math.round(Date.parse(s) / 864e5), tekst = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const mediana = a => { const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

// nazwy plików w archiwum: sv03.5 → sv3pt5, me02 → me2; kilka zestawów ma własne skróty
const WLASNE = { 'sv10.5b': 'zsv10pt5', 'sv10.5w': 'rsv10pt5', 'swsh10.5': 'pgo', 'swsh4.5sv': 'swsh45sv', 'swsh4.5': 'swsh45', 'swsh3.5': 'swsh35', '30th': 'me55', '30th-c': 'me55c', 'sm3.5': 'sm35', 'sm7.5': 'sm75', cel25cc: 'cel25c', lc: 'base6' };
export const plik = id => WLASNE[id] || id.replace(/^(sv|me)0(\d)/, '$1$2').replace(/^(swsh\d+|sv\d+|me\d+)\.5/, '$1pt5');
export const numer = n => n.toLowerCase().replace(/^([a-z]*)0+(?=\d)/, '$1');
// W kolekcjach przedruków karta ma w archiwum numer z pierwszego wydania (Charizard 001/030 to tam 4), więc szukam jej po numerze produktu
// TCGplayer. Gdy ten sam numer mają dwie karty, archiwum trzyma cenę tylko jednej z nich albo miesza obie, dlatego takich kart nie biorę.
const PRZEDRUKI = new Set(['30th-c', 'cel25cc']);
export function wArchiwum(z, zrodlo) {
  if (!PRZEDRUKI.has(z.id)) return numer;
  const f = join(zrodlo, '..', '..', 'maps', 'products', 'pokemon', plik(z.id) + '.json'), M = existsSync(f) ? json(f) : {}, ile = {};
  for (const [nr, inna] of Object.values(M)) if (!inna) ile[nr] = (ile[nr] || 0) + 1;
  return n => { const [nr, inna] = M[z.tp?.[n]] || []; return nr && !inna && ile[nr] === 1 ? nr : ''; };
}

const era = z => /^(sv|me)\d/.test(z.id) || z.id === '30th' ? 'ex' : /^swsh\d/.test(z.id) ? 'v' : '';
const EX = { 'Double rare': 'DR', 'Ultra Rare': 'UR', 'Illustration rare': 'IR', 'Special illustration rare': 'SIR', 'Hyper rare': 'HR', 'Mega Hyper Rare': 'HR' };
const V = { 'Holo Rare V': 'V', 'Holo Rare VMAX': 'VMAX', 'Holo Rare VSTAR': 'VMAX', 'Ultra Rare': 'FA', 'Secret Rare': 'SEC' };
// Alternate art nie ma w bazie własnej rzadkości. To druga z rzędu karta V albo VMAX tego samego Pokémona i tej samej rzadkości.
const drugaV = (k, p) => p && p[2] === k[2] && p[4] === k[4] && /^(Ultra|Secret) Rare$/.test(k[4]) && / V(MAX)?$/.test(k[2]);
const grupa = (z, k, p) => era(z) === 'ex' ? EX[k[4]] : /(tg|gg)$/.test(z.id) ? 'GAL' : drugaV(k, p) ? 'ALT' : V[k[4]];

// zrodlo: katalog z historią cen w USA; bez niego karty mają tylko numer produktu na Cardmarket
export function wczytaj(zrodlo) {
  const slo = json(join(KAT, 'slowniki.json')), wszystkie = json(join(KAT, 'karty.json')), { zle } = json(join(KAT, 'poprawki.json')), K = [], alt = [], brak = [];
  slo.zestawy.forEach((z, zi) => {
    if (!era(z)) return;
    const f = zrodlo && join(zrodlo, plik(z.id) + '.json'), H = f && existsSync(f) ? json(f).cards : null;
    if (zrodlo && !H && z.d >= '2021-12-31') brak.push(z.id);
    let p = null;
    for (const k of wszystkie.filter(k => k[0] === zi).sort((a, b) => a[1].length - b[1].length || (a[1] < b[1] ? -1 : 1))) {
      const g = grupa(z, k, p), id = z.id + '-' + k[1]; p = k;
      if (g === 'ALT') alt.push(id);
      if (!g || z.d < '2021-12-31') continue;
      const h = H?.[numer(k[1])], s = (h && (h.holofoil || h.normal) || []).filter(x => x[1] > 0);
      K.push({ id, z: z.id, nr: k[1], d: dzien(z.d), pr: z.d, era: era(z), g, s, cm: zle[z.id]?.[k[1]]?.[1] || k[8].map(x => x[1]).find(Boolean) || 0 });
    }
  });
  return { K, alt, brak };
}
