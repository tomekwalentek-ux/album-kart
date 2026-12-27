// Album zapisany w tej przeglądarce (IndexedDB).
// Każda kolekcja ma kopię w pamięci, więc ekran rysuje się od razu, a zapis idzie w tle.
const BAZA = 'album-kart';
const KOLEKCJE = ['karty', 'segregatory', 'zyczenia', 'ceny', 'historia'];

const wynik = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const blad = e => Object.assign(new Error(e?.message || 'Błąd zapisu'), { code: e?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'zapis' });

export async function otworzMagazyn() {
  const q = indexedDB.open(BAZA, 1);
  q.onupgradeneeded = () => { for (const k of KOLEKCJE) if (!q.result.objectStoreNames.contains(k)) q.result.createObjectStore(k); };
  const idb = await wynik(q);
  idb.onversionchange = () => idb.close();
  const pamiec = {}, sluchacze = {}, czeka = new Set();
  const kanal = typeof BroadcastChannel === 'function' ? new BroadcastChannel(BAZA) : null;

  const wczytaj = async k => {
    const s = idb.transaction(k).objectStore(k), [ids, dane] = await Promise.all([wynik(s.getAllKeys()), wynik(s.getAll())]);
    pamiec[k] = new Map(ids.map((id, i) => [id, dane[i]]));
  };
  await Promise.all(KOLEKCJE.map(wczytaj));

  // Wiele zmian naraz daje jedno odświeżenie ekranu.
  const oglos = k => {
    if (czeka.has(k)) return;
    czeka.add(k);
    queueMicrotask(() => { czeka.delete(k); for (const f of sluchacze[k] || []) f(lista(k)); });
  };
  const lista = k => [...pamiec[k]].map(([id, d]) => ({ ...d, id }));
  if (kanal) kanal.onmessage = async e => { if (KOLEKCJE.includes(e.data)) { await wczytaj(e.data); oglos(e.data); } };

  // zmiany: [['zapisz', kolekcja, id, dane] | ['zmien', kolekcja, id, pola] | ['usun', kolekcja, id]] - wszystkie albo żadna
  async function wsad(zmiany) {
    if (!zmiany.length) return;
    const ko = [...new Set(zmiany.map(z => z[1]))], nowe = [];
    for (const [co, k, id, d] of zmiany) {
      if (co === 'usun') { nowe.push([k, id, undefined]); continue; }
      const st = co === 'zmien' ? nowe.findLast(n => n[0] === k && n[1] === id)?.[2] || pamiec[k].get(id) : null;
      if (co === 'zmien' && !st) throw Object.assign(new Error('Nie ma wpisu ' + id), { code: 'brak_wpisu' });
      const { id: _, ...w } = { ...st, ...d };
      nowe.push([k, id, w]);
    }
    try {
      const t = idb.transaction(ko, 'readwrite');
      for (const [k, id, d] of nowe) d === undefined ? t.objectStore(k).delete(id) : t.objectStore(k).put(d, id);
      await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
    } catch (e) { throw blad(e); }
    for (const [k, id, d] of nowe) d === undefined ? pamiec[k].delete(id) : pamiec[k].set(id, d);
    for (const k of ko) { oglos(k); kanal?.postMessage(k); }
  }

  let n = 0;
  return {
    wsad,
    lista,
    daj: (k, id) => pamiec[k].get(id),
    zapisz: (k, id, d) => wsad([['zapisz', k, id, d]]),
    zmien: (k, id, d) => wsad([['zmien', k, id, d]]),
    usun: (k, id) => wsad([['usun', k, id]]),
    noweId: () => Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 7),
    sluchaj(k, f) { (sluchacze[k] ??= new Set()).add(f); f(lista(k)); },
  };
}

// Prośba, żeby przeglądarka nie kasowała albumu przy braku miejsca.
export async function utrwal() {
  try { return await navigator.storage.persisted() || await navigator.storage.persist(); } catch { return false; }
}
