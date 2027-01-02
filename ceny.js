// Ceny z Cardmarket podawane przez otwartą bazę TCGdex i kursy walut z NBP.
// Gdy baza nie ma europejskiej ceny karty albo podaje cenę innej karty, sięgam do publicznego cennika Cardmarket,
// a gdy i tam jej nie ma, zostaje cena z USA (TCGplayer) z tej samej odpowiedzi.
const API = 'https://api.tcgdex.net/v2/en/cards/';
const POLA = ['avg', 'low', 'trend', 'avg1', 'avg7', 'avg30'];
export const GODZINA = 36e5;

// Ile ceny zostaje przy gorszym stanie. To założenia: notowania Cardmarket obejmują wszystkie stany razem, a ja biorę je za cenę karty prawie idealnej.
export const STAN_M = { MT: 1, NM: 1, EX: .85, GD: .65, LP: .5, PL: .35, PO: .2 };

const mediana = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const cena = (p, k) => { const n = Number(p[k]); return Number.isFinite(n) && n > 0 ? n : null; };

// Zmiana numeru każe pobrać wszystkie ceny od nowa, gdy zmienia się sposób ich czytania.
export const WERSJA = 3;

// poprawki.json: { zestaw: { numer: [produkt innej karty albo 0, właściwy produkt] } }. Baza przypisała np. wersji z ilustracją cenę
// zwykłej i takiej ceny nie biorę. Gdy baza się poprawi, właściwy produkt zadziała sam.
let lista;
async function bledne(id) {
  lista ??= fetch('poprawki.json').then(r => r.json()).then(d => d.zle);
  try { const i = id.lastIndexOf('-'); return (await lista)[id.slice(0, i)]?.[id.slice(i + 1)] || []; } catch { lista = null; return []; }
}

// Ceny właściwych produktów raz dziennie wybiera z cennika Cardmarket zadanie „Cennik Cardmarket” i zapisuje w gałęzi "dane-cardmarket":
// { v, t: dzień cennika, c: { produkt: [[ceny], [ceny wersji reverse]] } }. Pobieram je tylko wtedy, gdy trafi się taka karta.
const CENNIK = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane-cardmarket/cardmarket.json', PUSTE = POLA.map(() => null);
let cennik, cennikDo = 0;
async function zCennika(k, nr) {
  if (Date.now() > cennikDo) {
    cennikDo = Date.now() + 3 * GODZINA;
    cennik = fetch(CENNIK, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null)
      .then(d => { const ok = d?.v === 1 && d.c && Date.now() - Date.parse(d.t) < 14 * 24 * GODZINA; if (!ok) cennikDo = Date.now() + 6e4; return ok ? d : null; });
  }
  const d = await cennik, x = d?.c[nr];
  return x ? { ...k, v: { ...k.v, [nr]: { n: x[0], h: x[1] || PUSTE } }, u: d.t, g: nr, r: 1 } : k;
}

// Najzwyklejszy wariant na początku: zwykła, holo, reverse, a dopiero potem folie, stemple i edycje. Od tego zależy, którą cenę widać na listach.
export function ranga(k) { const [t, sub, st, fo, ju] = k.split('/'); return ({ normal: 0, holo: 1, reverse: 2 }[t] ?? 3) + (sub && sub !== 'unlimited' ? 10 : 0) + (st ? 10 : 0) + (fo ? 10 : 0) + (ju ? 20 : 0); }

// Wersja, której cenę pokazują listy: najzwyklejsza z numerem Cardmarket. Cardmarket trzyma pierwszą edycję razem ze zwykłą,
// więc gdy numer ma tylko pierwsza edycja, biorę go dla zwykłej. Karta holo z boosterów bywa też bez folii w gotowej talii i ta wersja
// kosztuje wiele razy więcej; z boosterów jest ta, która ma wspólny numer z reverse holo. W: [[wersja, numer]] w kolejności ranga
export function glowna(W) {
  const a = W.find(x => x[1]), b = W[0] || ['', 0], r = W.find(x => x[1] && x[0] === 'reverse////'), h = r && a[1] !== r[1] && W.find(x => x[1] === r[1] && x[0] === 'holo////');
  if (h) return h;
  return a && /1st-edition/.test(a[0]) && !/1st-edition/.test(b[0]) ? [b[0], a[1]] : a || b;
}

