// Obliczenia „Radaru”: linie cen, cechy kart (zmiany, odległość od szczytu, wahania, siła trendu) i sprawdzian filtrów na cenach z przeszłości.
// Sama logika, bez ekranu. Korzysta z niej strona (radar.js) i skrypt, który przygotowuje dane (narzedzia/rzadkosci/radar.mjs).
//
// Linia ceny to jeden znak na dwa tygodnie, od najstarszego do dziś. Znak mówi, o ile cena zmieniła się od poprzedniego zapisu,
// w krokach po 0,5%. W danych nie ma żadnych cen z USA, tylko same zmiany.
export const DNI = 14, KR = .005, ROK = 26, MIES = 2, POL = 13, SWIEZA = 6;
// wiek kart w latach, w którym porównuję siłę trendu
export const WIEK = [[0, 2], [2, 7], [7, 15], [15, 99]];

/* ---------- linia ---------- */
// znaki od „#” do „~” bez ukośnika, czyli 91 kroków od −45 do +45; spacja: brak ceny; wykrzyknik: większy skok zapisany dwoma znakami
const Z = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\').join(''), NR = new Map([...Z].map((c, i) => [c, i])), SR = 45, DUZY = 4140;
export function zapiszLinie(L) {
  let o = '', p = null;
  for (const v of L) {
    if (!Number.isFinite(v)) { if (p !== null) o += ' '; continue; }
    const q = Math.round(v / KR), d = p === null ? 0 : q - p; p = q;
    if (Math.abs(d) <= SR) o += Z[d + SR]; else { const x = Math.max(0, Math.min(8280, d + DUZY)); o += '!' + Z[Math.floor(x / 91)] + Z[x % 91]; }
  }
  return o;
}
// wynik: ln(cena / ostatnia znana cena), wyrównany do końca tablicy długości T; brak ceny to NaN
export function czytajLinie(s, T, o = new Float32Array(T), od = 0) {
  const K = []; let q = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === ' ') { K.push(NaN); continue; }
    q += c === '!' ? NR.get(s[++i]) * 91 + NR.get(s[++i]) - DUZY : NR.get(c) - SR; K.push(q);
  }
  o.fill(NaN, od, od + T);
  for (let i = 0, p = Math.max(0, K.length - T); p + i < K.length; i++) o[od + T - K.length + p + i] = (K[p + i] - q) * KR;
  return o;
}

// ile tygodni (co dwa) ma linia
const dlugosc = s => { let n = 0; for (let i = 0; i < s.length; i++, n++) if (s[i] === '!') i += 2; return n; };

