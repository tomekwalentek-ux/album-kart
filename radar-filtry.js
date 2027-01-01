// Filtry „Radaru”: co można wybrać, gotowe widoki, rozumienie tekstu („charizard do 200 zł, rosnące”) i zapis filtrów w linku.
// Sama logika, bez ekranu. Ekran jest w radar.js, a obliczenia na cenach w radar-licz.js.
import { norm } from './szukaj.js';

const INF = Infinity;
// Miejsca na suwakach. Skrajne znaczą „bez granicy”.
export const SUW = {
  cena: [0, 10, 20, 30, 40, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, INF],
  m: [-INF, -20, -15, -10, -7, -5, -3, 0, 3, 5, 7, 10, 15, 20, 30, INF],
  k: [-INF, -40, -30, -20, -15, -10, -5, 0, 5, 10, 15, 20, 30, 40, 60, INF],
  r: [-INF, -50, -30, -20, -10, 0, 10, 20, 30, 50, 75, 100, 150, 200, 300, INF]
};
export const OKRES = { m: ['miesiąc', 'Miesiąc'], k: ['kwartał', 'Kwartał'], r: ['rok', 'Rok'] };
// wahania: typowa zmiana w cztery tygodnie, w procentach; szczyt: o ile taniej niż najdrożej w ostatnim roku
export const WAH = [[0, 5, 'do 5%'], [5, 10, '5–10%'], [10, 15, '10–15%'], [15, INF, 'od 15%']];
export const SZCZ = [[-3, INF, 'na szczycie'], [-10, -3, '3–10% niżej'], [-25, -10, '10–25% niżej'], [-40, -25, '25–40% niżej'], [-INF, -40, 'ponad 40% niżej']];
export const SILA = [0, 50, 80, 90];
export const RODZ = { P: 'Pokémony', T: 'Trenerzy i przedmioty', E: 'Energie' };
export const MAM = { tak: 'mam w albumie', nie: 'nie mam', zycz: 'z listy życzeń' };
// dwudziestu najbardziej znanych, według numeru w Pokédexie
export const POP = [6, 25, 197, 150, 151, 94, 384, 249, 133, 196, 700, 9, 3, 149, 130, 143, 658, 448, 487, 282];
const POPS = new Set(POP);

// Rzadkości zebrane w grupy: w bazie ta sama rzadkość bywa zapisana na kilka sposobów
export const RZ = { ir: 'Illustration rare', sir: 'Special illustration rare', ur: 'Ultra Rare', sec: 'Secret Rare', holo: 'Rare Holo', v: 'V, VMAX i VSTAR', hr: 'Hyper rare', sh: 'Shiny', lvx: 'LV.X', r: 'Rare', u: 'Uncommon', c: 'Common', inne: 'Inne' };
const RZM = { 'Illustration rare': 'ir', 'Special illustration rare': 'sir', 'Ultra Rare': 'ur', 'Secret Rare': 'sec', 'Holo Rare': 'holo', 'Rare Holo': 'holo', 'Holo Rare V': 'v', 'Holo Rare VMAX': 'v', 'Holo Rare VSTAR': 'v', 'Hyper rare': 'hr', 'Mega Hyper Rare': 'hr', 'Shiny rare': 'sh', 'Shiny rare V': 'sh', 'Shiny rare VMAX': 'sh', 'Shiny Ultra Rare': 'sh', 'Rare Holo LV.X': 'lvx', Rare: 'r', Uncommon: 'u', Common: 'c' };
export const grupaRz = r => RZM[r] || 'inne';

export const pusty = () => ({ cena: [null, null], okres: 'k', zm: [null, null], sila: 0, wah: [], szcz: [], rok: [null, null], rz: [], zest: [], pok: [], pop: 0, rodz: [], mam: '', eu: 0 });
export const zloz = (...c) => { const f = pusty(); for (const x of c) for (const k in x) if (k in f) f[k] = Array.isArray(x[k]) ? [...x[k]] : x[k]; return f; };
const zakres = (v, [a, b]) => (a === null || v >= a) && (b === null || v <= b), jest = x => x[0] !== null || x[1] !== null;
const wKlasie = (v, L, K) => L.some(i => v >= K[i][0] && v < K[i][1]);

