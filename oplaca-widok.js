// Okno „Booster czy pojedyncze karty?”. Rachunek jest w oplaca.js, tutaj tylko wybór i pokazanie wyniku.
import * as O from './oplaca.js';

const KOLEJ = ['C', 'U', 'R', 'P', 'DR', 'SR', 'IR', 'CC', 'UR', 'SUR', 'ACE', 'MAR', 'SIR', 'FR', 'HR'];
const DOLICZ = [0, 1, 2, 3], MAKS = 20;
const okr = n => n < 20 ? Math.round(n) : n < 1000 ? Math.round(n / 10) * 10 : n < 1e4 ? Math.round(n / 50) * 50 : Math.round(n / 1000) * 1000;

// A: dane i funkcje z app.js
export function utworz(A) {
  const { $, esc, zl, ile, ls } = A, kwota = n => okr(n).toLocaleString('pl-PL') + ' zł', zlk = n => Number.isInteger(n) ? n.toLocaleString('pl-PL') + ' zł' : zl(n);
  const kart = n => ile(n, 'karta', 'karty', 'kart'), boost = n => ile(n, 'booster', 'boostery', 'boosterów');
  const ust = () => ({ dolicz: 1, ...ls.get('oplaca') });
  const wlasne = {}; // ceny wpisane ręcznie, tylko do zamknięcia strony
  let w = null; // {z: numer zestawu, typ, szt, cel}

  // Numer zestawu głównego, dla którego znam szanse, albo -1 (podzestaw z tych samych boosterów prowadzi do głównego)
  const glowny = zi => { const p = zi >= 0 && A.kup1(zi); return p && O.SZANSE[p.id] ? A.slo().zestawy.findIndex(z => z.id === p.id) : -1; };
  const maSens = zi => glowny(zi) >= 0;
  function karty(zi) {
    const Z = A.slo().zestawy, id = Z[zi].id, L = A.kartyZ(zi).map(i => ({ i, r: O.skrot(A.kat()[i][4]), n: A.kat()[i][4] }));
    if (id === '30th') for (const i of A.kartyZ(Z.findIndex(z => z.id === '30th-c'))) L.push({ i, r: 'CC', n: 'Classic Collection' });
    return L;
  }
  const podst = (zi, k) => k.r !== 'CC' && parseInt(A.kat()[k.i][1], 10) <= A.slo().zestawy[zi].t;
  const brak = zi => { const M = A.mam(); return karty(zi).filter(k => !M.has(A.klucz(k.i))); };
  const sztuk = t => O.W_PRODUKCIE[t];

  function produkty(id) {
    const T = A.typy(id).filter(t => sztuk(t) && !(t === 'blister' && A.typy(id).includes('booster')));
    return T.length ? T : ['booster', ...(A.bezBoxu(id) ? [] : ['box'])];
  }
  const cenaP = (id, t) => wlasne[id + t] ?? A.od(id, t);

  function otworz(zi, typ) {
    let z = glowny(zi ?? -1);
    if (z < 0) { const { z: M } = A.moje(), L = lista(); z = L.find(i => M.get(i) && A.typy(A.slo().zestawy[i].id).length) ?? L[0]; }
    if (z === undefined) return;
    w = { z, szt: 1, cel: 'caly' }; ustawTyp(typ);
    A.cenyList(); rysuj();
    if (!$('opl').open) $('opl').showModal(); $('opl').scrollTop = 0;
  }
  function ustawTyp(typ) { const P = produkty(A.slo().zestawy[w.z].id); w.typ = P.includes(typ) ? typ : ['box', 'bundle', 'etb'].find(t => P.includes(t) && cenaP(A.slo().zestawy[w.z].id, t)) || P[0]; w.szt = 1; }
  const lista = () => A.slo().zestawy.map((z, i) => i).filter(i => O.SZANSE[A.slo().zestawy[i].id]).sort((a, b) => A.slo().zestawy[b].d.localeCompare(A.slo().zestawy[a].d));

  function rysuj() {
    if (!w || !A.slo()) return;
    const Z = A.slo().zestawy, z = Z[w.z], B = brak(w.z), ma = karty(w.z).length - B.length, P = produkty(z.id), c = cenaP(z.id, w.typ), baza = B.filter(k => podst(w.z, k)).length, wybor = baza && baza < B.length;
    const akt = document.activeElement, kl = akt?.closest?.('#opl-b') ? akt.id || Object.entries(akt.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`)[0] : '';
    $('opl-b').innerHTML = `<label class="opl-z">Zestaw<select id="opl-z">${lista().map(i => `<option value="${i}"${i === w.z ? ' selected' : ''}>${esc(Z[i].n)}</option>`).join('')}</select></label>`
      + (B.length ? `<p class="opl-o">${ma ? `Masz ${ma} z ${kart(ma + B.length)}. Liczę tylko te, których Ci brakuje.` : 'Nie masz jeszcze kart z tego zestawu, więc liczę wszystkie.'}</p>`
        + (wybor ? `<div class="seg caly" role="group" aria-label="Co zbierasz">${[['caly', `Cały zestaw (${B.length})`], ['baza', `Do numeru ${z.t} (${baza})`]].map(([v, l]) => `<button type="button" data-cel="${v}" aria-pressed="${w.cel === v}">${l}</button>`).join('')}</div>` : '')
        + `<div class="gtyp" role="group" aria-label="Co otwierasz">${P.map(t => { const x = cenaP(z.id, t), n = sztuk(t); return `<button type="button" data-ot="${t}" aria-pressed="${t === w.typ}">${A.TYPY[t][0]}<b class="num">${x ? zl(x) : 'Wpisz cenę'}</b><small>${boost(n)}</small></button>`; }).join('')}</div>`
        + `<div class="opl-i"><div class="krok" role="group" aria-label="Ile sztuk"><button type="button" data-kr="-1" aria-label="Mniej"${w.szt < 2 ? ' disabled' : ''}>−</button><output id="opl-n" class="num">${w.szt} szt.</output><button type="button" data-kr="1" aria-label="Więcej"${w.szt >= MAKS ? ' disabled' : ''}>+</button></div><label>Cena: ${A.TYPY[w.typ][0]}, zł<input id="opl-c" inputmode="decimal" autocomplete="off" value="${c ? String(c).replace('.', ',') : ''}" placeholder="np. 23"></label></div>`
        + '<div id="opl-w" aria-live="polite"></div>' : '<p class="hint">Masz każdą kartę z tego zestawu. Kolejne boostery dadzą tylko powtórki.</p>');
    if (B.length) wynik();
    if (kl) $('opl-b').querySelector(kl.startsWith('[') ? kl : '#' + kl)?.focus({ preventScroll: true });
  }

  const karty100 = (n, op, kl = '') => `<div class="mk ${kl}" role="img" aria-label="${esc(op)}">${Array.from({ length: kl ? n[1] : 100 }, (_, i) => `<i${i < (kl ? n[0] : n) ? ' class="t"' : ''}></i>`).join('')}</div>`;
  const nowych = n => { const x = n < 1 ? Math.round(n * 10) / 10 : Math.round(n); return Number.isInteger(x) ? ile(x, 'nowa', 'nowe', 'nowych') : x.toLocaleString('pl-PL') + ' nowej'; };

  function wynik() {
    const o = $('opl-w'), z = A.slo().zestawy[w.z], S = O.SZANSE[z.id], cena = cenaP(z.id, w.typ), U = ust(), n = sztuk(w.typ) * w.szt, K = A.kurs();
    if (!(cena > 0)) { o.innerHTML = '<p class="hint">Wpisz cenę, a policzę, co się bardziej opłaca.</p>'; return; }
    if (!K || !A.cenyZ()) { o.innerHTML = `<p class="hint">${navigator.onLine === false ? 'Do rachunku potrzebuję cen kart z internetu. Połącz się i otwórz to okno jeszcze raz.' : 'Wczytuję ceny kart…'}</p>`; return; }
    const M = O.miejsca(z.id, karty(w.z)), q = O.pudla(M), W = brak(w.z).filter(k => w.cel !== 'baza' || podst(w.z, k)), X = W.filter(k => !q.has(k.i));
    let bezCeny = 0; const B = W.filter(k => q.has(k.i)).map(k => { const e = A.cenaE(A.karta(k.i)); if (!e) bezCeny++; return { ...k, zl: (e || 0) * K + U.dolicz }; });
    if (!B.length) { o.innerHTML = '<p class="hint">Brakujących kart nie da się trafić w boosterach z tego zestawu albo nikt nie policzył szans na nie.</p>'; return; }
    const koszt = cena * w.szt, los = O.otwieraj(M, B, n, Math.max(200, Math.min(1000, Math.round(5e4 / n)))), osobno = O.srodek(los.zl), sto = O.naSto(los.zl, koszt), raz = koszt / Math.max(osobno, 1);
    const wer = osobno < koszt * .95 ? 'Pojedynczo zwykle wyjdzie taniej' : osobno > koszt * 1.05 ? 'Boostery zwykle wyjdą taniej' : 'Zwykle wychodzi podobnie', mx = Math.max(koszt, osobno);
    const slup = (t, v, tx, kl) => `<div class="opl-s"><span>${t}</span><b class="num">${tx}</b><i class="${kl}" style="width:${Math.max(1.5, v / mx * 100).toFixed(1)}%"></i></div>`;
    const nb = boost(n), prod = w.typ === 'booster' ? nb : `${A.TYPY[w.typ][0]}${w.szt > 1 ? ', ' + w.szt + ' szt.' : ''}`;
    // rzadkości
    const G = new Map; for (const b of B) G.has(b.r) ? G.get(b.r).push(b) : G.set(b.r, [b]);
    const wiersze = [...G].sort((a, b) => KOLEJ.indexOf(a[0]) - KOLEJ.indexOf(b[0])).map(([, L]) => { const e = O.nowe(q, L, n).k, s = 1 - L.reduce((p, b) => p * q.get(b.i) ** n, 1); return `<li><span>${esc(L[0].n)}</span><span class="num">${e >= .95 ? `${Math.round(e)} z ${L.length}` : `szansa ${s < .01 ? 'poniżej 1' : Math.round(s * 100)}%`}</span>${e >= .95 ? `<i style="width:${(e / L.length * 100).toFixed(1)}%"></i>` : ''}</li>`; }).join('');
    // kolejne boostery
    const wB = O.KART(z.id), nowaW = k => O.nowe(q, B, k).k - O.nowe(q, B, k - 1).k; let prog = 1; while (prog < 400 && nowaW(prog) >= wB / 2) prog++;
    const kol = [1, 10, 36, 72].map(k => { const v = nowaW(k); return `<li><span class="num">${k}. booster</span>${karty100([Math.round(v), wB], `${nowych(v)} z ${wB} kart`, 'rzad')}<span class="num">${nowych(v)}</span></li>`; }).join('');
    // cały zestaw
    const cB = cena / sztuk(w.typ), pl = O.plan(q, B, cB), dk = O.doKonca(q, B), co = w.cel === 'baza' ? `kart do numeru ${z.t}` : 'zestawu';
    o.innerHTML = `<h3 class="opl-h">${wer}</h3><p>${esc(prod)}: ${zlk(Math.round(koszt * 100) / 100)}. Nowe karty, które zwykle z tego wypadną, kupisz osobno za około ${kwota(osobno)}${raz >= 1.3 ? `, czyli ${raz >= 10 ? Math.round(raz) : raz.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} razy taniej` : ''}.</p>`
      + `<div class="opl-p">${slup(esc(prod), koszt, zlk(Math.round(koszt * 100) / 100), 'b')}${slup('Te same nowe karty osobno', osobno, 'około ' + kwota(osobno), 'k')}</div>`
      + karty100(sto, `${sto} na 100`) + `<p>${sto ? `<b class="num">${ile(sto, 'raz', 'razy', 'razy')} na 100</b> boostery wyjdą taniej${sto < 50 ? ', bo trafi się droga karta' : ''}.` : `<b>Ani razu.</b> W żadnym z ${los.zl.length.toLocaleString('pl-PL')} losowań boostery nie wyszły taniej.`}</p>`
      + `<div class="opl-d"><span id="opl-dl">Ile doliczyć do każdej osobnej karty za dostawę i szukanie?</span><div class="seg" role="group" aria-labelledby="opl-dl">${DOLICZ.map(d => `<button type="button" data-dol="${d}" aria-pressed="${d === U.dolicz}">${d} zł</button>`).join('')}</div></div>`
      + `<h3>Co zwykle wypadnie</h3><p>Z ${ile(n * wB, 'karty', 'kart', 'kart')} średnio ${nowych(los.nowe)}, ${Math.round(los.powtorki) ? ile(Math.round(los.powtorki), 'powtórka', 'powtórki', 'powtórek') : 'bez powtórek'}.</p><ul class="opl-r">${wiersze}</ul>`
      + `<h3>Kiedy przestać otwierać</h3><p>${prog > 1 ? `Od ${prog}. boostera` : 'Już w pierwszym boosterze'} ponad połowa kart to powtórki.</p><ol class="opl-k" aria-label="Nowe karty w kolejnych boosterach">${kol}</ol><p class="mut mal">Powtórki możesz oddać za brakujące karty w zakładce Wymiana, za darmo.</p>`
      + `<h3>Ile kosztuje reszta ${co}</h3><dl class="opl-c"><div><dt>Tylko pojedyncze karty</dt><dd class="num">około ${kwota(pl.same)}</dd></div>${pl.n ? `<div><dt>${boost(pl.n)}, potem pojedyncze</dt><dd class="num">około ${kwota(pl.mieszane)}</dd></div>` : ''}<div><dt>Tylko boostery, średnio ${okr(dk).toLocaleString('pl-PL')} szt.</dt><dd class="num">około ${kwota(dk * cB)}</dd></div></dl>`
      + `<p>${pl.n ? `Najtaniej: otwórz ${boost(pl.n)}, a resztę kup osobno.` : `Booster za ${zl(cB)} kosztuje więcej niż karty, które średnio z niego wypadają. Otwieraj dla zabawy, a zestaw kończ pojedynczymi kartami.`}${X.length ? ` Bez ${ile(X.length, 'karty', 'kart', 'kart')} ${esc([...new Set(X.map(k => k.n))].join(', '))}, bo nikt nie policzył szans na nie.` : ''}</p>`
      + `<div class="sk-acts opl-a"><button type="button" data-oak="braki">Pokaż brakujące karty</button><button type="button" data-oak="ceny">Ceny w sklepach</button></div>`
      + `<details class="skad"><summary>Skąd te liczby?</summary><p>Producent nie podaje szans trafienia. Biorę zliczenia z ${S.n % 100 ? '' : 'ponad '}${S.n.toLocaleString('pl-PL')} boosterów tego zestawu, które policzył serwis ${esc(S.kto)}.${S.n < 3000 ? ' To mała próba, więc przy najrzadszych kartach wynik jest niepewny.' : ' Przy najrzadszych kartach to dalej przybliżenie.'}</p><p>Zakładam, że karty tej samej rzadkości trafiają się równie często. Potem losuję otwarcie ${los.zl.length.toLocaleString('pl-PL')} razy. „Zwykle” to środkowy wynik: połowa losowań wyszła lepiej, połowa gorzej.</p><p>Ceny kart: Cardmarket z ${A.dzien(A.cenyZ())}, najzwyklejsza wersja.${bezCeny ? ` Dla ${ile(bezCeny, 'karty', 'kart', 'kart')} nie znam ceny i liczę tylko dopłatę.` : ''} Ceny boosterów: najtańszy polski sklep z listy, bez dostawy. Powtórek nie liczę jako pieniędzy, a w ETB nie liczę koszulek i dodatków.</p></details>`;
  }

  let czeka = 0;
  $('opl-x').addEventListener('click', () => $('opl').close());
  $('opl-b').addEventListener('click', e => {
    const d = e.target.closest('button')?.dataset; if (!d) return; const id = A.slo().zestawy[w.z].id;
    if (d.cel) { w.cel = d.cel; rysuj(); } else if (d.ot) { w.typ = d.ot; w.szt = 1; rysuj(); if (!cenaP(id, w.typ)) $('opl-c').focus(); }
    else if (d.kr) { w.szt = Math.max(1, Math.min(MAKS, w.szt + +d.kr)); rysuj(); }
    else if (d.dol) { ls.set('oplaca', { ...ust(), dolicz: +d.dol }); rysuj(); }
    else if (d.oak === 'braki') { $('opl').close(); A.pokazBraki(w.z); } else if (d.oak === 'ceny') A.otworzKup({ zestaw: w.z, typ: w.typ, skad: 'oplaca' });
  });
  $('opl-b').addEventListener('change', e => { if (e.target.id === 'opl-z') { w = { ...w, z: +e.target.value, cel: 'caly' }; ustawTyp(cenaP(A.slo().zestawy[w.z].id, w.typ) ? w.typ : ''); rysuj(); } });
  $('opl-b').addEventListener('input', e => {
    if (e.target.id !== 'opl-c') return; const n = A.lb(e.target.value), k = A.slo().zestawy[w.z].id + w.typ; if (Number.isNaN(n)) return;
    if (n) wlasne[k] = n; else delete wlasne[k];
    const c = cenaP(A.slo().zestawy[w.z].id, w.typ); $('opl-b').querySelector(`[data-ot="${w.typ}"] b`).textContent = c ? zl(c) : 'Wpisz cenę'; clearTimeout(czeka); czeka = setTimeout(wynik, 250);
  });
  // wejście do okna: guzik pod nagłówkiem zestawu
  const guzik = (zi, kl = '') => maSens(zi) ? `<button type="button" class="opl-g ${kl}" data-opl="${zi}">Booster czy pojedyncze karty?</button>` : '';
  return { otworz, rysuj: () => { if ($('opl').open) document.activeElement?.id === 'opl-c' ? wynik() : rysuj(); }, maSens, guzik };
}
