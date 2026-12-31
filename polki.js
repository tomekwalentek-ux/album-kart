// Obrotowe półki: boostery i boxy po lewej, akcesoria po prawej, w wolnym miejscu obok treści. Na węższych ekranach ta sama półka stoi w Zakupach.
// Rusza się zawsze tylko jedno miejsce naraz. Ruch staje, gdy ktoś czyta półkę, pisze, ma otwarte okno albo go zatrzyma, a system prosi o mniej ruchu.
const MIN = 1520, CO = 4800, spokoj = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const E = {}; // półki na stronie: nazwa -> { el, L: lista rzeczy, w: co stoi w miejscach, i: następna rzecz, m: następne miejsce }
let tryb = 'ruch', dane = () => ({}), zegar = 0, czyja = 0, zmiana = () => { };
export const szeroko = () => innerWidth >= MIN && tryb !== 'nie';

/* ---------- rysunki: proste bryły i opakowania z ilustracją karty, bez udawania prawdziwego opakowania ---------- */
const scianki = (przod, bok = '') => `<i class="pr">${przod}</i><i class="bo">${bok}</i><i class="go"></i>`;
const RYS = {
  booster: x => `<span class="ob3 paczka">${x.obraz}<em>${esc(x.nazwa)}</em></span>`,
  blister: x => `<span class="ob3 blister"><span class="paczka">${x.obraz}</span><em>${esc(x.nazwa)}</em></span>`,
  bryla: x => `<span class="ob3 bryla ${x.ksztalt}">${scianki(`${x.obraz}<em>${esc(x.nazwa)}</em>`, `<em>${esc(x.nazwa)}</em>`)}</span>`,
  koszulki: x => `<span class="ob3 kosz"><u></u><u></u><span>${x.obraz}</span></span>`,
  toploadery: x => `<span class="ob3 topl"><span>${x.obraz}</span></span>`,
  magnes: x => `<span class="ob3 magn"><span>${x.obraz}</span></span>`,
  strony: x => `<span class="ob3 stro">${(x.obrazy || []).slice(0, 9).map(o => `<span>${o}</span>`).join('')}</span>`,
  albumy: x => `<span class="ob3 bryla klas">${scianki(`<em>${esc(x.podpis || 'Holoklaser')}</em>`)}</span>`,
  pudelka: x => `<span class="ob3 bryla pude">${scianki(x.obraz)}</span>`,
};
// Prawdziwe zdjęcie zastępuje rysunek tylko wtedy, gdy mamy do niego prawo. b = zdjęcie na białym tle, więc stoi na białej karcie.
const foto = f => `<span class="ob3 foto${f.biale ? ' biale' : ''}"><img class="fot" data-fot="${esc(f.klucz)}" src="${esc(f.src)}" alt="" decoding="async"></span>`;
const rzecz = x => `<span class="wrz" style="--k:${x.kolor}">${x.foto ? foto(x.foto) : (RYS[x.rys] || RYS.bryla)(x)}</span>`;
export const rysunek = x => `<span class="scena" aria-hidden="true">${rzecz(x)}</span>`;
// Podpis pod półką: skąd są obrazki
export function przypis(L) { const zr = [...new Set(L.map(x => x.foto?.zrodlo).filter(Boolean))], t = [L.some(x => !x.foto) ? 'rysunki poglądowe' : '', zr.length ? 'zdjęcia: ' + zr.join(', ') : '', 'ceny bez dostawy'].filter(Boolean).join(', '); return `<small>${esc(t[0].toUpperCase() + t.slice(1))}</small>`; }
const podpis = x => `<b>${esc(x.nazwa)}</b><small>${esc(x.opis)}</small><strong class="num">${esc(x.cena)}</strong>`;
const nazwij = x => esc(`${x.nazwa}, ${x.opis}, ${x.cena}`);
const miejsce = x => `<button type="button" class="slot" ${x.a} aria-label="${nazwij(x)}"><span class="scena">${rzecz(x)}</span><span class="deska"></span><span class="pod">${podpis(x)}</span></button>`;

