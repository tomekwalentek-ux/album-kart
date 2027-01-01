// Liczy trzy trendy cen, minimalny, optymalny i maksymalny, na miesiąc, kwartał i rok, osobno dla ośmiu grup wiekowych kart.
// Użycie: node narzedzia/rzadkosci/trendy.mjs --zrodlo katalog/data/pokemon --wynik katalog [--zapis dotychczasowy trendy-zapis.json]
// --zrodlo: https://github.com/novaoc/rarebox-price-history (TCGplayer, ceny w USA od lutego 2024)
// Powstają dwa pliki: trendy.json dla strony i trendy-zapis.json, czyli zapis wszystkich pokazanych prognoz. Gdy mija ich termin,
// skrypt dopisuje prawdziwy wynik, a strona pokazuje, ile prognoz się sprawdziło. Zapisu nie da się odtworzyć, więc nie wolno go zgubić.
//
// Jak to działa. „Typowa karta” to mediana kart wartych w dniu startu co najmniej 10 dolarów.
// Miesiąc: średnia z dwóch metod. Pierwsza patrzy na tempo z ostatnich 4 i 13 tygodni (regresja na zestawach w tym samym wieku),
//   a jej widełki biorą się z tego, jak myliła się wcześniej. Druga to rozkład tego, co działo się dotąd z kartami w tym wieku.
// Kwartał: tak samo dla kart od 7 lat. Dla młodszych tempo niczego w testach nie dawało, więc zostaje sam rozkład.
// Rok: scenariusz. Własne dane obejmują tylko hossę od 2024 roku, dlatego dochodzi bessa z lat 2021–2023 z danych CardTrack.
// Minimalny i maksymalny to granice, za które wynik wychodził w 1 przypadku na 10 z każdej strony.
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { json, dzien, tekst, plik, numer } from './karty.mjs';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; };
const US0 = dzien('2024-02-08'), ROK = 365.25, PROG = Math.log(10), H = { m: 4, k: 13, r: 52 };
// [nazwa, wiek od, do (lata), wiek zestawów, na których uczy się regresja]
const GRUPY = [['0', 0, 1, 0, 1.3], ['1', 1, 2, .8, 2.5], ['2', 2, 4, 1.5, 4.5], ['4', 4, 7, 3.5, 7.5], ['7', 7, 10, 6, 11], ['10', 10, 15, 9, 16], ['15', 15, 24, 14, 25], ['24', 24, 40, 22, 40]];
// Bessa, styczeń 2021 – styczeń 2024: zmiana miesięczna w procentach. CardTrack, Pokémon card price seasonality, CC BY 4.0,
// https://cardtrack.com/data/seasonality. Koszyk ważony wartością (dla kart od 4 lat) i typowa karta z zestawów od 2020 roku (dla młodszych).
const KOSZYK = [-7.9, 1, -4.6, -2.7, -5.3, -1.5, -2.6, -2.8, -1.1, -1.2, .5, -1, .5, -2.5, 1.4, 1.7, -1.1, -3.7, -.2, .1, -2.3, -1.7, -1.7, 3.2, -1.6, 2.1, -.1, 1.6, -1, -.7, -2.6, .4, -1.2, .2, .6, 2, -.9];
const NOWE = [-1.6, -5.5, -3, -1.9, -3.2, -4.5, -7.8, -4.5, -2.9, -7.2, -2.8, .5, -2.5, -3.5, -1.6, 5.8, -7.6, -6.1, -2.7, -1.1, 1.1, -3.6, -2.8, 4.7, -5.2, -2, -5.5, -.6, -2.2, -5, -2.4, -2.2, -4.6, -.8, -1.8, 1.6, -5.4];
// dalszy ciąg tych samych serii jest potrzebny tylko do okresów, które zaczęły się w bessie, a skończyły później
const KOSZYK_DALEJ = [1.1, 3.4, 2.9, -.4, .4, -1.4, -.2, 3.4, 2.3, 3.3, 7.5], NOWE_DALEJ = [-1.1, 2.3, 3.1, -2.1, -1.9, -3.1, .2, 0, 1.5, 1, 13.9];
// kwantyl 90% rozkładu t Studenta, do poprawki na małą liczbę niezależnych okresów: [stopnie swobody, wartość]
const T90 = [[.8, 4.0633], [1, 3.0777], [1.5, 2.1964], [2, 1.8856], [3, 1.6377], [4, 1.5332], [5, 1.4759], [7, 1.4149], [10, 1.3722], [15, 1.3406], [20, 1.3253], [30, 1.3104], [50, 1.2987], [100, 1.2901], [1000, 1.2824]];

