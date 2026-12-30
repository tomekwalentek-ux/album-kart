// Statystyki albumu: wartość w czasie, największe wzrosty i spadki, postęp zestawów.
// Tu są obliczenia i rysunki; dane i pomocnicze funkcje (U) podaje app.js.
import { dataDnia, nrDnia } from './historia.js';

export const OKRES = { mies: ['Miesiąc', 1, 'miesiąc'], kw: ['Kwartał', 3, 'kwartał'], rok: ['Rok', 12, 'rok'] };

// Ten sam dzień miesiąc, kwartał albo rok temu (31 marca − miesiąc = 28 lub 29 lutego).
export function poczatek(okres, dzis) {
  const d = new Date(dataDnia(dzis) + 'T12:00'), m = new Date(d.getFullYear(), d.getMonth() - OKRES[okres][1], 1, 12);
  m.setDate(Math.min(d.getDate(), new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()));
  return nrDnia(m);
}

// Cena z danego dnia: ostatnia znana, a przed pierwszą znaną ta pierwsza. Dla dziś zawsze aktualna.
export function wDniu(p, d, dzis, teraz) {
  if (d >= dzis || !p.length) return teraz;
  let a = 0, b = p.length;
  while (a < b) { const m = (a + b) >> 1; if (p[m][0] <= d) a = m + 1; else b = m; }
  return p[a ? a - 1 : 0][1];
}

/* ---------- wartość albumu ----------
   K: [{ od: dzień dodania, do: dzień sprzedaży albo Infinity, teraz: zł, p: [[dzień, zł]] }] */
export function wartosci(K, okres, dzis) {
  const od = poczatek(okres, dzis), M = K.filter(k => k.do > dzis), v = (k, d) => wDniu(k.p, d, dzis, k.teraz) || 0;
  if (!M.length) return null;
  const V1 = M.reduce((s, k) => s + (k.teraz || 0), 0), A0 = Math.min(...K.map(k => k.od));
  // Od kiedy znam ceny kart, które składają się na co najmniej 4/5 wartości; wcześniejszego odcinka nie rysuję.
  const Z = M.filter(k => !k.stala && k.teraz), S = Z.filter(k => k.p.length).sort((a, b) => a.p[0][0] - b.p[0][0]), cel = .8 * Z.reduce((s, k) => s + k.teraz, 0);
  let B0 = Z.length ? null : od, su = 0;
  for (const k of S) { su += k.teraz; if (su >= cel) { B0 = k.p[0][0]; break; } }
  if (B0 !== null && B0 >= dzis) B0 = null;
  const s = B0 === null ? Math.max(od, A0) : Math.max(od, B0), co = dzis - s > 120 ? 3 : 1, X = [];
  for (let d = dzis; d >= s; d -= co) X.unshift(d);
  if (X[0] !== s) X.unshift(s);
  const A = X.filter(d => d >= A0).map(d => [d, d === dzis ? V1 : K.reduce((q, k) => q + (k.od <= d && k.do > d ? v(k, d) : 0), 0)]);
  const B = B0 === null ? [] : X.map(d => [d, d === dzis ? V1 : M.reduce((q, k) => q + v(k, d), 0)]);
  const V0 = K.reduce((q, k) => q + (k.od <= s && k.do > s ? v(k, s) : 0), 0);
  const N = K.filter(k => k.od > s && k.od <= dzis), nowe = N.reduce((q, k) => q + v(k, k.od), 0), P = K.filter(k => k.do > s && k.do <= dzis), sprzedane = P.reduce((q, k) => q + v(k, k.do), 0);
  return { od, s, A0, B0, V0, V1, A, B, nowe, nNowe: N.length, sprzedane, nSprz: P.length, ceny: V1 - V0 - nowe + sprzedane };
}

/* ---------- wzrosty i spadki ----------
   G: [{ klucz, teraz: zł za sztukę, p: [[dzień, zł]], … }] */
export function ruchy(G, okres, dzis, jed) {
  const od = poczatek(okres, dzis), L = [], pominiete = [];
  for (const g of G) {
    if (g.podbita) { pominiete.push(g); continue; }
    if (!g.teraz || !g.p.length || g.p[0][0] >= dzis) continue;
    const s = Math.max(od, g.p[0][0]), bylo = wDniu(g.p, s, dzis, g.teraz), r = g.teraz - bylo;
    // Przy procentach pomijam karty za grosze: skok z 5 na 10 groszy to 100%, a nic nie znaczy.
    if (Math.abs(r) < .1 || jed === 'proc' && Math.max(bylo, g.teraz) < 2) continue;
    L.push({ g, s, bylo, r, pr: r / bylo });
  }
  const m = x => jed === 'proc' ? x.pr : x.r;
  L.sort((a, b) => m(b) - m(a));
  return { gora: L.filter(x => x.r > 0).slice(0, 5), dol: L.filter(x => x.r < 0).reverse().slice(0, 5), od: L.length ? Math.min(...L.map(x => x.s)) : od, pelny: L.every(x => x.s - od < 4), n: L.length, pominiete };
}

