// Wyszukiwarka kart: rozumie nazwę, numer i zestaw naraz, poprawia literówki i pisownię ze słuchu, podpowiada, jak zawęzić wynik.
// Sama logika, bez ekranu. Ekran jest w szukaj-okno.js.
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ł/g, 'l').replace(/ß/g, 'ss');
export const slowa = s => ' ' + norm(s).replace(/[^a-z0-9♂♀!?]+/g, ' ').trim() + ' ';
export const nr = s => norm(s).replace(/^([a-z]*)0+(?=\d)/, '$1');
const LICZBA = /^\d+$/;

/* ---------- spis ---------- */
// Polskie słowa, których nie ma na kartach: typ, rodzaj karty, wykończenie
const TYPY = { Grass: 'trawa trawiasty roslinny', Fire: 'ogien ognisty', Water: 'woda wodny', Lightning: 'elektryczny piorun', Psychic: 'psychiczny', Fighting: 'walka walczacy', Darkness: 'mrok mroczny ciemny', Metal: 'metalowy stalowy', Fairy: 'wrozka', Dragon: 'smok smoczy', Colorless: 'bezbarwny zwykly' };
let H = [], znane = null, posortowane = [], numery = new Set(), nazwy = new Map(), Z = [], czesc = new Map();

export async function zbuduj(kat, slo) {
  const dod = new Map(), rodz = slo.warianty.map(w => w.split('/')[0]), zs = slo.zestawy.map(z => slowa([z.n, z.alt, z.ab, z.id, nr(z.id), z.serie].join(' ')));
  H = [];
  for (let i = 0; i < kat.length; i++) {
    const c = kat[i], r = [...new Set(c[8].map(v => rodz[v[0]]))], k = [c[5], c[6], c[7], c[4], r].join('|');
    let d = dod.get(k);
    if (d === undefined) dod.set(k, d = slowa([c[5] === 'T' ? 'trener' : c[5] === 'E' ? 'energia' : TYPY[c[6] || 'Colorless'], r.includes('holo') && 'holo', r.includes('reverse') && 'reverse odwrotne', c[4], slo.ilustratorzy[c[7]]].filter(Boolean).join(' ')));
    H.push({ n: slowa(c[2]), a: slowa(c[3]), s: zs[c[0]], d, no: nr(c[1]), t: slo.zestawy[c[0]].t });
    if (i % 3000 === 2999) await new Promise(f => setTimeout(f));
  }
  Z = slo.zestawy.map((z, i) => ({ i, s: slowa([z.n, z.alt, z.ab, z.id, nr(z.id)].join(' ')), n: slowa(z.n), d: z.d, ile: 0 }));
  for (const c of kat) Z[c[0]].ile++;
  znane = null;
  return H;
}
// Słownik do literówek powstaje dopiero przy pierwszym szukaniu
function slownik() {
  if (znane) return;
  znane = new Map(); nazwy = new Map(); numery = new Set();
  const licz = (t, waga) => { for (const w of t.trim().split(' ')) if (w) znane.set(w, (znane.get(w) || 0) + waga); }, dd = new Set();
  H.forEach((h, i) => { licz(h.n, 3); licz(h.a, .5); numery.add(h.no); dd.add(h.d); const k = h.n.trim(), x = nazwy.get(k); x ? x.n++ : nazwy.set(k, { i, n: 1, k }); });
  for (const z of Z) licz(z.s, 5);
  for (const d of dd) licz(d, .2);
  posortowane = [...znane.keys()].sort(); czesc = new Map();
}
const zacznij = w => { let a = 0, b = posortowane.length; while (a < b) { const m = a + b >> 1; posortowane[m] < w ? a = m + 1 : b = m; } return posortowane[a]?.startsWith(w); };

