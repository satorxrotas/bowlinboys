// The secret badge. Turkeys stack up beside a profile pic; every fifth one melts the stack into a gold turkey.
import { sparks } from './sticker.js?v=36';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const GOLD = ['#ffce70', '#fff3cf', '#ffb02e', '#ffffff'];

export function stack(n) {
  const box = document.createElement('span');
  box.className = 'turkeys';
  const gold = Math.floor(n / 5);
  const shown = [...Array(Math.min(gold, 3)).fill('gold'), ...Array(n % 5).fill('')]; // gold ones sit at the bottom
  shown.forEach((kind, i) => {
    const t = document.createElement('b');
    t.className = kind;
    t.textContent = '🦃';
    t.style.setProperty('--i', i);
    t.style.setProperty('--odd', i % 2);
    box.append(t);
  });
  return box;
}

// Plays on any profile pic that wears turkeys: the newest one struts in, or five become gold
export async function celebrate(pic, n) {
  const box = pic.querySelector('.turkeys');
  if (calm.matches || !box || !n || pic.dataset.busy) return;
  pic.dataset.busy = '1';
  const size = pic.offsetWidth;
  const birds = [...box.children];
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
    const flash = document.createElement('i');
    flash.className = 'flash';
    pic.append(flash);
    done(flash.animate([{ transform: 'scale(0.3)', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 700, easing: 'ease-out' })).then(() => flash.remove());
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