/* ---------- statystyka ---------- */
const rosnaco = a => Float64Array.from(a).sort();
const med = a => { if (!a.length) return NaN; const s = rosnaco(a), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
const kwantyle = (a, Q = [.1, .5, .9]) => { const s = rosnaco(a); return Q.map(q => { const x = q * (s.length - 1), i = Math.floor(x); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (x - i); }); };
// kwantyle z wagami: każda wartość leży w środku swojego odcinka wagi
function wazone(X, W, Q = [.1, .5, .9]) {
  const o = X.map((x, i) => [x, W[i]]).sort((a, b) => a[0] - b[0]), S = W.reduce((s, w) => s + w, 0); let c = 0; const C = o.map(([, w]) => { c += w; return (c - w / 2) / S; });
  return Q.map(q => { const i = C.findIndex(v => v >= q); return i < 0 ? o[o.length - 1][0] : !i ? o[0][0] : o[i - 1][0] + (o[i][0] - o[i - 1][0]) * (q - C[i - 1]) / (C[i] - C[i - 1]); });
}
function t90(df) { const i = T90.findIndex(([d]) => d >= df); if (i < 0) return T90[T90.length - 1][1]; if (!i) return T90[0][1]; const [a, x] = T90[i - 1], [b, y] = T90[i]; return x + (y - x) * (1 / df - 1 / a) / (1 / b - 1 / a); }
// Kolejne tygodnie startu zachodzą na siebie, więc 90 tygodni to ledwie 7 niezależnych kwartałów. Im ich mniej, tym szersze widełki.
function poprawka(tyg, h) { const n = Math.max(1.5, tyg / h); return n > 1.8 ? Math.min(3, t90(Math.max(.8, n - 1)) / 1.2815515655 * Math.sqrt(1 + 1 / n)) : 3; }
const poszerz = ([a, b, c], f) => [b - (b - a) * f, b, b + (c - b) * f];
function rozwiaz3(A, b) {
  const M = A.map((w, i) => [...w, b[i]]);
  for (let i = 0; i < 3; i++) { let p = i; for (let j = i + 1; j < 3; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = i + 1; j < 3; j++) { const f = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k]; } }
  const x = [0, 0, 0]; for (let i = 2; i >= 0; i--) { let s = M[i][3]; for (let k = i + 1; k < 3; k++) s -= M[i][k] * x[k]; x[i] = s / M[i][i]; } return x;
}
// Regresja odporna na wyskoki (wagi Hubera): zmiana = b0 + b1·ostatnie 4 tygodnie + b2·ostatnie 13 tygodni
function regresja(R) {
  const w = new Float64Array(R.length).fill(1); let B;
  for (let krok = 0; krok < 9; krok++) {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
    R.forEach((r, i) => { const x = [1, r.m4, r.m13]; for (let j = 0; j < 3; j++) { b[j] += w[i] * x[j] * r.y; for (let k = 0; k < 3; k++) A[j][k] += w[i] * x[j] * x[k]; } });
    B = rozwiaz3(A, b); if (krok === 8) break;
    const e = R.map(r => Math.abs(r.y - B[0] - B[1] * r.m4 - B[2] * r.m13)), s = 1.4826 * med(e) + 1e-6;
    e.forEach((v, i) => { w[i] = Math.min(1, 1.5 * s / Math.max(v, 1e-9)); });
  }
  return B;
}

