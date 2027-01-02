// „Booster czy pojedyncze karty?”: rachunek z kart, których brakuje w albumie. Bez ekranu i bez sieci.
// Producent nie podaje szans trafienia. Liczby niżej to zliczenia otwartych boosterów, zebrane 2 stycznia 2027 (źródła w README).
// Szansa na booster w procentach: DR Double rare, UR Ultra Rare, IR Illustration rare, SIR Special illustration rare, HR złote karty,
// ACE ACE SPEC, MAR Mega Attack Rare, SR i SUR karty shiny, CC Classic Collection, FR Futuristic Rare. n: ile boosterów otwarto.
const s = (n, kto, r) => ({ n, kto, r }), T = 'TCGplayer', x = n => 100 / n;
export const SZANSE = {
  me06: s(2152, 'Poké Life', { DR: x(5), UR: x(13), IR: x(9), SIR: x(83), HR: x(717) }),
  '30th': s(3000, T, { DR: 21.02, IR: 19.72, CC: 10.15, SIR: 4.88, FR: .83 }),
  me05: s(4000, T, { DR: 21.02, UR: 8.3, IR: 11.01, SIR: 1.25, HR: .09 }),
  me04: s(8500, T, { DR: 20.3, UR: 8.29, IR: 10.66, SIR: 1.21, HR: .1 }),
  me03: s(3500, T, { DR: 20.97, UR: 8.54, IR: 11.2, SIR: 1.23, HR: .06 }),
  'me02.5': s(2000, T, { DR: 20.37, UR: 4.81, MAR: 3.47, IR: 11.25, SIR: 1.44, HR: .19 }),
  me02: s(5000, T, { DR: 20.77, UR: 8.06, IR: 10.97, SIR: 1.25, HR: .08 }),
  me01: s(5000, T, { DR: 20.91, UR: 8.23, IR: 10.89, SIR: .99, HR: .08 }),
  sv10: s(8000, T, { DR: x(5), UR: x(16), IR: x(12), SIR: x(94), HR: .67 }),
  sv09: s(8000, T, { DR: x(5), UR: x(15), IR: x(12), SIR: x(86), HR: x(137) }),
  'sv08.5': s(1200, T, { DR: 16.51, UR: 7.46, SIR: 2.22, HR: .56, ACE: 4.68 }),
  sv08: s(8000, T, { DR: x(6), UR: x(15), IR: x(13), SIR: x(87), HR: .53, ACE: 5.03 }),
  sv07: s(8000, T, { DR: x(6), UR: x(15), IR: x(13), SIR: x(90), HR: x(137), ACE: x(20) }),
  'sv06.5': s(1008, 'Poké Life', { DR: x(6), UR: x(14), IR: x(12), SIR: x(67), HR: x(144), ACE: x(17) }),
  sv06: s(8000, T, { DR: x(6), UR: x(15), IR: x(13), SIR: x(86), HR: x(147), ACE: x(20) }),
  sv05: s(8000, T, { DR: x(6), UR: x(15), IR: x(13), SIR: x(86), HR: x(139), ACE: x(20) }),
  'sv04.5': s(1500, T, { DR: x(6), UR: x(15), IR: x(14), SIR: x(58), HR: x(62), SR: x(4), SUR: x(13) }),
  sv04: s(8000, T, { DR: x(6), UR: x(15), IR: x(13), SIR: x(47), HR: x(82) }),
  'sv03.5': s(1500, T, { DR: x(8), UR: x(16), IR: x(12), SIR: x(32), HR: x(52) }),
  sv03: s(8000, T, { DR: x(7), UR: x(15), IR: x(13), SIR: x(32), HR: x(52) }),
  sv02: s(8000, T, { DR: x(7), UR: x(15), IR: x(13), SIR: x(32), HR: x(57) }),
  sv01: s(8000, T, { DR: x(7), UR: x(15), IR: x(13), SIR: x(32), HR: x(54) })
};
const SKROT = { Common: 'C', Uncommon: 'U', Rare: 'R', 'Pikachu Rare': 'P', 'Double rare': 'DR', 'Ultra Rare': 'UR', 'Illustration rare': 'IR', 'Special illustration rare': 'SIR', 'Hyper rare': 'HR', 'Mega Hyper Rare': 'HR', 'ACE SPEC Rare': 'ACE', 'Mega Attack Rare': 'MAR', 'Shiny rare': 'SR', 'Shiny Ultra Rare': 'SUR', 'Futuristic Rare': 'FR', CC: 'CC' };
export const skrot = r => SKROT[r] || null;
// Co jest w boosterze: [ile kart, [rzadkości, które zajmują to miejsce], czym miejsce jest wypełnione w pozostałych boosterach]
const ZWYKLY = [[4, [], 'C'], [3, [], 'U'], [1, ['ACE', 'SR', 'SUR'], 'CUR'], [1, ['IR', 'SIR', 'HR'], 'CUR'], [1, ['DR', 'UR', 'MAR'], 'R']];
const UKLAD = { '30th': [[2, [], 'C'], [1, ['IR', 'CC'], 'C'], [1, ['DR', 'SIR', 'FR'], 'R'], [1, [], 'P']] };
export const KART = id => (UKLAD[id] || ZWYKLY).reduce((a, m) => a + m[0], 0);
// Ile boosterów jest w ETB, sprawdzone dla zestawów z listy wyżej
export const W_PRODUKCIE = { booster: 1, blister: 1, blister3: 3, bundle: 6, etb: 9, pol: 18, box: 36 };

