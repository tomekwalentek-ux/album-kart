// „Co dalej z cenami?”: trend minimalny, optymalny i maksymalny na miesiąc, kwartał i rok, osobno dla kart z różnych lat, oraz sprawdzian prognoz.
// Liczby są w pliku trendy.json. Co tydzień liczy go narzedzia/rzadkosci/trendy.mjs, a zadanie „Rzadkości” zapisuje w gałęzi "dane-rzadkosci".
const ADRES = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane-rzadkosci/trendy.json', DOBA = 864e5;
const OKR = [['m', 'za miesiąc', 'prognoza'], ['k', 'za kwartał', 'prognoza'], ['r', 'za rok', 'scenariusz']];
// miejsce w trójce liczb, nazwa, klasa linii
const TREND = [[2, 'maksymalny', 'tx'], [1, 'optymalny', 'to'], [0, 'minimalny', 'tn']];
// środki trzech kolumn tabeli pod wykresem, w procentach jego szerokości
const KOL = [100 / 6, 50, 500 / 6], MAX_KRESEK = 130;
const proc = n => n === 0 ? '0%' : (n > 0 ? '+' : '−') + Math.abs(n) + '%', slownie = n => `${n < 0 ? 'minus ' : n > 0 ? 'plus ' : ''}${Math.abs(n)} procent`;
const dataZ = (s, o) => new Date(s + 'T12:00').toLocaleDateString('pl-PL', o), dzienM = s => dataZ(s, { day: 'numeric', month: 'long' }), rok = s => +s.slice(0, 4);
const trojka = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) && a[0] <= a[1] && a[1] <= a[2];
const dobre = d => d?.v === 1 && /^\d{4}-\d\d-\d\d$/.test(d.t) && Array.isArray(d.g) && d.g.length > 3 && d.l?.m?.length === 4 && d.l.k?.length === 4 && d.g.every(g => OKR.every(([o]) => trojka(g[o])) && Array.isArray(g.z) && /^[012-]+$/.test(g.tm) && /^[012-]+$/.test(g.tk) && g.tk.length <= g.tm.length) && Date.parse(d.od) ? d : null;

