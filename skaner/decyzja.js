// Łączy wynik z obrazu i odczytany tekst w jedną odpowiedź: która to karta i jak bardzo jestem pewny.
const JEZYKI = ['EN', 'DE', 'FR', 'IT', 'ES', 'PT', 'PL', 'NL'];
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nazwaK = s => norm(s).replace(/[^a-z0-9♀♂]+/g, '');
const bezZer = s => norm(s).replace(/^([a-z]*)0+(?=\d)/, '$1');
// Przedruki ze starym numerem na karcie: po samym numerze nie do odróżnienia od pierwowzoru.
const PRZEDRUKI = ['30th-c', 'cel25cc'];
// Karty z dwoma numerami. 30 Pikachu z 30th Celebration ma obok 036/128 także żółty znaczek 14/30, czyli numer karty minus 22.
const DRUGI_NUMER = { '30th': { nazwa: 'pikachu', t: '30', od: 22 } };

export function roznica(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return p[b.length];
}

let indeks = null;
function przygotuj(kat, slo) {
  if (indeks?.kat === kat) return indeks;
  const nazwy = new Map(), numery = new Map();
  kat.forEach((c, i) => {
    const n = nazwaK(c[2]), z = slo.zestawy[c[0]], k = bezZer(c[1]) + '/' + z.t;
    (nazwy.get(n) || nazwy.set(n, []).get(n)).push(i);
    (numery.get(k) || numery.set(k, []).get(k)).push(i);
  });
  return indeks = { kat, nazwy, numery };
}

