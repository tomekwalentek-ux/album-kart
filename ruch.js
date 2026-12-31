// „Które zestawy drożeją”: zestawy wybranej rzadkości podzielone na rosnące, stojące i spadające, z linią ceny i przełącznikiem okresu.
// Liczby są w pliku ruch.json. Co tydzień liczy go narzedzia/rzadkosci/ruch.mjs, a zadanie „Rzadkości” zapisuje w gałęzi "dane-rzadkosci".
import { liniowy, obsluga } from './staty.js';

const ADRES = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane-rzadkosci/ruch.json', DOBA = 864e5, ILE = 6;
// min: najmniejsza wysokość linii w punktach procentowych, żeby zmiana o 1% nie wyglądała jak skok
const OKRES = {
  m: { n: 'Miesiąc', w: 'W ostatnim miesiącu', dni: 28, od: 'miesiąc temu', min: 12, mlode: 'miesiąc' },
  k: { n: 'Kwartał', w: 'W ostatnim kwartale', dni: 91, od: 'kwartał temu', min: 18, mlode: 'kwartał' },
  r: { n: 'Rok', w: 'W ostatnim roku', dni: 364, od: 'rok temu', min: 40, mlode: 'rok' },
  p: { n: 'Od początku', w: 'Od początku', od: '', min: 40 }
};
const STAN = { 1: ['Rosną', 'gora'], 0: ['Stoją', ''], '-1': ['Spadają', 'dol'] };
const W_MIES = 'styczniu lutym marcu kwietniu maju czerwcu lipcu sierpniu wrześniu październiku listopadzie grudniu'.split(' ');
const proc = n => n === 0 ? '0%' : (n > 0 ? '+' : '−') + Math.abs(n).toLocaleString('pl-PL') + '%', slownie = n => `${n < 0 ? 'minus' : n > 0 ? 'plus' : ''} ${Math.abs(n)} procent`.trim();
const odm = (n, a, b, c) => n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const dataZ = (s, o) => new Date(s + 'T12:00').toLocaleDateString('pl-PL', o), wMiesiacu = d => { const x = new Date(d * DOBA + DOBA / 2); return `${W_MIES[x.getMonth()]} ${x.getFullYear()}`; };
const wpisz = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; return true; } return false; };

const dobre = d => d?.v === 1 && /^\d{4}-\d\d-\d\d$/.test(d.t) && d.d > 2e4 && d.g && Object.values(d.g).every(g => Object.keys(OKRES).every(o => Array.isArray(g[o]) && g[o].every(w => w.length > 6))) ? d : null;
// [odstęp startu od dziś, wartości…] → [[dzień, wartość]]; 100 to cena z początku okresu, zero znaczy, że tego dnia cen nie było
const punkty = (l, dz) => l ? l.slice(1).map((v, i) => [Math.round(dz + l[0] - l[0] * i / (l.length - 2)), v]).filter(x => x[1]) : [];
const zmiana = l => Math.round(l[l.length - 1] - 100);

