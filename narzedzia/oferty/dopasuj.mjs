// Z nazwy produktu w sklepie robi: zestaw, rodzaj produktu i język. Nazwy w sklepach są różne, więc w razie wątpliwości zwraca powód odrzucenia.
const ENC = { amp: '&', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', eacute: 'é', oacute: 'ó', trade: '', reg: '', times: 'x', hellip: ' ', rsquo: "'", lsquo: "'" };
export const odkoduj = s => String(s ?? '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (c, n) => ENC[n] ?? c);
export const norm = s => ' ' + odkoduj(s).replace(/ł/g, 'l').replace(/Ł/g, 'L').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/ (and|i|oraz) /g, ' ').trim() + ' ';

// nazwy, które są też nazwami całych serii, więc liczą się tylko wtedy, gdy w tytule nie ma innego zestawu
const SERIE = new Set(['me01', 'sv01', 'swsh1', 'sm1']);
const INNE_NAZWY = { '30th': ['30th anniversary', '30th celebrations'], 'sv03.5': ['scarlet violet 151', 'pokemon 151', 'mew 151'], 'swsh10.5': ['pokemon go'], 'swsh12.5': ['crown zenith'] };
// bez własnych boosterów albo części innych zestawów
const POMIN = /^(mcd|20\d\d|mep|mee|svp|sve|swshp|smp|mfb|fut|tk-|sma$|det1)|cc$|gg$|tg$|sv$|-c$/;

export function przygotujZestawy(zestawy) {
  const L = [];
  for (const z of zestawy) {
    if (z.d < '2017-02' || POMIN.test(z.id) && z.id !== '30th') continue;
    const n = z.id === 'sv03.5' ? [] : [z.n];
    for (const x of [...n, ...(INNE_NAZWY[z.id] || [])]) L.push([norm(x), z.id]);
  }
  return L.sort((a, b) => b[0].length - a[0].length);
}

function zestaw(T, Z) {
  let R = T; const o = new Set();
  for (const [n, id] of Z) if (R.includes(n)) { o.add(id); R = R.split(n).join(' | '); }
  if (!o.size && / 151 /.test(T)) o.add('sv03.5');
  const w = [...o].filter(x => !SERIE.has(x)), k = w.length ? w : [...o];
  return k.length === 1 ? k[0] : k.length ? 'kilka' : null;
}

const JEZYK = / (jap\w*|jpn?|chin\w*|chn|cn|kore\w*|kor|kr|simplified|traditional|tajsk\w*|thai|indonez\w*|niemiec\w*|german|deutsch|francus\w*|french|wlosk\w*|italian|hiszpan\w*|spanish|portug\w*) /;
// akcesoria, pojedyncze karty, losowe paczki i usługi, które udają boostery
const NIE = / (akryl\w*|acryl\w*|plexi\w*|etui|protector\w*|ochron\w*|oslon\w*|pokrow\w*|pudelko (na|ochr|akr|do)|futeral|stojak\w*|gablot\w*|ekspozytor|wieszak|uchwyt|stand|sleeves|koszulki|deck box|toploader\w*|album|segregator|portfolio|pro binder|playmat|mata|plakat|naklejk\w*|puzzle|figurk\w*|maskot\w*|plusz\w*|klocki|mega construx|lego|single|singiel|singles|psa|cgc|bgs|graded|slab|kod online|kody|code card|empty|pust\w*|repack\w*|przepak\w*|mystery|losow\w*|live|break|otwieranie|voucher|bon|karta podarunkowa|digital|ksiazk\w*|art set|zestaw art|artset|proxy|custom|topps|panini|one piece|lorcana|magic|yu gi oh|yugioh) /;

// Zwraca { zestaw, typ } albo { nie: powód }
export function dopasuj(nazwa, Z) {
  const T = norm(nazwa), z = zestaw(T, Z);
  if (!z) return { nie: 'zestaw' }; if (z === 'kilka') return { nie: 'kilka zestawów' };
  if (JEZYK.test(T)) return { nie: 'język' };
  if (NIE.test(T)) return { nie: 'akcesoria' };
  const t = typ(T);
  return t ? { zestaw: z, typ: t } : { nie: 'rodzaj' };
}

function typ(T) {
  const etb = / (elite trainer|elite trainers|etb) /.test(T), wiele = / (case|karton|wielopak|zestaw \d+ (box|etb)|[2-9] ?x|1[0-9] ?x|x ?[2-9]|x ?1[0-9]|[2-9] szt\w*) /.test(T);
  if (etb) return / (pokemon center|pokemoncenter|pc) /.test(T) || / pokemon center /.test(T) ? 'etbpc' : wiele || / (display|zestaw 2|2 etb|both|komplet) /.test(T) ? null : 'etb';
  if (/ build (n )?battle /.test(T) || / build battle /.test(T)) return / (stadium|display|10) /.test(T) || wiele ? null : 'bnb';
  if (/ bundle /.test(T)) return / (display|10x|25|case) /.test(T) || wiele ? null : 'bundle';
  if (/ (tin|tins|puszka|mini tin|premium collection|collection|kolekcja|ex box|v box|vmax box|vstar box|gift|calendar|kalendarz|trainers toolkit|league battle|battle deck|deck|talia|poster|figure|pin|upc|ultra premium|super premium|surprise box|special) /.test(T)) return null;
  const pol = / (half|polowa|pol|polowka) /.test(T) || / 18 /.test(T);
  if (/^ (36|18) (pokemon|x) /.test(T) || / (booster box|boosterbox|booster display|boosters display|display box|display|booster boxy|box boosterow|36 booster\w*|booster 36|box 36|36 szt\w*|36 saszetek|half box|box 18) /.test(T)) return wiele && !/ 36 | 18 /.test(T) || / (case|karton|6 booster box|blister) /.test(T) ? null : pol ? 'pol' : 'box';
  if (/ (blister\w*|checklane) /.test(T)) return / (3 ?pack|3pack|3 ?pk|three|trojpak|3 booster\w*|3x|3 x|3 pak|3 szt) /.test(T) ? 'blister3' : / (2 ?pack|2 booster\w*|display|case) /.test(T) ? null : 'blister';
  if (/ (3 ?pack|3pack|3 ?pk|three pack|trojpak) /.test(T)) return 'blister3';
  if (/ (booster\w*|saszetk\w*) /.test(T)) return wiele || / (\d+ booster\w*|booster\w* \d+ szt\w*|2 ?pack|4 ?pack|6 ?pack|box|zestaw|komplet|pakiet|wszystkie|4 art|set) /.test(T.replace(/^ zestaw kart /, ' ').replace(/ 1 (booster|saszetka|szt|paczka)/g, ' $1').replace(/ \d+ kart/g, '')) ? null : 'booster';
  return null;
}

// Zakres cen, w którym oferta jest wiarygodna. Poza nim to zwykle zaliczka, błąd albo inny produkt.
export const ZAKRESY = { booster: [12, 250], box: [350, 9000], pol: [180, 4500], etb: [130, 5000], etbpc: [250, 9000], bundle: [90, 2500], blister: [18, 75], blister3: [50, 700], bnb: [60, 1500] };
