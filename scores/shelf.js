// A player's trophy shelf: live streaks, how close the next milestones are, and every badge earned
import { STATS, STREAKS, TITLES, honorsOf } from './honors.js?v=51';
import { weeks } from './games.js?v=51';
import { hundred } from './gold.js?v=51';
import { MEDALS, SEASON_GAMES, medals } from './scoring.js?v=51';
import { statue } from './champion.js?v=51';
import { toggle } from './bubble.js?v=51';
import { photosBy, sheetsBy } from './uploads.js?v=51';
import { me } from './session.js?v=51';
import { el, times } from './ui.js?v=51';

const won = medals(weeks);

const num = (n) => n.toLocaleString('en');
export const ICON = {
  strikes: () => el('span', { className: 'key strike' }, 'X'),
  spares: () => el('span', { className: 'key spare' }),
};
function bar(icon, name, value, { reached, next }) {
  const share = next ? (value - reached) / (next - reached) : 1;
  return el('li', {}, icon, el('span', { className: 'what' }, name), el('span', { className: 'far' }, next ? el('b', {}, num(value)) : el('b', {}, `${num(value)}, perfect`), next ? ` / ${num(next)}` : ''),
    el('span', { className: 'track', role: 'img', ariaLabel: next ? `${num(next - value)} to go` : 'complete' }, el('i', { style: `width:${Math.max(share * 100, value ? 3 : 0)}%` })));
}
const chip = (s, live) => el('li', { className: live ? `chip live ${s.id}` : 'chip' }, el('span', { className: 'icon' }, s.emoji), el('span', {}, el('b', {}, s.name), el('small', {}, s.says[0].toUpperCase() + s.says.slice(1))), times(s.n));

// What it takes to earn each streak
export const TAKES = {
  fire: 'Win 2 or more games in a row.', iron: 'Bowl every week of a season, for at least its first 4 weeks.', century: 'Bowl 100 or more, at least 2 games in a row.',
  clean: 'Make 4 or more strikes or spares in a row.', heating: 'Beat your last score 3 or more games in a row.',
  weeks: (s) => `Bowl ${TITLES.find(([, name]) => name === s.name)[0] || 3} or more weeks in all.`,
};
export const PLACES = [['Games won', 'Win a game: finish with the highest score.'], ['2nd place', 'Finish 2nd in a game.'], ['3rd place', 'Finish 3rd in a game.']];
const STAT_TAKES = {
  pins: (n) => `Knock down ${num(n)} pins in all.`, strikes: (n) => `Bowl ${num(n)} strikes in all.`, spares: (n) => `Pick up ${num(n)} spares in all.`,
  best: (n) => (n === 300 ? 'Bowl a perfect game: 300, all strikes.' : `Bowl a game of ${n} or more.`),
};
const often = (n) => `Earned ${n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`}`;

// Everything a player has ever earned: placings, the highest milestone of each kind, and the best run of each streak.
// Tap one to see what it takes.
function earned(name, p) {
  const list = el('ul', { className: 'trophies' });
  const tile = (icon, label, n, how, note, kind = '') => {
    const b = el('button', { type: 'button', className: kind }, el('span', { className: 'icon' }, icon, times(n)), el('small', {}, label));
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => toggle(b, list, [label, how, note]));
    list.append(el('li', {}, b));
  };
  const seasons = p.titles;
  if (seasons.length) tile(statue(), 'Season champion', seasons.length, `Win a season: finish top of the leaderboard after ${SEASON_GAMES} games.`, `Won Season ${seasons.join(', ')}`, 'rare');
  const gold = Math.floor(p.turkeys / 5); // only ever mentioned once someone has one
  if (gold) tile(el('span', { className: 'goldbird' }, '🦃'), 'Gold turkey', gold, 'Earn 5 turkeys.', `${num(p.turkeys)} turkeys so far`, 'rare');
  if (p.turkeys % 5) tile('🦃', 'Turkey', p.turkeys % 5, 'Bowl 3 strikes in a row.', gold ? `${5 - (p.turkeys % 5)} more for another gold one` : `${5 - p.turkeys} more for a gold one`, 'rare');
  if (p.clubs) tile(hundred(), '200 Club', p.clubs, 'Bowl a game of 200 or more.', often(p.clubs), 'rare');
  const places = won.get(name) ?? [];
  PLACES.forEach(([label, how], i) => { if (places[i]) tile(MEDALS[i].emoji, label, places[i], how, often(places[i])); });
  for (const s of STATS) {
    const { reached, next } = s.level(p[s.id]);
    if (reached) tile(ICON[s.id]?.() ?? s.emoji, s.id === 'best' ? (reached === 300 ? 'Perfect game' : `${reached}+ game`) : `${num(reached)} ${s.name.toLowerCase()}`, 1, STAT_TAKES[s.id](reached), next ? `Now at ${num(p[s.id])}. Next badge at ${num(next)}` : '');
  }
  const streaks = STREAKS.map((s) => [...p.live, ...p.past].filter((x) => x.id === s.id).sort((x, y) => y.n - x.n)[0]).filter(Boolean);
  for (const s of streaks) tile(s.emoji, s.name, s.n, typeof TAKES[s.id] === 'function' ? TAKES[s.id](s) : TAKES[s.id], s.id === 'weeks' ? `${num(s.n)} weeks so far` : `Best so far: ${num(s.n)} in a row`);
  const sheets = sheetsBy(name), photos = photosBy(name);
  if (sheets) tile('📋', 'Scores sent', sheets, 'Send in the score sheet for a week.', often(sheets));
  if (photos) tile('📸', 'Photos', photos, 'Add a photo to a week of bowling.', `${num(photos)} added`);
  return list.children.length ? list : el('p', { className: 'none' }, 'No badges yet. Bowl a game to earn the first one.');
}

export function shelf(name) {
  const p = honorsOf(name);
  const box = el('div', { className: 'shelf' });
  if (p.live.length) box.append(el('h3', {}, 'On now'), el('ul', { className: 'chips' }, ...p.live.map((s) => chip(s, true))));
  const attendance = STREAKS.find((s) => s.id === 'weeks');
  box.append(el('h3', {}, 'Milestones'), el('ul', { className: 'bars' },
    ...STATS.map((s) => bar(ICON[s.id]?.() ?? el('span', { className: 'icon' }, s.emoji), s.name, p[s.id], s.level(p[s.id]))),
    bar(el('span', { className: 'icon' }, '📌'), 'Weeks bowled', p.now.weeks ?? 0, attendance.level(p.now.weeks ?? 0))));
  box.append(el('h3', {}, 'Badges earned'), earned(name, p));
  if (p.cold && me() === name) box.append(el('h3', {}, 'Just for you'), el('ul', { className: 'chips' }, chip(p.cold)), el('p', { className: 'hush' }, 'Nobody else can see this one.'));
  return box;
}
