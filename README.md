# Album kart

Prywatny album kart kolekcjonerskich Pokémon: katalog, kolekcja, oryginalne obrazy i ceny. Działa w przeglądarce telefonu, bez serwera.

- **Album** zapisuje się tylko w przeglądarce, w której go używasz. W repozytorium nie ma niczyjej kolekcji. Kopię do pliku robi menu „Więcej”.
- **Obrazy i ceny** wczytują się prosto z otwartej bazy [TCGdex](https://tcgdex.dev). Ceny pochodzą z Cardmarket, kurs euro z NBP.
- **Wartość** karty to mediana trendu oraz średnich z 7 i 30 dni, z poprawką na stan. Poprawki na stan to założenia, nie notowania.

## Pliki

| Plik | Co robi |
| --- | --- |
| `index.html`, `styl.css` | układ i wygląd |
| `app.js` | ekrany, wyszukiwanie, formularze |
| `magazyn.js` | zapis albumu w przeglądarce (IndexedDB) |
| `ceny.js` | ceny i kurs |
| `sw.js` | praca bez internetu |
| `karty.json`, `slowniki.json` | katalog kart zbudowany z bazy TCGdex |

## Cudze składniki

Zobacz [LICENCJE.md](LICENCJE.md). Pokémon i nazwy postaci to znaki towarowe Nintendo, Creatures i GAME FREAK. Projekt nie jest z nimi związany, a obrazów kart nie przechowuje.
