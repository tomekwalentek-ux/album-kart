// Ekran „Radar”: filtry, sprawdzian na cenach z przeszłości, lista, mapa kart i zestawy. Tu powstaje też trend na stronie karty.
// Obliczenia są w radar-licz.js, filtry i rozumienie tekstu w radar-filtry.js, rysunki w radar-wykresy.js.
import * as L from './radar-licz.js';
import * as F from './radar-filtry.js';
import * as R from './radar-wykresy.js';
import * as Szukaj from './szukaj.js';
import { liniowy, obsluga } from './staty.js';

const GIT = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/', DANE = GIT + 'dane-rzadkosci/radar.json', CENY = GIT + 'dane-cardmarket/radar-ceny.json', GODZ = 36e5;
const START = '2027-01-01', dzien = s => Math.round(Date.parse(s) / 864e5), { zn, klZm } = R;
const IK = {
  filtry: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.3"/><circle cx="8" cy="17" r="2.3"/>', lista: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  mapa: '<path d="M4 4v16h16"/><circle cx="9" cy="14" r="1.3"/><circle cx="13" cy="9" r="1.3"/><circle cx="17.5" cy="12" r="1.3"/><circle cx="17" cy="6" r="1.3"/>', zestawy: '<rect x="4" y="4" width="10" height="9" rx="1"/><rect x="17" y="4" width="3" height="9" rx="1"/><rect x="4" y="16" width="5" height="4" rx="1"/><rect x="12" y="16" width="8" height="4" rx="1"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>', wyslij: '<path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6"/>', radar: '<path d="M12 12l6.5-6.5M12 3a9 9 0 1 0 9 9M12 7.5a4.5 4.5 0 1 0 4.5 4.5"/><circle cx="12" cy="12" r=".6"/>'
};
const ik = n => `<svg class="ik" viewBox="0 0 24 24" aria-hidden="true">${IK[n]}</svg>`;
export const IKONA = ik('radar');
const WYGLAD = { lista: 'Lista', mapa: 'Mapa', zestawy: 'Zestawy' };
const SORT = { sila: 'Siła trendu', zmiana: 'Największy wzrost', spadek: 'Największy spadek', wahania: 'Najmniejsze wahania', szczyt: 'Najdalej od szczytu', 'cena-': 'Najdroższe', 'cena+': 'Najtańsze', nowe: 'Najnowsze', stare: 'Najstarsze' };
// kolumny na komputerze: [pole, nagłówek, kolejność po kliknięciu]
const KOL = [['m', 'Miesiąc', 'zmiana', 'm'], ['k', 'Kwartał', 'zmiana', 'k'], ['r', 'Rok', 'zmiana', 'r'], ['dd', 'Od szczytu', 'szczyt'], ['wah', 'Wahania', 'wahania']];
const WIEKI = [['', 'wszystkie'], ['0', '0–2'], ['1', '2–7'], ['2', '7–15'], ['3', '15+']];
const med = a => { const s = Float64Array.from(a).sort(); return s.length ? L.kwantyl(s, .5) : NaN; };
const wpisz = (e, h) => { if (e && e._h !== h) { e._h = h; e.innerHTML = h; return true; } return false; };
const pauza = () => new Promise(f => setTimeout(f));

const dobreD = d => d?.v === 1 && /^\d{4}-\d\d-\d\d$/.test(d.t) && d.n > 30 && d.n < 400 && d.z && Object.keys(d.z).length > 20 && Object.values(d.z).every(W => Array.isArray(W) && W.every(w => typeof w[0] === 'string' && typeof w[2] === 'string'));
const dobreC = d => d?.v === 1 && /^\d{4}-\d\d-\d\d$/.test(d.t) && d.c && Object.keys(d.c).length > 500;