// A: dane i funkcje z app.js i rzadkosci-widok.js; gdzie: element, w którym działa suwak; gotowe: co zrobić, gdy przyjdą dane
export function utworz(A, gdzie, gotowe) {
  const spokoj = matchMedia('(prefers-reduced-motion: reduce)');
  let D = null, blad = false, trwa = false, sprawdzone = false, pole = null, wyb = '', stan = null, klatka = 0, zegar = 0, LO = -40, HI = 110;
  const grupy = () => D.g, nr = () => D.g.findIndex(g => g.id === wyb), y = v => (HI - v) / (HI - LO) * 100;

  async function wczytaj() {
    if (trwa) return; trwa = true;
    const p = A.ls.get('trendy'), stare = dobre(p?.d); if (stare && !D) { przyjmij(stare); gotowe(); }
    if (!D || !(Date.now() - p?.k < DOBA)) try {
      const r = await fetch(ADRES, { cache: 'no-cache' }), d = r.ok && dobre(await r.json()); if (!d) throw new Error('trendy.json');
      const nowe = !D || d.t !== D.t || JSON.stringify(d.l) !== JSON.stringify(D.l); przyjmij(d); blad = false; A.ls.set('trendy', { k: Date.now(), d }); if (nowe) gotowe();
    } catch { if (!D) { blad = true; gotowe(); } }
    trwa = false;
  }
  // od najstarszych do najnowszych, tak jak na suwaku; skala wspólna, żeby było widać, że lata różnią się rozpiętością
  function przyjmij(d) {
    D = { ...d, g: [...d.g].sort((a, b) => b.a - a.a) }; const W = D.g.flatMap(g => [...g.m, ...g.k, ...g.r, ...(g.h || [])].filter(Number.isFinite)); LO = Math.min(0, ...W) - 4; HI = Math.max(0, ...W) + 6;
    if (stan) { cancelAnimationFrame(klatka); stan = null; }
    if (!D.g.some(g => g.id === wyb)) { const z = A.ls.get('lataT'); wyb = D.g.some(g => g.id === z) ? z : domyslna(); }
  }
  /* ---------- lata, z których jest karta ---------- */
  const daty = g => g.z.slice(0, 2).map(id => A.zestaw(id)?.z.d || ''), wLatach = g => { const [a, b] = daty(g); return r => { const d = A.zestaw(r.zestawId)?.z.d; return d && d >= a && d <= b; }; };
  const moje = g => A.album().filter(r => r.status !== 'sprzedana').filter(wLatach(g)).sort((a, b) => (A.wartosc(b)?.zl || 0) - (A.wartosc(a)?.zl || 0));
  // na początek lata, z których pochodzi najwięcej wartości albumu, a bez albumu zeszłoroczne zestawy
  function domyslna() {
    const s = D.g.map(g => [moje(g).reduce((s, r) => s + (A.wartosc(r)?.zl || .01), 0), g.id]).sort((a, b) => b[0] - a[0])[0];
    return s[0] > 0 ? s[1] : (D.g.find(g => g.a === 1) || D.g[D.g.length - 1]).id;
  }
  const nazwa = g => { const [a, b] = daty(g).map(rok); return a === b ? `Karty z ${a} roku` : `Karty z lat ${a}–${b}`; };
  function opis(g) {
    const [a, b] = g.z.map(id => A.zestaw(id)?.z.n), n = g.z[2], L = moje(g);
    return `<h4>${nazwa(g)}</h4><p>${n === 1 ? A.esc(a) : `${A.ile(n, 'zestaw', 'zestawy', 'zestawów')}, od ${A.esc(a)} do ${A.esc(b)}`}</p>${L.length ? `<p class="num"><i class="kl ma"></i>masz ${A.ile(L.length, 'kartę', 'karty', 'kart')} z tych lat</p>` : ''}`;
  }
  // trzy karty w wachlarzu: najcenniejsze z albumu, a brakujące miejsca zajmują najdroższe karty z tych lat
  function wachlarz(g) {
    const M = moje(g).slice(0, 3).map(r => ({ k: A.zAlbumu(r), a: `data-id="${A.esc(r.id)}"`, o: { jez: r.jezyk, w: r.wariant }, id: r.karta })), ma = new Set(M.map(x => x.id)), W = (g.w || []).filter(id => !ma.has(id)).map(id => A.zKat(id)).filter(x => x && A.maObraz(x.i)).map(x => ({ k: x.k, a: `data-i="${x.i}"`, o: {} }));
    return [...M, ...W].slice(0, 3).map(({ k, a, o }) => `<button type="button" ${a} aria-label="${A.esc(`${k.nazwa} ${k.numer}`)}">${A.pic(k, o)}</button>`).join('');
  }

  /* ---------- wykres i tabela ---------- */
  // 9 liczb z tabeli i 14 punktów ostatniego kwartału; tydzień bez ceny bierze wartość sąsiedniego
  const liczby = g => { let p = (g.h || []).find(Number.isFinite) ?? 0; return [...g.m, ...g.k, ...g.r, ...Array.from({ length: 14 }, (_, i) => p = Number.isFinite(g.h?.[i]) ? g.h[i] : p)]; };
  const f = v => v.toFixed(2), linia = P => P.map(([a, b], i) => `${i ? 'L' : 'M'}${f(a)} ${f(y(b))}`).join('');
  function maluj() {
    const w = i => [[0, 0], ...KOL.map((x, k) => [x, stan[k * 3 + i]])];
    pole.querySelector('.tp').setAttribute('d', linia([...w(2), ...w(0).slice(1).reverse()]) + 'Z');
    for (const [i, , kl] of TREND) pole.querySelector('.tr-p .' + kl).setAttribute('d', linia(w(i)));
    pole.querySelector('.th').setAttribute('d', linia(stan.slice(9).map((v, i) => [i / 13 * 100, v])));
    pole.querySelectorAll('.tr-p i').forEach(e => { e.style.top = f(y(stan[e.dataset.n])) + '%'; });
    pole.querySelectorAll('.tr-t [data-n]').forEach(e => { e.textContent = proc(Math.round(stan[e.dataset.n])); });
  }
  function jedz(cel) {
    cancelAnimationFrame(klatka); if (!stan || spokoj.matches) { stan = cel; return maluj(); }
    const od = stan; let start = 0;
    const krok = t => { start ||= t; const x = Math.min(1, (t - start) / 300), e = 1 - (1 - x) ** 3; stan = od.map((v, i) => v + (cel[i] - v) * e); maluj(); if (x < 1) klatka = requestAnimationFrame(krok); };
    klatka = requestAnimationFrame(krok);
  }
  const ustep = () => HI > 160 ? 100 : 50;
  const siatka = () => { const T = []; for (let v = ustep(); v < HI - 2; v += ustep()) T.push(v); return T; };
  const wykres = () => `<div class="tr-w" aria-hidden="true"><div class="tr-h">${siatka().map(v => `<span class="num" style="top:${f(y(v))}%">${proc(v)}</span>`).join('')}<span class="zero num" style="top:${f(y(0))}%">0%</span><svg viewBox="0 0 100 100" preserveAspectRatio="none">${siatka().map(v => `<path class="siat" d="M0 ${f(y(v))}H100"/>`).join('')}<path class="oz" d="M0 ${f(y(0))}H100"/><path class="th"/></svg></div>
    <div class="tr-p"><b>dziś</b><svg viewBox="0 0 100 100" preserveAspectRatio="none">${siatka().map(v => `<path class="siat" d="M0 ${f(y(v))}H100"/>`).join('')}${KOL.map(x => `<path class="siat" d="M${f(x)} 0V100"/>`).join('')}<path class="tp"/><path class="oz" d="M0 ${f(y(0))}H100M0 6V100"/>${[...TREND].reverse().map(([, , k]) => `<path class="${k}"/>`).join('')}</svg>${OKR.flatMap((_, k) => [...TREND].reverse().map(([i, , kl]) => `<i class="${kl}" data-n="${k * 3 + i}" style="left:${f(KOL[k])}%"></i>`)).join('')}</div></div>`;
  const tabela = () => `<table class="tr-t num"><thead><tr><th scope="col"><span aria-hidden="true">ostatni kwartał</span><span class="sr">trend</span></th>${OKR.map(([, n, r]) => `<th scope="col">${n}<small>${r}</small></th>`).join('')}</tr></thead><tbody>${TREND.map(([i, n, kl]) => `<tr class="w-${kl}"><th scope="row"><svg viewBox="0 0 18 6" aria-hidden="true"><path class="${kl}" d="M1.5 3H16.5"/></svg>${n}</th>${OKR.map((_, k) => `<td data-n="${k * 3 + i}"></td>`).join('')}</tr>`).join('')}</tbody></table>`;

  /* ---------- sprawdzian ---------- */
  // kreska na środku: cena w widełkach, wyżej: urosła mocniej niż trend maksymalny, niżej: spadła mocniej niż minimalny
  function paski(s, n) {
    const K = { 2: '', 1: '', 0: '' }, R = { 2: .05, 1: 1.05, 0: 2.05 }; [...s].forEach((c, i) => { if (c in K) K[c] += `M${(i + .12).toFixed(2)} ${R[c]}h.76v.9h-.76z`; });
    return `<svg class="paski" viewBox="0 0 ${n} 3" preserveAspectRatio="none" aria-hidden="true"><path class="g" d="${K[2]}"/><path d="${K[1]}"/><path class="d" d="${K[0]}"/></svg>`;
  }
  const ileRazy = (s, c) => [...s].filter(x => x === c).length;
  function wynikTestu(s) {
    const [a, w, n] = ['1', '2', '0'].map(c => ileRazy(s, c));
    return `<b>${a} z ${a + w + n}</b> w widełkach${w ? `, ${w} wyżej` : ''}${n ? `, ${n} niżej` : ''}`;
  }
  // gdy mniej niż dwie trzecie prognoz się sprawdziło, mówię to wprost
  function uwaga(s, co) {
    const [a, w, n] = ['1', '2', '0'].map(c => ileRazy(s, c)); if (a >= (a + w + n) * .65) return '';
    return `<p class="tr-u">${w > 2 * n ? `Na ${co} ceny tych kart często rosły szybciej, niż pokazywał trend maksymalny.` : n > 2 * w ? `Na ${co} ceny tych kart często spadały mocniej, niż pokazywał trend minimalny.` : `Na ${co} prognoza dla tych kart często się myliła, więc traktuj ją ostrożnie.`}</p>`;
  }
  function test(g) {
    // oba paski zaczynają się w tym samym tygodniu; kwartał kończy się wcześniej, bo na jego wynik trzeba dłużej czekać
    const od = Math.max(0, g.tm.length - MAX_KRESEK), M = g.tm.slice(od), K = g.tk.slice(od), n = M.length, pocz = new Date(Date.parse(D.od) + od * 7 * DOBA);
    return `<div><p><span>Miesiąc</span> ${wynikTestu(M)}</p>${paski(M, n)}</div><div><p><span>Kwartał</span> ${wynikTestu(K)}</p>${paski(K, n)}</div><p class="tr-d" aria-hidden="true"><span>${pocz.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })}</span><span>${dataZ(D.t, { month: 'long', year: 'numeric' })}</span></p>
      <p class="tr-e"><span><i class="g"></i>wyżej niż maksymalny</span><span><i></i>w widełkach</span><span><i class="d"></i>niżej niż minimalny</span></p>${uwaga(M, 'miesiąc')}${uwaga(K, 'kwartał')}`;
  }
  const tablica = () => `<dl class="tr-l">${[['m', 'na miesiąc'], ['k', 'na kwartał']].map(([o, n]) => { const [t, s, , kiedy] = D.l[o]; return `<div><dt>${n}</dt><dd class="num">${s ? `${t} z ${s}` : '–'}</dd><dd>${s ? 'się sprawdziło' : kiedy ? `pierwszy wynik po ${dzienM(kiedy)}` : 'jeszcze bez wyniku'}</dd></div>`; }).join('')}</dl>`;

  /* ---------- całość ---------- */
  const TYT = '<h3>Co dalej z cenami?</h3>';
  function szkielet() {
    if (!D) return blad ? `${TYT}<p>Nie udało się pobrać trendów. Sprawdź internet.</p><button type="button" data-rzs="tr-znowu">Spróbuj ponownie</button>` : `${TYT}<p class="mut">Wczytuję trendy…</p>`;
    const G = grupy(), n = G.length - 1;
    return `${TYT}<p>Trzy trendy dla typowej karty. Przesuń suwak i wybierz, z których lat jest karta.</p>
      <div class="tr"><div class="tr-a"><div class="tr-s os"><input type="range" data-tr min="0" max="${n}" step="1" aria-label="Z których lat jest karta"><div class="lata num" aria-hidden="true">${G.map((g, i) => `<span style="--x:${(i / n).toFixed(4)}">${rok(daty(g)[0])}</span>`).join('')}</div></div>
        <div class="tr-g"><div class="tr-f"></div><div class="tr-n"></div></div>${wykres()}${tabela()}
        <p class="mut mal">Między trendem minimalnym a maksymalnym ma się kończyć 8 na 10 prognoz. Liczę karty, które w USA kosztują co najmniej 10 dolarów. Cena pojedynczej karty waha się dużo mocniej.</p><p class="tr-ra"></p></div>
      <div class="tr-b"><h4>Czy to się sprawdza?</h4><p>Ta sama metoda na cenach z przeszłości, tydzień po tygodniu. Każda kreska to jedna prognoza.</p><div class="tr-x"></div>
        
        <h4>Prognozy z tej strony</h4><p>Od ${dataZ(D.l.od || D.t, { day: 'numeric', month: 'long', year: 'numeric' })} co tydzień zapisuję prognozy i po terminie sprawdzam, czy cena zmieściła się w widełkach. Licznik obejmuje karty ze wszystkich lat.</p>${tablica()}</div></div>`;
  }
  function ustaw(odRazu) {
    const g = grupy()[nr()], s = pole.querySelector('[data-tr]'), r = g.r; s.value = nr();
    s.setAttribute('aria-valuetext', `${nazwa(g)}. Za rok: trend optymalny ${slownie(r[1])}, minimalny ${slownie(r[0])}, maksymalny ${slownie(r[2])}`);
    pole.querySelector('.tr-ra').innerHTML = `<button type="button" data-rd="wejdz" data-v="${daty(g).map(rok).join('-')}">Silne karty z tych lat w Radarze</button>`;
    pole.querySelector('.tr-n').innerHTML = opis(g); pole.querySelector('.tr-x').innerHTML = test(g); pole.querySelector('.zero').classList.toggle('dn', (g.h?.[0] ?? 0) > 0);
    // przy szybkim przesuwaniu obrazy wczytuję dopiero, gdy palec się zatrzyma
    clearTimeout(zegar); const obrazy = () => { const e = pole?.querySelector('.tr-f'); if (e) e.innerHTML = wachlarz(grupy()[nr()]); }; odRazu ? obrazy() : zegar = setTimeout(obrazy, 160);
    if (odRazu) { stan = liczby(g); cancelAnimationFrame(klatka); maluj(); } else jedz(liczby(g));
  }
  gdzie.addEventListener('input', e => { if (e.target.dataset?.tr === undefined || !D) return; wyb = grupy()[+e.target.value].id; A.ls.set('lataT', wyb); ustaw(); });

  // el: miejsce na tę część ekranu
  function rysuj(el) {
    const h = szkielet(); pole = el;
    if (el._h !== h) { const a = el.contains(document.activeElement) && document.activeElement.dataset; el._h = h; el.innerHTML = h; if (D) ustaw(true); if (a && a.tr !== undefined) el.querySelector('[data-tr]')?.focus({ preventScroll: true }); }
    else if (D) { el.querySelector('.tr-n').innerHTML = opis(grupy()[nr()]); }
    if (!sprawdzone) { sprawdzone = true; wczytaj(); }
  }
  function klik(v) { if (v === 'znowu') { blad = false; rysuj(pole); wczytaj(); } }
  // dla strony karty: dane, gdy już są, a pobieranie przy pierwszym pytaniu; i wybór lat, zanim ktoś tu wejdzie
  const dane = () => { if (!D && !trwa && !blad) { sprawdzone = true; wczytaj(); } return D; };
  function wybierz(id) { wyb = id; A.ls.set('lataT', id); if (D && pole?.querySelector('[data-tr]')) ustaw(true); }
  return { rysuj, klik, dane, wybierz };
}
