// New Year's Day only: fireworks in the sky behind the chrome figure.
// Starts at midnight on January 1, 2027 and stops by itself at midnight on January 2, by each phone's own clock.
// To see it on another day: ?preview=newyear
const FROM = new Date(2027, 0, 1).getTime();
const UNTIL = new Date(2027, 0, 2).getTime();
const PREVIEW = new URLSearchParams(location.search).get('preview') === 'newyear';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const today = () => PREVIEW || (Date.now() >= FROM && Date.now() < UNTIL);

let entered = false;
let sky, show;
async function check() {
  if (entered && today() && !sky) {
    sky = document.createElement('canvas');
    sky.id = 'sky';
    sky.setAttribute('aria-hidden', 'true');
    document.getElementById('stage').before(sky);
    const { fireworks } = await import('./scores/fireworks.js?v=27');
    show = fireworks(sky, { every: 620, sparks: 90 });
    if (calm.matches) show.still();
    new ResizeObserver(() => { show?.size(); if (calm.matches) show?.still(); }).observe(sky);
  }
  if (!show) return;
  if (!today()) { // the day is over: let the last ones burn out, then clear up
    const old = sky;
    show.finish();
    show = null;
    setTimeout(() => old.remove(), 4000);
  } else if (!calm.matches) {
    if (document.querySelector('dialog[open]')) show.finish(); // resting behind an open window
    else show.start();
  }
}
if (PREVIEW || Date.now() < UNTIL) {
  document.addEventListener('entered', () => { entered = true; setTimeout(check, 900); });
  const timer = setInterval(() => {
    check();
    if (!PREVIEW && Date.now() >= UNTIL) clearInterval(timer);
  }, 1000);
}