// Ceny wszystkich kart katalogu, po jednej na kartę, z tego samego zadania: { v, t: dzień cennika, c: { zestaw: { numer: centy } } }.
// Służą listom, gdy przeglądarka nie zna jeszcze dokładnej ceny karty. Pobieram je dopiero wtedy, gdy ktoś otworzy listę kart.
const KARTY = CENNIK.replace('cardmarket.json', 'ceny-kart.json');
let zb = null, zbDo = 0;
export const zbiorcza = id => { const i = id.lastIndexOf('-'), c = zb?.c[id.slice(0, i)]?.[id.slice(i + 1)]; return c ? c / 100 : 0; };
export const zbiorczeZ = () => zb?.t || '';
export async function wczytajZbiorcze() {
  if (Date.now() < zbDo) return false;
  zbDo = Date.now() + 3 * GODZINA;
  try {
    const r = await fetch(KARTY, { cache: 'no-cache' }), d = r.ok ? await r.json() : null, ok = d?.v === 1 && d.c && Date.now() - Date.parse(d.t) < 14 * 24 * GODZINA;
    if (!ok) { zbDo = Date.now() + 6e4; return false; }
    const nowe = d.t !== zb?.t; zb = d; return nowe;
  } catch { zbDo = Date.now() + 6e4; return false; }
}

// Ceny w dolarach: h holo, n zwykła, r reverse, p pierwsza edycja. Najpierw główny produkt karty, potem jej rodzaje bez stempla.
function zUSA(d) {
  const L = [d.pricing?.tcgplayer, ...(d.variants_detailed || []).filter(x => !x?.stamp?.some(s => s !== '1st-edition')).map(x => x?.pricing?.tcgplayer)].filter(Boolean);
  const c = (...k) => { for (const n of k) for (const t of L) if (Number(t[n]?.marketPrice) > 0) return Number(t[n].marketPrice); return 0; };
  const zw = ['holofoil', 'unlimited-holofoil'], pap = ['normal', 'unlimited'], us = { h: c(...zw, ...pap), n: c(...pap, ...zw), r: c('reverse-holofoil'), p: c('1st-edition-holofoil', '1st-edition') };
  return Object.values(us).some(Boolean) ? us : null;
}

// Zapis w albumie: v = { idProduktu: { n: [zwykłe pola], h: [pola wersji reverse] } }, g = główny produkt, u = data notowań,
// o = czy baza ma obraz, us = ceny z USA, z = 1, gdy pominięto cenę innej karty, r = 1, gdy g to produkt sprawdzony w poprawki.json
export function odczytajKarte(d, [zly, wlasciwy] = []) {
  const v = {};
  let u = '', z = 0;
  for (const p of [...(d.variants_detailed || []).map(x => x?.pricing?.cardmarket), d.pricing?.cardmarket]) {
    if (!p?.idProduct || v[p.idProduct]) continue;
    if (p.idProduct === zly) { z = 1; continue; }
    v[p.idProduct] = { n: POLA.map(k => cena(p, k)), h: POLA.map(k => cena(p, k + '-holo')) };
    if (String(p.updated) > u) u = String(p.updated);
  }
  const g = v[wlasciwy] ? wlasciwy : d.pricing?.cardmarket?.idProduct, us = zUSA(d);
  return { w: WERSJA, v, u: (u || (us ? String(d.pricing?.tcgplayer?.updated || new Date().toISOString()) : '')).slice(0, 10), o: !!d.image, g: v[g] ? g : z ? 0 : Number(Object.keys(v)[0]) || 0, ...(us && { us }), ...(z && { z }), ...(v[wlasciwy] && { r: 1 }) };
}

export async function pobierz(id, sygnal) {
  const r = await fetch(API + encodeURIComponent(id), { signal: sygnal });
  if (!r.ok && r.status !== 404) throw new Error('HTTP ' + r.status);
  const p = await bledne(id), k = odczytajKarte(r.ok ? await r.json() : {}, p);
  return p[1] && !k.r ? zCennika(k, p[1]) : k;
}