/* ---------- zestawy ----------
   P: Map(karta → [[od, do], …]) tylko dla jednego zestawu */
export const miales = (P, d) => { let n = 0; for (const L of P.values()) n += L.some(([a, b]) => a <= d && b > d); return n; };
export function schodki(P, od, dzis) {
  const D = new Set([od, dzis]);
  for (const L of P.values()) for (const [a, b] of L) for (const x of [a, b]) if (x > od && x < dzis) D.add(x);
  return [...D].sort((a, b) => a - b).map(d => [d, miales(P, d)]);
}

/* ---------- wykres liniowy ---------- */
const krok = x => { const p = 10 ** Math.floor(Math.log10(x)); return [1, 2, 2.5, 5, 10].map(a => a * p).find(a => a >= x - 1e-9); };
export function skala(lo, hi, odZera) {
  if (hi - lo < hi * .02) { lo -= hi * .03; hi += hi * .03; }
  if (odZera || lo < hi * .4) lo = 0;
  const k = krok((hi - lo) / 3 || 1), a = Math.max(0, Math.floor(lo / k + 1e-9) * k), T = [];
  for (let t = a; t < hi + k * .999; t += k) T.push(t);
  return { a, b: T[T.length - 1], T, k };
}
export const wykresy = {};
const data = (n, rok) => new Date(dataDnia(n) + 'T12:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', ...(rok && { year: 'numeric' }) });
const dataK = (n, dlugo) => new Date(n * 864e5 + 432e5).toLocaleDateString('pl-PL', dlugo ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }).replace('.', '');
export { data };
const wartoscW = (p, d) => { let w = null; for (const x of p) { if (x[0] > d) break; w = x[1]; } return w; };