function postaw(p, n) { // rysuje całą półkę od nowa, gdy zmieniła się lista albo liczba miejsc
  p.w = p.L.slice(0, n); p.i = p.w.length % Math.max(1, p.L.length); p.m = 0; p.el.querySelector('.sloty').innerHTML = p.w.map(miejsce).join('');
}
// obrót: stara rzecz odjeżdża w głąb, nowa wjeżdża z drugiej strony
function obroc(p) {
  if (!p.el.isConnected || p.L.length <= p.w.length) return false;
  let x, k = 0; do { x = p.L[p.i]; p.i = (p.i + 1) % p.L.length; } while (p.w.includes(x) && ++k < p.L.length); if (p.w.includes(x)) return false;
  const m = p.m, s = p.el.querySelectorAll('.slot')[m]; if (!s) return false; p.m = (m + 1) % p.w.length; p.w[m] = x;
  const sc = s.querySelector('.scena'), pod = s.querySelector('.pod'), st = sc.querySelector('.wrz:last-child'); st.classList.add('out'); pod.classList.add('zm');
  sc.insertAdjacentHTML('beforeend', rzecz(x)); sc.lastElementChild.classList.add('in');
  setTimeout(() => { pod.innerHTML = podpis(x); pod.classList.remove('zm'); }, 260);
  // kto celował w poprzednią rzecz, ten ją jeszcze otworzy: przycisk zmienia się dopiero po obrocie
  setTimeout(() => { const t = document.createElement('template'); t.innerHTML = `<button ${x.a} aria-label="${nazwij(x)}"></button>`; for (const a of [...s.attributes]) if (a.name.startsWith('data-')) s.removeAttribute(a.name); for (const a of t.content.firstChild.attributes) s.setAttribute(a.name, a.value); }, 640);
  setTimeout(() => { st.remove(); sc.lastElementChild?.classList.remove('in'); }, 720); return true;
}
// chwila spokoju po dotknięciu i przewijaniu
let dotyk = 0; for (const n of ['pointerdown', 'scroll']) addEventListener(n, () => { dotyk = Date.now(); }, { passive: true, capture: true });
const zajety = () => Date.now() - dotyk < 2500 || document.hidden || spokoj.matches || tryb !== 'ruch' || document.querySelector('dialog[open]') || document.activeElement?.matches('input,textarea,select') || document.querySelector('.polka:hover,.polka :focus-visible');
const widac = p => { const r = p.el.getBoundingClientRect(); return p.el.isConnected && r.height > 0 && r.bottom > 80 && r.top < innerHeight; };
function takt() { if (zajety()) return; const W = Object.values(E).filter(widac); for (let k = 0; k < W.length; k++) if (obroc(W[czyja++ % W.length])) return; }

