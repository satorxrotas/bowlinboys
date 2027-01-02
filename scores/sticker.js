// Stickers come alive: the button launches the emoji, then it lands in the chat with a move of its own.
// The same emoji typed into a message stays still, in a normal bubble.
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

// node: the sticker in the chat, holding one <span> with the emoji
export function land(node) {
  if (calm.matches || node.dataset.busy) return;
  const face = node.querySelector('span');
  const move = MOVES[face.textContent] ?? PLAIN;
  node.dataset.busy = '1';
  const mine = !!node.closest('.mine'); // rolls in from the middle of the chat, whichever side it sits on
  face.style.setProperty('--from', mine ? '-170px' : '170px');
  face.style.setProperty('--spin', mine ? '-420deg' : '420deg');
  face.style.transformOrigin = move.origin ?? '';
  face.animate(move.frames.map((f) => ({ easing: move.easing ?? 'ease-out', ...f })), { duration: move.time })
    .finished.catch(() => {}).then(() => { delete node.dataset.busy; });
  setTimeout(() => { if (node.isConnected) sparks(node, move.sparks); }, move.time * move.hit);
}

// The button: squashes, springs back, and throws the emoji up towards the chat
export function launch(button, emoji) {
  if (calm.matches) return;
  button.animate([{ transform: 'scale(0.8)' }, { transform: 'scale(1.14)', offset: 0.45 }, { transform: 'none' }], { duration: 420, easing: SPRING });
  const r = button.getBoundingClientRect();
  const copy = document.createElement('span');
  copy.className = 'flying';
  copy.setAttribute('aria-hidden', 'true');
  copy.textContent = emoji;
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
