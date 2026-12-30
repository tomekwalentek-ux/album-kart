// Połączenie z serwerem dopasowań. Dopóki strona.json nie ma jego adresu, tej części wymiany nie ma na stronie.
// Klucz osoby powstaje tutaj, losowo. Kto go ma, ten zarządza ofertą, więc nie pokazuję go i nie dopisuję do linków.
export const SERWER = document.querySelector('meta[name=serwer]')?.content || '';
const K = 'wymianaKlucz', SW = () => navigator.serviceWorker?.ready;
const wez = () => { try { return localStorage.getItem(K) || ''; } catch { return ''; } };

export const wlaczone = () => !!(SERWER && wez());
export async function zaloz() {
  if (!wez()) localStorage.setItem(K, btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
  // praca w tle nie widzi localStorage, a musi pobrać treść powiadomienia
  await (await caches.open('ustawienia')).put('wymiana', new Response(JSON.stringify({ serwer: SERWER, klucz: wez() }))).catch(() => { });
}
export async function zapomnij() { try { localStorage.removeItem(K); await (await caches.open('ustawienia')).delete('wymiana'); } catch { } }

const OPIS = {
  'za-czesto': 'Za dużo prób naraz. Spróbuj za chwilę.', kontakt: 'Podaj kontakt, od 3 do 80 znaków.', para: 'Ta oferta już zniknęła.',
  nieaktualna: 'Ktoś zmienił w międzyczasie swoją listę kart. Sprawdź ją jeszcze raz.'
};
export async function pytaj(co, dane = {}) {
  let r;
  try { r = await fetch(SERWER, { method: 'POST', body: JSON.stringify({ co, klucz: wez(), ...dane }), signal: AbortSignal.timeout(15000) }); r = await r.json(); }
  catch { throw new Error(navigator.onLine ? 'Dopasowania chwilowo nie działają. Spróbuj później.' : 'Brak internetu. Spróbuj, gdy wróci.'); }
  if (r.blad) throw Object.assign(new Error(OPIS[r.blad] || 'Nie udało się. Odśwież stronę i spróbuj ponownie.'), { kod: r.blad });
  return r;
}

/* ---------- powiadomienia ---------- */
export const mozePush = () => 'PushManager' in window && 'Notification' in window && !!navigator.serviceWorker;
export async function wlaczPush(publiczny) {
  if (await Notification.requestPermission() !== 'granted') throw new Error('Bez zgody telefon nie pokaże powiadomień.');
  const b = Uint8Array.from(atob(publiczny.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), m = (await SW()).pushManager;
  let s;
  try { s = await m.subscribe({ userVisibleOnly: true, applicationServerKey: b }); }
  catch (e) { const st = await m.getSubscription(); if (!st) throw new Error('Ta przeglądarka nie pozwala włączyć powiadomień.'); await st.unsubscribe(); s = await m.subscribe({ userVisibleOnly: true, applicationServerKey: b }); }
  return pytaj('push', { adres: s.endpoint });
}
export async function wylaczPush() { try { await (await (await SW()).pushManager.getSubscription())?.unsubscribe(); } catch { } return pytaj('push', { adres: '' }); }