// Gotowe widoki. Liczby przy nich pokazuje sprawdzian, więc nic tu nie obiecuję. Pierwsze zaczynają się od 100 zł,
// bo przy tańszych kartach wysyłka i prowizja zjadały cały zysk. Warunek wzrostu o 5% w kwartał odsiewa nowe zestawy,
// w których nawet karta najsilniejsza na tle podobnych potrafi tanieć.
const ROSNIE = { okres: 'k', zm: [5, null] };
export const WIDOKI = [
  { id: 'sila', n: 'Silne od 100 zł', f: { sila: 80, cena: [100, null], ...ROSNIE }, sort: 'sila' },
  { id: 'moje', n: 'Moje karty', f: { mam: 'tak' }, sort: 'sila' },
  { id: 'rowne', n: 'Silne i spokojne', f: { sila: 80, wah: [0], cena: [100, null], ...ROSNIE }, sort: 'sila' },
  { id: 'pop', n: 'Silne i popularne', f: { sila: 80, pop: 1, cena: [100, null], ...ROSNIE }, sort: 'sila' },
  { id: 'tanie', n: 'Silne do 100 zł', f: { sila: 80, cena: [null, 100], ...ROSNIE }, sort: 'sila' },
  { id: 'rozped', n: 'Rozpędzone', f: { okres: 'k', zm: [20, null] }, sort: 'zmiana' },
  { id: 'nowe', n: 'Nowe zestawy', f: { rok: ['-1', null] }, sort: 'sila' },
  { id: 'spadek', n: 'Mocno przecenione', f: { szcz: [4] }, sort: 'szczyt' },
  { id: 'wsz', n: 'Wszystkie', f: {}, sort: 'sila' }
];
export const widokF = (w, rokT) => { const f = zloz(w.f); if (f.rok[0] === '-1') f.rok[0] = rokT - 1; return f; };
export const klucz = f => { const p = pusty(), o = {}; for (const k in p) { const v = Array.isArray(f[k]) && !['cena', 'zm', 'rok'].includes(k) ? [...f[k]].sort() : f[k]; if (k !== 'okres' && JSON.stringify(v) !== JSON.stringify(p[k])) o[k] = v; } if (o.zm) o.okres = f.okres; return JSON.stringify(o); };

