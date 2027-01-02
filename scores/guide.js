// The guide to every badge, and to the stickers on the message board. The levels and most of the wording come
// from the same lists that hand them out, so the two can't disagree.
// Left out on purpose: the turkeys and the Spirit of Ecstasy Trophy, which stay a surprise, and Ice Cold, which is private.
import { STATS, STREAKS, TITLES } from './honors.js?v=51';
import { MEDALS } from './scoring.js?v=51';
import { ICON, PLACES, TAKES } from './shelf.js?v=51';
import { STICKERS } from './unlocks.js?v=51';
import { bringToLife, land } from './sticker.js?v=51';
import { hundred } from './gold.js?v=51';
import { guard } from './session.js?v=51';
import { el, escapeToClose } from './ui.js?v=51';
import './players.js?v=51'; // keeps photos and names fresh, like every other page

const num = (n) => n.toLocaleString('en');

// "10, 20, 30, then every 50": the levels, up to where they settle into a steady step
function levels(level) {
  const all = [];
  for (let at = level(0).next; at && all.length < 14; at = level(at).next) all.push(at);
  const step = all[all.length - 1] - all[all.length - 2];
  let from = all.length - 1;
  while (from && all[from] - all[from - 1] === step) from--;
  const top = level(all[all.length - 1]).next === null ? ` up to ${num(all[all.length - 1])}` : '';
  return `${all.slice(0, from + 1).map(num).join(', ')}, then every ${num(step)}${top}`;
}

const row = (icon, name, how, note) => el('li', {}, el('span', { className: 'icon', ariaHidden: 'true' }, icon),
  el('div', {}, el('h4', {}, name), el('p', {}, how), note ? el('small', {}, note) : null));
const part = (title, about, rows) => [el('h3', {}, title), about ? el('p', { className: 'about' }, about) : null, el('ul', { className: 'guide' }, ...rows)];

const COUNTS = {
  pins: 'Knock down pins. Every pin in every game counts.', strikes: 'Bowl strikes. Every one counts.',
  spares: 'Pick up spares. Every one counts.', best: 'Bowl a big game. Your best score sets the badge.',
};
const badges = () => [
  el('h2', {}, 'Badges'),
  el('p', { className: 'about' }, 'Badges show up by themselves, most of them as soon as a week’s scores are added. Tap any player to see theirs. A number like ×3 is how many times it was earned or, for a streak, how long it ran.'),
  ...part('Game finishes', 'For every game you finish in the top three. A tied score shares the place.', [
    ...PLACES.map(([name, how], i) => row(MEDALS[i].emoji, name, how)),
    row(hundred(), '200 Club', 'Bowl a game of 200 or more.', 'Sits on your profile pic for good'),
  ]),
  ...part('Milestones', 'Counted over every game you ever bowl. Each new level replaces the last.',
    STATS.map((s) => row(ICON[s.id]?.() ?? s.emoji, s.name, COUNTS[s.id], `Levels: ${levels(s.level)}`))),
  ...part('Streaks', 'While a streak is alive it shows on your profile pic, one at a time. Your best run stays on your profile after it ends.',
    STREAKS.filter((s) => typeof TAKES[s.id] === 'string').map((s) => row(s.emoji, s.name, TAKES[s.id], s.id === 'clean' ? 'All in the same game' : ''))),
  ...part('Showing up', 'Counts every week you’ve ever bowled, and the name changes as you go. Missing a week costs nothing: you pick up where you left off.',
    [...TITLES].reverse().map(([from, name, emoji]) => row(emoji, name, `Bowl ${from || 3} weeks in all.`))),
  ...part('Helping out', null, [
    row('📋', 'Scores sent', 'Send in the score sheet for a week.', 'Menu, then Upload Scores'),
    row('📸', 'Photos', 'Add a photo to a week of bowling.', 'At the bottom of any week’s scores'),
  ]),
];

// What each sticker does when it lands
const MOVE = {
  '🎳': 'Rolls in and rattles the pins.', '🏆': 'Gets hoisted up high, then set down.', '🥈': 'Drops in and swings on its ribbon.', '🥉': 'Drops in and swings on its ribbon.',
  '⭐': 'Spins in and twinkles.', '🔥': 'Flares up.', '🪨': 'Drops like one.', '💯': 'Gets stamped down hard.', '🧹': 'Sweeps the lane.', '📈': 'Climbs in steps.',
  '📌': 'Flies in and sticks.', '🔒': 'Rattles, then clicks shut.', '🏛️': 'Rises out of the ground.', '⚓': 'Drops in, hits bottom and sways to a stop.', '🗿': 'Slides in slowly and looks at you.',
  '🎖️': 'Gets pinned on, then catches the light.', '♾️': 'Runs its own loop.', '📋': 'Flips over to show the scores.', '📸': 'Lines up the shot, then flashes.',
};
function stickerRow(s) {
  const node = el('button', { type: 'button', className: s.gold ? 'sticker golden hundred' : 'sticker', ariaLabel: `Play the ${s.name} sticker` }, s.gold ? hundred() : el('span', {}, s.emoji));
  bringToLife(node, `guide-${s.text}`);
  const item = el('li', {}, node, el('div', {}, el('h4', {}, s.name), el('p', {}, s.how ? `Unlocks by ${s.how}.` : 'Everyone has this one.'),
    el('small', {}, s.gold ? 'Tossed like a coin, then slams down in gold.' : MOVE[s.emoji])));
  item.addEventListener('click', () => land(node)); // anywhere on the row; does nothing if it's already playing
  return item;
}
const stickers = () => [
  el('h2', {}, 'Message board stickers'),
  el('p', { className: 'about' }, 'Stickers are the row of buttons above the message box on the message board. Tap one and it flies into the chat with a move of its own. Grayed out ones are still locked. Once you unlock a sticker, it’s yours for good.'),
  el('p', { className: 'about tap' }, 'Tap any of these to see it move.'),
  el('ul', { className: 'guide lively' }, ...STICKERS.filter((s) => !s.rare && !s.secret && s.emoji !== '👑').map(stickerRow)),
];

if (guard()) {
  document.getElementById('guide').replaceChildren(
    el('section', {}, ...badges()), el('section', {}, ...stickers()));
}
escapeToClose();
