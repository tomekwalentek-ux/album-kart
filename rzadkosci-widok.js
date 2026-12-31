// Ekran „Rzadkości”: gablota, w której karty jadą na słupkach w górę i w dół razem z ceną, a pod nią wybrana rzadkość.
// Nazwy, symbole i dane są w rzadkosci.js.
import * as R from './rzadkosci.js';

const GW = '<path d="M12 1.6l3.2 6.7 7.2 1-5.3 5 1.4 7.2L12 18l-6.5 3.5 1.4-7.2-5.3-5 7.2-1z"/>';
const KSZTALT = { o: '<circle cx="12" cy="12" r="7.5"/>', r: '<path d="M12 2.5L21.5 12 12 21.5 2.5 12z"/>' };
const znak = s => [...s].map(x => `<svg viewBox="0 0 24 24" class="zn-${x}">${KSZTALT[x] || GW}</svg>`).join('');
const proc = n => n === 0 ? '0%' : (n > 0 ? '+' : '−') + Math.abs(n).toLocaleString('pl-PL') + '%';
const odm = (n, a, b, c) => n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const ze = n => (n >= 100 && n < 200 ? 'ze ' : 'z ') + n;
const wpisz = (e, h) => { if (e && e._h !== h) { e._h = h; e.innerHTML = h; return true; } return false; };