/* ---------- ceny ---------- */
// Każda wersja karty (zwykła, holo, reverse) to osobna seria. Promocje, energie i zestawy McDonald's pomijam: nie mają jednej daty premiery.
export function ceny(zrodlo) {
  const kat = fileURLToPath(new URL('../..', import.meta.url)), slo = json(join(kat, 'slowniki.json')), karty = new Map(), Z = []; let kon = 0;
  for (const k of json(join(kat, 'karty.json'))) (karty.get(k[0]) || karty.set(k[0], []).get(k[0])).push(k[1]);
  slo.zestawy.forEach((z, i) => {
    if (/Promos|McDonald|Energy|Trainer Kit/i.test(z.n) || /^(sve|mee|miscp|pop\d)$/.test(z.id)) return;
    const f = join(zrodlo, plik(z.id) + '.json'); if (!existsSync(f)) return;
    const C = json(f).cards, S = Object.values(C).flatMap(w => Object.values(w)).map(s => s.filter(x => x[1] > 0)).filter(s => s.length > 3); if (!S.length) return;
    // najdroższa karta zestawu, na zdjęcie przy wykresie
    const naj = (karty.get(i) || []).map(nr => [z.id + '-' + nr, Math.max(0, ...Object.values(C[numer(nr)] || {}).map(s => s[s.length - 1]?.[1] || 0))]).sort((a, b) => b[1] - a[1])[0];
    Z.push({ id: z.id, d: dzien(z.d), S, naj }); for (const s of S) kon = Math.max(kon, s[s.length - 1][0]);
  });
  return { Z: Z.sort((a, b) => a.d - b.d), kon };
}
// ostatnia znana cena z dnia d, nie starsza niż 60 dni
export function cena(s, d) { let a = 0, b = s.length; while (a < b) { const m = (a + b) >> 1; if (s[m][0] <= d) a = m + 1; else b = m; } return a && d - s[a - 1][0] <= 60 ? s[a - 1][1] : 0; }
// W archiwum bywają przerwy. Gdy przez dwa tygodnie nie ma nowych cen prawie całego zestawu, tego dnia go nie znam.
export function swiezy(z, d) { let n = 0, k = 0; for (const s of z.S) { if (s[0][0] > d) continue; n++; let a = 0, b = s.length; while (a < b) { const m = (a + b) >> 1; if (s[m][0] <= d) a = m + 1; else b = m; } if (d - s[a - 1][0] < 14) k++; } return n > 0 && k >= n * .1; }

/* ---------- panel: co tydzień od lutego 2024 ---------- */
export function panel({ Z, kon }) {
  const N = Math.floor((kon - US0) / 7), T = Array.from({ length: N }, (_, i) => kon - 7 * (N - 1 - i));
  for (const z of Z) { const ok = T.map(d => swiezy(z, d)); z.L = z.S.map(s => Float64Array.from(T, (d, i) => { const c = ok[i] ? cena(s, d) : 0; return c ? Math.log(c) : NaN; })); }
  const zm = (L, a, b, udzial) => { if (a < 0 || b >= N) return NaN; const r = []; for (const l of L) { const x = l[b] - l[a]; if (x === x) r.push(x); } return r.length > L.length * udzial ? med(r) : NaN; };
  const zest = [], grupy = {};
  for (const z of Z) for (let t = 0; t < N; t++) {
    const wiek = (T[t] - z.d) / ROK; if (wiek < 0) continue;
    const L = z.L.filter(l => l[t] >= PROG); if (L.length < 5) continue;
    zest.push({ t, wiek, m4: zm(L, t - 4, t, .6), m13: zm(L, t - 13, t, .6), y4: zm(L, t, t + 4, .8), y13: zm(L, t, t + 13, .8) });
  }
  for (const [id, a, b] of GRUPY) grupy[id] = T.map((d, t) => {
    const L = []; for (const z of Z) { const w = (d - z.d) / ROK; if (w >= a && w < b) for (const l of z.L) if (l[t] >= PROG) L.push(l); }
    return L.length < 15 ? null : { n: L.length, m4: zm(L, t - 4, t, .5), m13: zm(L, t - 13, t, .5), y4: zm(L, t, t + 4, .5), y13: zm(L, t, t + 13, .5), y52: zm(L, t, t + 52, .5) };
  });
  return { N, T, zest, grupy };
}

