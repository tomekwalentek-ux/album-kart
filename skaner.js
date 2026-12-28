// Skaner: aparat na żywo albo zdjęcia z galerii. Rozpoznawanie liczy pracownik w tle (skaner/pracownik.js).
import { zdecyduj } from './skaner/decyzja.js';

const czekaj = ms => new Promise(r => setTimeout(r, ms));

// el: { video, obraz, ramka, okno }, dane: () => [katalog, słowniki], stan(tekst, typ), wynik(odpowiedź)
export function utworzSkaner({ el, dane, stan, wynik }) {
  let w = null, zegar = 0, nr = 0, zywy = false, pauza = true, strumien = null, pomin = null, pusto = 0, zebrane = [], postep = 0, gotowyCzytnik = false, przebieg = 0, blokada = null, braki;
  const czeka = new Map();

  function pracownik() {
    clearTimeout(zegar);
    if (w) return w;
    w = new Worker(new URL('./skaner/pracownik.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data: m }) => {
      if (m.co === 'gotowy') braki = new Set(m.braki);
      else if (m.co === 'postep') postep = m.ile;
      else if (m.co === 'czytnik') gotowyCzytnik = true;
      else if (m.co === 'blad') stan('Skaner nie chce się uruchomić. Odśwież stronę.', 'blad');
      else czeka.get(m.id)?.(m);
    };
    w.onerror = () => stan('Skaner nie chce się uruchomić. Odśwież stronę.', 'blad');
    w.postMessage({ co: 'czytnik' });
    return w;
  }
  const zwolnij = () => { zegar = setTimeout(() => { w?.terminate(); w = null; gotowyCzytnik = false; }, 9e4); };

  // Jedno pytanie do pracownika; naObraz dostaje wcześniejszą odpowiedź z samego obrazu.
  const pytaj = (bmp, ramka, { czytaj = false, czekaj = false, dokladnie = false, naObraz } = {}) => new Promise(ok => {
    const id = ++nr;
    let slabe = null;
    czeka.set(id, m => {
      if (m.co === 'obraz') { slabe = m.slabe; naObraz?.(m); if (m.trafienie || czytaj) return; m.linie = []; }
      m.slabe = slabe;
      czeka.delete(id);
      ok(m);
    });
    pracownik().postMessage({ co: 'karta', id, bmp, ramka, czytaj, czekaj, dokladnie }, [bmp]);
  });
  const rozstrzygnij = m => ({ ...zdecyduj(m.trafienie, m.linie, ...dane(), braki), d: m.trafienie?.d ?? 99, bezCzytnika: !!m.bezCzytnika, skan: m.skan || null });
  const lepsza = (a, b) => !a ? b : (b.pewna - a.pewna || b.numer - a.numer || a.d - b.d) > 0 ? b : a;

  // Wycinek obrazu z aparatu wokół ramki, w pełnej rozdzielczości, i położenie ramki w tym wycinku
  function kadr() {
    const v = el.video, V = v.getBoundingClientRect(), R = el.ramka.getBoundingClientRect(), s = Math.max(V.width / v.videoWidth, V.height / v.videoHeight);
    const ox = (v.videoWidth * s - V.width) / 2, oy = (v.videoHeight * s - V.height) / 2, x = (R.left - V.left + ox) / s, y = (R.top - V.top + oy) / s, rw = R.width / s, rh = R.height / s;
    const x0 = Math.max(0, Math.round(x - rw * .2)), y0 = Math.max(0, Math.round(y - rh * .2)), x1 = Math.min(v.videoWidth, Math.round(x + rw * 1.2)), y1 = Math.min(v.videoHeight, Math.round(y + rh * 1.2));
    return { x0, y0, w: x1 - x0, h: y1 - y0, ramka: { x: x - x0, y: y - y0, w: rw, h: rh } };
  }

  async function klatka() {
    const k = kadr();
    if (k.w < 40 || k.h < 40) return czekaj(200);
    const bmp = await createImageBitmap(el.video, k.x0, k.y0, k.w, k.h), nrP = przebieg, sam = pusto > 0 && pusto % 12 === 0;
    const m = await pytaj(bmp, k.ramka, { czytaj: sam, naObraz: o => { if (o.trafienie && !pomin && !zebrane.length && !pauza) stan(gotowyCzytnik ? 'Mam ją, sprawdzam numer…' : 'Mam ją…', 'mam'); } });
    if (pauza || nrP !== przebieg) return;
    const o = rozstrzygnij(m);
    if (!o.karty.length) {
      pusto++; zebrane = [];
      if (pomin && pusto > 2) pomin = null;
      if (!pomin) stan(pusto > 14 ? 'Nie poznaję tej karty. Zbliż ją do ramki i unikaj odblasków.' : gotowyCzytnik || !postep ? 'Ustaw kartę w ramce' : `Ustaw kartę w ramce. Pobieram czytnik numerów: ${Math.round(postep * 100)}%`, 'szukam');
      return czekaj(60);
    }
    pusto = 0;
    // inna wersja tej samej karty to już nowa karta, więc pomijam tylko tę samą
    if (pomin && (o.pewna ? o.karty[0] === pomin.i : o.wszystkie.includes(pomin.i))) { if (Date.now() - pomin.t < 6e3) return czekaj(150); pomin = null; }
    pomin = null;
    zebrane.push(o);
    const naj = zebrane.reduce(lepsza, null);
    // pewna od razu, gdy zgadza się numer; bez numeru czekam na zgodną drugą klatkę, a wybór proponuję po trzech
    if (naj.pewna && naj.numer || naj.pewna && zebrane.filter(x => x.karty[0] === naj.karty[0]).length > 1 || zebrane.length > 2) { zebrane = []; pauza = true; navigator.vibrate?.(naj.pewna ? 45 : 20); wynik(naj); }
  }

  async function petla() {
    const p = ++przebieg;
    while (zywy && p === przebieg) {
      if (pauza || document.hidden || !el.video.videoWidth || !dane()[0]) { await czekaj(120); continue; }
      try { await klatka(); } catch { await czekaj(400); }
    }
  }

  const nieGas = async () => { try { blokada = await navigator.wakeLock?.request('screen'); } catch { } };
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !zywy || !el.okno.open || !el.obraz.hidden) return;
    const p = pauza;
    nieGas();
    if (strumien?.getVideoTracks()[0].readyState !== 'live') { await S.wlacz(); pauza = p; } else el.video.play().catch(() => { });
  });

  const S = {
    get zywy() { return zywy; },
    async wlacz() {
      pracownik(); pauza = true; zebrane = []; pusto = 0; strumien?.getTracks().forEach(t => t.stop());
      stan('Włączam aparat…', 'szukam');
      try {
        strumien = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } } });
      } catch (e) {
        stan(e?.name === 'NotAllowedError' ? 'Nie mam zgody na aparat. Zezwól na niego w ustawieniach strony albo wybierz zdjęcie z galerii.' : 'Nie widzę aparatu. Wybierz zdjęcie z galerii.', 'blad');
        return false;
      }
      if (!el.okno.open) { S.wylacz(); return false; }
      const t = strumien.getVideoTracks()[0];
      if (t.getCapabilities?.().focusMode?.includes('continuous')) t.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { });
      el.video.srcObject = strumien; el.video.hidden = false; el.ramka.hidden = false; el.obraz.hidden = true;
      await el.video.play().catch(() => { });
      zywy = true; pauza = false; nieGas();
      stan('Ustaw kartę w ramce', 'szukam');
      petla();
      return true;
    },
    wylacz() {
      zywy = false; pauza = true; przebieg++;
      strumien?.getTracks().forEach(t => t.stop()); strumien = null; el.video.srcObject = null; blokada?.release().catch(() => { }); blokada = null;
      if (w) zwolnij();
    },
    // po dodaniu tej samej karty nie pokazuję jej drugi raz, dopóki leży w ramce
    dalej(i) { pomin = i === undefined ? null : { i, t: Date.now() }; zebrane = []; pusto = 0; pauza = false; stan(i === undefined ? 'Ustaw kartę w ramce' : 'Pokaż następną kartę', 'szukam'); },
    stop() { pauza = true; },
    latarka: {
      get jest() { try { return !!strumien?.getVideoTracks()[0].getCapabilities?.().torch; } catch { return false; } },
      async ustaw(tak) { await strumien?.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: tak }] }).catch(() => { }); },
    },
    // zdjęcie z galerii: szukam karty w całym kadrze i czekam na czytnik numerów
    async zdjecie(plik) {
      pauza = true; pracownik();
      const u = URL.createObjectURL(plik);
      el.obraz.src = u; el.obraz.hidden = false; el.video.hidden = true; el.ramka.hidden = true;
      el.obraz.onload = () => URL.revokeObjectURL(u);
      stan(gotowyCzytnik ? 'Szukam karty na zdjęciu…' : 'Szukam karty na zdjęciu. Za pierwszym razem potrwa to dłużej…', 'mam');
      let bmp;
      try { bmp = await createImageBitmap(plik, { imageOrientation: 'from-image' }); } catch { el.obraz.hidden = true; return null; }
      if (Math.max(bmp.width, bmp.height) > 3200) { const s = 3200 / Math.max(bmp.width, bmp.height), b = await createImageBitmap(bmp, { resizeWidth: Math.round(bmp.width * s), resizeHeight: Math.round(bmp.height * s), resizeQuality: 'high' }); bmp.close(); bmp = b; }
      // najpierw szybko; dokładne szukanie trwa kilka razy dłużej, więc tylko wtedy, gdy nie mam pewności
      const m = await pytaj(await createImageBitmap(bmp), null, { czytaj: true, czekaj: true }), o = rozstrzygnij(m);
      if (o.pewna || o.karty.length && o.d <= 14) { bmp.close(); return o; }
      const m2 = await pytaj(bmp, null, { czytaj: true, czekaj: true, dokladnie: true }), n = lepsza(o, rozstrzygnij(m2)), s = [m, m2].filter(x => x.slabe).sort((a, b) => a.slabe.d - b.slabe.d)[0];
      // na jednym zdjęciu nie ma kolejnej próby, dlatego słabsze trafienie pokazuję do potwierdzenia
      return n.karty.length || !s || s.slabe.d > 22 ? n : { ...rozstrzygnij({ ...s, trafienie: s.slabe }), pewna: false };
    },
    // system mógł w międzyczasie zabrać aparat (zdjęcie innym programem, przejście w tło)
    wrocDoAparatu() { if (strumien?.getVideoTracks()[0].readyState !== 'live') return S.wlacz(); el.obraz.hidden = true; el.video.hidden = false; el.ramka.hidden = false; el.video.play().catch(() => { }); },
  };
  return S;
}
