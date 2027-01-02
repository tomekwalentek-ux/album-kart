# Holoklaser

Prywatny album kart kolekcjonerskich Pokémon: katalog, kolekcja, oryginalne obrazy, ceny i wymiana kart. Działa w przeglądarce telefonu.

- **Album** zapisuje się tylko w przeglądarce, w której go używasz. W repozytorium nie ma niczyjej kolekcji. Kopię do pliku robi menu „Więcej”.
- **Obrazy i ceny** wczytują się prosto z otwartej bazy [TCGdex](https://tcgdex.dev). Ceny pochodzą z Cardmarket, a gdy ich brakuje, z TCGplayer. Kursy walut podaje NBP.
- **Wartość** karty to mediana trendu oraz średnich z 7 i 30 dni, z poprawką na stan. Poprawki na stan to założenia, nie notowania.
- **Seria w albumie**: pasek nad kartami wybiera serię i układa ją według numerów. Kart, których brakuje, strona nie chowa, tylko wyszarza, a plus na takiej karcie otwiera dodawanie. Przełącznik „Wszystkie, Mam, Brakuje” je ukrywa i pamięta wybór (`brakujace` i `zBrakami` w `app.js`).
- **Karta obok karty**: strona karty ma strzałki i licznik, a na telefonie działa też przesunięcie palcem. Kolejność bierze się z miejsca, w którym kartę otwarto: albumu, wyników szukania, Radaru, paska na starcie (`sasiedzi` w `app.js`). Po zamknięciu lista stoi na ostatniej obejrzanej karcie.
- **Przycisk Wstecz**: każde wejście do widoku, zestawu, Pokémona i regionu ma własny wpis w historii przeglądarki, razem z filtrami i przewinięciem (`wpis`, `zapamietaj` i obsługa `popstate` w `app.js`). Nowe miejsce, do którego da się wejść, musi wywołać `wpis()`, inaczej Wstecz je pominie.
- **Katalog** zaczyna się od zestawów, z których ktoś ma karty. Otwarta jest tylko najnowsza seria, starsze rozwija naciśnięcie. Zestaw, Pokémon i ilustrator otwierają się jako kafelki z obrazami, a wyniki szukania jako lista. Przełącznik pamięta wybór osobno dla obu (`widokK`).
- **Porównanie z inną listą** (np. z PokéCardex): adres z dopiskiem `#porownaj=` pokazuje, czego brakuje w albumie i co jest tylko w nim. Lista zostaje w Twojej przeglądarce.

## Katalog dla znajomego

Przycisk „Wyślij katalog” tworzy link, w którym zapisana jest lista kart. Otwiera się tylko na tej stronie, a dane nie trafiają na żaden serwer. W linku nie ma cen zakupu, notatek ani miejsca przechowywania. Link pokazuje album z dnia wysłania.

## Ceny kart

- **Źródło**: Cardmarket z bazy TCGdex. Jeśli baza nie ma właściwej ceny z Europy, strona sięga do publicznego cennika Cardmarket, a potem do ceny z USA (TCGplayer) i pisze o tym przy cenie. Tak samo jest z pierwszą edycją, bo Cardmarket liczy ją razem ze zwykłą. Kursy euro i dolara podaje NBP.
- **`poprawki.json`** to lista 1002 kart, którym baza przypisała cenę innej karty, na przykład wersji z ilustracją cenę zwykłej, i 503 kart, którym nie podaje żadnej europejskiej ceny. Wpis ma postać `[numer innej karty albo 0, właściwy numer]`, a numery to `idProduct` z Cardmarket. Ceny z pierwszego numeru strona pomija. Gdy TCGdex poprawi dane, właściwy numer zadziała sam.
- **Ceny na listach**: to samo zadanie zapisuje `ceny-kart.json`, jedną cenę każdej karty katalogu (około 190 kB). Strona pobiera ten plik, gdy ktoś otworzy listę kart, i pokazuje z niego ceny kart, których dokładnej ceny przeglądarka jeszcze nie zna (`cenaE` w `app.js`). Z tych cen liczy też, ile kosztują brakujące karty zestawu, po jednej sztuce najzwyklejszej wersji.
- **Cennik Cardmarket**: zadanie „Cennik Cardmarket” (`.github/workflows/cardmarket.yml`) raz dziennie pobiera publiczny cennik i zapisuje w gałęzi `dane-cardmarket` ceny kart z tej listy oraz dzienny zapis cen kart z działu „Rzadkości”. Strona bierze je stamtąd, gdy TCGdex nie zna właściwej ceny, i podpisuje „Cardmarket”. Dane starsze niż dwa tygodnie pomija. Wyłączenie: zakładka Actions, „Cennik Cardmarket”, trzy kropki, Disable workflow.
- **Duża różnica** między Europą i USA daje ostrzeżenie na stronie karty. Trend równy 0,02 € przy drogiej karcie to brak notowań, więc zastępuje go średnia sprzedaż.
- **Zmiana sposobu liczenia**: podnieś `WERSJA` w `ceny.js`, a każda przeglądarka pobierze ceny od nowa.
- **Link do Cardmarket** otwiera listę kart o tej nazwie w danym zestawie (`cardmarketKarta` w `sklepy.js`, numery zestawów w polu `cm` w `slowniki.json`). Adresy z `idProduct` nie działają bez logowania od grudnia 2026.

## Szukanie

Pole u góry przyjmuje nazwę, numer i zestaw w dowolnej kolejności: „pikachu 25”, „4/102”, „obf 125”, „tg11”. Reguły są w `szukaj.js`, okienko podpowiedzi w `szukaj-okno.js`.

- Literówki i pisownia ze słuchu („pikaczu”, „czarizard”) są poprawiane na słowa z katalogu. Gdy nic nie pasuje, lista pokazuje najbliższe karty i mówi, które słowo pominęła.
- Przy tej samej trafności pierwsze są zestawy, które ktoś zbiera, potem najnowsze.
- Działają polskie nazwy typów i rodzajów („ogień”, „trener”, „holo”) oraz nazwisko ilustratora.
- Na zakładce „Album” i na liście życzeń to samo pole filtruje tylko to, co na ekranie.

## Opis rodzaju karty

Przy wyborze rodzaju, w formularzu i po skanie, stoi ikona „i”. Najechanie myszą, dotknięcie albo wejście klawiszem Tab pokazuje, co to za rodzaj, co na karcie błyszczy i jak go poznać. Teksty i wyjątki dla zestawów z lat 2004–2007 są w `rodzaj-opis.js`.

## Wymiana kart

Zakładka „Wymiana” zestawia podwójne karty z brakami. Podwójne sztuki tego samego rodzaju trafiają na listę „Oddaję” same, a każdą kartę można dodać albo zatrzymać ręką (pole `oddam`). Reguły są w `wymiana.js`, ekrany w `wymiana-widok.js`.

- **Link** `#w=` niesie ofertę (co oddaję, co przyjmę), a `#p=` propozycję wymiany. Działa bez serwera: porównanie liczy przeglądarka osoby, która otworzyła link.
- **Anonimowe szukanie chętnych** potrzebuje serwera z katalogu `serwer/` (Cloudflare Workers, jedna baza SQLite w Durable Object, darmowy plan). Dopóki `strona.json` ma puste pole `wymiana`, strona tej części nie pokazuje.
- **Uruchomienie serwera:** 1) w repozytorium dodaj sekrety `CLOUDFLARE_API_TOKEN` i `CLOUDFLARE_ACCOUNT_ID`, 2) zakładka Actions, „Serwer wymiany”, Run workflow, 3) adres z wyniku wpisz do `strona.json` w polu `wymiana` i uruchom `python3 narzedzia/wydaj.py`. Skrypt nie pozwoli na to bez danych prowadzącego, bo serwer przechowuje kontakty.
- **Wyłączenie:** wyczyść pole `wymiana` i uruchom `wydaj.py`. Serwer usuwa się w panelu Cloudflare.