// Historia: najwyżej jeden wpis na dzień notowań, dla głównego produktu karty [dzień, cena, cena reverse].
export function zHistoria(nowa, stara) {
  const h = nowa.z && stara?.w !== WERSJA ? [] : [...(stara?.h || [])], p = nowa.v[nowa.g];
  if (p && nowa.u) {
    const w = [nowa.u, srodek(p.n)?.eur ?? null, srodek(p.h)?.eur ?? null], i = h.findIndex(x => x[0] === nowa.u);
    if (i >= 0) h[i] = w; else h.push(w);
  }
  return { ...nowa, h: h.slice(-400), t: Date.now(), ...(stara?.d && { d: stara.d }) };
}

export function srodek([avg, low, trend, a1, a7, a30]) {
  // Trend rzadko sprzedawanej karty bywa pusty: Cardmarket wpisuje wtedy 0,02 €, choć karta kosztuje setki. Zastępuje go średnia sprzedaż.
  const s = [avg, a7, a30].filter(Boolean);
  if (trend && s.length > 1 && trend < .05 * Math.min(...s)) trend = avg;
  const b = [trend, a7, a30].filter(Boolean), m = b.length ? mediana(b) : avg || a1 || low;
  if (!m) return null;
  const rozrzut = b.length > 1 ? (Math.max(...b) - Math.min(...b)) / m : 1;
  return { eur: m, low, a1, a7, a30, trend, pewnosc: rozrzut <= .15 ? 2 : rozrzut <= .4 ? 1 : 0 };
}

// Jedna bardzo droga sprzedaż podbija trend i średnią z tygodnia, choć w ofertach karta dalej kosztuje grosze.
export const podbita = c => !!(c && c.a30 && c.low && c.eur > 2 * c.a30 && c.low < .25 * c.eur);

// Ile euro kosztuje dolar; bez kursu cen z USA nie pokazuję.
let dolar = 0;
export const ustawDolara = k => { dolar = k?.u > 0 && k.k > 0 ? k.u / k.k : 0; };
function wUSA(c, w) {
  const u = c.us, d = !u ? 0 : /1st-edition/.test(w) ? u.p : /^reverse/.test(w) ? u.r : /^normal/.test(w) ? u.n : u.h || u.n;
  return d && dolar ? { eur: d * dolar, low: null, a1: null, a7: null, a30: null, trend: null, pewnosc: 0, dol: d, u: c.u, ...(c.z && { innej: 1 }) } : null;
}

// Cena rynkowa wariantu: mediana trendu oraz średnich z 7 i 30 dni. Pole dol oznacza cenę z USA,
// a usa podpowiada cenę amerykańską, gdy różni się od europejskiej tak bardzo, że jedna z nich może być błędna.
export function rynek(c, cm, wariant = '') {
  if (!c?.v) return null;
  const p = c.v[cm] || c.v[c.g], swoj = c.v[cm] || c.r && p, pierwsza = /1st-edition/.test(wariant), us = wUSA(c, wariant || '');
  // Cardmarket nie rozdziela pierwszej edycji od zwykłej, a w USA ma ona własną cenę
  if (pierwsza && us && (!c.v[cm] || Number(cm) === c.g)) return us;
  const rev = /^reverse/.test(wariant || ''), a = p && srodek(rev ? p.h : p.n), b = a || p && srodek(rev ? p.n : p.h);
  if (!b) return us;
  const x = us && us.eur / b.eur, inna = x && Math.max(us.eur, b.eur) > 5 && (x > 8 || x < .25);
  return { ...b, pewnosc: a && swoj && !pierwsza && !inna ? b.pewnosc : 0, u: c.u, ...(inna && { usa: us.dol }) };
}

export async function kursEuro() {
  const zrodla = [
    ['https://api.nbp.pl/api/exchangerates/tables/a/?format=json', d => { const m = w => d[0].rates.find(x => x.code === w)?.mid; return [m('EUR'), d[0].effectiveDate, 'NBP', m('USD')]; }],
    ['https://api.frankfurter.dev/v1/latest?base=EUR&symbols=PLN,USD', d => [d.rates.PLN, d.date, 'EBC', d.rates.PLN / d.rates.USD]],
  ];
  for (const [adres, f] of zrodla) try {
    const r = await fetch(adres);
    if (!r.ok) continue;
    const [k, d, z, u] = f(await r.json());
    if (k > 1 && k < 20) return { k, d, z, u: u > .5 && u < 20 ? u : 0, t: Date.now() };
  } catch { }
  return null;
}
