// Wymiana kart: co oddaję, co przyjmę, co pasuje dwóm osobom i jak to zapisać w linku. Bez ekranu i bez sieci,
// bo z tych samych reguł korzysta strona i serwer dopasowań (serwer/index.js).
// #w= ogłoszenie, #p= propozycja. Kształt linku ten sam co w katalog.js: suma kontrolna, dane, litera k na końcu.
import { Zapis, zapiszKarty, czytajKarty, zapakuj, rozpakuj, dzisNr, dataNr } from './katalog.js';

/* karta w ogłoszeniu: { z, nr, rodz: 0 standard, 1 holo, 2 reverse, 3 inna, 4 nie podano, stan: 0–7, jez: 0–13, n: sztuki, cena: zł albo 0 } */
function zapiszListe(w, L) {
  const Z = [...new Set(L.map(x => x.z))];
  w.liczba(Z.length); for (const z of Z) w.tekst(z);
  w.liczba(L.length);
  for (const x of L) {
    const cyfry = /^\d+$/.test(x.nr);
    w.liczba(Z.indexOf(x.z) * 4 + (cyfry ? 0 : 1) + (x.cena > 0 ? 2 : 0));
    if (cyfry) w.liczba(+x.nr); else w.tekst(String(x.nr));
    w.liczba((x.rodz ?? 4) + 5 * ((x.stan || 0) + 8 * (x.jez || 0)));
    w.liczba(x.n || 1);
    if (x.cena > 0) w.liczba(x.cena * 100);
  }
}
function czytajListe(r) {
  const Z = Array.from({ length: Math.min(999, r.liczba()) }, () => r.tekst()), o = [];
  for (let i = r.liczba(); i > 0; i--) {
    const a = r.liczba(), nr = a & 1 ? r.tekst() : r.liczba(), c = r.liczba();
    o.push({ z: Z[a >> 2] || '', nr, rodz: c % 5, stan: Math.floor(c / 5) % 8, jez: Math.floor(c / 40), n: r.liczba(), cena: a & 2 ? r.liczba() / 100 : 0 });
  }
  return o;
}

// o: { imie, kontakt, gdzie, doplata: czy zgadzam się na dopłaty, oddaje: [karta], zyczenia: [{ z, nr }], zestawy: [id], mam: [{ z, nr }] – co już mam w tych zestawach }
export function zakodujOgloszenie(o) {
  const w = new Zapis();
  w.b.push(1); w.liczba(o.dzien ?? dzisNr());
  w.tekst(o.imie || ''); w.tekst(o.kontakt || ''); w.tekst(o.gdzie || ''); w.b.push(o.doplata ? 1 : 0);
  zapiszListe(w, o.oddaje);
  zapiszKarty(w, o.zyczenia);
  w.liczba(o.zestawy.length); for (const z of o.zestawy) w.tekst(z);
  zapiszKarty(w, o.mam);
  return zapakuj(w);
}
// p: { imie, kontakt, dla, doplata: zł, które dokładam (ujemna: które chcę dostać), daje: [karta], biore: [karta] } – z punktu widzenia tego, kto proponuje
export function zakodujPropozycje(p) {
  const w = new Zapis();
  w.b.push(2); w.liczba(dzisNr());
  w.tekst(p.imie || ''); w.tekst(p.kontakt || ''); w.tekst(p.dla || ''); w.liczba(Math.abs(p.doplata || 0) * 200 + (p.doplata < 0 ? 1 : 0));
  zapiszListe(w, p.daje); zapiszListe(w, p.biore);
  return zapakuj(w);
}
export async function odkoduj(kod) {
  const r = await rozpakuj(kod), typ = r.bajt();
  if (typ !== 1 && typ !== 2) throw new Error('nowszy');
  const d = { typ, data: dataNr(r.liczba()), imie: r.tekst().slice(0, 40), kontakt: r.tekst().slice(0, 80) };
  if (typ === 2) { d.dla = r.tekst().slice(0, 40); const x = r.liczba(); return { ...d, doplata: (x & 1 ? -1 : 1) * Math.floor(x / 2) / 100, daje: czytajListe(r), biore: czytajListe(r) }; }
  return { ...d, gdzie: r.tekst().slice(0, 60), doplata: !!r.bajt(), oddaje: czytajListe(r), zyczenia: czytajKarty(r), zestawy: Array.from({ length: Math.min(999, r.liczba()) }, () => r.tekst()), mam: czytajKarty(r) };
}

