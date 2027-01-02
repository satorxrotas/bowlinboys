// A player's trophy shelf: live streaks, how close the next milestones are, and the best streaks so far
import { STATS, STREAKS, honorsOf } from './honors.js?v=32';
import { el } from './ui.js?v=32';

const num = (n) => n.toLocaleString('en');
const ICON = {
  strikes: () => el('span', { className: 'key strike' }, 'X'),
  spares: () => el('span', { className: 'key spare' }),
};
function bar(icon, name, value, { reached, next }) {
  const share = next ? (value - reached) / (next - reached) : 1;
  return el('li', {}, icon, el('span', { className: 'what' }, name), el('span', { className: 'far' }, next ? el('b', {}, num(value)) : el('b', {}, `${num(value)}, as high as it goes`), next ? ` / ${num(next)}` : ''),
    el('span', { className: 'track', role: 'img', ariaLabel: next ? `${num(next - value)} to go` : 'complete' }, el('i', { style: `width:${Math.max(share * 100, value ? 3 : 0)}%` })));
}
const chip = (s, live) => el('li', { className: live ? `chip live ${s.id}` : 'chip' }, el('span', { className: 'icon' }, s.emoji), el('span', {}, el('b', {}, s.name), el('small', {}, s.says[0].toUpperCase() + s.says.slice(1))));

export function shelf(name) {
  const p = honorsOf(name);
  const box = el('div', { className: 'shelf' });
  if (p.live.length) box.append(el('h3', {}, 'On now'), el('ul', { className: 'chips' }, ...p.live.map((s) => chip(s, true))));
  const weeks = STREAKS.find((s) => s.id === 'weeks');
  box.append(el('h3', {}, 'Milestones'), el('ul', { className: 'bars' },
    ...STATS.map((s) => bar(ICON[s.id]?.() ?? el('span', { className: 'icon' }, s.emoji), s.name, p[s.id], s.level(p[s.id]))),
    bar(el('span', { className: 'icon' }, '📌'), 'Weeks in a row', p.now.weeks ?? 0, weeks.level(p.now.weeks ?? 0))));
  if (p.past.length) box.append(el('h3', {}, 'Best past streaks'), el('ul', { className: 'chips' }, ...p.past.map((s) => chip(s, false))));
  return box;
}
