// Gdzie kupić boostery, boxy i akcesoria.
// Tu są tylko gotowe wyszukiwania w dużych serwisach, posortowane od najtańszych tam, gdzie serwis to umie. Ceny ze sklepów są w oferty.js.
// Kody partnerskie dopisuje osobno partnerzy.js.

// typ: [nazwa, słowa w wyszukiwarce, od ilu zł szukać]; próg odsiewa pojedyncze karty i puste opakowania (moje założenie)
export const PRODUKTY = {
  booster: ['Booster', 'booster', 12],
  box: ['Booster box', 'booster box', 250],
  pol: ['Pół boxa', 'half booster box', 180],
  etb: ['Elite Trainer Box', 'elite trainer box', 120],
  bundle: ['Booster Bundle', 'booster bundle', 90],
  blister3: ['3-Pack Blister', '3 pack blister', 50],
  blister: ['Blister', 'checklane blister', 18],
  bnb: ['Build & Battle', 'build battle box', 60],
  etbpc: ['ETB Pokémon Center', 'pokemon center elite trainer box', 250],
  inne: ['Inne zestawy', 'box', 60],
};

// id: [nazwa, do czego, słowa w wyszukiwarce]
export const AKCESORIA = {
  koszulki: ['Koszulki', 'na każdą kartę', 'koszulki na karty pokemon'],
  toploadery: ['Toploadery', 'sztywna osłona na droższe karty', 'toploader na karty 35pt'],
  strony: ['Strony 9 kieszeni', 'do segregatora A4', 'strony na karty 9 kieszeni do segregatora'],
  albumy: ['Albumy', 'na całą kolekcję', 'album na karty pokemon'],
  pudelka: ['Pudełka', 'na talie i zapas kart', 'pudełko na karty kolekcjonerskie'],
  magnes: ['Etui magnetyczne', 'na najcenniejsze karty', 'etui magnetyczne na kartę 35pt'],
};

// promki, talie startowe i energie nie mają własnych boosterów
const BEZ_BOOSTEROW = /promos$|trainer kit|futsal|energy$|^pop series|best of game|starter set|creator pack|rumble|southern islands|yellow a|my first battle/i;
// zestawy specjalne: bez booster boxów, są w innych opakowaniach
const BEZ_BOXU = new Set(['30th', 'me02.5', 'sv10.5b', 'sv10.5w', 'sv08.5', 'sv06.5', 'sv04.5', 'sv03.5', 'swsh12.5', 'swsh10.5', 'cel25', 'swsh4.5', 'swsh3.5', 'sm115', 'sm7.5', 'sm3.5', 'det1', 'g1', 'dc1', 'dv1']);
// podzestaw trafia się w boosterach zestawu głównego
const GLOWNY = { '30th-c': ['30th', '30th Celebration'], cel25cc: ['cel25', 'Celebrations'], 'swsh12.5gg': ['swsh12.5', 'Crown Zenith'], 'swsh4.5sv': ['swsh4.5', 'Shining Fates'], sma: ['sm115', 'Hidden Fates'], exu: ['ex10', 'Unseen Forces'] };

// Co da się kupić z danego zestawu: { nazwa, typy, stary } albo null
export function doKupienia(z, dzis = new Date()) {
  const rok = z.d.slice(0, 4);
  if (/mcdonald/i.test(z.n)) return { nazwa: "McDonald's " + rok, id: z.id, typy: ['booster'], stary: rok < '2021' };
  if (BEZ_BOOSTEROW.test(z.n) || z.id === 'miscp') return null;
  const [id, nazwa] = GLOWNY[z.id] || [z.id, z.n.replace(/ Trainer Gallery$/, '')];
  const stary = dzis - new Date(z.d) > 3.5 * 365 * 864e5;
  return { nazwa, id, stary, typy: ['booster', ...(BEZ_BOXU.has(id) ? [] : ['box']), ...(z.d > '2013-10' ? ['etb'] : []), ...(stary ? [] : ['inne'])] };
}

// Najtańsze boostery to zwykle wydania azjatyckie. Allegro pomija oferty ze słowem poprzedzonym minusem, Ceneo i Amazon tego nie mają.
const AZJA = ['chinese', 'chn', 'chiński', 'chińska', 'japanese', 'jap', 'jp', 'japoński', 'japońska', 'korean', 'kor', 'koreański', 'koreańska'];

const fraza = s => s.replace(/['’]/g, '').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();

// [nazwa sklepu, adres, co się otworzy]
export function sklepy(tekst, od = 0, bezAzji = false) {
  const q = fraza(tekst), u = encodeURIComponent(q), a = bezAzji ? encodeURIComponent(AZJA.map(x => ' -' + x).join('')) : '';
  return [
    ['Allegro', `https://allegro.pl/listing?string=${u}${a}&order=d${od ? '&price_from=' + od : ''}`, 'od najniższej ceny z dostawą'],
    ['Ceneo', 'https://www.ceneo.pl/;szukaj-' + q.split(' ').map(encodeURIComponent).join('+'), 'porównanie cen w sklepach'],
    ['Amazon.pl', 'https://www.amazon.pl/s?k=' + u, 'oferty Amazona i sprzedawców'],
  ];
}

export const szukajZestawu = (nazwa, typ) => `pokemon ${nazwa.replace(/^Pokémon /, '')} ${PRODUKTY[typ][1]}`;
// Strony kart pod numerem produktu (Products?idProduct=) Cardmarket pokazuje tylko zalogowanym: „Please login and retry”.
// Wyszukiwarka działa dla każdego, ale nie rozumie numeru karty. Dlatego szukam samej nazwy w obrębie jednego zestawu.
const TYPY = '(?:Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy)';
export function nazwaCM(nazwa, pokemon = '', fr = false) {
  if (pokemon && (fr || !/[A-Za-z]/.test(nazwa))) return pokemon; // zestawy wydane tylko po francusku i japońsku
  return nazwa.replace(/’/g, "'").replace(/^_+'s /, '').replace(/ [([].*$/, '').replace(/^M (?=[A-Z])/, 'M') // „M Charizard EX” to tam „MCharizard EX”
    .replace(/ (?:G|GL|FB|C|E4)(?= LV\.X$|$)/, '').replace(/^(Unown|Fairy Charm|Unit Energy|Blend Energy|Ancient Technical Machine) .*/, '$1') // tam znaczek albo skrót
    .replace(new RegExp(`^((?!Basic)\\S+) ${TYPY} Energy$`), '$1 Energy').replace(/^Powerful Colorless/, 'Powerful').replace(/^(Impostor |Prof\. )(?=.*Oak)/, '')
    .replace(/[^\p{L}\p{N}'&.\- ]+/gu, ' ').replace(/\s+/g, ' ').trim();
}
export const cardmarketKarta = (nazwa, zestaw) => 'https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=' + encodeURIComponent(nazwa) + (zestaw ? '&idExpansion=' + Number(zestaw) : '');
export const cardmarket = (nazwa, typ) => 'https://www.cardmarket.com/en/Pokemon/Products/Search?searchString=' + encodeURIComponent(fraza(`${nazwa} ${PRODUKTY[typ][1]}`));

// Ile czego potrzeba na album: opakowania po 100 koszulek, strony po 9 kieszeni z kartą z obu stron
export const naAlbum = n => ({ koszulki: Math.ceil(n / 100) * 100, strony: Math.ceil(n / 18) });
