import { MEDALS, shortName } from './scoring.js?v=34';
import { el, escapeToClose } from './ui.js?v=34';
import { STREAK_EMOJI, honorsOf } from './honors.js?v=34';
import { celebrate, firstTime } from './turkey.js?v=34';
import { avatar, loadPhotos } from './players.js?v=34';
import { badge } from '../badge.js?v=34';
import { api, guard, me } from './session.js?v=34';
import { birthdayLine, firstBirthday } from './birthday.js?v=34';
import { bringToLife, launch } from './sticker.js?v=34';
import { firstShow, newYearLine } from './newyear.js?v=34';
import { NEW_YEAR, markSeen, unlocked, visible } from './unread.js?v=34';

// Stickers everyone has. Sent as a message holding just the emoji, so the Google script needs no change.
// An invisible mark on the end tells it apart from the same emoji typed into a message.
const FREE = [{ emoji: '🎳', name: 'Bowling' }];
// Streak stickers work the same way, and only show up as buttons while the sender's streak is on.
const MARK = '\u200b';
const MARKED_SINCE = 1798808525000; // before this, every lone 🎳 counts as a sticker
const REFRESH = 8000; // how often to look for new messages while the board is open
const $ = (id) => document.getElementById(id);
const log = $('messages');
const input = $('text');

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const day = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const say = (text = '') => { $('note').textContent = text; };

function line(m) {
  const at = new Date(m.at);
  const time = el('time', { dateTime: at.toISOString() }, clock.format(at));
  if (m.event === 'newyear') return newYearLine(time);
  if (m.event === 'birthday') return birthdayLine(m, time);
  if (m.event === 'scores') return el('li', { className: 'event' }, el('p', {}, `🎳 New scores are up: ${m.text}`), time);
  if (m.event === 'photo') {
    return el('li', { className: 'event' }, avatar(m.by), el('p', {}, `${m.by} added a profile pic`), time);
  }
  if (m.event === 'sheet') return el('li', { className: 'event' }, avatar(m.by), el('p', {}, `📋 ${m.by} sent in the ${shortName(m.week)} scores`), time);
  if (m.event === 'album') return el('li', { className: 'event' }, avatar(m.by), el('p', {}, `📸 ${m.by} added ${m.n > 1 ? `${m.n} photos` : 'a photo'} to ${shortName(m.week)}`), time);
  if (m.event === 'honor') return el('li', { className: 'event honor' }, avatar(m.who), el('p', {}, `${m.who} ${m.text}`), time);
  if (m.event === 'turkey') return turkeyLine(m, time);
  const free = [...FREE, ...STREAK_EMOJI].find((x) => m.text === x.emoji + MARK || (m.text === '🎳' && x.emoji === '🎳' && m.at < MARKED_SINCE));
  const sticker = m.sticker ?? free?.emoji;
  const name = (free ?? MEDALS.find((x) => x.emoji === sticker))?.name;
  const body = sticker
    ? el('p', { className: 'sticker', role: 'img', ariaLabel: `${name} sticker` }, el('span', {}, sticker))
    : el('p', { className: 'text' }, m.text);
  if (sticker) bringToLife(body, m.id);
  return el('li', { className: m.by === me() ? 'mine' : '' }, avatar(m.by),
    el('div', { className: 'said' }, el('div', { className: 'by' }, el('strong', {}, m.by), time), body));
}

// The secret badge's moment. Plays the first time it's on screen, and again when tapped.
const turkeyLines = new Map();
function turkeyLine(m, time) {
  if (turkeyLines.has(m.id)) return turkeyLines.get(m.id);
  const gold = m.n % 5 === 0;
  const pic = avatar(m.who, m.n);
  const button = el('button', { type: 'button', className: gold ? 'unlocked gold' : 'unlocked' }, pic, el('strong', {}, `${m.who} unlocked ${gold ? 'gold' : 'something'}`));
  button.addEventListener('click', () => celebrate(pic, m.n));
  const item = el('li', { className: 'event newyear' }, button, time);
  const watch = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    if (m.preview || firstTime(m.who, `post-${m.n}`)) setTimeout(() => celebrate(pic, m.n), 700);
  }, { threshold: 0.7 });
  watch.observe(button);
  turkeyLines.set(m.id, item);
  return item;
}