/* ---------- trendy ---------- */
const suma = (v, i, n) => { let s = 0; for (let j = i; j < i + n; j++) s += Math.log1p(v[j] / 100); return s; };
const bessa = (stare, mies) => { const v = stare ? [...KOSZYK, ...KOSZYK_DALEJ] : [...NOWE, ...NOWE_DALEJ]; return KOSZYK.map((_, i) => suma(v, i, mies)); };
// co działo się z kartami w tym wieku, o ile było to już wiadome w tygodniu t
function rozklad(P, [id, od], h, t) {
  const w = []; for (let i = 0; i <= t - h; i++) { const y = P.grupy[id][i]?.['y' + h]; if (y === y && y !== undefined) w.push(y); }
  if (w.length < 15) return null;
  const A = od >= 4 ? bessa(true, h === 4 ? 1 : 3) : [], q = A.length ? wazone([...A, ...w], [...A.map(() => .5 / A.length), ...w.map(() => .5 / w.length)]) : kwantyle(w);
  return poszerz(q, poprawka(w.length, h));
}
function tempo(P, [id, , , a, b], h, t) {
  const r = P.grupy[id][t]; if (!r || !(r.m4 === r.m4) || !(r.m13 === r.m13)) return null;
  const R = [], tyg = new Set(); for (const x of P.zest) if (x.t + h <= t && x.wiek >= a && x.wiek < b) { const y = x['y' + h]; if (y === y && x.m4 === x.m4 && x.m13 === x.m13) { R.push({ m4: x.m4, m13: x.m13, y }); tyg.add(x.t); } }
  if (R.length < 60 || tyg.size < 20) return null;
  const B = regresja(R); return B[0] + B[1] * r.m4 + B[2] * r.m13;
}
const pr = x => 100 * (Math.exp(x) - 1), calk = q => [Math.floor(pr(q[0]) + 1e-9), Math.round(pr(q[1])), Math.ceil(pr(q[2]) - 1e-9)].map(x => x || 0);
// 1: cena zmieściła się między trendem minimalnym a maksymalnym, 2: wyszła wyżej, 0: niżej
const trafienie = (y, a, b) => y > b ? 2 : y < a ? 0 : 1;
// Prognoza na koniec danych i sprawdzian: ta sama metoda puszczona tydzień po tygodniu, za każdym razem tylko z wiedzą z tamtego dnia
export function prognoza(P, g, h) {
  const zTempem = h === 4 || g[1] >= 7, E = [], proby = [], ostatni = P.N - 1; let dzis = null;
  for (let t = 40; t <= ostatni; t++) {
    if (!P.grupy[g[0]][t]) continue;
    // bez tempa, np. gdy większość kart jest z zestawów młodszych niż kwartał, zostaje sam rozkład
    const r = rozklad(P, g, h, t), p = zTempem ? tempo(P, g, h, t) : null, y = P.grupy[g[0]][t]['y' + h]; let q = r;
    if (p !== null && r) { const e = E.filter(x => x[0] + h <= t).map(x => x[1]); if (e.length >= h * 1.5) { const m = poszerz(kwantyle(e), poprawka(e.length, h)); q = m.map((v, i) => (p + v + r[i]) / 2); } }
    if (t === ostatni) dzis = q;
    if (y === y) { if (p !== null) E.push([t, y - p]); if (q && t >= 60) { const z = calk(q), w = pr(y); proby.push([t, trafienie(w, z[0], z[2])]); } }
  }
  return { q: dzis, proby };
}
// Rok: starty w bessie i w hossie. Średnia z dwóch sposobów ważenia: bessa i hossa po połowie albo każdy miesiąc po równo. Zaokrąglam do 5%.
export function rok(P, g) {
  const A = bessa(g[1] >= 4, 12), w = P.grupy[g[0]].map(x => x?.y52).filter(y => y === y && y !== undefined); if (w.length < 26) return null;
  const X = [...A, ...w], a = wazone(X, [...A.map(() => .5 / A.length), ...w.map(() => .5 / w.length)]), b = wazone(X, [...A.map(() => 1), ...w.map(() => 7 / 30.44)]);
  return a.map((v, i) => 5 * Math.round(pr((v + b[i]) / 2) / 5) || 0);
}
// ostatni kwartał tych samych kart, w procentach wobec dziś
function niedawno(P, Z, [, a, b]) {
  const t = P.N - 1, L = Z.filter(z => { const w = (P.T[t] - z.d) / ROK; return w >= a && w < b; }).flatMap(z => z.L).filter(l => l[t - 13] >= PROG && l[t] === l[t]);
  return L.length < 15 ? 0 : Array.from({ length: 14 }, (_, i) => { const r = L.map(l => l[t - 13 + i] - l[t]).filter(x => x === x); return r.length < 15 ? null : Math.round(10 * pr(med(r))) / 10; });
}

