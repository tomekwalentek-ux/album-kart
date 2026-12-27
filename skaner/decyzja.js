// Łączy wynik z obrazu i odczytany tekst w jedną odpowiedź: która to karta i jak bardzo jestem pewny.
const JEZYKI = ['EN', 'DE', 'FR', 'IT', 'ES', 'PT', 'PL', 'NL'];
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nazwaK = s => norm(s).replace(/[^a-z0-9♀♂]+/g, '');
const bezZer = s => norm(s).replace(/^([a-z]*)0+(?=\d)/, '$1');
// Przedruki ze starym numerem na karcie: po samym numerze nie do odróżnienia od pierwowzoru.
const PRZEDRUKI = ['30th-c', 'cel25cc'];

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

// braki = numery kart, których obrazu nie ma w bazie odcisków, więc sam obraz nigdy ich nie wskaże
export function zdecyduj(trafienie, linie, kat, slo, braki = new Set()) {
  const X = przygotuj(kat, slo), T = zTekstu(linie || []), ID = i => slo.zestawy[kat[i][0]].id, tot = i => String(slo.zestawy[kat[i][0]].t);
  const wyn = new Map(), daj = (i, p) => wyn.set(i, Math.max(p, wyn.get(i) || 0));
  if (trafienie) {
    // karty z tą samą ilustracją oraz pozostałe o tej samej nazwie (także te, których obrazu baza nie ma)
    const d0 = trafienie.lista[0]?.[1] ?? 99, A = trafienie.lista.filter(x => x[1] <= d0 + 8), naz = new Set(A.slice(0, 6).map(x => nazwaK(kat[x[0]][2])));
    const A1 = new Map(A), B = [...naz].flatMap(n => X.nazwy.get(n) || []).filter(i => !A1.has(i));
    const kod = i => { const a = slo.zestawy[kat[i][0]].ab.toUpperCase().split('|').filter(x => x.length > 2); return T.kody.some(k => a.some(x => k.startsWith(x) || k.length > 4 && roznica(k.slice(0, x.length), x) < 2)); };
    const nr = i => {
      const n = bezZer(kat[i][1]), t = tot(i); let w = 0;
      for (const x of T.numery) {
        if (x.cyfry) { const c = kat[i][1].replace(/\D/g, '') + t.padStart(/^\d{3}$/.test(kat[i][1]) ? 3 : 0, '0'); if (c.length > 3) w = Math.max(w, [8, 6, 3][roznica(x.cyfry, c)] || 0); continue; }
        if ((x.n === n || x.n0 === n) && x.t === t) w = Math.max(w, 10);
        else if (x.promo && x.n === n) w = Math.max(w, 10);
        else if (x.n === n || x.n0 === n) w = Math.max(w, /[a-z]/.test(n) ? 9 : 4);
        else if (x.t === t && roznica(x.n0, n) < 2 && n.length > 1) w = Math.max(w, 5);
      }
      return w;
    };
    for (const [i, d] of A) daj(i, 10 - (d - d0) * .5 + nr(i) + (kod(i) ? 3 : 0));
    for (const i of B) { const n = nr(i); if (n >= 9 || n >= 4 && kod(i)) daj(i, 7 + n + (kod(i) ? 3 : 0)); }
    const L = [...wyn].sort((a, b) => b[1] - a[1]), g = L[0]?.[1] || 0, num = L.length ? nr(L[0][0]) : 0;
    // przedruk z tym samym rysownikiem i nazwą zawsze zostaje do wyboru; bez odczytanego numeru także karty spoza bazy odcisków
    const p0 = L[0]?.[0], ry = p0 === undefined ? -1 : kat[p0][7];
    const siostry = p0 === undefined ? [] : (X.nazwy.get(nazwaK(kat[p0][2])) || []).filter(i => i !== p0 && (PRZEDRUKI.includes(ID(i)) && kat[i][7] === ry || num < 9 && braki.has(i) && (kat[i][7] === ry || !(kat[i][7] >= 0)))).slice(-7);
    const pewna = L.length > 0 && !siostry.length && (num >= 9 ? L.length < 2 || g - L[1][1] >= 3 : num >= 5 ? L.length < 2 || g - L[1][1] >= 4 : L.length === 1 && trafienie.d <= 18);
    const kolej = [...new Set([L[0]?.[0], ...siostry, ...L.map(x => x[0])])].filter(i => i !== undefined);
    return { karty: pewna ? [L[0][0]] : kolej.filter((i, k) => !k || siostry.includes(i) || (wyn.get(i) || 0) >= g - (num >= 9 ? 3 : 12)).slice(0, 8), wszystkie: kolej.slice(0, 12), pewna, numer: num >= 5, jezyk: T.jezyk, przedruk: siostry.some(i => PRZEDRUKI.includes(ID(i))) };
  }
  // sam tekst: numer z sumą i nazwa z góry karty
  const gora = (linie || []).filter(l => l.y < .16 && l.w).sort((a, b) => b.w - a.w).slice(0, 5).map(l => nazwaK(l.t.replace(/^(basic|stage\s*[12]|v-?union)/i, '').replace(/\bhp\s*\d+.*$/i, ''))).filter(x => x.length > 2);
  for (const x of T.numery) if (x.t) for (const i of [...(X.numery.get(x.n + '/' + x.t) || []), ...(x.n0 !== x.n ? X.numery.get(x.n0 + '/' + x.t) || [] : [])]) {
    const n = nazwaK(kat[i][2]), o = [n, ...kat[i][3].split('|').map(nazwaK).filter(Boolean)];
    const z = Math.max(0, ...gora.map(g => Math.max(...o.map(y => y === g ? 6 : g.includes(y) && y.length > 3 ? 5 : roznica(g, y) <= Math.max(1, y.length / 5) ? 4 : 0))));
    daj(i, 6 + z);
  }
  const L = [...wyn].sort((a, b) => b[1] - a[1]);
  return { karty: L.filter(x => x[1] >= L[0][1] - 1).map(x => x[0]).slice(0, 8), wszystkie: L.map(x => x[0]).slice(0, 12), pewna: L.length > 0 && L[0][1] >= 10 && (L.length < 2 || L[0][1] - L[1][1] >= 3), numer: L.length > 0, jezyk: T.jezyk };
}