// numer z linku bywa liczbą, z bazy tekstem z zerami z przodu; tu wyglądają tak samo
const num = nr => /^\d+$/.test(nr) ? String(+nr) : String(nr);
export const znak = x => x.z + '-' + num(x.nr);
// Co ta osoba przyjmie: rzeczy z listy życzeń i to, czego brakuje jej w zbieranych zestawach
export function przyjmie(o) {
  const chce = new Karty(o.zyczenia), ma = new Karty(o.mam), zes = new Set(o.zestawy);
  return x => chce.ma(x) || zes.has(x.z) && !ma.ma(x);
}
// Zbiór kart: jeden bit na numer. Serwer trzyma w pamięci tysiące takich list naraz, więc muszą być małe.
class Karty {
  m = new Map();
  constructor(L) {
    for (const x of L) {
      const n = num(x.nr); let s = this.m.get(x.z);
      if (!s) this.m.set(x.z, s = { b: new Uint8Array(0), inne: null });
      if (/^\d{1,4}$/.test(n)) { if (n >> 3 >= s.b.length) { const b = new Uint8Array((n >> 3) + 8); b.set(s.b); s.b = b; } s.b[n >> 3] |= 1 << (n & 7); }
      else (s.inne ??= new Set()).add(n);
    }
  }
  ma(x) { const s = this.m.get(x.z), n = num(x.nr); return !!s && (/^\d{1,4}$/.test(n) ? !!(s.b[n >> 3] & 1 << (n & 7)) : !!s.inne?.has(n)); }
}
// ja, on: ogłoszenia; dlaMnie i odeMnie to karty z listy „oddaję” drugiej strony i mojej
export function dopasuj(ja, on, chceJa = przyjmie(ja), chceOn = przyjmie(on)) {
  return { dlaMnie: on.oddaje.filter(chceJa), odeMnie: ja.oddaje.filter(chceOn) };
}

/* Które egzemplarze idą do wymiany: zaznaczone ręcznie (oddam === true), wystawione na sprzedaż i podwójne tego samego rodzaju.
   Z podwójnych zostaje najlepszy; oddam === false zatrzymuje kartę zawsze. → Map id → 'reka' | 'sprzedaz' | 'podwojna' */
export function doOddania(L, ranga) {
  const g = new Map(), o = new Map();
  for (const r of L) if (r.karta && r.status !== 'sprzedana') { const k = r.karta + '|' + (r.wariant || ''); g.has(k) ? g.get(k).push(r) : g.set(k, [r]); }
  for (const l of g.values()) {
    let zostaje = 0;
    for (const r of l.filter(r => r.oddam !== false).sort((a, b) => ranga(b) - ranga(a))) {
      if (r.oddam === true) o.set(r.id, 'reka');
      else if (r.status !== 'kolekcja') o.set(r.id, 'sprzedaz');
      else if (zostaje++) o.set(r.id, 'podwojna');
    }
  }
  return o;
}

/* Wybór możliwie równy: zaczynam od wszystkiego, co pasuje, i zdejmuję karty z cięższej strony, dopóki różnica maleje.
   a, b: [{ w: wartość w zł albo null, waga: im więcej, tym bardziej chciana }] → [Set numerów z a, Set numerów z b] */
export function rowno(a, b) {
  if (!a.length || !b.length) return [new Set, new Set];
  const A = new Set(a.keys()), B = new Set(b.keys()), suma = (S, l) => [...S].reduce((s, i) => s + (l[i].w || 0), 0);
  for (let krok = a.length + b.length; krok > 0; krok--) {
    const sa = suma(A, a), sb = suma(B, b), r = sa - sb, [S, l] = r > 0 ? [A, a] : [B, b], d = Math.abs(r);
    if (d <= Math.max(1, .05 * Math.max(sa, sb))) break;
    let naj = null;
    for (const i of S) {
      const po = Math.abs(d - (l[i].w || 0));
      if (S.size > 1 && l[i].w && po < d - .005 && (!naj || po < naj.po - .5 || po < naj.po + .5 && (l[i].waga || 0) < (l[naj.i].waga || 0))) naj = { i, po };
    }
    if (!naj) break;
    S.delete(naj.i);
  }
  return [A, B];
}