/* ---------- zapis prognoz i licznik trafień ---------- */
// wiersz: [dzień prognozy, grupa, okres, minimalny, optymalny, maksymalny, wynik w procentach albo null, gdy jeszcze go nie znam]
function wynik({ Z }, [, a, b], d, h) {
  const R = []; for (const z of Z) { const w = (d - z.d) / ROK; if (w < a || w >= b || !swiezy(z, d) || !swiezy(z, d + 7 * h)) continue; for (const s of z.S) { const c = cena(s, d), e = c >= 10 && cena(s, d + 7 * h); if (e) R.push(Math.log(e / c)); } }
  return R.length < 15 ? null : Math.round(10 * pr(med(R))) / 10;
}
export function dopisz(C, zapis, nowe) {
  if (zapis.v !== 1 || !Array.isArray(zapis.p) || !zapis.p.every(x => x.length === 7)) throw new Error('Zapis prognoz ma inną budowę, więc go nie ruszam');
  const p = zapis.p.map(x => { if (x[6] !== null) return x; const h = H[x[2]], g = GRUPY.find(g => g[0] === x[1]); return C.kon >= x[0] + 7 * h ? [...x.slice(0, 6), wynik(C, g, x[0], h)] : x; })
    // pięć tygodni po terminie nadal bez cen: tej prognozy nie da się sprawdzić
    .filter(x => x[6] !== null || C.kon <= x[0] + 7 * H[x[2]] + 35);
  // gdy liczenie ruszyło drugi raz w ciągu trzech dni, zostaje wcześniejsza prognoza
  const ostatni = p.reduce((m, x) => Math.max(m, x[0]), 0); if (C.kon >= ostatni + 3) p.push(...nowe.map(([id, o, q]) => [C.kon, id, o, ...q, null]));
  return { v: 1, p };
}
// dla każdego okresu: [trafione, sprawdzone, czekające, kiedy minie najbliższy termin]
export function licznik(zapis, kon) {
  const o = { od: zapis.p.length ? tekst(Math.min(...zapis.p.map(x => x[0]))) : '' };
  for (const k of ['m', 'k']) { const L = zapis.p.filter(x => x[2] === k), S = L.filter(x => x[6] !== null), C = L.filter(x => x[6] === null).map(x => Math.max(kon + 1, x[0] + 7 * H[k])); o[k] = [S.filter(x => trafienie(x[6], x[3], x[5]) === 1).length, S.length, C.length, C.length ? tekst(Math.min(...C)) : '']; }
  return o;
}