// serie: [{ kl: klasa, n: nazwa, p: [[dzień, wartość]], sch: czy schodki }]
export function liniowy(id, { serie, f, os, opis, odZera, max }, U) {
  serie = serie.filter(s => s.p.length);
  const W = serie.flatMap(s => s.p.map(x => x[1])), X = [...new Set(serie.flatMap(s => s.p.map(x => x[0])))].sort((a, b) => a - b), od = X[0], dzis = X[X.length - 1], S = skala(Math.min(...W), Math.min(max ?? 1e12, Math.max(...W)), odZera);
  if (max && S.b > max) { S.T = S.T.filter(t => t <= max); if (max - S.T[S.T.length - 1] > S.k * .4) S.T.push(max); S.b = Math.max(S.T[S.T.length - 1], ...W); }
  const x = d => (d - od) / (dzis - od || 1) * 100, y = v => 100 - (v - S.a) / (S.b - S.a) * 100, r = n => n.toFixed(2);
  const sciezka = s => s.p.map(([d, v], i) => i ? (s.sch ? `H${r(x(d))}V${r(y(v))}` : `L${r(x(d))} ${r(y(v))}`) : `M${r(x(d))} ${r(y(v))}`).join('');
  wykresy[id] = { X, od, dzis, serie, x, y, f, i: X.length - 1 };
  const ile = Math.min(4, X.length, dzis - od + 1), znaki = Array.from({ length: ile }, (_, i) => Math.round(od + (dzis - od) * i / (ile - 1 || 1)));
  const T = X.length > 12 ? Array.from({ length: 11 }, (_, i) => X[Math.round((X.length - 1) * i / 10)]) : X;
  return `<div class="wyk">${serie.length > 1 ? `<p class="leg">${serie.map(s => `<span><i class="${s.kl}"></i>${U.esc(s.n)}</span>`).join('')}</p>` : ''}
    <p class="odcz num" id="odcz-${id}" role="status">${odczyt(id)}</p>
    <div class="lin"><div class="oy num">${S.T.map(t => `<span style="top:${r(y(t))}%">${os(t, S.k)}</span>`).join('')}</div>
    <div class="pole" data-wykres="${id}" tabindex="0" role="slider" aria-label="${U.esc(opis)}" aria-valuemin="0" aria-valuemax="${X.length - 1}" aria-valuenow="${X.length - 1}" aria-valuetext="${U.esc(odczyt(id, true))}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${S.T.map(t => `<path class="siat" d="M0 ${r(y(t))}H100"/>`).join('')}${[...serie].reverse().map(s => `<path class="${s.kl}" d="${sciezka(s)}"/>`).join('')}</svg><i class="kurs" style="left:100%"></i>${serie.map((s, i) => `<i class="pkt ${s.kl}" data-s="${i}" style="left:100%;top:${r(y(s.p[s.p.length - 1][1]))}%"></i>`).join('')}</div>
    <div class="ox">${znaki.map((d, i) => `<span style="left:${r(x(d))}%" class="${i ? i === ile - 1 ? 'kon' : '' : 'pocz'}">${dataK(d, dzis - od > 300)}</span>`).join('')}</div></div>
    <details class="tabl"><summary>Pokaż jako tabelę</summary><table class="tb num"><tr><th>Dzień</th>${serie.map(s => `<th>${U.esc(s.n)}</th>`).join('')}</tr>${[...T].reverse().map(d => `<tr><td>${data(d)}</td>${serie.map(s => { const v = wartoscW(s.p, d); return `<td>${v === null ? '–' : f(v)}</td>`; }).join('')}</tr>`).join('')}</table></details></div>`;
}
function odczyt(id, tekst) {
  const w = wykresy[id], d = w.X[w.i], cz = w.serie.map(s => [s, wartoscW(s.p, d)]).filter(x => x[1] !== null), dz = d === nrDnia(Date.now()) ? 'dziś' : data(d);
  if (tekst) return `${dz}: ${cz.map(([s, v]) => `${w.serie.length > 1 ? s.n + ' ' : ''}${w.f(v)}`).join(', ')}`;
  return `<span>${dz}</span>${cz.map(([s, v]) => `<b>${w.serie.length > 1 ? `<i class="${s.kl}"></i>` : ''}${w.f(v)}</b>`).join('')}`;
}
function ustaw(e, i) {
  const id = e.dataset.wykres, w = wykresy[id];
  if (!w || i === w.i && e._byl) return;
  w.i = i; e._byl = true;
  const d = w.X[i];
  e.querySelector('.kurs').style.left = w.x(d) + '%';
  e.classList.toggle('czyt', i < w.X.length - 1);
  e.querySelectorAll('.pkt').forEach(p => { const v = wartoscW(w.serie[p.dataset.s].p, d); p.hidden = v === null; if (v !== null) { p.style.left = w.x(d) + '%'; p.style.top = w.y(v) + '%'; } });
  const o = document.getElementById('odcz-' + id);
  if (o) o.innerHTML = odczyt(id);
  e.setAttribute('aria-valuenow', i); e.setAttribute('aria-valuetext', odczyt(id, true));
}
// Palec albo mysz szuka najbliższego dnia; po puszczeniu wykres wraca do dzisiaj. Strzałki robią to samo z klawiatury.
export function obsluga(o) {
  const pole = e => e.target.closest?.('[data-wykres]'), blisko = (e, p) => {
    const w = wykresy[p.dataset.wykres], b = p.getBoundingClientRect(), d = w.od + (e.clientX - b.left) / b.width * (w.dzis - w.od);
    let n = 0; w.X.forEach((x, i) => { if (Math.abs(x - d) < Math.abs(w.X[n] - d)) n = i; }); ustaw(p, n);
  }, koniec = e => { const p = pole(e); if (p && document.activeElement !== p) ustaw(p, wykresy[p.dataset.wykres].X.length - 1); };
  for (const z of ['pointermove', 'pointerdown']) o.addEventListener(z, e => { const p = pole(e); if (p) blisko(e, p); });
  o.addEventListener('pointerout', e => { const p = pole(e); if (p && !p.contains(e.relatedTarget)) koniec(e); });
  o.addEventListener('focusout', e => { const p = pole(e); if (p) ustaw(p, wykresy[p.dataset.wykres].X.length - 1); });
  o.addEventListener('keydown', e => {
    const p = pole(e), k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -7, PageUp: 7, Home: -1e6, End: 1e6 }[e.key];
    if (p && k) { e.preventDefault(); const w = wykresy[p.dataset.wykres]; ustaw(p, Math.max(0, Math.min(w.X.length - 1, w.i + k))); }
  });
}
// Mały wykres jednej karty, bez osi: pokazuje tylko kształt.
export function iskra(p, od, dzis, teraz) {
  const n = Math.min(24, dzis - od), W = Array.from({ length: n + 1 }, (_, i) => wDniu(p, Math.round(od + (dzis - od) * i / n), dzis, teraz)), a = Math.min(...W), b = Math.max(...W);
  return `<svg class="iskra" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${W.map((v, i) => `${i ? 'L' : 'M'}${(i / n * 100).toFixed(1)} ${(92 - (v - a) / (b - a || 1) * 84).toFixed(1)}`).join('')}"/></svg>`;
}
