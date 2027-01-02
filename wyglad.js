// Wygląd wybrany w oknie „Dopasuj wygląd”. Zwykły skrypt w nagłówku, żeby kolor okładki był od razu, bez mignięcia.
(function () {
  var DOM = { okladka: 'czerwona', tryb: '', karty: 'srednie', folia: true, nazwa: '', polki: 'ruch' };
  var OKLADKI = { czerwona: 'Czerwona', granatowa: 'Granatowa', morska: 'Morska', zielona: 'Zielona', fioletowa: 'Fioletowa', rozowa: 'Różowa', grafitowa: 'Grafitowa' };
  function wczytaj() { var w = {}; try { w = JSON.parse(localStorage.getItem('wyglad')) || {}; } catch (e) { } w = Object.assign({}, DOM, w); if (w.polki !== 'nie') w.polki = 'ruch'; return w; } // polki: panele po bokach, 'nie' je ukrywa
  function zastosuj(w) {
    var r = document.documentElement;
    r.dataset.okladka = OKLADKI[w.okladka] ? w.okladka : 'czerwona'; r.dataset.karty = w.karty; r.dataset.folia = w.folia ? 'tak' : 'nie'; r.dataset.boki = w.polki === 'nie' ? 'nie' : 'tak';
    if (w.tryb) r.dataset.theme = w.tryb; else delete r.dataset.theme;
    // pasek przeglądarki w kolorze okładki
    var k = getComputedStyle(r).getPropertyValue('background-color');
    document.querySelectorAll('meta[name=theme-color]').forEach(function (m) { if (k && k !== 'rgba(0, 0, 0, 0)') m.content = k; });
  }
  window.Wyglad = { OKLADKI: OKLADKI, wczytaj: wczytaj, zastosuj: zastosuj, zapisz: function (w) { try { localStorage.setItem('wyglad', JSON.stringify(w)); } catch (e) { } zastosuj(w); } };
  zastosuj(wczytaj());
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { zastosuj(wczytaj()); });
})();