// zestaw z danego dnia premiery; gdy jest ich kilka, biorę największy, a nie dołączoną do niego galerię
const skrajny = (L, d) => L.filter(z => z.d === d).sort((a, b) => b.S.length - a.S.length)[0].id;
// tydzień bez prognozy albo bez wyniku to kreska
const paski = (proby, do_) => { const m = new Map(proby); return Array.from({ length: do_ - 60 }, (_, i) => m.get(60 + i) ?? '-').join(''); };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const C = ceny(arg('zrodlo')); if (!C.kon) throw new Error('Brak cen z USA w ' + arg('zrodlo'));
  const P = panel(C), T = { v: 1, t: tekst(C.kon), g: [], l: null }, nowe = [], surowe = {};
  for (const g of GRUPY) {
    const t = P.N - 1, r = P.grupy[g[0]][t], ZG = C.Z.filter(z => { const w = (C.kon - z.d) / ROK; return w >= g[1] && w < g[2] && z.L.some(l => l[t] >= PROG); }), M = prognoza(P, g, 4), K = prognoza(P, g, 13), R = rok(P, g);
    surowe[g[0]] = { m: M.q, k: K.q, r: R, n: r?.n, m4: r?.m4, m13: r?.m13, tm: M.proby, tk: K.proby };
    if (!r || !M.q || !K.q || !R || !ZG.length) { console.log(`grupa ${g[0]}: za mało danych, pomijam`); continue; }
    const m = calk(M.q), k = calk(K.q); nowe.push([g[0], 'm', m], [g[0], 'k', k]);
    // tm, tk: test na przeszłości, tydzień po tygodniu od dnia „od”; w: karty na zdjęcia, po jednej z najdroższych zestawów
    T.g.push({ id: g[0], a: g[1], b: g[2], z: [skrajny(ZG, ZG[0].d), skrajny(ZG, ZG[ZG.length - 1].d), ZG.length], n: r.n, w: ZG.map(z => z.naj).filter(x => x?.[1]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]), h: niedawno(P, C.Z, g), m, k, r: R, tm: paski(M.proby, P.N - 4), tk: paski(K.proby, P.N - 13) });
  }
  T.od = tekst(P.T[60]);
  if (T.g.length < 4) throw new Error('Tylko ' + T.g.length + ' grupy mają trendy, zostawiam poprzednie dane');
  const zapis = dopisz(C, arg('zapis') && existsSync(arg('zapis')) ? json(arg('zapis')) : { v: 1, p: [] }, nowe); T.l = licznik(zapis, C.kon);
  const kat = arg('wynik') || '.'; writeFileSync(join(kat, 'trendy.json'), JSON.stringify(T)); writeFileSync(join(kat, 'trendy-zapis.json'), JSON.stringify(zapis));
  if (arg('kontrola')) writeFileSync(arg('kontrola'), JSON.stringify(surowe));
  const u = s => { const n = c => [...s].filter(x => x === c).length; return `${n('1')}/${s.replaceAll('-', '').length} (wyżej ${n('2')}, niżej ${n('0')})`; };
  console.log(`trendy.json: ceny do ${T.t}, ${(JSON.stringify(T).length / 1024).toFixed(1)} kB; zapisanych prognoz ${zapis.p.length}, sprawdzonych ${zapis.p.filter(x => x[6] !== null).length}`);
  for (const g of T.g) console.log(`${(g.a + '–' + g.b).padEnd(6)} ${g.z[0]}…${g.z[1]} (${g.z[2]}), kart ${g.n} | miesiąc ${g.m.join(' / ')} test ${u(g.tm)} | kwartał ${g.k.join(' / ')} test ${u(g.tk)} | rok ${g.r.join(' / ')}`);
}
