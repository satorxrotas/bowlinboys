import { roster, canceled, weeks } from './games.js?v=51';
import { RANK, SEASON_GAMES, calendar, champions, gamesIn, ranked, slug, tally } from './scoring.js?v=51';
import { circle, crossedOut, el, escapeToClose } from './ui.js?v=51';
import { countUp } from './countup.js?v=51';
import { guard } from './session.js?v=51';
import { avatar, enabled, everyone, playerButton } from './players.js?v=51';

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
    const faces = el('div', { className: 'faces' }, ...(enabled ? holders.map((name) => avatar(name)) : []));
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
  const sorted = ranked(list, [sortBy, ...RANK]);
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
    { id: `s${season}`, tab: `Season ${season}`, title: `Season ${season}`, weeks: own, season: true, of: season },
    ...calendar(weeks, canceled).filter((w) => w.season === season).map((w) => (w.canceled ? { canceled: true, week: w.week, of: season } : { id: slug(w), tab: `Week ${w.week}`, title: `Week ${w.week}, Season ${season}`, weeks: [w], of: season })),
  ];
});

// How far along a season is, or who won it
function progress(own) {
  const { season } = own[0], games = gamesIn(own, season);
  if (games < SEASON_GAMES) return `${games} of ${SEASON_GAMES} games`;
  return `won by ${joined.format([...champions(own).keys()])}`;
}
function show(count = true) {
  counters = [];
  // Opens on the latest season
  const view = views.find((v) => `#${v.id}` === location.hash) ?? views.findLast((v) => v.season);
  const list = tally(view.weeks, enabled && view.season ? everyone(roster) : []);
  document.getElementById('week').textContent = view.season ? `${view.title}, ${progress(view.weeks)}` : view.title;
  board.replaceChildren(...(view.season ? [leaders(list)] : []), table(list, `Leaderboard, ${view.title}`));
  countUp(count ? counters : []); // re-sorting only reorders
  for (const a of tabs.children) {
    a.hidden = !a.dataset.whole && Number(a.dataset.season) !== view.of; // every season, and the weeks of this one
    if (a.hash === `#${view.id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
}
for (const v of views) {
  if (v.canceled) { const gone = crossedOut(v); gone.dataset.season = v.of; tabs.append(gone); continue; }
  const a = el('a', { href: `#${v.id}` }, v.tab);
  a.addEventListener('click', (e) => { // swap in place, so Back still closes the lightbox
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    history.replaceState(history.state, '', a.hash);
    show();
  });
  a.dataset.season = v.of;
  a.dataset.whole = v.season ? 'yes' : '';
  tabs.append(a);
}
window.addEventListener('hashchange', () => show());
if (guard()) show();
escapeToClose();
