// Efekt folii: błysk na kartach holo podąża za palcem, myszą albo przechyleniem telefonu.
// Odczyt czujnika zostaje w telefonie. Działa tylko, gdy efekt jest włączony i system nie prosi o mniej ruchu.
// szerokość strony bez paska przewijania, żeby okładka sięgała równo od brzegu do brzegu
new ResizeObserver(() => document.documentElement.style.setProperty('--szer', document.documentElement.clientWidth + 'px')).observe(document.documentElement);
const spokoj = matchMedia('(prefers-reduced-motion: reduce)'), ogr = (v, m = 1) => Math.max(-m, Math.min(m, v));
let klatka = 0, baza = null, ost = [9, 9];
const wlaczona = () => document.documentElement.dataset.folia !== 'nie' && !spokoj.matches;
function naloz(e, x, y) { e.style.setProperty('--fx', (50 + x * 50).toFixed(1) + '%'); e.style.setProperty('--fy', (50 + y * 50).toFixed(1) + '%'); e.style.setProperty('--px', x.toFixed(3)); e.style.setProperty('--py', y.toFixed(3)); }
const zeruj = e => { for (const p of ['--fx', '--fy', '--px', '--py']) e.style.removeProperty(p); };
const zaKartą = e => { const k = e.target.closest?.('.blysk'); if (!k || !wlaczona()) return; const r = k.getBoundingClientRect(), x = ogr((e.clientX - r.left) / r.width * 2 - 1), y = ogr((e.clientY - r.top) / r.height * 2 - 1); if (!klatka) klatka = requestAnimationFrame(() => { klatka = 0; naloz(k, x, y); }); };
document.addEventListener('pointermove', zaKartą, { passive: true });
document.addEventListener('pointerout', e => { const k = e.target.closest?.('.blysk'); if (k && !k.contains(e.relatedTarget)) zeruj(k); });
// Android podaje przechylenie od razu. iPhone wymaga osobnej zgody, więc tam zostaje palec.
if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') addEventListener('deviceorientation', e => {
  if (e.gamma === null || document.hidden || !wlaczona() || klatka) return;
  baza = baza ? [baza[0] + (e.gamma - baza[0]) * .02, baza[1] + (e.beta - baza[1]) * .02] : [e.gamma, e.beta];
  const x = ogr((e.gamma - baza[0]) / 16), y = ogr((e.beta - baza[1]) / 16);
  if (Math.abs(x - ost[0]) + Math.abs(y - ost[1]) < .02) return;
  const cel = document.querySelector('#kd[open] .blysk') || (scrollY < 420 && document.querySelector('main section:not([hidden]) :is(.wach,.gab-s)')); if (!cel) return;
  ost = [x, y]; klatka = requestAnimationFrame(() => { klatka = 0; naloz(cel, x, y); });
});
