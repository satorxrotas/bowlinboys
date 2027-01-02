// Home page menu, behind the hamburger: Scores > Season > Week, Leaderboard, Players, Badge Guide.
// Built from scores/games.js, so new weeks appear by themselves.
import { canceled, weeks } from './scores/games.js?v=51';
import { MEMBERS } from './scores/config.js?v=51';
import { api, session } from './scores/session.js?v=51';
import { unread } from './scores/unread.js?v=51';
import { slideOpen, slideClose } from './slide.js?v=51';
import { badge } from './badge.js?v=51';
import { pushItem } from './push.js?v=51';
import { crossedOut } from './scores/ui.js?v=51';
import { calendar, slug } from './scores/scoring.js?v=51';

const menu = document.getElementById('menu');
let made = 0;

// A button that opens and closes the list under it
function branch(label, items) {
  const id = `menu-${++made}`;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', id);
  const fold = document.createElement('div');
  fold.className = 'fold';
  fold.id = id;
  const list = document.createElement('ul');
  for (const item of items) {
    const li = document.createElement('li');
    li.append(...item);
    list.append(li);
  }
  fold.append(list);
  button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
  });
  return [button, fold];
}
const collapse = () => menu.querySelectorAll('[aria-expanded]').forEach((b) => b.setAttribute('aria-expanded', 'false'));

// A link that opens in the lightbox, or as a normal page in a new tab
function boxLink(label, title, page, hash = '') {
  const a = document.createElement('a');
  a.href = `${page}/${hash}`;
  a.textContent = label;
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (menu.contains(a)) { collapse(); burger.focus(); }
    openBox(title, `${page}/?embed=1${hash}`);
  });
  return a;
}
const weekLink = (w) => [w.canceled ? crossedOut(w) : boxLink(`Week ${w.week}`, `Scores, Week ${w.week}, Season ${w.season}`, 'scores', `#${slug(w)}`)];

const seasons = [...new Set(weeks.map((w) => w.season))];
const burger = document.createElement('button');
burger.type = 'button';
burger.className = 'burger';
burger.setAttribute('aria-label', 'Menu');
burger.setAttribute('aria-expanded', 'false');
burger.setAttribute('aria-controls', 'menu-panel');
burger.innerHTML = '<i></i><i></i><i></i>';
burger.addEventListener('click', () => {
  if (burger.getAttribute('aria-expanded') === 'true') collapse();
  else burger.setAttribute('aria-expanded', 'true');
});
const panel = document.createElement('div');
panel.className = 'panel';
panel.id = 'menu-panel';
panel.append(
  ...branch('Scores', seasons.map((s) => branch(`Season ${s}`, calendar(weeks, canceled).filter((w) => w.season === s).map(weekLink)))),
  boxLink('Leaderboard', 'Leaderboard', 'leaderboard'),
  boxLink('Players', 'Players', 'players'),
  boxLink('Badge Guide', 'Badge guide', 'guide'),
);
if (MEMBERS) panel.append(boxLink('Upload Scores', 'Upload scores', 'upload'), pushItem());
menu.append(burger, panel);

document.addEventListener('pointerdown', (e) => {
  if (!menu.contains(e.target) && !e.target.closest('dialog')) collapse();
});
menu.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  collapse();
  burger.focus();
});

// ---- Lightbox ----
const box = document.createElement('dialog');
box.className = 'lightbox';
box.innerHTML = '<button type="button" class="close" aria-label="Close">&times;</button>';
document.body.append(box);

if (MEMBERS) { // the button at the bottom opens the message board
  const button = boxLink('Message Board', 'Message board', 'board');
  button.className = 'enter';
  document.querySelector('.enter').replaceWith(button);

  // Red bubble with the number of messages this player hasn't seen
  const bubble = document.createElement('span');
  bubble.className = 'bubble';
  bubble.hidden = true;
  button.append(bubble);
  let messages = [];
  let loaded = false;
  const count = () => {
    const n = session() ? unread(messages) : 0;
    bubble.textContent = n > 99 ? '99+' : n;
    bubble.hidden = !n;
    if (loaded) badge(n);
    button.setAttribute('aria-label', n ? `Message Board, ${n} new` : 'Message Board');
  };
  const look = async () => {
    if (!session() || document.hidden || box.open) return;
    try { ({ messages } = await api('board')); loaded = true; count(); } catch {} // offline: try again next time
  };
  document.addEventListener('entered', look);
  document.addEventListener('visibilitychange', look);
  window.addEventListener('storage', count); // the open board marks messages as seen
  box.addEventListener('close', () => { count(); look(); });
  setInterval(look, 30000);

  // From a notification: straight to the board
  const jump = () => { if (session() && !box.open) button.click(); };
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data === 'open-board') jump(); });
  if (new URLSearchParams(location.search).get('open') === 'board') {
    document.addEventListener('entered', () => { history.replaceState(null, '', location.pathname); setTimeout(jump, 1200); });
  }
}

function openBox(title, src) {
  box.querySelector('iframe')?.remove();
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.src = src;
  box.setAttribute('aria-label', frame.title);
  box.append(frame);
  slideOpen(box);
  history.pushState({ box: true }, ''); // so the phone's Back button closes the lightbox
}
box.addEventListener('close', () => {
  box.querySelector('iframe')?.remove();
  if (history.state?.box) history.back();
});
window.addEventListener('popstate', () => { if (box.open) slideClose(box); });
box.querySelector('.close').addEventListener('click', () => slideClose(box));
box.addEventListener('click', (e) => { if (e.target === box) slideClose(box); });
window.addEventListener('message', (e) => { // Escape pressed inside the page it shows
  if (e.origin === location.origin && e.data === 'close-scores') slideClose(box);
});
