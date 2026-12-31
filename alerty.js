// Kiedy cena z listy życzeń „potaniała”. Ten sam kod działa na stronie i w tle (plik tlo.js), żeby oba miejsca mówiły to samo.
// Wpis: maks = limit w zł, ref = cena odniesienia {c,d}, byl = czy ostatnio był w limicie i na okazji, spr = data sprawdzonych cen,
// alarm = {typ, zl, bylo, s, d, nowy}
const DZIEN = 864e5;
export const klucz = (id, typ) => 'p:' + id + '.' + typ;
export const zKlucza = k => { const m = /^p:(.+)\.([a-z0-9]+)$/.exec(k || ''); return m ? [m[1], m[2]] : null; };
const gr = n => Math.round(n * 100) / 100;
export const kwota = n => n.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';

// n = {c: cena w walucie źródła, zl: cena w zł, s: sklep, okazja: {reszta} albo null, t: z kiedy są dane, z: 'usa' dla ceny z USA}. Zwraca zmiany wpisu albo null.
// Gdy zmienia się źródło ceny (Europa albo USA), zaczynam porównanie od nowa, bo różnica nie oznacza obniżki.
// Spadek liczy się od 5% przy produktach i 10% przy kartach (ich notowania bardziej skaczą), co najmniej 2 zł.
export function ocen(w, n, teraz = Date.now()) {
  if (!n?.c || !(n.t > (w.spr || 0))) return null;
  const produkt = !!zKlucza(w.karta), d = new Date(teraz).toISOString(), tosamo = !w.ref || (w.ref.z || '') === (n.z || ''), byl = tosamo && w.byl || {}, r = tosamo ? w.ref : null, z0 = n.z ? { z: n.z } : {}, l = w.maks ? n.zl <= w.maks : null, o = produkt ? !!n.okazja : null, z = { spr: n.t, byl: { l, o } };
  const typ = l && byl.l === false ? 'limit' : r && n.c <= r.c * (produkt ? .95 : .9) && n.zl * (r.c / n.c - 1) >= 2 ? 'spadek' : o && byl.o === false ? 'okazja' : '';
  if (typ) { z.ref = { c: n.c, d, ...z0 }; z.alarm = { typ, zl: gr(n.zl), bylo: typ === 'okazja' ? gr(n.okazja.reszta) : r ? gr(n.zl * r.c / n.c) : 0, s: n.s || '', d, nowy: true, ...z0 }; }
  else {
    if (!r || teraz - Date.parse(r.d) > 30 * DZIEN) z.ref = { c: n.c, d, ...z0 };
    if (w.alarm && (n.zl > w.alarm.zl * 1.05 || teraz - Date.parse(w.alarm.d) > 14 * DZIEN)) z.alarm = null;
  }
  return z;
}
// L = lista życzeń, produkt(id, typ) i karta(wpis) podają dzisiejszą cenę
export const przejrzyj = (L, { produkt, karta }, teraz = Date.now()) => L.flatMap(w => { const p = zKlucza(w.karta), z = ocen(w, p ? produkt(...p) : karta(w), teraz); return z ? [{ id: w.id, w, zmiana: z }] : []; });

export const nazwa = w => zKlucza(w.karta) ? `${w.nazwa}, ${w.numer}` : `${w.nazwa} ${w.numer}`;
export const procent = a => a.bylo > a.zl ? Math.round((1 - a.zl / a.bylo) * 100) : 0;
export function opis(w, a = w.alarm) {
  const p = procent(a);
  return a.typ === 'limit' ? `w Twoim limicie ${kwota(w.maks || a.zl)}` : a.typ === 'okazja' ? `${p}% taniej niż zwykle w innych sklepach` : `${p}% taniej, było ${kwota(a.bylo)}`;
}
export const powiadomienie = (w, a) => ({ tytul: `${nazwa(w)}: ${kwota(a.zl)}`, tresc: opis(w, a).replace(/^./, x => x.toUpperCase()) + (a.s ? `. Sklep: ${a.s}` : zKlucza(w.karta) ? '' : a.z === 'usa' ? '. Cena z USA' : '. Cena z Cardmarket') + '.' });
