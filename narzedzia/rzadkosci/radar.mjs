// Przygotowuje dane „Radaru”: dla każdej karty wartej w USA co najmniej 10 dolarów linię ceny od lutego 2024 i zmianę ceny w Europie.
// Użycie: node narzedzia/rzadkosci/radar.mjs --zrodlo katalog/data/pokemon --wynik radar.json [--historia historia.json] [--europa katalog] [--ceny radar-ceny.json]
// Źródła te same co w ruch.mjs. Do pliku nie trafia żadna cena: linia pokazuje tylko zmiany, w krokach po 0,5%.
// Ceny w złotych strona bierze z cennika Cardmarket, który codziennie zapisuje narzedzia/cardmarket/zbierz.mjs.
// { v: 1, t: dzień ostatniej ceny w USA, e: w Europie, n: ile zapisów ma najdłuższa linia, x: produkty pominięte, bo ceny z Europy i z USA do siebie nie pasują
//   (zbierz.mjs dalej zapisuje ich cenę, żeby za tydzień sprawdzić je znowu), z: { zestaw: [[numer, 1 pokazuję + 2 sprawdzian, linia, produkt na Cardmarket, zmiana w Europie w miesiąc, w kwartał]] } }
import { writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { json, dzien, tekst, mediana, plik, wArchiwum } from './karty.mjs';
import { cena, swiezy } from './trendy.mjs';
import { zapiszLinie, DNI, SWIEZA } from '../../radar-licz.js';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; };
// RAZY: o ile razy stosunek ceny w Europie do ceny w USA może odbiegać od zwykłego, zanim uznam, że to ceny dwóch różnych wersji karty
const US0 = dzien('2024-02-08'), PROG = 10, RAZY = 8, KAT = fileURLToPath(new URL('../..', import.meta.url));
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
    const klucz = wArchiwum(z, zrodlo), K = (karty.get(i) || []).map(k => { const h = C[klucz(k[1])], w = h && WERSJE.find(w => h[w]), s = w ? h[w].filter(x => x[1] > 0) : []; return s.length > 3 && { nr: k[1], s, cm: zle[z.id]?.[k[1]]?.[1] || k[8].map(x => x[1]).find(Boolean) || 0 }; }).filter(Boolean);
    Z.push({ id: z.id, d: dzien(z.d), S, K }); for (const s of S) kon = Math.max(kon, s[s.length - 1][0]);
  });
  return { Z, kon };
}
// Europa: mediana zapisów z tygodnia wokół danego dnia, a gdy ich nie ma, z dwóch tygodni.
// Oba końce zmiany biorę z tego samego źródła: z własnego zapisu, a dopóki nie sięga tak daleko wstecz, z archiwum pokepoke-prices.
// Archiwum ma dla karty dwie ceny, zwykłą i foil, i jedna z nich bywa przypadkowa. Liczy się ta, która zgadza się z dzisiejszą ceną ze strony (CE).
function europa(CE) {
  const W = arg('historia') && existsSync(arg('historia')) ? json(arg('historia')) : null, D = [], C = new Map(), A = { normal: new Map(), foil: new Map() };
  const dod = (M, d, cm, c) => { if (c > 0) (M.get(cm) || M.set(cm, []).get(cm)).push([d, c]); };
  const kat = arg('europa') && join(arg('europa'), 'cardmarket');
  for (const rok of kat && existsSync(kat) ? readdirSync(kat).sort() : []) for (const f of readdirSync(join(kat, rok)).sort()) { const m = f.match(/^(\d{4}-\d\d-\d\d)\.json\.gz$/); if (m) D.push([dzien(m[1]), join(kat, rok, f)]); }
  const ost = L => Math.max(0, ...L) - 3, kW = ost(W?.d || []), kA = ost(D.map(x => x[0])), CEL = [kA, kA - 28, kA - 91];
  for (const [d, f] of D) if (CEL.some(c => Math.abs(c - d) <= 7)) for (const [cm, x] of Object.entries(JSON.parse(gunzipSync(readFileSync(f))))) for (const p in A) dod(A[p], d, +cm, x[p]);
  for (const [cm, L] of Object.entries(W?.c || {})) L.forEach((c, i) => dod(C, W.d[i], +cm, c));
  const w = (s, d) => { for (const o of [3, 7]) { const a = (s || []).filter(([t]) => Math.abs(t - d) <= o).map(x => x[1]); if (a.length) return mediana(a); } return 0; };
  function zmiana(cm, dni) {
    let a = w(C.get(cm), kW), b = w(C.get(cm), kW - dni);
    if (!a || !b) {
      const ce = CE[cm], [o, s] = Object.values(A).map(M => M.get(cm)).map(s => [Math.abs(Math.log(w(s, kA) / ce)), s]).sort((x, y) => (x[0] === x[0] ? x[0] : 99) - (y[0] === y[0] ? y[0] : 99))[0]; if (!(o < Math.log(1.5))) return null;
      a = w(s, kA); b = w(s, kA - dni); if (!a || !b) return null;
    }
    // dwa razy w miesiąc albo trzy razy w kwartał to prawie zawsze przypadkowa sprzedaż, a nie zmiana ceny
    return Math.abs(Math.log(a / b)) < Math.log(dni < 40 ? 2 : 3) ? Math.round(100 * a / b) - 100 : null;
  }
  return { kon: Math.max(kW, kA) + 3, zmiana };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { Z, kon } = zestawy(arg('zrodlo')); if (!kon) throw new Error('Brak cen z USA w ' + arg('zrodlo'));
  const CE = arg('ceny') && existsSync(arg('ceny')) ? json(arg('ceny')).c : {}, E = europa(CE), usd = k => k.s[k.s.length - 1][1];
  // ile razy cena w Europie różni się od zwykłego stosunku do ceny w USA
  const EU = new Map(Z.flatMap(s => s.K).filter(k => CE[k.cm] && usd(k) >= PROG).map(k => [k, CE[k.cm] / usd(k)])), zwykle = EU.size ? mediana([...EU.values()]) : 1, x = [], T = Math.floor((kon - US0) / DNI) + 1, D = Array.from({ length: T }, (_, i) => kon - DNI * (T - 1 - i)), z = {}; let pok = 0, spr = 0, zE = 0, rozne = 0;
  for (const s of Z) {
    const ok = D.map(d => swiezy(s, d)), W = [];
    for (const k of s.K) {
      const C = D.map((d, i) => ok[i] ? cena(k.s, d) : 0), a = C.findIndex(Boolean); if (a < 0) continue;
      const P = C.slice(a, a + SWIEZA).filter(Boolean), r = EU.get(k) / zwykle, zgodne = !(r > 0) || r > 1 / RAZY && r < RAZY, dzis = C[T - 1] >= PROG && zgodne, test = P.length > 3 && P.reduce((x, c) => x + c, 0) / P.length >= PROG; if (C[T - 1] >= PROG && !zgodne) { rozne++; x.push(k.cm); } if (!dzis && !test) continue;
      const em = dzis && k.cm ? E.zmiana(k.cm, 28) : null, ek = dzis && k.cm ? E.zmiana(k.cm, 91) : null, w = [k.nr, dzis + 2 * test, zapiszLinie(C.slice(a).map(c => c ? Math.log(c) : NaN)), k.cm];
      if (em !== null || ek !== null) w.push(em, ek); W.push(w); pok += dzis; spr += test; zE += ek !== null;
    }
    if (W.length) z[s.id] = W;
  }
  if (pok < 1500 || spr < 1000) throw new Error(`Tylko ${pok} kart do pokazania i ${spr} do sprawdzianu, zostawiam poprzednie dane`);
  const o = { v: 1, t: tekst(kon), e: E.kon > 3 ? tekst(E.kon) : '', n: T, x, z }; writeFileSync(arg('wynik'), JSON.stringify(o));
  console.log(`${arg('wynik')}: ceny do ${o.t}, Europa do ${o.e}; kart ${pok}, w sprawdzianie ${spr}, ze zmianą w Europie ${zE}, pominiętych przez niezgodne ceny ${rozne}, zestawów ${Object.keys(z).length}, ${(JSON.stringify(o).length / 1024).toFixed(0)} kB`);
}
