// Co to za rodzaj karty i jak go poznać: opis w okienku przy ikonie „i”, przy wyborze rodzaju.
// Wyjątki według zestawów: Bulbapedia, hasło „Holofoil”, sprawdzone 30 grudnia 2026.

// EX Hidden Legends do EX Power Keepers (2004–2007): folia reverse holo jest w obrazku, a nie dookoła niego
const W_OBRAZKU = /^ex(5|6|7|8|9|1[0-6])$/;
const CALA = /Ultra|Double|Illustration|Secret|Hyper|VMAX|VSTAR|Rare V\b|rare V\b|LV\.X|PRIME|LEGEND|Full Art|Shiny|Radiant|Amazing|Mega Attack|Futuristic|RGB|Black White/;
const DODATKI = {
  shadowless: 'Shadowless: po prawej stronie ramki obrazka nie ma cienia.', unlimited: 'Unlimited: zwykły nakład, bez znaczka 1. edycji. Po prawej stronie ramki obrazka jest cień.',
  '1999-2000-copyright': 'Na dole karty jest rok 1999-2000.', '1999-copyright': 'Na dole karty jest rok 1999.', 'no-e-reader': 'Na brzegu karty nie ma paska z drobnymi kropkami.',
  'missing-expansion-symbol': 'Przy obrazku brakuje symbolu zestawu. To błąd druku.', 'japanese-back': 'Tył karty jest japoński.', 'blue-border': 'Ramka jest niebieska.', 'gold-border': 'Ramka jest złota.', 'missing-hp': 'Na karcie brakuje liczby HP. To błąd druku.', 'no-holo-error': 'Powinna być holo, ale nie ma folii. To błąd druku.',
  '1st-edition': '1. edycja: pod obrazkiem, po lewej, jest mały czarny znaczek z jedynką.', 'set-logo': 'Na obrazku jest nadrukowane logo zestawu.', '30th-anniversary': 'Na karcie jest znaczek 30-lecia.', '25th-celebration': 'Na karcie jest znaczek 25-lecia.',
  staff: 'Na obrazku jest napis STAFF, dla obsługi turnieju.', 'pre-release': 'Na obrazku jest napis PRERELEASE.', snowflake: 'Na karcie jest znaczek płatka śniegu.', winner: 'Na karcie jest napis WINNER, dla zwycięzcy.', 'pokemon-center': 'Na karcie jest znaczek sklepu Pokémon Center.',
  cosmos: 'Wzór folii: kropki i kółka różnej wielkości.', pokeball: 'Wzór folii: powtarzające się kule Poké Ball.', masterball: 'Wzór folii: powtarzające się kule Master Ball, z literą M.', energy: 'Wzór folii: symbole energii.', firework: 'Wzór folii: fajerwerki na całej karcie poza obrazkiem.',
  'cracked-ice': 'Wzór folii: nieregularne kawałki, jak pęknięte szkło.', tinsel: 'Wzór folii: poziome paski.', starlight: 'Wzór folii: gwiazdki różnej wielkości, lekko rozmyte.', crosshatch: 'Wzór folii: skośna kratka.', duskball: 'Wzór folii: kule Dusk Ball.', loveball: 'Wzór folii: kule Love Ball, z sercem.', quickball: 'Wzór folii: kule Quick Ball.', friendball: 'Wzór folii: kule Friend Ball.', greatball: 'Wzór folii: kule Great Ball.',
  rainbow: 'Cała karta ma tęczowe kolory.', gold: 'Cała karta jest w kolorze złota.',
  league: 'Karta z ligi Pokémon, z osobnym wzorem na folii.', 'player-reward': 'Karta z programu nagród dla graczy.', 'player-rewards-program': 'Karta z programu nagród dla graczy, z nadrukiem.',
  jumbo: 'Duży format, kilka razy większy od zwykłej karty.'
};

