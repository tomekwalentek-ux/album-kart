// Próba skanera na oryginalnych obrazach kart: adres strony z dopiskiem #proba-skanera albo #proba-skanera=40.
// Bierze karty z albumu (a gdy album jest mały, losowe z katalogu), robi z nich krzywe „zdjęcia” i liczy trafienia. Niczego nie zapisuje.
import { utworzSkaner } from './skaner.js';

export async function proba({ kat, slo, karta, adresObrazu, album, ile = 20 }) {
  const okno = document.createElement('dialog');
  okno.innerHTML = '<div style="padding:20px;display:grid;gap:12px"><h2>Próba skanera</h2><p style="margin:0">Przygotowuję…</p><ol style="margin:0;padding-left:26px"></ol></div>';
  for (const e of document.body.children) e.hidden = true;
  document.body.append(okno);
  okno.showModal();
  const [opis, lista] = [okno.querySelector('p'), okno.querySelector('ol')], nr = new Map(kat.map((c, i) => [slo.zestawy[c[0]].id + '-' + c[1], i])), los = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let pula = [...new Set(album.map(r => nr.get(r.karta)).filter(i => i !== undefined))];
  if (pula.length < 10) pula = kat.map((c, i) => i);
  pula = los(pula).filter(i => adresObrazu(karta(i), true).includes('tcgdex')).slice(0, ile);
  const S = utworzSkaner({ el: { video: document.createElement('video'), obraz: new Image(), ramka: document.createElement('div'), okno: { open: true } }, dane: () => [kat, slo], stan() { }, wynik() { } });
  const nazwa = i => { const k = karta(i); return `${k.nazwa} ${k.numer} (${k.zestaw})`; }, czasy = [];
  let dobre = 0, pewne = 0, zle = 0, wLiscie = 0, n = 0;
  for (const i of pula) {
    let linia = nazwa(i) + ': ';
    try {
      const im = await createImageBitmap(await (await fetch(adresObrazu(karta(i), true), { mode: 'cors' })).blob()), p = new OffscreenCanvas(1200, 1600), c = p.getContext('2d'), w = 1200 * (.6 + Math.random() * .22), h = w * 88 / 63;
      const g = c.createLinearGradient(0, 0, 1200, 1600); g.addColorStop(0, '#8d8073'); g.addColorStop(1, '#5b5550'); c.fillStyle = g; c.fillRect(0, 0, 1200, 1600);
      c.translate(600 + (Math.random() - .5) * 120, 800 + (Math.random() - .5) * 120); c.rotate((Math.random() - .5) * .14); c.filter = 'blur(.7px) brightness(.93)'; c.drawImage(im, -w / 2, -h / 2, w, h);
      const t = performance.now(), o = await S.zdjecie(await p.convertToBlob({ type: 'image/jpeg', quality: .85 })), ms = performance.now() - t, tak = o.karty[0] === i;
      n++; if (n > 1) czasy.push(ms); dobre += tak; pewne += tak && o.pewna; zle += !tak && o.pewna; wLiscie += o.karty.includes(i);
      linia += (tak ? o.pewna ? 'dobrze' : 'dobrze, do potwierdzenia' : o.karty.includes(i) ? 'na liście do wyboru' : o.karty.length ? 'inna karta: ' + nazwa(o.karty[0]) : 'nie poznaję') + `, ${(ms / 1000).toFixed(1).replace('.', ',')} s`;
    } catch (e) { linia += 'nie wczytałem obrazu'; }
    lista.append(Object.assign(document.createElement('li'), { textContent: linia }));
    czasy.sort((a, b) => a - b);
    opis.textContent = `Sprawdzone ${n} z ${pula.length}. Dobrze: ${dobre}, w tym pewne: ${pewne}. Właściwa na liście: ${wLiscie}. Pewne, ale złe: ${zle}. Zwykle ${((czasy[czasy.length >> 1] || 0) / 1000).toFixed(1).replace('.', ',')} s na kartę.`;
  }
  opis.textContent += ' Koniec.';
}