/* ---------- które karty pasują ---------- */
// Grupy filtrów. Każda ma swój bit, dzięki temu przy każdej możliwości widać, ile kart by zostało, gdyby ją wybrać.
export const GRUPY = ['cena', 'zm', 'sila', 'wah', 'szcz', 'rok', 'rz', 'zest', 'pok', 'rodz', 'mam', 'eu', 'q'], BIT = Object.fromEntries(GRUPY.map((g, i) => [g, 1 << i]));
const STALE = BIT.rok | BIT.rz | BIT.zest | BIT.pok | BIT.rodz | BIT.q;
// x: { cena, m, k, r, s, wah, dd, rok, rz, z, dex, rodz, mam, zycz, ek, q }; wynik: bity grup, do których karta nie pasuje
export function maska(f, x) {
  let o = 0;
  if (jest(f.cena) && !(x.cena > 0 && zakres(x.cena, f.cena))) o |= BIT.cena;
  if (jest(f.zm) && !(x[f.okres] === x[f.okres] && zakres(x[f.okres], f.zm))) o |= BIT.zm;
  if (f.sila && !(x.s >= f.sila)) o |= BIT.sila;
  if (f.wah.length && !wKlasie(x.wah, f.wah, WAH)) o |= BIT.wah;
  if (f.szcz.length && !wKlasie(x.dd, f.szcz, SZCZ)) o |= BIT.szcz;
  if (jest(f.rok) && !zakres(x.rok, f.rok)) o |= BIT.rok;
  if (f.rz.length && !f.rz.includes(x.rz)) o |= BIT.rz;
  if (f.zest.length && !f.zest.includes(x.z)) o |= BIT.zest;
  if ((f.pok.length || f.pop) && !x.dex.some(d => f.pok.includes(d) || f.pop && POPS.has(d))) o |= BIT.pok;
  if (f.rodz.length && !f.rodz.includes(x.rodz)) o |= BIT.rodz;
  if (f.mam && !(f.mam === 'tak' ? x.mam : f.mam === 'nie' ? !x.mam : x.zycz)) o |= BIT.mam;
  if (f.eu && !(x.ek > 0)) o |= BIT.eu;
  if (x.q === false) o |= BIT.q;
  return o;
}
export const popularny = dex => dex.some(d => POPS.has(d));
// To, co nie zmienia się w czasie: lata, rzadkość, zestaw, Pokémon i szukany tekst
export const stale = (f, x) => !(maska(f, x) & STALE);
const ln = p => Math.log(1 + p / 100);
// Te same progi dla sprawdzianu na przeszłości, tylko w logarytmach. cena: dzisiejsza cena w złotych, c: ln(cena wtedy / dziś)
export function wtedy(f) {
  const [a, b] = f.zm.map((v, i) => v === null ? i ? INF : -INF : ln(v)), [c, d] = f.cena.map((v, i) => v === null ? i ? INF : -INF : v), zC = jest(f.cena), zZ = jest(f.zm);
  const W = f.wah.map(i => [WAH[i][0] / 100, WAH[i][1] / 100]), S = f.szcz.map(i => [SZCZ[i][0] === -INF ? -INF : ln(SZCZ[i][0]), SZCZ[i][1] === INF ? INF : ln(SZCZ[i][1])]);
  return (P, i, cena, l) => {
    if (f.sila && !(P.s[i] >= f.sila)) return false;
    if (zZ) { const v = P[f.okres][i]; if (!(v >= a && v <= b)) return false; }
    if (zC) { const v = cena * Math.exp(l); if (!(v >= c && v <= d && v > 0)) return false; }
    if (W.length && !W.some(([x, y]) => P.wah[i] >= x && P.wah[i] < y)) return false;
    return !S.length || S.some(([x, y]) => P.dd[i] >= x && P.dd[i] < y);
  };
}

/* ---------- opisy wybranych filtrów ---------- */
const zl = n => n.toLocaleString('pl-PL'), zn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('pl-PL') + '%';
export const opisCeny = ([a, b]) => a === null ? b === null ? 'dowolna' : `do ${zl(b)} zł` : b === null ? `od ${zl(a)} zł` : `${zl(a)}–${zl(b)} zł`;
export const opisLat = ([a, b]) => a === null ? b === null ? 'wszystkie' : `do ${b}` : b === null ? `od ${a}` : a === b ? `${a}` : `${a}–${b}`;
export const opisZmiany = ([a, b]) => a === null ? b === null ? 'dowolna' : `do ${zn(b)}` : b === null ? `od ${zn(a)}` : `od ${zn(a)} do ${zn(b)}`;
// N: nazwy, których nie ma w tym pliku: { zestaw: id → nazwa, pokemon: numer → nazwa }
export function opisy(f, N) {
  const o = [], d = (k, t, v) => o.push({ k, t, v });
  if (f.sila) d('sila', `siła od ${f.sila}`);
  if (jest(f.cena)) d('cena', opisCeny(f.cena));
  if (jest(f.zm)) d('zm', `${OKRES[f.okres][0]} ${opisZmiany(f.zm)}`);
  for (const i of f.wah) d('wah', `wahania ${WAH[i][2]}`, i);
  for (const i of f.szcz) d('szcz', SZCZ[i][2], i);
  if (jest(f.rok)) d('rok', jest(f.rok) && f.rok[0] === f.rok[1] ? `z ${f.rok[0]} roku` : `lata ${opisLat(f.rok)}`);
  if (f.pop) d('pop', 'popularne Pokémony');
  for (const i of f.pok) d('pok', N.pokemon(i), i);
  for (const i of f.rz) d('rz', RZ[i], i);
  for (const i of f.zest) d('zest', N.zestaw(i), i);
  for (const i of f.rodz) d('rodz', RODZ[i], i);
  if (f.mam) d('mam', MAM[f.mam]);
  if (f.eu) d('eu', 'drożeje też w Europie');
  return o;
}
export function usun(f, k, v) {
  const g = zloz(f), p = pusty();
  if (v !== undefined && Array.isArray(p[k]) && !p[k].length) g[k] = g[k].filter(x => String(x) !== String(v)); else g[k] = p[k];
  return g;
}

