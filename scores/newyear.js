// The New Year message on the board: a card with fireworks in it, and a full-window show the first time
import { el } from './ui.js?v=31';
import { fireworks } from './fireworks.js?v=31';
import { NEW_YEAR, PREVIEW } from './unread.js?v=31';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const KEEP = `bowlinboys-${NEW_YEAR.id}`;
const canvas = () => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); return c; };
let card;

export function newYearLine(time) {
  if (card) return card; // the same one every time the list is redrawn
  const sky = canvas();
  const button = el('button', { type: 'button', className: 'nye' }, sky, el('strong', {}, NEW_YEAR.text));
  button.title = 'Play the fireworks again';
  button.addEventListener('click', show);
  card = el('li', { className: 'event newyear' }, button, time);
  const small = fireworks(sky, { every: 620, sparks: 60 });
  new IntersectionObserver(([e], watch) => {
    if (calm.matches) { if (e.isIntersecting) { small.still(); watch.disconnect(); } return; }
    if (e.isIntersecting) small.start(); else small.finish();
  }, { threshold: 0.2 }).observe(button);
  return card;
}

let playing = false;
function show() {
  if (playing || calm.matches) return;
  playing = true;
  const sky = canvas();
  const layer = el('div', { className: 'nye-show' }, sky, el('p', {}, NEW_YEAR.text));
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const big = fireworks(sky, { every: 360, sparks: 110 });
  big.start();
  setTimeout(() => big.finish(), 6000);
  setTimeout(() => layer.classList.add('over'), 7000);
  setTimeout(() => { layer.remove(); playing = false; }, 8200);
}

// Once per device, the first time the message is on screen
export function firstShow() {
  if (!PREVIEW) {
    try { if (localStorage.getItem(KEEP)) return; localStorage.setItem(KEEP, '1'); } catch {}
  }
  setTimeout(show, window.parent !== window ? 600 : 200); // after the window has slid up
}
