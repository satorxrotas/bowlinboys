// Pop-up windows wait below the screen: they slide up when opened and back down when closed.
const UP = 650;   // milliseconds
const DOWN = 420;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const below = (box) => (calm.matches ? { opacity: 0 } : { transform: `translateY(${innerHeight - box.offsetTop + 8}px)` });
const shade = (box, frames, options) => {
  try { box.animate(frames, { ...options, pseudoElement: '::backdrop' }); } catch {} // older browsers: no fade behind it
};

export function slideOpen(box) {
  delete box.dataset.leaving;
  if (!box.dataset.slides) {
    box.dataset.slides = '1';
    box.addEventListener('cancel', (e) => { // Escape
      if (e.target !== box) return;
      e.preventDefault();
      slideClose(box);
    });
  }
  box.showModal();
  const options = { duration: UP, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' };
  box.animate([below(box), {}], options);
  shade(box, [{ opacity: 0 }, {}], options);
}

export async function slideClose(box) {
  if (!box.open || box.dataset.leaving) return;
  box.dataset.leaving = '1';
  const options = { duration: DOWN, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)', fill: 'forwards' };
  const leave = box.animate([{}, below(box)], options);
  shade(box, [{}, { opacity: 0 }], options);
  await Promise.race([leave.finished.catch(() => {}), new Promise((done) => { setTimeout(done, DOWN + 150); })]);
  box.close();
  box.getAnimations({ subtree: true }).forEach((a) => a.effect.target === box && a.cancel());
  leave.cancel();
}
