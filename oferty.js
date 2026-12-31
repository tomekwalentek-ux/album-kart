// Ceny boosterów i boxów z polskich sklepów, jak w porównywarce: zestaw, rodzaj produktu, sklep, cena, link.
// Zbiera je zadanie „Ceny ze sklepów” (folder narzedzia/oferty) i zapisuje w gałęzi "dane" repozytorium.
const ADRES = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane/oferty.json', WAZNE = 2 * 36e5;
// rodzaj: [nazwa, ile boosterów w środku (0 = nie przeliczam)]
export const TYPY = { booster: ['Booster', 1], box: ['Booster box', 36], pol: ['Pół boxa', 18], etb: ['Elite Trainer Box', 0], bundle: ['Booster Bundle', 6], blister3: ['3-Pack Blister', 3], blister: ['Blister', 0], bnb: ['Build & Battle', 0], etbpc: ['ETB Pokémon Center', 0] };
let D = null, pobrano = 0, proba = 0, trwa = null;

// Gdyby zadanie zbierające ceny stanęło, stare ceny znikną po dwóch tygodniach i zostaną same linki do wyszukiwarek.
const STARE = 14 * 864e5;
const dobre = d => d?.v === 1 && d.o && d.s && Date.now() - Date.parse(d.t) < STARE ? d : null;
export function zPamieci(ls) { const x = ls.get('oferty'); if (dobre(x?.d)) { D = x.d; pobrano = x.t; } }
// Zwraca true, gdy przyszły nowe ceny.
export function wczytaj(ls, wymus = false, teraz = Date.now()) {
  if (trwa) return trwa; if (!wymus && (D?.a && teraz - pobrano < WAZNE || teraz - proba < 6e4)) return Promise.resolve(false); proba = teraz;
  trwa = (async () => { try { const r = await fetch(ADRES, { cache: 'no-cache' }); if (!r.ok) return false; const d = dobre(await r.json()); if (!d) return false; const nowe = d.t !== D?.t; D = d; pobrano = Date.now(); ls.set('oferty', { t: pobrano, d }); return nowe; } catch { return false; } finally { trwa = null; } })();
  return trwa;
}
export const jest = () => !!D, ileSklepow = () => D ? Object.keys(D.s).length : 0, kiedy = () => D ? new Date(D.t) : null;
export const typy = id => Object.keys(TYPY).filter(t => D?.o[id]?.[t]?.length);
export const od = (id, t) => D?.o[id]?.[t]?.[0]?.[1] ?? null;
// stan: 1 dostępny, 2 przedsprzedaż, 0 sklep nie podaje
export const dla = (id, t) => (D?.o[id]?.[t] || []).map(([s, cena, url, stan]) => ({ sklep: D.s[s]?.[0] || s, cena, url, stan }));
// akcesoria: najtańsza oferta każdego sklepu, z nazwą produktu
export const akc = r => (D?.a?.[r] || []).map(([s, cena, url, stan, nazwa]) => ({ sklep: D.s[s]?.[0] || s, cena, url, stan, nazwa }));
// zdjęcie produktu od sklepu, który się na to zgodził (program zbiera je tylko z takich sklepów)
export const zdjecie = k => { const x = D?.f?.[k]; return x && /^https:/.test(x[0]) ? { p: x[0], z: D.s[x[1]]?.[0] || x[1], b: 1 } : null; };
export const zaBooster = (t, cena) => TYPY[t]?.[1] > 1 ? cena / TYPY[t][1] : 0;
const srodek = a => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
// Okazja: dostępny produkt wyraźnie tańszy niż w pozostałych sklepach (co najmniej trzy inne sklepy, od 12% do 50% poniżej środkowej ceny reszty; większa różnica to zwykle pomyłka w danych).
export function okazje(ile = 6, prog = .12) {
  const O = []; if (!D) return O;
  for (const [id, T] of Object.entries(D.o)) for (const [t, L] of Object.entries(T)) { const d = L.filter(x => x[3] !== 2); if (d.length < 4 || d[0][3] !== 1) continue; const reszta = srodek(d.slice(1).map(x => x[1])), taniej = 1 - d[0][1] / reszta; if (taniej >= prog && taniej <= .5) O.push({ id, typ: t, sklep: D.s[d[0][0]]?.[0], cena: d[0][1], url: d[0][2], reszta, taniej, sklepow: d.length }); }
  return O.sort((a, b) => b.taniej - a.taniej).slice(0, ile);
}
// Najtańsza dostępna oferta z datą zebrania cen, do pilnowania spadków
export function najtaniej(id, t) {
  const x = (D?.o[id]?.[t] || []).find(x => x[3] === 1); if (!x) return null;
  const k = okazje(1e3).find(o => o.id === id && o.typ === t);
  return { c: x[1], zl: x[1], s: D.s[x[0]]?.[0] || x[0], okazja: k ? { reszta: k.reszta } : null, t: Date.parse(D.t) || 0 };
}
// Najniższa cena z ostatnich 30 dni, gdy historia ma co najmniej 7 dni
export function min30(id, t, teraz = new Date()) { const g = new Date(teraz - 30 * 864e5).toISOString().slice(0, 10), h = (D?.h?.[id + '.' + t] || []).filter(x => x[0] >= g); return h.length >= 7 ? Math.min(...h.map(x => x[1])) : null; }
