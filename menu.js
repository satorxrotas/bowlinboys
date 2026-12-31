// Scores menu: Scores > Season > Week. Built from scores/games.js, so new weeks appear by themselves.
import { weeks } from './scores/games.js?v=6';
import { slug } from './scores/scoring.js?v=6';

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
const collapse = () => menu.querySelectorAll('button').forEach((b) => b.setAttribute('aria-expanded', 'false'));

function weekLink(week) {
  const a = document.createElement('a');
  a.href = `scores/#${slug(week)}`;
  a.textContent = `Week ${week.week}`;
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // new tab or window as usual
    e.preventDefault();
    openScores(week);
  });
  return [a];
}

const seasons = [...new Set(weeks.map((w) => w.season))];
menu.append(...branch('Scores', seasons.map((s) => branch(`Season ${s}`, weeks.filter((w) => w.season === s).map(weekLink)))));

document.addEventListener('pointerdown', (e) => {
  if (!menu.contains(e.target) && !e.target.closest('dialog')) collapse();
});
menu.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  collapse();
  menu.querySelector('button').focus();
});

// ---- Lightbox ----
const box = document.createElement('dialog');
box.className = 'lightbox';
box.innerHTML = '<button type="button" class="close" aria-label="Close scores">&times;</button>';
document.body.append(box);

function openScores(week) {
  box.querySelector('iframe')?.remove();
  const frame = document.createElement('iframe');
  frame.title = `Scores, Week ${week.week}, Season ${week.season}`;
  frame.src = `scores/?embed=1#${slug(week)}`;
  box.setAttribute('aria-label', frame.title);
  box.append(frame);
  box.showModal();
  history.pushState({ scores: true }, ''); // so the phone's Back button closes the lightbox
}
box.addEventListener('close', () => {
  box.querySelector('iframe')?.remove();
  if (history.state?.scores) history.back();
});
window.addEventListener('popstate', () => { if (box.open) box.close(); });
box.querySelector('.close').addEventListener('click', () => box.close());
box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
window.addEventListener('message', (e) => { // Escape pressed inside the scoreboard
  if (e.origin === location.origin && e.data === 'close-scores') box.close();
});
