// Nowa wersja strony. Powłokę aplikacji trzyma service worker (sw.js), więc strona sama pyta, czy jest nowsza, i sama się przeładowuje.
// Telefon potrafi trzymać aplikację otwartą całymi dniami, dlatego pytam przy każdym powrocie do niej, a nie tylko przy uruchomieniu.
const SW = navigator.serviceWorker, ODSTEP = 6e4, CHWILA = 2e4;

// przeladuj zapisuje miejsce na stronie i wczytuje ją od nowa; zajety mówi, że ktoś właśnie coś wpisuje albo ma otwarte okno; wtedy nie przeładowuję, tylko pokazuję pasek
export function pilnuj({ $, toast, przeladuj, zajety }) {
  const mial = !!SW.controller; let od = Date.now(), spr = od, nowa = false, reczne = false;
  const pytaj = async () => { spr = Date.now(); const r = await SW.getRegistration(); await r?.update(); return r; };
  SW.register('sw.js', { updateViaCache: 'none' }).catch(() => { });
  SW.addEventListener('controllerchange', () => {
    if (!mial) return; nowa = true;
    if (reczne || !zajety() && (document.hidden || Date.now() - od < CHWILA)) przeladuj(); else $('nowa').hidden = false;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (nowa && !zajety()) przeladuj(); return; }
    od = Date.now(); if (od - spr > ODSTEP) pytaj().catch(() => { });
  });
  setInterval(() => { if (!document.hidden) pytaj().catch(() => { }); }, 18e5); // komputer z kartą otwartą cały dzień

  async function opis() {
    const w = await new Promise(ok => { if (!SW.controller) return ok(null); const k = new MessageChannel; k.port1.onmessage = e => ok(e.data); SW.controller.postMessage({ co: 'wersja' }, [k.port2]); setTimeout(ok, 1500, null); });
    $('m-wer').textContent = w ? `Masz wersję z ${new Date(w.z).toLocaleString('pl-PL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.` : 'Masz wersję pobraną prosto z internetu.';
  }
  $('m-akt').addEventListener('click', async () => {
    const b = $('m-akt'); b.disabled = true; b.textContent = 'Sprawdzam…';
    try {
      if (nowa) return przeladuj();
      const r = await pytaj();
      if (r?.installing || r?.waiting) { reczne = true; b.textContent = 'Pobieram nową wersję…'; if (!mial) r.installing?.addEventListener('statechange', e => { if (e.target.state === 'activated') przeladuj(); }); return; }
      toast('Masz najnowszą wersję.');
    } catch { toast('Nie udało się sprawdzić. Sprawdź połączenie z internetem.'); }
    b.disabled = false; b.textContent = 'Sprawdź aktualizację';
  });
  return { opis };
}
