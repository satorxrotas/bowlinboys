// The badges a profile pic wears for good, stacked in its corner. Turkeys: every fifth one melts the stack into a gold turkey.
// The 200 Club: a golden 💯 for each game of 200 or more. From the sixth on, it's one with a count.
// Someone with both gets one of each with a count, so they never pile up too high.
import { hundred } from './gold.js?v=47';
import { sparks } from './sticker.js?v=47';
import { times } from './ui.js?v=47';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const GOLD = ['#ffce70', '#fff3cf', '#ffb02e', '#ffffff'];

const CLUB = 'club';
export function stack(turkeys, clubs = 0) {
  const box = document.createElement('span');
  const gold = Math.floor(turkeys / 5), both = turkeys && clubs;
  box.className = both ? 'turkeys both' : 'turkeys';
  // [kind, count]: gold turkeys sit at the bottom
  const shown = both ? [['gold', gold], ['', turkeys % 5], [CLUB, clubs]].filter(([, n]) => n)
    : clubs > 5 ? [[CLUB, clubs]]
      : clubs ? Array(clubs).fill([CLUB, 1])
        : [...Array(Math.min(gold, 3)).fill(['gold', 1]), ...Array(turkeys % 5).fill(['', 1])];
  shown.forEach(([kind, n], i) => {
    const t = kind === CLUB ? hundred('b', CLUB) : document.createElement('b');
    if (kind !== CLUB) { t.className = kind; t.textContent = '🦃'; }
    const many = times(n);
    for (const x of [t, many].filter(Boolean)) {
      x.style.setProperty('--i', i);
      x.style.setProperty('--odd', i % 2);
      box.append(x);
    }
  });
  return box;
}

// A golden 💯 spins down like a coin, lands big, then takes its place. The season champion's badge does the same.
export const joinClub = (pic) => drop(pic, '.club');
export const crown = (pic) => drop(pic, '.statue');
async function drop(pic, which) {
  const coin = [...pic.querySelectorAll(which)].pop();
  if (calm.matches || !coin || pic.dataset.busy) return;
  pic.dataset.busy = '1';
  const size = pic.offsetWidth, from = coin.getBoundingClientRect(), to = pic.getBoundingClientRect();
  const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
  const at = (up, turn, scale) => `perspective(600px) translate(${x}px, ${y - up * size}px) rotateY(${turn}deg) scale(${scale})`;
  const a = coin.animate([
    { transform: at(0.9, 0, 0.8), opacity: 0, easing: 'ease-in' }, { transform: at(0.7, 300, 1.4), opacity: 1, offset: 0.12 },
    { transform: at(0, 1080, 2.3), offset: 0.42 }, { transform: at(0, 1080, 1.9), offset: 0.5 }, { transform: at(0, 1080, 2.15), offset: 0.6 },
    { transform: at(0, 1080, 2.1), offset: 0.74, easing: 'ease-in-out' }, { transform: 'perspective(600px) translate(0, 0) rotateY(1080deg) scale(1)' }], { duration: 2400 });
  setTimeout(() => { sparks(pic, GOLD, size / 60); sparks(pic, GOLD, size / 95); shine(pic); }, 1000);
  await a.finished.catch(() => {});
  delete pic.dataset.busy;
}
function shine(pic) {
  const flash = document.createElement('i');
  flash.className = 'flash';
  pic.append(flash);
  flash.animate([{ transform: 'scale(0.3)', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 700, easing: 'ease-out' }).finished.catch(() => {}).then(() => flash.remove());
}

// Plays on any profile pic that wears turkeys: the newest one struts in, or five become gold
export async function celebrate(pic, n) {
  const box = pic.querySelector('.turkeys');
  if (calm.matches || !box || !n || pic.dataset.busy) return;
  pic.dataset.busy = '1';
  const size = pic.offsetWidth;
  const birds = [...box.querySelectorAll(n % 5 ? 'b:not(.club):not(.gold)' : 'b.gold')];
  if (!birds.length) { delete pic.dataset.busy; return; }
  const done = (a) => a.finished.catch(() => {});
  if (n % 5) {
    const bird = birds[birds.length - 1];
    const a = bird.animate([
      { transform: `translate(${size * 0.9}px, 0) scale(1.6)`, opacity: 0 },
      { transform: `translate(${size * 0.55}px, ${-size * 0.16}px) rotate(-14deg) scale(1.6)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${size * 0.35}px, 0) rotate(12deg) scale(1.6)`, offset: 0.36 },
      { transform: `translate(${size * 0.16}px, ${-size * 0.16}px) rotate(-14deg) scale(1.7)`, offset: 0.52 },
      { transform: 'translate(0, 0) rotate(8deg) scale(2)', offset: 0.7 }, { transform: 'scale(0.9)', offset: 0.86 }, { transform: 'none' }], { duration: 1700, easing: 'ease-in-out' });
    setTimeout(() => sparks(pic, ['#d98245', '#e0262f', '#ffce70'], size / 90), 1180);
    await done(a);
  } else {
    const gold = birds[birds.length - 1];
    gold.style.opacity = 0;
    const ring = Array.from({ length: 5 }, (_, i) => {
      const t = document.createElement('b');
      t.textContent = '🦃';
      t.className = 'orbit';
      pic.append(t);
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const at = (turn, far, scale) => `translate(-50%, -50%) translate(${Math.cos(a + turn) * far * size}px, ${Math.sin(a + turn) * far * size}px) scale(${scale})`;
      return t.animate([
        { transform: at(0, 0.95, 0), opacity: 0 }, { transform: at(0.5, 0.68, 1.1), opacity: 1, offset: 0.2 },
        { transform: at(2.2, 0.62, 1.1), offset: 0.45 }, { transform: at(4.6, 0.5, 1), offset: 0.7 },
        { transform: at(8.4, 0, 0.7), opacity: 1 }], { duration: 2300, easing: 'cubic-bezier(0.45, 0, 0.75, 0.6)' });
    });
    await Promise.all(ring.map(done));
    pic.querySelectorAll('.orbit').forEach((t) => t.remove());
    sparks(pic, GOLD, size / 60); sparks(pic, GOLD, size / 95);
    shine(pic);
    // the gold turkey is born in the middle, then takes its place
    gold.style.opacity = '';
    const from = gold.getBoundingClientRect(), to = pic.getBoundingClientRect();
    const mid = `translate(${to.left + to.width / 2 - from.left - from.width / 2}px, ${to.top + to.height / 2 - from.top - from.height / 2}px)`;
    await done(gold.animate([
      { transform: `${mid} scale(0.5)` }, { transform: `${mid} scale(2.1) rotate(-10deg)`, offset: 0.25 }, { transform: `${mid} scale(1.9) rotate(8deg)`, offset: 0.5 },
      { transform: `${mid} scale(1.9)`, offset: 0.64 }, { transform: 'none' }], { duration: 1700, easing: 'ease-in-out' }));
  }
  delete pic.dataset.busy;
}

// True the first time this device meets this many turkeys on this player
export function firstTime(name, n) {
  const key = `bowlinboys-turkey-${name}-${n}`;
  try { if (localStorage.getItem(key)) return false; localStorage.setItem(key, '1'); return true; } catch { return false; }
}