// Krótkie nazwy wersji po polsku. Nazwy własne, których używają kolekcjonerzy i sklepy (Shadowless, Cosmos, Master Ball), zostają bez zmian.
const TYPY = { normal: 'Standard', holo: 'Holo', reverse: 'Reverse holo', metal: 'Metalowa', lenticular: 'Lenticular' };
const PODTYPY = {
  '1999-2000-copyright': 'rok 1999-2000 na dole', '1999-copyright': 'rok 1999 na dole', 'shadowless-red-cheek': 'Shadowless, czerwone policzki', 'no-e-reader': 'bez paska e-Reader', 'missing-expansion-symbol': 'bez symbolu zestawu', 'japanese-back': 'japoński tył',
  'blue-border': 'niebieska ramka', 'gold-border': 'złota ramka', 'missing-hp': 'bez HP', 'no-holo-error': 'bez folii, błąd druku', glossy: 'błyszczący papier', 'peelable-ditto': 'Ditto pod naklejką', 'missing-retreat-cost': 'bez kosztu odwrotu', 'shifted-energy-cost': 'przesunięty koszt energii',
  'energy-symbol-error': 'zły symbol energii', 'rarity-error': 'zły symbol rzadkości', 'text-error': 'błąd w tekście', 'evolution-box-error': 'błąd w ramce ewolucji', 'd-ink-dot-error': 'błąd druku, kropka tuszu', 'aoki-error': 'błąd druku Aoki', 'phanphy-error': 'błąd druku Phanphy'
};
const STEMPLE = {
  '1st-edition': '1. edycja', '1st-edition-error': '1. edycja, błąd druku', '1st-edition-scratch-error': '1. edycja, starty znaczek', 'set-logo': 'logo zestawu', 'player-rewards-program': 'stempel Player Rewards', staff: 'stempel STAFF', 'pre-release': 'stempel PRERELEASE', winner: 'stempel WINNER',
  snowflake: 'stempel płatek śniegu', '30th-anniversary': 'stempel 30-lecia', '25th-celebration': 'stempel 25-lecia', '10th-anniversary': 'stempel 10-lecia', 'pokemon-center': 'stempel Pokémon Center', 'pokemon-center-ny': 'stempel Pokémon Center NY', mcdonalds: 'stempel McDonald’s', wotc: 'stempel WOTC', 'countdown-calendar': 'stempel z kalendarza',
  'regional-championships': 'stempel mistrzostw regionu', 'national-championships': 'stempel mistrzostw kraju', 'state-championships': 'stempel mistrzostw stanu', 'city-championships': 'stempel mistrzostw miasta', 'pokemon-day': 'stempel Pokémon Day', 'poketour-99': 'stempel PokéTour 99', 'pikachu-tail': 'stempel ogon Pikachu', 'grey-star': 'szara gwiazdka', 'd-edition-error': '1. edycja, jedynka jak „d”',
  finalist: 'finalista', 'semi-finalist': 'półfinalista', 'quarter-finalist': 'ćwierćfinalista', champion: 'mistrz', judge: 'sędzia', 'top-eight': 'top 8', 'top-sixteen': 'top 16', 'top-thirty-two': 'top 32', '1st-place': '1. miejsce', '2nd-place': '2. miejsce', '3rd-place': '3. miejsce', '4th-place': '4. miejsce',
  '1st-movie': 'stempel z filmu', '1st-movie-inverted': 'stempel z filmu, odwrócony', 'poke-ball-league': 'Poké Ball League'
};
const FOLIE = { pokeball: 'folia Poké Ball', masterball: 'folia Master Ball', duskball: 'folia Dusk Ball', loveball: 'folia Love Ball', quickball: 'folia Quick Ball', friendball: 'folia Friend Ball', greatball: 'folia Great Ball', energy: 'folia z energią', firework: 'folia fajerwerki', rainbow: 'tęczowa', gold: 'złota', league: 'folia ligowa', mirror: 'folia lustrzana', 'player-reward': 'folia Player Rewards' };
// gracze, których podpis jest nadrukowany na kartach z talii mistrzów świata
const GRACZE = new Set('jason-klaczynski david-cohen michael-pramawat takashi-yoneda chris-fulop dylan-lefavour miska-saari jason-martinez stephen-silvestro tsubasa-nakamura michael-gonzalez yuta-komatsuda jeremy-scharff-kim reed-weichler yuka-furusawa mychael-bryan kevin-nguyen jun-hasebe jimmy-ballard tsuguyoshi-yamato hiroki-yano gustavo-wada ross-cawthon paul-atanassov akira-miyazaki tristan-robinson jeremy-maron tom-roos curran-hill christopher-kan igor-costa shuto-itagaki zachary-bokhari liao-fu-guan chase-moloney gabriel-fernandez shao-tong-yen jose-cruz-galindo-resendiz jesse-parker sakuya-ota'.split(' '));
const duze = x => x.replace(/-/g, ' ').replace(/(^| )\S/g, c => c.toUpperCase());
export function nazwaW(w) {
  if (!w) return '';
  const [t, sub, st, fo, ju] = w.split('/');
  return [TYPY[t] || t, sub && (PODTYPY[sub] || duze(sub)), ...(st ? st.split('+').map(x => STEMPLE[x] || (GRACZE.has(x) ? 'podpis ' : 'stempel ') + duze(x)) : []), fo && (FOLIE[fo] || 'folia ' + duze(fo)), ju && 'jumbo'].filter(Boolean).join(', ');
}

