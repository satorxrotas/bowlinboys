// Stickers come alive: the button launches the emoji, then it lands in the chat with a move of its own.
// The same emoji typed into a message stays still, in a normal bubble.
import { statue } from './champion.js?v=51';
import { hundred } from './gold.js?v=51';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SPRING = 'cubic-bezier(0.2, 1.5, 0.4, 1)';

// How each one lands. Everything starts out of place and ends exactly where it belongs.
const MOVES = {
  '🎳': { // rolls in, hits, and the pins rattle
    frames: [
      { transform: 'translateX(var(--from)) rotate(var(--spin)) scale(0.7)', opacity: 0, easing: 'cubic-bezier(0.3, 0, 0.7, 1)' },
      { transform: 'translateX(calc(var(--from) * 0.3)) rotate(calc(var(--spin) * 0.3)) scale(0.85)', opacity: 1, offset: 0.2 },
      { transform: 'translateX(0) rotate(0) scale(1.35)', offset: 0.38 },
      { transform: 'rotate(-16deg) scale(1.2)', offset: 0.48 }, { transform: 'rotate(13deg) scale(1.14)', offset: 0.58 },
      { transform: 'rotate(-9deg) scale(1.08)', offset: 0.69 }, { transform: 'rotate(5deg) scale(1.03)', offset: 0.82 }, { transform: 'none' }],
    time: 1250, hit: 0.38, sparks: ['#ffffff', '#e0262f', '#ffffff'],
  },
  '🏆': { // lifted up high, then set down
    frames: [
      { transform: 'translateY(46px) scale(0.3)', opacity: 0, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      { transform: 'translateY(-20px) scale(1.4)', opacity: 1, offset: 0.4 }, { transform: 'translateY(-20px) scale(1.4) rotate(-9deg)', offset: 0.52 },
      { transform: 'translateY(-20px) scale(1.4) rotate(9deg)', offset: 0.66, easing: 'ease-in' }, { transform: 'translateY(0) scale(1.1, 0.88)', offset: 0.84 }, { transform: 'none' }],
    time: 1500, hit: 0.36, sparks: ['#ffce70', '#fff3cf', '#ffb02e'],
  },
};
const medal = (sparks) => ({ // drops in on its ribbon and swings to a stop
  frames: [
    { transform: 'translateY(-60px) rotate(38deg)', opacity: 0 }, { transform: 'translateY(0) rotate(-30deg) scale(1.15)', opacity: 1, offset: 0.24 },
    { transform: 'rotate(23deg) scale(1.1)', offset: 0.42 }, { transform: 'rotate(-15deg) scale(1.06)', offset: 0.59 },
    { transform: 'rotate(8deg) scale(1.02)', offset: 0.75 }, { transform: 'rotate(-3deg)', offset: 0.89 }, { transform: 'none' }],
  time: 1500, hit: 0.24, sparks, easing: 'ease-in-out', origin: '50% 0',
});
MOVES['🥈'] = medal(['#ffffff', '#c3ccd8', '#8f9bab']);
MOVES['🥉'] = medal(['#ffc08a', '#d98245', '#ffe3cb']);
MOVES['🔥'] = { // flares up
  frames: [{ transform: 'translateY(30px) scale(0.2, 0.1)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.25, 1.7)', opacity: 1, offset: 0.25 }, { transform: 'scale(1.3, 0.95) rotate(-5deg)', offset: 0.42 },
    { transform: 'translateY(-5px) scale(1.05, 1.35) rotate(5deg)', offset: 0.6 }, { transform: 'scale(1.12, 0.96) rotate(-3deg)', offset: 0.8 }, { transform: 'none' }],
  time: 1300, hit: 0.2, sparks: ['#ffb02e', '#ff6a1f', '#ffe08a'], origin: '50% 100%',
};
MOVES['💯'] = { // stamped down hard
  frames: [{ transform: 'rotate(-26deg) scale(3)', opacity: 0, easing: 'ease-in' }, { transform: 'rotate(-4deg) scale(0.86)', opacity: 1, offset: 0.26 }, { transform: 'rotate(5deg) scale(1.16)', offset: 0.45 }, { transform: 'scale(0.97)', offset: 0.7 }, { transform: 'none' }],
  time: 950, hit: 0.26, sparks: ['#e0262f', '#ffffff', '#ff8a8f'],
};
MOVES['🧊'] = { // shivers
  frames: [{ transform: 'translateY(-50px)', opacity: 0, easing: 'ease-in' }, { transform: 'translateY(0) scale(1.15, 0.85)', opacity: 1, offset: 0.24 },
    ...[-5, 5, -5, 5, -4, 4, -3, 3].map((x, i) => ({ transform: `translateX(${x}px) rotate(${x}deg)`, offset: 0.34 + i * 0.07 })), { transform: 'none' }],
  time: 1400, hit: 0.24, sparks: ['#a4d8ff', '#ffffff', '#d5efff'],
};
MOVES['🧹'] = { // sweeps
  frames: [{ transform: 'translateX(var(--from)) rotate(-30deg)', opacity: 0 }, { transform: 'translateX(20px) rotate(28deg)', opacity: 1, offset: 0.3 }, { transform: 'translateX(-20px) rotate(-28deg)', offset: 0.52 }, { transform: 'translateX(12px) rotate(18deg)', offset: 0.74 }, { transform: 'none' }],
  time: 1400, hit: 0.3, sparks: ['#ffe08a', '#ffffff', '#c9c9ce'], origin: '50% 20%',
};
const grow = (x, y = x) => `scale(${x}, ${y})`;
MOVES['⭐'] = { // spins in and twinkles
  frames: [{ transform: 'rotate(-540deg) scale(0)', opacity: 0, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }, { transform: 'rotate(0) scale(1.4)', opacity: 1, offset: 0.45 }, { transform: 'scale(0.92)', offset: 0.58 }, { transform: 'scale(1.25) rotate(12deg)', offset: 0.7 }, { transform: 'scale(0.96)', offset: 0.84 }, { transform: 'none' }],
  time: 1500, hit: 0.4, sparks: ['#ffe08a', '#ffffff', '#ffce70'],
};
MOVES['🪨'] = { // drops like one
  frames: [{ transform: 'translateY(-130px) rotate(-50deg)', opacity: 0, easing: 'cubic-bezier(0.6, 0, 1, 0.7)' }, { transform: `translateY(6px) ${grow(1.3, 0.7)}`, opacity: 1, offset: 0.3 }, { transform: 'translateY(-16px) rotate(8deg)', offset: 0.46, easing: 'ease-in' }, { transform: grow(1.12, 0.88), offset: 0.6 }, { transform: 'rotate(-3deg)', offset: 0.76 }, { transform: 'none' }],
  time: 1150, hit: 0.3, sparks: ['#8d8d93', '#c9c9ce', '#5f5f66'], origin: '50% 100%',
};
MOVES['📈'] = { // climbs in steps, each higher than the last
  frames: [{ transform: 'translate(-46px, 46px) scale(0.3)', opacity: 0 }, { transform: 'translate(-28px, 18px) scale(0.6)', opacity: 1, offset: 0.16 }, { transform: 'translate(-22px, 26px) scale(0.6)', offset: 0.26 }, { transform: 'translate(-6px, -4px) scale(0.9)', offset: 0.42 }, { transform: 'translate(-2px, 6px) scale(0.9)', offset: 0.52 }, { transform: 'translate(14px, -26px) scale(1.4) rotate(-10deg)', offset: 0.72 }, { transform: 'none' }],
  time: 1500, hit: 0.7, sparks: ['#2fc96a', '#d9ffe2', '#ffffff'],
};
MOVES['📌'] = { // flies in and sticks, still quivering
  frames: [{ transform: 'translate(90px, -90px) scale(1.8)', opacity: 0, easing: 'ease-in' }, { transform: 'translate(0) scale(0.85)', opacity: 1, offset: 0.22 }, ...[-16, 13, -10, 7, -4].map((x, i) => ({ transform: `rotate(${x}deg)`, offset: 0.34 + i * 0.12 })), { transform: 'none' }],
  time: 1150, hit: 0.22, sparks: ['#e0262f', '#ffffff', '#ff8a8f'], origin: '25% 90%',
};
MOVES['🔒'] = { // rattles, then clicks shut
  frames: [{ transform: 'translateY(-34px) scale(1.2)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.2)', opacity: 1, offset: 0.2 }, ...[-9, 9, -9, 9].map((x, i) => ({ transform: `translateY(-14px) scale(1.2) rotate(${x}deg)`, offset: 0.27 + i * 0.07 })), { transform: `translateY(2px) ${grow(1.12, 0.84)}`, offset: 0.62 }, { transform: grow(0.97, 1.05), offset: 0.78 }, { transform: 'none' }],
  time: 1300, hit: 0.62, sparks: ['#ffce70', '#ffffff', '#c9c9ce'],
};
MOVES['🏛️'] = { // rises out of the ground
  frames: [{ transform: 'translateY(34px) scale(1, 0)', opacity: 0 }, ...[2, -2, 2, -2, 2].map((x, i) => ({ transform: `translateX(${x}px) scale(1, ${0.15 + i * 0.2})`, opacity: 1, offset: 0.12 + i * 0.12 })), { transform: grow(1.08, 1.14), offset: 0.76 }, { transform: 'none' }],
  time: 1600, hit: 0.72, sparks: ['#ffffff', '#d9d2c3', '#a89f8c'], origin: '50% 100%',
};
MOVES['⚓'] = { // drops on its chain, hits the bottom hard, then sways to a stop
  frames: [{ transform: 'translateY(-130px) rotate(10deg)', opacity: 0, easing: 'cubic-bezier(0.6, 0, 1, 0.7)' }, { transform: 'translateY(8px) scale(1.25, 0.85)', opacity: 1, offset: 0.28 }, { transform: 'translateY(-6px) rotate(-20deg) scale(1.1)', offset: 0.42 },
    { transform: 'rotate(15deg) scale(1.06)', offset: 0.57 }, { transform: 'rotate(-9deg) scale(1.02)', offset: 0.72 }, { transform: 'rotate(4deg)', offset: 0.87 }, { transform: 'none' }],
  time: 1700, hit: 0.28, sparks: ['#7cc7ff', '#ffffff', '#c3ccd8'], easing: 'ease-in-out', origin: '50% 0',
};
MOVES['🗿'] = { // slides in slowly, and looks at you
  frames: [{ transform: 'translateX(var(--from))', opacity: 0, easing: 'linear' }, { transform: 'translateX(0)', opacity: 1, offset: 0.5 }, { transform: 'translateX(0)', offset: 0.62 }, { transform: 'scale(1.5)', offset: 0.74 }, { transform: 'scale(1.5)', offset: 0.88 }, { transform: 'none' }],
  time: 2200, hit: 0.72, sparks: ['#8d8d93', '#c9c9ce', '#ffffff'],
};
MOVES['🎖️'] = { // pinned on with a thump, stands tall, then turns once to catch the light
  frames: [{ transform: 'perspective(500px) translateY(-30px) scale(2.6)', opacity: 0, easing: 'ease-in' }, { transform: 'perspective(500px) scale(0.86)', opacity: 1, offset: 0.2 }, { transform: 'perspective(500px) scale(1.1)', offset: 0.32 },
    { transform: 'perspective(500px) translateY(-14px) scale(1.4) rotateY(0deg)', offset: 0.48 }, { transform: 'perspective(500px) translateY(-14px) scale(1.4) rotateY(360deg)', offset: 0.8 }, { transform: 'perspective(500px) scale(1) rotateY(360deg)' }],
  time: 2200, hit: 0.72, sparks: ['#ffce70', '#ffffff', '#e0262f'], easing: 'ease-in-out', flash: '#fff, #ffce70 45%',
};
MOVES['♾️'] = { // runs its own loop
  frames: [...Array(25)].map((_, i) => { const a = (i / 24) * Math.PI * 2; return { transform: `translate(${Math.sin(a) * 44}px, ${Math.sin(a * 2) * 20}px) scale(${1 + Math.sin(a / 2) * 0.25})`, opacity: Math.min(1, i / 3) }; }),
  time: 2000, hit: 0.96, sparks: ['#b98cff', '#ffffff', '#7cc7ff'], easing: 'linear',
};
MOVES['📋'] = { // flips over to show the scores
  frames: [{ transform: 'perspective(400px) translateY(40px) rotateY(-540deg) scale(0.4)', opacity: 0, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }, { transform: 'perspective(400px) translateY(-10px) rotateY(0deg) scale(1.25)', opacity: 1, offset: 0.66 }, { transform: 'perspective(400px) translateY(0) rotateY(0deg) scale(0.96)', offset: 0.84 }, { transform: 'none' }],
  time: 1400, hit: 0.5, sparks: ['#ffffff', '#d98245', '#c9c9ce'],
};
MOVES['📸'] = { // lines up the shot, then the flash goes off
  frames: [{ transform: 'translateY(40px) scale(0.3)', opacity: 0 }, { transform: 'scale(1.2) rotate(-10deg)', opacity: 1, offset: 0.24 }, { transform: 'scale(1.2) rotate(6deg)', offset: 0.42 }, { transform: 'scale(1.2)', offset: 0.54 }, { transform: 'scale(1.02)', offset: 0.6 }, { transform: 'scale(1.3)', offset: 0.68 }, { transform: 'none' }],
  time: 1500, hit: 0.58, sparks: ['#ffffff', '#d5efff', '#fff3cf'], flash: '#fff 30%, rgb(255 255 255 / 0.5) 50%',
};
const strut = [{ transform: 'translateX(var(--from)) rotate(0)', opacity: 0 }, ...[0.78, 0.56, 0.36, 0.18, 0].map((far, i) => ({ transform: `translate(calc(var(--from) * ${far}), ${i % 2 ? 0 : -14}px) rotate(${i % 2 ? 13 : -13}deg)`, opacity: 1, offset: 0.12 + i * 0.12 }))];
MOVES['🦃'] = { // struts in and puffs up
  frames: [...strut, { transform: 'scale(1.5) rotate(0)', offset: 0.76 }, { transform: 'scale(0.94)', offset: 0.9 }, { transform: 'none' }],
  time: 1900, hit: 0.72, sparks: ['#d98245', '#e0262f', '#ffce70'], easing: 'ease-in-out', flash: '#fff, #ffce70 45%', show: 'XXX',
};
MOVES['gold🦃'] = { // struts in, spins, and shines
  frames: [...strut, { transform: 'translateY(-16px) scale(1.6) rotate(360deg)', offset: 0.8 }, { transform: 'scale(0.94) rotate(360deg)', offset: 0.92 }, { transform: 'rotate(360deg)' }],
  time: 2300, hit: 0.76, sparks: ['#ffce70', '#fff3cf', '#ffb02e', '#ffffff'], easing: 'ease-in-out', flash: '#fff, #ffce70 45%', show: 'XXX',
};
MOVES['gold💯'] = { // tossed up like a coin, then slams down
  frames: [{ transform: 'perspective(500px) translateY(20px) rotateY(0) scale(0.4)', opacity: 0, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { transform: 'perspective(500px) translateY(-84px) rotateY(900deg) scale(1.2)', opacity: 1, offset: 0.42, easing: 'cubic-bezier(0.6, 0, 1, 0.6)' },
    { transform: 'perspective(500px) translateY(0) rotateY(1440deg) scale(1.55, 1.2)', offset: 0.7 }, { transform: 'perspective(500px) translateY(0) rotateY(1440deg) scale(0.92, 1.06)', offset: 0.82 }, { transform: 'perspective(500px) translateY(0) rotateY(1440deg) scale(1)' }],
  time: 2000, hit: 0.69, sparks: ['#ffce70', '#fff3cf', '#ffb02e', '#ffffff'], flash: '#fff, #ffce70 45%', show: '200',
};
MOVES['gold👑'] = { // flies in on its wings, circles once, and plants itself on its base
  frames: [{ transform: 'perspective(600px) translate(calc(var(--from) * 1.2), -120px) rotate(-38deg) scale(0.4)', opacity: 0, easing: 'ease-out' },
    { transform: 'perspective(600px) translate(calc(var(--from) * 0.5), -34px) rotate(16deg) scale(0.8)', opacity: 1, offset: 0.2 },
    { transform: 'perspective(600px) translate(0, -96px) rotate(-8deg) rotateY(180deg) scale(1.1)', offset: 0.42 },
    { transform: 'perspective(600px) translate(0, -84px) rotate(0) rotateY(360deg) scale(1.15)', offset: 0.58, easing: 'cubic-bezier(0.6, 0, 1, 0.6)' },
    { transform: 'perspective(600px) translate(0, 0) rotateY(360deg) scale(1.3, 1.06)', offset: 0.72 }, { transform: 'perspective(600px) translate(0, 0) rotateY(360deg) scale(1.1, 1.24)', offset: 0.8 }, { transform: 'perspective(600px) translate(0, 0) rotateY(360deg) scale(1)' }],
  time: 2400, hit: 0.71, sparks: ['#ffffff', '#c3ccd8', '#ffce70', '#ffffff'], easing: 'ease-in-out', origin: '50% 100%', flash: '#fff, rgb(200 212 230 / 0.8) 45%', show: '1ST',
};
const PLAIN = { // everything else pops up
  frames: [{ transform: 'translateY(40px) scale(0.2)', opacity: 0 }, { transform: 'translateY(-16px) scale(1.35)', opacity: 1, offset: 0.4 }, { transform: 'translateY(0) scale(1.1, 0.9)', offset: 0.66 }, { transform: 'scale(0.97, 1.05)', offset: 0.84 }, { transform: 'none' }],
  time: 1000, hit: 0.36, sparks: ['#ffffff', '#c9c9ce', '#ffce70'],
};

export function sparks(node, colours, scale = 1) {
  const around = Math.random() * 6;
  for (let i = 0; i < 14; i++) {
    const a = around + (i / 14) * Math.PI * 2, far = (44 + Math.random() * 30) * scale, size = 4 + Math.random() * 4;
    const bit = document.createElement('i');
    bit.className = 'spark';
    bit.style.cssText = `width:${size}px;height:${size}px;background:${colours[i % colours.length]}`;
    node.append(bit);
    bit.animate([
      { transform: `translate(${Math.cos(a) * 16 * scale}px, ${Math.sin(a) * 16 * scale}px)`, opacity: 1 },
      { transform: `translate(${Math.cos(a) * far}px, ${Math.sin(a) * far + 14}px) scale(0.2)`, opacity: 0 },
    ], { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' }).finished.catch(() => {}).then(() => bit.remove());
  }
}

// The turkey's own show: three strikes stamp down one by one as it struts, then it bursts out in feathers
function stampAbove(node, hit, what) {
  const row = document.createElement('span');
  row.className = what !== 'XXX' ? 'threex golden200' : 'threex';
  row.setAttribute('aria-hidden', 'true');
  const gone = [0, 1, 2].map((i) => {
    const x = document.createElement('b');
    x.textContent = what[i];
    row.append(x);
    return x.animate([
      { transform: 'scale(3) rotate(-25deg)', opacity: 0, easing: 'ease-in' }, { transform: 'scale(0.85)', opacity: 1, offset: 0.14 }, { transform: 'none', opacity: 1, offset: 0.24 },
      { transform: 'none', opacity: 1, offset: 0.82 }, { transform: 'translateY(-14px) scale(0.6)', opacity: 0 },
    ], { duration: 1900, delay: hit * (0.3 + i * 0.3), fill: 'both' }).finished;
  });
  node.append(row);
  Promise.allSettled(gone).then(() => row.remove());
}
function feathers(node) {
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * (0.08 + 0.84 * (i / 11)), far = 62 + Math.random() * 46, turn = Math.random() * 360;
    const f = document.createElement('i');
    f.className = 'feather';
    f.textContent = '🪶';
    f.style.fontSize = `${15 + Math.random() * 9}px`;
    node.append(f);
    const x = Math.cos(a) * far, y = Math.sin(a) * far;
    f.animate([
      { transform: `translate(-50%, -50%) rotate(${turn}deg) scale(0.3)`, opacity: 1, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
      { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${turn + 120}deg)`, opacity: 1, offset: 0.3, easing: 'ease-in-out' },
      { transform: `translate(-50%, -50%) translate(${x + 16}px, ${y + 34}px) rotate(${turn + 70}deg)`, opacity: 1, offset: 0.62, easing: 'ease-in-out' },
      { transform: `translate(-50%, -50%) translate(${x - 10}px, ${y + 84}px) rotate(${turn + 150}deg)`, opacity: 0 },
    ], { duration: 1900 + Math.random() * 700 }).finished.catch(() => {}).then(() => f.remove());
  }
}
// Tapping the locked turkey: it shakes its head
export function refuse(button) {
  if (calm.matches) return;
  button.firstChild.animate([0, -14, 12, -10, 7, 0].map((d) => ({ transform: `rotate(${d}deg)` })), { duration: 520, easing: 'ease-in-out' });
}
function flash(node, light) {
  const f = document.createElement('i');
  f.className = 'flash';
  f.style.background = `radial-gradient(${light}, transparent 72%)`;
  node.append(f);
  f.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 650, easing: 'ease-out' }).finished.catch(() => {}).then(() => f.remove());
}

// node: the sticker in the chat, holding one <span> with the emoji
export function land(node) {
  if (calm.matches || node.dataset.busy) return;
  const face = node.querySelector('span');
  const move = MOVES[node.matches('.golden') ? `gold${face.textContent}` : face.textContent] ?? PLAIN;
  node.dataset.busy = '1';
  if (move.show) stampAbove(node, move.time * move.hit, move.show);
  const mine = !!node.closest('.mine'); // rolls in from the middle of the chat, whichever side it sits on
  face.style.setProperty('--from', mine ? '-170px' : '170px');
  face.style.setProperty('--spin', mine ? '-420deg' : '420deg');
  face.style.transformOrigin = move.origin ?? '';
  face.animate(move.frames.map((f) => ({ easing: move.easing ?? 'ease-out', ...f })), { duration: move.time })
    .finished.catch(() => {}).then(() => { delete node.dataset.busy; });
  setTimeout(() => { if (!node.isConnected) return; sparks(node, move.sparks); if (move.flash) flash(node, move.flash); if (move.show === 'XXX') feathers(node); else if (move.show) { sparks(node, move.sparks, 1.7); sparks(node, move.sparks, 2.3); } }, move.time * move.hit);
}

// The button: squashes, springs back, and throws the emoji up towards the chat
export function launch(button, emoji, gold) {
  if (calm.matches) return;
  button.animate([{ transform: 'scale(0.8)' }, { transform: 'scale(1.14)', offset: 0.45 }, { transform: 'none' }], { duration: 420, easing: SPRING });
  const r = button.getBoundingClientRect();
  const copy = document.createElement('span');
  copy.className = gold === 'goldbird' ? 'flying goldbird' : 'flying';
  copy.setAttribute('aria-hidden', 'true');
  if (gold === 'gold100') copy.append(hundred()); else if (gold === 'statue') copy.append(statue()); else copy.textContent = emoji;
  copy.style.left = `${r.left + r.width / 2}px`;
  copy.style.top = `${r.top + r.height / 2}px`;
  document.body.append(copy);
  copy.animate([
    { transform: 'translate(-50%, -50%) scale(0.6)', opacity: 1, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
    { transform: 'translate(-50%, calc(-50% - 104px)) scale(1.9) rotate(-10deg)', opacity: 1, offset: 0.6, easing: 'ease-in' },
    { transform: 'translate(-50%, calc(-50% - 150px)) scale(1.2) rotate(8deg)', opacity: 0 },
  ], { duration: 800 }).finished.catch(() => {}).then(() => copy.remove());
}

// Each sticker plays once, the first time it is on screen. Tap one to see it again.
const played = new Set();
const watch = new IntersectionObserver((seen) => {
  for (const { isIntersecting, target } of seen) {
    if (!isIntersecting) continue;
    watch.unobserve(target);
    if (played.has(target.dataset.id)) continue;
    played.add(target.dataset.id);
    land(target);
  }
}, { threshold: 0.6 });
export function bringToLife(node, id) {
  node.dataset.id = id;
  node.addEventListener('click', () => land(node));
  if (!played.has(id)) watch.observe(node);
}
