import { roster, canceled, weeks } from './games.js?v=45';
import { calendar, scoreLine, slug, standings } from './scoring.js?v=45';
import { circle, crossedOut, el, escapeToClose } from './ui.js?v=45';
import { guard } from './session.js?v=45';
import { album } from './album.js?v=45';
import { avatar, enabled, everyone, playerButton } from './players.js?v=45';

const spoken = { X: 'strike', '/': 'spare', '-': 'miss' };

function frameCell(frame = '', running, i) {
  // Strikes in frames 1-9 sit in the second box, as on paper
  const marks = i < 9 && frame === 'X' ? ['', 'X'] : [...frame];
  while (marks.length < (i === 9 ? 3 : 2)) marks.push('');
  const cell = el('div', { className: i === 9 ? 'frame tenth' : 'frame', role: 'listitem' });
  cell.setAttribute('aria-label', frame
    ? `Frame ${i + 1}: ${[...frame].map((m) => spoken[m] ?? m).join(', ')}. ${running ?? 'Pending'}`
    : `Frame ${i + 1}: not bowled`);
  const balls = el('div', { className: 'balls' });
  for (const m of marks) {
    balls.append(el('span', { className: m === 'X' ? 'strike' : m === '/' ? 'spare' : '' }, m === '/' ? '' : m === '-' ? '–' : m));
  }
  cell.append(balls, el('div', { className: 'running' }, running == null ? '' : String(running)));
  return cell;
}

function gameSheet(game, number) {
  const rows = Object.entries(game).map(([name, line]) => ({ name, ...scoreLine(line) }));
  const best = Math.max(...rows.filter((r) => r.complete).map((r) => r.total));
  const section = el('section', { className: 'game' }, el('h2', {}, `Game ${number}`));
  const sheet = el('div', { className: 'sheet' });
  const numbers = el('div', { className: 'row numbers' }, el('div', { className: 'name' }));
  numbers.setAttribute('aria-hidden', 'true');
  const head = el('div', { className: 'frames' });
  for (let i = 1; i <= 10; i++) head.append(el('div', { className: i === 10 ? 'frame tenth' : 'frame' }, String(i)));
  numbers.append(head, el('div', { className: 'total' }, 'Total'));
  sheet.append(numbers);
  for (const r of rows) {
    const won = r.complete && r.total === best;
    const frames = el('div', { className: 'frames', role: 'list' });
    for (let i = 0; i < 10; i++) frames.append(frameCell(r.frames[i], r.running[i], i));
    const total = el('div', { className: won ? 'total won' : 'total' });
    if (r.complete) total.append(el('span', {}, String(r.total)));
    else total.append(el('small', {}, `${r.frames.length} frames`));
    if (won) { total.querySelector('span').append(circle()); total.append(el('span', { className: 'sr' }, 'winner')); }
    sheet.append(el('div', { className: 'row' }, el('h3', { className: 'name' }, enabled ? avatar(r.name) : null, r.name), frames, total));
  }
  section.append(sheet);
  return section;
}

function standingsTable(games, extras) {
  const list = standings(games, extras);
  const columns = ['Player', ...games.map((_, i) => `G${i + 1}`), 'Series', 'Avg', 'X', '/'];
  const labels = { X: 'Strikes', '/': 'Spares', Avg: 'Average' };
  const head = el('tr', {}, ...columns.map((c, i) => {
    const th = el('th', { scope: 'col', className: i > 0 && i <= games.length ? 'g' : '' });
    if (labels[c]) th.setAttribute('aria-label', labels[c]);
    if (c === 'X' || c === '/') th.append(el('span', { className: c === 'X' ? 'key strike' : 'key spare' }, c === 'X' ? 'X' : ''));
    else th.textContent = c;
    return th;
  }));
  const best = games.map((_, g) => Math.max(...list.map((p) => (p.scores[g]?.complete ? p.scores[g].total : 0))));
  const body = list.map((p) => el('tr', { className: p.played ? '' : 'out' },
    el('th', { scope: 'row' }, enabled ? playerButton(p.name) : p.name),
    ...games.map((_, g) => {
      const s = p.scores[g];
      const td = el('td', { className: 'g' });
      if (!s) td.textContent = '–';
      else if (!s.complete) td.append(String(s.total), el('sup', { title: 'Unfinished game' }, '*'));
      else { const n = el('span', {}, String(s.total)); if (s.total === best[g]) n.append(circle()); td.append(n); }
      return td;
    }),
    el('td', { className: 'series' }, p.played ? String(p.series) : '–'),
    el('td', {}, p.played ? (p.series / p.played).toFixed(1).replace('.0', '') : '–'),
    el('td', {}, String(p.strikes)),
    el('td', {}, String(p.spares))));
  const wrap = el('section', { className: games.length > 3 ? 'standings many' : 'standings' },
    el('table', {}, el('caption', { className: 'sr' }, 'Standings for the week'), el('thead', {}, head), el('tbody', {}, ...body)));
  if (list.some((p) => p.scores.some((s) => s && !s.complete))) {
    wrap.append(el('p', { className: 'note' }, '* Unfinished game, not counted in series or average.'));
  }
  return wrap;
}

const board = document.getElementById('board');
const tabs = document.getElementById('weeks');

function show(week) {
  document.getElementById('week').textContent = `Week ${week.week}, Season ${week.season}`;
  const bowlers = new Set(week.games.flatMap((g) => Object.keys(g))).size;
  const jump = el('button', { type: 'button', className: 'jump', hidden: true }, '📸 Photos');
  const photos = enabled ? album(week, () => { jump.hidden = false; }) : null;
  jump.addEventListener('click', () => photos.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  const facts = el('div', { className: 'facts' },
    week.place ? el('p', { className: 'place' }, el('span', { ariaHidden: 'true' }, '📍 '), el('b', {}, week.place.name), `, ${week.place.city}`) : null,
    el('p', {}, `${week.games.length} ${week.games.length === 1 ? 'game' : 'games'}, ${bowlers} bowlers`, photos ? jump : null));
  board.replaceChildren(facts, standingsTable(week.games, enabled && week === weeks[weeks.length - 1] ? everyone(roster) : []), ...week.games.map((g, i) => gameSheet(g, i + 1)), ...(photos ? [photos] : []));
  for (const a of tabs.children) {
    a.toggleAttribute('aria-current', a.hash === `#${slug(week)}`);
    a.hidden = (Number(a.dataset.season) === week.season) === !!a.dataset.whole; // this season's weeks, and a way to the other seasons
  }
}
const pick = () => weeks.find((w) => `#${slug(w)}` === location.hash) ?? weeks[weeks.length - 1];

// Week links appear by themselves once there is more than one week
if (weeks.length > 1) {
  tabs.hidden = false;
  const add = (node, season, whole = '') => { node.dataset.season = season; node.dataset.whole = whole; tabs.append(node); };
  const seasons = [...new Set(weeks.map((w) => w.season))];
  for (const n of seasons) add(el('a', { href: `#${slug(weeks.findLast((w) => w.season === n))}` }, `Season ${n}`), n, 'yes');
  for (const w of calendar(weeks, canceled)) add(w.canceled ? crossedOut(w) : el('a', { href: `#${slug(w)}` }, `Week ${w.week}`), w.season);
}
window.addEventListener('hashchange', () => show(pick()));
if (guard()) show(pick());
escapeToClose();