/* ---------- zwykły tekst ---------- */
// „charizard do 200 zł rosnące”, „stabilne z lat 2003–2007”, „których nie mam poniżej stu złotych”. Co rozumiem, zamieniam na filtr,
// a resztę (nazwa, zestaw, ilustrator) oddaję zwykłej wyszukiwarce.
const SLOWNIE = { piecdziesiat: 50, piecdziesieciu: 50, sto: 100, stu: 100, dwiescie: 200, dwustu: 200, trzysta: 300, trzystu: 300, czterysta: 400, czterystu: 400, piecset: 500, pieciuset: 500, tysiac: 1000, tysiaca: 1000, 'dwa tysiace': 2000, 'dwoch tysiecy': 2000, 'piec tysiecy': 5000, 'pieciu tysiecy': 5000 };
const LI = `(\\d{1,3}(?: \\d{3})+|\\d+|${Object.keys(SLOWNIE).sort((a, b) => b.length - a.length).join('|')})`, ZL = '(?:\\s*(zlotych|zlote|zloty|zl|pln)(?![a-z]))', W0 = '(?<![a-z0-9])', W1 = '(?![a-z0-9])';
const licz = s => s in SLOWNIE ? SLOWNIE[s] : Number(s.replace(/ /g, '')), rok_ = (n, teraz) => n >= 1996 && n <= teraz + 1;
const re = s => new RegExp(W0 + s, 'g');
const SLOWA = [
  ['(?:mocno|szybko|najszybciej|ostro) (?:rosn|drozej)[a-z]*', { zm: [20, null] }, 'zm'],
  ['(?:rosn|rosl|drozej|zyskuj)[a-z]*|w gore|na plusie', { zm: [5, null] }, 'zm'],
  ['(?:spadaj|spadl|taniej|stanial|traca)[a-z]*|w dol|na minusie', { zm: [null, -5] }, 'zm'],
  ['male (?:wahania|ryzyko)|(?:stabiln|spokojn|rown|bezpieczn)[a-z]*', { wah: [0] }, 'wah'],
  ['duze (?:wahania|ryzyko)|(?:ryzykown|skacz|skacza)[a-z]*', { wah: [3] }, 'wah'],
  ['(?:na|przy|blisko) szczy[a-z]*|rekordow[a-z]*', { szcz: [0] }, 'szcz'],
  ['po (?:duzym )?spadku|po przecenie|(?:mocno )?(?:przecenion|wyprzedan)[a-z]*', { szcz: [3, 4] }, 'szcz'],
  ['(?:naj)?siln[a-z]*(?: trend[a-z]*)?', { sila: 80 }, 'sila'],
  ['popularn[a-z]*(?: pokemon[a-z]*)?|najbardziej znan[a-z]*', { pop: 1 }, 'pop'],
  ['(?:(?:ktorych|ktorej) )?(?:jeszcze )?nie mam|brakuj[a-z]*', { mam: 'nie' }, 'mam'],
  ['(?:z )?(?:mojej )?list[ya] zyczen', { mam: 'zycz' }, 'mam'],
  ['(?:z )?mojego albumu|(?:ktore )?mam|moje|moich|moja', { mam: 'tak' }, 'mam'],
  ['(?:tez )?w europie(?: tez)?', { eu: 1 }, 'eu']
];
const OKR = [['(?:w|przez|za|na) (?:ostatni[a-z]* )?miesi[a-z]*|miesiecznie', 'm'], ['(?:w|przez|za|na) (?:ostatni[a-z]* )?kwarta[a-z]*|kwartalnie', 'k'], ['(?:w|przez|za|na) (?:ostatni[a-z]* )?rok(?:u)?|rocznie', 'r']];
const PUSTE = /(?<![a-z0-9])(?:karty|karta|karte|kart|pokemony|pokemon|pokemona|pokaz|znajdz|szukam|chce|ktore|ktora|cena|ceny|cenie|w|z|ze|i|oraz|za|do|od|na|lat|lata|roku|rok|a|ale|tylko|wszystkie|te|co|sie|przez|najlepiej|najbardziej|mocno|trend|trendy|trendem|zestaw|zestawy|zestawu|zestawow|seria|serie|serii)(?![a-z0-9])/g;