// w: rodzaj z bazy, np. „reverse///pokeball/”; k: { zestawId, rzadkosc }
export function opis(w, k = {}) {
  const [t, sub, st, fo, ju] = String(w || 'normal').split('/'), znaczki = st ? st.split('+') : [], ex = W_OBRAZKU.test(k.zestawId || ''), logo = ex && znaczki.includes('set-logo');
  let o;
  if (logo || t === 'reverse' && ex) o = { nazwa: t === 'reverse' ? 'Reverse holo' : 'Z logo zestawu', b: 'obraz', co: t === 'reverse' ? 'W zestawach z lat 2004–2007 reverse holo wygląda inaczej niż zwykle: folia jest w obrazku.' : 'W zestawach z lat 2004–2007 to odpowiednik reverse holo. Folia jest w obrazku.', swieci: k.zestawId === 'ex15' ? 'Pokémon na obrazku' : 'tło obrazka', mat: 'ramka i tekst', jak: logo ? 'Znajdź logo zestawu w prawym dolnym rogu obrazka. Zwykła karta go nie ma.' : 'Przechyl kartę pod lampą. Za Pokémonem widać mieniące się wzory, a zwykła karta jest tam matowa.' };
  else if (t === 'reverse') o = { nazwa: 'Reverse holo', b: 'tlo', co: 'Odwrotność holo: błyszczy wszystko poza obrazkiem.', swieci: 'tło pod tekstem i wokół obrazka', mat: 'obrazek', jak: 'Przechyl kartę pod lampą i patrz na tekst ataków. Jeśli mieni się pod nim tło, a obrazek nie, to reverse holo.' };
  else if (t === 'holo' && /^30th/.test(k.zestawId || '')) o = { nazwa: 'Holo', b: CALA.test(k.rzadkosc || '') ? 'calosc' : 'obraz', co: 'W zestawie na 30-lecie każda karta z boostera jest holo, także zwykłe karty i energie.', swieci: 'folia jest na każdej karcie', mat: '', jak: 'Prawie każda karta z tego zestawu ma znaczek 30-lecia. Kartę o tej samej nazwie z innego zestawu poznasz po jego braku.' };
  else if (t === 'holo' && CALA.test(k.rzadkosc || '')) o = { nazwa: 'Holo', b: 'calosc', co: 'Rzadka karta z folią. Na takich kartach folia wychodzi poza ramkę obrazka albo pokrywa całą kartę.', swieci: 'obrazek, często też reszta karty', mat: 'czasem tekst', jak: 'Przechyl kartę pod lampą, a kolory popłyną po całym obrazku. Na wielu takich kartach czuć pod palcem drobne rowki.' };
  else if (t === 'holo') o = { nazwa: 'Holo', b: 'obraz', co: 'Karta z błyszczącym obrazkiem.', swieci: 'obrazek', mat: 'ramka i tekst', jak: 'Przechyl kartę pod lampą. Jeśli mieni się obrazek, a tło pod tekstem nie, to holo.' };
  else if (t === 'metal') o = { nazwa: 'Metalowa', b: 'metal', co: 'Karta zrobiona z metalu, nie z papieru.', swieci: 'cała, jak blacha', mat: 'nic', jak: 'Jest wyraźnie cięższa, chłodna w dotyku i nie daje się zgiąć.' };
  else if (t === 'lenticular') o = { nazwa: 'Lenticular', b: '3d', co: 'Karta z ruchomym obrazkiem 3D.', swieci: 'obrazek, który zmienia się przy przechylaniu', mat: 'tył karty', jak: 'Przesuń po niej paznokciem. Czuć równe, drobne rowki.' };
  else o = { nazwa: 'Standard', b: 'brak', co: 'Zwykła karta, bez folii.', swieci: 'nic', mat: 'cała karta', jak: 'Przechyl kartę pod lampą. Obrazek i tło odbijają światło tak samo, jak zwykły papier, bez tęczy.' };
  o.dodatki = [sub, ...znaczki, fo, ju].filter(Boolean).filter(x => !(logo && x === 'set-logo')).map(x => DODATKI[x] || (/error|cost|dot|shifted/.test(x) ? 'Egzemplarz z błędem druku.' : fo === x ? `Wzór folii: ${x.replace(/-/g, ' ')}.` : `Na karcie jest nadruk: ${x.replace(/-/g, ' ').replace(/(^| )\S/g, c => c.toUpperCase())}.`));
  return o;
}
// Jedno zdanie pod przyciskami: czym różnią się rodzaje, które ma ta karta
export function roznice(W, k = {}) {
  const j = new Set(W.map(v => String(v[0]).split('/')[0])), h = j.has('holo'), r = j.has('reverse');
  if (r && W_OBRAZKU.test(k.zestawId || '')) return 'W tym zestawie także reverse holo ma folię w obrazku.';
  return h && r ? 'Holo ma błyszczący obrazek. Reverse holo błyszczy dookoła obrazka.' : r ? 'Reverse holo błyszczy dookoła obrazka, standard nie błyszczy.' : h && j.has('normal') ? 'Holo ma błyszczący obrazek, standard nie błyszczy.' : '';
}

