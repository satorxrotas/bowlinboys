import { roster, canceled, weeks } from './games.js?v=31';
import { calendar, slug, tally } from './scoring.js?v=31';
import { circle, crossedOut, el, escapeToClose } from './ui.js?v=31';
import { countUp } from './countup.js?v=31';
import { guard } from './session.js?v=31';
import { avatar, enabled, everyone, playerButton } from './players.js?v=31';

const STATS = [
  { key: 'wins', most: 'Most games won', short: 'Games won' },
  { key: 'strikes', most: 'Most strikes', short: 'Strikes' },
  { key: 'spares', most: 'Most spares', short: 'Spares' },
  { key: 'pins', most: 'Most pins', short: 'Pins' },
];
const top = (list, key) => Math.max(0, ...list.map((p) => p[key]));
let counters = []; // numbers on show, for the count-up
const joined = new Intl.ListFormat('en', { type: 'conjunction' });

// The season titles. Ties share the title.
function leaders(list) {
  return el('section', { className: 'leaders', ariaLabel: 'Season leaders' }, ...STATS.map(({ key, most }) => {
    const best = top(list, key);
    const holders = best ? list.filter((p) => p[key] === best).map((p) => p.name) : [];
    const faces = el('div', { className: 'faces' }, ...(enabled ? holders.map(avatar) : []));
    const count = el('div', { className: 'count' }, best.toLocaleString('en'));
    counters.push({ node: count, to: best, time: 1900, wait: 0 });
    return el('div', { className: 'leader' },
      el('h2', {}, most),
      count,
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
    button.addEventListener('click', () => { sortBy = key; show(false); board.querySelector(`[aria-sort="descending"] .sort`).focus(); });
    const th = el('th', { scope: 'col' }, button);
    if (key === sortBy) th.setAttribute('aria-sort', 'descending');
    return th;
  }));
  const rows = sorted.map((p) => el('tr', { className: STATS.some((s) => p[s.key]) ? '' : 'out' },
    el('th', { scope: 'row' }, enabled ? playerButton(p.name) : p.name),
    ...STATS.map(({ key }, i) => {
      const n = el('span', {}, p[key].toLocaleString('en'));
      counters.push({ node: n, to: p[key], time: 1300, wait: i * 90 });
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
    ...calendar(weeks, canceled).filter((w) => w.season === season).map((w) => (w.canceled ? { canceled: true, week: w.week } : { id: slug(w), tab: `Week ${w.week}`, title: `Week ${w.week}, Season ${season}`, weeks: [w] })),
  ];
});

function show(count = true) {
  counters = [];
  // Opens on the latest season
  const view = views.find((v) => `#${v.id}` === location.hash) ?? views.findLast((v) => v.season);
  const list = tally(view.weeks, enabled && view.season ? everyone(roster) : []);
  document.getElementById('week').textContent = view.title;
  board.replaceChildren(...(view.season ? [leaders(list)] : []), table(list, `Leaderboard, ${view.title}`));
  countUp(count ? counters : []); // re-sorting only reorders
  for (const a of tabs.children) {
    if (a.hash === `#${view.id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}
for (const v of views) {
  if (v.canceled) { tabs.append(crossedOut(v)); continue; }
  const a = el('a', { href: `#${v.id}` }, v.tab);
  a.addEventListener('click', (e) => { // swap in place, so Back still closes the lightbox
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.replaceState(history.state, '', a.hash);
    show();
  });
  tabs.append(a);
}
window.addEventListener('hashchange', () => show());
if (guard()) show();
escapeToClose();