/* ---------- literówki ---------- */
// „pikaczu”, „czarizard”, „iwi”: ta sama wymowa zapisana po polsku
const brzmi = w => w.replace(/cz|ch/g, 'C').replace(/sz|sh/g, 'S').replace(/ph/g, 'f').replace(/ck|[cq]/g, 'k').replace(/x/g, 'ks').replace(/ee|ea|[yj]/g, 'i').replace(/oo|ou/g, 'u').replace(/w/g, 'v').replace(/z/g, 's').replace(/(.)\1+/g, '$1');
// najmniej poprawek, żeby z wpisanego słowa zrobić początek innego (przestawione sąsiednie litery liczą się raz)
function poprawek(a, b, limit) {
  const m = a.length, n = Math.min(b.length, m + limit); let p2 = null, p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const w = [i]; let naj = i;
    for (let j = 1; j <= n; j++) {
      w[j] = Math.min(p[j] + 1, w[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) w[j] = Math.min(w[j], p2[j - 2] + 1);
      if (w[j] < naj) naj = w[j];
    }
    if (naj > limit) return 99;
    p2 = p; p = w;
  }
  return Math.min(...p);
}
function podobne(w) {
  if (czesc.has(w)) return czesc.get(w);
  const limit = w.length < 4 ? 0 : w.length < 7 ? 1 : 2, bw = brzmi(w), K = [];
  for (const [x, ile] of znane) {
    if (LICZBA.test(x) || x.length < 3 || x.length < w.length - 2) continue;
    const bx = brzmi(x); let d = 99;
    if (bw.length > 2 && bx.startsWith(bw)) d = bx === bw ? .3 : .6;
    else if (limit) { d = poprawek(w, x, limit); if (d > limit && bw.length > 3) d = poprawek(bw, bx, 1) + .7; }
    // cudza pierwsza litera to rzadko literówka
    if (d < 3) K.push([x, d + (x[0] !== w[0] && bx[0] !== bw[0] ? .8 : 0) + (x.length > w.length ? Math.min(.4, (x.length - w.length) * .05) : 0) - Math.min(.45, Math.log10(1 + ile) * .15)]);
  }
  K.sort((a, b) => a[1] - b[1]);
  const o = K.filter(k => k[1] <= K[0][1] + .35).slice(0, 4).map(k => k[0]);
  czesc.set(w, o);
  return o;
}

