import { roster, weeks } from './games.js?v=16';
import { slug, tally } from './scoring.js?v=16';
import { circle, el, escapeToClose } from './ui.js?v=16';
import { guard } from './session.js?v=16';
import { avatar, enabled, playerButton } from './players.js?v=16';

const STATS = [
  { key: 'wins', most: 'Most games won', short: 'Games won' },
  { key: 'strikes', most: 'Most strikes', short: 'Strikes' },
  { key: 'spares', most: 'Most spares', short: 'Spares' },
  { key: 'pins', most: 'Most pins', short: 'Pins' },
];
const top = (list, key) => Math.max(0, ...list.map((p) => p[key]));
const joined = new Intl.ListFormat('en', { type: 'conjunction' });

// The season titles. Ties share the title.
function leaders(list) {
  return el('section', { className: 'leaders', ariaLabel: 'Season leaders' }, ...STATS.map(({ key, most }) => {
    const best = top(list, key);
    const holders = best ? list.filter((p) => p[key] === best).map((p) => p.name) : [];
    const faces = el('div', { className: 'faces' }, ...(enabled ? holders.map(avatar) : []));
    return el('div', { className: 'leader' },
      el('h2', {}, most),
      el('div', { className: 'count' }, best.toLocaleString('en')),
      faces,
      el('p', {}, holders.length ? joined.format(holders) : 'Nobody yet'));
  }));
}

let sortBy = 'wins';
function table(list, caption) {
  const order = [sortBy, ...STATS.map((s) => s.key)];
  const sorted = [...list].sort((a, b) => order.reduce((d, k) => d || b[k] - a[k], 0) || a.name.localeCompare(b.name));
  const head = el('tr', {}, el('th', { scope: 'col' }, 'Player'), ...STATS.map(({ key, short }) => {
    const button = el('button', { type: 'button', className: 'sort' }, short);
    button.addEventListener('click', () => { sortBy = key; show(); board.querySelector(`[aria-sort="descending"] .sort`).focus(); });
    const th = el('th', { scope: 'col' }, button);
    if (key === sortBy) th.setAttribute('aria-sort', 'descending');
    return th;
  }));
  const rows = sorted.map((p) => el('tr', { className: STATS.some((s) => p[s.key]) ? '' : 'out' },
    el('th', { scope: 'row' }, enabled ? playerButton(p.name) : p.name),
    ...STATS.map(({ key }) => {
      const n = el('span', {}, p[key].toLocaleString('en'));
      if (p[key] && p[key] === top(list, key)) n.append(circle(), el('span', { className: 'sr' }, ' leader'));
      return el('td', {}, n);
    })));
  return el('section', { className: 'standings tally' },
    el('table', {}, el('caption', { className: 'sr' }, caption), el('thead', {}, head), el('tbody', {}, ...rows)));
}

const board = document.getElementById('board');
const tabs = document.getElementById('weeks');
const seasons = [...new Set(weeks.map((w) => w.season))];
const views = seasons.flatMap((season) => {
  const own = weeks.filter((w) => w.season === season);
  return [
    { id: `s${season}`, tab: `Season ${season}`, title: `Season ${season}`, weeks: own, season: true },
    ...own.map((w) => ({ id: slug(w), tab: `Week ${w.week}`, title: `Week ${w.week}, Season ${season}`, weeks: [w] })),
  ];
});

function show() {
  // Opens on the latest season
  const view = views.find((v) => `#${v.id}` === location.hash) ?? views.findLast((v) => v.season);
  const list = tally(view.weeks, enabled && view.season ? roster : []);
  document.getElementById('week').textContent = view.title;
  board.replaceChildren(...(view.season ? [leaders(list)] : []), table(list, `Leaderboard, ${view.title}`));
  for (const a of tabs.children) {
    if (a.hash === `#${view.id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}
for (const v of views) {
  const a = el('a', { href: `#${v.id}` }, v.tab);
  a.addEventListener('click', (e) => { // swap in place, so Back still closes the lightbox
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.replaceState(history.state, '', a.hash);
    show();
  });
  tabs.append(a);
}
window.addEventListener('hashchange', show);
if (guard()) show();
escapeToClose();
