#!/usr/bin/env node
// Zbiera ceny zafoliowanych produktów Pokémon z polskich sklepów i zapisuje oferty.json oraz raport.json.
// Źródła: (1) strony produktów wskazane w mapie strony sklepu, tylko gdy pozwala na to robots.txt,
//         (2) pliki produktowe (XML) z sieci partnerskich albo wprost ze sklepu; adresy z kluczami podaje się w zmiennej FEEDY.
// Użycie: node zbierz.mjs --wynik katalog [--poprzednie oferty.json] [--tylko id,id]
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { dopasuj, przygotujZestawy, ZAKRESY, norm, odkoduj } from './dopasuj.mjs';
import { akcesorium, waga, ZAKRESY_AKC } from './akcesoria.mjs';

const TU = path.dirname(fileURLToPath(import.meta.url)), arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; };
const WYNIK = arg('wynik') || '.', TYLKO = arg('tylko').split(',').filter(Boolean);
const BOT = 'AlbumKartBot', UA = `${BOT}/1.0 (+https://github.com/tomekwalentek-ux/album-kart; porownanie cen)`;
// Sklepy i programy, które pozwoliły pokazywać swoje zdjęcia: [{ id, nazwa, hosty: [serwery ze zdjęciami], od: data, podstawa }]
const ZGODY = JSON.parse(fs.readFileSync(path.join(TU, 'zgody.json'), 'utf8'));
const LIMIT_STRON = 80, PRZERWA = +(process.env.PRZERWA ?? 900), RAZEM = 10, KONIEC = Date.now() + (+(process.env.MINUTY || 14)) * 6e4;
const spij = ms => new Promise(f => setTimeout(f, ms));

/* ---------- pobieranie ---------- */
async function pobierz(url, { typ = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.5', limit = 12e6, czas = 25e3 } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), czas);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: typ, 'accept-language': 'pl,en;q=0.5' }, redirect: 'follow', signal: c.signal });
    if (!r.ok) { await r.body?.cancel(); return { stan: r.status, url: r.url }; }
    let b = Buffer.from(await r.arrayBuffer());
    if (b.length > limit) return { stan: 'za duży plik', url: r.url };
    if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b);
    const k = /charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') || '')?.[1] || /<(?:meta[^>]+charset=|\?xml[^>]+encoding=)["']?([\w-]+)/i.exec(b.subarray(0, 1500).toString('latin1'))?.[1] || 'utf-8';
    let s; try { s = new TextDecoder(k).decode(b); } catch { s = b.toString('utf8'); }
    return { stan: 200, tekst: s, url: r.url };
  } catch (e) { return { stan: e.name === 'AbortError' ? 'za długo' : (e.cause?.code || e.message), url }; } finally { clearTimeout(t); }
}

/* ---------- robots.txt ---------- */
export function robots(txt) {
  const G = []; let g = null, zaczete = false; const mapy = [];
  for (const l0 of (txt || '').split(/\r?\n/)) {
    const l = l0.replace(/#.*/, '').trim(), i = l.indexOf(':'); if (i < 0) continue;
    const k = l.slice(0, i).trim().toLowerCase(), v = l.slice(i + 1).trim();
    if (k === 'sitemap') mapy.push(v);
    else if (k === 'user-agent') { if (!g || zaczete) { g = { ua: [], r: [], przerwa: 0 }; G.push(g); zaczete = false; } g.ua.push(v.toLowerCase()); }
    else if (g) { zaczete = true; if (k === 'allow' || k === 'disallow') { if (v) g.r.push([k === 'allow', v]); } else if (k === 'crawl-delay') g.przerwa = parseFloat(v) || 0; }
  }
  const moje = G.filter(x => x.ua.some(u => u !== '*' && BOT.toLowerCase().includes(u))), w = moje.length ? moje : G.filter(x => x.ua.includes('*'));
  const R = w.flatMap(x => x.r).map(([ok, p]) => [ok, p.length, new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '$').replace(/\$(?!$)/g, '\\$'))]);
  return { mapy, przerwa: Math.max(0, ...w.map(x => x.przerwa)), wolno(url) { const u = new URL(url), p = u.pathname + u.search; let n = -1, ok = true; for (const [o, d, r] of R) if (r.test(p) && (d > n || d === n && o)) { n = d; ok = o; } return ok; } };
}