## Rzadkości

Zakładka „Rzadkości” pokazuje, które rzadkości drożeją i jak na ich tle wypada album. Karty stoją na słupkach, a wysokość słupka to typowa zmiana ceny od lutego 2024. Nazwy, opisy i odczyt danych są w `rzadkosci.js`, ekran w `rzadkosci-widok.js`.

- **Dane** liczy `narzedzia/rzadkosci/policz.mjs` z archiwum [Rarebox Price History](https://github.com/novaoc/rarebox-price-history) (ceny TCGplayer przez [TCGCSV](https://tcgcsv.com)). Do `rzadkosci.json` trafiają tylko wyliczone procenty, bez cen poszczególnych kart. Autorzy archiwum proszą o link, dlatego stoi on pod wykresami.
- **Odświeżanie**: zadanie „Rzadkości” (`.github/workflows/rzadkosci.yml`) liczy wszystko od nowa w każdy poniedziałek i zapisuje wynik w gałęzi `dane-rzadkosci`. Nie potrzebuje kluczy. Strona sprawdza tę gałąź raz na dobę, a bez niej pokazuje plik z repozytorium.
- **Wyścig** obejmuje zestawy wydane do listopada 2023 (era ex) oraz od lutego 2022 do stycznia 2023 (era V). Wszystkie zestawy, także najnowsze, są na liście „Które zestawy drożeją”.
- **Alternate art** nie ma w bazie TCGdex własnej rzadkości. Skrypt rozpoznaje je po tym, że to druga z rzędu karta V albo VMAX tego samego Pokémona.
- **Zmiana** to mediana, więc pojedyncza rekordowa karta jej nie zawyża. Ceny w wyścigu są z USA.
- **Które zestawy drożeją** (`ruch.js`) dzieli zestawy wybranej rzadkości na rosnące, stojące i spadające, z przełącznikiem: miesiąc, kwartał, rok i od początku. Liczby robi `narzedzia/rzadkosci/ruch.mjs` do pliku `ruch.json` w gałęzi `dane-rzadkosci`. Zestaw rośnie albo spada, gdy typowa karta zmieniła cenę o co najmniej 3% i w tę samą stronę poszło 6 z 10 kart, a przy zmianie o 10% i więcej wystarcza sama zmiana. USA i Europa liczą się po równo. Pomijam zestawy, które mają mniej niż 4 karty danej rzadkości.
- **Ceny z Europy** do tej listy zapisuje codziennie zadanie „Cennik Cardmarket” (`historia.json` w gałęzi `dane-cardmarket`, od 31 grudnia 2026). Wcześniejsze dni, od 9 września 2026, zadanie „Rzadkości” czyta z [PokePoke prices](https://github.com/pamatechapps-png/pokepoke-prices); zebrał je CardCorpus. Od kwietnia 2027 ta część przestaje być potrzebna. W archiwum cen z USA nie ma dni od 30 października do 15 grudnia 2026 dla trzech najnowszych zestawów, dlatego przez pierwsze tygodnie mają one w okresie „Miesiąc” tylko ceny z Europy.
- **Co dalej z cenami?** (`trendy.js`) pokazuje trend minimalny, optymalny i maksymalny typowej karty na miesiąc, kwartał i rok, osobno dla ośmiu grup wiekowych kart. Liczy je `narzedzia/rzadkosci/trendy.mjs` z cen w USA do pliku `trendy.json` w gałęzi `dane-rzadkosci`; opis metody jest na początku skryptu. Rok to scenariusz: własne dane obejmują tylko hossę od 2024 roku, więc dochodzi bessa z lat 2021–2023 z danych [CardTrack](https://cardtrack.com/data/seasonality) (CC BY 4.0).
- **Zapis prognoz**: każda prognoza pokazana na stronie trafia do `trendy-zapis.json` w tej samej gałęzi, a po terminie skrypt dopisuje prawdziwy wynik. Z tego jest licznik „Prognozy z tej strony”. Tego pliku nie da się odtworzyć: nie usuwaj gałęzi `dane-rzadkosci`. Gdy GitHub jej nie odda, zadanie kończy się błędem i niczego nie nadpisuje.

## Radar

Zakładka „Radar” to filtry i wykresy dla kart, które w USA kosztują co najmniej 10 dolarów (około 3300 kart). Ten sam rachunek daje trend na stronie każdej z tych kart. Ekran jest w `radar.js`, obliczenia w `radar-licz.js`, filtry i rozumienie tekstu w `radar-filtry.js`, rysunki w `radar-wykresy.js`.

- **Dane**: `narzedzia/rzadkosci/radar.mjs` raz w tygodniu zapisuje w gałęzi `dane-rzadkosci` plik `radar.json` z linią ceny każdej karty od lutego 2024. Linia to jeden znak na dwa tygodnie i zawiera tylko zmiany, bez cen z USA. Ceny w złotych pochodzą z `radar-ceny.json` w gałęzi `dane-cardmarket`, który codziennie zapisuje zadanie „Cennik Cardmarket”.
- **Siła trendu** (0–100) to miejsce karty wśród kart w podobnym wieku (0–2, 2–7, 7–15 i ponad 15 lat). Liczą się po równo: zmiana z miesiąca, zmiana z kwartału, bliskość szczytu roku i małe wahania. Bez wahań na czoło trafiały karty po jednorazowych skokach, a te później często taniały.
- **Sprawdzian**: dla wybranych filtrów strona sama liczy, co działo się później z kartami, które w przeszłości spełniały te same warunki: co dwa tygodnie od lutego 2025, po miesiącu, kwartale i pół roku. Do sprawdzianu wchodzą karty, które w pierwszych 12 tygodniach swoich danych kosztowały średnio co najmniej 10 dolarów, żeby nie wybierać tylko tych, które potem urosły. Ten okres to głównie wzrosty, więc wynik mówi o różnicy między kartami, a nie o tym, co zrobi cały rynek.
- **Na czysto**: kupno za cenę z wysyłką (10 zł), sprzedaż z prowizją (5%, tyle bierze Cardmarket od osób prywatnych). Obie kwoty można zmienić na stronie. Z tego samego rachunku jest próg opłacalności na stronie karty.
- **Wzór siły powstał na tych samych cenach, na których jest sprawdzany.** Dlatego w okienku „Co to jest?” osobno liczą się wyniki od 1 stycznia 2027. Zmiana wzoru oznacza, że trzeba tam wpisać nową datę startu (`START` w `radar.js`).
- **Tekst w wyszukiwarce**: „charizard do 200 zł, rosnące”, „stabilne z lat 2003–2007”. Słowa, które strona rozumie, są na liście `SLOWA` w `radar-filtry.js`, resztę dostaje zwykła wyszukiwarka.
- **Link** `#radar?sila=80&cena=100..` otwiera Radar z tymi samymi filtrami.
- W archiwum cen z USA nie ma kilku zestawów, między innymi HeartGold SoulSilver, Expedition i pierwszego Sun & Moon, więc nie ma ich też w Radarze.
- **Przedruki** (30th Classic Collection, Celebrations Classic Collection) mają w archiwum numery z pierwszych wydań, więc szukam ich po numerze produktu TCGplayer z pola `tp` w `slowniki.json`. Dopasowanie pozostałych kart sprawdziłem tak samo 1 stycznia 2027: 18 519 zgodnych, żadnej błędnej, 397 bez numeru produktu w TCGdex.
- **Ceny, które do siebie nie pasują:** gdy stosunek ceny w Europie do ceny w USA jest ponad osiem razy większy albo mniejszy niż zwykle, karta wypada z Radaru, bo jedna z cen może dotyczyć innej wersji. Numery tych produktów są w polu `x` pliku `radar.json`, żeby ich cena dalej się zapisywała i za tydzień dało się je sprawdzić znowu.
- **Zmiana ceny w Europie** to porównanie dwóch tygodni z tego samego źródła. Pomijam ją, gdy cena z archiwum nie zgadza się z ceną na stronie albo wychodzi ponad dwukrotna w miesiąc lub trzykrotna w kwartał.
- **Nowe zestawy** miały w archiwum przerwę od końca października do połowy grudnia 2026. Ich karty są na liście ze zmianą z kwartału, ale bez siły trendu, dopóki nie zbierze się dość cen.

## Czy warto gradować

Album i katalog mają filtr „Grading” i kolejność od najlepszych do najgorszych, a strona karty pokazuje rachunek. Reguły i założenia są w `grading.js`.

- **Warto**: średni wynik jest na plusie także wtedy, gdy dziesiątek będzie o 30% mniej, a PSA 10 stanieje o 20%. **Na styk**: na plusie tylko przy dzisiejszych cenach. **Nie warto**: na minusie.
- **Zestawy młodsze niż 4 miesiące** i karty z mniej niż 3 sprzedażami PSA 10 dostają najwyżej „Na styk”.
- **Karta z albumu** jest porównywana ze sprzedażą bez oceny, karta z katalogu z zakupem. Sztuki w stanie gorszym niż NM i już ocenione to „Nie warto”.
- **Przycisk w albumie** pokazuje karty „Warto”, a gdy takich nie ma, te „Na styk”.
- **Dane** zbiera zadanie „Ceny PSA” (`.github/workflows/grading.yml`) raz na tydzień i zapisuje w gałęzi `dane-grading`. Potrzebuje sekretu `POKEINVEST_KEY` z darmowym kluczem z [pokeinvest.io](https://www.pokeinvest.io/data-api). Za pierwszym razem uruchom je ręcznie i wpisz 440 kart. Gdy PokeInvest nie zna numeru karty, program szuka jej po nazwie i sprawdza numer, zestaw i cenę.
- **Warunek źródła**: na ekranie z cenami musi być link „Prices by PokeInvest”. Nie wolno udostępniać ich plików.
- **Własne ceny** wpisane na stronie karty zostają w tej przeglądarce i mają pierwszeństwo.
- **Bez danych** filtr i przycisk się nie pokazują. Po zmianie cennika PSA popraw `CENNIK` w `grading.js`.

## Gdzie kupić

Pod każdym zestawem jest lista polskich sklepów z ceną i linkiem.

- Zadanie „Ceny ze sklepów” (`.github/workflows/oferty.yml`) zwykle dwa razy dziennie odwiedza sklepy z listy `narzedzia/oferty/sklepy.json` i zapisuje ceny w gałęzi `dane`. Strona czyta je stamtąd. Obok leży `raport.json` z wynikiem dla każdego sklepu.
- Program przedstawia się jako AlbumKartBot, słucha pliku robots.txt, robi przerwy między stronami i omija sklepy, które odmawiają automatom.
- Na listę trafiają tylko produkty angielskie, które można kupić, z ceną w rozsądnym zakresie. Ceny nie zawierają dostawy.
- **Wyłączenie:** zakładka Actions, „Ceny ze sklepów”, trzy kropki, Disable workflow. GitHub sam wyłącza takie zadania po 60 dniach bez zmian w repozytorium; włącza się je w tym samym miejscu.
- **Plik produktowy** (XML w formacie Ceneo albo Google) ze sklepu lub sieci partnerskiej jest pewniejszy niż odczytywanie stron. Adresy plików wpisuje się w sekrecie repozytorium `FEEDY`: `[{"id":"sklep","nazwa":"Sklep","adres":"sklep.pl","url":"https://..."}]`.

## Booster czy pojedyncze karty

Okno liczy z kart, których brakuje w albumie, co wyjdzie taniej: otwieranie boosterów czy kupowanie osobno. Otwiera się z nagłówka zestawu w katalogu i w albumie, z okna z cenami i z „Zakupów”. Rachunek jest w `oplaca.js`, ekran w `oplaca-widok.js`.

- Szanse trafienia nie są podawane przez producenta. Tabela `SZANSE` w `oplaca.js` to zliczenia otwartych boosterów, zebrane 2 stycznia 2027: TCGplayer (od 1200 do 8500 boosterów na zestaw), a dla Delta Reign i Shrouded Fable serwis Poké Life (2152 i 1008 boosterów). Liczby TCGplayer czytane były przez zestawienia setpulls.com, cardtrack.com, poke-life.com i pokebeach.com. Zestaw bez zliczeń nie ma wejścia do okna.
- Nowy zestaw: dopisz wiersz w `SZANSE`, a gdy booster ma inny układ niż 4 Common, 3 Uncommon, 2 reverse i 1 Rare, także w `UKLAD`.
- Karty tej samej rzadkości mają równe szanse. Kartę w miejscu reverse liczę jako dowolną Common, Uncommon albo Rare. Boostery z samymi rzadkimi kartami i karty RGB Rare są pominięte.
- „Zwykle” to środkowy wynik z 200 do 1000 losowań, z tym samym ziarnem, żeby liczba nie zmieniała się przy każdym otwarciu okna. Średnie (nowe karty, koszt reszty zestawu) liczy wzór, zgodny z losowaniem do 1 karty na box.
- Do ceny karty z Cardmarketu dochodzi kwota wybrana w oknie, na start 1 zł. To założenie, nie dane.

## Panele po bokach

Na szerokim ekranie obok treści stoją panele z `boki.js`: po lewej zestawy, po prawej karty, których brakuje w oglądanym zestawie, albo lista życzeń, gdy ma co najmniej 3 karty. Dwa panele są od 1765 pikseli szerokości okna, jeden (prawy) od 1515. Te progi są też w `styl.css`, więc zmieniaj je w obu miejscach.

- Komuś, kto zbiera zestaw, podpowiadamy karty do 300 zł (`LIMIT`). Kto nie ma z niego żadnej karty, widzi najcenniejsze.
- Produktów nie rysujemy. Rysunek boostera wyglądał jak prawdziwy towar i wprowadzał w błąd. Zdjęcie pojawia się tylko w oknie z cenami i tylko takie, do którego mamy prawo (`zdjecia.json`, `narzedzia/zdjecia/dodaj.py`).
- Lewy panel jest na Starcie, w albumie i w otwartym zestawie. Na liście zestawów go nie ma, bo powtarzałby środek strony.
- Panele można ukryć w „Dopasuj wygląd”.

## Linki partnerskie

Każdy link do sklepu przechodzi przez `partnerzy.js`. Jeden wpis w `partnerzy.json` zamienia wszystkie linki do danego sklepu, także przyszłe, i dodaje przy nich oznaczenie „reklama”. Pusta lista to zwykłe linki.

Nowy program: `node narzedzia/partner.mjs "Nazwa" "dowolny link skopiowany z panelu"`. Skrypt sam rozpoznaje w nim identyfikator partnera.

## Nazwa, domena i dane prowadzącego

Wszystko jest w jednym pliku `strona.json`. Po zmianie uruchom `python3 narzedzia/wydaj.py`. Skrypt wpisze nazwę do nagłówka, opisu dla wyszukiwarek i ikony na telefonie, a dane prowadzącego do stron `zasady.html` i `prywatnosc.html` (ich teksty są w `narzedzia/strony/`).

- Bez domeny strona jest ukryta przed wyszukiwarkami, a oba teksty mają napis „Projekt”.
- Z domeną skrypt dodaje mapę strony i otwiera ją dla wyszukiwarek. Nie pozwoli na to, gdy brakuje nazwy, adresu albo e-maila prowadzącego.

## Skanowanie

Skaner działa w całości w telefonie. Zdjęcia nigdzie nie wychodzą i nigdzie się nie zapisują.

1. **Obraz.** Skaner porównuje kartę z odciskami ponad 21 tysięcy obrazów i wybiera najbliższe.
2. **Numer.** Czytnik tekstu odczytuje numer z dołu karty, na przykład 059/131.
3. **Decyzja.** Karta jest pewna tylko wtedy, gdy obraz i numer się zgadzają albo obraz pasuje do jednej jedynej karty. W pozostałych przypadkach strona pyta.
4. **Wersje.** Gdy zestaw ma kilka wersji tej samej karty (np. 30 Pikachu z 30th Celebration), można wybrać właściwą z listy ułożonej od najbardziej podobnej. Te Pikachu mają na dole dwa numery i skaner rozumie oba: 036/128 to także 14/30.
5. **Powtórki.** Przy karcie, która jest już w albumie, strona mówi o tym i pyta, czy dodać następny egzemplarz.

Czytnik tekstu ma około 9,5 MB i pobiera się przy pierwszym skanowaniu.

## Pliki

| Plik | Co robi |
| --- | --- |
| `index.html`, `styl.css` | układ i wygląd |
| `app.js` | ekrany, wyszukiwanie, formularze |
| `magazyn.js` | zapis albumu w przeglądarce (IndexedDB) |
| `ceny.js`, `poprawki.json` | ceny kart, kursy walut i lista błędnych przypisań |
| `grading.js` | czy warto gradować: rachunek i ceny PSA |
| `rzadkosci.js`, `rzadkosci-widok.js`, `rzadkosci.json` | które rzadkości drożeją i jak wypada album |
| `ruch.js` | które zestawy drożeją w miesiąc, kwartał, rok i od początku |
| `trendy.js` | trzy trendy cen na miesiąc, kwartał i rok oraz sprawdzian prognoz |
| `wersja.js` | pilnuje nowej wersji strony: pyta o nią przy każdym powrocie do aplikacji i sam ją wczytuje, a gdy ktoś ma otwarte okno, pokazuje pasek |
| `boki.js` | panele po bokach strony na szerokim ekranie: zestawy i karty do zdobycia |
| `oplaca.js`, `oplaca-widok.js` | „Booster czy pojedyncze karty?”: szanse trafienia, rachunek i okno |
| `radar.js`, `radar-licz.js`, `radar-filtry.js`, `radar-wykresy.js` | filtry, sprawdzian, mapa i trend kart dla inwestujących |
| `skaner.js`, `skaner/` | rozpoznawanie kart z aparatu i zdjęć |
| `sklepy.js` | linki do boosterów, boxów i akcesoriów w Allegro, Ceneo i Amazon.pl |
| `oferty.js` | ceny ze sklepów, okazje |
| `partnerzy.js`, `partnerzy.json` | linki partnerskie |
| `katalog.js` | katalog dla znajomego zapisany w adresie strony |
| `strona.json`, `zasady.html`, `prywatnosc.html` | nazwa i dane prowadzącego, teksty o stronie |
| `_headers` | ustawienia dla Cloudflare Pages |
| `sw.js` | praca bez internetu |
| `karty.json`, `slowniki.json` | katalog kart zbudowany z bazy TCGdex |
| `narzedzia/` | zbieranie cen, dodawanie programu partnerskiego, numer wersji (`wydaj.py`) |

## Cudze składniki

Zobacz [LICENCJE.md](LICENCJE.md). Pokémon i nazwy postaci to znaki towarowe Nintendo, Creatures i GAME FREAK. Projekt nie jest z nimi związany, a obrazów kart nie przechowuje.
- Powiadomienia o cenach działają bez serwera: `sw.js` budzi się w zainstalowanej aplikacji (Periodic Background Sync, Android), pobiera ceny i porównuje je z listą życzeń regułami z `alerty.js`. Plik `tlo.js` składa `narzedzia/wydaj.py`, więc go nie edytuj.
- Które sklepy z listy cen mają link: `PROBA` w `partnerzy.js` (okres próbny, link z `utm_source=holoklaser`) oraz programy w `partnerzy.json`. Pozostałe pokazują samą cenę.
