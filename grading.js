// Czy warto gradować: rachunek dla karty i ceny kart z oceną PSA. Wszystkie kwoty w euro.
// Dane zbiera zadanie „Ceny PSA” (folder narzedzia/grading) i zapisuje w gałęzi "dane-grading" repozytorium.
const ADRES = 'https://raw.githubusercontent.com/tomekwalentek-ux/album-kart/dane-grading/grading.json', WAZNE = 6e5; // przy otwarciu strony, nie częściej niż co 10 minut

// PSA Europe, ceny wprowadzające z 26 listopada 2026: [wartość karty po ocenie do, opłata za kartę]
export const CENNIK = [[450, 34.99], [900, 49.99], [1300, 69.99], [2200, 199], [4500, 349], [9000, 599], [Infinity, 999]];
export const WYSYLKA = 5, PROWIZJA = .08; // na kartę przy paczce od 10 sztuk; część ceny, którą zabiera sprzedaż
// Założenia: z kart bez dziesiątki trzy na cztery dostają PSA 9, reszta schodzi za 85% ceny surowej.
const DZIEWIATKI = .75, NIZSZE = .85;
// Ostrożne liczenie: o 30% mniej dziesiątek i PSA 10 tańsze o 20%.
const MNIEJ = .7, TANIEJ = .8;
export const MIN_SPRZEDAZY = 3, SWIEZY = 120; // dni od premiery, w których ceny PSA zwykle jeszcze spadają

export const NAZWY = { tak: 'Warto', moze: 'Na styk', nie: 'Nie warto', brak: 'Brak danych' };
const KOLEJ = { tak: 0, moze: 1, nie: 2, brak: 3 };
export const oplata = p10 => CENNIK.find(([do_]) => p10 <= do_)[1];

// d: { p10, p9, gem, n10 }, surowa: cena bez oceny, mam: karta jest w albumie (wtedy porównuję ze sprzedażą bez oceny, a nie z zakupem)
export function policz(d, surowa, mam, swiezy = false) {
  if (!d || !(surowa > 0) || !(d.p10 > 0) || !(d.p9 > 0) || !(d.gem > 0)) return { w: 'brak' };
  const reszta = DZIEWIATKI * d.p9 + (1 - DZIEWIATKI) * NIZSZE * surowa, zostaje = 1 - PROWIZJA;
  const koszt = oplata(d.p10) + WYSYLKA, start = mam ? surowa * zostaje : surowa;
  const wynik = (g, p) => (g * p + (1 - g) * reszta) * zostaje - start - koszt;
  const srednio = wynik(d.gem, d.p10), ostroznie = wynik(d.gem * MNIEJ, d.p10 * TANIEJ);
  const prog = d.p10 > reszta ? Math.max(0, ((start + koszt) / zostaje - reszta) / (d.p10 - reszta)) : Infinity;
  const malo = d.n10 != null && d.n10 < MIN_SPRZEDAZY;
  let w = ostroznie > 0 ? 'tak' : srednio > 0 ? 'moze' : 'nie';
  if (w === 'tak' && (malo || swiezy)) w = 'moze';
  return { w, srednio, ostroznie, prog, gem: d.gem, koszt, surowa, dziewiatka: d.p9 * zostaje - start - koszt, malo, swiezy };
}
// od najlepszych: najpierw werdykt, potem średni zysk
export const porownaj = (a, b) => KOLEJ[a.w] - KOLEJ[b.w] || (b.srednio ?? 0) - (a.srednio ?? 0);

let D = null, pobrano = 0, M = {};
const dobre = d => d?.v === 1 && d.k ? d : null;
export function zPamieci(ls) { const x = ls.get('grading'); if (dobre(x?.d)) { D = x.d; pobrano = x.t; } M = ls.get('grading-moje') || {}; }
// Zwraca true, gdy przyszły nowe dane.
export async function wczytaj(ls, teraz = Date.now()) {
  if (D && teraz - pobrano < WAZNE) return false;
  try {
    const r = await fetch(ADRES, { cache: 'no-cache' }), d = r.ok && dobre(await r.json());
    if (!d) return false;
    const nowe = d.t !== D?.t; D = d; pobrano = teraz; ls.set('grading', { t: teraz, d }); return nowe;
  } catch { return false; }
}
export const jest = () => !!(D && Object.keys(D.k).length || Object.keys(M).length), kiedy = () => D?.t?.slice(0, 10) || '';
// zapis w pliku: [PSA 10, PSA 9, sprzedaży PSA 10, sprzedaży PSA 9, część z dziesiątką, ocenionych, surowa, dzień, rodzaj]
export function dane(id) {
  const x = D?.k[id], m = M[id];
  const d = x && { p10: x[0], p9: x[1], n10: x[2], n9: x[3], gem: x[4], ocenionych: x[5], s: x[6], dzien: x[7], rodzaj: x[8] };
  return m ? { ...m, s: d?.s || 0, moje: true } : d || null;
}
export function zapiszMoje(ls, id, d) { if (d) M[id] = d; else delete M[id]; ls.set('grading-moje', M); }