// wynik: { f: filtry z tekstu, cz: [{ k, v, t: fragment tekstu }], reszta }
export function zTekstu(tekst, teraz = new Date().getFullYear()) {
  let t = norm(tekst); const rowne = t.length === tekst.length, zr = rowne ? tekst : t, f = {}, cz = [];
  const zjedz = (m, k, x) => { Object.assign(f, x); const o = { k, a: m.index, b: m.index + m[0].length }; cz.push(o); t = t.slice(0, m.index) + '\u0001'.repeat(m[0].length) + t.slice(o.b); };
  const raz = (w, r) => { for (const m of t.matchAll(re(w))) { if (r(m)) return true; } return false; };
  const lata = (m, a, b) => { zjedz(m, 'rok', { rok: [a, b] }); return true; }, cena = (m, a, b) => { zjedz(m, 'cena', { cena: [a, b] }); return true; };
  // od 50 do 200 zł, 50–200 zł, 2016–2019
  raz(`(?:(?:od|miedzy|za|z|lata|z lat|lat) )?${LI}${ZL}?\\s*(?:do|a|i|-|–)\\s*${LI}${ZL}?${W1}`, m => { const a = licz(m[1]), b = licz(m[3]), y = !m[2] && !m[4]; if (!(a < b || y && a === b)) return false; return y && rok_(a, teraz) && rok_(b, teraz) ? lata(m, a, b) : y && !/(?:od|miedzy)/.test(m[0]) ? false : cena(m, a, b); });
  raz(`(?:do|ponizej|max|maks|maksymalnie|najwyzej|pod|tansz[a-z]* niz|nie drozsz[a-z]* niz) ${LI}${ZL}?${W1}`, m => { const a = licz(m[1]); return !m[2] && rok_(a, teraz) ? lata(m, null, a) : cena(m, f.cena?.[0] ?? null, a); });
  raz(`(?:od|powyzej|ponad|min|minimum|co najmniej|drozsz[a-z]* niz) ${LI}${ZL}?${W1}`, m => { const a = licz(m[1]); return !m[2] && rok_(a, teraz) ? lata(m, a, f.rok?.[1] ?? null) : cena(m, a, f.cena?.[1] ?? null); });
  // „mam 200 zł”, „za 200 zł”, samo „200 zł” to budżet; „około 200 zł” to przedział
  if (!f.cena) raz(`(?:okolo|ok|mniej wiecej) ${LI}${ZL}${W1}`, m => { const a = licz(m[1]); return cena(m, Math.round(a * .7), Math.round(a * 1.3)); }) || raz(`(?:(?:mam|za|w cenie|budzet) )?${LI}${ZL}${W1}`, m => cena(m, null, licz(m[1])));
  raz('sprzed (\\d{4})(?: roku)?' + W1, m => lata(m, null, +m[1] - 1));
  raz('(?:po) (\\d{4})(?: roku)?' + W1, m => rok_(+m[1], teraz) && lata(m, +m[1] + 1, null));
  if (!f.rok) raz('(?:(?:z|rok|roku|lata|z lat) )?((?:199|20[0-3])\\d)(?: roku)?' + W1, m => rok_(+m[1], teraz) && lata(m, +m[1], +m[1]));
  if (!f.rok) raz('now[a-z]{1,3}' + W1, m => lata(m, teraz - 1, null)) || raz('(?:stare|stary|stara|starych|starego|starsze|starszych|najstarsz[a-z]*|vintage|retro)' + W1, m => lata(m, null, 2010));
  if (!f.cena) raz('tani[a-z]{0,2}' + W1, m => cena(m, null, 50)) || raz('drogi[a-z]{0,2}' + W1, m => cena(m, 500, null));
  for (const [w, x, k] of SLOWA) if (!(k in f)) raz(`(?:${w})${W1}`, m => { zjedz(m, k, x); return true; });
  for (const [w, o] of OKR) if (raz(`(?:${w})${W1}`, m => { zjedz(m, 'zm', { okres: o }); return true; })) break;
  // dwa okresy filtra zmiany mają różne skale: „rosnące w miesiąc” to od 3%, a w rok od 20%
  if (f.okres && f.zm) { const s = { m: [3, 10], k: [5, 20], r: [20, 50] }[f.okres], [a, b] = f.zm; f.zm = a !== null ? [a >= 20 ? s[1] : s[0], null] : [null, b === null ? null : -s[0]]; }
  const reszta = [...t.replace(PUSTE, x => '\u0001'.repeat(x.length))].map((c, i) => c === '\u0001' ? ' ' : zr[i]).join('').replace(/[,.;:]+(?=\s|$)|(?<=^|\s)[,.;:–-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { f, cz: cz.map(c => ({ k: c.k, t: zr.slice(c.a, c.b), a: c.a, b: c.b })), reszta };
}

/* ---------- link ---------- */
const para = ([a, b]) => `${a ?? ''}..${b ?? ''}`, zPary = s => { const m = /^(-?[\d.]*)\.\.(-?[\d.]*)$/.exec(s); return m ? [m[1], m[2]].map(x => x === '' || !Number.isFinite(+x) ? null : +x) : [null, null]; };
export function doLinku(f, sort, q = '') {
  const p = new URLSearchParams(); if (q) p.set('q', q); if (f.sila) p.set('sila', f.sila); if (jest(f.cena)) p.set('cena', para(f.cena)); if (jest(f.zm)) p.set('zm', f.okres + para(f.zm));
  for (const k of ['wah', 'szcz', 'rz', 'zest', 'pok', 'rodz']) if (f[k].length) p.set(k, f[k].join('~'));
  if (jest(f.rok)) p.set('rok', para(f.rok)); if (f.pop) p.set('pop', 1); if (f.mam) p.set('mam', f.mam); if (f.eu) p.set('eu', 1); if (sort && sort !== 'sila') p.set('sort', sort);
  return p.toString();
}
export function zLinku(s) {
  const p = new URLSearchParams(s), f = pusty(), L = k => (p.get(k) || '').split('~').filter(Boolean), nr = (k, n) => L(k).map(Number).filter(x => Number.isInteger(x) && x >= 0 && x < n);
  f.sila = Math.min(99, Math.max(0, +p.get('sila') || 0)); f.cena = zPary(p.get('cena') || ''); f.rok = zPary(p.get('rok') || ''); f.wah = nr('wah', WAH.length); f.szcz = nr('szcz', SZCZ.length); f.pok = nr('pok', 2000);
  const z = p.get('zm') || ''; if (/^[mkr]/.test(z)) { f.okres = z[0]; f.zm = zPary(z.slice(1)); }
  f.rz = L('rz').filter(x => x in RZ); f.zest = L('zest').slice(0, 60); f.rodz = L('rodz').filter(x => x in RODZ); f.pop = p.get('pop') ? 1 : 0; f.eu = p.get('eu') ? 1 : 0; f.mam = p.get('mam') in MAM ? p.get('mam') : '';
  return { f, sort: p.get('sort') || 'sila', q: (p.get('q') || '').slice(0, 80) };
}
