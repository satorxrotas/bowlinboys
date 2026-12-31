// Repeats the ticker text enough times to fill any screen, at a steady pace.
const PIXELS_PER_SECOND = 60;
const ticker = document.getElementById('ticker');
const track = ticker.querySelector('.track');
const list = track.querySelector('ul');
const still = window.matchMedia('(prefers-reduced-motion: reduce)');

function layout() {
  while (track.children.length > 1) track.lastElementChild.remove();
  ticker.classList.toggle('run', !still.matches);
  if (still.matches) return;
  const width = list.getBoundingClientRect().width;
  const copies = Math.ceil(ticker.clientWidth / width);
  for (let i = 0; i < copies; i++) {
    const copy = list.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    track.append(copy);
  }
  ticker.style.setProperty('--loop', `${width}px`);
  ticker.style.setProperty('--duration', `${width / PIXELS_PER_SECOND}s`);
}

let lastWidth = 0;
new ResizeObserver(() => {
  if (ticker.clientWidth !== lastWidth) { lastWidth = ticker.clientWidth; layout(); }
}).observe(ticker);
still.addEventListener('change', layout);
document.fonts.ready.then(layout);
