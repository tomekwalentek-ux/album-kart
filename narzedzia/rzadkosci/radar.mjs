// Przygotowuje dane „Radaru”: dla każdej karty wartej w USA co najmniej 10 dolarów linię ceny od lutego 2024 i zmianę ceny w Europie.
// Użycie: node narzedzia/rzadkosci/radar.mjs --zrodlo katalog/data/pokemon --wynik radar.json [--historia historia.json] [--europa katalog]
// Źródła te same co w ruch.mjs. Do pliku nie trafia żadna cena: linia pokazuje tylko zmiany, w krokach po 0,5%.
// Ceny w złotych strona bierze z cennika Cardmarket, który codziennie zapisuje narzedzia/cardmarket/zbierz.mjs.
// { v: 1, t: dzień ostatniej ceny w USA, e: w Europie, n: ile zapisów ma najdłuższa linia, z: { zestaw: [[numer, 1 pokazuję + 2 sprawdzian, linia, produkt na Cardmarket, zmiana w Europie w miesiąc, w kwartał]] } }
import { writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { json, dzien, tekst, mediana, plik, numer } from './karty.mjs';
import { cena, swiezy } from './trendy.mjs';
import { zapiszLinie, DNI, SWIEZA } from '../../radar-licz.js';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; };
const US0 = dzien('2024-02-08'), PROG = 10, KAT = fileURLToPath(new URL('../..', import.meta.url));
// główna wersja karty; pierwsze edycje mają osobne, dużo wyższe ceny, więc ich tu nie mieszam
const WERSJE = ['holofoil', 'unlimited holofoil', 'normal', 'unlimited', 'reverse holofoil'];

export function zestawy(zrodlo) {
  const slo = json(join(KAT, 'slowniki.json')), { zle } = json(join(KAT, 'poprawki.json')), karty = new Map(), Z = []; let kon = 0;
  for (const k of json(join(KAT, 'karty.json'))) (karty.get(k[0]) || karty.set(k[0], []).get(k[0])).push(k);
  slo.zestawy.forEach((z, i) => {
    // promocje, energie i zestawy McDonald's nie mają jednej daty premiery, więc pomijam je tak samo jak w trendach
    if (/Promos|McDonald|Energy|Trainer Kit/i.test(z.n) || /^(sve|mee|miscp|pop\d)$/.test(z.id)) return;
    const f = join(zrodlo, plik(z.id) + '.json'); if (!existsSync(f)) return;
    const C = json(f).cards, S = Object.values(C).flatMap(w => Object.values(w)).map(s => s.filter(x => x[1] > 0)).filter(s => s.length > 3); if (!S.length) return;
    const K = (karty.get(i) || []).map(k => { const h = C[numer(k[1])], w = h && WERSJE.find(w => h[w]), s = w ? h[w].filter(x => x[1] > 0) : []; return s.length > 3 && { nr: k[1], s, cm: zle[z.id]?.[k[1]]?.[1] || k[8].map(x => x[1]).find(Boolean) || 0 }; }).filter(Boolean);
    Z.push({ id: z.id, d: dzien(z.d), S, K }); for (const s of S) kon = Math.max(kon, s[s.length - 1][0]);
  });
  return { Z, kon };
}
// Europa: mediana zapisów z tygodnia wokół danego dnia, a gdy ich nie ma, z dwóch tygodni
function europa() {
  const W = arg('historia') && existsSync(arg('historia')) ? json(arg('historia')) : null, D = [], C = new Map(), dod = (d, cm, c) => { if (c > 0) (C.get(cm) || C.set(cm, []).get(cm)).push([d, c]); };
  const kat = arg('europa') && join(arg('europa'), 'cardmarket');
  for (const rok of kat && existsSync(kat) ? readdirSync(kat).sort() : []) for (const f of readdirSync(join(kat, rok)).sort()) { const m = f.match(/^(\d{4}-\d\d-\d\d)\.json\.gz$/), d = m && dzien(m[1]); if (m && !(d >= W?.d[0])) D.push([d, join(kat, rok, f)]); }
  const kon = Math.max(0, W?.d[W.d.length - 1] || 0, ...D.map(x => x[0])) - 3, CEL = [kon, kon - 28, kon - 91];
  for (const [d, f] of D) if (CEL.some(c => Math.abs(c - d) <= 7)) for (const [cm, x] of Object.entries(JSON.parse(gunzipSync(readFileSync(f))))) dod(d, +cm, x.normal || x.foil);
  for (const [cm, L] of Object.entries(W?.c || {})) L.forEach((c, i) => dod(W.d[i], +cm, c));
  const w = (cm, d) => { const s = C.get(cm) || []; for (const o of [3, 7]) { const a = s.filter(([t]) => Math.abs(t - d) <= o).map(x => x[1]); if (a.length) return mediana(a); } return 0; };
  return { kon: kon + 3, zmiana: (cm, dni) => { const a = w(cm, kon), b = w(cm, kon - dni); return a && b ? Math.round(100 * a / b) - 100 : null; } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { Z, kon } = zestawy(arg('zrodlo')); if (!kon) throw new Error('Brak cen z USA w ' + arg('zrodlo'));
  const E = europa(), T = Math.floor((kon - US0) / DNI) + 1, D = Array.from({ length: T }, (_, i) => kon - DNI * (T - 1 - i)), z = {}; let pok = 0, spr = 0, zE = 0;
  for (const s of Z) {
    const ok = D.map(d => swiezy(s, d)), W = [];
    for (const k of s.K) {
      const C = D.map((d, i) => ok[i] ? cena(k.s, d) : 0), a = C.findIndex(Boolean); if (a < 0) continue;
      const P = C.slice(a, a + SWIEZA).filter(Boolean), dzis = C[T - 1] >= PROG, test = P.length > 3 && P.reduce((x, c) => x + c, 0) / P.length >= PROG; if (!dzis && !test) continue;
      const em = dzis && k.cm ? E.zmiana(k.cm, 28) : null, ek = dzis && k.cm ? E.zmiana(k.cm, 91) : null, w = [k.nr, dzis + 2 * test, zapiszLinie(C.slice(a).map(c => c ? Math.log(c) : NaN)), k.cm];
      if (em !== null || ek !== null) w.push(em, ek); W.push(w); pok += dzis; spr += test; zE += ek !== null;
    }
    if (W.length) z[s.id] = W;
  }
  if (pok < 1500 || spr < 1000) throw new Error(`Tylko ${pok} kart do pokazania i ${spr} do sprawdzianu, zostawiam poprzednie dane`);
  const o = { v: 1, t: tekst(kon), e: E.kon > 3 ? tekst(E.kon) : '', n: T, z }; writeFileSync(arg('wynik'), JSON.stringify(o));
  console.log(`${arg('wynik')}: ceny do ${o.t}, Europa do ${o.e}; kart ${pok}, w sprawdzianie ${spr}, ze zmianą w Europie ${zE}, zestawów ${Object.keys(z).length}, ${(JSON.stringify(o).length / 1024).toFixed(0)} kB`);
}
