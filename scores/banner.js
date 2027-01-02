// Holiday banners on the board: a card with the show playing in it, and a full-window one the first time
import { el } from './ui.js?v=51';
import { play } from './holidays.js?v=51';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = () => { const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); return c; };
const look = (m) => `${m.show}${m.text.length > 20 ? ' long' : ''}`;
const cards = new Map(); // the same one every time the list is redrawn

export function holidayLine(m, time) {
  if (cards.has(m.id)) return cards.get(m.id);
  const sky = canvas();
  const button = el('button', { type: 'button', className: `nye ${look(m)}` }, sky, el('strong', {}, m.text));
  button.title = 'Play it again';
  button.addEventListener('click', () => full(m));
  const card = el('li', { className: 'event newyear' }, button, time);
  cards.set(m.id, card);
  play(sky, m.show, 'card').then((small) => {
    new IntersectionObserver(([e], watch) => {
      if (calm.matches) { if (e.isIntersecting) { small.still(); watch.disconnect(); } return; }
      if (e.isIntersecting) small.start(); else small.finish();
    }, { threshold: 0.2 }).observe(button);
  }).catch(() => {});
  return card;
}

let playing = false;
async function full(m) {
  if (playing || calm.matches) return;
  playing = true;
  const sky = canvas();
  const layer = el('div', { className: `nye-show ${look(m)}` }, sky, el('p', {}, m.text));
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const big = await play(sky, m.show, 'full').catch(() => null);
  big?.start();
  setTimeout(() => big?.finish(), 6000);
  setTimeout(() => layer.classList.add('over'), 7000);
  setTimeout(() => { layer.remove(); playing = false; }, 8200);
}

// Once per device, the first time the banner is on screen, while the holiday is still fresh
const FRESH = 3 * 864e5;
const greeted = new Set();
export function firstHoliday(messages) {
  const m = messages.filter((x) => x.event === 'holiday').pop();
  if (!m || greeted.has(m.id) || Date.now() - m.at > FRESH) return;
  greeted.add(m.id);
  if (!m.preview) {
    const keep = `bowlinboys-${m.id}`;
    try { if (localStorage.getItem(keep)) return; localStorage.setItem(keep, '1'); } catch {}
  }
  setTimeout(() => full(m), window.parent !== window ? 600 : 200); // after the window has slid up
}