/* ---------- strona produktu: dane schema.org, które sklepy podają wyszukiwarkom ---------- */
const liczba = x => { if (typeof x === 'number') return x; let s = String(x ?? '').replace(/[^\d.,]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = parseFloat(s); return isFinite(n) ? n : null; };
const DOSTEP = s => { s = String(s || '').toLowerCase(); return /preorder|presale/.test(s) ? 2 : /instock|limitedavailability|onlineonly|instoreonly/.test(s) ? 1 : /outofstock|soldout|discontinued|backorder/.test(s) ? 0 : null; };
// gdy sklep nie podaje dostępności w danych, szukam jej w opisie obok słowa „Dostępność”
const tekstDostepu = html => { const m = /(?:dost[eę]pno[sś][cć]|availability)[^<]{0,12}(?:<[^>]*>|[\s:]|&nbsp;){1,12}([^<]{2,40})/i.exec(html); if (!m) return null; const t = norm(m[1]); return / (niedostepn\w*|brak|wyprzedan\w*|tymczasowo|chwilowo) /.test(t) ? 0 : / (przedsprzedaz|preorder) /.test(t) ? 2 : / (dostepn\w*|w magazynie|duza|srednia|mala|ostatni\w*|na wyczerpaniu|malo|duzo|\d+) /.test(t) ? 1 : null; };
// nowy szablon Shopera nie podaje dostępności w danych: przycisk zakupu jest tylko przy produktach do kupienia
const przycisk = html => { const i = html.indexOf('data-module-name="product_actions"'); if (i < 0) return null; const q = html.slice(i, i + 3e4).split('ld+json')[0]; return /<buy-button[^>]*is-buyable="1"/.test(q) ? 1 : /<availability-notifier-btn/.test(q) ? 0 : null; };
export function produkt(html) {
  const P = [], wg = new Map; // wg = obiekty z tym samym @id rozbite na kilka bloków (tak robi platforma Shoper)
  const scal = (x, g = 0) => { if (!x || typeof x !== 'object' || g > 7) return; if (Array.isArray(x)) return x.forEach(y => scal(y, g + 1)); if (typeof x['@id'] === 'string') wg.set(x['@id'], { ...wg.get(x['@id']), ...x }); for (const k in x) if (k !== '@context') scal(x[k], g + 1); }, rozw = x => x && typeof x === 'object' && wg.has(x['@id']) ? { ...x, ...wg.get(x['@id']) } : x;
  for (const m of html.matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    let d; const t = m[1].replace(/^\s*(<!--|\/\/<!\[CDATA\[|\/\*<!\[CDATA\[\*\/)/, '').replace(/(-->|\/\/\]\]>|\/\*\]\]>\*\/)\s*$/, '');
    try { d = JSON.parse(t); } catch { try { d = JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')); } catch { continue; } }
    const idz = (x, g = 0) => { if (!x || typeof x !== 'object' || g > 6) return; if (Array.isArray(x)) return x.forEach(y => idz(y, g + 1)); const T = [].concat(x['@type'] || []); if (T.some(y => /^(https?:\/\/schema.org\/)?(Product|ProductGroup)$/.test(y))) P.push(x); for (const k of ['@graph', 'mainEntity', 'hasVariant']) if (x[k]) idz(x[k], g + 1); };
    idz(d); scal(d);
  }
  for (const x of wg.values()) if (x.offers && !P.some(p => p['@id'] === x['@id'])) P.push(x);
  const og = n => { const m = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${n}["'][^>]*content=["']([^"']*)["']`, 'i').exec(html) || new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name|itemprop)=["']${n}["']`, 'i').exec(html); return m ? odkoduj(m[1]) : ''; };
  // zdjęcie produktu bierzemy tylko od sklepów z zgody.json, ale odczyt jest wspólny
  const zdj = x => { for (const y of [].concat(x || [])) { const u = typeof y === 'string' ? y : y?.url || y?.contentUrl; if (typeof u === 'string' && u) return odkoduj(u); } return ''; };
  for (const p0 of P) {
    const p = rozw(p0), O = [].concat(p.offers || []).map(rozw).flatMap(o => o?.offers ? [].concat(o.offers).map(rozw) : [o]).filter(Boolean);
    const c = O.map(o => { const s = rozw([].concat(o.priceSpecification || [])[0]) || {}; return { cena: liczba(o.price ?? s.price ?? o.lowPrice), wal: o.priceCurrency || s.priceCurrency || 'PLN', d: DOSTEP(o.availability) }; }).filter(x => x.cena > 0);
    if (!c.length) continue;
    const dost = c.filter(x => x.d), w = (dost.length ? dost : c).sort((a, b) => a.cena - b.cena)[0];
    return { zdj: zdj([].concat(p.image || []).map(rozw)) || og('og:image'), nazwa: odkoduj([].concat(p.name || og('og:title'))[0]), cena: w.cena, wal: w.wal, d: w.d ?? DOSTEP(og('product:availability')) ?? przycisk(html) ?? tekstDostepu(html), ean: String(p.gtin13 || p.gtin || p.gtin12 || p.gtin14 || p.gtin8 || '').replace(/\D/g, '') };
  }
  const ip = n => { const m = new RegExp(`itemprop=["']${n}["'][^>]*?(?:content|href)=["']([^"']+)["']`, 'i').exec(html) || new RegExp(`(?:content|href)=["']([^"']+)["'][^>]*?itemprop=["']${n}["']`, 'i').exec(html) || new RegExp(`itemprop=["']${n}["'][^>]*>\\s*([^<]{1,60}?)\\s*<`, 'i').exec(html); return m ? odkoduj(m[1]) : ''; };
  const cena = liczba(ip('price') || og('product:price:amount') || og('og:price:amount'));
  if (!(cena > 0)) return null;
  const h1 = odkoduj((/<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] || '').replace(/<[^>]+>/g, ' ')).trim();
  return { zdj: og('og:image'), nazwa: h1 || og('og:title') || odkoduj(/<title[^>]*>([^<]*)/i.exec(html)?.[1] || '').split(' | ')[0], cena, wal: ip('priceCurrency') || og('product:price:currency') || 'PLN', d: DOSTEP(ip('availability') || og('product:availability')) ?? przycisk(html) ?? tekstDostepu(html), ean: (ip('gtin13') || ip('gtin')).replace(/\D/g, '') };
}

/* ---------- pliki produktowe: format Ceneo i Google Merchant ---------- */
export function zPliku(xml) {
  const o = [], cd = s => odkoduj(String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim(), pole = (b, n) => cd(new RegExp(`<(?:g:)?${n}[^>]*>([\\s\\S]*?)</(?:g:)?${n}>`, 'i').exec(b)?.[1]);
  for (const m of xml.matchAll(/<o\s([^>]*)>([\s\S]*?)<\/o>/g)) { const a = n => cd(new RegExp(`\\b${n}\\s*=\\s*"([^"]*)"`).exec(m[1])?.[1]), ean = cd(/<a name="EAN">([\s\S]*?)<\/a>/i.exec(m[2])?.[1]); o.push({ nazwa: pole(m[2], 'name'), cena: liczba(a('price')), url: a('url'), d: ['1', '3', '7', '14'].includes(a('avail')) || +a('stock') > 0 ? 1 : a('avail') === '110' ? 2 : 0, ean, zdj: cd(/<(?:main|i)\s[^>]*url="([^"]+)"/i.exec(m[2])?.[1]) }); }
  if (!o.length) for (const m of xml.matchAll(/<(item|entry|product|offer)[\s>]([\s\S]*?)<\/\1>/g)) { const b = m[2]; o.push({ nazwa: pole(b, 'title') || pole(b, 'name'), cena: liczba(pole(b, 'sale_price') || pole(b, 'price')), url: pole(b, 'link') || pole(b, 'url') || pole(b, 'deeplink'), d: DOSTEP(pole(b, 'availability').replace(/[ _]/g, '')) ?? 1, ean: pole(b, 'gtin') || pole(b, 'ean'), zdj: pole(b, 'image_link') || pole(b, 'image') }); }
  return o.filter(x => x.nazwa && x.cena > 0 && /^https?:/.test(x.url));
}

/* ---------- sklep bez mapy strony: od strony głównej przez kategorie z kartami ---------- */
async function przegladaj(S, rob, baza, czekaj, Z, R) {
  const byly = new Set, prod = new Map, kol = [...[].concat(S.start || '/')].map(x => [new URL(x, baza).href, 99]), host = u => u.replace(/^www\./, ''), H = host(new URL(baza).host); let n = 0;
  while (kol.length && n < (S.przeglad || 22) && Date.now() < KONIEC) {
    kol.sort((a, b) => b[1] - a[1]); const [u] = kol.shift(); if (byly.has(u) || !rob.wolno(u)) continue; byly.add(u);
    const s = await pobierz(u); n++; await spij(czekaj);
    if (s.stan !== 200) { R.mapa = 'przegląd ' + s.stan + ' ' + u; if ([401, 403, 429, 503].includes(s.stan)) { R.blad = 'sklep odmawia: ' + s.stan; break; } continue; }
    for (const m of s.tekst.matchAll(/<a\b([^>]*?)href=["']([^"'#]+)["']([^>]*)>([\s\S]{0,600}?)<\/a>/gi)) {
      let h; try { h = new URL(odkoduj(m[2]), s.url); } catch { continue; } if (!/^https?:$/.test(h.protocol) || host(h.host) !== H) continue; h.hash = '';
      const op = (m[1] + m[3]).match(/(?:title|aria-label)=["']([^"']+)["']/)?.[1] || '', t = slug(h.href) + norm(m[4].replace(/<img[^>]*alt=["']([^"']*)["'][^>]*>/gi, ' $1 ').replace(/<[^>]+>/g, ' ') + ' ' + op), d = dopasuj(slug(h.href), Z), e = d.nie ? dopasuj(t, Z) : d;
      if (/\.(jpe?g|png|webp|gif|pdf|svg|avif)$/i.test(h.pathname) || / hurt\w* /.test(slug(h.href))) continue;
      if (!e.nie && !h.search) { if (!prod.has(h.href)) prod.set(h.href, e); continue; }
      if (byly.has(h.href) || h.search && !/[?&](page|strona|p|str)=\d/.test(h.search)) continue;
      if (/ (koszyk|cart|login|logowanie|konto|account|rejestr\w*|regulamin|blog|kontakt|polityka|wishlist|ulubione|porownaj|dostawa|zwroty|faq|aktualnosci|opinie) /.test(t)) continue;
      const zs = Z.find(z => !/ (mega evolution|scarlet violet|sword shield|sun moon) /.test(z[0]) && t.includes(z[0])), lata = zs ? (Date.now() - new Date(Z.daty.get(zs[1]))) / 3.15e10 : 9;
      const w = (/ (pokemon|pokemony) /.test(t) ? 3 : 0) + (zs ? 6 - Math.min(5, lata) : 0) + (/ (booster\w*|etb|elite trainer|box\w*|bundle|angielsk\w*|eng|tcg|karcian\w*|kolekcjonersk\w*) /.test(t) ? 2 : 0) - (/ (akcesori\w*|koszulk\w*|sleeves|japon\w*|jap|chin\w*|korean\w*|single|pojedyncz\w*|magic|mtg|lorcana|one piece|yu gi oh|planszow\w*|figurk\w*|gradow\w*) /.test(t) ? 7 : 0) - (h.search ? 1 : 0);
      if (w > 1) kol.push([h.href, w]);
    }
  }
  R.przeglad = n; return [...prod.keys()];
}

/* ---------- jeden sklep ---------- */
// Adres zdjęcia tylko wtedy, gdy sklep albo program jest w zgody.json i zdjęcie leży na wpisanym tam serwerze
const fotka = (id, u, baza) => { const Z = ZGODY.find(z => z.id === id); if (!Z || !u) return undefined; try { const x = new URL(u, baza); if (x.protocol === 'http:') x.protocol = 'https:'; return x.protocol === 'https:' && Z.hosty.includes(x.hostname) ? x.href : undefined; } catch { return undefined; } };
const slug = u => { try { return norm(decodeURIComponent(new URL(u).pathname.replace(/\.(html?|php)$/, '').replace(/\/\d+$/, ''))); } catch { return ''; } };
async function sklep(S, Z, znane) {
  const R = { id: S.id, nazwa: S.nazwa, adres: S.adres, stron: 0, kandydatow: 0, ofert: 0, odrzucone: {}, przyklady: [] }, O = [], A = [], start = Date.now(), baza = S.baza || 'https://' + S.adres;
  const rb = await pobierz(baza + '/robots.txt', { typ: 'text/plain' });
  if (rb.stan !== 200 && rb.stan !== 404) { R.blad = 'robots.txt: ' + rb.stan; return { R, O }; }
  const rob = robots(rb.stan === 200 && !/<html/i.test(rb.tekst) ? rb.tekst : ''), czekaj = Math.min(20e3, Math.max(PRZERWA, rob.przerwa * 1e3));
  // mapa strony
  const kolejka = [...new Set([...(S.mapa ? [].concat(S.mapa) : rob.mapy.length ? rob.mapy : [baza + '/sitemap.xml'])])].map(u => new URL(u, baza).href), byly = new Set, adresy = new Set; let map = 0;
  while (kolejka.length && map < 30 && Date.now() < KONIEC) {
    const u = kolejka.shift(); if (byly.has(u)) continue; byly.add(u); if (!rob.wolno(u) && !rob.mapy.includes(u)) continue;
    const m = await pobierz(u, { limit: 60e6, czas: 70e3 }); map++; if (m.stan !== 200) { R.mapa = `${m.stan}`; await spij(czekaj); continue; }
    const L = [...m.tekst.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/g)].map(x => odkoduj(x[1].replace(/<!\[CDATA\[|\]\]>/g, '')).trim());
    if (/<sitemapindex/i.test(m.tekst)) { const w = L.filter(x => !/blog|post-sitemap|page-sitemap|image|author|tag|categor|kategor|manufactur|supplier|cms|news|artyk/i.test(x)), pr = w.filter(x => /product|produkt|towar|offer|item/i.test(x)); kolejka.unshift(...(pr.length ? pr : w)); }
    else for (const x of L) if (/^https?:/.test(x)) adresy.add(x);
    await spij(czekaj);
  }
  R.map = map;
  if (!adresy.size && !R.blad) for (const u of await przegladaj(S, rob, baza, czekaj, Z, R)) adresy.add(u);
  R.adresow = adresy.size; if (R.blad) return { R, O }; // odmowa podczas przeglądania: niczego więcej nie pobieram
  // adresy produktów, które z nazwy pasują do zestawu i rodzaju; najnowsze zestawy najpierw
  const K = [], koncowki = new Set; for (const u of adresy) { const kon = new URL(u).pathname.split('/').filter(Boolean).at(-1); if (kon?.length > 14 && koncowki.has(kon)) continue; koncowki.add(kon); const n = slug(u), d = / hurt\w* /.test(n) ? { nie: 'hurt' } : dopasuj(n, Z); if ((!d.nie || R.przeglad) && rob.wolno(u)) K.push([u, d]); }
  R.kandydatow = K.length; const kol = new Map(Z.map((z, i) => [z[1], i])), data = id => Z.daty.get(id) || '';
  K.sort((a, b) => data(b[1].zestaw).localeCompare(data(a[1].zestaw)));
  for (const [u] of K.slice(0, S.limit || LIMIT_STRON)) {
    if (Date.now() > KONIEC) { R.blad = 'koniec czasu'; break; }
    await spij(czekaj); const s = await pobierz(u); R.stron++;
    if (s.stan !== 200) { R.odrzucone['strona ' + s.stan] = (R.odrzucone['strona ' + s.stan] || 0) + 1; if ([401, 403, 429, 503].includes(s.stan) && (R.odmowy = (R.odmowy || 0) + 1) >= 2) { R.blad = 'sklep odmawia: ' + s.stan; break; } continue; }
    const p = produkt(s.tekst); if (!p) { R.odrzucone['brak ceny'] = (R.odrzucone['brak ceny'] || 0) + 1; R.podglad ??= [u, ...[...s.tekst.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(x => x[1].trim()).filter(x => /offers|price/i.test(x)).slice(0, 3).map(x => x.length > 2600 ? x.slice(0, 700) + ' [...] ' + x.slice(-1800) : x)]; continue; }
    dodaj(p, s.url || u);
  }
  // akcesoria: tylko w sklepach, które mają na stronie link, po kilkanaście stron na rodzaj i najwyżej dwie minuty na sklep
  if (S.akcesoria && !R.blad) {
    const G = {}, stop = Date.now() + 12e4; R.akcesoria = {}; for (const u of adresy) { const n = slug(u), t = akcesorium(n); if (t && rob.wolno(u)) (G[t] ||= []).push([u, waga(n)]); }
    const L = Object.values(G).flatMap(l => l.sort((a, b) => b[1] - a[1]).slice(0, 14).map((x, i) => [x[0], i])).sort((a, b) => a[1] - b[1]); R.akcStron = 0;
    for (const [u] of L) {
      if (Date.now() > Math.min(KONIEC, stop)) break; await spij(czekaj); const s = await pobierz(u); R.akcStron++; if ([401, 403, 429, 503].includes(s.stan)) break; if (s.stan !== 200) continue;
      const p = produkt(s.tekst), t = p && (akcesorium(p.nazwa) || akcesorium(p.nazwa + ' ' + slug(u))); if (!t || p.wal !== 'PLN' || p.d !== 1) continue; const [a, b] = ZAKRESY_AKC[t]; if (p.cena < a || p.cena > b) continue;
      A.push({ s: S.id, t, c: Math.round(p.cena * 100) / 100, u: s.url || u, n: p.nazwa.slice(0, 90), f: fotka(S.id, p.zdj, s.url || u) }); R.akcesoria[t] = (R.akcesoria[t] || 0) + 1;
    }
  }
  function dodaj(p, u) {
    let d = dopasuj(p.nazwa, Z); if (d.nie === 'zestaw' || d.nie === 'rodzaj') { const e = dopasuj(p.nazwa + ' ' + slug(u), Z); if (!e.nie) d = e; } // krótka nazwa, pełna w adresie
    const nie = t => { R.odrzucone[t] = (R.odrzucone[t] || 0) + 1; if (R.przyklady.length < 6) R.przyklady.push(`${t}: ${p.nazwa.slice(0, 90)} (${p.cena})`); };
    if (d.nie) return nie(d.nie); if (p.wal !== 'PLN') return nie('waluta ' + p.wal);
    const [a, b] = ZAKRESY[d.typ]; if (p.cena < a || p.cena > b) return nie('cena spoza zakresu');
    if (p.d === 0) { R.odrzucone.niedostępne = (R.odrzucone.niedostępne || 0) + 1; return; }
    if (p.d === null) { R.odrzucone['nieznana dostępność'] = (R.odrzucone['nieznana dostępność'] || 0) + 1; return; }
    O.push({ s: S.id, z: d.zestaw, t: d.typ, c: Math.round(p.cena * 100) / 100, u, d: p.d, ean: p.ean.replace(/^0+/, ''), n: p.nazwa, f: fotka(S.id, p.zdj, u) }); R.ofert++;
  }
  R.sekundy = Math.round((Date.now() - start) / 1e3); return { R, O, A, dodaj };
}

/* ---------- całość ---------- */
export async function zbierz({ sklepy, zestawy, feedy = [], poprzednie = null, teraz = new Date() }) {
  const Z = przygotujZestawy(zestawy); Z.daty = new Map(zestawy.map(z => [z.id, z.d]));
  const W = [], kol = [...sklepy]; await Promise.all(Array.from({ length: RAZEM }, async () => { while (kol.length) { const S = kol.shift(); try { W.push(await sklep(S, Z)); } catch (e) { W.push({ R: { id: S.id, nazwa: S.nazwa, adres: S.adres, blad: String(e.message || e) }, O: [] }); } const r = W.at(-1).R; console.log(`${r.nazwa}: ${r.blad || ''} adresów ${r.adresow ?? 0}, kandydatów ${r.kandydatow ?? 0}, ofert ${r.ofert ?? 0}`); } }));
  for (const f of feedy) { const x = await pobierz(f.url, { limit: 400e6 }), R = { id: f.id, nazwa: f.nazwa, adres: f.adres || '', plik: true, ofert: 0, odrzucone: {}, przyklady: [] }, O = []; if (x.stan !== 200) R.blad = 'plik: ' + x.stan; else for (const p of zPliku(x.tekst)) { const d = dopasuj(p.nazwa, Z); if (d.nie || p.d === 0) continue; const [a, b] = ZAKRESY[d.typ]; if (p.cena < a || p.cena > b) continue; O.push({ s: f.id, z: d.zestaw, t: d.typ, c: p.cena, u: p.url, d: p.d, ean: p.ean, n: p.nazwa, r: 1, f: fotka(f.id, p.zdj, p.url) }); R.ofert++; } W.push({ R, O }); }
  return zloz(W, poprzednie, teraz);
}

const HISTORIA = 2; // zwiększenie zaczyna historię cen od nowa (po poprawce, która zmienia dopasowanie)
// Składa wynik: najtańsza oferta sklepu na produkt, odrzucenie cen podejrzanie niskich, historia najniższych cen.
export function zloz(W, poprzednie, teraz) {
  // kod EAN: gdy większość sklepów widzi ten sam kod jako inny produkt, poprawiam pojedynczą złą nazwę
  const E = new Map; for (const { O } of W) for (const o of O) if (o.ean?.length > 10) { const m = E.get(o.ean) || E.set(o.ean, new Map).get(o.ean), k = o.z + '|' + o.t; m.set(k, (m.get(k) || new Set).add(o.s)); }
  for (const { O } of W) for (const o of O) { const m = E.get(o.ean); if (!m || m.size < 2) continue; const [k, sk] = [...m].sort((a, b) => b[1].size - a[1].size)[0]; const [z, t] = k.split('|'), [a, b] = ZAKRESY[t]; if (sk.size > 1 && k !== o.z + '|' + o.t && o.c >= a && o.c <= b) [o.z, o.t] = [z, t]; } // sklep mógł wpisać zły kod: cena musi pasować do nowego rodzaju
  const naj = new Map; for (const { O } of W) for (const o of O) { const k = `${o.z}|${o.t}|${o.s}`; if (!naj.has(k) || naj.get(k).c > o.c) naj.set(k, o); }
  const G = new Map; for (const o of naj.values()) { const k = o.z + '|' + o.t; (G.get(k) || G.set(k, []).get(k)).push(o); }
  const o = {}, podejrzane = [], h = poprzednie?.w === HISTORIA ? { ...poprzednie.h } : {}, dzien = teraz.toISOString().slice(0, 10), uzyte = new Set;
  for (const [k, L] of G) {
    const [z, t] = k.split('|'), C = L.map(x => x.c).sort((a, b) => a - b), med = C[C.length >> 1];
    // przy co najmniej trzech sklepach cena o połowę niższa od środkowej to prawie zawsze inny produkt albo zaliczka
    const dobre = L.filter(x => L.length < 3 || x.c >= med * .5 || (podejrzane.push(`${x.s}: ${x.n} (${x.c}, środek ${med})`), false)).sort((a, b) => a.c - b.c);
    if (!dobre.length) continue; (o[z] ??= {})[t] = dobre.map(x => { uzyte.add(x.s); return x.r ? [x.s, x.c, x.u, x.d, 1] : [x.s, x.c, x.u, x.d]; });
    const H = (h[z + '.' + t] ||= []), min = dobre[0].c; if (H.at(-1)?.[0] === dzien) H.at(-1)[1] = Math.min(H.at(-1)[1], min); else H.push([dzien, min]); while (H.length > 400) H.shift();
  }
  // akcesoria: najtańsze w każdym sklepie i najtańsze z Pokémonem; rodzaj, którego dziś nikt nie podał, zostaje z poprzedniego razu, ale najwyżej trzy dni
  const a = {}, nk = new Map; for (const { A } of W) for (const x of A || []) for (const k of [x.t + '|' + x.s, ...(/ pokemon /.test(norm(x.n)) ? [x.t + '|' + x.s + '|p'] : [])]) if (!nk.has(k) || nk.get(k).c > x.c) nk.set(k, x);
  for (const x of new Set(nk.values())) (a[x.t] ||= []).push([x.s, x.c, x.u, 1, x.n, dzien]); for (const L of Object.values(a)) L.sort((x, y) => x[1] - y[1]);
  for (const [t, L] of Object.entries(poprzednie?.a || {})) if (!a[t]) { const w = L.filter(x => teraz - Date.parse(x[5]) < 3 * 864e5); if (w.length) a[t] = w; }
  for (const L of Object.values(a)) for (const x of L) uzyte.add(x[0]);
  // zdjęcia od sklepów, które się zgodziły: po jednym na produkt, z najtańszej oferty
  const f = {}; for (const [k, L] of G) { const x = L.filter(x => x.f).sort((a, b) => a.c - b.c)[0]; if (x) { f[k.replace('|', '.')] = [x.f, x.s]; uzyte.add(x.s); } } for (const [t, L] of Object.entries(a)) { const x = [...nk.values()].find(x => x.t === t && x.f && x.s === L[0][0]) || [...nk.values()].find(x => x.t === t && x.f); if (x) f[t] = [x.f, x.s]; }
  const s = {}; for (const { R } of W) if (uzyte.has(R.id)) s[R.id] = [R.nazwa, R.adres];
  return { dane: { v: 1, w: HISTORIA, t: teraz.toISOString(), s, o, a, ...(Object.keys(f).length ? { f } : {}), h }, raport: { t: teraz.toISOString(), sklepy: W.map(x => x.R), podejrzane, akcesoria: W.flatMap(x => x.A || []).map(x => [x.s, x.t, x.c, x.n]), oferty: W.flatMap(x => x.O).map(x => [x.s, x.z, x.t, x.c, x.d, x.ean, x.n]) } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const czyt = p => JSON.parse(fs.readFileSync(p, 'utf8')), sklepy = czyt(path.join(TU, 'sklepy.json')).filter(s => !s.wylaczony && (!TYLKO.length || TYLKO.includes(s.id)));
  let poprzednie = null; try { poprzednie = czyt(arg('poprzednie')); } catch { }
  const { dane, raport } = await zbierz({ sklepy, zestawy: czyt(path.join(TU, '../../slowniki.json')).zestawy, feedy: JSON.parse(process.env.FEEDY || '[]'), poprzednie });
  const ile = Object.values(dane.o).reduce((a, t) => a + Object.values(t).reduce((b, l) => b + l.length, 0), 0); console.log(`Razem ofert: ${ile}, sklepów: ${Object.keys(dane.s).length}`);
  fs.mkdirSync(WYNIK, { recursive: true }); fs.writeFileSync(path.join(WYNIK, 'raport.json'), JSON.stringify(raport, null, 1));
  // gdy prawie nic się nie zebrało, zostają poprzednie ceny, zamiast pustej strony
  const bylo = poprzednie ? Object.values(poprzednie.o || {}).reduce((a, t) => a + Object.values(t).reduce((b, l) => b + l.length, 0), 0) : 0;
  if (ile < Math.max(1, bylo * .3)) { console.error(`Za mało ofert (${ile}, poprzednio ${bylo}), nie nadpisuję.`); process.exit(2); }
  fs.writeFileSync(path.join(WYNIK, 'oferty.json'), JSON.stringify(dane));
}
