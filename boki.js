// Panele po bokach strony na szerokim ekranie. Lewy: zestawy, między którymi się przechodzi. Prawy: karty, które warto zdobyć, albo lista życzeń.
// Same prawdziwe karty i ceny, bez rysunków produktów. Dwa panele mieszczą się od 1765 pikseli, jeden (prawy) od 1515; te same progi są w styl.css.
const DWA = matchMedia('(min-width:1765px)'), JEDEN = matchMedia('(min-width:1515px)');
const W = 250, WIDOKI = ['start', 'album', 'katalog', 'sklep', 'zyczenia'], OBCE = ['gosc', 'oferta'];
export const LIMIT = 300; // zł: droższych kart nie podpowiadamy komuś, kto już zbiera zestaw
const serca = h => h.replace(/aria-pressed="\w+" aria-label="[^"]*"/g, ''); // panel różni się tylko sercem, więc nie trzeba go rysować od nowa

// A: dane i funkcje z app.js
export function utworz(A) {
  const { esc, zl, ile } = A, Z = () => A.slo().zestawy, nowszy = (a, b) => Z()[b].d.localeCompare(Z()[a].d);
  const wlaczone = () => document.documentElement.dataset.boki !== 'nie' && !OBCE.includes(A.tab());
  const szeroko = () => JEDEN.matches && wlaczone();
  const krotko = n => n.replace("McDonald's Collection", "McDonald's");

  /* ---------- lewy: zestawy ---------- */
  function lewy(f) {
    const { z: M } = A.moje(), ilZ = A.ilZ(), al = A.tab() === 'album' && M.size > 0, ma = M.size > 1;
    if (!al && !ma && A.tab() !== 'katalog') return ''; // na starcie są już najnowsze zestawy
    let I = al ? [...A.serieAlbumu(f)] : ma ? [...M.keys()] : Z().map((x, i) => i).filter(i => A.kup1(i)?.nazwa === Z()[i].n).sort(nowszy).slice(0, 12); // bez promocyjnych i energii
    if (al || ma) I.sort((a, b) => (M.get(b) || 0) - (M.get(a) || 0) || nowszy(a, b));
    if (f >= 0 && !I.includes(f)) I = [f, ...I];
    const w = (a, akt, n, l, p) => `<li><button type="button" ${a}${akt ? ' aria-current="true"' : ''}><span>${esc(n)}</span><b class="num">${l}</b>${p === null ? '' : `<i><u style="width:${p}%"></u></i>`}</button></li>`;
    return `<h2>${al || ma ? 'Twoje zestawy' : 'Najnowsze zestawy'}</h2><ul class="bk-z">${al ? w('data-se=""', f < 0, 'Wszystkie', '', null) : ''}${I.map(i => { const n = M.get(i) || 0; return w(al ? `data-se="${i}"` : `data-z="${i}"`, i === f, krotko(Z()[i].n), n ? `${n}/${ilZ[i]}` : ile(ilZ[i], 'karta', 'karty', 'kart'), n ? (n / ilZ[i] * 100).toFixed(1) : null); }).join('')}</ul>`
      + (A.tab() === 'katalog' && f < 0 ? '' : '<button type="button" class="bk-w" data-zest="">Wszystkie zestawy</button>');
  }

  /* ---------- prawy: karty do zdobycia ---------- */
  const wiersz = i => { const k = A.karta(i), c = A.cenaK(k), z = A.maZycz(k.karta); return `<li><button type="button" class="bk-k" data-i="${i}"><span class="chip" style="--c:${A.kolor(k)}">${esc(k.nr)}${A.obraz(k)}</span><span><b>${esc(k.nazwa)}</b><small>${esc(k.numer)}</small>${c ? `<strong class="num">${c}</strong>` : ''}</span></button><button type="button" class="serce" data-h="${i}" aria-pressed="${z}" aria-label="${z ? 'Usuń z życzeń' : 'Dodaj do życzeń'}: ${esc(k.nazwa)}">${A.SERCE}</button></li>`; };
  const C = i => A.cenaL(A.karta(i)) || 0; // kolejność z jednej listy cen, żeby karta nie skakała, gdy dojdzie jej dokładna cena; bez tej listy nic nie podpowiadamy
  function prawy(f, n) {
    const { M, z: Ma } = A.moje(), brak = i => !M.has(A.klucz(i)), ilZ = A.ilZ();
    if (f >= 0 && !A.kartyZ(f).some(C)) f = -1; // zestaw bez cen
    const zy = f < 0 && A.tab() !== 'zyczenia' ? A.zycz().map(x => A.poKluczu().get(x.karta)).filter(i => i !== undefined && brak(i)) : [];
    if (zy.length > 2) return `<h2>Lista życzeń</h2><ul class="bk-l">${zy.slice(0, n).map(wiersz).join('')}</ul><button type="button" class="bk-w" data-tab="zyczenia">Cała lista (${zy.length})</button>`;
    if (f < 0) {
      const moje = [...Ma.keys()].filter(i => Ma.get(i) < ilZ[i] && !A.dodatkowa(Z()[i].serie) && A.kartyZ(i).some(C)).sort((a, b) => Ma.get(b) - Ma.get(a));
      f = moje[0] ?? Z().map((x, i) => i).filter(i => !A.dodatkowa(Z()[i].serie)).sort(nowszy).find(i => A.kartyZ(i).some(C)); if (f === undefined) return '';
    }
    const K = A.kartyZ(f), B = K.filter(brak), zbiera = B.length < K.length, tansze = B.filter(i => C(i) && A.naZl(C(i)) <= LIMIT), zas = zbiera && tansze.length > 2 && Math.max(...tansze.map(i => A.naZl(C(i)))) >= 10;
    const L = (zas ? tansze : B.filter(C)).sort((a, b) => C(b) - C(a)).slice(0, n), p = A.kup1(f), o = p && A.od(p.id, 'booster');
    return `<h2>${!B.length ? 'Komplet' : zas ? 'Następne do zdobycia' : zbiera ? 'Najcenniejsze, których nie masz' : 'Najcenniejsze w zestawie'}</h2><p class="bk-o">${esc(Z()[f].n)}${zas ? `, karty do ${LIMIT} zł` : ''}</p>`
      + (L.length ? `<ul class="bk-l">${L.map(wiersz).join('')}</ul>` : '<p>Masz każdą kartę z tego zestawu.</p>')
      + (p && B.length ? `<button type="button" class="bk-w" data-kupz="${f}" data-typ="booster" data-skad="bok">${o ? `Booster od ${zl(o)}` : 'Ceny boosterów'}</button>${A.opl(f)}` : '');
  }

  /* ---------- ustawienie na stronie ---------- */
  function wpisz(e, h) {
    if (e._h === h) return;
    if (e._h && serca(e._h) === serca(h)) { const t = document.createElement('template'); t.innerHTML = h; const N = t.content.querySelectorAll('.serce'); e.querySelectorAll('.serce').forEach((b, i) => { for (const a of ['aria-pressed', 'aria-label']) b.setAttribute(a, N[i].getAttribute(a)); }); e._h = h; return; }
    const y = e.querySelector('ul')?.scrollTop || 0, d = e.contains(document.activeElement) && Object.entries(document.activeElement.dataset)[0];
    const t = document.createElement('template'); t.innerHTML = h; for (const b of t.content.querySelectorAll('.bk-k')) { const st = e.querySelector(`.bk-k[data-i="${b.dataset.i}"] .chip`); if (st) b.querySelector('.chip').replaceWith(st); } // wczytany obraz zostaje
    e._h = h; e.replaceChildren(t.content); const u = e.querySelector('ul'); if (!u) return; u.scrollTop = y;
    const b = u.querySelector('[aria-current]'); if (b) { const g = b.offsetTop - u.offsetTop; if (g < u.scrollTop) u.scrollTop = g - 8; else if (g + b.offsetHeight > u.scrollTop + u.clientHeight) u.scrollTop = g + b.offsetHeight - u.clientHeight + 8; }
    if (d) e.querySelector(`[data-${d[0]}="${CSS.escape(d[1])}"]`)?.focus({ preventScroll: true });
  }
  function odswiez() {
    document.body.classList.toggle('bezb', OBCE.includes(A.tab()));
    const jest = szeroko() && A.kat(), dwa = DWA.matches, tu = WIDOKI.includes(A.tab()), f = jest ? A.zestaw() : -1;
    if (jest) A.cenyList();
    const bar = document.querySelector('.bar').offsetHeight, wys = innerHeight - bar - 32, H = { lewa: jest && dwa && tu && !['sklep', 'zyczenia'].includes(A.tab()) ? lewy(f) : '', prawa: jest && (tu || !dwa) ? prawy(tu ? f : -1, Math.max(2, Math.min(6, Math.floor((wys - 215) / 74)))) : '' };
    document.body.classList.toggle('boklewy', !!H.lewa);
    const okl = [...document.querySelectorAll('.kiesz,.gab')].find(e => e.offsetHeight), gora = Math.round((okl ? okl.getBoundingClientRect().bottom : document.querySelector('main').getBoundingClientRect().top) + scrollY + 16), r = document.querySelector('.bar .wrap,.wrap').getBoundingClientRect();
    for (const s of ['lewa', 'prawa']) {
      let p = document.querySelector('.pas-b.' + s); if (!H[s]) { p?.remove(); continue; }
      if (!p) { p = document.createElement('div'); p.className = 'pas-b ' + s; p.innerHTML = `<aside class="bk" aria-label="${s === 'lewa' ? 'Zestawy' : 'Karty do zdobycia'}"></aside>`; document.body.append(p); }
      p.style.cssText = `top:${gora}px;width:${W}px;left:${Math.round(s === 'lewa' ? r.left - W - 8 : r.right + 8)}px`; p.firstChild.style.cssText = `top:${bar + 16}px;max-height:${wys}px`; wpisz(p.firstChild, H[s]);
    }
  }
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(odswiez, 120); });
  return { odswiez, szeroko };
}