/* ---------- półki po bokach ---------- */
// ten sam zestaw rzeczy zostaje na miejscach, nawet gdy w tle dojdą nowe ceny
const klucz = L => L.map(x => x.id + x.cena + x.opis + x.obraz.length + x.obraz.slice(-160, -60) + (x.foto?.src || '')).join('|');
function ustaw(nazwa, el, L, n) {
  const p = E[nazwa] ||= {}, k = klucz(L) + n; if (p.el === el && p.k === k) return; const stare = p.el === el && p.w?.length === n && p.L[0]?.id === L[0]?.id ? p.w.map(x => L.findIndex(y => y.id === x.id)) : []; Object.assign(p, { el, L, k }); el.hidden = !L.length; if (!L.length) return;
  postaw(p, n); if (stare.length && !stare.includes(-1)) { p.w = stare.map(i => L[i]); p.el.querySelector('.sloty').innerHTML = p.w.map(miejsce).join(''); }
}
const IK = { ruch: '<path d="M8 5v14M16 5v14"/>', stoj: '<path d="M8 5l11 7-11 7z"/>' };
const stopB = () => `<button type="button" class="pstop ik" data-polki="${tryb === 'ruch' ? 'stoj' : 'ruch'}" aria-label="${tryb === 'ruch' ? 'Zatrzymaj ruch półek' : 'Włącz ruch półek'}" title="${tryb === 'ruch' ? 'Zatrzymaj' : 'Włącz ruch'}"><svg viewBox="0 0 24 24" aria-hidden="true">${IK[tryb] || IK.stoj}</svg></button>`, ukryjB = '<button type="button" class="pstop" data-polki="nie" aria-label="Ukryj półki">Ukryj</button>';
const wpisz = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } };
// Półka jedzie razem ze stroną spod okładki, a potem zatrzymuje się pod nagłówkiem (position: sticky w bocznym pasie).
export function odswiez() {
  if (!szeroko()) { for (const s of ['lewa', 'prawa']) if (E[s]) { E[s].el.parentNode.remove(); delete E[s]; } return; }
  const D = dane(), bar = document.querySelector('.bar').offsetHeight, kiesz = [...document.querySelectorAll('.kiesz,.gab')].find(e => e.offsetHeight), gora = (kiesz ? kiesz.getBoundingClientRect().bottom : document.querySelector('main').getBoundingClientRect().top) + scrollY + 16;
  const wolne = (document.documentElement.clientWidth - 1208) / 2, W = Math.min(250, wolne - 30), wys = innerHeight - bar - 32, H = wys - 112, n = Math.max(1, Math.min(4, Math.floor(H / 205)));
  const zo = Math.max(.7, Math.min(1.35, (H / n - 80) / 140, (W - 24) / 140));
  for (const [s, t, L] of [['lewa', D.tytulL, D.lewa], ['prawa', D.tytulP, D.prawa]]) {
    let el = E[s]?.el; if (!el) { const pas = document.createElement('div'); pas.className = 'pas-b ' + s; el = document.createElement('aside'); el.className = 'polka bok'; el.innerHTML = '<div class="pnag"></div><div class="sloty"></div><div class="dol"></div>'; pas.append(el); document.body.append(pas); }
    const pas = el.parentNode; pas.style.cssText = `top:${gora}px;width:${W}px;${s === 'lewa' ? 'left' : 'right'}:${Math.round((wolne - W) / 2 - 5)}px`; el.style.cssText = `top:${bar + 16}px;height:${wys}px;--zo:${zo.toFixed(2)}`; el.setAttribute('aria-label', t);
    wpisz(el.children[0], `<b>${esc(t)}${D.reklama ? ' <i class="rek">reklama</i>' : ''}</b>${s === 'lewa' && !spokoj.matches ? stopB() : ''}`); wpisz(el.children[2], s === 'lewa' ? ukryjB : przypis([...(D.lewa || []), ...(D.prawa || [])]));
    ustaw(s, el, L || [], n);
  }
}
/* ---------- półka w Zakupach, gdy po bokach nie ma miejsca ---------- */
export function wSrodku(el, L) {
  if (!el) return; if (szeroko() || tryb === 'nie' || !L.length) { el.hidden = true; delete E.srodek; return; }
  if (!el.firstElementChild) el.innerHTML = '<div class="sloty"></div><div class="dol"></div>'; wpisz(el.lastElementChild, `${przypis(L)}${spokoj.matches ? '' : stopB()}${ukryjB}`);
  ustaw('srodek', el, L, innerWidth < 600 ? 2 : innerWidth < 900 ? 3 : 5);
}
export const ustawTryb = t => { tryb = t || 'ruch'; };
export function start(o) { dane = o.dane; zmiana = o.zmiana; tryb = o.tryb || 'ruch'; clearInterval(zegar); zegar = setInterval(takt, CO); let r = 0; addEventListener('resize', () => { clearTimeout(r); r = setTimeout(zmiana, 150); }); }