// A: dane i funkcje z app.js
export function utworz(A) {
  const { $, esc, ile, zl } = A, spokoj = matchMedia('(prefers-reduced-motion: reduce)');
  const kart = n => ile(n, 'karta', 'karty', 'kart');
  let era = 'ex', wyb = { ex: '', v: '' }, poz = null, cel = null, klatka = 0, gra = null, pokazane = false, sprawdzone = false, zst = '', blad = false;

  /* ---------- karty z albumu ---------- */
  function moje() {
    const m = new Map();
    for (const r of A.album()) {
      if (r.status === 'sprzedana') continue;
      const g = R.grupa(r.zestawId || '', r.karta, r.rzadkosc); if (!g) continue;
      const k = g.join('.'); (m.get(k) || m.set(k, []).get(k)).push(r);
    }
    for (const L of m.values()) L.sort((a, b) => (A.wartosc(b)?.zl || 0) - (A.wartosc(a)?.zl || 0));
    return m;
  }
  const wybrana = () => { const G = R.grupy(era); return G.some(g => g.id === wyb[era]) ? wyb[era] : wyb[era] = [...G].sort((a, b) => b.os[b.os.length - 1] - a.os[a.os.length - 1])[0].id; };
  // zestawy z wyścigu mają zmianę liczoną od lutego 2024, młodsze od trzech miesięcy po premierze
  const stary = (e, z) => R.dane().ery[e].zestawy.includes(z);
  const zKat = id => { const i = A.nrK(id); return i === undefined ? null : { i, k: A.karta(i) }; };
  const pic = (k, { jez, w = '', leniwie = false, tag = '', duzy = false } = {}) => `<span class="pic">${A.mini(k)}${A.obraz(k, { jez, leniwie, duzy })}${A.folia(k, w || 'holo')}${tag}</span>`;

  /* ---------- gablota ---------- */
  function scena(M) {
    const E = R.ERY[era], G = R.grupy(era), max = Math.ceil(Math.max(...G.flatMap(g => g.os)) * 1.02), mam = G.some(g => M.get(era + '.' + g.id));
    return `<div class="gab-s blysk" style="--n:${G.length};--max:${max}" role="group" aria-label="Rzadkości, od lewej coraz rzadsze">${G.map(g => {
      const e = E.g[g.id], L = M.get(era + '.' + g.id) || [], r = L[0], x = wzor(g, L), t = g.os[g.os.length - 1] - 100;
      return `<button type="button" class="cok${mam && !r ? ' brak' : ''}" data-rzs="${g.id}" aria-label="${esc(`${e.n}, ${t < 0 ? 'minus' : 'plus'} ${Math.abs(t)} procent${mam ? L.length ? ', masz ' + kart(L.length) : ', nie masz żadnej' : ''}`)}"><span class="cok-w"><span class="cok-b"></span><span class="cok-k">${x?.k ? pic(x.k, { jez: r?.jezyk, w: r?.wariant }) : ''}</span><b class="cok-l num"></b></span><span class="cok-t">${e.s ? `<span class="sym">${znak(e.s)}</span>` : ''}<b>${e.kr}</b>${mam ? `<small>${L.length ? 'masz ' + L.length : 'brak'}</small>` : ''}</span></button>`;
    }).join('')}</div>`;
  }
  const GRAJ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>';
  function gablota(o, M) {
    const D = R.dane(), n = D.ile - 1;
    if (!o.querySelector('.gab')) {
      o.innerHTML = `<div class="gab"><div class="wrap"><div class="gab-g"><div><h2>Rzadkości</h2><p>Które karty drożeją najmocniej</p></div><button type="button" class="x" data-tab="start">Wróć</button></div>
        <div class="gab-h"><p><b></b><span>typowa zmiana od lutego 2024</span></p><strong class="num"></strong></div><div class="gab-m"></div>
        <div class="gab-c"><button type="button" class="hot" data-rzs="graj" aria-label="Odtwórz od początku">${GRAJ}</button><div class="os"><output class="mies"></output><input type="range" min="0" max="${n}" step="1" value="${n}" aria-label="Miesiąc"><div class="lata num" aria-hidden="true">${R.lataOsi().map(r => { const i = R.poczatekRoku(r); return `<span style="--x:${(Math.max(0, i) / n).toFixed(4)}">${r}</span>`; }).join('')}</div></div></div>
        <p class="gab-l">Wysokość słupka pokazuje, jak zmieniła się typowa cena karty. <span><i></i>poziom z lutego 2024.</span></p>
        <div class="gab-e"><div class="seg" role="group" aria-label="Seria kart">${Object.entries(R.ERY).map(([e, x]) => `<button type="button" data-rze="${e}"><b>${x.n}</b> <span>${x.lata}</span></button>`).join('')}</div><button type="button" class="x" data-rzs="wyslij">Wyślij</button></div></div></div><div class="rzs"></div>`;
      o.querySelector('input[type=range]').addEventListener('input', e => { zatrzymaj(); cel = +e.target.value; ruszaj(); });
    }
    o.querySelectorAll('[data-rze]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rze === era));
    wpisz(o.querySelector('.gab-m'), scena(M)); if (poz === null) poz = cel = n;
    ustaw();
  }
  // Ustawia słupki, liczby i nagłówek na miejscu osi „poz” (może być między miesiącami)
  function ustaw() {
    const o = $('rzadkosci'), D = R.dane(); if (!D || !o.querySelector('.cok')) return;
    const w = wybrana(), mi = Math.round(poz), p = poz / (D.ile - 1);
    for (const b of o.querySelectorAll('.cok')) {
      const v = R.wPunkcie(R.jedna(era, b.dataset.rzs).os, poz), t = Math.round(v) - 100; b.style.setProperty('--v', v.toFixed(2)); b.querySelector('.cok-l').textContent = proc(t);
      const jest = b.dataset.rzs === w; b.setAttribute('aria-pressed', jest);
      if (jest) { o.querySelector('.gab-h b').textContent = R.ERY[era].g[w].n; o.querySelector('.gab-h strong').textContent = proc(t); }
    }
    const s = o.querySelector('input[type=range]'), t = R.jedna(era, w).os[mi] - 100;
    if (document.activeElement !== s || gra !== null || +s.value !== Math.round(cel)) s.value = Math.round(gra !== null ? poz : cel);
    s.parentNode.style.setProperty('--p', p.toFixed(4)); o.querySelector('.mies').textContent = R.miesiac(mi);
    s.setAttribute('aria-valuetext', `${R.miesiac(mi)}, ${R.ERY[era].g[w].n} ${t < 0 ? 'minus' : 'plus'} ${Math.abs(t)} procent`);
  }
  // Słupki dojeżdżają do wybranego miesiąca; przy odtwarzaniu miesiąc płynie sam
  function ruszaj() {
    if (klatka) return;
    if (spokoj.matches) { poz = cel; return ustaw(); }
    const krok = t => {
      klatka = 0;
      if (gra !== null) { gra ||= t; const n = R.dane().ile - 1, x = Math.min(1, (t - gra) / 5200); poz = cel = n * x; if (x >= 1) { zatrzymaj(); mistrz(); } }
      else { poz += (cel - poz) * .22; if (Math.abs(cel - poz) < .02) poz = cel; }
      ustaw(); if (gra !== null || poz !== cel) klatka = requestAnimationFrame(krok);
    };
    klatka = requestAnimationFrame(krok);
  }
  function mistrz() {
    const L = [...$('rzadkosci').querySelectorAll('.cok')], b = L.sort((a, b) => b.style.getPropertyValue('--v') - a.style.getPropertyValue('--v'))[0];
    b?.classList.add('mistrz'); setTimeout(() => b?.classList.remove('mistrz'), 1500);
  }
  const przycisk = g => { const b = $('rzadkosci').querySelector('[data-rzs=graj]'); if (b) { b.innerHTML = g ? STOP : GRAJ; b.setAttribute('aria-label', g ? 'Zatrzymaj' : 'Odtwórz od początku'); } };
  function zatrzymaj() { if (gra !== null) { gra = null; cel = Math.round(poz); przycisk(false); } }
  function graj() { if (spokoj.matches) { poz = cel = poz >= R.dane().ile - 1 ? 0 : R.dane().ile - 1; return ustaw(); } gra = 0; poz = cel = 0; // czas rusza z pierwszą klatką; liczony od naciśnięcia bywał ujemny na wolnym telefonie
     przycisk(true); ustaw(); ruszaj(); }

  /* ---------- wybrana rzadkość ---------- */
  const klocki = g => `<div class="klocki" aria-hidden="true">${'<i class="g"></i>'.repeat(g.wzrost)}${'<i></i>'.repeat(Math.max(0, g.n - g.wzrost - g.spadek))}${'<i class="d"></i>'.repeat(g.spadek)}</div>`;
  // karta, która reprezentuje rzadkość: najcenniejsza z albumu, a gdy jej nie ma, rekordzistka z obrazem w bazie
  const wzor = (g, L) => L[0] ? { k: A.zAlbumu(L[0]), r: L[0] } : g.rek.map(y => ({ ...zKat(y[0]), p: y[1] })).find(y => y.k && A.maObraz(y.i)) || (g.rek[0] && { ...zKat(g.rek[0][0]), p: g.rek[0][1] });
  function opis(g, L) {
    const e = R.ERY[era].g[g.id], x = wzor(g, L);
    return `<div class="rzs-o"><div class="rzs-k">${x?.k ? `<button type="button" class="blysk" ${x.r ? `data-id="${esc(x.r.id)}"` : `data-i="${x.i}"`} aria-label="${esc(`${x.k.nazwa} ${x.k.numer}`)}">${pic(x.k, { jez: x.r?.jezyk, w: x.r?.wariant, duzy: true })}</button>` : ''}
      <div>${e.s ? `<span class="sym">${znak(e.s)}</span>` : ''}<h2>${e.n}</h2><p>${e.o}</p>${x?.k ? `<p class="mut mal">Na zdjęciu ${esc(x.k.nazwa)}${x.r ? ' z Twojego albumu' : `, ${proc(x.p)}`}.</p>` : ''}</div></div>
      <p class="rzs-w num"><b>${odm(g.wzrost, 'Zdrożała', 'Zdrożały', 'Zdrożało')} ${g.wzrost} ${ze(g.n)} kart</b> od lutego 2024</p>${klocki(g)}<p class="mut mal">Każdy prostokąt to jedna karta z ${R.ERY[era].baza}: ${g.spadek ? '<span class="nw1"><i class="kl g"></i>zdrożała,</span> <span class="nw1"><i class="kl d"></i>staniała.</span>' : '<span class="nw1"><i class="kl g"></i>zdrożała.</span>'}</p></div>`;
  }
  // Co się dzieje z ceną po premierze: 100 zł wydane po trzech miesiącach, potem rok, dwa i trzy lata później
  function czekac(g) {
    if (!g.lata?.length) return '';
    const W = [100, ...g.lata.map(l => l[0])], a = Math.min(...W), b = Math.max(...W), y = v => 72 - (v - a) / (b - a || 1) * 46, dol = i => i > 0 && W[i] < W[i - 1] && (i === W.length - 1 || W[i] <= W[i + 1]), x = i => (i + .5) / W.length * 100, r = W[1] - 100;
    const t = r <= -10 ? `Po premierze zwykle tanieją. Kto poczekał jeszcze rok, płacił o ${-r}% mniej.` : r >= 10 ? 'Drożeją już w pierwszym roku po premierze.' : 'W pierwszym roku po premierze cena prawie stoi w miejscu.';
    return `<div class="rzs-c"><h3>Kupić od razu czy poczekać?</h3><p>${t}</p>
      <div class="szl"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${W.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/></svg>${W.map((v, i) => `<span class="num${dol(i) ? ' dolek' : ''}" style="left:${x(i)}%;top:${y(v)}%"><b>${v} zł</b><i></i></span>`).join('')}</div>
      <ol class="szl-p" style="--n:${W.length}">${W.map((v, i) => `<li>${i ? ['', 'rok później', '2 lata później', '3 lata później'][i] : '3 miesiące po premierze'}</li>`).join('')}</ol>
      <p class="mut mal">Tyle zwykle są warte karty kupione za 100 zł. Policzone na kartach z premierą od listopada 2023: ${g.lata.map((l, i) => `${['rok', '2 lata', '3 lata'][i]} na ${l[1]}`).join(', ')}.</p></div>`;
  }
  const kieszen = (k, { a, tag = '', jez, w, pod = '', op }) => `<button type="button" class="pocket" ${a} aria-label="${esc(op || `${k.nazwa} ${k.numer}`)}">${pic(k, { jez, w, leniwie: true, tag })}<span class="op"><b>${esc(k.nazwa)}</b><span><small>${esc(String(k.numer).split('/')[0])}</small>${pod}</span></span></button>`;
  const tagP = p => p === null ? '' : `<span class="tag num${p < 0 ? ' t-dol' : ''}">${proc(p)}</span>`;
  function wAlbumie(g, L) {
    const e = R.ERY[era].g[g.id], rz = { ex: { DR: 'Double rare', UR: 'Ultra Rare', IR: 'Illustration rare', SIR: 'Special illustration rare', HR: 'Hyper rare' }, v: { V: 'Holo Rare V', VMAX: 'Holo Rare VMAX', FA: 'Ultra Rare', SEC: 'Secret Rare' } }[era][g.id];
    if (!L.length) return `<div class="rzs-m"><h3>Twoje ${e.n}</h3><div class="pusto"><span class="pocket" aria-hidden="true"><span class="pic">${e.s ? `<span class="sym">${znak(e.s)}</span>` : ''}</span></span><div><p>Ta kieszeń czeka na pierwszą kartę.</p><div class="sk-acts"><button type="button" data-scan>Skanuj kartę</button>${rz ? `<button type="button" data-rzk="${esc(rz)}">Pokaż w katalogu</button>` : ''}</div></div></div></div>`;
    const s = L.reduce((x, r) => x + (A.wartosc(r)?.zl || 0), 0), P = L.map(r => R.karty(r.zestawId, String(r.karta).slice(r.zestawId.length + 1)));
    return `<div class="rzs-m"><h3>Twoje ${e.n}</h3><p class="num">${kart(L.length)}${s ? `, razem ${zl(s)}` : ''}</p><div class="reel">${L.slice(0, 24).map((r, i) => { const v = A.wartosc(r); return kieszen(A.zAlbumu(r), { a: `data-id="${esc(r.id)}"`, jez: r.jezyk, w: r.wariant, tag: tagP(P[i]), pod: v ? `<small class="cena num">${zl(v.zl)}</small>` : '' }); }).join('')}</div>
      <p class="mut mal">${P.some(p => p !== null) ? `Procent to zmiana ceny w USA ${L.some((r, i) => P[i] !== null && stary(era, r.zestawId)) ? L.some((r, i) => P[i] !== null && !stary(era, r.zestawId)) ? 'od lutego 2024, a w młodszych zestawach od trzech miesięcy po premierze' : 'od lutego 2024' : 'od trzech miesięcy po premierze'}.` : 'Zmianę ceny pokażę, gdy od premiery minie co najmniej 8 miesięcy.'}</p></div>`;
  }
  function rekord(g) {
    const M = A.mam(), L = g.rek.map(([id, p]) => [zKat(id), p, id]).filter(x => x[0]); if (L.length < 3) return '';
    return `<div class="rzs-r"><h3>Rekordziści</h3><p>Najmocniej zdrożały od lutego 2024.</p><div class="reel">${L.map(([x, p, id]) => kieszen(x.k, { a: `data-i="${x.i}"`, tag: tagP(p), pod: M.has(id) ? '<small class="cena">masz</small>' : '', op: `${x.k.nazwa} ${x.k.numer}, ${x.k.zestaw}, plus ${p} procent` })).join('')}</div></div>`;
  }

  /* ---------- zestawy ---------- */
  const zestaw = id => { const Z = A.slo().zestawy, i = Z.findIndex(z => z.id === id); return i < 0 ? null : { i, z: Z[i] }; };
  function zestawy(g) {
    const m = A.moje().z, L = g.zest.map(([id, p, n]) => { const x = zestaw(id); return x && { ...x, id, p, n, ma: m.has(x.i) || (id.endsWith('gg') || id.endsWith('tg')) && m.has(zestaw(id.replace(/(tg|gg)$/, ''))?.i) }; }).filter(Boolean); if (L.length < 3) return '';
    const a = Math.min(0, ...L.map(x => x.p)), b = Math.max(0, ...L.map(x => x.p)), h = v => Math.max(.8, Math.abs(v) / (b - a || 1) * 100), zero = b / (b - a || 1) * 100;
    const T = R.dane().t, wiek = x => (Date.parse(T) - Date.parse(x.z.d)) / 315576e5, S = L.filter(x => wiek(x) >= 2), N = L.filter(x => wiek(x) < 2), plus = X => `${X.filter(x => x.p > 0).length} z ${X.length}`;
    return `<div class="rzs-z"><h3>Jak wypadły zestawy</h3><p>${S.length ? `Zestawy starsze niż 2 lata są na plusie: ${plus(S)}.` : ''}${N.length ? ` Młodsze: ${plus(N)}.` : ''}</p>
      <div class="zst-o num" role="status"><b></b><strong></strong><span><small></small><button type="button" class="wiec">Zobacz karty</button></span></div>
      <div class="zst" style="--n:${L.length};--zero:${zero.toFixed(2)}%" tabindex="0" role="slider" aria-label="Zestaw" aria-valuemin="0" aria-valuemax="${L.length - 1}">${L.map(x => `<span data-zst="${esc(x.id)}" data-i="${x.i}" data-n="${esc(x.z.n)}" data-m="${x.z.d.slice(0, 4)}, ${kart(x.n)}" data-ile="${x.n}" data-p="${x.p}" class="${x.ma ? 'ma' : ''}${x.p < 0 ? ' dol' : ''}"><i style="height:${h(x.p).toFixed(1)}%"></i><small>${esc(A.skrot(x.z))}</small></span>`).join('')}</div>
      <p class="mut mal">Zmiana od trzech miesięcy po premierze, a w starszych zestawach od lutego 2024.${L.some(x => x.ma) ? ' <span class="nw1"><i class="kl ma"></i>zestawy, z których masz karty.</span>' : ''}</p></div>`;
  }

  function ustawZst() {
    const w = $('rzadkosci').querySelector('.zst'); if (!w) return;
    const S = [...w.children], ma = S.filter(x => x.classList.contains('ma')), x = S.find(y => y.dataset.zst === zst) || ma[ma.length - 1] || [...S].sort((a, b) => (b.dataset.ile > 4) - (a.dataset.ile > 4) || b.dataset.p - a.dataset.p)[0], p = +x.dataset.p, o = w.previousElementSibling;
    S.forEach(y => y.classList.toggle('jest', y === x)); o.children[0].textContent = x.dataset.n; o.children[1].textContent = proc(p); o.querySelector('small').textContent = x.dataset.m; o.querySelector('button').dataset.z = x.dataset.i;
    w.setAttribute('aria-valuenow', S.indexOf(x)); w.setAttribute('aria-valuetext', `${x.dataset.n}, ${p < 0 ? 'minus' : 'plus'} ${Math.abs(p)} procent`);
  }

  /* ---------- cały album według rzadkości ---------- */
  function album() {
    const G = new Map(), mm = A.album().filter(r => r.status !== 'sprzedana'); if (!mm.length) return '';
    for (const r of mm) {
      const kl = /^(30th-c|cel25cc)$/.test(r.zestawId), n = r.rzadkosc || (kl ? 'Classic Collection' : 'Bez oznaczenia'), x = G.get(n) || { n, rz: r.rzadkosc || '', ze: kl ? r.zestaw : '', L: [], s: 0 };
      x.L.push(r); x.s += A.wartosc(r)?.zl || 0; G.set(n, x);
    }
    const S = [...G.values()].reduce((s, x) => s + x.s, 0), L = [...G.values()].sort((a, b) => b.s - a.s || b.L.length - a.L.length), w = L[0], u = x => S ? Math.round(100 * x.s / S) : 0;
    for (const x of L) x.L.sort((a, b) => (A.wartosc(b)?.zl || 0) - (A.wartosc(a)?.zl || 0));
    return `<div class="rzs-a"><h2>Twój album według rzadkości</h2>${S && L.length > 1 ? `<p>${esc(w.n)}: ${kart(w.L.length)} z ${mm.length}, a to ${u(w)}% wartości albumu.</p>` : ''}<ul class="drab">${L.map(x => { const r = x.L[0], k = A.zAlbumu(r), s = R.symbol(x.rz); return `<li><button type="button" ${x.rz ? `data-rza="${esc(x.rz)}"` : x.ze ? `data-rzy="${esc(x.ze)}"` : 'data-tab="album"'}><span class="chip" style="--c:${A.kolor(k)}">${A.obraz(k, { jez: r.jezyk })}</span><span class="n"><b>${s ? `<span class="sym">${znak(s)}</span>` : ''}${esc(x.n)}</b><span class="pas"><i style="width:${S ? Math.max(x.s ? 1 : 0, 100 * x.s / S).toFixed(1) : 0}%"></i></span><small class="num">${kart(x.L.length)}</small></span><span class="v num"><b>${x.s ? zl(x.s) : '–'}</b><small>${u(x) || (x.s ? '<1' : 0)}%</small></span></button></li>`; }).join('')}</ul></div>`;
  }
  const skad = () => { const D = R.dane(), [r, m, d] = D.t.split('-').map(Number); return `<details class="tabl jak"><summary>Skąd te liczby</summary><p>Ceny kart angielskich w USA, z serwisu TCGplayer. Ich archiwum zaczyna się w lutym 2024, a ostatnie są z ${d}.${String(m).padStart(2, '0')}.${r}. Liczby odświeżam raz w miesiącu.</p><p>„Typowa cena” to mediana: połowa kart zmieniła się bardziej, połowa mniej. Kart Common, Uncommon i Rare nie ma w wyścigu, bo zwykle kosztują grosze.</p><p>W Europie zmiany mogą być inne. Wartości Twoich kart w złotych pochodzą z Cardmarket, jak na całej stronie. To opis przeszłości, a nie porada, co kupić.</p></details><p class="mut mal zr">Historia cen: <a href="https://github.com/novaoc/rarebox-price-history" target="_blank" rel="noopener">Rarebox Price History</a>, dane TCGplayer przez <a href="https://tcgcsv.com" target="_blank" rel="noopener">TCGCSV</a></p>`; };

  function panel(o, M) {
    const g = R.jedna(era, wybrana()), L = M.get(era + '.' + g.id) || [], e = o.querySelector('.rzs'), x = [...e.querySelectorAll('.reel')].map(y => y.scrollLeft), ten = e._g === era + g.id, otw = e.querySelector('details')?.open, a = e.contains(document.activeElement) && document.activeElement, at = a && [...a.attributes].find(y => y.name.startsWith('data-')), f = a && a.matches('.zst');
    if (!wpisz(e, `<div class="rzs-1">${opis(g, L)}${czekac(g)}</div>${L.length ? wAlbumie(g, L) : ''}${rekord(g)}${!L.length && A.album().length ? wAlbumie(g, L) : ''}${zestawy(g)}${album()}${skad()}`)) return;
    e._g = era + g.id; if (ten) e.querySelectorAll('.reel').forEach((y, i) => { y.scrollLeft = x[i] || 0; }); if (otw) e.querySelector('details').open = true;
    if (f || at) e.querySelector(f ? '.zst' : `[${at.name}="${CSS.escape(at.value)}"]`)?.focus({ preventScroll: true }); ustawZst();
  }

  function rysuj() {
    const o = $('rzadkosci');
    if (!R.dane() || !A.kat()) {
      if (!o.querySelector('.gab')) o.innerHTML = blad ? '<div class="note" style="margin-top:14px"><h2>Nie udało się wczytać danych</h2><p>Sprawdź internet i spróbuj jeszcze raz.</p><button type="button" class="main" data-rzs="znowu">Spróbuj ponownie</button></div>' : '<p>Wczytuję ceny…</p>';
      if (!R.dane()) R.lokalne(A.ls).then(() => { blad = !R.dane(); if (A.tab() === 'rzadkosci') rysuj(); });
      return;
    }
    const M = moje(); gablota(o, M); panel(o, M);
    if (!sprawdzone) { sprawdzone = true; R.swieze(A.ls).then(x => { if (x) { zatrzymaj(); o.innerHTML = ''; poz = null; if (A.tab() === 'rzadkosci') rysuj(); } }); }
    // pierwsze wejście: słupki startują z jednej linii i od razu widać, kto wygrał
    if (!pokazane) { pokazane = true; if (!spokoj.matches) { poz = cel = 0; ustaw(); setTimeout(() => { if (A.tab() === 'rzadkosci' && poz === 0 && gra === null) graj(); }, 650); } }
  }
  const wybierz = g => { wyb[era] = g; zst = ''; ustaw(); panel($('rzadkosci'), moje()); };
  async function wyslij() {
    const g = [...R.grupy('ex')].sort((a, b) => b.os[b.os.length - 1] - a.os[a.os.length - 1])[0], u = location.origin + location.pathname + '#rzadkosci', t = `${R.ERY.ex.g[g.id].n}: ${proc(g.os[g.os.length - 1] - 100)} od lutego 2024. Zobacz, które karty Pokémon drożeją najmocniej.`;
    if (navigator.share) try { return await navigator.share({ title: 'Rzadkości kart Pokémon', text: t, url: u }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t + '\n' + u); A.toast('Link skopiowany'); } catch { A.toast(u); }
  }
  function klik(d) {
    if (d.rze) { if (d.rze === era) return; zatrzymaj(); era = d.rze; zst = ''; return rysuj(); }
    if (d.rzs === 'graj') return gra !== null ? zatrzymaj() : graj();
    if (d.rzs === 'wyslij') return wyslij();
    if (d.rzs === 'znowu') { blad = false; $('rzadkosci').innerHTML = ''; return rysuj(); }
    if (d.rzs) return wybierz(d.rzs);
  }
  // wejście ze strony karty: od razu na jej rzadkość, bez wyścigu
  function otworz(g) { zatrzymaj(); era = g[0]; wyb[era] = g[1]; zst = ''; pokazane = true; poz = null; }
  // wiersz na stronie karty: rzadkość i zmiana ceny tej karty, jeśli ją znam
  function naKarcie(k) {
    const g = R.dane() && R.grupa(k.zestawId, k.karta, k.rzadkosc); if (!g) return '';
    const p = R.karty(k.zestawId, k.nr), od = stary(g[0], k.zestawId) ? 'od lutego 2024' : 'od trzech miesięcy po premierze';
    return `<li><button type="button" data-rzg="${g.join('.')}"><small>Rzadkość</small><b>${R.ERY[g[0]].g[g[1]].n}</b><small>${p === null ? 'Zobacz, jak drożeje' : `Ta karta: ${proc(p)} ${od}. Porównaj z innymi`}</small></button></li>`;
  }

  /* ---------- wykres zestawów: palec, mysz i strzałki ---------- */
  const o = $('rzadkosci'), naZst = id => { if (id && id !== zst) { zst = id; ustawZst(); } };
  const poPalcu = e => { const w = e.target.closest?.('.zst'); if (!w || e.type === 'pointermove' && e.pointerType === 'mouse' && !e.buttons && !matchMedia('(hover:hover)').matches) return; const r = w.getBoundingClientRect(), S = w.children, i = Math.max(0, Math.min(S.length - 1, Math.floor((e.clientX - r.left) / r.width * S.length))); naZst(S[i].dataset.zst); };
  for (const z of ['pointerdown', 'pointermove']) o.addEventListener(z, poPalcu);
  o.addEventListener('keydown', e => { const w = e.target.closest?.('.zst'), k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -99, End: 99 }[e.key]; if (!w || !k) return; e.preventDefault(); const S = [...w.children], i = S.findIndex(x => x.classList.contains('jest')); naZst(S[Math.max(0, Math.min(S.length - 1, i + k))].dataset.zst); });

  return { rysuj, klik, otworz, naKarcie, odejscie: zatrzymaj, przygotuj: () => R.lokalne(A.ls) };
}
