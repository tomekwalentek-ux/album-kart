// Serwer dopasowań: trzyma anonimowe listy „oddaję, przyjmę”, porównuje je i daje znać, gdy dwie osoby mogą się wymienić.
// Nie zna imion ani kont. Kontakt dostaje dopiero z propozycją i pokazuje go drugiej stronie po zgodzie obu.
// Klucz osoby powstaje w jej przeglądarce; tutaj zostaje tylko jego skrót. Reguły dopasowania: ../wymiana.js.
import { DurableObject } from 'cloudflare:workers';
import { odkoduj, przyjmie, dopasuj } from '../wymiana.js';

const DZIEN = 864e5, PAR = 30, KART_W_PARZE = 60;
const PUSH = /(^|\.)(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const tekst = s => new TextEncoder().encode(s);
const ile = (n, a, b, c) => n + ' ' + (n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const karty = n => ile(n, 'kartę', 'karty', 'kart');

export default {
  async fetch(rq, env) {
    const skad = rq.headers.get('Origin') || '', wolno = env.STRONY.split(' ').includes(skad);
    const h = { 'access-control-allow-origin': wolno ? skad : 'null', vary: 'Origin', 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff' };
    const odp = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: h });
    if (rq.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...h, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' } });
    if (!wolno) return odp({ blad: 'strona' }, 403);
    if (rq.method !== 'POST') return odp({ blad: 'metoda' }, 405);
    if (+rq.headers.get('content-length') > 6e4) return odp({ blad: 'za-duzo' }, 413);
    const t = await rq.text();
    if (t.length > 6e4) return odp({ blad: 'za-duzo' }, 413);
    // jedna baza w Unii Europejskiej
    const eu = env.LOKALNIE ? env.WYMIANA : env.WYMIANA.jurisdiction('eu');
    const w = await eu.get(eu.idFromName('pl')).obsluz(t, rq.headers.get('cf-connecting-ip') || '');
    return odp(w, w.blad === 'za-czesto' ? 429 : w.blad ? 400 : 200);
  }
};

export class Wymiana extends DurableObject {
  O = new Map();      // id → { id, kod, of, chce, push, widziany, powiad, blok }
  chcaZ = new Map();  // zestaw → id osób, które czegoś z niego szukają
  dajaZ = new Map();  // zestaw → id osób, które coś z niego oddają
  ruch = new Map();   // adres → licznik z ostatniej minuty, tylko w pamięci

  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS oferta(id TEXT PRIMARY KEY, kod TEXT, od INTEGER, widziany INTEGER, push TEXT, powiad INTEGER DEFAULT 0, wiesc TEXT, blok INTEGER DEFAULT 0) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS para(nr INTEGER PRIMARY KEY, a TEXT, b TEXT, ukryta INTEGER DEFAULT 0, od INTEGER);
        CREATE UNIQUE INDEX IF NOT EXISTS para_ab ON para(a, b);
        CREATE INDEX IF NOT EXISTS para_b ON para(b);
        CREATE TABLE IF NOT EXISTS prop(nr INTEGER PRIMARY KEY AUTOINCREMENT, para INTEGER, od TEXT, dla TEXT, daje TEXT, biore TEXT, doplata REAL, stan TEXT, kontakt_od TEXT, kontakt_dla TEXT, kiedy INTEGER, koniec_od INTEGER DEFAULT 0, koniec_dla INTEGER DEFAULT 0);
        CREATE INDEX IF NOT EXISTS prop_od ON prop(od);
        CREATE INDEX IF NOT EXISTS prop_dla ON prop(dla);
        CREATE TABLE IF NOT EXISTS zgloszenie(na TEXT, od TEXT, powod TEXT, kiedy INTEGER, PRIMARY KEY(na, od)) WITHOUT ROWID;`);
      await this.klucze();
      for (const r of this.sql.exec('SELECT id, kod, push, widziany, powiad, blok FROM oferta').toArray()) try { this.wpisz({ ...r, of: await odkoduj(r.kod) }); } catch { }
      if (await ctx.storage.getAlarm() == null) await ctx.storage.setAlarm(Date.now() + DZIEN);
    });
  }

  /* ---------- pamięć ---------- */
  wpisz(o) {
    this.wypisz(o.id);
    if (o.of.mam) o.chce = przyjmie(o.of);
    o.zD = [...new Set(o.of.oddaje.map(x => x.z))];
    o.zC = o.of.mam ? [...new Set([...o.of.zestawy, ...o.of.zyczenia.map(x => x.z)])] : o.zC;
    // dalej wystarczą zbiory; same listy zajmowałyby za dużo pamięci
    o.of = { doplata: o.of.doplata, oddaje: o.of.oddaje };
    delete o.kod;
    this.O.set(o.id, o);
    if (o.blok) return;
    for (const [m, l] of [[this.dajaZ, o.zD], [this.chcaZ, o.zC]]) for (const z of l) (m.get(z) || m.set(z, new Set()).get(z)).add(o.id);
  }
  wypisz(id) {
    const o = this.O.get(id);
    if (!o) return;
    for (const [m, l] of [[this.dajaZ, o.zD], [this.chcaZ, o.zC]]) for (const z of l) { const s = m.get(z); s?.delete(id); if (s && !s.size) m.delete(z); }
    this.O.delete(id);
  }

  // Najpierw wymiany w obie strony, potem takie, w których jedna strona musiałaby dopłacić (obie muszą to dopuszczać).
  pasujace(o) {
    if (o.blok) return [];
    const K = new Set(), dodaj = (m, l) => { for (const z of l) for (const id of m.get(z) || []) K.add(id); };
    dodaj(this.chcaZ, o.zD);
    if (o.of.doplata) dodaj(this.dajaZ, o.zC);
    K.delete(o.id);
    const ukryte = new Set(this.sql.exec('SELECT a, b FROM para WHERE ukryta = 1 AND (a = ? OR b = ?)', o.id, o.id).toArray().map(p => p.a === o.id ? p.b : p.a)), W = [];
    for (const id of K) {
      if (ukryte.has(id)) continue;
      const x = this.O.get(id), d = dopasuj(o.of, x.of, o.chce, x.chce), a = d.dlaMnie.length, b = d.odeMnie.length;
      if (a && b || (a || b) && o.of.doplata && x.of.doplata) W.push({ x, ...d, waga: Math.min(a, b) * 1000 + Math.min(a + b, 999) });
    }
    return W.sort((p, q) => q.waga - p.waga || q.x.widziany - p.x.widziany).slice(0, PAR);
  }
  para(a, b) {
    if (a > b) [a, b] = [b, a];
    const p = this.sql.exec('SELECT nr FROM para WHERE a = ? AND b = ?', a, b).toArray()[0];
    if (p) return { nr: p.nr, nowa: false };
    // numer losowy, żeby nie zdradzał, ile jest osób ani w jakiej kolejności przyszły
    for (;;) { const nr = crypto.getRandomValues(new Uint32Array(1))[0] % 9e8 + 1e8; if (this.sql.exec('INSERT OR IGNORE INTO para(nr, a, b, od) VALUES(?, ?, ?, ?)', nr, a, b, Date.now()).rowsWritten) return { nr, nowa: true }; }
  }
  drugi(nr, id) { const p = this.sql.exec('SELECT * FROM para WHERE nr = ?', +nr || 0).toArray()[0]; return p && (p.a === id || p.b === id) ? { ...p, on: p.a === id ? p.b : p.a } : null; }

  /* ---------- zapytania ---------- */
  limit(ip, co, ilosc, czas) {
    const k = co + ip, t = Date.now(); let l = this.ruch.get(k);
    if (!l || t > l.do) this.ruch.set(k, l = { n: 0, do: t + czas });
    if (this.ruch.size > 5000) for (const [x, y] of this.ruch) if (t > y.do) this.ruch.delete(x);
    return ++l.n <= ilosc;
  }
  async obsluz(t, ip) {
    let q; try { q = JSON.parse(t); } catch { return { blad: 'zapytanie' }; }
    if (!q || typeof q.klucz !== 'string' || !/^[\w-]{40,64}$/.test(q.klucz)) return { blad: 'klucz' };
    if (!this.limit(ip, 'm', 60, 6e4)) return { blad: 'za-czesto' };
    const id = b64(await crypto.subtle.digest('SHA-256', tekst(q.klucz))).slice(0, 27);
    const f = { oferta: this.oferta, stan: this.stan, propozycja: this.propozycja, odpowiedz: this.odpowiedz, zamknij: this.zamknij, ukryj: this.ukryj, push: this.push, wiesc: this.wiesc, usun: this.usun }[q.co];
    if (!f) return { blad: 'zapytanie' };
    if (q.co !== 'oferta' && !this.O.has(id)) return { mam: false, push: this.vapid.pub };
    return f.call(this, id, q, ip);
  }

  async oferta(id, q, ip) {
    let of; try { of = await odkoduj(String(q.kod || '')); } catch { return { blad: 'oferta' }; }
    // anonimowo znaczy anonimowo: podpisu, kontaktu i miejsca nie przyjmuję, nawet gdyby ktoś je tu wpisał
    if (of.typ !== 1 || of.imie || of.kontakt || of.gdzie || of.oddaje.length > 1500 || of.mam.length > 3e4 || of.zyczenia.length > 2000 || of.zestawy.length > 400) return { blad: 'oferta' };
    const st = this.O.get(id), t = Date.now();
    if (!st && (!this.limit(ip, 'n', 10, DZIEN) || this.O.size >= 1e4)) return { blad: 'za-czesto' };
    if (st) this.sql.exec('UPDATE oferta SET kod = ?, widziany = ? WHERE id = ?', q.kod, t, id);
    else this.sql.exec('INSERT INTO oferta(id, kod, od, widziany) VALUES(?, ?, ?, ?)', id, q.kod, t, t);
    const o = { id, push: null, powiad: 0, blok: 0, ...st, kod: q.kod, of, widziany: t };
    this.wpisz(o);
    // druga strona dostaje wiadomość tylko przy nowej parze z wymianą w obie strony i najwyżej raz na dobę
    for (const p of this.pasujace(o)) if (p.dlaMnie.length && p.odeMnie.length && this.para(id, p.x.id).nowa)
      this.powiadom(p.x.id, 'Ktoś chce się z Tobą wymienić', `Ma ${p.odeMnie.length === 1 ? 'kartę, której' : karty(p.odeMnie.length) + ', których'} Ci brakuje, i szuka ${ile(p.dlaMnie.length, 'karty', 'kart', 'kart')} z Twojej listy.`, true);
    return this.stan(id);
  }

  stan(id) {
    const o = this.O.get(id), t = Date.now();
    if (t - o.widziany > DZIEN) { o.widziany = t; this.sql.exec('UPDATE oferta SET widziany = ? WHERE id = ?', t, id); }
    const krotko = x => [x.z, x.nr, x.rodz, x.stan, x.jez, x.n, x.cena], M = this.pasujace(o);
    const prop = this.sql.exec("SELECT * FROM prop WHERE (od = ? AND koniec_od = 0 OR dla = ? AND koniec_dla = 0) ORDER BY kiedy DESC LIMIT 60", id, id).toArray().map(r => {
      const moja = r.od === id, daje = JSON.parse(r.daje), biore = JSON.parse(r.biore), zgoda = r.stan === 'zgoda';
      return { nr: r.nr, para: r.para, moja, stan: r.stan, kiedy: r.kiedy, daje: moja ? daje : biore, biore: moja ? biore : daje, doplata: moja ? r.doplata : -r.doplata || 0, aktualna: r.stan !== 'czeka' || this.aktualna(r), kontakt: zgoda ? moja ? r.kontakt_dla : r.kontakt_od : null };
    });
    return { mam: true, blok: !!o.blok, push: this.vapid.pub, mamPush: !!o.push, prop, pary: M.map(p => ({ nr: this.para(id, p.x.id).nr, widziany: Math.floor((t - p.x.widziany) / DZIEN), dlaMnie: p.dlaMnie.slice(0, KART_W_PARZE).map(krotko), odeMnie: p.odeMnie.slice(0, KART_W_PARZE).map(krotko) })) };
  }

  // Karty z propozycji muszą dalej być na listach obu stron.
  wez(o, L) {
    if (!o || !Array.isArray(L) || L.length > 60) return null;
    const m = new Map(), zn = x => x.slice(0, 5).join('|'), W = [];
    for (const x of o.of.oddaje) { const a = [x.z, x.nr, x.rodz, x.stan, x.jez, x.n, x.cena]; m.set(zn(a), { a, n: (m.get(zn(a))?.n || 0) + x.n }); }
    for (const x of L) { const k = Array.isArray(x) && m.get(zn(x)); if (!k || --k.n < 0) return null; W.push([...k.a.slice(0, 5), 1, 0]); }
    return W;
  }
  aktualna(r) { return !!this.wez(this.O.get(r.od), JSON.parse(r.daje)) && !!this.wez(this.O.get(r.dla), JSON.parse(r.biore)); }
  kontakt(s) { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > 2 && s.length <= 80 ? s : null; }

  propozycja(id, q, ip) {
    const p = this.drugi(q.para, id), kontakt = this.kontakt(q.kontakt), dopl = Math.round(+q.doplata * 100) / 100 || 0, ja = this.O.get(id);
    if (!p || p.ukryta || ja.blok || !this.O.get(p.on) || this.O.get(p.on).blok) return { blad: 'para' };
    if (!kontakt) return { blad: 'kontakt' };
    const daje = this.wez(ja, q.daje), biore = this.wez(this.O.get(p.on), q.biore);
    if (!daje || !biore) return { blad: 'nieaktualna' };
    if (!daje.length && !biore.length || Math.abs(dopl) > 1e5 || dopl && !(ja.of.doplata && this.O.get(p.on).of.doplata)) return { blad: 'zapytanie' };
    if (!this.limit(id, 'p', 30, DZIEN)) return { blad: 'za-czesto' };
    // jedna otwarta propozycja na parę: nowa zastępuje poprzednią, także złożoną przez drugą stronę
    this.sql.exec("DELETE FROM prop WHERE para = ? AND stan = 'czeka'", p.nr);
    this.sql.exec("INSERT INTO prop(para, od, dla, daje, biore, doplata, stan, kontakt_od, kiedy) VALUES(?, ?, ?, ?, ?, ?, 'czeka', ?, ?)", p.nr, id, p.on, JSON.stringify(daje), JSON.stringify(biore), dopl, kontakt, Date.now());
    const zl = Math.abs(dopl).toFixed(dopl % 1 ? 2 : 0).replace('.', ',') + ' zł';
    this.powiadom(p.on, 'Masz propozycję wymiany', [daje.length && 'Dostaniesz ' + karty(daje.length), biore.length && 'oddasz ' + karty(biore.length), dopl > 0 && `druga strona dopłaci ${zl}`, dopl < 0 && `dopłacisz ${zl}`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) + '.');
    return this.stan(id);
  }
  mojaProp(nr, id) { const r = this.sql.exec('SELECT * FROM prop WHERE nr = ?', +nr || 0).toArray()[0]; return r && (r.od === id || r.dla === id) ? r : null; }
  odpowiedz(id, q) {
    const r = this.mojaProp(q.nr, id);
    if (!r || r.dla !== id || r.stan !== 'czeka') return { blad: 'nieaktualna' };
    if (!q.zgoda) { this.sql.exec("UPDATE prop SET stan = 'nie', kontakt_od = NULL, koniec_dla = 1, kiedy = ? WHERE nr = ?", Date.now(), r.nr); return this.stan(id); }
    const kontakt = this.kontakt(q.kontakt);
    if (!kontakt) return { blad: 'kontakt' };
    if (!this.aktualna(r)) return { blad: 'nieaktualna' };
    this.sql.exec("UPDATE prop SET stan = 'zgoda', kontakt_dla = ?, kiedy = ? WHERE nr = ?", kontakt, Date.now(), r.nr);
    this.powiadom(r.od, 'Jest zgoda na wymianę', 'Otwórz, żeby zobaczyć kontakt i umówić wysyłkę.');
    return this.stan(id);
  }
  zamknij(id, q) {
    const r = this.mojaProp(q.nr, id);
    if (!r) return this.stan(id);
    const ja = r.od === id ? 'od' : 'dla', on = ja === 'od' ? 'dla' : 'od';
    if (r.stan === 'czeka' || r.stan === 'nie' || r['koniec_' + on]) this.sql.exec('DELETE FROM prop WHERE nr = ?', r.nr);
    else this.sql.exec(`UPDATE prop SET koniec_${ja} = 1 WHERE nr = ?`, r.nr);
    return this.stan(id);
  }
  ukryj(id, q) {
    const p = this.drugi(q.para, id);
    if (!p) return this.stan(id);
    this.sql.exec('UPDATE para SET ukryta = 1 WHERE nr = ?', p.nr);
    this.sql.exec("DELETE FROM prop WHERE para = ? AND stan <> 'zgoda'", p.nr);
    if (q.zglos) {
      this.sql.exec('INSERT OR REPLACE INTO zgloszenie VALUES(?, ?, ?, ?)', p.on, id, String(q.zglos).slice(0, 300), Date.now());
      // trzy różne osoby zgłosiły tę samą ofertę: znika do sprawdzenia
      const o = this.O.get(p.on);
      if (o && this.sql.exec('SELECT count(*) AS n FROM zgloszenie WHERE na = ?', p.on).one().n >= 3) { this.sql.exec('UPDATE oferta SET blok = 1 WHERE id = ?', p.on); this.wypisz(o.id); this.wpisz({ ...o, blok: 1 }); }
    }
    return this.stan(id);
  }
  push(id, q) {
    let u = null;
    if (q.adres) { try { u = new URL(q.adres); } catch { } if (!u || q.adres.length > 800 || !(u.protocol === 'https:' && PUSH.test(u.hostname) || this.env.LOKALNIE)) return { blad: 'zapytanie' }; }
    this.O.get(id).push = u && u.href;
    this.sql.exec('UPDATE oferta SET push = ? WHERE id = ?', u && u.href, id);
    return this.stan(id);
  }
  wiesc(id) { const r = this.sql.exec('SELECT wiesc FROM oferta WHERE id = ?', id).one(); return r.wiesc ? JSON.parse(r.wiesc) : {}; }
  usun(id) { this.skasuj(id); return { mam: false, push: this.vapid.pub }; }
  skasuj(id) {
    this.wypisz(id);
    this.sql.exec('DELETE FROM oferta WHERE id = ?', id);
    this.sql.exec('DELETE FROM prop WHERE od = ? OR dla = ?', id, id);
    this.sql.exec('DELETE FROM para WHERE a = ? OR b = ?', id, id);
  }

  /* ---------- powiadomienia ---------- */
  // Wysyłam samo „obudź się”. Treść telefon pobiera stąd, więc firma, która dostarcza powiadomienia, jej nie widzi.
  async klucze() {
    let v = this.sql.exec("SELECT v FROM meta WHERE k = 'vapid'").toArray()[0]?.v;
    if (!v) {
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      v = JSON.stringify({ jwk: await crypto.subtle.exportKey('jwk', k.privateKey), pub: b64(await crypto.subtle.exportKey('raw', k.publicKey)) });
      this.sql.exec("INSERT INTO meta VALUES('vapid', ?)", v);
    }
    const { jwk, pub } = JSON.parse(v);
    this.vapid = { pub, k: await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
  }
  powiadom(id, tytul, tresc, rzadko) {
    const o = this.O.get(id), t = Date.now();
    if (!o?.push || o.blok || rzadko && t - o.powiad < DZIEN) return;
    if (rzadko) o.powiad = t;
    this.sql.exec('UPDATE oferta SET wiesc = ?, powiad = ? WHERE id = ?', JSON.stringify({ tytul, tresc }), o.powiad, id);
    this.ctx.waitUntil(this.obudz(o).catch(() => { }));
  }
  async obudz(o) {
    const adres = o.push, tresc = b64(tekst('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(tekst(JSON.stringify({ aud: new URL(adres).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: this.env.STRONA })));
    const podpis = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.vapid.k, tekst(tresc)));
    const r = await fetch(adres, { method: 'POST', headers: { TTL: '86400', Urgency: 'normal', Authorization: `vapid t=${tresc}.${podpis}, k=${this.vapid.pub}` } });
    if ((r.status === 404 || r.status === 410) && o.push === adres) { o.push = null; this.sql.exec('UPDATE oferta SET push = NULL WHERE id = ?', o.id); }
  }

  /* ---------- porządki raz na dobę ---------- */
  async alarm() { this.sprzataj(Date.now()); await this.ctx.storage.setAlarm(Date.now() + DZIEN); }
  sprzataj(t) {
    for (const r of this.sql.exec('SELECT id FROM oferta WHERE widziany < ? AND blok = 0', t - 60 * DZIEN).toArray()) this.skasuj(r.id);
    this.sql.exec('DELETE FROM prop WHERE kiedy < ?', t - 30 * DZIEN);
    this.sql.exec('DELETE FROM para WHERE ukryta = 0 AND od < ? AND nr NOT IN (SELECT para FROM prop)', t - 90 * DZIEN);
    this.sql.exec('DELETE FROM zgloszenie WHERE kiedy < ?', t - 365 * DZIEN);
  }
}