let shown = '';
let newest;
let all = [];
let greeted = false;
function draw(latest) {
  all = latest;
  const messages = visible(latest);
  if (!document.hidden) markSeen(latest);
  const key = messages.map((m) => m.id + (m.n ?? '')).join();
  if (key === shown && log.children.length) return;
  if (!document.hidden) badge(0);
  const atEnd = !shown || log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  // Someone changed their photo while the board was open
  const news = messages.filter((m) => m.event === 'photo').pop()?.id;
  if (shown && news !== newest) loadPhotos();
  newest = news;
  shown = key;
  let last = '';
  const items = [];
  for (const m of messages) {
    const today = day.format(new Date(m.at));
    if (today !== last) items.push(el('li', { className: 'day' }, today));
    last = today;
    items.push(line(m));
  }
  log.replaceChildren(...(items.length ? items : [el('li', { className: 'empty' }, 'No messages yet. Say something first.')]));
  if (atEnd) log.scrollTop = log.scrollHeight;
  if (!greeted && !document.hidden && messages.includes(NEW_YEAR)) { greeted = true; firstShow(); }
  if (!document.hidden) firstBirthday(messages);
}

let busy = 0;
let round = 0;
async function refresh() {
  if (busy || document.hidden) return;
  const mine = ++round;
  try {
    const { messages } = await api('board');
    if (busy || mine !== round) return; // something was posted meanwhile; the next look will have it
    draw(messages);
    if ($('note').dataset.offline) { delete $('note').dataset.offline; say(); }
  } catch (err) {
    if (!all.length) log.replaceChildren();
    $('note').dataset.offline = '1';
    say(err.message);
  }
}

async function post(what) {
  if (busy) return false;
  busy++;
  $('send').disabled = true;
  say('Sending…');
  try {
    const { message } = await api('post', what);
    shown = shown || ' ';
    draw([...all, message]);
    log.scrollTop = log.scrollHeight;
    say();
    return true;
  } catch (err) {
    say(err.message);
    return false;
  } finally {
    busy--;
    $('send').disabled = false;
  }
}

$('compose').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return input.focus();
  // The medals are earned, so typing one from the emoji keyboard doesn't get around that
  const locked = MEDALS.find((m, i) => text.includes(m.emoji) && !unlocked(me(), i));
  if (locked) return say(`${locked.emoji} unlocks by ${locked.how}.`);
  if (await post({ text })) input.value = '';
  input.focus();
});

function stickers() {
  const streaks = honorsOf(me()).live.map((s) => ({ emoji: s.emoji, name: s.name }));
  const free = [...FREE, ...streaks].map((s) => {
    const b = el('button', { type: 'button', className: 'tile', title: `Send ${s.emoji}` }, s.emoji);
    b.setAttribute('aria-label', `Send ${s.name} sticker`);
    b.addEventListener('click', () => { if (!busy) launch(b, s.emoji); post({ text: s.emoji + MARK }); });
    return b;
  });
  const [bowling, ...mine] = free;
  $('stickers').replaceChildren(bowling, ...MEDALS.map((m, i) => {
    const open = unlocked(me(), i);
    const b = el('button', { type: 'button', className: open ? 'tile' : 'tile locked' }, m.emoji);
    b.setAttribute('aria-label', open ? `Send ${m.name} sticker` : `${m.name} sticker, locked. Unlocks by ${m.how}.`);
    b.title = open ? `Send ${m.emoji}` : `Unlocks by ${m.how}`;
    b.addEventListener('click', () => {
      if (!open) return say(`${m.emoji} unlocks by ${m.how}.`);
      if (!busy) launch(b, m.emoji);
      return post({ sticker: m.emoji });
    });
    return b;
  }), ...mine);
}

if (guard()) {
  $('week').textContent = me() ? `Signed in as ${me()}` : '';
  log.append(el('li', { className: 'empty' }, 'Loading messages…'));
  stickers();
  refresh();
  setInterval(refresh, REFRESH);
  document.addEventListener('visibilitychange', refresh);
  const wait = NEW_YEAR.at - Date.now();
  if (wait > 0 && wait < 864e5) setTimeout(() => draw(all), wait + 50); // on the stroke of midnight
}
escapeToClose();
