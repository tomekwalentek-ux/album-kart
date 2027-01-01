// Rysunki „Radaru”: sprawdzian, słupki przy suwakach, mapa kart, mapa zestawów, siła trendu i trzy trendy na stronie karty.
// Dostają gotowe liczby, niczego same nie liczą ani nie pobierają.
import { proc as pr } from './radar-licz.js';

export const zn = (n, m = 0) => { const v = m ? Math.round(n * 10) / 10 : Math.round(n); return v === 0 ? '0%' : (v > 0 ? '+' : '−') + Math.abs(v).toLocaleString('pl-PL') + '%'; };
export const klZm = n => Math.round(n) > 0 ? 'zg' : Math.round(n) < 0 ? 'zd' : '';
const f = v => v.toFixed(2), linia = P => P.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

/* ---------- kształt ceny z ostatniego roku ---------- */
export function iskra(L, a, T, n = 27) {
  const W = []; for (let i = Math.max(0, T - n); i < T; i++) { const v = L[a + i]; if (v === v) W.push([i, v]); }
  if (W.length < 3) return '<span class="iskra"></span>';
  const x0 = Math.max(0, T - n), lo = Math.min(...W.map(w => w[1])), hi = Math.max(...W.map(w => w[1]));
  return `<svg class="iskra" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${linia(W.map(([i, v]) => [(i - x0) / (T - 1 - x0) * 100, 92 - (v - lo) / (hi - lo || 1) * 84]))}"/></svg>`;
}

/* ---------- sprawdzian: co było potem ---------- */
// O: wyniki z radar-licz.sprawdz dla miesiąca, kwartału i pół roku; czas na osi jest w prawdziwych proporcjach
const CZAS = [4, 13, 26], XP = CZAS.map(t => t / 26 * 100);
export function potem(O, { duzy = false, sam = false } = {}) {
  const K = O.map((o, j) => o && { x: XP[j], w: o.w.map(pr), a: pr(o.wsz) }).filter(Boolean); if (!K.length) return '';
  const W = [0, ...K.flatMap(k => [...(duzy ? k.w : [k.w[1]]), ...(sam ? [] : [k.a])])]; let lo = Math.min(...W), hi = Math.max(...W); const zap = (hi - lo) * .08 || 1; lo -= zap; hi += zap;
  const y = v => (hi - v) / (hi - lo) * 100, l = g => linia([[0, y(0)], ...K.map(k => [k.x, y(g(k))])]);
  const ust = [5, 10, 20, 25, 50, 100].find(u => (hi - lo) / u <= 4.6) || 200, S = []; if (duzy) for (let v = Math.ceil(lo / ust) * ust; v <= hi; v += ust) if (v) S.push(v);
  return `<div class="rdw-p${duzy ? ' duzy' : ''}" aria-hidden="true">${S.map(v => `<span class="num" style="top:${f(y(v))}%">${zn(v)}</span>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none">${S.map(v => `<path class="siat" d="M0 ${f(y(v))}H100"/>`).join('')}${duzy ? `<path class="pas" d="${linia([[0, y(0)], ...K.map(k => [k.x, y(k.w[2])]), ...[...K].reverse().map(k => [k.x, y(k.w[0])])])}Z"/>` : ''}<path class="oz" d="M0 ${f(y(0))}H100"/>${sam ? '' : `<path class="wsz" d="${l(k => k.a)}"/>`}<path class="te" d="${l(k => k.w[1])}"/></svg>${K.map(k => `<i style="left:${f(k.x)}%;top:${f(y(k.w[1]))}%"></i>`).join('')}</div>`;
}

/* ---------- słupki przy suwaku ---------- */
// B: liczba kart w każdym przedziale; od, do: wybrane przedziały
export function slupki(B, od, do_) {
  const mx = Math.max(1, ...B); let a = '', b = '';
  B.forEach((n, i) => { if (!n) return; const h = Math.max(.03, n / mx), d = `M${(i + .08).toFixed(2)} 1V${(1 - h).toFixed(3)}h.84V1z`; if (i >= od && i < do_) a += d; else b += d; });
  return `<path class="poza" d="${b}"/><path class="wyb" d="${a}"/>`;
}