/* ---------- cechy jednej karty w tygodniu t ---------- */
// L: wszystkie linie jedna po drugiej, karta i zaczyna się w i * T
export function cechy(L, T, i, t) {
  const a = i * T, c = L[a + t], o = { m: NaN, k: NaN, r: NaN, dd: NaN, wah: NaN }; if (c !== c) return o;
  if (t >= MIES) o.m = c - L[a + t - MIES];
  // kwartał to 13 tygodni, więc biorę środek między zapisem sprzed 12 i 14 tygodni
  if (t >= 7) o.k = c - (L[a + t - 6] + L[a + t - 7]) / 2;
  if (t >= ROK) o.r = c - L[a + t - ROK];
  let n = 0, mx = -Infinity; for (let j = Math.max(0, t - ROK); j <= t; j++) { const v = L[a + j]; if (v === v) { n++; if (v > mx) mx = v; } }
  if (n > 3) o.dd = c - mx;
  let w = 0, s = 0, s2 = 0; for (let j = 0; j < 12 && t - 2 * j - 2 >= 0; j++) { const d = L[a + t - 2 * j] - L[a + t - 2 * j - 2]; if (d === d) { w++; s += d; s2 += d * d; } }
  if (w > 3) o.wah = Math.sqrt(Math.max(0, s2 / w - (s / w) ** 2));
  return o;
}
// miejsce każdej wartości w szeregu, od 0 do 1; równe wartości dostają to samo miejsce
function miejsca(W) {
  const n = W.length, I = Array.from(W, (_, i) => i).sort((a, b) => W[a] - W[b]), o = new Float32Array(n);
  for (let i = 0; i < n;) { let j = i; while (j + 1 < n && W[I[j + 1]] === W[I[i]]) j++; for (let q = i; q <= j; q++) o[I[q]] = ((i + j) / 2 + .5) / n; i = j + 1; }
  return o;
}
// Siła trendu: zmiana z miesiąca, zmiana z kwartału, bliskość szczytu roku i małe wahania, każda jako miejsce wśród kart w podobnym wieku.
// 100 to najsilniejszy trend, 0 najsłabszy. Bez wahań na czoło trafiały karty po jednorazowych skokach, a te później często taniały.
// W: karty, m, k, dd, wah: ich cechy, lata: wiek
export function sila(W, m, k, dd, wah, lata) {
  const o = new Float32Array(W.length).fill(NaN);
  for (const [a, b] of WIEK) {
    const S = W.map((_, i) => i).filter(i => lata[i] >= a && lata[i] < b && m[i] === m[i] && k[i] === k[i] && dd[i] === dd[i] && wah[i] === wah[i]); if (S.length < 40) continue;
    const A = miejsca(S.map(i => m[i])), B = miejsca(S.map(i => k[i])), C = miejsca(S.map(i => dd[i])), E = miejsca(S.map(i => wah[i])), R = miejsca(S.map((_, j) => Math.round((A[j] + B[j] + C[j] - E[j]) * 1e5)));
    S.forEach((i, j) => { o[i] = 100 * R[j]; });
  }
  return o;
}

/* ---------- wszystkie karty naraz ---------- */
// karty: [{ l: linia, d: dzień premiery (dni od 1970), dzis: czy pokazuję ją dzisiaj, test: czy liczy się do sprawdzianu }]; kon: dzień ostatniej ceny
export function przygotuj(karty, T, kon) {
  const n = karty.length, L = new Float32Array(n * T), P = new Int16Array(n);
  karty.forEach((k, i) => { czytajLinie(k.l, T, L, i * T); P[i] = Math.max(0, T - dlugosc(k.l)); });
  return { karty, n, T, kon, L, P, A: new Map() };
}
// Cechy wszystkich kart w jednym tygodniu, policzone raz i zapamiętane. Do sprawdzianu biorę karty, które w pierwszych 12 tygodniach
// swoich danych kosztowały średnio co najmniej 10 dolarów, i dopiero od 12. tygodnia. Dzięki temu nie wybieram tylko tych, które potem urosły.
export function przekroj(D, t) {
  if (D.A.has(t)) return D.A.get(t);
  const dzis = t === D.T - 1, S = D.karty.map((_, i) => i).filter(i => dzis ? D.karty[i].dzis : D.karty[i].test && t >= D.P[i] + SWIEZA - 1), P = { m: new Float32Array(D.n).fill(NaN) }; for (const x of ['k', 'r', 'dd', 'wah', 's']) P[x] = P.m.slice();
  for (const i of S) { const c = cechy(D.L, D.T, i, t); for (const x in c) P[x][i] = c[x]; }
  const dz = D.kon - DNI * (D.T - 1 - t), W = S.filter(i => P.m[i] === P.m[i]), s = sila(W, W.map(i => P.m[i]), W.map(i => P.k[i]), W.map(i => P.dd[i]), W.map(i => P.wah[i]), W.map(i => (dz - D.karty[i].d) / 365.25));
  W.forEach((i, j) => { P.s[i] = s[j]; }); P.W = W; D.A.set(t, P); return P;
}
// zmiana ceny od tygodnia t: o: 2 po miesiącu, 6.5 po kwartale, 13 po pół roku
export const potem = (D, i, t, o) => { const a = i * D.T + t, c = D.L[a], b = Math.floor(o); return (b === o ? D.L[a + o] : (D.L[a + b] + D.L[a + b + 1]) / 2) - c; };

