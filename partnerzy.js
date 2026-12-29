// Linki partnerskie (afiliacyjne). Każdy link do sklepu na tej stronie przechodzi przez link(), a wzory są w partnerzy.json.
// Wystarczy jeden wzór na program: wszystkie linki do danego sklepu, także przyszłe, zamieniają się same i dostają oznaczenie „reklama”.
// Pusta lista oznacza zwykłe linki. We wzorze: {url} = zakodowany adres produktu, {adres} = ten sam adres z miejscem na parametry, {sub} = skąd kliknięto.
let P = [];
export const ustaw = l => { P = (Array.isArray(l) ? l : []).filter(p => p?.wzor && p.domeny?.length && !p.wylaczony); return P.length; };
export const aktywni = () => P.map(p => p.nazwa);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const pasuje = (h, d) => h === d || h.endsWith('.' + d);
export const czysty = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

export function wstaw(wzor, url, sub = '') {
  const [baza, kotwica = ''] = url.split('#'), z = baza + (baza.includes('?') ? (/[?&]$/.test(baza) ? '' : '&') : '?');
  return wzor.replace(/\{url2\}/g, encodeURIComponent(encodeURIComponent(url))).replace(/\{url\}/g, encodeURIComponent(url)).replace(/\{adres\}/g, z).replace(/\{sub\}/g, encodeURIComponent(czysty(sub))) + (wzor.startsWith('{adres}') && kotwica ? '#' + kotwica : '');
}

// Zwraca { href, reklama }. reklama = nazwa programu, z którego może przyjść prowizja, albo ''.
export function link(url, sub = '') {
  const h = host(url), p = h && P.find(x => x.domeny.some(d => pasuje(h, d)));
  return p ? { href: wstaw(p.wzor, url, sub), reklama: p.nazwa } : { href: url, reklama: '' };
}

// Sklepy z kartami w okresie próbnym: mają link bez prowizji, ale z dopiskiem, dzięki któremu widzą w swoich statystykach ruch z tej strony.
// Po umowie sklep dostaje wzór w partnerzy.json. Po odmowie wystarczy go stąd usunąć, wtedy zostaje sama cena bez linku.
export const PROBA = ['lootquest.pl', 'strefamtg.pl', 'flamberg.com.pl', 'cardzhouse.pl'];
// Link do sklepu z listy cen: { href, reklama }. Pusty href = pokazujemy tylko cenę.
export function sklep(url, sub = '') {
  const l = link(url, sub), h = host(url); if (l.reklama) return l;
  return { href: PROBA.some(d => pasuje(h, d)) ? wstaw('{adres}utm_source=holoklaser&utm_medium=referral&utm_campaign={sub}', url, sub) : '', reklama: '' };
}

/* ---------- wzór z jednego przykładowego linku skopiowanego z panelu programu ---------- */
const SUB = /^(epi2?|clickref|click_?ref|sub_?id\d?|customid|ascsubtag|aff_sub\d?|u1)$/i, SUB_PUSTY = /^(sid|s1|ref2|label|source)$/i; // te drugie tylko wtedy, gdy w przykładzie są puste
const DOPISZ = [[/tradedoubler\.com$/, '&epi={sub}'], [/awin1\.com$/, '&clickref={sub}']];
const PARTNER = { 'amazon.': ['tag'], 'ebay.': ['mkcid', 'mkrid', 'siteid', 'campid', 'customid', 'toolid', 'mkevt'] };
// parametry, które opisują produkt albo wyszukiwanie, więc nie należą do wzoru
const PRODUKT = /^(q|k|s|string|search\w*|query|phrase|id\w*|offerid|variant|page|p|sort|order|price_\w+|category|kategoria|linkcode|linkid|th|psc|_nkw|srsltid|fbclid|gclid)$/i;

export function wzorZLinku(przyklad) {
  const s = String(przyklad || '').trim(); let u; try { u = new URL(s); } catch { return { blad: 'To nie jest pełny adres. Skopiuj cały link zaczynający się od https://' }; }
  const h = u.hostname.replace(/^www\./, ''), odk = x => { try { return decodeURIComponent(x); } catch { return x; } };
  // link sieci: adres produktu jest w środku, zakodowany raz albo dwa razy, w parametrze albo w nawiasie (stary zapis Tradedoubler)
  const m = /(https?(?:%253A%252F%252F|%3A%2F%2F|:\/\/)[^&()\s]+)/i.exec(s.slice(8));
  if (m) {
    const w = m[1], dwa = /^https?%253A/i.test(w), cel = dwa ? odk(odk(w)) : odk(w), hc = host(cel);
    if (hc && !pasuje(hc, h)) {
      let wzor = s.replace(w, dwa ? '{url2}' : /%3A/i.test(w) ? '{url}' : '{url}');
      wzor = wzor.replace(/([?&])([\w]+)=([^&]*)/g, (c, z, k, v) => SUB.test(k) || !v && SUB_PUSTY.test(k) ? `${z}${k}={sub}` : c).replace(/(epi2?)\(([^)]*)\)/i, '$1({sub})');
      if (!wzor.includes('{sub}')) { const d = DOPISZ.find(x => x[0].test(h)); if (d) wzor = wzor.includes('(') ? wzor.replace(/url\(/, 'epi({sub})url(') : wzor.replace(/([?&])(url|ued)=\{url/, `$1${d[1].slice(1)}&$2={url`); }
      return { domeny: [hc], wzor };
    }
  }
  // link wprost do sklepu z dopisanym identyfikatorem partnera
  const zn = Object.entries(PARTNER).find(([d]) => h.startsWith(d))?.[1], reszta = [...u.searchParams].filter(([k]) => zn ? zn.includes(k) : !PRODUKT.test(k)), bezUtm = reszta.filter(([k]) => !/^utm_/i.test(k)), par = bezUtm.length ? bezUtm : reszta;
  if (par.length) return { domeny: [h], wzor: '{adres}' + par.map(([k, v]) => `${k}=${SUB.test(k) || !v && SUB_PUSTY.test(k) ? '{sub}' : encodeURIComponent(v)}`).join('&') };
  return { blad: 'Nie widzę w tym linku identyfikatora partnera. Jeśli jest skrócony (np. amzn.to), skopiuj z panelu pełny link do dowolnego produktu.' };
}
