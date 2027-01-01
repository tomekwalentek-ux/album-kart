# Cudze składniki

| Składnik | Autorzy | Licencja |
| --- | --- | --- |
| Dane kart w `karty.json` i `slowniki.json`, obrazy i ceny przez API | [TCGdex](https://github.com/tcgdex/cards-database) | MIT, tekst w `licencje/MIT-TCGdex.txt` |
| Czcionki Cabin i Cabin Condensed | The Cabin Project Authors | SIL OFL 1.1, tekst w `czcionki/OFL.txt` |
| SheetJS 0.18.5 (`lib/xlsx.full.min.js`) | SheetJS LLC | Apache 2.0 |
| Odciski obrazów kart (`skaner/odciski.bin`) i sposób ich liczenia (`skaner/odcisk.c`) | [Bindtopia](https://github.com/7ucardie/Bindtopia) | MIT, tekst w `licencje/MIT-Bindtopia.txt` |
| Modele czytające tekst PP-OCRv4 (`skaner/czytnik.onnx.gz`, `skaner/wykrywacz.onnx.gz`) | [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), wersja ONNX z [RapidOCR](https://github.com/RapidAI/RapidOCR) | Apache 2.0, teksty w `licencje/` |
| ONNX Runtime Web 1.31.1 (`skaner/ort*`) | Microsoft Corporation | MIT, tekst w `licencje/MIT-ONNX-Runtime.txt` |
| Numery produktów w `poprawki.json` | własne porównanie danych TCGdex z publiczną listą produktów Cardmarket, sprawdzone z listą poprawek CardCorpus | CardCorpus: CC BY 4.0 |
| Ceny w gałęzi `dane-cardmarket` | publiczny cennik [Cardmarket](https://www.cardmarket.com) | bez licencji; przy cenie zawsze jest nazwa Cardmarket i dzień notowań |
| Procenty zmian cen w `rzadkosci.json` | wyliczone z [Rarebox Price History](https://github.com/novaoc/rarebox-price-history), ceny TCGplayer przez [TCGCSV](https://tcgcsv.com) | bez licencji; autorzy proszą o link, plik nie zawiera cen kart |
| Zmiany cen zestawów w `ruch.json` (gałąź `dane-rzadkosci`) | wyliczone z Rarebox Price History, a w Europie z publicznego cennika Cardmarket; dni od 9 września do 30 grudnia 2026 z [PokePoke prices](https://github.com/pamatechapps-png/pokepoke-prices), zebrane przez [CardCorpus](https://www.cardcorpus.com) | CardCorpus: CC BY 4.0; reszta bez licencji. Plik zawiera tylko zmiany w procentach, bez cen kart, a źródła są podane pod listą |
| Trendy w `trendy.json` i zapis prognoz (gałąź `dane-rzadkosci`) | wyliczone z Rarebox Price History; miesięczne zmiany cen z lat 2021–2024 w `narzedzia/rzadkosci/trendy.mjs` przepisane z [CardTrack, Pokémon card price seasonality](https://cardtrack.com/data/seasonality) | CardTrack: CC BY 4.0, źródło jest podane pod wykresami; reszta bez licencji. Plik zawiera tylko procenty, bez cen kart |
| Linie cen w `radar.json` (gałąź `dane-rzadkosci`) | wyliczone z Rarebox Price History; zmiany w Europie z tych samych źródeł co w `ruch.json` | jak wyżej. Plik zawiera tylko zmiany, zaokrąglone do 0,5%, bez cen kart, a źródła są podane pod listą |

Zmiany w modelach PP-OCRv4: czytnik zna tylko 132 znaki, które występują na kartach, a wagi obu modeli są zapisane w połowie precyzji.

Skany kart, których nie ma w bazie TCGdex, strona wyświetla prosto z serwera obrazów TCGplayer. Repozytorium nie zawiera żadnych obrazów kart.