/* ---------- sprawdzian ---------- */
export const OKRESY = [MIES, 6.5, POL];
export function kwantyl(s, q) { const x = q * (s.length - 1), i = Math.floor(x); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (x - i); }
const srednia = a => a.reduce((s, x) => s + x, 0) / a.length;
export const tygodnie = D => Array.from({ length: Math.max(0, D.T - 1 - MIES - ROK) + 1 }, (_, j) => ROK + j);
// Co działo się później z kartami, które w danym tygodniu spełniały warunki. ok(i, t, P): czy karta i pasuje w tygodniu t, przy cechach P.
// MIN: ile kart musi pasować, terminy: ile tygodni startu, od: najwcześniejszy dzień startu
// koszty: { cena: [cena każdej karty dziś, w zł], p: prowizja od sprzedaży, w: wysyłka przy zakupie, w zł }, wtedy dochodzi czysty wynik:
//   n_: typowy zysk z wydanych pieniędzy, plus: jaka część kart dała zysk
// Dla każdego okresu: { n: ile terminów, kart: ile kart średnio, w: [1/4 kart niżej, typowa, 3/4 kart niżej], wsz: typowa ze wszystkich, lepiej: w ilu terminach lepiej niż wszystkie }
export function sprawdz(D, ok, { MIN = 10, terminy = 8, od = 0, koszty = null } = {}) {
  const O = OKRESY.map(() => []);
  for (const t of tygodnie(D)) {
    if (D.kon - DNI * (D.T - 1 - t) < od) continue;
    const P = przekroj(D, t), W = P.W.filter(i => ok(i, t, P)); if (W.length < MIN) continue;
    OKRESY.forEach((o, j) => {
      if (t + Math.ceil(o) > D.T - 1) return;
      const y = Float32Array.from(W, i => potem(D, i, t, o)).filter(v => v === v).sort(); if (y.length < MIN) return;
      P.wsz ||= []; P.wsz[j] ??= kwantyl(Float32Array.from(P.W, i => potem(D, i, t, o)).filter(v => v === v).sort(), .5);
      let g = 0; for (const v of y) if (v > .02) g++;
      let cz = null; if (koszty) { const N = Float32Array.from(W, i => { const c = koszty.cena[i] * Math.exp(D.L[i * D.T + t]); return c > 0 ? czysto(c, potem(D, i, t, o), koszty) : NaN; }).filter(v => v === v).sort(); if (N.length >= MIN) cz = [kwantyl(N, .5), N.reduce((s, v) => s + (v > 0), 0) / N.length]; }
      O[j].push([kwantyl(y, .25), kwantyl(y, .5), kwantyl(y, .75), P.wsz[j], y.length, g / y.length, cz]);
    });
  }
  return O.map(R => R.length < terminy ? null : { n: R.length, kart: Math.round(srednia(R.map(r => r[4]))), w: [0, 1, 2].map(j => srednia(R.map(r => r[j]))), wsz: srednia(R.map(r => r[3])), lepiej: srednia(R.map(r => +(r[1] > r[3]))), gora: srednia(R.map(r => r[5])), ...(R.every(r => r[6]) && { n_: srednia(R.map(r => r[6][0])), plus: srednia(R.map(r => r[6][1])) }) });
}
export const proc = x => 100 * (Math.exp(x) - 1);
// ile zostaje z każdej wydanej złotówki: kupuję za cenę z wysyłką, sprzedaję po zmianie y i oddaję prowizję
export const czysto = (cena, y, { p, w }) => cena * Math.exp(y) * (1 - p) / (cena + w) - 1;
// o ile procent musi wzrosnąć cena, żeby wyjść na zero
export const prog = (cena, { p, w }) => 100 * ((1 + w / cena) / (1 - p) - 1);
