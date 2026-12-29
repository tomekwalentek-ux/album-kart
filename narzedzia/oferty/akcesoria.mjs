// Rozpoznaje akcesoria do kart w standardowym rozmiarze (63 x 88 mm), takim jak karty Pokémon. W razie wątpliwości zwraca null.
import { norm } from './dopasuj.mjs';

// Zakres cen, w którym oferta jest wiarygodna (jedno opakowanie)
export const ZAKRESY_AKC = { koszulki: [4, 90], toploadery: [8, 70], strony: [.8, 90], albumy: [15, 300], pudelka: [5, 200], magnes: [5, 70] };
const OBCE = / (japan\w*|japon\w*|small|mini|yugioh|yu gi oh|tarot|euro|european|american|usa|square|kwadrat\w*|oversize\w*|jumbo|graded|slab|psa|cgc|monet\w*|znaczk\w*|banknot\w*|figur\w*|foto|zdjec\w*|case|karton|display|zestaw|bundle|komplet|mesk\w*|damsk\w*|dzieciec\w*|baseball\w*|bluz\w*|shirt|team bags?|combo|grading|semi rigid|dragon ball|one piece|lorcana) /;
export function akcesorium(nazwa) {
  const T = norm(nazwa), m = /(?: |x)(\d\d)(?: \d{1,2})? ?(?:mm)? ?x ?(\d\d\d?)/.exec(T); // rozmiar koszulki: 63 do 67 mm szerokości
  if (OBCE.test(T) || m && (+m[1] < 63 || +m[1] > 67)) return null;
  const album = / (album\w*|binder\w*|klaser\w*|portfolio\w*|segregator\w*) /.test(T), pudelko = / (deck ?box\w*|deck case|flip deck|pudelk\w*|box na (karty|talie)\w*) /.test(T);
  if (/ (one touch|magnet\w*|magnetic) /.test(T)) return album || pudelko || / (mata|tablica|flip|side) /.test(T) || !/ (one touch|holder|etui|\d\d ?pt) /.test(T) || / (75|100|130|180|260|360) ?pt /.test(T) || / booster\w* /.test(T) ? null : 'magnes';
  if (/ (toploader\w*|top loader\w*|toploadery) /.test(T)) return album || pudelko || / (sleeve\w*|koszulk\w*|stojak|do toploader\w*|na toploader\w*|for toploader\w*|1 szt\w*|75 ?pt|1[0-9]0 ?pt|thick|gruby) /.test(T) ? null : 'toploadery';
  if (/ (9|18) ?(kieszen\w*|pocket\w*|kart) /.test(T) && / (stron\w*|page\w*|wklad\w*|silver|platinum) /.test(T) && !/ (album\w*|binder\w*|klaser\w*|portfolio\w*) /.test(T)) return 'strony';
  if (pudelko && !album) return / (booster\w*|puzzle|etb) /.test(T) ? null : 'pudelka';
  if (album) return / (stron\w* do|wklad\w*|page\w*|naklej\w*|toploader\w*) /.test(T) ? null : 'albumy';
  if (/ (koszulk\w*|sleeves|sleeve|protektor\w*) /.test(T)) return / (inner|perfect|fit|outer|over|duze|large|top loading|art print) /.test(T) || !/ (pokemon|standard\w*|6[3-7]|ultra pro|dragon shield|gamegenic|ultimate guard|matte|penny|soft) /.test(T) ? null : 'koszulki';
  return null;
}
// Które strony sprawdzać najpierw: nazwy wskazujące na karty Pokémon i typowe opakowania
export const waga = nazwa => { const T = norm(nazwa); return (/ pokemon /.test(T) ? 4 : 0) + (/ (ultra pro|standard\w*|penny|soft) /.test(T) ? 2 : 0) + (/ (100|25|50|35 ?pt) /.test(T) ? 2 : 0) - (/ (mtg|magic|lorcana|one piece|star wars|warhammer|flesh|altered|dragon ball|naruto|digimon|league) /.test(T) ? 5 : 0); };