/* ---------- mapa: zmiana ceny i wahania ---------- */
// Skala zmian jest liniowa do 10%, a dalej coraz ciaśniejsza, żeby zmieściły się i spadki o 30%, i wzrosty o 300%
const ost = v => Math.asinh(v / 12), odO = y => Math.sinh(y) * 12;
export const OS_Y = { m: [-20, 30], k: [-35, 90], r: [-40, 400] };
export function skalaMapy(okres, w, h, lewy = 46, dol = 30) {
  const [a, b] = OS_Y[okres], ya = ost(a), yb = ost(b), X1 = Math.sqrt(40), gora = 10, prawy = 8, W = w - lewy - prawy, H = h - gora - dol;
  return { lewy, gora, W, H, x: v => lewy + Math.min(1, Math.sqrt(Math.max(0, v)) / X1) * W, y: v => gora + (yb - Math.min(yb, Math.max(ya, ost(v)))) / (yb - ya) * H, TX: [1, 5, 10, 20, 40], TY: [-30, -20, -10, 0, 10, 20, 50, 100, 200, 400].filter(v => v >= a && v <= b) };
}
// punkty: [[wahania, zmiana, rodzaj 0 tło / 1 pasuje / 2 moja]]
export function maluj(cv, punkty, okres, kol, wyb) {
  const r = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return null;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const c = cv.getContext('2d'), S = skalaMapy(okres, w, h); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.font = '13px Cabin, sans-serif'; c.lineWidth = 1;
  for (const v of S.TY) { const y = Math.round(S.y(v)) + .5; c.strokeStyle = v ? kol.siatka : kol.os; c.beginPath(); c.moveTo(S.lewy, y); c.lineTo(w - 4, y); c.stroke(); c.fillStyle = kol.tekst; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(zn(v), S.lewy - 7, y); }
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; for (const v of S.TX) { const x = S.x(v); c.strokeStyle = kol.siatka; c.beginPath(); c.moveTo(Math.round(x) + .5, S.gora); c.lineTo(Math.round(x) + .5, S.gora + S.H); c.stroke(); c.fillStyle = kol.tekst; c.fillText(v + '%', Math.min(x, w - 16), h - 10); }
  const kropka = (x, y, p) => { c.beginPath(); c.arc(x, y, p, 0, 7); c.fill(); };
  c.fillStyle = kol.tlo; for (const [a, b, t] of punkty) if (!t) kropka(S.x(a), S.y(b), 1.7);
  c.globalAlpha = .62; c.fillStyle = kol.karta; for (const [a, b, t] of punkty) if (t === 1) kropka(S.x(a), S.y(b), 3.2); c.globalAlpha = 1;
  for (const [a, b, t] of punkty) if (t === 2) { c.fillStyle = kol.obrys; kropka(S.x(a), S.y(b), 5.6); c.fillStyle = kol.moja; kropka(S.x(a), S.y(b), 4); }
  if (wyb) { c.strokeStyle = kol.wybrana; c.lineWidth = 3; c.beginPath(); c.arc(S.x(wyb[0]), S.y(wyb[1]), 9, 0, 7); c.stroke(); }
  return S;
}

/* ---------- zestawy: kolor mówi, co drożeje ---------- */
const PELNY = { m: 8, k: 25, r: 80 };
export const cieplo = (v, okres) => `style="--t:${Math.round(Math.min(1, Math.abs(v) / PELNY[okres]) * 45)}" class="${klZm(v) || 'zero'}"`;

/* ---------- siła trendu w praktyce ---------- */
// piec: wyniki dla pięciu części rankingu, od najsłabszej; każdy słupek to typowa zmiana po kwartale
export function piatki(piec) {
  const W = piec.map(o => o ? pr(o.w[1]) : 0), lo = Math.min(0, ...W), hi = Math.max(0, ...W), R = hi - lo || 1;
  return `<div class="rdq${lo < 0 ? ' min' : ''}" style="--zz:${f(hi / R)}">${W.map((v, i) => `<div><span class="num ${klZm(v)}" style="--a:${f((hi - Math.max(0, v)) / R * 100)}%;--h:${f(Math.abs(v) / R * 100)}%"><i></i><b>${piec[i] ? zn(v) : '–'}</b></span><small class="num">${i * 20}–${i * 20 + 20}</small></div>`).join('')}</div>`;
}

/* ---------- trzy trendy jako widełki ---------- */
// T: [[nazwa, [minimalny, optymalny, maksymalny]]], wspólna skala, żeby było widać, jak rośnie niepewność
// pr: próg opłacalności w procentach, kreska na wszystkich wierszach
export function widelki(T, pr = null) {
  const s = v => Math.asinh(v / 25), lo = Math.min(0, ...T.map(t => s(t[1][0]))), pk = pr !== null && pr <= 200, hi = Math.max(0, pk ? s(pr) : 0, ...T.map(t => s(t[1][2]))), x = v => f((s(v) - lo) / (hi - lo || 1) * 100);
  return `<table class="rdv num"><thead class="sr"><tr><th>Okres</th><th>Trend minimalny</th><th>Trend optymalny</th><th>Trend maksymalny</th></tr></thead><tbody>${T.map(([n, [a, b, c]]) => `<tr><th scope="row">${n}</th><td class="${klZm(a)}">${zn(a)}</td><td class="rdv-b"><span class="sr">${zn(b)}</span><span class="rdv-t" aria-hidden="true"><em style="left:${x(0)}%"></em><i style="left:${x(a)}%;right:${f(100 - x(c))}%"></i>${pk ? `<s style="left:${x(pr)}%"></s>` : ''}<b style="left:${x(b)}%"></b><u style="left:${x(b)}%">${zn(b)}</u></span></td><td class="${klZm(c)}">${zn(c)}</td></tr>`).join('')}</tbody></table>`;
}
