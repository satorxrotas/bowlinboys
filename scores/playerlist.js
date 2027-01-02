import { roster, weeks } from './games.js?v=51';
import { MEDALS, medals, standings } from './scoring.js?v=51';
import { photosBy, sheetsBy } from './uploads.js?v=51';
import { el, escapeToClose, times } from './ui.js?v=51';
import { avatar, everyone, hasPhoto, openProfile } from './players.js?v=51';
import { MEMBERS } from './config.js?v=51';
import { honorsOf } from './honors.js?v=51';
import { guard, me, signOut } from './session.js?v=51';

const list = document.getElementById('players');
const won = medals(weeks);
// Everyone who has bowled, most games first, then anyone still waiting for a first game
const league = () => standings(weeks.flatMap((w) => w.games), everyone(roster)).sort((a, b) => b.played - a.played || a.name.localeCompare(b.name));

function row(p) {
  const bowled = p.scores.filter(Boolean).length;
  const facts = bowled ? `${bowled} ${bowled === 1 ? 'game' : 'games'}, ${p.pins.toLocaleString('en')} pins` : "Hasn't bowled yet";
  const badge = (emoji, name, n) => el('span', { className: 'medal', title: name }, el('span', { role: 'img', ariaLabel: name }, emoji), times(n));
  const badges = [
    ...MEDALS.map((m, i) => [m.emoji, m.name, won.get(p.name)?.[i] ?? 0]),
    ...honorsOf(p.name).live.map((s) => [s.emoji, s.name, s.n]),
    ['📋', 'Score sheets sent in', sheetsBy(p.name)], ['📸', 'Photos added', photosBy(p.name)],
  ].filter(([, , n]) => n).map((b) => badge(...b));
  const mine = me() === p.name;
  const open = el('button', { type: 'button', className: 'open' }, p.name);
  open.setAttribute('aria-label', `${p.name}, trophy shelf`);
  open.addEventListener('click', () => openProfile(p.name));
  const item = el('li', { className: bowled ? '' : 'out' }, avatar(p.name),
    el('div', { className: 'who' },
      el('h2', {}, open, mine ? el('span', { className: 'you' }, ' (you)') : null),
      el('p', {}, facts), badges.length ? el('p', { className: 'badges' }, ...badges) : null));
  if (mine || !MEMBERS) {
    const change = el('button', { type: 'button', className: 'change' }, hasPhoto(p.name) ? 'Change photo' : 'Add photo');
    change.setAttribute('aria-label', `${change.textContent}, ${p.name}`);
    change.addEventListener('click', () => openProfile(p.name));
    item.append(change);
  }
  return item;
}
function show() {
  const people = league();
  document.getElementById('week').textContent = `${people.filter((p) => p.scores.some(Boolean)).length} have bowled`;
  list.replaceChildren(el('ul', { className: 'people' }, ...people.map(row)));
  if (!me()) return;
  const leave = el('button', { type: 'button', className: 'plain' }, `Not ${me()}? Switch player`);
  leave.addEventListener('click', signOut);
  list.append(el('p', { className: 'switch' }, leave));
}
if (guard()) show();
document.addEventListener('photochange', show);
document.addEventListener('newplayers', () => { if (me()) show(); });
escapeToClose();