/* ---------- zapytanie ---------- */
const PUSTE = /^(karta|karty|karte|kart|nr|numer|numerem|zestaw|zestawu|z|ze|w|i|na|od|the)$/;
export function zapytanie(q) {
  let t = norm(q).replace(/#/g, ' ').replace(/(\d)\s*(?:\/|\\|\bz\b|\bna\b)\s*(?=\d)/g, '$1/').replace(/\s*\/\s*/g, '/').split(/[^a-z0-9♂♀!?\/]+/).filter(Boolean);
  if (t.length > 1) { const b = t.filter(w => !PUSTE.test(w)); if (b.length) t = b; }
  if (H.length) slownik();
  const L = [];
  for (const w of t) {
    const p = w.split('/');
    if (p.length > 1 && p[0]) { L.push({ no: nr(p[0]), t: p[1] ? nr(p[1]) : '' }); continue; }
    const x = p.join('');
    if (!x) continue;
    // „pikachu25”, „obf125”: sklejone litery z numerem rozdzielam, chyba że to prawdziwy numer (TG11, SV049)
    const m = /^([a-z]{2,})(\d{1,3})$/.exec(x);
    if (m && znane && !numery.has(nr(x)) && !zacznij(x)) { L.push({ w: m[1], no: m[1] }, { w: m[2], no: nr(m[2]) }); continue; }
    L.push({ w: x, no: nr(x) });
  }
  L.forEach((x, i) => {
    if (x.w === undefined) return;
    // „25 102” to także numer 25 z zestawu, który ma 102 karty
    if (LICZBA.test(x.w) && i && LICZBA.test(L[i - 1].w)) x.po = L[i - 1].no;
    if (znane && !/\d/.test(x.w) && !zacznij(x.w) && !(x.w.length > 2 && [...nazwy.keys()].some(n => n.includes(x.w)))) x.alt = podobne(x.w);
  });
  return L;
}
function punkt(h, t) {
  if (t.w === undefined) return h.no === t.no && (!t.t || /[a-z]/.test(t.t) || !h.t || String(h.t).startsWith(t.t)) ? String(h.t) === t.t ? 12 : t.t ? 7 : 11 : 0;
  const e = ' ' + t.w + ' ', p = ' ' + t.w, cyfry = LICZBA.test(t.w); let s = 0;
  if (/\d/.test(t.w) && h.no === t.no) s = 8;
  if (t.po && h.no === t.po && String(h.t) === t.no) s = 9;
  if (h.n.includes(e)) s = Math.max(s, 10); else if (h.n.includes(p)) s = Math.max(s, 6);
  else if (h.a.includes(p)) s = Math.max(s, h.a.includes(e) ? 7 : 4);
  else if (h.s.includes(e)) s = Math.max(s, 5); else if (!cyfry && t.w.length > 2 && h.d.includes(e)) s = Math.max(s, 4); else if (!cyfry && h.s.includes(p)) s = Math.max(s, 3);
  else if (!cyfry && t.w.length > 1 && /^[a-z]+\d/.test(h.no) && h.no.startsWith(t.w)) s = Math.max(s, 3);
  else if (!cyfry && t.w.length > 3 && h.d.includes(p)) s = Math.max(s, 2);
  else if (t.w.length > 2 && !cyfry && h.n.includes(t.w)) s = Math.max(s, 1);
  return s;
}
// ile punktów ma karta; 0, gdy choć jedno słowo do niej nie pasuje
export function pkt(h, T) {
  let suma = 0;
  for (const t of T) {
    let s = punkt(h, t);
    if (!s && t.alt) for (const w of t.alt) s = Math.max(s, punkt(h, { w, no: w }) * .9);
    if (!s) return 0;
    suma += s;
  }
  const f = T[0], cala = T.every(t => t.w !== undefined) && h.n === ' ' + T.map(t => t.w).join(' ') + ' ';
  return suma + (f?.w && (h.n.startsWith(' ' + f.w) || f.alt?.some(w => h.n.startsWith(' ' + w))) ? 2 : 0) + (cala ? 2 : 0);
}

/* ---------- wyniki ---------- */
// filtr(i): czy karta przechodzi przez filtry; luz: czy przy braku wyniku pokazać najbliższe; waga(i): co jest ważniejsze przy tej samej trafności
export function szukaj(q, { filtr = () => true, waga = () => 0, luz = true } = {}) {
  const T = zapytanie(q), licz = T => { const o = []; for (let i = 0; i < H.length; i++) { const p = pkt(H[i], T); if (p && filtr(i)) o.push([i, p, waga(i)]); } return o; };
  let o = T.length ? licz(T) : [], bez = '';
  // Nic nie pasuje do wszystkich słów naraz: pokazuję najbliższe, pomijając jedno z nich
  if (luz && !o.length && T.length > 1) {
    let naj = null;
    T.forEach((t, n) => { const r = licz(T.filter((_, m) => m !== n)); if (r.length && (!naj || r.length < naj.r.length)) naj = { r, t }; });
    if (naj) { o = naj.r; bez = naj.t.w ?? naj.t.no + (naj.t.t ? '/' + naj.t.t : ''); }
  }
  o.sort((a, b) => b[1] - a[1] || b[2] - a[2] || a[0] - b[0]);
  return { T, wyn: o.map(x => x[0]), pkt: o.map(x => x[1]), bez, poprawka: poprawka(T) };
}
// „pikaczu” → „pikachu”: pokazuję, co zrozumiałem
function poprawka(T) { return T.some(t => t.alt?.length) ? T.map(t => t.w === undefined ? t.no + (t.t ? '/' + t.t : '') : t.alt?.[0] || t.w).join(' ') : ''; }

const pasujeS = (s, t) => { const f = w => s.includes(' ' + w + ' ') ? 2 : !LICZBA.test(w) && s.includes(' ' + w) ? 1 : 0; return f(t.w) || (t.alt ? Math.max(0, ...t.alt.map(f)) * .9 : 0); };
// Zestawy, których dotyczy zapytanie: wszystkie słowa muszą pasować do nazwy albo skrótu
export function zestawy(q, waga = () => 0) {
  const T = zapytanie(q);
  if (!T.length || T.some(t => t.w === undefined)) return [];
  return Z.map(z => { let p = 0; for (const t of T) { const x = pasujeS(z.s, t); if (!x) return null; p += x; } return { i: z.i, p: p / T.length + (z.n.trim() === T.map(t => t.w).join(' ') ? 1 : 0), n: z.ile, w: waga(z.i), d: z.d }; })
    .filter(Boolean).sort((a, b) => b.p - a.p || b.w - a.w || b.d.localeCompare(a.d));
}
// Dokończenie nazwy: „char” → Charizard, Charmander, Charmeleon
export function dokoncz(q, ile = 4) {
  const T = zapytanie(q);
  if (!T.length || T.some(t => t.w === undefined || /^\d+$/.test(t.w))) return [];
  const wpis = ' ' + T.map(t => t.alt?.[0] || t.w).join(' ') + ' ', o = [];
  for (const x of nazwy.values()) {
    const n = ' ' + x.k + ' '; let ok = true;
    for (const t of T) if (!(t.alt?.length ? t.alt : [t.w]).some(w => n.includes(' ' + w))) { ok = false; break; }
    if (ok && n !== wpis) o.push({ ...x, w: (n.startsWith(wpis.trimEnd()) ? 1000 : 0) + x.n });
  }
  return o.sort((a, b) => b.w - a.w || a.k.length - b.k.length).slice(0, ile);
}
// W których zestawach są te wyniki
export function wZestawach(wyn, kat, ile = 4, waga = () => 0) {
  const m = new Map();
  for (const i of wyn) m.set(kat[i][0], (m.get(kat[i][0]) || 0) + 1);
  return m.size < 2 ? [] : [...m].map(([z, n]) => ({ z, n, w: waga(z) })).sort((a, b) => b.w - a.w || b.n - a.n || Z[b.z].d.localeCompare(Z[a.z].d)).slice(0, ile);
}
export const indeks = () => H;
