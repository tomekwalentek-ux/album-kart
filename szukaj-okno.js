// Okienko podpowiedzi pod polem szukania. Reguły szukania są w szukaj.js.
import * as S from './szukaj.js';

// zakładki, w których pole szuka w całym katalogu; w pozostałych filtruje to, co na ekranie
const CALY = ['start', 'katalog', 'statystyki', 'rzadkosci', 'sklep', 'wymiana'];
const OPIS = { album: 'Szukaj w albumie', radar: 'Np. charizard do 200 zł, rosnące', zyczenia: 'Szukaj na liście życzeń', pokedex: 'Szukaj Pokémona', gosc: 'Szukaj w tym katalogu', oferta: 'Szukaj w tej ofercie' };
const PRZYKLADY = ['pikachu 25', 'charizard ex 151', '4/102', 'tg11'];
const LUPA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>', ZEGAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/></svg>';

// A: dane i funkcje z app.js
export function utworz(A) {
  const { $, esc, ile, ls } = A, Q = $('q'), P = $('pod');
  let akt = -1, tp = 0, tl = 0;
  const calyKatalog = () => CALY.includes(A.tab()) || A.tab() === 'zyczenia' && !A.saZyczenia(), ostatnie = () => ls.get('szukane') || [];
  const zapamietaj = q => { q = q.trim(); if (q.length > 1) ls.set('szukane', [q, ...ostatnie().filter(x => S.norm(x) !== S.norm(q))].slice(0, 8)); };
  // pierwszeństwo przy tej samej trafności: zestawy, które zbieram, potem najnowsze; zestawy z restauracji na końcu
  function waga(q = Q.value) {
    const { z } = A.moje(), Z = A.slo().zestawy, m = Z.map((s, i) => (z.has(i) ? 1 : 0) + (+s.d.replace(/-/g, '') || 0) / 1e8 - (A.dodatkowa(s.serie) ? .6 : 0));
    
    // przy samym numerze z dwóch równie dobrych kart ważniejsza jest rzadsza: 4/102 to najpierw Charizard
    const zNr = /\d/.test(q);
    return { karta: i => m[A.kat()[i][0]] + (zNr ? A.rzad(A.kat()[i][4]) * .002 : 0), zestaw: i => m[i] };
  }
  function podkresl(nazwa, T) {
    const W = T.flatMap(t => t.w === undefined ? [] : t.alt || [t.w]);
    return esc(nazwa).replace(/&#\d+;|[\p{L}\p{N}]+/gu, x => { if (x[0] === '&') return x; const n = S.norm(x), w = W.filter(w => n.startsWith(w)).sort((a, b) => b.length - a.length)[0]; return w && n.length === x.length ? `<mark>${x.slice(0, w.length)}</mark>${x.slice(w.length)}` : x; });
  }
  const chip = (q, tresc, ikona = '') => `<button type="button" data-psq="${esc(q)}">${ikona}${tresc}</button>`;
  function karta(i, T, M) {
    const k = A.karta(i), n = M.get(k.karta), c = A.cenaK(k);
    return `<button type="button" class="spw" role="option" id="ps-${i}" data-i="${i}" aria-selected="false"><span class="chip" style="--c:${A.kolor(k)}">${esc(k.nr)}${A.obraz(k)}</span><span><b>${podkresl(k.nazwa, T)}</b><small>${esc(k.numer)}, ${esc(k.zestaw)}</small></span><span class="spw-k">${n ? `<small class="spm">masz${n > 1 ? ' ' + n : ''}</small>` : ''}${c ? `<small class="num">${c}</small>` : ''}</span></button>`;
  }
  const wZest = z => { const s = A.slo().zestawy[z.i]; return `<button type="button" class="spw" role="option" id="ps-z${z.i}" data-z="${z.i}" aria-selected="false"><span class="skr">${esc(A.skrot(s))}</span><span><b>${esc(s.n)}</b><small>Zestaw, ${ile(z.n, 'karta', 'karty', 'kart')}, ${s.d.slice(0, 4)}</small></span><span></span></button>`; };

  // Kilka najtrafniejszych kart. Przy samej nazwie najwyżej dwie z jednego zestawu, żeby nie pokazać sześciu prawie takich samych.
  function najlepsze(r, ile) {
    const W = r.wyn.slice(0, 400).filter((_, n) => r.pkt[n] >= r.pkt[0] * .72), z = new Map(), a = [], b = [], roz = r.T.every(t => t.w !== undefined && !/\d/.test(t.w));
    for (const i of W) { const s = A.kat()[i][0], n = z.get(s) || 0; z.set(s, n + 1); (roz && n > 1 ? b : a).push(i); if (a.length >= ile) break; }
    return [...a, ...b].slice(0, ile);
  }
  function tresc() {
    const q = Q.value.trim();
    if (!q) {
      const o = ostatnie();
      return `<div class="spg"><b>${o.length ? 'Ostatnio szukane' : 'Na przykład'}</b>${o.length ? '<button type="button" class="link" data-ps="czysc">Wyczyść</button>' : ''}</div><div class="spch">${(o.length ? o : PRZYKLADY).map(x => chip(x, esc(x), o.length ? ZEGAR : LUPA)).join('')}</div><p class="spp">Wpisz nazwę, numer albo zestaw, w dowolnej kolejności.</p>`;
    }
    if (!A.kat()) return '<p class="spp">Wczytuję katalog…</p>';
    const w = waga(), r = S.szukaj(q, { waga: w.karta }), M = A.mam(), n = r.wyn.length;
    if (!n) return `<p class="spp"><b>Nie znam takiej karty.</b> Sprawdź numer w dolnym rogu karty, np. 025/165.</p><div class="spch"><button type="button" data-scan>Zeskanuj kartę</button><button type="button" data-ps="poza">Dodaj spoza katalogu</button></div>`;
    const Z = q.length > 1 ? S.zestawy(q, w.zestaw).filter(z => z.p >= 1.5) : [], naPocz = Z.length && (r.pkt[0] < 8 || Z[0].p >= 3);
    const dok = S.dokoncz(q, 3), wz = n > 8 && !naPocz ? S.wZestawach(r.wyn, A.kat(), 4, w.zestaw) : [], pop = r.poprawka || q;
    const ch = dok.map(x => chip(A.kat()[x.i][2], esc(A.kat()[x.i][2]), LUPA)).concat(wz.map(x => { const s = A.slo().zestawy[x.z]; return chip(`${pop} ${s.n}`, `w ${esc(s.n)} <span class="num">${x.n}</span>`); }));
    const zs = Z.slice(0, naPocz ? 3 : 1).map(wZest).join(''), ka = najlepsze(r, naPocz ? 4 : 6).map(i => karta(i, r.T, M)).join('');
    return (r.poprawka ? `<p class="spp">Pokazuję wyniki dla <b>${esc(r.poprawka)}</b></p>` : '') + (r.bez ? `<p class="spp">Nie ma karty „${esc(q)}”. Najbliższe bez „${esc(r.bez)}”:</p>` : '')
      + (ch.length ? `<div class="spch">${ch.join('')}</div>` : '') + `<div role="listbox" aria-label="Podpowiedzi">${naPocz ? zs + ka : ka + zs}</div>`
      + (n > 6 || naPocz ? `<button type="button" class="spall" data-ps="wszystkie">Pokaż wszystkie: ${ile(n, 'karta', 'karty', 'kart')}</button>` : '');
  }
  function miejsce() {
    if (P.hidden) return;
    const v = window.visualViewport, dol = v ? v.height + v.offsetTop : innerHeight, d = document.querySelector('.dock'), dr = d && getComputedStyle(d).position === 'fixed' ? d.getBoundingClientRect().top : innerHeight;
    P.style.maxHeight = Math.max(180, Math.min(dol, dr) - P.getBoundingClientRect().top - 8) + 'px';
  }
  function pokaz() {
    if (!calyKatalog() || document.activeElement !== Q) return zamknij();
    P.innerHTML = tresc(); P.scrollTop = 0; P.hidden = false; akt = -1; Q.setAttribute('aria-expanded', 'true'); Q.removeAttribute('aria-activedescendant'); miejsce();
  }
  function zamknij() { clearTimeout(tp); if (P.hidden) return; P.hidden = true; akt = -1; Q.setAttribute('aria-expanded', 'false'); Q.removeAttribute('aria-activedescendant'); }
  // po chwili od wpisania; w tym czasie ktoś mógł już przejść gdzie indziej, więc sama lista nigdy nie zmienia zakładki
  function lista() { if (calyKatalog() && A.tab() !== 'katalog') return; A.odNowa(); A.rysuj(); }
  function wszystkie() { zapamietaj(Q.value); Q.blur(); zamknij(); clearTimeout(tl); if (A.tab() === 'katalog') lista(); else { A.odNowa(); A.idz('katalog'); } scrollTo(0, 0); }
  function wpisz(q) { Q.value = q; Q.focus(); pokaz(); if (A.tab() === 'katalog') { clearTimeout(tl); lista(); } }
  function zaznacz(o) {
    const L = [...P.querySelectorAll('button')]; if (!L.length) return;
    L[akt]?.setAttribute('aria-selected', 'false'); akt = (akt + o + L.length + (akt < 0 && o < 0 ? 1 : 0)) % L.length;
    const e = L[akt]; e.id ||= 'ps-n' + akt; e.setAttribute('aria-selected', 'true'); e.scrollIntoView({ block: 'nearest' }); Q.setAttribute('aria-activedescendant', e.id);
  }

  Q.addEventListener('focus', () => {
    if (!calyKatalog()) return;
    // na telefonie pole wędruje pod samą górę, żeby nad klawiaturą zmieściło się więcej podpowiedzi
    const g = document.querySelector('.bar').getBoundingClientRect().top; if (innerWidth < 900 && g > 4) scrollBy({ top: g, behavior: 'instant' });
    pokaz(); setTimeout(miejsce, 350);
  });
  Q.addEventListener('input', () => {
    clearTimeout(tp); clearTimeout(tl); tp = setTimeout(pokaz, Q.value.trim() ? 90 : 0);
    if (A.tab() === 'katalog' || !calyKatalog()) tl = setTimeout(lista, calyKatalog() ? 260 : 140);
  });
  Q.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !P.hidden) { e.preventDefault(); return zamknij(); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && calyKatalog()) { e.preventDefault(); if (P.hidden) pokaz(); return zaznacz(e.key === 'ArrowDown' ? 1 : -1); }
    if (e.key !== 'Enter') return;
    const b = !P.hidden && P.querySelector('[aria-selected=true]');
    if (b) { e.preventDefault(); return b.click(); }
    if (calyKatalog() && Q.value.trim()) return wszystkie();
    Q.blur(); zamknij();
  });
  // dotknięcie podpowiedzi nie zabiera kursora z pola, więc klawiatura zostaje na ekranie
  P.addEventListener('mousedown', e => e.preventDefault());
  P.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('psq' in d) { e.stopPropagation(); return wpisz(d.psq); }
    if (d.ps) { e.stopPropagation(); if (d.ps === 'wszystkie') return wszystkie(); if (d.ps === 'czysc') { ls.set('szukane', []); return pokaz(); } Q.blur(); zamknij(); return $('k-custom').click(); }
    if ('i' in d) zapamietaj(Q.value); Q.blur(); zamknij();
  });
  document.addEventListener('pointerdown', e => { if (!P.hidden && !e.target.closest('.find')) zamknij(); });
  Q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== Q && !P.contains(document.activeElement)) zamknij(); }, 150));
  window.visualViewport?.addEventListener('resize', miejsce);
  addEventListener('resize', miejsce);

  return {
    wpisz, waga, zamknij,
    zakladka() { const o = !calyKatalog() && OPIS[A.tab()] || 'Nazwa, numer albo zestaw'; if (Q.placeholder !== o) Q.placeholder = o; if (!calyKatalog()) zamknij(); },
    // pod polem na stronie katalogu, gdy nic jeszcze nie wpisano
    hasla() { const o = ostatnie(); return `<div class="spch pod-k"><span>${o.length ? 'Ostatnio' : 'Na przykład'}</span>${(o.length ? o.slice(0, 5) : PRZYKLADY).map(x => chip(x, esc(x))).join('')}</div>`; },
    opis(r, q) { return (r.poprawka ? `, pokazuję wyniki dla <b>${esc(r.poprawka)}</b>` : '') + (r.bez ? `. Nie ma karty „${esc(q)}”, to najbliższe bez „${esc(r.bez)}”` : ''); }
  };
}
