// Holidays only: a show in the sky behind the chrome figure, for the whole day. The dates are in scores/holidays.js.
import { play, today } from './scores/holidays.js?v=42';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let sky, show, on;
async function check() {
  const now = today();
  if (now && !sky) {
    const mine = sky = document.createElement('canvas');
    on = now.id;
    sky.id = 'sky';
    sky.setAttribute('aria-hidden', 'true');
    document.getElementById('stage').before(sky);
    try { show = await play(sky, now.show, 'sky'); } catch { mine.remove(); sky = null; return; } // no connection: try again in a moment
    if (calm.matches) show.still();
    new ResizeObserver(() => { if (sky !== mine) return; show?.size(); if (calm.matches) show?.still(); }).observe(mine);
  }
  if (!show) return;
  if (now?.id !== on) { // the day is over: let it wind down, then clear up
    const old = sky;
    show.finish();
    show = sky = null;
    setTimeout(() => old.remove(), 4000);
  } else if (!calm.matches) {
    if (document.querySelector('dialog[open]')) show.finish(); // resting behind an open window
    else show.start();
  }
}
document.addEventListener('entered', () => setTimeout(() => { check(); setInterval(check, 1000); }, 900), { once: true });
