// Katalog do wysłania znajomemu: lista kart zapisana w samym adresie strony. Nic nie trafia na żaden serwer.
// Adres: #k= + 2 znaki sumy kontrolnej + dane (base64url) + litera k na końcu, żeby wykryć ucięty link.
const Z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const DZIEN0 = Date.UTC(2026, 0, 1);

export class Zapis {
  b = [];
  liczba(n) { for (n = Math.max(0, Math.round(n)); n > 127; n = Math.floor(n / 128)) this.b.push(n % 128 + 128); this.b.push(n); }
  tekst(s) { const t = new TextEncoder().encode(s); this.liczba(t.length); this.b.push(...t); }
}
export class Odczyt {
  p = 0;
  constructor(b) { this.b = b; }
  bajt() { if (this.p >= this.b.length) throw new Error('ucięty'); return this.b[this.p++]; }
  liczba() { let n = 0, m = 1, x; do { x = this.bajt(); n += x % 128 * m; m *= 128; } while (x > 127 && m < 2 ** 50); return n; }
  tekst() { const n = this.liczba(); if (this.p + n > this.b.length) throw new Error('ucięty'); return new TextDecoder().decode(this.b.subarray(this.p, this.p += n)); }
}

// karty: [{ z: id zestawu, nr: numer karty, n: sztuki }]; zwykłe numery zapisuję jako odstęp od poprzedniego, zwykle to jeden bajt na kartę
export function zapiszKarty(w, karty) {
  const g = new Map();
  for (const k of karty) g.has(k.z) ? g.get(k.z).push(k) : g.set(k.z, [k]);
  w.liczba(g.size);
  for (const [z, l] of g) {
    const cyfry = l.filter(k => /^\d+$/.test(k.nr)).sort((a, b) => a.nr - b.nr), inne = l.filter(k => !/^\d+$/.test(k.nr));
    w.tekst(z);
    w.liczba(cyfry.length);
    let p = 0;
    for (const k of cyfry) { w.liczba((k.nr - p) * 2 + (k.n > 1)); if (k.n > 1) w.liczba(k.n); p = +k.nr; }
    w.liczba(inne.length);
    for (const k of inne) { w.tekst(k.nr); w.liczba(k.n || 1); }
  }
}
export function czytajKarty(r) {
  const o = [];
  for (let g = r.liczba(); g > 0; g--) {
    const z = r.tekst();
    for (let i = r.liczba(), p = 0; i > 0; i--) { const x = r.liczba(); p += x >> 1; o.push({ z, nr: p, n: x & 1 ? r.liczba() : 1 }); }
    for (let i = r.liczba(); i > 0; i--) o.push({ z, nr: r.tekst(), n: r.liczba() });
  }
  return o;
}

const suma = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return Z[h >>> 6 & 63] + Z[h & 63]; };
const doTekstu = b => { let o = ''; for (let i = 0; i < b.length; i += 3) { const x = b[i] << 16 | (b[i + 1] ?? 0) << 8 | (b[i + 2] ?? 0); o += Z[x >> 18] + Z[x >> 12 & 63] + (i + 1 < b.length ? Z[x >> 6 & 63] : '') + (i + 2 < b.length ? Z[x & 63] : ''); } return o; };
const zTekstu = s => { const o = []; for (let i = 0; i < s.length; i += 4) { const c = [0, 1, 2, 3].map(j => i + j < s.length ? Z.indexOf(s[i + j]) : 0); if (c.includes(-1)) throw new Error('zły znak'); const x = c[0] << 18 | c[1] << 12 | c[2] << 6 | c[3]; o.push(x >> 16 & 255); if (i + 2 < s.length) o.push(x >> 8 & 255); if (i + 3 < s.length) o.push(x & 255); } return Uint8Array.from(o); };
const przez = async (b, S, f) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new S(f))).arrayBuffer());

export async function zapakuj(w) {
  let b = Uint8Array.from(w.b), wersja = 1;
  // ściskam dopiero wtedy, gdy wyraźnie skraca link
  if (b.length > 200 && typeof CompressionStream === 'function') { const c = await przez(b, CompressionStream, 'deflate-raw'); if (c.length < b.length * .85) { b = c; wersja = 2; } }
  const t = doTekstu([wersja, ...b]);
  return suma(t) + t + 'k';
}
export async function rozpakuj(kod) {
  const t = kod.slice(2, -1);
  if (kod.length < 8 || !kod.endsWith('k') || suma(t) !== kod.slice(0, 2)) throw new Error('uszkodzony');
  let b = zTekstu(t);
  const wersja = b[0];
  if (wersja > 2) throw new Error('nowszy');
  b = b.subarray(1);
  return new Odczyt(wersja === 2 ? await przez(b, DecompressionStream, 'deflate-raw') : b);
}
export const dzisNr = (teraz = Date.now()) => { const t = new Date(teraz); return (Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - DZIEN0) / 864e5; };
export const dataNr = n => new Date(DZIEN0 + n * 864e5 + 432e5).toISOString().slice(0, 10);

// d: { imie, wartosc: zł albo null, karty, zyczenia, sprzedaz: [{ z, nr, typ, stan, jezyk, cena }] }, gdzie typ, stan i język to małe liczby
export async function zakoduj(d, teraz = Date.now()) {
  const w = new Zapis();
  w.b.push((d.wartosc != null ? 1 : 0) | (d.zyczenia?.length ? 2 : 0) | (d.sprzedaz?.length ? 4 : 0));
  w.liczba(dzisNr(teraz));
  w.tekst(d.imie || '');
  if (d.wartosc != null) w.liczba(d.wartosc);
  zapiszKarty(w, d.karty);
  if (d.zyczenia?.length) zapiszKarty(w, d.zyczenia);
  if (d.sprzedaz?.length) { w.liczba(d.sprzedaz.length); for (const s of d.sprzedaz) { w.tekst(s.z); w.tekst(s.nr); w.b.push(s.typ, s.stan, s.jezyk); w.liczba((s.cena || 0) * 100); } }
  return zapakuj(w);
}

export async function odkoduj(kod) {
  const r = await rozpakuj(kod), f = r.bajt(), d = { data: dataNr(r.liczba()), imie: r.tekst().slice(0, 40), wartosc: null, zyczenia: [], sprzedaz: [] };
  if (f & 1) d.wartosc = r.liczba();
  d.karty = czytajKarty(r);
  if (f & 2) d.zyczenia = czytajKarty(r);
  if (f & 4) for (let i = r.liczba(); i > 0; i--) d.sprzedaz.push({ z: r.tekst(), nr: r.tekst(), typ: r.bajt(), stan: r.bajt(), jezyk: r.bajt(), cena: r.liczba() / 100 });
  return d;
}