const RYS = '<svg viewBox="0 0 60 42" aria-hidden="true"><circle cx="44" cy="12" r="5"/><path d="M4 38l15-20 10 12 8-9 19 17z"/></svg>';
export function okienko({ $, esc }) {
  const P = $('rio'); let b0 = null, t = 0, mysz = false;
  const html = o => `<div class="rio-g"><span class="rk" data-b="${o.b}"><i class="rk-n"></i><i class="rk-o">${RYS}</i><i class="rk-t"></i><i class="rk-t"></i><i class="rk-t kr"></i></span><div><b>${esc(o.nazwa)}</b><p>${esc(o.co)}</p></div></div><dl><dt>Błyszczy</dt><dd>${esc(o.swieci)}</dd>${o.mat ? `<dt>Matowe</dt><dd>${esc(o.mat)}</dd>` : ''}<dt>Jak poznać</dt><dd>${esc(o.jak)}</dd></dl>${o.dodatki.length ? `<p>${o.dodatki.map(esc).join(' ')}</p>` : ''}<small>Sprawdzaj kartę wyjętą z koszulki, bo folia koszulki też błyszczy.</small>`;
  function pokaz(b) {
    clearTimeout(t); if (b0 === b && !P.hidden) return; schowaj();
    b0 = b; P.innerHTML = html(opis(b.dataset.ri, { zestawId: b.dataset.rz, rzadkosc: b.dataset.rr }));
    // okno modalne wyłącza wszystko poza sobą, więc opis musi być w nim
    (b.closest('dialog') || document.body).append(P); P.hidden = false; try { P.showPopover(); } catch { }
    b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-describedby', 'rio');
    const r = b.getBoundingClientRect(), w = P.offsetWidth, h = P.offsetHeight, H = innerHeight, D = b.closest('dialog'), W = D ? D.getBoundingClientRect().left + D.clientWidth : document.documentElement.clientWidth;
    P.style.left = Math.max(12, Math.min(W - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
    P.style.top = (r.bottom + 8 + h < H - 8 ? r.bottom + 8 : r.top - 8 - h > 8 ? r.top - 8 - h : Math.max(8, H - h - 8)) + 'px';
  }
  function schowaj() { clearTimeout(t); if (!b0) return; b0.setAttribute('aria-expanded', 'false'); b0.removeAttribute('aria-describedby'); b0 = null; try { P.hidePopover(); } catch { } P.hidden = true; }
  const ikona = e => e.target.closest?.('[data-ri]');
  // mysz: najechanie; palec: dotknięcie; klawiatura: wejście na ikonę
  document.addEventListener('pointerover', e => { mysz = e.pointerType === 'mouse'; if (!mysz) return; const b = ikona(e); if (b) { clearTimeout(t); t = setTimeout(() => pokaz(b), 90); } else if (P.contains(e.target)) clearTimeout(t); else if (b0) { clearTimeout(t); t = setTimeout(schowaj, 160); } else clearTimeout(t); });
  document.addEventListener('focusin', e => { const b = ikona(e); if (b && b.matches(':focus-visible')) pokaz(b); else if (b0 && !b) schowaj(); });
  document.addEventListener('click', e => { const b = ikona(e); if (b) { if (b0 === b && !mysz) schowaj(); else pokaz(b); } else if (b0 && (!mysz || !P.contains(e.target))) schowaj(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && b0) { e.preventDefault(); e.stopPropagation(); schowaj(); } }, true);
  document.addEventListener('scroll', e => { if (b0 && e.target !== P) schowaj(); }, true);
  return { schowaj };
}