// karty: [{i, r: skrót rzadkości}] całego zestawu. Miejsca w boosterze: {ile, L: [[szansa, [numery kart]]…]}
export function miejsca(id, karty) {
  const S = SZANSE[id]; if (!S) return null;
  const G = {}; for (const k of karty) if (k.r) (G[k.r] ||= []).push(k.i);
  const z = r => [...r].flatMap(c => G[c] || []);
  return (UKLAD[id] || ZWYKLY).map(([ile, R, reszta]) => {
    const L = R.filter(r => S.r[r] && G[r]).map(r => [S.r[r] / 100, G[r]]), w = 1 - L.reduce((a, l) => a + l[0], 0), p = z(reszta);
    if (p.length) L.push([w, p]);
    return { ile: Math.min(ile, p.length || 1), L };
  });
}
// Szansa, że danej karty NIE będzie w jednym boosterze: Map numer -> szansa. Karty spoza mapy nie da się trafić.
export function pudla(M) { const q = new Map; for (const m of M) for (const [w, P] of m.L) for (const i of P) q.set(i, (q.get(i) ?? 1) * (1 - w * Math.min(1, m.ile / P.length))); return q; }

// B: brakujące karty [{i, zl}], gdzie zl to cena pojedynczej karty razem z doliczoną kwotą
export function nowe(q, B, n) { let k = 0, zl = 0; for (const b of B) { const p = q.has(b.i) ? 1 - q.get(b.i) ** n : 0; k += p; zl += p * b.zl; } return { k, zl }; }
// Ile boosterów warto otworzyć, zanim resztę lepiej kupić pojedynczo: tak długo, jak kolejny booster daje karty warte więcej niż on sam.
export function plan(q, B, cena, max = 2000) {
  const W = B.filter(b => q.has(b.i)).map(b => [q.get(b.i), b.zl]), razem = B.reduce((a, b) => a + b.zl, 0);
  let n = 0; while (n < max && W.reduce((a, [m, c]) => a + c * (1 - m) * m ** n, 0) > cena) n++;
  return { n, same: razem, mieszane: n * cena + razem - nowe(q, B, n).zl };
}
// Ile boosterów trzeba średnio na wszystkie brakujące karty (suma po n z szansy, że czegoś jeszcze brakuje)
export function doKonca(q, B) {
  const W = B.filter(b => q.has(b.i)).map(b => q.get(b.i)); if (!W.length) return 0;
  const brak = n => { let p = 1; for (const m of W) p *= 1 - m ** n; return 1 - p; };
  let suma = 0, n = 0, krok = 1; while (n < 4e5) { const b = brak(n); if (b < 1e-4) break; suma += krok === 1 ? b : krok * (b + brak(n + krok)) / 2; n += krok; if (n >= 200 * krok) krok *= 2; } return suma;
}

// Losowanie z ziarnem, żeby wynik nie zmieniał się przy każdym otwarciu okna
const los = a => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Otwiera n boosterów „ile” razy. Zwraca posortowane wartości nowych kart, średnią liczbę nowych kart i powtórek.
export function otwieraj(M, B, n, ile = 1000, ziarno = 7) {
  const r = los(ziarno), C = new Map(B.map(b => [b.i, b.zl])), W = [], K = []; let pow = 0;
  for (let p = 0; p < ile; p++) {
    const ma = new Set; let zl = 0, kart = 0;
    for (let b = 0; b < n; b++) for (const m of M) {
      const juz = [];
      for (let j = 0; j < m.ile; j++) {
        let u = r(), P = m.L.at(-1)[1]; for (const [w, L] of m.L) { if (u < w) { P = L; break; } u -= w; }
        let i; do i = P[r() * P.length | 0]; while (juz.includes(i)); juz.push(i); kart++;
        if (C.has(i) && !ma.has(i)) { ma.add(i); zl += C.get(i); }
      }
    }
    W.push(zl); K.push(ma.size); pow += kart - ma.size;
  }
  return { zl: W.sort((a, b) => a - b), nowe: K.reduce((a, b) => a + b, 0) / ile, powtorki: pow / ile };
}
// Ile otwarć na 100 dało karty warte co najmniej tyle, ile kosztowały boostery
export const naSto = (zl, koszt) => { const k = zl.filter(v => v >= koszt).length / zl.length * 100; return k > 0 && k < 1 ? 1 : Math.round(k); };
export const srodek = zl => zl.length ? zl[zl.length >> 1] : 0;
