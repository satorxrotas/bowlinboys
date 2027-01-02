// A player's trophy shelf: live streaks, how close the next milestones are, and every badge earned
import { STATS, STREAKS, honorsOf } from './honors.js?v=40';
import { weeks } from './games.js?v=40';
import { hundred } from './gold.js?v=40';
import { MEDALS, medals } from './scoring.js?v=40';
import { photosBy, sheetsBy } from './uploads.js?v=40';
import { me } from './session.js?v=40';
import { el, times } from './ui.js?v=40';

const won = medals(weeks);

const num = (n) => n.toLocaleString('en');
const ICON = {
  strikes: () => el('span', { className: 'key strike' }, 'X'),
  spares: () => el('span', { className: 'key spare' }),
};
function bar(icon, name, value, { reached, next }) {
  const share = next ? (value - reached) / (next - reached) : 1;
  return el('li', {}, icon, el('span', { className: 'what' }, name), el('span', { className: 'far' }, next ? el('b', {}, num(value)) : el('b', {}, `${num(value)}, perfect`), next ? ` / ${num(next)}` : ''),
    el('span', { className: 'track', role: 'img', ariaLabel: next ? `${num(next - value)} to go` : 'complete' }, el('i', { style: `width:${Math.max(share * 100, value ? 3 : 0)}%` })));
}
const chip = (s, live) => el('li', { className: live ? `chip live ${s.id}` : 'chip' }, el('span', { className: 'icon' }, s.emoji), el('span', {}, el('b', {}, s.name), el('small', {}, s.says[0].toUpperCase() + s.says.slice(1))), times(s.n));

// Everything a player has ever earned: placings, the highest milestone of each kind, and the best run of each streak
function earned(name, p) {
  const tile = (icon, label, n = 1, kind = '') => el('li', { className: kind }, el('span', { className: 'icon' }, icon, times(n)), el('small', {}, label));
  const tiles = [];
  const gold = Math.floor(p.turkeys / 5); // only ever mentioned once someone has one
  if (gold) tiles.push(tile(el('span', { className: 'goldbird' }, '🦃'), 'Gold turkey', gold, 'rare'));
  if (p.turkeys % 5) tiles.push(tile('🦃', 'Turkey', p.turkeys % 5, 'rare'));
  if (p.clubs) tiles.push(tile(hundred(), '200 Club', p.clubs, 'rare'));
  const places = won.get(name) ?? [];
  ['Games won', '2nd place', '3rd place'].forEach((label, i) => { if (places[i]) tiles.push(tile(MEDALS[i].emoji, label, places[i])); });
  for (const s of STATS) {
    const { reached } = s.level(p[s.id]);
    if (reached) tiles.push(tile(ICON[s.id]?.() ?? s.emoji, s.id === 'best' ? (reached === 300 ? 'Perfect game' : `${reached}+ game`) : `${num(reached)} ${s.name.toLowerCase()}`));
  }
  const streaks = STREAKS.map((s) => [...p.live, ...p.past].filter((x) => x.id === s.id).sort((x, y) => y.n - x.n)[0]).filter(Boolean);
  for (const s of streaks) tiles.push(tile(s.emoji, s.name, s.n));
  if (sheetsBy(name)) tiles.push(tile('📋', 'Scores sent', sheetsBy(name)));
  if (photosBy(name)) tiles.push(tile('📸', 'Photos', photosBy(name)));
  return tiles.length ? el('ul', { className: 'trophies' }, ...tiles) : el('p', { className: 'none' }, 'No badges yet. Bowl a game to earn the first one.');
}

export function shelf(name) {
  const p = honorsOf(name);
  const box = el('div', { className: 'shelf' });
  if (p.live.length) box.append(el('h3', {}, 'On now'), el('ul', { className: 'chips' }, ...p.live.map((s) => chip(s, true))));
  const attendance = STREAKS.find((s) => s.id === 'weeks');
  box.append(el('h3', {}, 'Milestones'), el('ul', { className: 'bars' },
    ...STATS.map((s) => bar(ICON[s.id]?.() ?? el('span', { className: 'icon' }, s.emoji), s.name, p[s.id], s.level(p[s.id]))),
    bar(el('span', { className: 'icon' }, '📌'), 'Weeks in a row', p.now.weeks ?? 0, attendance.level(p.now.weeks ?? 0))));
  box.append(el('h3', {}, 'Badges earned'), earned(name, p));
  if (p.cold && me() === name) box.append(el('h3', {}, 'Just for you'), el('ul', { className: 'chips' }, chip(p.cold)), el('p', { className: 'hush' }, 'Nobody else can see this one.'));
  return box;
}
