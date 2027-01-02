// Wymiana kart na ekranie: moja oferta, porównanie z drugą osobą, propozycje i zapis wymiany w albumie.
// Reguły są w wymiana.js, połączenie z serwerem dopasowań w wymiana-siec.js.
import * as W from './wymiana.js';
import * as Siec from './wymiana-siec.js';
import { odkoduj as odkodujKatalog } from './katalog.js';

const TYP = ['normal', 'holo', 'reverse', 'inny'];

// A: dane i funkcje z app.js
export function utworz(A) {
  const { $, esc, zl, ile, dzien, dzis, ls, toast } = A, STANY = Object.keys(A.STAN), JEZY = Object.keys(A.JEZ);
  const kart = n => ile(n, 'karta', 'karty', 'kart'), karte = n => ile(n, 'kartę', 'karty', 'kart');
  const zlk = n => Number.isInteger(n) ? n.toLocaleString('pl-PL') + ' zł' : zl(n);
  const ust = () => ({ imie: ls.get('wys')?.imie || '', kontakt: '', gdzie: '', doplata: true, zestawy: {}, ...ls.get('wymiana') });
  const ustaw = x => ls.set('wymiana', { ...ust(), ...x });

  /* ---------- moja oferta ---------- */
  const ranga = r => (r.firma ? 100 : 0) + 20 - STANY.indexOf(r.stan) + (r.jezyk === 'EN' ? .5 : 0);
  const oddaje = () => { const m = W.doOddania(A.album(), ranga); return A.album().filter(r => m.has(r.id) && A.nrK(r.karta) !== undefined).map(r => ({ r, czemu: m.get(r.id) })); };
  const zRekordu = r => { const t = TYP.indexOf(String(r.wariant).split('/')[0]); return { ...A.naLink(A.nrK(r.karta)), rodz: !r.wariant || A.doSpr(r) ? 4 : t < 0 ? 3 : t, stan: STANY.indexOf(r.stan) + 1, jez: JEZY.indexOf(r.jezyk) + 1, n: 1, cena: r.status !== 'kolekcja' ? r.cenaW || 0 : 0 }; };
  // zestawy, do których przyjmę brakujące karty: domyślnie te, w których mam już co najmniej 3 karty
  function zbierane() {
    const { z } = A.moje(), Z = A.slo().zestawy, U = ust().zestawy, m = new Map(Z.map((s, i) => [s.id, i]));
    return [...new Set([...z.keys(), ...Object.keys(U).filter(id => U[id]).map(id => m.get(id)).filter(i => i !== undefined)])]
      .map(i => ({ i, id: Z[i].id, n: Z[i].n, ma: z.get(i) || 0, brak: A.kartyZ(i).length - (z.get(i) || 0), tak: U[Z[i].id] ?? ((z.get(i) || 0) >= 3 && !A.dodatkowa(Z[i].serie)) }))
      .sort((a, b) => b.tak - a.tak || b.ma - a.ma || b.i - a.i);
  }
  // Karty z umówionych wymian: moich nie obiecuję drugi raz, a tych, które do mnie idą, już nie szukam.
  function umowione() {
    const P = (S.dane?.prop || []).filter(p => p.stan === 'zgoda' && !zapisane().find(x => x.kod === 'n' + p.nr)?.zapis).map(zS);
    return { ida: new Set(P.flatMap(p => egzemplarze(p.b)).filter(Boolean).map(r => r.id)), przyjda: P.flatMap(p => p.a.map(e => A.klucz(e.i))) };
  }
  function mojeOgloszenie(anonim) {
    const U = ust(), Z = zbierane().filter(x => x.tak && x.brak), M = new Map(A.mam()), g = new Map(), um = umowione();
    for (const k of um.przyjda) M.set(k, 1);
    for (const { r } of oddaje()) if (!um.ida.has(r.id)) { const x = zRekordu(r), k = [W.znak(x), x.rodz, x.stan, x.jez, x.cena].join('|'); g.has(k) ? g.get(k).n++ : g.set(k, x); }
    return {
      imie: anonim ? '' : U.imie, kontakt: anonim ? '' : U.kontakt, gdzie: anonim ? '' : U.gdzie, doplata: U.doplata, oddaje: [...g.values()],
      zyczenia: A.zycz().filter(z => A.nrK(z.karta) !== undefined && !M.has(z.karta)).map(z => A.naLink(A.nrK(z.karta))),
      zestawy: Z.map(x => x.id), mam: Z.flatMap(x => A.kartyZ(x.i).filter(i => M.has(A.klucz(i))).map(A.naLink))
    };
  }
  const szukamIle = o => o.zyczenia.length + zbierane().filter(x => x.tak).reduce((s, x) => s + x.brak, 0);
  const strona = () => location.origin + location.pathname;
  const mojLink = async () => strona() + '#w=' + await W.zakodujOgloszenie(mojeOgloszenie());
  const nazwaI = i => { const k = A.karta(i); return `${k.nazwa} ${k.numer}`; };
  const wylicz = (L, n) => L.slice(0, n).join(', ') + (L.length > n ? ` i ${ile(L.length - n, 'jeszcze jedną', 'inne', 'innych')}` : '');
  // gotowy tekst na grupę albo do ogłoszenia
  function tekstOgloszenia(link) {
    const o = mojeOgloszenie(), D = o.oddaje.map(x => ({ i: A.zLinkuI(x), n: x.n })).sort((a, b) => (wart(b.i) || 0) - (wart(a.i) || 0)), Z = zbierane().filter(x => x.tak && x.brak), zy = o.zyczenia.map(A.zLinkuI).map(nazwaI);
    return ['Wymienię karty Pokémon.', D.length && 'Oddam: ' + wylicz(D.map(x => nazwaI(x.i) + (x.n > 1 ? ` (${x.n} szt.)` : '')), 12) + '.',
      zy.length && 'Szukam: ' + wylicz(zy, 10) + '.', Z.length && `Brakuje mi kart z zestawów: ${Z.slice(0, 6).map(x => `${x.n} (${x.brak})`).join(', ')}.`, o.gdzie && o.gdzie + '.', o.kontakt && 'Kontakt: ' + o.kontakt, 'Cała lista ze zdjęciami. Od razu widać, co możemy wymienić:\n' + link].filter(Boolean).join('\n');
  }

  /* ---------- karta na liście ---------- */
  function wart(i, x = {}) {
    const k = A.karta(i), v = x.rodz < 3 && k.warianty.find(v => v[0].split('/')[0] === TYP[x.rodz]) || k.warianty.find(v => v[1]) || k.warianty[0];
    return A.wartosc({ karta: k.karta, wariant: v?.[0], cm: v?.[1] || 0, stan: STANY[x.stan - 1] || 'NM' })?.zl ?? null;
  }
  const rzecz = (x, r) => { const i = A.zLinkuI(x); return i === undefined ? null : { x, i, z: W.znak(x), w: r ? A.wartosc(r)?.zl ?? null : wart(i, x), id: r?.id }; };
  const sumaW = L => L.reduce((s, e) => s + (e.w || 0), 0);
  function kafel(e, at, on, tag) {
    const k = A.karta(e.i), x = e.x, o = [k.nr, STANY[x.stan - 1], x.jez > 1 && JEZY[x.jez - 1], x.n > 1 && x.n + ' szt.'].filter(Boolean).join(' ');
    return `<button type="button" class="pocket wk" ${at}${on == null ? '' : ` aria-pressed="${on}"`} aria-label="${esc(nazwaI(e.i))}"><span class="pic">${A.mini(k)}${A.obraz(k)}${x.rodz < 3 ? A.znakR(TYP[x.rodz], true) : ''}</span><span class="op"><b>${esc(k.nazwa)}</b><span><small>${esc(o)}</small>${e.w ? `<small class="cena num">${zl(e.w)}</small>` : ''}</span></span>${tag ? `<span class="tag">${tag}</span>` : ''}</button>`;
  }
  const ceny = L => A.odswiezCeny([...new Set(L.map(e => e.i))].filter(i => A.karta(i).sid).slice(0, 300).map(A.klucz));

  /* ---------- strona „Wymiana” ---------- */
  let ruszone = new Set(), qr = '';
  const znacznik = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/></svg>';
  function naStart() {
    if (!A.kat()) return '';
    const n = oddaje().length, p = S.dane?.prop?.filter(x => !x.moja && x.stan === 'czeka').length || 0;
    return `<button type="button" data-tab="wymiana"${p ? ` aria-label="Wymiana, ${ile(p, 'nowa propozycja', 'nowe propozycje', 'nowych propozycji')}"` : ''}>${znacznik}<b>Wymiana</b>${p ? `<i class="znak">${p}</i>` : ''}<small>${p ? `<b class="wazne">${ile(p, 'nowa propozycja', 'nowe propozycje', 'nowych propozycji')}</b>` : n ? `${kart(n)} do oddania za te, których nie masz` : 'Oddaj podwójne za te, których nie masz'}</small></button>`;
  }
  function rysuj() {
    const o = $('wymiana');
    if (!A.kat()) { o.innerHTML = '<p>Wczytuję katalog…</p>'; return; }
    if (o.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'file') return;
    if (!A.album().length) {
      o.innerHTML = `<div class="h"><h2>Wymiana kart</h2>${A.wroc}</div><p class="wlead">Oddaj podwójne karty za te, których nie masz. Za darmo, bez konta i bez prowizji.</p><div class="note"><h2>Najpierw dodaj karty</h2><p>Zeskanuj je telefonem. Podwójne karty i braki w zestawach wyliczę sam.</p><div class="sk-acts"><button type="button" class="hot" data-scan>Skanuj pierwszą kartę</button></div></div>${odInnych()}`;
      return;
    }
    const U = ust(), M = new Map(oddaje().map(x => [x.r.id, x])), L = A.album().filter(r => A.nrK(r.karta) !== undefined && r.status !== 'sprzedana' && (M.has(r.id) || ruszone.has(r.id))).map(r => ({ r, e: rzecz(zRekordu(r), r), on: M.has(r.id), czemu: M.get(r.id)?.czemu })).sort((a, b) => (b.e.w || 0) - (a.e.w || 0));
    const Z = zbierane(), og = mojeOgloszenie(), um = umowione().ida, n = M.size, s = sumaW(L.filter(x => x.on).map(x => x.e)), sz = szukamIle(og), x0 = [...o.querySelectorAll('.reel,.chips')].map(e => e.scrollLeft);
    o.innerHTML = `<div class="h"><h2>Wymiana kart</h2>${A.wroc}</div><p class="wlead">Oddaj podwójne karty za te, których nie masz. Za darmo, bez konta i bez prowizji.</p>`
      + siecHtml()
      + `<div class="h"><h2>Oddaję${n ? ` <span class="num">${n}</span>` : ''}</h2><button type="button" class="wiec" data-wy="album">Zaznacz w albumie</button></div>`
      + (L.length ? `<p class="mut wpod">${s ? `Razem ${zl(s)}. ` : ''}Podwójne karty dodaję sam, a Tobie zostawiam lepszą sztukę. Dotknij karty, którą wolisz zatrzymać.</p><div class="reel">${L.map(x => kafel(x.e, `data-wy="oddam" data-id="${esc(x.r.id)}"`, x.on, um.has(x.r.id) ? 'umówiona' : x.czemu === 'sprzedaz' ? x.r.cenaW ? 'za ' + zlk(x.r.cenaW) : 'na sprzedaż' : '')).join('')}</div>`
        : '<div class="note"><p>Nie masz podwójnych kart. Zaznacz w albumie te, z którymi możesz się rozstać.</p><button type="button" class="main" data-wy="album">Zaznacz karty</button></div>')
      + `<div class="h"><h2>Przyjmę${sz ? ` <span class="num">${sz.toLocaleString('pl-PL')}</span>` : ''}</h2></div><p class="mut wpod">Brakujące karty z zaznaczonych zestawów${og.zyczenia.length ? ` i ${karte(og.zyczenia.length)} z listy życzeń` : ' i wszystko z listy życzeń'}.</p>`
      + `<div class="chips wzes">${Z.filter(x => x.brak).map(x => `<button type="button" data-wy="zestaw" data-id="${esc(x.id)}" aria-pressed="${x.tak}">${esc(x.n)} <span class="num">${x.brak}</span></button>`).join('')}</div>`
      + `<label class="wdod"><span>Dodaj inny zestaw</span><select data-wyz="zestaw"><option value="">Wybierz</option>${A.slo().zestawy.map((x, i) => [x, i]).filter(([x]) => !Z.some(y => y.id === x.id)).sort((a, b) => b[0].d.localeCompare(a[0].d)).map(([x]) => `<option value="${esc(x.id)}">${esc(x.n)}</option>`).join('')}</select></label>`
      + `<label class="tak"><input type="checkbox" data-wyz="doplata"${U.doplata ? ' checked' : ''}><span>Zgadzam się na dopłatę<small>Gdy karty nie są równo warte, ustalicie kwotę między sobą.</small></span></label>`
      + `<div class="h"><h2>Pokaż innym</h2></div><p class="mut wpod">Wyślij link znajomym albo wklej ogłoszenie na grupę. Kto go otworzy, od razu zobaczy, co możecie wymienić.</p>`
      + `<div class="wpola"><label>Podpis<input data-wyz="imie" maxlength="30" autocomplete="nickname" value="${esc(U.imie)}" placeholder="np. imię albo nick"></label><label>Jak się z Tobą skontaktować<input data-wyz="kontakt" maxlength="80" value="${esc(U.kontakt)}" placeholder="nieobowiązkowo"></label><label>Gdzie i jak<input data-wyz="gdzie" maxlength="60" value="${esc(U.gdzie)}" placeholder="np. Wrocław albo paczkomat"></label></div>`
      + `<p class="mut wpod">To, co tu wpiszesz, zobaczy każdy, kto dostanie link.</p>`
      + `<div class="sk-acts"><button type="button" class="hot" data-wy="wyslij"${n || sz ? '' : ' disabled'}>Wyślij link</button><button type="button" class="main" data-wy="tekst">Skopiuj ogłoszenie</button><button type="button" data-wy="qr">Kod QR</button><button type="button" data-wy="podglad">Podgląd</button></div>`
      + odInnych() + wymianyHtml();
    o.querySelectorAll('.reel,.chips').forEach((e, i) => e.scrollLeft = x0[i] || 0);
    if (L.length && !rysuj.ceny) { rysuj.ceny = 1; ceny(L.map(x => x.e)); }
  }
  // Oferty i katalogi, które ktoś mi przysłał: liczę, z kim mogę się wymienić
  let pasuja = new Map(), pasPod = '';
  const przyslane = () => [...(ls.get('wymianaOd') || []).map(x => ({ ...x, t: 'w' })), ...(ls.get('znajomi') || []).map(x => ({ ...x, t: 'k' }))];
  async function policzPrzyslane() {
    const L = przyslane(), pod = L.map(x => x.kod).join() + '|' + A.album().map(r => r.id + (r.oddam ?? '')).join() + A.zycz().length + JSON.stringify(ust().zestawy);
    if (!L.length || pod === pasPod) return;
    pasPod = pod;
    const ja = mojeOgloszenie(), m = new Map();
    for (const x of L) try { const of = x.t === 'w' ? await W.odkoduj(x.kod) : zKatalogu(await odkodujKatalog(x.kod)), d = W.dopasuj(ja, of); m.set(x.kod, [new Set(d.dlaMnie.map(W.znak)).size, new Set(d.odeMnie.map(W.znak)).size]); } catch { }
    pasuja = m;
    if (A.tab() === 'wymiana') rysuj();
  }
  function odInnych() {
    policzPrzyslane();
    const L = przyslane().map(x => ({ ...x, p: pasuja.get(x.kod) || [0, 0] })).sort((a, b) => Math.min(...b.p) - Math.min(...a.p) || b.p[0] + b.p[1] - a.p[0] - a.p[1]);
    return `<div class="h"><h2>Oferty od innych</h2></div>` + (L.length ? `<ul class="zl">${L.slice(0, 12).map(x => `<li><button type="button" class="zest" data-wy="od" data-t="${x.t}" data-kod="${esc(x.kod)}"><span class="skr">${esc((x.imie || '?').slice(0, 2).toUpperCase())}</span><span><b>${esc(x.imie || 'Bez podpisu')}</b><small>${x.p[0] || x.p[1] ? `Dostaniesz do ${x.p[0]}, oddasz do ${x.p[1]}` : 'Na razie nic nie pasuje'}</small></span><span></span></button></li>`).join('')}</ul>` : '')
      + `<form class="wklej" data-wyf="wklej"><label>Masz link od kogoś? Wklej go tutaj<input name="u" inputmode="url" autocomplete="off" placeholder="link do oferty albo katalogu"></label><button type="submit" class="main">Porównaj</button></form>`;
  }

  /* ---------- porównanie z drugą osobą ---------- */
  // ed = otwarta oferta: L.a to karty drugiej osoby, L.b moje; wa i wb to numery wybranych
  let ed = null, pr = null, widok = '';
  function zKatalogu(d) { const n = new Map(); for (const k of d.karty) n.set(k.z, (n.get(k.z) || 0) + 1);
    return { typ: 1, imie: d.imie, kontakt: '', gdzie: '', data: d.data, doplata: true, oddaje: [...d.sprzedaz.map(s => ({ z: s.z, nr: s.nr, rodz: s.typ === 9 ? 4 : s.typ, stan: s.stan, jez: s.jezyk, n: 1, cena: s.cena })), ...d.karty.filter(k => k.n > 1 && !d.sprzedaz.some(s => W.znak(s) === W.znak(k))).map(k => ({ z: k.z, nr: k.nr, rodz: 4, stan: 0, jez: 0, n: k.n - 1, cena: 0 }))], zyczenia: d.zyczenia, zestawy: [...n].filter(x => x[1] > 2).map(x => x[0]), mam: d.karty }; }
  function brakujace(of) {
    const f = W.przyjmie(of), Z = A.slo().zestawy, I = new Set(of.zyczenia.map(A.zLinkuI).filter(i => i !== undefined));
    for (const id of of.zestawy) { const z = Z.findIndex(x => x.id === id); if (z >= 0) for (const i of A.kartyZ(z)) if (f(A.naLink(i))) I.add(i); }
    return [...I].map(i => rzecz({ ...A.naLink(i), rodz: 4, stan: 0, jez: 0, n: 1 }));
  }
  const jedna = L => { const b = new Set; return L.filter(e => !b.has(e.z) && b.add(e.z)); }, waz = (a, b) => (b.w || 0) - (a.w || 0);
  const wyceN = L => { for (const e of L) { const r = e.id && A.album().find(r => r.id === e.id); e.w = r ? A.wartosc(r)?.zl ?? null : wart(e.i, e.x); } };
  // Sam dobieram równą wymianę, dopóki nikt nie ruszył kart ręką. Karty bez ceny zostawiam do decyzji.
  function dobierz() {
    wyceN([...ed.a, ...ed.b]);
    if (ed.reka || ed.moj) return;
    ed.a.sort((p, q) => q.chce - p.chce || p.ma - q.ma || waz(p, q)); ed.b.sort((p, q) => !!p.zapas - !!q.zapas || waz(p, q));
    if (ed.gosc) return;
    const pa = jedna(ed.a.filter(e => e.chce && e.w)), pb = jedna(ed.b.filter(e => !e.zapas && e.w)), [x, y] = W.rowno(pa, pb);
    ed.wa = new Set([...x].map(n => ed.a.indexOf(pa[n]))); ed.wb = new Set([...y].map(n => ed.b.indexOf(pb[n])));
  }
  function otworz(of, dod) {
    const ja = mojeOgloszenie(), chceJa = W.przyjmie(ja), chceOn = W.przyjmie(of), M = A.mam(), gosc = !A.album().length || dod.moj;
    const zy = new Set(ja.zyczenia.map(W.znak));
    const a = of.oddaje.map(x => rzecz(x)).filter(Boolean).map(e => ({ ...e, chce: chceJa(e.x), ma: M.has(A.klucz(e.i)), waga: zy.has(e.z) ? 2 : 1 }));
    let b;
    if (gosc) b = brakujace(of);
    else {
      const D = oddaje(), Dz = new Set(D.map(x => x.r.id));
      b = jedna([...D.map(x => rzecz(zRekordu(x.r), x.r)).filter(e => e && chceOn(e.x)).sort(waz), ...A.album().filter(r => r.status === 'kolekcja' && !Dz.has(r.id) && A.nrK(r.karta) !== undefined).map(r => rzecz(zRekordu(r), r)).filter(e => e && chceOn(e.x)).sort(waz).map(e => ({ ...e, zapas: true }))]);
    }
    ed = { of, a, b, gosc, wa: new Set, wb: new Set, wszA: false, wszB: false, ileA: 60, ileB: 60, dop: 0, ...dod };
    widok = 'ed'; $('q').value = ''; A.pokaz('oferta'); ceny([...a, ...b]);
  }
  async function otworzKod(kod, t, moj) {
    let d; try { d = t === 'k' ? zKatalogu(await odkodujKatalog(kod)) : await W.odkoduj(kod); } catch (e) { return toast(e.message === 'nowszy' ? 'Ta oferta wymaga nowszej wersji strony. Odśwież ją.' : 'Link jest ucięty albo uszkodzony. Poproś o nowy.'); }
    if (d.typ === 2) return pokazPropozycje(d, kod);
    if (!moj && t !== 'k') ls.set('wymianaOd', [{ kod, imie: d.imie, data: d.data }, ...(ls.get('wymianaOd') || []).filter(x => x.kod !== kod && (!d.imie || x.imie !== d.imie))].slice(0, 30));
    otworz(d, { skad: 'link', kod, t, moj });
  }
  const kto = o => esc(o.imie || (ed?.skad === 'siec' ? 'Ktoś' : 'Ta osoba'));
  function sekcja(s, tyt, pusto) {
    const L = ed[s], wyb = ed['w' + s], tk = A.zapytanie($('q').value), glowne = e => ed.gosc || (s === 'a' ? e.chce : !e.zapas), G = L.map((e, n) => ({ e, n })), pok = G.filter(x => (ed['wsz' + s.toUpperCase()] || glowne(x.e) || wyb.has(x.n)) && (!tk.length || A.trafia(x.e.i, tk))), ukr = G.filter(x => !glowne(x.e)).length, il = ed['ile' + s.toUpperCase()];
    return `<div class="h"><h2>${tyt} <span class="num">${ed.moj ? L.length : wyb.size}</span></h2>${ukr && !ed.gosc && L.length > ukr ? `<button type="button" class="wiec" data-wy="wsz" data-s="${s}">${ed['wsz' + s.toUpperCase()] ? 'Tylko pasujące' : s === 'a' ? `Wszystkie (${L.length})` : `Mam jeszcze ${ukr}`}</button>` : ''}</div>`
      + (pok.length ? `<div class="siatka wg">${pok.slice(0, il).map(({ e, n }) => kafel(e, ed.moj ? `data-i="${e.i}"` : `data-wy="wyb" data-s="${s}" data-n="${n}"`, ed.moj ? null : wyb.has(n), e.x.cena ? 'za ' + zlk(e.x.cena) : s === 'a' && e.ma && !ed.gosc ? 'masz' : e.zapas ? 'z albumu' : '')).join('')}</div>${pok.length > il ? `<p class="center"><button type="button" data-wy="dalej" data-s="${s}">Pokaż kolejne</button></p>` : ''}`
        : `<div class="note"><p>${tk.length ? 'Nie ma tu takiej karty.' : pusto}</p>${ukr && !ed['wsz' + s.toUpperCase()] && !tk.length ? `<button type="button" class="main" data-wy="wsz" data-s="${s}">${s === 'a' ? `Pokaż wszystkie jej karty (${ukr})` : `Pokaż ${karte(ukr)} z albumu`}</button>` : ''}</div>`);
  }
  const wybrane = () => ({ a: [...ed.wa].map(n => ed.a[n]), b: [...ed.wb].map(n => ed.b[n]) });
  function pasek() {
    const { a, b } = wybrane(), wa = sumaW(a), wb = sumaW(b), r = wa - wb, m = Math.max(wa, wb), kat = m ? Math.max(-14, Math.min(14, r / m * 22)) : 0, bez = [...a, ...b].filter(e => !e.w).length;
    const op = !a.length && !b.length ? 'Zaznacz karty po obu stronach' : m && Math.abs(r) <= Math.max(1, m * .06) ? 'Prawie równo' : r > 0 ? `Dostajesz więcej o ${zl(r)}` : r < 0 ? `Oddajesz więcej o ${zl(-r)}` : 'Bez cen, oceńcie sami';
    return `<div class="wbar"><svg class="waga" viewBox="0 0 64 44" aria-hidden="true"><path d="M32 6v32M22 40h20"/><g style="transform:rotate(${kat}deg)"><path d="M8 10h48M8 10l-6 14h12zM56 10l-6 14h12z"/></g></svg><p role="status"><b class="num">Oddajesz ${b.length}, dostajesz ${a.length}</b><small class="num">${op}${bez && (a.length || b.length) && m ? `, bez ceny: ${bez}` : ''}</small></p><button type="button" class="hot" data-wy="dialog"${a.length || b.length ? '' : ' disabled'}>Zaproponuj</button></div>`;
  }
  function rysujEd() {
    dobierz();
    const o = $('oferta'), f = ed.of, n1 = ed.a.filter(e => e.chce).length, n2 = ed.b.filter(e => !e.zapas).length, zes = f.zestawy.map(id => A.slo().zestawy.find(z => z.id === id)?.n).filter(Boolean);
    const wst = ed.moj ? '<p class="hint">To podgląd. Tak zobaczy Twoją ofertę ktoś, kto nie ma jeszcze albumu.</p>'
      : ed.gosc ? `<div class="note"><p><b>Zaznacz, co chcesz dostać i co możesz dać.</b> Propozycję wyślesz jako zwykłą wiadomość. Nie potrzebujesz konta.</p><p>Gdy dodasz swoje karty, porównam je za Ciebie.</p>${A.wAplikacji ? '<p><b>Do skanowania otwórz tę stronę w Chrome albo Safari.</b></p>' : ''}<button type="button" class="main" data-scan>Skanuj swoje karty</button></div>`
        : n1 && n2 ? `<p class="wlead">Macie co wymienić. ${ed.reka || ed.wa.size && ed.wb.size ? 'Wybrałem karty tak, żeby obie strony dostały podobną wartość. Dotknij karty, żeby ją dodać albo zdjąć.' : A.pobiera() ? 'Pobieram ceny, żeby dobrać równą wymianę…' : 'Nie znam cen tych kart, więc wybierz je sam.'}</p>`
          : n1 ? `<p class="wlead">${kto(f)} ma ${karte(n1)} dla Ciebie, ale nie masz na liście „Oddaję” nic, czego szuka.</p>` : n2 ? `<p class="wlead">Masz ${karte(n2)}, których szuka ${kto(f)}, ale na liście nie ma nic, czego Ci brakuje.</p>` : '<p class="wlead">Na razie nic tu do siebie nie pasuje. Możesz przejrzeć wszystkie karty i wybrać sam.</p>';
    o.innerHTML = `<div class="h"><h2>${ed.skad === 'siec' ? 'Możliwa wymiana' : f.imie ? `${kto(f)}: wymiana kart` : 'Wymiana kart'}</h2><button type="button" data-wy="wroc">Wróć</button></div>`
      + (ed.skad === 'link' ? `<p class="mut wpod">${[f.gdzie && esc(f.gdzie), f.kontakt && 'Kontakt: ' + esc(f.kontakt), 'Oferta z ' + dzien(f.data), !f.doplata && 'Bez dopłat'].filter(Boolean).join('. ')}.</p>` : '')
      + wst + sekcja('a', ed.moj ? 'Oddaje' : 'Dostaniesz', ed.gosc ? 'Ta osoba nie podała kart do oddania.' : 'Nie ma tu kart, których Ci brakuje.')
      + (ed.moj || ed.gosc ? `<p class="mut wpod wprzed">${zes.length ? `Zbiera: ${esc(wylicz(zes, 6))}. ` : ''}${ed.gosc && !ed.moj ? 'Poniżej są karty, których szuka. Wyszukaj swoje na górze strony.' : ''}</p>` : '')
      + sekcja('b', ed.moj ? 'Szuka' : 'Oddasz', 'Na liście „Oddaję” nie masz nic, czego ta osoba szuka.')
      + (ed.skad === 'siec' ? `<p class="center"><button type="button" class="link" data-wy="ukryj">Nie pokazuj mi tej oferty</button> <button type="button" class="link" data-wy="zglos">Zgłoś nadużycie</button></p>` : ed.moj ? '' : `<p class="center"><button type="button" class="link" data-wy="usunod">Usuń tę ofertę z mojej strony</button></p>`)
      + (ed.moj ? '' : pasek());
  }

  /* ---------- okno: propozycja, włączenie dopasowań, kod QR ---------- */
  function okno(tyt, pod, tresc, stopka) { $('wm-t').textContent = tyt; $('wm-s').textContent = pod; $('wm-b').innerHTML = tresc; $('wm-f').innerHTML = stopka; $('wm-f').hidden = !stopka; if (!$('wmd').open) $('wmd').showModal(); $('wmd').scrollTop = 0; }
  const komunikat = t => { const e = $('wm-e'); if (e) { e.textContent = t; e.hidden = !t; } else if (t) toast(t); };
  const lista = L => L.length ? `<ul class="wlis">${L.map(e => `<li><span>${esc(nazwaI(e.i))}${e.x.rodz < 3 ? ' ' + A.znakR(TYP[e.x.rodz]) : ''}</span><b class="num">${e.w ? zl(e.w) : 'bez ceny'}</b></li>`).join('')}</ul>` : '<p class="mut" style="margin:0">Nic</p>';
  function dialogPropozycji() {
    wyceN([...ed.a, ...ed.b]); const { a, b } = wybrane(), r = Math.round(sumaW(a) - sumaW(b)), U = ust(), si = ed.skad === 'siec', moze = ed.of.doplata && (ed.gosc || U.doplata);
    okno('Twoja propozycja', si ? 'Druga strona dostanie powiadomienie i odpowie, kiedy zechce.' : 'Wyślesz ją jako link w zwykłej wiadomości.',
      `<div class="wdwa"><div><h3>Oddajesz</h3>${lista(b)}</div><div><h3>Dostajesz</h3>${lista(a)}</div></div>`
      + (moze ? `<fieldset class="wdop"><legend>Dopłata</legend><div class="seg caly" role="group">${[['nie', 'Bez dopłaty'], ['ja', 'Ja dopłacam'], ['on', 'Druga strona']].map(([k, n]) => `<button type="button" data-wy="dop" data-n="${k}" aria-pressed="${k === 'nie'}">${n}</button>`).join('')}</div><label class="wide" id="wm-kw" hidden>Kwota w zł<input id="wm-zl" inputmode="decimal" value="${Math.abs(r) || ''}"></label><p class="hint wide">${r ? `Według cen rynkowych ${r > 0 ? 'dostajesz' : 'oddajesz'} więcej o około ${zlk(Math.abs(r))}.` : 'Karty są warte mniej więcej tyle samo.'} Płacicie sobie bezpośrednio, bez naszego udziału.</p></fieldset>` : '<p class="hint">Jedna ze stron nie chce dopłat, więc wymieniacie same karty.</p>')
      + `<label>Jak się z Tobą skontaktować<input id="wm-ko" maxlength="80" value="${esc(U.kontakt)}" placeholder="e-mail, telefon albo nick, np. na Facebooku"></label><p class="hint">${si ? 'Kontakt zobaczy tylko ta osoba i dopiero wtedy, gdy się zgodzi.' : 'Nieobowiązkowo. Zobaczy go każdy, kto dostanie link.'}</p>${si ? '' : `<label>Podpis<input id="wm-im" maxlength="30" value="${esc(U.imie)}" autocomplete="nickname"></label>`}<p class="err" id="wm-e" role="alert" hidden></p>`,
      `<button type="button" class="hot" data-wy="proponuj">Wyślij propozycję</button>${si ? '' : '<button type="button" data-wy="proponujkop">Skopiuj</button>'}`);
    ed.dop = 0; ed.dopK = 'nie';
  }
  async function wyslij(tyt, t, u, kopiuj) {
    if (!kopiuj && navigator.share) try { await navigator.share({ title: tyt, text: t, ...(u ? { url: u } : {}) }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    try { await navigator.clipboard.writeText(t + (u ? '\n' + u : '')); toast('Skopiowane. Wklej to w wiadomości.'); return true; }
    catch { okno('Skopiuj ten tekst', '', `<textarea rows="8" readonly>${esc(t + (u ? '\n' + u : ''))}</textarea>`, ''); $('wm-b').querySelector('textarea').select(); return true; }
  }
  const opisDop = d => d > 0 ? `Dopłacam ${zlk(d)}.` : d < 0 ? `Dopłacasz ${zlk(-d)}.` : '';
  async function proponuj(kopiuj) {
    const { a, b } = wybrane(), kwota = ed.dopK === 'nie' ? 0 : A.lb($('wm-zl').value), kontakt = $('wm-ko').value.replace(/\s+/g, ' ').trim();
    if (ed.dopK !== 'nie' && !(kwota > 0)) return komunikat('Wpisz kwotę dopłaty cyframi, np. 12,50.');
    const doplata = ed.dopK === 'on' ? -kwota : kwota, daje = b.map(e => ({ ...e.x, n: 1, cena: 0 })), biore = a.map(e => ({ ...e.x, n: 1, cena: 0 }));
    if (ed.skad === 'siec') {
      if (kontakt.length < 3) return komunikat('Podaj kontakt, od 3 do 80 znaków. Druga strona zobaczy go dopiero po zgodzie.');
      if (daje.length > 60 || biore.length > 60) return komunikat('W jednej propozycji zmieści się najwyżej 60 kart z każdej strony.');
      const kr = x => [x.z, /^\d+$/.test(x.nr) ? +x.nr : x.nr, x.rodz, x.stan, x.jez];
      try { ustaw({ kontakt }); S.dane = await Siec.pytaj('propozycja', { para: ed.para, daje: daje.map(kr), biore: biore.map(kr), doplata, kontakt }); $('wmd').close(); toast('Propozycja wysłana. Dam znać, gdy ktoś odpowie.'); ed = null; A.idz('wymiana'); }
      catch (e) { komunikat(e.message); }
      return;
    }
    const imie = $('wm-im').value.trim(); ustaw({ imie, kontakt });
    const kod = await W.zakodujPropozycje({ imie, kontakt, dla: ed.of.imie, doplata, daje, biore }), t = [`Proponuję wymianę kart Pokémon.`, b.length && `Dostaniesz: ${wylicz(b.map(e => nazwaI(e.i)), 15)}.`, a.length && `Dostanę: ${wylicz(a.map(e => nazwaI(e.i)), 15)}.`, opisDop(doplata), 'Szczegóły:'].filter(Boolean).join('\n');
    if (!await wyslij('Propozycja wymiany', t, strona() + '#p=' + kod, kopiuj)) return;
    dopisz({ kod, moja: true, imie: ed.of.imie, a: a.length, b: b.length, doplata });
    if ($('wm-ko')) $('wmd').close();
    if (ed.gosc) return; A.idz('wymiana');
  }

  /* ---------- otwarta propozycja ---------- */
  const zapisane = () => ls.get('wymiany') || [];
  const dopisz = x => ls.set('wymiany', [{ data: dzis(), ...x }, ...zapisane().filter(y => y.kod !== x.kod)].slice(0, 40));
  const zmienZ = (kod, x) => ls.set('wymiany', zapisane().map(y => y.kod === kod ? { ...y, ...x } : y));
  function pokazPropozycje(d, kod) {
    const moja = zapisane().some(x => x.kod === kod && x.moja), a = (moja ? d.biore : d.daje).map(x => rzecz(x)).filter(Boolean), b = (moja ? d.daje : d.biore).map(x => rzecz(x)).filter(Boolean);
    pr = { skad: 'link', kod, moja, imie: moja ? d.dla : d.imie, kontakt: moja ? '' : d.kontakt, data: d.data, a, b, doplata: moja ? d.doplata : -d.doplata, stan: 'link' }; widok = 'pr'; A.pokaz('oferta'); ceny([...a, ...b]);
  }
  const zS = p => { const f = L => L.map(x => rzecz({ z: x[0], nr: x[1], rodz: x[2], stan: x[3], jez: x[4], n: 1, cena: 0 })).filter(Boolean); return { skad: 'siec', kod: 'n' + p.nr, nr: p.nr, para: p.para, moja: p.moja, imie: '', kontakt: p.kontakt || '', data: new Date(p.kiedy).toISOString().slice(0, 10), a: f(p.biore), b: f(p.daje), doplata: p.doplata, stan: p.stan, aktualna: p.aktualna }; };
  // Mój egzemplarz, który pasuje do karty z propozycji: najpierw ten sam rodzaj, stan i język, potem przeznaczony do wymiany
  function egzemplarze(L) {
    const D = new Set(oddaje().map(x => x.r.id)), uz = new Set;
    return L.map(e => {
      const k = A.klucz(e.i), r = A.album().filter(r => r.karta === k && r.status !== 'sprzedana' && !uz.has(r.id)).map(r => { const x = zRekordu(r); return [r, (x.rodz === e.x.rodz ? 8 : e.x.rodz === 4 ? 4 : 0) + (x.stan === e.x.stan ? 2 : 0) + (x.jez === e.x.jez ? 2 : 0) + (D.has(r.id) ? 1 : 0)]; }).sort((p, q) => q[1] - p[1])[0]?.[0];
      if (r) uz.add(r.id); return r || null;
    });
  }
  const zdanieDop = d => d > 0 ? `Dopłacasz <b class="num">${zlk(d)}</b>.` : d < 0 ? `Dostajesz jeszcze <b class="num">${zlk(-d)}</b> dopłaty.` : 'Bez dopłaty.';
  function rysujPr() {
    wyceN([...pr.a, ...pr.b]);
    const o = $('oferta'), p = pr, z = zapisane().find(x => x.kod === p.kod), mam = egzemplarze(p.b), brak = A.album().length && !z?.zapis ? p.b.filter((e, n) => !mam[n]) : [], wa = sumaW(p.a), wb = sumaW(p.b), im = esc(p.imie || 'Ktoś');
    const tyt = p.stan === 'zgoda' ? 'Umówiona wymiana' : p.moja ? 'Twoja propozycja' : `${im} proponuje wymianę`, rz = (t, L, s) => `<div class="h"><h2>${t} <span class="num">${L.length}</span></h2>${s ? `<span class="num mut">${zl(s)}</span>` : ''}</div>${L.length ? `<div class="siatka wg">${L.map(e => kafel(e, `data-i="${e.i}"`)).join('')}</div>` : '<p class="mut">Nic.</p>'}`;
    const kontakt = p.kontakt ? `<div class="note wkon"><p>Kontakt</p><strong>${esc(p.kontakt)}</strong><button type="button" data-wy="kopkon">Skopiuj</button></div>` : '';
    const zapis = z?.zapis ? `<div class="note"><p><b>Wymiana jest zapisana w albumie.</b></p><button type="button" data-wy="cofnij">Cofnij zapis</button></div>` : '';
    const doAlb = z?.zapis || !A.db() ? '' : `<button type="button" class="${p.stan === 'zgoda' || p.moja ? 'hot' : 'main'}" data-wy="zapisz">Zapisz wymianę w albumie</button>`;
    const przyc = p.skad === 'link' ? p.moja ? `${doAlb}<button type="button" data-wy="usunpr">Usuń z listy</button>` : z?.zapis ? '' : `<button type="button" class="hot" data-wy="zgoda">Zgadzam się</button><button type="button" data-wy="inaczej">Zaproponuj inaczej</button>${doAlb}`
      : p.stan === 'zgoda' ? `${doAlb}<button type="button" data-wy="zamknij">${z?.zapis ? 'Zamknij' : 'Nie doszło do wymiany'}</button>` : p.stan === 'nie' ? '<button type="button" class="main" data-wy="zamknij">Usuń z listy</button>' : p.moja ? '<button type="button" data-wy="zamknij">Wycofaj propozycję</button>' : `<button type="button" class="hot" data-wy="zgoda"${p.aktualna ? '' : ' disabled'}>Zgadzam się</button><button type="button" data-wy="inaczej">Zaproponuj inaczej</button><button type="button" data-wy="odmow">Odrzuć</button>`;
    const opis = p.skad === 'link' ? p.moja ? 'Gdy karty dotrą, zapisz wymianę w albumie jednym przyciskiem.' : 'Odpowiedz tej osobie w tej samej rozmowie. Gdy karty dotrą, zapisz wymianę w albumie.'
      : p.stan === 'zgoda' ? 'Obie strony się zgodziły. Umówcie się na wysyłkę albo spotkanie. Gdy karty dotrą, zapisz wymianę w albumie.' : p.stan === 'nie' ? 'Druga strona odmówiła.' : !p.aktualna ? 'Ktoś zmienił w międzyczasie swoją listę kart, więc ta propozycja jest nieaktualna.' : p.moja ? 'Czekam na odpowiedź. Kontakt zobaczycie po zgodzie obu stron.' : 'Gdy się zgodzisz, oboje zobaczycie swój kontakt.';
    o.innerHTML = `<div class="h"><h2>${tyt}</h2><button type="button" data-wy="wroc">Wróć</button></div><p class="wlead">${opis}</p>${kontakt}${zapis}`
      + rz('Dostajesz', p.a, wa) + rz('Oddajesz', p.b, wb) + `<p class="wdopz">${zdanieDop(p.doplata)}</p>` + (brak.length ? `<p class="hint">Nie masz już w albumie: ${esc(wylicz(brak.map(e => nazwaI(e.i)), 6))}.</p>` : '')
      + (p.stan === 'zgoda' || p.moja || p.skad === 'link' ? '<p class="mut wpod">Drogie karty wymieniaj osobiście albo wysyłką z numerem. Nie jesteśmy stroną wymiany i jej nie zabezpieczamy.</p>' : '') + `<div class="sk-acts wprz">${przyc}</div>`;
  }
  function wymianyHtml() {
    const L = zapisane();
    return L.length ? `<div class="h"><h2>Twoje wymiany</h2></div><ul class="zl">${L.slice(0, 20).map(x => `<li><button type="button" class="zest" data-wy="moja" data-kod="${esc(x.kod)}"><span class="skr">${esc((x.imie || '?').slice(0, 2).toUpperCase())}</span><span><b>${esc(x.imie || 'Bez podpisu')}: ${x.b} za ${x.a}</b><small>${x.zapis ? 'Zapisana w albumie' : x.moja ? 'Wysłana' : 'Przyjęta'} ${dzien(x.data)}</small></span><span></span></button></li>`).join('')}</ul>` : '';
  }

  /* ---------- zapis wymiany w albumie ---------- */
  async function zapiszWymiane() {
    const p = pr, E = egzemplarze(p.b).filter(Boolean), t = new Date().toISOString(), Z = [], C = [], koszt = E.reduce((s, r) => s + A.koszt(r), 0), znany = E.some(r => r.cena != null) || p.doplata > 0, baza = Math.max(0, koszt + p.doplata), sw = sumaW(p.a);
    const opis = `Wymiana${p.imie ? ' z: ' + p.imie : ''}, ${dzien(dzis())}`;
    // oddane schodzą z albumu po koszcie, więc wymiana nie udaje ani zysku, ani straty; ten koszt przechodzi na karty otrzymane
    for (const r of E) { const { id, ...st } = r; C.push(['zapisz', 'karty', id, st]); Z.push(['zmien', 'karty', id, { status: 'sprzedana', serwis: 'Wymiana', cenaS: Math.round(A.koszt(r) * 100) / 100, kosztyS: null, dataS: dzis(), notatki: [r.notatki, opis].filter(Boolean).join('\n'), zmieniono: t }]); }
    for (const e of p.a) {
      const k = A.karta(e.i), pas = e.x.rodz < 3 && k.warianty.find(v => v[0].split('/')[0] === TYP[e.x.rodz]), v = pas || k.warianty[0] || ['', 0], id = A.db().noweId();
      Z.push(['zapisz', 'karty', id, { ...Object.fromEntries(A.POLA.map(q => [q, ''])), karta: k.karta, zestawId: k.zestawId, rok: k.rok, rzadkosc: k.rzadkosc, typ: k.typ, ilustrator: k.ilustrator, nazwa: k.nazwa, numer: k.numer, zestaw: k.zestaw, wariant: v[0], cm: v[1] || 0, zgad: !pas && k.warianty.length > 1, stan: STANY[e.x.stan - 1] || 'NM', jezyk: JEZY[e.x.jez - 1] || 'EN', status: 'kolekcja', waluta: 'PLN', kurs: null, koszty: null, cenaW: null, cenaS: null, kosztyS: null, wycena: null,
        cena: znany ? Math.round((sw ? baza * (e.w || 0) / sw : baza / p.a.length) * 100) / 100 : null, data: dzis(), zrodlo: 'Wymiana', notatki: opis, dodano: t, zmieniono: t }]);
      C.push(['usun', 'karty', id]);
    }
    if (!Z.length) return toast('Nie ma czego zapisać.');
    try { await A.db().wsad(Z); } catch (e) { return toast(A.opisBledu(e)); }
    dopisz({ moja: p.moja, imie: p.imie || (p.skad === 'siec' ? 'Z dopasowań' : ''), a: p.a.length, b: p.b.length, doplata: p.doplata, data: dzis(), ...zapisane().find(x => x.kod === p.kod), kod: p.kod, zapis: C, ...(p.skad === 'siec' ? { d: { a: p.a.map(e => e.x), b: p.b.map(e => e.x) } } : {}) });
    toast(`Zapisane. Doszło: ${kart(p.a.length)}, ubyło: ${kart(E.length)}.`); rysujO();
  }
  async function cofnij() {
    const z = zapisane().find(x => x.kod === pr.kod); if (!z?.zapis) return;
    try { await A.db().wsad(z.zapis.filter(x => x[0] !== 'usun' || A.album().some(r => r.id === x[2]))); zmienZ(pr.kod, { zapis: null }); toast('Zapis cofnięty. Album wygląda jak przed wymianą.'); rysujO(); } catch (e) { toast(A.opisBledu(e)); }
  }

  /* ---------- anonimowe dopasowania ---------- */
  const S = { dane: null, t: 0, blad: '', trwa: false };
  const podpisO = o => JSON.stringify([o.doplata, o.oddaje, o.zyczenia, o.zestawy, o.mam]);
  async function odswiezS(wymus) {
    if (!Siec.wlaczone() || S.trwa || !A.kat() || !A.gotowy() || !wymus && Date.now() - S.t < 6e4) return;
    S.trwa = true;
    try {
      let d = await Siec.pytaj('stan'); S.dane = d.mam ? d : null;
      const o = mojeOgloszenie(true), pod = podpisO(o);
      if (!d.mam || pod !== ls.get('wymianaPod')) d = await Siec.pytaj('oferta', { kod: await W.zakodujOgloszenie(o) });
      ls.set('wymianaPod', pod); S.dane = d; S.blad = '';
    } catch (e) { S.blad = e.message; }
    S.t = Date.now(); S.trwa = false; A.rysujJesli(['wymiana', 'start']);
  }
  // album się zmienił, więc oferta też; czekam chwilę, żeby seria skanów poszła za jednym razem
  let tz; function zmiana() { if (!Siec.wlaczone()) return; clearTimeout(tz); tz = setTimeout(() => { if (podpisO(mojeOgloszenie(true)) !== ls.get('wymianaPod')) odswiezS(true); }, 6000); }
  const zPary = p => { const f = L => L.map(x => ({ z: x[0], nr: x[1], rodz: x[2], stan: x[3], jez: x[4], n: x[5], cena: x[6] })); return { a: f(p.dlaMnie), b: f(p.odeMnie) }; };
  const mini3 = L => `<span class="wm3">${L.slice(0, 3).map(e => { const k = A.karta(e.i); return `<span class="chip" style="--c:${A.kolor(k)}">${esc(k.nr)}${A.obraz(k)}</span>`; }).join('')}</span>`;
  function siecHtml() {
    if (!Siec.SERWER) return '';
    if (!Siec.wlaczone()) return `<div class="note wsiec"><h2>Znajdę Ci chętnych</h2><p>Porównam Twoje listy z listami innych osób i dam znać, gdy ktoś ma to, czego szukasz, i chce Twoje karty. Nikt nie zobaczy, kim jesteś. Kontakt pokażę dopiero po zgodzie obu stron.</p><button type="button" class="hot" data-wy="szukaj">Szukaj chętnych</button></div>`;
    const d = S.dane;
    if (!d) return `<div class="note wsiec"><h2>Szukam chętnych</h2><p>${S.blad ? esc(S.blad) : 'Porównuję Twoje karty z innymi…'}</p>${S.blad ? '<button type="button" class="main" data-wy="odswiez">Spróbuj ponownie</button>' : ''}</div>`;
    if (d.blok) return '<div class="note"><h2>Dopasowania są wstrzymane</h2><p>Kilka osób zgłosiło tę ofertę. Napisz do nas, jeśli to pomyłka. Adres jest na stronie „Zasady i kontakt”.</p></div>';
    const P = d.prop.map(zS), Q = d.pary.map(p => { const x = zPary(p), a = x.a.map(y => rzecz(y)).filter(Boolean), b = x.b.map(y => rzecz(y)).filter(Boolean); return { p, a, b, w: Math.min(sumaW(a), sumaW(b)) }; }).filter(x => x.a.length || x.b.length).sort((x, y) => (y.a.length && y.b.length ? 1 : 0) - (x.a.length && x.b.length ? 1 : 0) || y.w - x.w || y.a.length - x.a.length), obie = Q.filter(x => x.a.length && x.b.length), jedna = Q.filter(x => !(x.a.length && x.b.length));
    const wi = x => `<li><button type="button" class="wpara" data-wy="para" data-n="${x.p.nr}">${mini3(x.a.length ? x.a : x.b)}<span><b>${x.a.length ? `Ma ${karte(x.a.length)} dla Ciebie` : `Szuka ${ile(x.b.length, 'Twojej karty', 'Twoich kart', 'Twoich kart')}`}</b><small>${x.a.length && x.b.length ? `Szuka ${ile(x.b.length, 'Twojej karty', 'Twoich kart', 'Twoich kart')}` : x.a.length ? 'Nie szuka Twoich kart, więc za dopłatą' : 'Nie ma kart dla Ciebie, więc za dopłatą'}</small></span></button></li>`;
    return `<div class="wsiec">` + (P.length ? `<div class="h"><h2>Propozycje</h2></div><ul class="wlista">${P.map(p => `<li><button type="button" class="wpara" data-wy="prop" data-n="${p.nr}">${mini3(p.a.length ? p.a : p.b)}<span><b>${p.stan === 'zgoda' ? 'Umówiona wymiana' : p.stan === 'nie' ? 'Odmowa' : p.moja ? 'Czeka na odpowiedź' : 'Ktoś proponuje wymianę'}</b><small>Dostajesz ${p.a.length}${p.doplata < 0 ? ` i ${zlk(-p.doplata)}` : ''}, oddajesz ${p.b.length}${p.doplata > 0 ? ` i ${zlk(p.doplata)}` : ''}</small></span></button></li>`).join('')}</ul>` : '')
      + `<div class="h"><h2>Chętni na wymianę${obie.length ? ` <span class="num">${obie.length}</span>` : ''}</h2><button type="button" class="wiec" data-wy="odswiez">Odśwież</button></div>`
      + (obie.length ? `<ul class="wlista">${obie.map(wi).join('')}</ul>` : `<p class="mut wpod">Na razie nikt nie ma Twoich brakujących kart i nie szuka Twoich. Sprawdzam to przy każdej nowej ofercie.</p>`)
      + (jedna.length ? `<details class="ser"><summary>Możliwe za dopłatą <small>${jedna.length}</small></summary><ul class="wlista">${jedna.map(wi).join('')}</ul></details>` : '')
      + (S.blad ? `<p class="mut wpod">${esc(S.blad)}</p>` : '') + powHtml(d)
      + `<p class="wpod"><button type="button" class="link" data-wy="wylacz">Wyłącz i usuń moją ofertę</button></p></div>`;
  }
  function powHtml(d) {
    if (!Siec.mozePush()) return '<div class="pow"><span><b>Nowe oferty zobaczysz tutaj</b><small>Ta przeglądarka nie pokaże powiadomień. Na iPhonie dodaj stronę do ekranu początkowego i otwórz ją z ikony.</small></span></div>';
    if (Notification.permission === 'denied') return '<div class="pow"><span><b>Powiadomienia są zablokowane</b><small>Odblokujesz je w ustawieniach przeglądarki, przy tej stronie.</small></span></div>';
    return d.mamPush && Notification.permission === 'granted' ? '<div class="pow"><span><b>Powiadomienia o wymianie są włączone</b><small>O nowych chętnych najwyżej raz na dobę, o propozycjach od razu.</small></span><button type="button" data-wy="pushnie">Wyłącz</button></div>' : '<div class="pow"><span><b>Powiadomić Cię o chętnych?</b><small>O nowych chętnych najwyżej raz na dobę, o propozycjach od razu.</small></span><button type="button" class="main" data-wy="push">Włącz</button></div>';
  }
  function dialogSzukaj() {
    const o = mojeOgloszenie(true), n = o.oddaje.reduce((s, x) => s + x.n, 0);
    if (!n && !szukamIle(o)) return toast('Zaznacz najpierw karty, które oddajesz albo których szukasz.');
    okno('Szukaj chętnych', 'Za darmo i bez zakładania konta.', `<div><h3>Co wysyłam</h3><p>Listę ${ile(n, 'karty', 'kart', 'kart')} do oddania, zestawy, które zbierasz, z tym, co już w nich masz, i listę życzeń. Zmiany w albumie dosyłam sam.</p></div><div><h3>Co zobaczą inni</h3><p>Tylko karty, które pasują do ich listy. Nie zobaczą podpisu, reszty albumu ani jego wartości.</p></div><div><h3>Kiedy pokażę kontakt</h3><p>Podasz go przy pierwszej propozycji. Druga strona zobaczy go dopiero po zgodzie obu.</p></div>
      <label class="tak"><input type="checkbox" id="wm-18"><span>Mam skończone 18 lat i akceptuję <a href="zasady.html" target="_blank" rel="noopener">zasady</a><small>Za dziecko wymienia się rodzic, na swoim urządzeniu.</small></span></label><p class="hint">Ofertę usuniesz jednym przyciskiem. Znika też sama po 60 dniach, jeśli nie zajrzysz na stronę. Więcej: <a href="prywatnosc.html" target="_blank" rel="noopener">prywatność</a>.</p><p class="err" id="wm-e" role="alert" hidden></p>`, '<button type="button" class="hot" data-wy="szukajtak">Szukaj chętnych</button>');
  }

  /* ---------- wspólne ---------- */
  const rysujO = () => { if (A.tab() !== 'oferta') return; if (widok === 'ed' && ed) rysujEd(); else if (widok === 'pr' && pr) rysujPr(); else $('oferta').innerHTML = `<div class="h"><h2>Wymiana kart</h2>${A.wroc}</div><p>Otwórz link z ofertą albo wróć do strony „Wymiana”.</p>`; };
  const wPrawo = () => { ed = pr = null; if (/^#[wp]=/.test(location.hash)) history.replaceState(history.state, '', '#wymiana'); A.idz('wymiana'); };
  async function pokazQr() {
    try {
      const u = await mojLink(), { default: q } = await import('./lib/qrcode.mjs'), k = q(0, 'L'); k.addData(u); k.make();
      const n = k.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (k.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
      okno('Kod QR z ofertą', 'Pokaż go na giełdzie albo turnieju. Druga osoba zeskanuje go aparatem.', `<svg class="wqr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Kod QR z linkiem do Twojej oferty" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>${n > 100 ? '<p class="hint">Lista jest długa, więc kod jest gęsty. Rozjaśnij ekran, a gdy aparat go nie złapie, wyślij link.</p>' : ''}`, '');
    } catch (e) { toast('Lista jest za długa na kod QR. Wyślij link.'); }
  }
  async function siecCo(b, co, dane, potem) { b.disabled = true; try { S.dane = await Siec.pytaj(co, dane); S.t = Date.now(); potem?.(); } catch (e) { b.disabled = false; $('wmd').open ? komunikat(e.message) : toast(e.message); if (e.kod === 'nieaktualna' || e.kod === 'para') odswiezS(true); } }

  async function klik(d, b) {
    const c = d.wy, U = ust();
    if (c === 'album') return A.zaznaczW();
    if (c === 'oddam') { const r = A.album().find(x => x.id === d.id), on = b.getAttribute('aria-pressed') === 'true'; if (!r) return; ruszone.add(r.id); try { await A.db().zmien('karty', r.id, { oddam: !on }); } catch (e) { toast(A.opisBledu(e)); } return; }
    if (c === 'karta') {
      const L = A.album().filter(r => r.karta === d.k && r.status !== 'sprzedana'), D = oddaje().filter(x => x.r.karta === d.k), r = L.sort((x, y) => ranga(x) - ranga(y))[0]; if (!r) return;
      try { await A.db().wsad(D.length ? L.map(x => ['zmien', 'karty', x.id, { oddam: false }]) : [['zmien', 'karty', r.id, { oddam: true }]]); toast(D.length ? 'Zostaje w albumie' : 'Dodane do wymiany'); A.rysujKarte(); } catch (e) { toast(A.opisBledu(e)); }
      return;
    }
    if (c === 'zestaw') { ustaw({ zestawy: { ...U.zestawy, [d.id]: b.getAttribute('aria-pressed') !== 'true' } }); zmiana(); return rysuj(); }
    if (c === 'wyslij') return wyslij('Wymiana kart', U.imie ? `${U.imie}: karty Pokémon na wymianę. Zobacz, co możemy wymienić.` : 'Mam karty Pokémon na wymianę. Zobacz, co możemy wymienić.', await mojLink());
    if (c === 'tekst') return wyslij('', tekstOgloszenia(await mojLink()), '', true);
    if (c === 'qr') return pokazQr();
    if (c === 'podglad') return otworzKod((await mojLink()).split('#w=')[1], 'w', true);
    if (c === 'od') return otworzKod(d.kod, d.t);
    if (c === 'wroc') return wPrawo();
    if (c === 'usunod') { const L = ed.t === 'k' ? 'znajomi' : 'wymianaOd'; ls.set(L, (ls.get(L) || []).filter(x => x.kod !== ed.kod)); toast('Oferta usunięta z tej strony'); return wPrawo(); }
    if (c === 'wsz') { const k = 'wsz' + d.s.toUpperCase(); ed[k] = !ed[k]; return rysujO(); }
    if (c === 'dalej') { ed['ile' + d.s.toUpperCase()] += 90; return rysujO(); }
    if (c === 'wyb') { ed.reka = true; const s = ed['w' + d.s], n = +d.n; s.has(n) ? s.delete(n) : s.add(n); b.setAttribute('aria-pressed', s.has(n)); b.closest('.siatka').previousElementSibling.querySelector('.num').textContent = s.size; const o = document.createElement('div'); o.innerHTML = pasek(); const st = $('oferta').querySelector('.wbar'), kat = o.querySelector('g').style.transform; st.querySelector('p').replaceWith(o.querySelector('p')); st.querySelector('g').style.transform = kat; st.querySelector('.hot').disabled = o.querySelector('.hot').disabled; return; }
    if (c === 'dialog') return dialogPropozycji();
    if (c === 'dop') { ed.dopK = d.n; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('wm-kw').hidden = d.n === 'nie'; if (d.n !== 'nie') $('wm-zl').focus(); return; }
    if (c === 'proponuj' || c === 'proponujkop') { b.disabled = true; try { await proponuj(c === 'proponujkop'); } finally { b.disabled = false; } return; }
    if (c === 'moja') { const z = zapisane().find(x => x.kod === d.kod); if (z?.d) { const f = L => L.map(x => rzecz(x)).filter(Boolean); pr = { skad: 'siec', kod: z.kod, moja: z.moja, imie: '', kontakt: '', data: z.data, a: f(z.d.a), b: f(z.d.b), doplata: z.doplata, stan: 'zgoda', stare: true }; widok = 'pr'; return A.pokaz('oferta'); } return otworzKod(d.kod, 'w'); }
    if (c === 'usunpr') { ls.set('wymiany', zapisane().filter(x => x.kod !== pr.kod)); return wPrawo(); }
    if (c === 'kopkon') { try { await navigator.clipboard.writeText(pr.kontakt); toast('Kontakt skopiowany'); } catch { toast(pr.kontakt); } return; }
    if (c === 'zapisz') { b.disabled = true; await zapiszWymiane(); b.disabled = false; return; }
    if (c === 'cofnij') return cofnij();
    if (c === 'inaczej') {
      // moja kontrpropozycja zaczyna się od tego, co druga strona zaproponowała
      if (pr.skad === 'siec') { const p = S.dane?.pary.find(x => x.nr === pr.para); if (!p) return toast('Ta oferta już zniknęła.'); return otworzPare(p, pr); }
      const p = pr, of = { typ: 1, imie: p.imie, kontakt: p.kontakt, gdzie: '', data: p.data, doplata: true, oddaje: p.a.map(e => e.x), zyczenia: p.b.map(e => e.x), zestawy: [], mam: [] };
      otworz(of, { skad: 'link', kod: p.kod, t: 'p' }); ed.wa = new Set(ed.a.keys()); if (ed.gosc) ed.wb = new Set(ed.b.keys()); else ed.wb = new Set([...ed.b.keys()]); ed.wszA = ed.wszB = ed.reka = true; return rysujO();
    }
    if (c === 'zgoda' && pr.skad === 'link') { const p = pr; if (!await wyslij('Zgoda na wymianę', ['Zgadzam się na wymianę kart.', p.b.length && `Oddaję: ${wylicz(p.b.map(e => nazwaI(e.i)), 15)}.`, p.a.length && `Dostaję: ${wylicz(p.a.map(e => nazwaI(e.i)), 15)}.`, opisDop(p.doplata), U.kontakt && 'Mój kontakt: ' + U.kontakt].filter(Boolean).join('\n'))) return; if (!zapisane().some(x => x.kod === p.kod)) dopisz({ kod: p.kod, moja: false, imie: p.imie, a: p.a.length, b: p.b.length, doplata: p.doplata }); return rysujO(); }
    // dopasowania
    if (c === 'szukaj') return dialogSzukaj();
    if (c === 'szukajtak') { if (!$('wm-18').checked) return komunikat('Zaznacz zgodę powyżej.'); b.disabled = true; await Siec.zaloz(); ls.set('wymianaPod', ''); await odswiezS(true); b.disabled = false; if (S.blad) { const t = S.blad; await Siec.zapomnij(); S.blad = ''; rysuj(); return komunikat(t); } $('wmd').close(); return rysuj(); }
    if (c === 'odswiez') { S.blad = ''; await odswiezS(true); return; }
    if (c === 'para') { const p = S.dane?.pary.find(x => x.nr === +d.n); return p && otworzPare(p); }
    if (c === 'prop') { const p = S.dane?.prop.find(x => x.nr === +d.n); if (p) { pr = zS(p); widok = 'pr'; A.pokaz('oferta'); ceny([...pr.a, ...pr.b]); } return; }
    if (c === 'zgoda') return okno('Zgoda na wymianę', 'Po zgodzie oboje zobaczycie swój kontakt.', `<label>Jak się z Tobą skontaktować<input id="wm-ko" maxlength="80" value="${esc(U.kontakt)}" placeholder="e-mail, telefon albo nick, np. na Facebooku"></label><p class="hint">Zobaczy go tylko ta osoba. Usuwam go, gdy oboje zamkniecie wymianę, a najpóźniej po 30 dniach.</p><p class="err" id="wm-e" role="alert" hidden></p>`, '<button type="button" class="hot" data-wy="zgodatak">Zgadzam się</button>');
    if (c === 'zgodatak') { const kontakt = $('wm-ko').value.trim(); if (kontakt.length < 3) return komunikat('Podaj kontakt, od 3 do 80 znaków.'); ustaw({ kontakt }); return siecCo(b, 'odpowiedz', { nr: pr.nr, zgoda: 1, kontakt }, () => { $('wmd').close(); const p = S.dane.prop.find(x => x.nr === pr.nr); if (p) pr = zS(p); rysujO(); zmiana(); }); }
    if (c === 'odmow') return siecCo(b, 'odpowiedz', { nr: pr.nr }, wPrawo);
    if (c === 'zamknij') { if (pr.stare) return wPrawo(); return siecCo(b, 'zamknij', { nr: pr.nr }, wPrawo); }
    if (c === 'ukryj') return siecCo(b, 'ukryj', { para: ed.para }, () => { toast('Nie pokażę więcej tej oferty.'); wPrawo(); });
    if (c === 'zglos') return okno('Zgłoś nadużycie', 'Zgłoszenie jest anonimowe dla drugiej strony. Ta oferta zniknie z Twojej listy.', '<label>Co jest nie tak<input id="wm-po" maxlength="300" placeholder="np. nie wysłał kart, obraźliwy kontakt"></label><p class="err" id="wm-e" role="alert" hidden></p>', '<button type="button" class="hot" data-wy="zglostak">Zgłoś</button>');
    if (c === 'zglostak') { const po = $('wm-po').value.trim(); if (!po) return komunikat('Napisz krótko, co się stało.'); return siecCo(b, 'ukryj', { para: ed.para, zglos: po }, () => { $('wmd').close(); toast('Dziękuję, zgłoszenie zapisane.'); wPrawo(); }); }
    if (c === 'push') { b.disabled = true; try { S.dane = await Siec.wlaczPush(S.dane.push); toast('Powiadomienia włączone'); } catch (e) { toast(e.message); } return rysuj(); }
    if (c === 'pushnie') { try { S.dane = await Siec.wylaczPush(); } catch (e) { toast(e.message); } return rysuj(); }
    if (c === 'wylacz') { if (b.textContent !== 'Na pewno usunąć ofertę?') { b.textContent = 'Na pewno usunąć ofertę?'; return; } return siecCo(b, 'usun', {}, async () => { await Siec.zapomnij(); S.dane = null; ls.set('wymianaPod', ''); toast('Oferta usunięta. Nikt jej już nie widzi.'); rysuj(); }); }
  }
  function otworzPare(p, z) {
    const x = zPary(p), of = { typ: 1, imie: '', kontakt: '', gdzie: '', data: dzis(), doplata: true, oddaje: x.a, zyczenia: x.b, zestawy: [], mam: [] };
    otworz(of, { skad: 'siec', para: p.nr });
    // serwer porównał już obie listy, więc wszystko tutaj pasuje; z albumu biorę tylko to, co jest w mojej ofercie
    ed.a.forEach(e => e.chce = true); ed.b = x.b.map(y => rzecz(y)).filter(Boolean);
    if (z) { const f = (L, M) => new Set(M.map(e => L.findIndex(y => y.z === e.z && y.x.rodz === e.x.rodz)).filter(n => n >= 0)); ed.wa = f(ed.a, z.a); ed.wb = f(ed.b, z.b); ed.reka = true; }
    rysujO();
  }

  document.addEventListener('change', e => {
    const k = e.target.dataset?.wyz; if (!k) return;
    if (k === 'zestaw') { if (e.target.value) ustaw({ zestawy: { ...ust().zestawy, [e.target.value]: true } }); e.target.blur(); zmiana(); return rysuj(); }
    ustaw({ [k]: k === 'doplata' ? e.target.checked : e.target.value.replace(/\s+/g, ' ').trim() }); if (k === 'doplata') zmiana();
  });
  document.addEventListener('submit', e => {
    if (e.target.dataset?.wyf !== 'wklej') return; e.preventDefault();
    const m = /#([wpk])=([\w-]+)/.exec(e.target.u.value); if (!m) return toast('To nie jest link do oferty ani katalogu.');
    e.target.u.blur(); e.target.u.value = ''; otworzKod(m[2], m[1]);
  });
  $('wm-x').addEventListener('click', () => $('wmd').close());
  function zHash() { const m = /^#([wp])=([\w-]+)$/.exec(location.hash); if (m && A.kat()) otworzKod(m[2], m[1]); }
  return { rysuj, rysujO, klik, zHash, zmiana, odswiez: odswiezS, naStart, oddaje, wWymianie: k => oddaje().some(x => x.r.karta === k), otworzKatalog: kod => otworzKod(kod, 'k'), odejscie: () => { ruszone = new Set(); }, stan: () => ({ ed, pr, S }) };
}