// A: dane i funkcje z app.js
export function utworz(A) {
  const { $, esc, ile, ls } = A, kart = n => ile(n, 'karta', 'karty', 'kart'), szeroki = matchMedia('(min-width:900px)');
  const zap = ls.get('radar') || {}, S = { f: F.zloz(zap.f || F.WIDOKI[0].f), sort: zap.sort in SORT ? zap.sort : 'sila', wid: zap.wid in WYGLAD ? zap.wid : 'lista', ok: zap.ok in F.OKRES ? zap.ok : 'k', duzy: false, ileN: 30, wiek: '', pkt: null };
  let D = null, karty = [], DZ = [], poId = new Map(), wR = new Set(), dane = null, ceny = null, blad = false, praca = null, kursX = null, policzone = null;
  // f: filtry razem z tym, co wpisano słowami; okr: okres, który widać na liście, mapie i w zestawach (filtr zmiany może mieć inny)
  let f = S.f, okr = S.ok, tq = null, tx = { f: {}, cz: [], reszta: '' }, szuk = null, wynik = [], O = null, Okl = '', Onr = 0, zegar = 0, panF = null, arkusz = null, okno = null, lataS = [], skala = null, obs = null, plan = 0, reszta = 0, dom = null, zLink = false;
  const koszty = () => { const k = ls.get('radarK') || {}; return { p: (k.p ?? 5) / 100, w: k.w ?? 10 }; }, mojeW = () => ls.get('radarW') || [], rokT = () => new Date().getFullYear(), zloty = n => n >= 100 ? Math.round(n).toLocaleString('pl-PL') + ' zł' : A.zl(n);

  /* ---------- dane ---------- */
  // Plik z pamięci telefonu, a gdy ma ponad 12 godzin, świeży z sieci. Bez internetu zostaje ostatni.
  async function plik(url, k, ok) {
    const c = await globalThis.caches?.open('dane-radar').catch(() => null), stary = async () => { try { const d = await (await c?.match(url))?.json(); return ok(d) ? d : null; } catch { return null; } };
    if (Date.now() - (ls.get('radarT')?.[k] || 0) < 12 * GODZ) { const d = await stary(); if (d) return d; }
    try {
      const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
      const kopia = r.clone(), d = await r.json(); if (!ok(d)) throw new Error(k);
      c?.put(url, kopia).then(() => ls.set('radarT', { ...ls.get('radarT'), [k]: Date.now() })).catch(() => { }); return d;
    } catch { return stary(); }
  }
  function wczytaj() {
    return praca ??= (async () => {
      // po poprawce w danych podnoszę numer przy kluczu, wtedy wszyscy pobierają je od razu, a nie po 12 godzinach
      const [d, c] = await Promise.all([plik(DANE, 'd2', dobreD), plik(CENY, 'c2', dobreC)]);
      if (!d) { blad = true; praca = null; } else { blad = false; dane = d; ceny = c; if (A.kat()) przyjmij(); }
      if (A.tab() === 'radar') A.rysuj(); A.rysujKarte(); return !!D;
    })();
  }
  function przyjmij() {
    const Z = A.slo().zestawy, NZ = new Map(Z.map((z, i) => [z.id, i])), K = A.kat(); karty = [];
    for (const [z, W] of Object.entries(dane.z)) {
      const zi = NZ.get(z); if (zi === undefined) continue; const d = dzien(Z[zi].d), rok = +Z[zi].d.slice(0, 4);
      for (const [nr, fl, l, cm, em, ek] of W) { const i = A.nrK(z + '-' + nr), k = K[i]; if (k) karty.push({ i, id: z + '-' + nr, z, zi, d, rok, dzis: !!(fl & 1), test: !!(fl & 2), l, cm, em: em ?? NaN, ek: ek ?? NaN, dex: k[9] || [], rz: F.grupaRz(k[4]), rodz: k[5] }); }
    }
    D = L.przygotuj(karty, dane.n, dzien(dane.t)); const P = L.przekroj(D, D.T - 1);
    karty.forEach((k, j) => { k.j = j; for (const x of ['m', 'k', 'r', 'dd']) k[x] = L.proc(P[x][j]); k.wah = 100 * P.wah[j]; k.s = P.s[j]; });
    // nowe zestawy miewają w archiwum przerwę i nie znam ich ceny sprzed miesiąca; pokazuję je wtedy ze zmianą z kwartału, bez siły trendu
    DZ = karty.filter(k => k.dzis && (k.m === k.m || k.k === k.k)); poId = new Map(DZ.map(k => [k.id, k])); wR = new Set(karty.map(k => k.i)); kursX = policzone = null; tq = null;
    const a = Math.min(...DZ.map(k => k.rok)), b = Math.max(...DZ.map(k => k.rok)); lataS = Array.from({ length: b - a + 2 }, (_, i) => a + i);
  }
  // ceny w złotych liczę na nowo, gdy zmieni się kurs albo przyjdzie nowy cennik
  const bezCen = () => !ceny || !A.kurs();
  function ustawCeny() { const kurs = A.kurs(), k = (ceny?.t || '') + kurs; if (k === kursX) return; kursX = k; for (const x of karty) x.cena = (ceny?.c[x.cm] || 0) / 100 * (kurs || 0); }
  // cechy z przeszłości liczę po kawałku, żeby ekran się nie zacinał
  const gotoweTygodnie = () => policzone ??= (async () => { const moje = D; let t0 = performance.now(); for (const t of L.tygodnie(moje)) { L.przekroj(moje, t); if (performance.now() - t0 > 14) { await pauza(); t0 = performance.now(); } } })();

  /* ---------- wybór kart ---------- */
  const nazwy = { zestaw: z => A.slo().zestawy.find(x => x.id === z)?.n || z, pokemon: d => A.slo().pokedex[d - 1] || '' };
  const POR = {
    sila: (a, b) => b.s - a.s || b.k - a.k, zmiana: (a, b) => b[okr] - a[okr], spadek: (a, b) => a[okr] - b[okr], wahania: (a, b) => a.wah - b.wah, szczyt: (a, b) => a.dd - b.dd,
    'cena-': (a, b) => b.cena - a.cena, 'cena+': (a, b) => a.cena - b.cena, nowe: (a, b) => b.d - a.d || b.s - a.s, stare: (a, b) => a.d - b.d || b.s - a.s
  };
  const POLE = { sila: 's', wahania: 'wah', szczyt: 'dd', 'cena-': 'cena', 'cena+': 'cena' };
  function przelicz() {
    ustawCeny();
    const q = $('q').value.trim();
    if (q !== tq) {
      // pierwszy widok to tylko punkt wyjścia: po wpisaniu „charizard” szukam wśród wszystkich kart Radaru, a po wyczyszczeniu pola widok wraca
      if (q && !tq && !zLink && F.klucz(S.f) === F.klucz(F.WIDOKI[0].f)) { dom = S.f; S.f = F.pusty(); } else if (!q) { if (dom && F.klucz(S.f) === '{}') S.f = dom; dom = null; zLink = false; }
      tq = q; tx = F.zTekstu(q, rokT()); szuk = tx.reszta ? Szukaj.szukaj(tx.reszta, { filtr: i => wR.has(i) }) : null;
      // po „pikachu” chcę karty z Pikachu, a nie wszystkie z zestawu Detective Pikachu, więc zostają tylko najtrafniejsze
      const W = szuk && new Set(szuk.wyn.filter((_, n) => szuk.pkt[n] >= szuk.pkt[0] * .6)); for (const k of karty) k.q = W ? W.has(k.i) : undefined;
    }
    f = F.zloz(S.f, tx.f); okr = tx.f.okres || S.ok; if (bezCen()) f.cena = [null, null]; const M = A.mam(), Y = new Set(A.zycz().map(z => z.karta));
    for (const k of DZ) { k.mam = M.has(k.id); k.zycz = Y.has(k.id); k.mk = F.maska(f, k); }
    const p = POLE[S.sort] || (S.sort === 'zmiana' || S.sort === 'spadek' ? okr : ''), brak = k => p && !(k[p] === k[p] && (p !== 'cena' || k.cena > 0));
    wynik = DZ.filter(k => !k.mk).sort((a, b) => brak(a) - brak(b) || (brak(a) ? 0 : POR[S.sort](a, b)));
  }
  const zapamietaj = () => ls.set('radar', { f: dom && F.klucz(S.f) === '{}' ? dom : S.f, sort: S.sort, wid: S.wid, ok: S.ok });
  // zmiana filtra: od razu lista i liczby, a sprawdzian po chwili, gdy palec się zatrzyma
  function zmien(nowe, { sort } = {}) { S.f = F.zloz(nowe); if (sort) S.sort = sort; S.ileN = 30; S.pkt = null; zapamietaj(); odswiez(); }
  function odswiez() { if (!D || !$('radar').querySelector('.rd')) return; przelicz(); rysujGore(); rysujFiltry(); rysujWynik(); zaplanuj(); }

  /* ---------- sprawdzian ---------- */
  function zaplanuj() {
    const ko = koszty(), k = F.klucz({ ...f, mam: '', eu: 0 }) + '|' + tx.reszta + '|' + kursX + '|' + ko.p + '|' + ko.w; if (k === Okl) return rysujPanel();
    clearTimeout(zegar); const nr = ++Onr; $('radar').querySelector('.rd-p')?.classList.add('liczy');
    zegar = setTimeout(async () => {
      await gotoweTygodnie(); if (nr !== Onr) return;
      const w = F.wtedy(f), st = karty.map(x => F.stale(f, x)), o = L.sprawdz(D, (i, t, P) => st[i] && w(P, i, karty[i].cena, D.L[i * D.T + t]), A.kurs() ? { koszty: { ...ko, cena: karty.map(x => x.cena) } } : {}); O = o; Okl = k; rysujPanel();
    }, O ? 180 : 0);
  }
  const bezFiltra = () => F.klucz({ ...f, mam: '', eu: 0 }) === '{}' && !tx.reszta;
  function zdanie(o) {
    if (bezFiltra()) return 'Tak zmienia się zwykle cena karty z Radaru.';
    const a = L.proc(o.w[1]), b = L.proc(o.wsz); if (a <= -1) return 'Takie karty później zwykle taniały.';
    return a > b + 1.5 ? 'Takie karty rosły później szybciej niż ogół.' : a < b - 1.5 ? 'Takie karty rosły później wolniej niż ogół.' : 'Takie karty rosły później tak samo jak ogół.';
  }
  function panel() {
    if (f.mam === 'tak') return panelMoje();
    if (!O) return '<p class="mut">Sprawdzam na cenach z przeszłości…</p>';
    const o = O[1], sam = bezFiltra();
    if (!o) return `<p><b>Za mało takich kart, żeby sprawdzić je na cenach z przeszłości.</b> Poluzuj filtry, a pokażę, co działo się później z ceną podobnych kart.</p>`;
    const gl = `<p>${zdanie(o)}</p><div class="rdp-g"><p class="rdp-l num"><strong class="${klZm(L.proc(o.w[1]))}">${zn(L.proc(o.w[1]))}</strong><span>po kwartale${sam ? '' : `<br>ogół ${zn(L.proc(o.wsz))}`}</span></p>${S.duzy ? '' : R.potem(O, { sam })}</div>${o.n_ === undefined ? '' : `<p class="rdp-c num">Na czysto, po prowizji i wysyłce: <b class="${klZm(100 * o.n_)}">${zn(100 * o.n_)}</b> po kwartale${O[2] ? `, <b class="${klZm(100 * O[2].n_)}">${zn(100 * O[2].n_)}</b> po pół roku` : ''}.</p>`}`;
    const bez = [f.mam && 'Twoje karty', f.eu && 'Europa'].filter(Boolean), wi = (n, g, k = '') => `<tr><th scope="row">${k}${n}</th>${O.map(x => `<td>${x ? g(x) : '–'}</td>`).join('')}</tr>`, pc = v => `<span class="${klZm(L.proc(v))}">${zn(L.proc(v))}</span>`;
    const wiecej = S.duzy ? `${R.potem(O, { duzy: true, sam })}<table class="rdp-t num"><thead><tr><th><span class="sr">Co</span></th><th scope="col">miesiąc</th><th scope="col">kwartał</th><th scope="col">pół roku</th></tr></thead><tbody>${wi(sam ? 'typowa karta' : 'te karty', x => `<b>${pc(x.w[1])}</b>`, '<i class="lt"></i>')}${sam ? '' : wi('ogół kart', x => zn(L.proc(x.wsz)), '<i class="lw"></i>')}${wi('połowa kart', x => `${zn(L.proc(x.w[0]))} do ${zn(L.proc(x.w[2]))}`, '<i class="lp"></i>')}${wi('zdrożało', x => Math.round(100 * x.gora) + '%')}${o.n_ === undefined ? '' : wi('na czysto', x => x.n_ === undefined ? '–' : `<b class="${klZm(100 * x.n_)}">${zn(100 * x.n_)}</b>`) + wi('dało zysk', x => x.plus === undefined ? '–' : Math.round(100 * x.plus) + '%')}${sam ? '' : wi('lepiej niż ogół', x => `${Math.round(x.lepiej * x.n)} z ${x.n}`)}</tbody></table>
      ${o.n_ === undefined ? '' : `<p class="rdp-k"><span>Koszty, które odejmuję:</span> <label>prowizja przy sprzedaży <input data-ko="p" inputmode="decimal" value="${String(Math.round(koszty().p * 1000) / 10).replace('.', ',')}" aria-label="Prowizja w procentach"> %</label> <label>wysyłka przy zakupie <input data-ko="w" inputmode="decimal" value="${String(koszty().w).replace('.', ',')}" aria-label="Wysyłka w złotych"> zł</label></p>`}
      <p class="mut mal">Średnio ${kart(o.kart)} w ${o.n} terminach od ${new Date((D.kon - L.DNI * (D.T - 1 - L.ROK)) * 864e5).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^\d+ /, '')}, ceny z USA. „Zdrożało” to udział kart, które poszły w górę o ponad 2%, a „dało zysk” udział tych, które zarobiły także po kosztach.${bez.length ? ` Filtr „${bez.join('” i „')}” nie liczy się w sprawdzianie.` : ''} Im dłużej dobierasz filtry pod dobry wynik, tym mniej on znaczy.</p>` : '';
    return `${gl}${wiecej}<button type="button" class="link" data-rd="duzy" aria-expanded="${S.duzy}">${S.duzy ? 'Zwiń sprawdzian' : 'Zobacz cały sprawdzian'}</button>`;
  }
  // przy własnych kartach ciekawsze jest to, które z nich mają mocny trend
  function panelMoje() {
    const n = A.mam().size, M = DZ.filter(k => k.mam), W = M.filter(k => k.s === k.s), K = [['mocny', moc, 'g'], ['średni', k => k.s >= 40 && !moc(k), ''], ['słaby', k => k.s < 40, 'd']].map(([t, ok, k]) => [t, W.filter(ok).length, k]), w = M.reduce((s, x) => s + x.cena, 0), bez = M.length - W.length, mam = `W Radarze ${M.length === 1 ? 'jest 1 z Twoich kart' : `masz ${kart(M.length)}`}${w ? `, razem ${zloty(w)}` : ''}.`;
    if (!n) return '<p><b>Nie masz jeszcze kart w albumie.</b> Gdy je dodasz, zobaczysz tu, które mają mocny trend, a które słabną.</p><div class="sk-acts"><button type="button" class="main" data-scan>Skanuj kartę</button><button type="button" data-tab="katalog">Otwórz katalog</button></div>';
    if (!M.length) return '<p><b>Żadna z Twoich kart nie jest w Radarze.</b> Są tu karty, które w USA kosztują co najmniej 10 dolarów, bo przy tańszych prowizja i wysyłka zwykle zjadają zysk.</p><p>Trend kart z tych samych lat zobaczysz, gdy otworzysz swoją kartę w albumie.</p><div class="sk-acts"><button type="button" class="main" data-tab="album">Otwórz album</button></div>';
    if (!W.length) return `<p><b>${mam}</b></p><p>Historia ich cen jest jeszcze za krótka, żeby ocenić siłę trendu. Na liście widzisz zmianę z kwartału.</p>`;
    return `<p>${mam} Ich trend:</p><div class="rdp-m" aria-hidden="true">${K.filter(k => k[1]).map(([, x, k]) => `<i class="${k}" style="flex:${x}"></i>`).join('')}</div><p class="rdp-e num">${K.map(([t, x, k]) => `<span><i class="kl ${k}"></i>${t} <b>${x}</b></span>`).join('')}${bez ? `<span>za krótka historia <b>${bez}</b></span>` : ''}</p>`;
  }
  function rysujPanel() { const e = $('radar').querySelector('.rd-p'); if (!e) return; e.classList.remove('liczy'); wpisz(e, panel()); }

  /* ---------- góra: widoki i wybrane filtry ---------- */
  function rysujGore() {
    const o = $('radar'), t = F.klucz(S.f), q = tx.reszta || tx.cz.length, W = F.WIDOKI.filter(w => w.id !== 'moje' || A.mam().size).map(w => ({ ...w, k: F.klucz(F.widokF(w, rokT())) })), M = mojeW().map((w, i) => ({ id: 'm' + i, n: w.n, k: F.klucz(F.zloz(w.f)), moj: 1 })), akt = !q && [...M, ...W].find(w => w.k === t);
    const e = o.querySelector('.rd-w'), x = e.scrollLeft;
    if (wpisz(e, [...M, ...W].map(w => `<button type="button" data-rd="widok" data-v="${w.id}" aria-pressed="${akt === w}">${w.moj ? '<span aria-hidden="true">★ </span>' : ''}${esc(w.n)}</button>`).join(''))) e.scrollLeft = x;
    const cen = c => c.k !== 'cena' || !bezCen(), zT = F.opisy(F.zloz(tx.f), nazwy).filter(cen), kT = new Set(zT.map(c => c.k)), C = F.opisy(S.f, nazwy).filter(c => cen(c) && !kT.has(c.k));
    const ch = (d, tekst) => `<button type="button" class="rd-c" ${d} aria-label="Usuń filtr: ${esc(tekst)}">${esc(tekst)}${ik('x')}</button>`, n = C.length + zT.length;
    const g = o.querySelector('.rd-b'), y = g.querySelector('.rd-cc')?.scrollLeft || 0;
    if (wpisz(g, `<button type="button" class="rd-f" data-rd="filtry" aria-haspopup="dialog">${ik('filtry')}Filtry${n ? `<b class="num">${n}</b>` : ''}</button><div class="rd-cc">${szuk ? ch('data-rd="tekst" data-v="*"', `„${szuk.poprawka || tx.reszta}”`) : ''}${zT.map(c => ch(`data-rd="tekst" data-v="${c.k}"`, c.t)).join('')}${C.map(c => ch(`data-rd="usun" data-k="${c.k}"${c.v !== undefined ? ` data-v="${esc(c.v)}"` : ''}`, c.t)).join('')}${n || szuk ? '<button type="button" class="link" data-rd="czysc">Wyczyść</button>' : '<span class="mut">Bez filtrów, pokazuję wszystkie karty</span>'}</div>`)) g.querySelector('.rd-cc').scrollLeft = y;
    wpisz(o.querySelector('.rd-z'), (n || szuk) && !akt ? `<button type="button" class="link" data-rd="zapisz">Zapisz ten widok</button><button type="button" class="link" data-rd="wyslij">Wyślij link</button>` : akt?.moj ? `<button type="button" class="link" data-rd="usunw" data-v="${akt.id.slice(1)}">Usuń ten widok z zapisanych</button><button type="button" class="link" data-rd="wyslij">Wyślij link</button>` : '');
  }

  /* ---------- filtry ---------- */
  const DWA = { cena: () => F.SUW.cena, zm: () => F.SUW[f.okres], rok: () => lataS }, W_ = { cena: k => k.cena || NaN, zm: k => k[f.okres], rok: k => k.rok };
  const blisko = (s, v, a, b) => { let n = a; for (let i = a; i <= b; i++) if (Math.abs(s[i] - v) < Math.abs(s[n] - v)) n = i; return n; };
  function naNr(g) { const s = DWA[g](), n = s.length - 1, [a, b] = f[g]; const i = a === null ? 0 : blisko(s, a, 0, n - 1); return [i, b === null ? n : Math.max(i + 1, blisko(s, g === 'rok' ? b + 1 : b, 1, n))]; }
  function zNr(g, i, j) { const s = DWA[g](), n = s.length - 1; return [i ? s[i] : null, j === n ? null : g === 'rok' ? s[j] - 1 : s[j]]; }
  const suwak = (g, n) => `<div class="dwa" data-su="${g}"><svg class="his" preserveAspectRatio="none" aria-hidden="true"></svg><div class="tor"><i></i></div><input type="range" min="0" step="1" data-e="0" aria-label="${n}, od"><input type="range" min="0" step="1" data-e="1" aria-label="${n}, do"></div>`;
  const opc = (g, v, t) => `<button type="button" data-rd="opc" data-g="${g}" data-v="${esc(v)}" aria-pressed="false">${esc(t)} <small class="num"></small></button>`;
  function zbudujFiltry() {
    const e = document.createElement('div'); e.className = 'rdf'; const ogl = (w, n) => { const m = new Map(); for (const k of DZ) for (const v of w(k)) m.set(v, (m.get(v) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]); };
    const naj = ogl(k => k.dex.filter(d => F.POP.includes(d)), 11), RZ = ogl(k => [k.rz], 20).filter(r => r !== 'inne');
    const Z = [...new Set(DZ.map(k => k.zi))].sort((a, b) => b - a).map(i => [i, A.slo().zestawy[i]]).sort((a, b) => b[1].d.localeCompare(a[1].d)), SE = new Map(); for (const [, z] of Z) (SE.get(z.serie) || SE.set(z.serie, []).get(z.serie)).push(z);
    e.innerHTML = `<section data-g="cena"><h3>Cena <b class="num"></b></h3>${suwak('cena', 'Cena w złotych')}<div class="two"><label>od<input data-kw="0" inputmode="numeric" autocomplete="off" placeholder="0 zł" aria-label="Cena od, w złotych"></label><label>do<input data-kw="1" inputmode="numeric" autocomplete="off" placeholder="bez limitu" aria-label="Cena do, w złotych"></label></div></section>
      <section data-g="zm"><h3>Zmiana ceny <b class="num"></b></h3><div class="seg caly">${Object.entries(F.OKRES).map(([o, [, n]]) => `<button type="button" data-rd="okres" data-v="${o}">${n}</button>`).join('')}</div>${suwak('zm', 'Zmiana ceny w procentach')}</section>
      <section data-g="sila"><h3>Siła trendu <button type="button" class="link" data-rd="co">Co to jest?</button></h3><div class="opc">${F.SILA.map(v => opc('sila', v, v ? `od ${v}` : 'każda')).join('')}</div></section>
      <section data-g="wah"><h3>Wahania ceny</h3><p class="mut mal">O ile cena zwykle skacze w cztery tygodnie.</p><div class="opc">${F.WAH.map((w, i) => opc('wah', i, w[2])).join('')}</div></section>
      <section data-g="szcz"><h3>Wobec najwyższej ceny z roku</h3><div class="opc">${F.SZCZ.map((w, i) => opc('szcz', i, w[2])).join('')}</div></section>
      <section data-g="rok"><h3>Rok wydania <b class="num"></b></h3>${suwak('rok', 'Rok wydania')}</section>
      <section data-g="pok"><h3>Pokémon</h3><div class="opc">${opc('pop', 1, 'Wszystkie popularne')}${naj.map(d => opc('pok', d, nazwy.pokemon(d))).join('')}</div><p class="mut mal">Innego Pokémona albo ilustratora wpisz w polu u góry.</p></section>
      <section data-g="rz"><h3>Rzadkość</h3><div class="opc">${RZ.map(r => opc('rz', r, F.RZ[r])).join('')}</div></section>
      <section data-g="zest"><h3>Zestaw</h3><select data-ze aria-label="Dodaj zestaw"><option value="">Wybierz zestaw</option>${[...SE].map(([s, z]) => `<optgroup label="${esc(s)}">${z.map(x => `<option value="${esc(x.id)}">${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select><div class="opc wyb"></div></section>
      <section data-g="rodz"><h3>Rodzaj karty</h3><div class="opc">${Object.entries(F.RODZ).filter(([r]) => DZ.some(k => k.rodz === r)).map(([r, n]) => opc('rodz', r, n)).join('')}</div></section>
      <section data-g="mam"><h3>Twoje karty</h3><div class="opc">${Object.entries(F.MAM).map(([v, n]) => opc('mam', v, n[0].toUpperCase() + n.slice(1))).join('')}</div></section>
      <section data-g="eu"><h3>Europa</h3><div class="opc">${opc('eu', 1, 'Drożeje też w Europie')}</div><p class="mut mal">Zmiana z kwartału na Cardmarket. Tam miesza się wiele języków i stanów, więc cena skacze mocniej niż w USA.</p></section>`;
    e.addEventListener('input', x => { const s = x.target.closest('.dwa'); if (s) przesun(s.dataset.su, x.target, s); });
    e.addEventListener('change', x => { const d = x.target.dataset; if (d.kw !== undefined) kwota(x.target); else if (d.ze !== undefined && x.target.value) { const v = x.target.value; x.target.value = ''; zmien({ ...S.f, zest: [...new Set([...S.f.zest, v])] }); } });
    e.addEventListener('keydown', x => { if (x.key === 'Enter' && x.target.dataset.kw !== undefined) x.target.blur(); });
    return e;
  }
  function przesun(g, we, s) {
    const [a, b] = s.querySelectorAll('input'), n = DWA[g]().length - 1; let i = +a.value, j = +b.value; if (i >= j) { if (we === a) a.value = i = Math.max(0, Math.min(j - 1, n - 1)); else b.value = j = Math.min(n, i + 1); }
    zTekstuDoFiltra(g); S.f[g] = zNr(g, i, j); if (g === 'zm') S.f.okres = f.okres; S.ileN = 30; S.pkt = null; zapamietaj();
    // w trakcie przesuwania odświeżam same filtry i liczbę kart, a listę dopiero, gdy palec się zatrzyma: na wolnym telefonie suwak nie szarpie
    if (!plan) plan = requestAnimationFrame(() => { plan = 0; przelicz(); rysujFiltry(); }); clearTimeout(reszta); reszta = setTimeout(odswiez, 140);
  }
  function kwota(e) {
    const v = Number(String(e.value).replace(/[\s\u00a0]|zł/g, '').replace(',', '.')), c = [...f.cena]; c[+e.dataset.kw] = e.value.trim() && v > 0 && Number.isFinite(v) ? v : null;
    if (c[0] !== null && c[1] !== null && c[0] > c[1]) c.reverse(); zTekstuDoFiltra('cena'); zmien({ ...S.f, cena: c }); e.blur();
  }
  // gdy ktoś poprawia suwakiem coś, co wcześniej wpisał słowami, słowa znikają, żeby nie było dwóch sprzecznych filtrów
  function zTekstuDoFiltra(g) { if (g in tx.f || g === 'zm' && 'okres' in tx.f) { S.f = F.zloz(f); wytnij(g); } }
  function wytnij(g) {
    const w = $('q').value.trim(); let t = [...w].map((c, i) => tx.cz.some(x => x.k === g && i >= x.a && i < x.b) ? '' : c).join('');
    if (g === '*') { const zach = tx.cz.map(x => w.slice(x.a, x.b)); t = zach.join(', '); }
    $('q').value = t.replace(/\s*,[\s,]*/g, ', ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s+/g, ' ');
  }
  function rysujFiltry() {
    if (!panF) return; if (szeroki.matches ? !$('radar').querySelector('.rd-l')?.contains(panF) : !arkusz?.open) return;
    const moze = g => DZ.filter(k => !(k.mk & ~F.BIT[g])), ust = (b, n, wc) => { b.setAttribute('aria-pressed', wc); b.classList.toggle('pusta', !n && !wc); b.querySelector('small').textContent = n.toLocaleString('pl-PL'); };
    for (const g of ['cena', 'zm', 'rok']) {
      const e = panF.querySelector(`[data-su=${g}]`), s = DWA[g](), n = s.length - 1, [i, j] = naNr(g), B = new Array(n).fill(0), w = W_[g]; for (const k of moze(g)) { const v = w(k); if (v !== v) continue; let x = 0; while (x < n - 1 && v >= s[x + 1]) x++; B[x]++; }
      const H = e.querySelector('.his'); H.setAttribute('viewBox', `0 0 ${n} 1`); wpisz(H, R.slupki(B, i, j)); e.querySelector('.tor i').style.cssText = `left:${i / n * 100}%;right:${100 - j / n * 100}%`;
      const [a, b] = e.querySelectorAll('input'); for (const [x, v] of [[a, i], [b, j]]) { x.max = n; if (+x.value !== v) x.value = v; } a.style.zIndex = i > n / 2 ? 3 : 2; const t = { cena: F.opisCeny, zm: F.opisZmiany, rok: F.opisLat }[g](f[g]);
      a.setAttribute('aria-valuetext', i ? g === 'zm' ? zn(s[i]) : g === 'cena' ? s[i] + ' złotych' : s[i] : 'bez granicy'); b.setAttribute('aria-valuetext', j < n ? g === 'zm' ? zn(s[j]) : g === 'cena' ? s[j] + ' złotych' : s[j] - 1 : 'bez granicy'); panF.querySelector(`[data-g=${g}] h3 b`).textContent = t;
    }
    panF.querySelectorAll('[data-kw]').forEach(e => { if (document.activeElement !== e) e.value = f.cena[+e.dataset.kw] ?? ''; }); panF.querySelectorAll('[data-rd=okres]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === f.okres));
    const SI = moze('sila'), P = moze('pok'), LI = { wah: moze('wah'), szcz: moze('szcz'), rz: moze('rz'), rodz: moze('rodz'), mam: moze('mam'), eu: moze('eu') };
    for (const b of panF.querySelectorAll('.opc:not(.wyb) button')) {
      const { g, v } = b.dataset, n = +v;
      if (g === 'sila') ust(b, n ? SI.filter(k => k.s >= n).length : SI.length, (f.sila || 0) === n); else if (g === 'wah' || g === 'szcz') { const [a, c] = F[g.toUpperCase()][n], p = g === 'wah' ? 'wah' : 'dd'; ust(b, LI[g].filter(k => k[p] >= a && k[p] < c).length, f[g].includes(n)); }
      else if (g === 'pop') ust(b, P.filter(k => F.popularny(k.dex)).length, !!f.pop); else if (g === 'pok') ust(b, P.filter(k => k.dex.includes(n)).length, f.pok.includes(n)); else if (g === 'eu') ust(b, LI.eu.filter(k => k.ek > 0).length, !!f.eu);
      else if (g === 'mam') ust(b, LI.mam.filter(k => v === 'tak' ? k.mam : v === 'nie' ? !k.mam : k.zycz).length, f.mam === v); else ust(b, LI[g].filter(k => k[g] === v).length, f[g].includes(v));
    }
    wpisz(panF.querySelector('.opc.wyb'), f.zest.map(z => `<button type="button" data-rd="opc" data-g="zest" data-v="${esc(z)}" aria-pressed="true" aria-label="Usuń zestaw ${esc(nazwy.zestaw(z))}">${esc(nazwy.zestaw(z))}${ik('x')}</button>`).join(''));
    if (arkusz) { const b = arkusz.querySelector('.hot'); b.textContent = wynik.length ? `Pokaż ${ile(wynik.length, 'kartę', 'karty', 'kart')}` : 'Żadna karta nie pasuje'; }
  }
  function opcja(g, v) {
    zTekstuDoFiltra(g === 'pop' ? 'pok' : g); const n = F.zloz(S.f), lub = (a, x) => a.includes(x) ? a.filter(y => y !== x) : [...a, x];
    if (g === 'sila') n.sila = +v; else if (g === 'pop' || g === 'eu') n[g] = n[g] ? 0 : 1; else if (g === 'mam') n.mam = n.mam === v ? '' : v; else n[g] = lub(n[g], ['wah', 'szcz', 'pok'].includes(g) ? +v : v);
    zmien(n);
  }
  // Na telefonie filtry wysuwają się od dołu, a lista pod spodem zmienia się od razu. Na komputerze stoją obok listy.
  function otworzFiltry() {
    if (szeroki.matches) return panF?.scrollIntoView({ block: 'nearest' });
    if (!arkusz) {
      arkusz = document.createElement('dialog'); arkusz.className = 'arkusz'; arkusz.setAttribute('aria-label', 'Filtry');
      arkusz.innerHTML = '<div class="ark-g"><i aria-hidden="true"></i><h2>Filtry</h2><button type="button" class="link" data-rd="czysc">Wyczyść</button><button type="button" class="ark-x" data-rd="zamknij" aria-label="Zamknij">' + ik('x') + '</button></div><div class="ark-b"></div><div class="ark-d"><button type="button" class="hot" data-rd="zamknij"></button></div>';
      document.body.append(arkusz); wDol(arkusz); arkusz.addEventListener('click', klikOkna);
    }
    panF ||= zbudujFiltry(); arkusz.querySelector('.ark-b').append(panF); arkusz.showModal(); arkusz.querySelector('.ark-b').scrollTop = 0; rysujFiltry();
  }
  const klikOkna = e => { if (e.target === e.currentTarget) return e.currentTarget.close(); const b = e.target.closest('button'); if (b?.dataset.rd) klik(b.dataset, b); };
  // przeciągnięcie uchwytu w dół zamyka okno
  function wDol(d) {
    const g = d.querySelector('.ark-g'); let y0 = null, t0 = 0;
    g.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; t0 = e.timeStamp; g.setPointerCapture(e.pointerId); d.style.transition = 'none'; });
    g.addEventListener('pointermove', e => { if (y0 !== null) d.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
    const koniec = e => { if (y0 === null) return; const y = e.clientY - y0; y0 = null; d.style.transition = d.style.transform = ''; if (y > 130 || y > 30 && y / (e.timeStamp - t0) > .6) d.close(); };
    g.addEventListener('pointerup', koniec); g.addEventListener('pointercancel', koniec);
  }

  /* ---------- lista, mapa, zestawy ---------- */
  const moc = k => k.s >= 80 && k.k >= 0, pasek = ({ s, k }) => s === s ? `<span class="rds${moc({ s, k }) ? ' moc' : s < 40 ? ' sla' : ''}" style="--s:${Math.round(s)}"><span><small>siła</small> <b class="num">${Math.round(s)}</b></span><i></i></span>` : '<span class="rds brak"><b>–</b><small>brak danych</small></span>';
  function wiersz(k) {
    const c = A.karta(k.i), z = k[okr], zm = z === z ? zn(z) : 'bez danych', kl = klZm(z);
    return `<li><button type="button" class="rdk" data-i="${k.i}" aria-label="${esc(`${c.nazwa} ${c.numer}, ${c.zestaw}. ${k.cena ? zloty(k.cena) : 'bez ceny'}, ${F.OKRES[okr][0]} ${zm}, siła trendu ${k.s === k.s ? Math.round(k.s) : 'nieznana'}${k.mam ? ', masz ją' : ''}`)}">
      <span class="chip" style="--c:${A.kolor(c)}">${esc(c.nr)}${A.obraz(c)}</span><span class="rdk-n"><b>${esc(c.nazwa)}</b><small>${esc(c.numer)}, ${esc(c.zestaw)}</small></span>
      <span class="rdk-s">${pasek(k)}${k.mam ? '<small class="ma">masz</small>' : ''}</span>${KOL.map(([p]) => `<span class="pc num ${p === 'wah' ? '' : klZm(k[p])}">${k[p] === k[p] ? p === 'wah' ? Math.round(k.wah) + '%' : zn(k[p]) : '–'}</span>`).join('')}<span class="rdk-i ${{ zg: 'w-gora', zd: 'w-dol' }[kl] || ''}">${R.iskra(D.L, k.j * D.T, D.T)}</span><span class="rdk-v num"><b>${k.cena ? zloty(k.cena) : 'bez ceny'}</b><em class="${kl}">${zm}</em></span></button></li>`;
  }
  const naglowek = () => `<div class="rdk-h" role="group" aria-label="Kolejność"><span></span><span>Karta</span>${[['s', 'Siła', 'sila'], ...KOL].map(([, n, s, o]) => `<button type="button" data-rd="sort" data-v="${s}"${o ? ` data-o="${o}"` : ''} aria-pressed="${S.sort === s && (!o || okr === o) || S.sort === 'spadek' && o === okr}">${n}</button>`).join('')}<span>Ostatni rok</span><button type="button" data-rd="sort" data-v="cena-" aria-pressed="${S.sort.startsWith('cena')}">Cena</button></div>`;
  function lista() {
    if (!wynik.length) return pusto();
    return `${naglowek()}<ul class="rdl">${wynik.slice(0, S.ileN).map(wiersz).join('')}</ul>${wynik.length > S.ileN ? `<p class="center"><button type="button" data-rd="wiecej">Pokaż kolejne</button></p>` : ''}`;
  }
  // podpowiadam, który filtr najbardziej zawęża
  function pusto() {
    if (f.mam === 'tak' && !DZ.some(k => k.mam)) return '<p class="center"><button type="button" data-rd="bez" data-v="mam">Pokaż także karty, których nie mam</button></p>';
    const C = F.GRUPY.filter(g => DZ.some(k => k.mk === F.BIT[g])).map(g => [g, DZ.filter(k => !(k.mk & ~F.BIT[g])).length]).sort((a, b) => b[1] - a[1]).slice(0, 2), N = { cena: 'ceny', zm: 'zmiany ceny', sila: 'siły trendu', wah: 'wahań', szcz: 'szczytu', rok: 'lat', rz: 'rzadkości', zest: 'zestawu', pok: 'Pokémona', rodz: 'rodzaju karty', mam: '„Twoje karty”', eu: '„Europa”' };
    return `<div class="note"><h2>${DZ.some(k => k.q !== false) ? 'Żadna karta nie spełnia wszystkich warunków' : `Nie ma tu karty „${esc(tx.reszta)}”`}</h2><p>${DZ.some(k => k.q !== false) ? 'Zrezygnuj z jednego filtra albo zacznij od nowa.' : 'W Radarze są karty, które w USA kosztują co najmniej 10 dolarów. Pozostałe znajdziesz w katalogu.'}</p><div class="sk-acts">${C.filter(([g]) => g !== 'q' && N[g]).map(([g, n]) => `<button type="button" data-rd="bez" data-v="${g}">Bez ${N[g]}: ${kart(n)}</button>`).join('')}<button type="button" class="main" data-rd="czysc">Wyczyść filtry</button></div></div>`;
  }
  const OPCR = { m: 'w miesiąc', k: 'w kwartał', r: 'w rok' };
  const mapa = () => `<p class="mut mal rdh-o">Im wyżej, tym bardziej karta zdrożała ${OPCR[okr]}. Im dalej w prawo, tym mocniej skacze jej cena.</p><div class="rdm"><canvas tabindex="0" role="img" aria-label="${esc(`Mapa kart: im wyżej, tym bardziej karta zdrożała ${OPCR[okr]}, im dalej w prawo, tym mocniej skacze jej cena. Strzałkami wybierasz kartę. Te same karty są na liście.`)}"></canvas><div class="rdm-k"></div><span class="rdm-c">rosną równo</span><span class="rdm-c p">rosną skokami</span><i class="k-t"></i><i class="k-k"></i><i class="k-m"></i><i class="k-s"></i><i class="k-o"></i></div><p class="leg"><span><i class="k-k"></i>pasuje</span>${A.mam().size ? '<span><i class="k-m"></i>masz</span>' : ''}<span><i class="k-t"></i>reszta Radaru</span></p>${wynik.length > wMapie().length ? `<p class="mut mal">Poza mapą: ${kart(wynik.length - wMapie().length)} ze zbyt krótką historią cen.</p>` : ''}<ul class="rdl rdm-w" aria-live="polite"></ul>`;
  const wMapie = () => wynik.filter(k => k.wah === k.wah && k[okr] === k[okr]);
  function rysujMape() {
    const e = $('radar').querySelector('.rdm'); if (!e) return; const cv = e.querySelector('canvas'), kol = c => getComputedStyle(e.querySelector(c)).backgroundColor, W = wMapie(), jest = new Set(W);
    const wyb = W.find(k => k.i === S.pkt) || W[0], K = { tlo: kol('.k-t'), karta: kol('.k-k'), moja: kol('.k-m'), siatka: kol('.k-s'), os: kol('.k-o'), obrys: getComputedStyle(cv).color, tekst: getComputedStyle(cv).color, wybrana: getComputedStyle(cv).color };
    skala = R.maluj(cv, DZ.filter(k => k.wah === k.wah && k[okr] === k[okr]).map(k => [k.wah, k[okr], jest.has(k) ? k.mam ? 2 : 1 : 0]), okr, K, wyb && [wyb.wah, wyb[okr]]); if (!skala) return;
    // kilka pierwszych kart z listy pokazuję na mapie jako prawdziwe karty, o ile się nie zasłaniają
    const B = [], sz = 34, wy = 48, M = []; for (const k of W.slice(0, 120)) { if (B.length >= (szeroki.matches ? 14 : 7)) break; if (!A.maObraz(k.i)) continue; const x = Math.max(skala.lewy, Math.min(cv.clientWidth - sz - 2, skala.x(k.wah) - sz / 2)), y = Math.max(0, Math.min(skala.gora + skala.H - wy, skala.y(k[okr]) - wy - 7)); if (B.some(([a, b]) => Math.abs(a - x) < sz + 5 && Math.abs(b - y) < wy + 5)) continue; B.push([x, y]); M.push([k, x, y]); }
    wpisz(e.querySelector('.rdm-k'), M.map(([k, x, y]) => { const c = A.karta(k.i); return `<button type="button" tabindex="-1" data-rd="punkt" data-v="${k.i}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px" aria-label="${esc(c.nazwa + ' ' + c.numer)}"><span class="chip" style="--c:${A.kolor(c)}">${esc(c.nr)}${A.obraz(c)}</span></button>`; }).join(''));
    wpisz($('radar').querySelector('.rdm-w'), wyb ? wiersz(wyb) : '');
  }
  function naMapie(x, y) { let n = null, d = 1e9; for (const k of wMapie()) { const e = Math.hypot(skala.x(k.wah) - x, skala.y(k[okr]) - y); if (e < d) { d = e; n = k; } } if (n && d < 60 && n.i !== S.pkt) { S.pkt = n.i; rysujMape(); } }
  function zestawy() {
    const Z = new Map(), z = A.slo().zestawy; for (const k of wynik) if (k[okr] === k[okr]) (Z.get(k.zi) || Z.set(k.zi, []).get(k.zi)).push(k[okr]);
    const W = [...Z].filter(([, a]) => a.length > 2).map(([i, a]) => ({ i, n: a.length, v: med(a) })).sort((a, b) => z[b.i].d.localeCompare(z[a.i].d)), G = new Map(); for (const w of W) (G.get(z[w.i].serie) || G.set(z[w.i].serie, []).get(z[w.i].serie)).push(w);
    if (!W.length) return wynik.length ? `<div class="note"><p>Żaden zestaw nie ma trzech pasujących kart.</p><button type="button" class="main" data-rd="wid" data-v="lista">Pokaż ${ile(wynik.length, 'kartę', 'karty', 'kart')} na liście</button></div>` : pusto();
    return `<p class="mut mal rdh-o">Typowa zmiana ceny ${OPCR[okr]}, od najnowszych zestawów. Im mocniejszy kolor, tym większa zmiana.</p>${[...G].map(([s, L_]) => `<h3 class="rdh-t">${esc(s)}</h3><div class="rdh">${L_.map(w => `<button type="button" data-rd="zest" data-v="${esc(z[w.i].id)}" ${R.cieplo(w.v, okr)} aria-label="${esc(`${z[w.i].n}: ${zn(w.v)}, ${kart(w.n)}`)}"><span>${esc(z[w.i].n)}</span><b class="num">${zn(w.v)}</b><small class="num">${kart(w.n)}</small></button>`).join('')}</div>`).join('')}`;
  }
  function rysujWynik() {
    const o = $('radar'), n = wynik.length; wpisz(o.querySelector('.rd-i p'), `<b>${kart(n)}</b>${szuk?.bez ? ` <small>Nie ma „${esc(tx.reszta)}”, pokazuję bez „${esc(szuk.bez)}”</small>` : ''}${bezCen() ? ' <small>Nie mam teraz cen z Cardmarket, więc filtr ceny nie działa.</small>' : ''}${Date.now() / 864e5 - D.kon > 20 ? ` <small>Ostatnie ceny z USA mam z ${new Date(dane.t + 'T12:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}.</small>` : ''}`);
    const s = o.querySelector('[data-so]'), ok = o.querySelector('[data-ok]'); s.value = S.sort; ok.value = okr; o.querySelectorAll('[data-rd=wid]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.wid));
    o.querySelector('.rd-so').hidden = S.wid !== 'lista'; const e = o.querySelector('.rd-o'), nowe = wpisz(e, S.wid === 'mapa' && n ? mapa() : S.wid === 'zestawy' ? zestawy() : lista());
    if (S.wid !== 'mapa' || !n) { obs?.disconnect(); return; }
    if (nowe) {
      const cv = e.querySelector('canvas'), ruch = x => { const b = cv.getBoundingClientRect(); naMapie(x.clientX - b.left, x.clientY - b.top); };
      cv.addEventListener('pointerdown', ruch); cv.addEventListener('pointermove', x => { if (x.pointerType === 'mouse' || x.buttons) ruch(x); });
      cv.addEventListener('keydown', x => { const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[x.key]; if (x.key === 'Enter' && S.pkt !== null) return A.pokazKarte(S.pkt); if (!k) return; x.preventDefault(); const p = /Left|Right/.test(x.key), W = wMapie().sort((a, b) => p ? a.wah - b.wah : b[okr] - a[okr]), i = W.findIndex(y => y.i === S.pkt); S.pkt = W[Math.max(0, Math.min(W.length - 1, i < 0 ? 0 : i + k))]?.i ?? null; rysujMape(); });
      obs?.disconnect(); obs = new ResizeObserver(() => rysujMape()); obs.observe(cv);
    }
    rysujMape();
  }

  /* ---------- czym jest siła trendu ---------- */
  function otworzSile() {
    if (!okno) { okno = document.createElement('dialog'); okno.className = 'arkusz'; okno.setAttribute('aria-labelledby', 'rds-t'); document.body.append(okno); okno.addEventListener('click', klikOkna); }
    rysujSile(); if (!okno.open) okno.showModal(); okno.querySelector('.ark-b').scrollTop = 0; gotoweTygodnie().then(() => { if (okno.open) rysujSile(); });
  }
  const wWieku = (i, t, g) => { const w = (D.kon - L.DNI * (D.T - 1 - t) - karty[i].d) / 365.25; return g === '' || w >= L.WIEK[g][0] && w < L.WIEK[g][1]; };
  function rysujSile() {
    const gotowe = L.tygodnie(D).every(t => D.A.has(t)), P = gotowe && [0, 1, 2, 3, 4].map(q => L.sprawdz(D, (i, t, p) => p.s[i] >= 20 * q && (q === 4 || p.s[i] < 20 * q + 20) && wWieku(i, t, S.wiek))[1]), y = okno.querySelector('.ark-b')?.scrollTop || 0;
    const r = P?.[4] && P[0] && L.proc(P[4].w[1]) - L.proc(P[0].w[1]), zy = gotowe && L.sprawdz(D, (i, t, p) => p.s[i] >= 80, { od: dzien(START), terminy: 1 })[0];
    okno.innerHTML = `<div class="ark-g"><i aria-hidden="true"></i><h2 id="rds-t">Siła trendu</h2><button type="button" class="ark-x" data-rd="zamknij" aria-label="Zamknij">${ik('x')}</button></div><div class="ark-b"><p>Liczba od 0 do 100, która porównuje kartę z innymi w podobnym wieku. Siła 92 znaczy, że mocniejszy trend ma tylko 8 kart na 100.</p><p>Składa się po równo z czterech rzeczy: zmiany ceny z miesiąca, zmiany z kwartału, bliskości najwyższej ceny z roku i małych wahań. Mocny trend ma więc karta, która rośnie szybko i równo, a nie ta, która raz skoczyła.</p>
      <h3>Czy to działa?</h3><p>Typowa zmiana ceny w kwartał po tym, jak karta miała daną siłę. Wybierz wiek kart w latach.</p><div class="seg rds-w" role="group" aria-label="Wiek kart w latach">${WIEKI.map(([v, n]) => `<button type="button" data-rd="wiek" data-v="${v}" aria-pressed="${S.wiek === v}">${n}</button>`).join('')}</div>${P ? R.piatki(P) : '<p class="mut">Liczę…</p>'}
      ${P ? `<p>${r > 8 ? `Najsilniejsze karty wypadły o ${Math.round(r)} punktów procentowych lepiej niż najsłabsze.` : r > 3 ? `Różnica jest mała: ${Math.round(r)} punktów procentowych.` : 'W tej grupie siła trendu prawie nic nie mówiła o późniejszej cenie.'}${P[4] && L.proc(P[4].w[1]) < 0 ? ' Nawet najsilniejsze zwykle taniały, bo nowe karty tracą na wartości po premierze.' : ''}</p>` : ''}
      <h3>Gdzie jest haczyk?</h3><p>Siła mówi o miejscu wśród podobnych kart. Gdy wszystkie tanieją, jak nowe zestawy po premierze, mocna karta po prostu tanieje wolniej.</p><p>Sprawdzian obejmuje lata 2025 i 2026, kiedy ceny kart ogólnie rosły, a wzór powstał na tych samych cenach. Prawdziwym egzaminem są wyniki od 1 stycznia 2027. ${zy ? `Na razie najsilniejsze karty zmieniły cenę w miesiąc o ${zn(L.proc(zy.w[1]), 1)}, a wszystkie o ${zn(L.proc(zy.wsz), 1)}.` : 'Pierwszy pokażę tu w lutym.'}</p>
      <p>Liczę ceny z USA. Dla Europy jest na razie jeden kwartał do sprawdzenia, od października do grudnia 2026: karty najsilniejsze zdrożały o 4%, a najsłabsze staniały o 7%. Wśród kart starszych niż 15 lat różnica była mała, a po czterech i ośmiu tygodniach nie było jej wcale.</p><p class="mut">To statystyka, nie porada inwestycyjna.</p></div>`;
    okno.querySelector('.ark-b').scrollTop = y; wDol(okno);
  }

  /* ---------- całość ---------- */
  function szkielet(o) {
    o.innerHTML = `<div class="rd"><div class="h"><h2>Radar</h2>${A.wroc}</div><p class="rd-op">Które karty rosną i na jak długo.</p>
      <div class="chips rd-w" role="group" aria-label="Gotowe widoki"></div><div class="rd-u"><aside class="rd-l" aria-label="Filtry"></aside><div class="rd-r"><div class="rd-b"></div><div class="rd-z"></div><div class="rd-p" role="status"></div>
      <div class="rd-i"><div class="rd-g"><p role="status"></p><div class="seg" role="group" aria-label="Widok">${Object.entries(WYGLAD).map(([v, n]) => `<button type="button" data-rd="wid" data-v="${v}" aria-label="${n}">${ik(v)}<span>${n}</span></button>`).join('')}</div></div><label class="rd-so"><span>Kolejność</span><select data-so>${Object.entries(SORT).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label><label><span>Zmiana ceny</span><select data-ok>${Object.entries(F.OKRES).map(([v, [, n]]) => `<option value="${v}">${n}</option>`).join('')}</select></label></div><div class="rd-o"></div>
      <details class="tabl jak"><summary>Skąd te liczby</summary><p>Trend liczę z cen angielskich kart w dobrym stanie w USA (TCGplayer), od lutego 2024 do ${new Date(dane.t + 'T12:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}. Są tu karty, które kosztują tam co najmniej 10 dolarów, bez promocyjnych i pierwszych edycji. Brakuje kilku zestawów, których nie ma w archiwum cen, na przykład HeartGold SoulSilver, Expedition i pierwszego Sun & Moon. Pomijam też karty, których cena w Europie zupełnie nie pasuje do ceny w USA, bo nie wiem, czy obie dotyczą tej samej wersji. Trend odświeżam co tydzień.</p><p>Cena w złotych pochodzi z Cardmarket${ceny ? ` z ${new Date(ceny.t + 'T12:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}` : ''} i zmienia się codziennie. Obejmuje wszystkie języki i stany, dlatego starsze karty bywają w Europie dużo tańsze niż w USA.</p><p>Sprawdzian: co dwa tygodnie od lutego 2025 wybieram karty, które wtedy spełniały Twoje warunki, i patrzę, co stało się z ich ceną po miesiącu, kwartale i pół roku. Biorę karty, które na początku swoich danych kosztowały co najmniej 10 dolarów, żeby nie wybierać tylko tych, które urosły. Typowa zmiana to mediana: połowa kart wypadła lepiej, połowa gorzej.</p><p>To statystyka z lat, kiedy ceny ogólnie rosły, nie porada inwestycyjna.</p></details>
      <p class="mut mal zr">Ceny w USA: <a href="https://github.com/novaoc/rarebox-price-history" target="_blank" rel="noopener">Rarebox Price History</a> i <a href="https://tcgcsv.com" target="_blank" rel="noopener">TCGCSV</a>. Europa: Cardmarket, a do 30 grudnia 2026 <a href="https://www.cardcorpus.com" target="_blank" rel="noopener">CardCorpus</a>, CC BY 4.0.</p></div></div></div>`;
    o.querySelector('[data-so]').addEventListener('change', e => { S.sort = e.target.value; S.ileN = 30; zapamietaj(); odswiez(); });
    o.querySelector('[data-ok]').addEventListener('change', e => pokazOkres(e.target.value));
    o.querySelector('.rd-p').addEventListener('change', e => { const n = e.target.dataset.ko; if (!n) return; const v = /\d/.test(e.target.value) ? Number(e.target.value.replace(',', '.').replace(/[^\d.]/g, '')) : NaN, k = ls.get('radarK') || {}; if (Number.isFinite(v) && v >= 0 && v <= (n === 'p' ? 50 : 1000)) ls.set('radarK', { ...k, [n]: v }); else e.target.value = n === 'p' ? koszty().p * 100 : koszty().w; zaplanuj(); });
    ustawPanel();
  }
  function ustawPanel() { if (!D || !$('radar').querySelector('.rd') || !szeroki.matches) return; panF ||= zbudujFiltry(); arkusz?.open && arkusz.close(); $('radar').querySelector('.rd-l').append(panF); rysujFiltry(); }
  szeroki.addEventListener('change', () => { ustawPanel(); if (A.tab() === 'radar') odswiez(); });
  // okres filtra zmienia też to, co widać na liście; w drugą stronę nie, żeby samo oglądanie roku nie zmieniało wybranych kart
  function okres(v) { zTekstuDoFiltra('zm'); const zm = f.zm.some(x => x !== null) ? przenies(f.zm, f.okres, v) : [null, null]; S.ok = v; zmien({ ...S.f, okres: v, zm }); }
  function pokazOkres(v) { if ('okres' in tx.f) zTekstuDoFiltra('zm'); S.ok = v; S.ileN = 30; zapamietaj(); odswiez(); }
  // przy zmianie okresu próg zostaje na tym samym miejscu suwaka, bo 20% w miesiąc to co innego niż 20% w rok
  const przenies = (z, a, b) => z.map(v => v === null ? null : F.SUW[b][blisko(F.SUW[a], v, 1, F.SUW[a].length - 2)]);

  function rysuj() {
    const o = $('radar');
    if (dane && !D && A.kat()) przyjmij();
    if (!D) { if (!o.querySelector('.rd-cz')) o.innerHTML = `<div class="rd-cz"><div class="h"><h2>Radar</h2>${A.wroc}</div><div class="rd-cz-t"></div></div>`; wpisz(o.querySelector('.rd-cz-t'), blad ? '<div class="note"><h2>Nie udało się pobrać danych</h2><p>Sprawdź internet i spróbuj jeszcze raz.</p><button type="button" class="main" data-rd="znowu">Spróbuj ponownie</button></div>' : '<p class="mut">Wczytuję ceny kart…</p>'); if (!blad) wczytaj(); return; }
    if (!o.querySelector('.rd')) szkielet(o); odswiez();
  }

  /* ---------- przyciski ---------- */
  async function wyslij() {
    const u = location.origin + location.pathname + '#radar?' + F.doLinku(f, S.sort, tx.reszta), t = `Radar Holoklaser: ${kart(wynik.length)}${O?.[1] && !bezFiltra() ? `, podobne karty zmieniały cenę o ${zn(L.proc(O[1].w[1]))} w kwartał` : ''}.`;
    if (navigator.share) try { return await navigator.share({ title: 'Radar kart Pokémon', text: t, url: u }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t + '\n' + u); A.toast('Link skopiowany'); } catch { A.toast(u); }
  }
  function klik(d, b) {
    const a = d.rd, v = d.v;
    if (a === 'znowu') { blad = false; $('radar').innerHTML = ''; return rysuj(); }
    if (a === 'widok') { const w = v[0] === 'm' && /^m\d+$/.test(v) ? mojeW()[+v.slice(1)] : F.WIDOKI.find(x => x.id === v); if (!w) return; $('q').value = ''; dom = null; if (w.f.zm?.some(x => x !== null)) S.ok = w.f.okres; zmien(v[0] === 'm' && /^m\d+$/.test(v) ? w.f : F.widokF(w, rokT()), { sort: w.sort }); return b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
    // wejścia z innych ekranów: moje karty ze statystyk, lata z trendów
    if (a === 'wejdz') { const l = /^(\d{4})-(\d{4})$/.exec(v), w = F.WIDOKI.find(x => x.id === v); S.f = l ? F.zloz(F.WIDOKI[0].f, { rok: [+l[1], +l[2]] }) : F.widokF(w || F.WIDOKI[0], rokT()); S.sort = 'sila'; S.wid = 'lista'; S.ileN = 30; $('q').value = ''; dom = null; zapamietaj(); A.idz('radar'); return scrollTo(0, 0); }
    if (a === 'filtry') return otworzFiltry();
    if (a === 'zamknij') return b.closest('dialog').close();
    if (a === 'usun') return zmien(F.usun(S.f, d.k, v));
    if (a === 'bez') { dom = null; wytnij(v); return zmien(F.usun(v === 'pok' ? { ...S.f, pop: 0 } : S.f, v)); }
    if (a === 'tekst') { wytnij(v); return odswiez(); }
    if (a === 'czysc') { $('q').value = ''; dom = null; return zmien(F.pusty()); }
    if (a === 'opc') return opcja(d.g, v);
    if (a === 'okres') return okres(v);
    if (a === 'duzy') { S.duzy = !S.duzy; return rysujPanel(); }
    if (a === 'wid') { S.wid = v; zapamietaj(); return rysujWynik(); }
    if (a === 'sort') { if (d.o && d.o !== okr) { S.sort = 'zmiana'; return pokazOkres(d.o); } S.sort = S.sort === v ? { zmiana: 'spadek', 'cena-': 'cena+' }[v] || v : v; S.ileN = 30; zapamietaj(); return odswiez(); }
    if (a === 'wiecej') { S.ileN += 40; return rysujWynik(); }
    if (a === 'zest') { S.wid = 'lista'; zmien({ ...S.f, zest: [v] }); return $('radar').querySelector('.rd-i').scrollIntoView({ block: 'center' }); }
    if (a === 'punkt') { S.pkt = +v; return rysujMape(); }
    if (a === 'co') return D && otworzSile();
    if (a === 'wiek') { S.wiek = v; return rysujSile(); }
    if (a === 'wyslij') return wyslij();
    if (a === 'zapisz') { const n = [tx.reszta && `„${tx.reszta}”`, ...F.opisy(f, nazwy).map(c => c.t)].filter(Boolean).slice(0, 3).join(', '); if (tx.reszta) return A.toast('Widok z wpisaną nazwą wyślij jako link. Zapisać mogę same filtry.'); ls.set('radarW', [{ n: n[0].toUpperCase() + n.slice(1), f, sort: S.sort }, ...mojeW()].slice(0, 12)); $('q').value = ''; S.f = F.zloz(f); zapamietaj(); A.toast('Widok zapisany, jest na początku listy'); odswiez(); $('radar').querySelector('.rd-w').scrollLeft = 0; return; }
    if (a === 'usunw') { ls.set('radarW', mojeW().filter((_, i) => i !== +v)); return odswiez(); }
    if (a === 'podobne') { const k = poId.get(v); if (!k) return; $('kd').close(); $('q').value = ''; dom = null; S.f = F.zloz(k.dex.length ? { pok: [k.dex[0]] } : { zest: [k.z] }); S.sort = 'sila'; S.wid = 'lista'; S.ileN = 30; zapamietaj(); return A.idz('radar'); }
    if (a === 'tc') { okT = v; return A.rysujKarte(); }
    if (a === 'wczytajT') { b.textContent = 'Wczytuję…'; return wczytaj(); }
  }
  // link z filtrami od znajomego: #radar?sila=80&cena=..200
  function zHash() {
    const m = /^#radar\?(.*)$/.exec(location.hash); if (!m) return; history.replaceState(history.state, '', '#radar'); const x = F.zLinku(m[1]);
    S.f = x.f; if (x.f.zm.some(y => y !== null)) S.ok = x.f.okres; S.sort = x.sort in SORT ? x.sort : 'sila'; S.ileN = 30; $('q').value = x.q; dom = null; zLink = !!x.q; zapamietaj(); A.idz('radar');
  }

  /* ---------- strona karty ---------- */
  let okT = ls.get('radarO') || 'r'; const OKT = { k: ['Kwartał', 7], r: ['Rok', L.ROK], c: ['Od 2024', 999] };
  const LATA = k => { const T = A.trendy(), z = A.slo().zestawy[k.zi]; if (!T || /Promos|McDonald|Energy|Trainer Kit/i.test(z.n) || /^(sve|mee|miscp|pop\d)$/.test(z.id)) return null; const w = (Date.parse(T.t) - Date.parse(z.d)) / 864e5 / 365.25; return T.g.find(g => w >= g.a && w < g.b) || null; };
  const lataG = g => { const Z = A.slo().zestawy, [a, b] = g.z.slice(0, 2).map(id => Z.find(z => z.id === id)?.d.slice(0, 4)); return a === b ? `z ${a} roku` : `z lat ${a}–${b}`; };
  // wiersz na liście „Zestaw, Rzadkość, Ilustrator”: trend kart z tych samych lat, dla każdej karty z katalogu
  function wierszTrendu(k) { const g = LATA(k); return g ? `<li><button type="button" data-rzt="${g.id}"><small>Trend kart ${lataG(g)}</small><b>za rok ${zn(g.r[1])}</b><small>od ${zn(g.r[0])} do ${zn(g.r[2])}, karty od ok. 40 zł</small></button></li>` : ''; }
  function naKarcie(k) {
    if (!D) { if (!praca && !blad) { if (navigator.connection?.saveData) return `<div class="rdt"><h3>Trend ceny</h3><button type="button" data-rd="wczytajT">Pokaż trend (200 kB)</button></div>`; wczytaj(); } return ''; }
    const x = poId.get(k.karta); if (!x) return ''; ustawCeny();
    const g = LATA(k), pg = x.cena > 0 ? L.prog(x.cena, koszty()) : null, a = x.j * D.T, n = Math.min(OKT[okT][1], D.T - 1), W = []; for (let t = D.T - 1 - n; t < D.T; t++) { const v = D.L[a + t]; if (v === v) W.push([D.kon - L.DNI * (D.T - 1 - t), v]); }
    const p0 = W[0]?.[1] ?? 0, V = W.map(([d, v]) => [d, 100 * Math.exp(v - p0)]), B = [100, 1000, 10000].find(b => Math.min(...V.map(x => x[1])) - 100 + b >= .4 * (Math.max(...V.map(x => x[1])) - 100 + b)) || 1e5, s = x.s === x.s ? Math.round(x.s) : null, st = (n_, v, kl = klZm(v)) => `<li><small>${n_}</small><b class="${kl}">${v === v ? zn(v) : '–'}</b></li>`;
    return `<div class="rdt"><h3>Trend ceny</h3>${s === null ? '<p class="mut">Za mało cen z ostatniego kwartału, żeby ocenić siłę trendu.</p>' : `<div class="rdt-s"><p><b class="num">${s}</b> siła trendu, ${moc(x) ? 'mocny' : s >= 80 ? 'mocny na tle podobnych' : s >= 40 ? 'średni' : 'słaby'}</p><span class="rdt-m" style="--s:${s}" aria-hidden="true"><i></i></span><p class="mut mal">${s > 99 ? 'To jeden z najmocniejszych trendów wśród kart w podobnym wieku.' : s < 1 ? 'To jeden z najsłabszych trendów wśród kart w podobnym wieku.' : s >= 50 ? `Mocniejszy trend ma ${100 - s} na 100 kart w podobnym wieku.` : `Słabszy trend ma ${s} na 100 kart w podobnym wieku.`}${s >= 50 && x.k < -.5 ? ' Mimo to w kwartale staniała, bo podobne karty tanieją jeszcze szybciej.' : ''} <button type="button" class="link" data-rd="co">Co to jest?</button></p></div>`}
      <ul class="rdt-l num">${st('miesiąc', x.m)}${st('kwartał', x.k)}${st('rok', x.r)}${st('od szczytu', x.dd)}<li><small>wahania</small><b>${x.wah === x.wah ? Math.round(x.wah) + '%' : '–'}</b></li></ul>
      ${W.length > 3 ? `<div class="seg">${Object.entries(OKT).map(([v, [n_]]) => `<button type="button" data-rd="tc" data-v="${v}" aria-pressed="${okT === v}">${n_}</button>`).join('')}</div>${liniowy('kartaT', { serie: [{ kl: 'st', n: 'Cena', p: V.map(([d, v]) => [d, v - 100 + B]) }], f: v => zn(v - B), os: v => zn(v - B), opis: 'Zmiana ceny w USA' }, { esc })}` : ''}
      <p class="mut mal">Zmiany cen w USA, karta angielska w dobrym stanie.${x.ek === x.ek ? ` W Europie: miesiąc ${zn(x.em)}, kwartał ${zn(x.ek)}, ale tam miesza się wiele języków i stanów.` : ''}</p>
      ${g ? `<h4>Co dalej z kartami ${lataG(g)}</h4>${R.widelki([['za miesiąc', g.m], ['za kwartał', g.k], ['za rok', g.r]], pg)}<p class="mut mal">Trend minimalny, optymalny i maksymalny typowej karty. Pojedyncza karta waha się dużo mocniej.</p>${pg === null ? '' : `<p class="rdt-k"><i class="lk"></i>Żeby wyjść na zero po prowizji ${zn(100 * koszty().p).replace('+', '')} i wysyłce ${A.zl(koszty().w).replace(',00', '')}, cena musi wzrosnąć o <b class="num">${zn(pg).replace('+', '')}</b>.</p>`}` : ''}
      <div class="sk-acts"><button type="button" data-rd="podobne" data-v="${esc(x.id)}">Podobne karty w Radarze</button>${g ? `<button type="button" data-rzt="${g.id}">Zobacz trendy</button>` : ''}</div></div>`;
  }
  obsluga($('kd-b'));

  return { rysuj, klik, zHash, naKarcie, wierszTrendu, odejscie() { arkusz?.open && arkusz.close(); clearTimeout(zegar); } };
}
