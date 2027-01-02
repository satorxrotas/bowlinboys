// Small pieces shared by the scoreboard and the leaderboard
export const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in n ? (n[k] = v) : n.setAttribute(k, v);
  n.append(...kids.filter((x) => x != null));
  return n;
};

// How many times over: ×2, ×3. Nothing for one.
export const times = (n) => (n > 1 ? el('span', { className: 'times' }, `×${n}`) : null);

// A canceled week: crossed out, and not a link
export const crossedOut = (w) => el('span', { className: 'canceled' }, el('s', {}, `Week ${w.week}`), el('span', { className: 'sr' }, ', canceled'));

// The winner's total gets circled by hand, like on the paper sheet
export const circle = () => {
  const t = document.createElement('template');
  t.innerHTML = '<svg class="ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M71 7C46-1 9 8 5 30c-3 18 24 26 48 25 26-1 44-12 42-29C93 9 62 2 34 8"/></svg>';
  return t.content;
};

// Inside the home page's lightbox, Escape closes the lightbox
export function escapeToClose() {
  if (document.documentElement.classList.contains('embed') && window.parent !== window) {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) window.parent.postMessage('close-scores', location.origin);
    });
  }
}
