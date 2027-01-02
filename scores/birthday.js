// A birthday on the board: a banner with the player's photo and a cake, and a full-window show the first time.
// The Google script posts it at midnight. To see one early: board/?preview=birthday&who=Coop
import { api } from './session.js?v=51';
import { el } from './ui.js?v=51';
import { cake } from './cake.js?v=51';
import { avatar } from './players.js?v=51';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const cards = new Map(); // message id -> its place in the list, reused each time the list is redrawn
const banners = new Map(); // player -> banner photo, or '' to use the profile pic

async function bannerOf(m) {
  if (!banners.has(m.who)) {
    banners.set(m.who, (async () => {
      const spot = new URL(`banner-${m.id}`, import.meta.url); // kept on the device, so it's only fetched once
      try { const hit = await (await caches.open('bowlinboys')).match(spot); if (hit) return await hit.text(); } catch {}
      let image = '';
      try { ({ image = '' } = await api('banner', { who: m.who })); } catch { return ''; }
      try { if (image && !m.preview) await (await caches.open('bowlinboys')).put(spot, new Response(image)); } catch {}
      return image;
    })());
  }
  return banners.get(m.who);
}

// Photo, cake and words, with one canvas over all of it
function scene(m, paper) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const face = el('span', { className: 'face' }, avatar(m.who));
  const spot = el('span', { className: 'cake' });
  const node = el('span', { className: 'scene' }, face, spot, el('strong', {}, 'Happy Birthday ', el('span', {}, `${m.who}!`)), canvas);
  bannerOf(m).then((image) => {
    if (!image) return;
    const photo = el('img', { alt: '', src: image });
    photo.addEventListener('load', () => { face.classList.add('wide'); face.replaceChildren(photo); });
  });
  const show = cake(canvas, () => {
    const a = canvas.getBoundingClientRect(), b = spot.getBoundingClientRect();
    return { x: b.left - a.left + b.width / 2, y: b.bottom - a.top, w: b.height * 1.16 };
  }, { paper });
  return { node, show };
}

export function birthdayLine(m, time) {
  if (cards.has(m.id)) return cards.get(m.id);
  const { node, show } = scene(m, 26);
  const button = el('button', { type: 'button', className: 'bday' }, node);
  button.title = 'Play it again';
  button.addEventListener('click', () => full(m));
  const line = el('li', { className: 'event newyear' }, button, time);
  new IntersectionObserver(([e]) => {
    if (calm.matches) { if (e.isIntersecting) show.still(); return; }
    if (e.isIntersecting) show.start(); else show.stop();
  }, { threshold: 0.1 }).observe(button);
  cards.set(m.id, line);
  return line;
}

let playing = false;
let previewed = false;
function full(m) {
  if (playing || calm.matches) return;
  playing = true;
  const { node, show } = scene(m, innerWidth > 700 ? 150 : 80);
  const layer = el('div', { className: 'bday-show' }, node);
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  show.start(true);
  setTimeout(() => show.settle(), 6500);
  setTimeout(() => layer.classList.add('over'), 8500);
  setTimeout(() => { show.stop(); layer.remove(); playing = false; }, 9700);
}

// Once per device, on the day or the day after
export function firstBirthday(messages) {
  const keep = (m) => `bowlinboys-${m.id}`;
  const m = messages.filter((x) => x.event === 'birthday' && Date.now() - x.at < 48 * 36e5).pop();
  if (!m || playing) return;
  if (m.preview) {
    if (previewed) return;
    previewed = true;
  } else {
    try { if (localStorage.getItem(keep(m))) return; localStorage.setItem(keep(m), '1'); } catch { return; }
  }
  setTimeout(() => full(m), window.parent !== window ? 600 : 200); // after the window has slid up
}