// A: dane i funkcje z app.js i rzadkosci-widok.js; gdzie: element, w którym działa wykres; gotowe: co zrobić, gdy przyjdą dane
export function utworz(A, gdzie, gotowe) {
  let D = null, blad = false, trwa = false, okr = OKRES[A.ls.get('okresR')] ? A.ls.get('okresR') : 'm', otw = '', caly = new Set(), klucz = '', nazwa = '', rz = '', pole = null;
  obsluga(gdzie);
  // przełącznik okresu zatrzymuje się przy przewijaniu pod paskiem strony, więc musi znać jego wysokość
  const pasek = () => pole?.style.setProperty('--pod', document.querySelector('.bar').offsetHeight + 'px'); addEventListener('resize', pasek);

  // Najpierw to, co zapisała przeglądarka; raz na dobę sprawdzam, czy jest nowszy plik
  async function wczytaj() {
    if (trwa) return; trwa = true;
    const p = A.ls.get('ruch'), stare = dobre(p?.d); if (stare && !D) { D = stare; gotowe(); }
    if (!D || !(Date.now() - p?.k < DOBA)) try {
      const r = await fetch(ADRES, { cache: 'no-cache' }), d = r.ok && dobre(await r.json()); if (!d) throw new Error('ruch.json');
      D = d; blad = false; A.ls.set('ruch', { k: Date.now(), d }); gotowe();
    } catch { if (!D) { blad = true; gotowe(); } }
    trwa = false;
  }

  /* ---------- jeden zestaw ---------- */
  // Linia przy nazwie: średnia z USA i Europy, a gdy znam tylko jeden rynek, jego cena
  function linia([, , , , , us, eu]) {
    const a = punkty(us, D.d), b = punkty(eu, D.d); if (!a.length || !b.length) return a.length ? a : b;
    if (a.length !== b.length || a[0][0] !== b[0][0]) return a;
    return a.map(([d, v], i) => [d, Math.sqrt(v * b[i][1])]);
  }
  function iskra(w) {
    const L = linia(w), V = L.map(x => x[1]), s = L[0][0], k = L[L.length - 1][0]; let a = Math.min(100, ...V), b = Math.max(100, ...V);
    const brak = OKRES[okr].min - (b - a); if (brak > 0) { a -= brak / 2; b += brak / 2; }
    const x = d => ((d - s) / (k - s || 1) * 100).toFixed(1), y = v => (96 - (v - a) / (b - a) * 92).toFixed(1);
    return `<svg class="iskra${STAN[w[1]][1] ? ' w-' + STAN[w[1]][1] : ''}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="baz" d="M0 ${y(100)}H100"/><path d="${L.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d)} ${y(v)}`).join('')}"/></svg>`;
  }
  // Kiedy było najtaniej od początku, bez względu na wybrany okres
  function najtaniej(id) {
    const x = D.g[klucz].p.find(w => w[0] === id)?.[7]; if (!x) return '';
    return x[0] > -21 || x[1] < 3 ? 'Cena jest blisko najniższej od początku.' : `Najtaniej było w ${wMiesiacu(D.d + x[0])}, od tego czasu ${proc(x[1])}.`;
  }
  function szczegoly(w, x) {
    const us = punkty(w[5], D.d), eu = punkty(w[6], D.d), od = okr === 'p' ? 'w ' + wMiesiacu((us[0] || eu[0])[0]) : OKRES[okr].od;
    return `<div class="ru-o"><p>Tyle jest dziś warte 100 zł wydane ${od} na te karty.</p>
      ${liniowy('ruch', { serie: [{ kl: 'sa', n: 'USA', p: us }, { kl: 'sb', n: 'Europa', p: eu }], f: v => Math.round(v) + ' zł', os: t => t.toLocaleString('pl-PL') + ' zł', opis: `Wartość 100 zł, ${x.z.n}, ${OKRES[okr].n.toLowerCase()}` }, A)}
      <p>${w[3] ? `${odm(w[3], 'Podrożała', 'Podrożały', 'Podrożało')} ${w[3]} z ${w[4]} kart` : `Nie podrożała żadna z ${w[4]} kart`}. ${najtaniej(w[0])}</p>
      <button type="button" data-z="${x.i}"${rz ? ` data-rz="${A.esc(typeof rz === 'function' ? rz(w[0]) : rz)}"` : ''}>Zobacz karty</button></div>`;
  }
  const rynek = (n, l) => l ? `<span><small>${n}</small> <b>${proc(zmiana(l))}</b></span>` : '';
  function wiersz(w, x, ma) {
    const o = w[0] === otw, d = dataZ(x.z.d, { month: 'long', year: 'numeric' });
    return `<li${o ? ' class="jest"' : ''}><button type="button" class="ru" data-rzs="ru-z-${A.esc(w[0])}" aria-expanded="${o}" aria-label="${A.esc(`${x.z.n}, ${d}${w[5] ? ', USA ' + slownie(zmiana(w[5])) : ''}${w[6] ? ', Europa ' + slownie(zmiana(w[6])) : ''}${ma ? ', masz karty z tego zestawu' : ''}`)}"><span class="n"><b>${A.esc(x.z.n)}</b><small>${ma ? '<i class="kl ma"></i>' : ''}${d}</small></span>${iskra(w)}<span class="v num">${rynek('USA', w[5])}${rynek('Europa', w[6])}</span></button>${o ? szczegoly(w, x) : ''}</li>`;
  }
  /* ---------- cała lista ---------- */
  function html() {
    const tyt = '<h3>Które zestawy drożeją</h3>';
    if (!D) return blad ? `${tyt}<p>Nie udało się pobrać cen zestawów. Sprawdź internet.</p><button type="button" data-rzs="ru-znowu">Spróbuj ponownie</button>` : `${tyt}<p class="mut">Wczytuję ceny zestawów…</p>`;
    const G = D.g[klucz]; if (!G || G.p.length < 3) return '';
    if (G[okr].length < 1) okr = 'p';
    const M = A.maZestawy(), L = G[okr].map(w => { const x = A.zestaw(w[0]); return x && { w, x, ma: M.has(w[0]) }; }).filter(Boolean), S = s => L.filter(y => y.w[1] === s).sort((a, b) => s < 0 ? a.w[2] - b.w[2] : b.w[2] - a.w[2]);
    const gora = S(1).length, dol = S(-1).length, n = L.length, U = [1, 0, -1].filter(s => S(s).length), O = OKRES[okr], mlode = O.dni ? G.p.filter(w => !G[okr].some(y => y[0] === w[0])).map(w => A.zestaw(w[0])).filter(x => x && Date.parse(x.z.d) / DOBA + 14 > D.d - O.dni) : [];
    const ile = (k, a, b, c) => `${odm(k, a, b, c)} ${k}`, z = `z ${n} ${n === 1 ? 'zestawu' : 'zestawów'}`;
    return `${tyt}<p>${nazwa}. ${O.w} ${gora ? `${ile(gora, 'podrożał', 'podrożały', 'podrożało')} ${z}${dol ? `, ${ile(dol, 'potaniał', 'potaniały', 'potaniało')}` : ''}` : dol ? `${ile(dol, 'potaniał', 'potaniały', 'potaniało')} ${z}, nie podrożał żaden` : `ceny stały w miejscu we wszystkich zestawach`}.</p>
      <div class="ru-p"><div class="seg caly" role="group" aria-label="Okres">${Object.entries(OKRES).map(([o, x]) => `<button type="button" data-rzs="ru-o-${o}" aria-pressed="${o === okr}"${G[o].length ? '' : ' disabled'}>${x.n}</button>`).join('')}</div></div>
      <div class="ru-g" style="--k:${U.length}">${U.map(s => { const X = S(s), wsz = caly.has(s) || X.length <= ILE + 1; return `<section><h4>${STAN[s][1] ? `<span class="str s-${STAN[s][1]}"></span>` : ''}${STAN[s][0]} <small class="num">${X.length}</small></h4><ul>${X.filter((y, i) => wsz || i < ILE || y.w[0] === otw).map(y => wiersz(y.w, y.x, y.ma)).join('')}</ul>${wsz ? '' : `<button type="button" class="calosc" data-rzs="ru-w-${s}">Pokaż wszystkie: ${X.length}</button>`}</section>`; }).join('')}</div>
      <p class="mut mal">${okr === 'p' ? 'Od drugiego tygodnia po premierze, a w starszych zestawach od lutego 2024. ' : ''}${mlode.length ? `Młodsze niż ${O.mlode}: ${mlode.map(x => A.esc(x.z.n)).join(', ')}. ` : ''}Ceny do ${dataZ(D.t, { day: 'numeric', month: 'long' })}, nowe co tydzień.${L.some(y => y.ma) ? ' <span class="nw1"><i class="kl ma"></i>zestawy, z których masz karty.</span>' : ''}</p>`;
  }
  // el: miejsce na listę; k: era i rzadkość, np. „ex.IR”; n: nazwa rzadkości; r: jej nazwa w filtrze katalogu
  function rysuj(el, k, n, r) {
    if (k !== klucz) { klucz = k; otw = ''; caly = new Set(); }
    if (pole !== el) { pole = el; pasek(); } nazwa = n; rz = r; const a = el.contains(document.activeElement) && document.activeElement.dataset;
    if (wpisz(el, html()) && a) el.querySelector(a.rzs ? `[data-rzs="${CSS.escape(a.rzs)}"]` : '[data-wykres]')?.focus({ preventScroll: true });
    if (!D && !blad || !sprawdzone) { sprawdzone = true; wczytaj(); }
  }
  let sprawdzone = false;
  const przyc = id => id ? pole.querySelector(`[data-rzs="${CSS.escape('ru-z-' + id)}"]`) : null;
  function klik(v) {
    const c = v[0], x = v.slice(2), jeszczeRaz = () => rysuj(pole, klucz, nazwa, rz);
    if (v === 'znowu') { blad = false; jeszczeRaz(); return wczytaj(); }
    if (c === 'w') { caly.add(+x); return jeszczeRaz(); }
    const id = c === 'z' ? x : otw, r = przyc(id)?.getBoundingClientRect(), widac = r && r.bottom > 0 && r.top < innerHeight;
    if (c === 'z') otw = otw === x ? '' : x;
    if (c === 'o') { okr = x; A.ls.set('okresR', okr); if (!D.g[klucz][okr].some(w => w[0] === otw)) otw = ''; }
    jeszczeRaz();
    // naciśnięty albo rozwinięty zestaw zostaje w tym samym miejscu ekranu, choć lista wyżej mogła się zmienić
    const po = widac && przyc(id)?.getBoundingClientRect().top; if (typeof po === 'number' && Math.abs(po - r.top) > 1) scrollBy({ top: po - r.top, behavior: 'instant' });
  }
  return { rysuj, klik, przygotuj: wczytaj };
}