// Z linii tekstu: możliwe numery kart, język i napisy, które mogą być kodem zestawu.
export function zTekstu(linie) {
  const numery = [], kody = [];
  let jezyk = '';
  for (const { t, p } of linie) {
    const s = t.toUpperCase().replace(/[★☆●◆■•·]/g, ' ').replace(/[O](?=\d)|(?<=\d)[O]/g, '0').trim();
    for (const m of s.matchAll(/([A-Z]{0,4})(\d{1,3})\s*[/|\\]\s*([A-Z]{0,3})(\d{1,3})/g)) numery.push({ n: bezZer(m[1].slice(-3).replace(/[IL]$/, '') + m[2]), n0: bezZer(m[2]), t: String(+m[4]), p, caly: s });
    if (!/\//.test(s)) for (const m of s.matchAll(/(SWSH|HGSS|SVP|MEP|SM|XY|BW|DP)\s*(?:EN|DE|FR|IT|ES|PT)?\s*(\d{2,3})/g)) numery.push({ n: bezZer(m[1] + m[2]), n0: bezZer(m[2]), t: '', promo: m[1], p, caly: s });
    const k = s.replace(/[^A-Z0-9]/g, '');
    if (k.length >= 3 && k.length <= 7 && /[A-Z]{2}/.test(k)) { kody.push(k); const j = JEZYKI.find(x => k.endsWith(x)); if (j && k.length > 3) jezyk ||= j; }
    const z = /\b([A-Z]{3})\s*(EN|DE|FR|IT|ES|PT)\s*\d{3}\s*\//.exec(s); if (z) { kody.push(z[1] + z[2]); jezyk = z[2]; }
    // ukośnik nieodczytany albo wzięty za cyfrę: 2862 zamiast 28/62
    const c = !/[/|\\]/.test(s) && /(\d[\d\s.]{2,7})\D{0,2}$/.exec(s)?.[1].replace(/\D/g, ''); if (c && c.length >= 4 && c.length <= 7) numery.push({ cyfry: c, p, caly: s });
  }
  return { numery, kody, jezyk };
}

// Karty wskazane samym tekstem: numer z sumą oraz nazwa, jeśli da się ją odczytać. 6 = sam numer, 12 = numer i nazwa.
function zNumeru(X, T, linie, kat, ID) {
  const o = new Map(), dane = (linie || []).filter(l => l.w && (l.pole || l.y < .16)).sort((a, b) => b.w - a.w).slice(0, 12).map(l => nazwaK(l.t.replace(/^(basic|stage\s*[12]|v-?union)/i, '').replace(/\bhp\s*\d+.*$/i, ''))).filter(x => x.length > 2);
  const daj = (i, plus = 0) => {
    if (PRZEDRUKI.includes(ID(i))) return;
    const im = [nazwaK(kat[i][2]), ...kat[i][3].split('|').map(nazwaK).filter(Boolean)];
    o.set(i, 6 + plus + Math.max(0, ...dane.map(g => Math.max(...im.map(y => y === g ? 6 : g.includes(y) && y.length > 3 ? 5 : roznica(g, y) <= Math.max(1, y.length / 5) ? 4 : 0)))));
  };
  for (const x of T.numery) if (x.t) {
    for (const n of new Set([x.n, x.n0])) for (const i of X.numery.get(n + '/' + x.t) || []) daj(i);
    for (const [z, d] of Object.entries(DRUGI_NUMER)) if (x.t === d.t) for (const i of X.nazwy.get(d.nazwa) || []) if (ID(i) === z && +kat[i][1] === +x.n0 + d.od) daj(i, 1);
  }
  return o;
}

// Rysownik z dołu karty. Wersje tej samej karty zwykle mają różnych, więc pomaga, gdy numeru nie widać.
function rysownicy(linie, slo) {
  const L = (linie || []).map(l => nazwaK(l.t)).filter(x => x.length > 4), w = new Map();
  return il => {
    if (!(il >= 0)) return false;
    if (!w.has(il)) { const y = nazwaK(slo.ilustratorzy[il]); w.set(il, y.length > 4 && L.some(x => roznica(x.slice(-y.length), y) <= Math.floor(y.length / 5))); }
    return w.get(il);
  };
}

// braki = numery kart, których obrazu nie ma w bazie odcisków, więc sam obraz nigdy ich nie wskaże
// Zasada: gdy baza zna obraz karty, a na zdjęciu jest inny, sam zgodny numer nie wystarcza, żeby uznać kartę za pewną.
export function zdecyduj(trafienie, linie, kat, slo, braki = new Set()) {
  const X = przygotuj(kat, slo), T = zTekstu(linie || []), ID = i => slo.zestawy[kat[i][0]].id, tot = i => String(slo.zestawy[kat[i][0]].t);
  const wyn = new Map(), daj = (i, p) => wyn.set(i, Math.max(p, wyn.get(i) || 0)), rys = rysownicy(linie, slo);
  const kod = i => { const a = slo.zestawy[kat[i][0]].ab.toUpperCase().split('|').filter(x => x.length > 2); return T.kody.some(k => a.some(x => k.startsWith(x) || k.length > 4 && roznica(k.slice(0, x.length), x) < 2)); };
  // nazwa odczytana wyraźnie i w całości, a do tego kod zestawu albo rysownik
  const napisy = new Set((linie || []).filter(l => l.w && l.p > .9 && (l.pole || l.y < .16)).map(l => nazwaK(l.t)).filter(n => n.length > 3 && X.nazwy.has(n)));
  const zNazwy = function* () { for (const n of napisy) for (const i of X.nazwy.get(n)) { const p = (kod(i) ? 3 : 0) + (rys(kat[i][7]) ? 3 : 0); if (p && !PRZEDRUKI.includes(ID(i))) yield [i, 4 + p]; } };
  if (trafienie) {
    // karty z tą samą ilustracją oraz pozostałe o tej samej nazwie (także te, których obrazu baza nie ma)
    const d0 = trafienie.lista[0]?.[1] ?? 99, A = trafienie.lista.filter(x => x[1] <= d0 + 8), naz = new Set(A.slice(0, 6).map(x => nazwaK(kat[x[0]][2])));
    const A1 = new Map(A), B = [...naz].flatMap(n => X.nazwy.get(n) || []).filter(i => !A1.has(i));
    const nr = i => {
      if (PRZEDRUKI.includes(ID(i))) return 0; // na karcie jest stary numer, a nie numer z katalogu
      const n = bezZer(kat[i][1]), t = tot(i), dr = DRUGI_NUMER[ID(i)], n2 = dr && nazwaK(kat[i][2]) === dr.nazwa ? String(+kat[i][1] - dr.od) : ''; let w = 0;
      for (const x of T.numery) {
        if (n2 && x.t === dr.t) { if (x.n0 === n2) w = Math.max(w, 10); continue; }
        if (x.cyfry) { const c = kat[i][1].replace(/\D/g, '') + t.padStart(/^\d{3}$/.test(kat[i][1]) ? 3 : 0, '0'); if (c.length > 3) w = Math.max(w, [8, 6, 3][roznica(x.cyfry, c)] || 0); continue; }
        if ((x.n === n || x.n0 === n) && x.t === t) w = Math.max(w, 10);
        else if (x.promo && x.n === n) w = Math.max(w, 10);
        else if (x.n === n || x.n0 === n) w = Math.max(w, /[a-z]/.test(n) ? 9 : 4);
        else if (x.t === t && roznica(x.n0, n) < 2 && n.length > 1) w = Math.max(w, 5);
      }
      return w;
    };
    // przy niewyraźnym obrazie wyraźna nazwa innej karty odbiera mu wiarygodność
    const inna = i => d0 > 14 && napisy.size && !napisy.has(nazwaK(kat[i][2])) ? 6 : 0;
    for (const [i, d] of A) daj(i, 10 - (d - d0) * .5 + nr(i) + (kod(i) ? 3 : 0) + (rys(kat[i][7]) ? 1 : 0) - inna(i));
    // baza zna obraz tej karty i nie jest to obraz ze zdjęcia: im wyraźniejsze zdjęcie, tym mniej wart jest sam numer
    const obcy = i => !A1.has(i) && !braki.has(i), kara = d0 <= 10 ? 8 : d0 <= 16 ? 5 : 1;
    for (const i of B) { const n = nr(i); if (n >= 9 || n >= 4 && kod(i)) daj(i, 7 + n + (kod(i) ? 3 : 0) - (obcy(i) ? kara : 0)); }
    // niewyraźny obraz mógł wskazać zupełnie inną kartę: numer razem z kodem zestawu trafia na listę bez względu na nazwę
    if (d0 > 14) {
      const zObrazu = new Set(wyn.keys());
      for (const [i, p] of zNazwy()) if (!zObrazu.has(i)) daj(i, 4 + p);
      for (const [i, p] of zNumeru(X, T, linie, kat, ID)) if (!zObrazu.has(i) && (p > 9 || kod(i))) daj(i, 6 + p + (kod(i) ? 3 : 0) + (rys(kat[i][7]) ? 3 : 0));
    }
    const L = [...wyn].sort((a, b) => b[1] - a[1]), g = L[0]?.[1] || 0, num = L.length ? nr(L[0][0]) : 0;
    // przedruk z tym samym rysownikiem i nazwą zawsze zostaje do wyboru; bez odczytanego numeru także karty spoza bazy odcisków
    const p0 = L[0]?.[0], ry = p0 === undefined ? -1 : kat[p0][7];
    const siostry = p0 === undefined ? [] : (X.nazwy.get(nazwaK(kat[p0][2])) || []).filter(i => i !== p0 && (PRZEDRUKI.includes(ID(i)) && kat[i][7] === ry || num < 9 && braki.has(i) && (!kod(p0) || kod(i)) && (kat[i][7] === ry || !(kat[i][7] >= 0)))).slice(-7);
    // karta spoza wyników obrazu jest pewna tylko wtedy, gdy obraz był wyraźny, a baza po prostu jej nie zna
    const pewna = L.length > 0 && !obcy(p0) && (d0 <= 14 || A1.has(p0)) && !siostry.length && (num >= 9 ? L.length < 2 || g - L[1][1] >= 3 : num >= 5 ? L.length < 2 || g - L[1][1] >= 4 : L.length === 1 && trafienie.d <= (kod(p0) || rys(kat[p0][7]) ? 18 : 15));
    // najbliższa z obrazu zostaje na liście zawsze, nawet gdy numer wskazuje inną
    const kolej = [...new Set([p0, ...siostry, A[0]?.[0], ...L.map(x => x[0])])].filter(i => i !== undefined);
    return { karty: pewna ? [p0] : kolej.filter((i, k) => !k || siostry.includes(i) || i === A[0]?.[0] || (wyn.get(i) || 0) >= g - (num >= 9 ? 3 : 12)).slice(0, 8), wszystkie: kolej.slice(0, 12), pewna, numer: num >= 5, jezyk: T.jezyk, przedruk: siostry.some(i => PRZEDRUKI.includes(ID(i))), blisko: trafienie.lista };
  }
  // sam tekst: numer z sumą i nazwa z góry karty, a przy remisie kod zestawu
  const zN = zNumeru(X, T, linie, kat, ID);
  for (const [i, p] of zN) daj(i, p + (kod(i) ? 3 : 0) + (rys(kat[i][7]) ? 1 : 0));
  for (const [i, p] of zNazwy()) if (!zN.has(i)) daj(i, p);
  const L = [...wyn].sort((a, b) => b[1] - a[1]);
  return { karty: L.filter(x => x[1] >= L[0][1] - 1).map(x => x[0]).slice(0, 8), wszystkie: L.map(x => x[0]).slice(0, 12), pewna: L.length > 0 && zN.has(L[0][0]) && L[0][1] >= 10 && (L.length < 2 || L[0][1] - L[1][1] >= 3), numer: L.length > 0 && zN.has(L[0][0]), jezyk: T.jezyk };
}
