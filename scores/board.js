import { MEDALS, shortName } from './scoring.js?v=48';
import { el, escapeToClose } from './ui.js?v=48';
import { stickerIn, stickersFor, STICKERS } from './unlocks.js?v=48';
import { celebrate, crown, firstTime, joinClub } from './turkey.js?v=48';
import { honorsOf } from './honors.js?v=48';
import { avatar, loadPhotos } from './players.js?v=48';
import { badge } from '../badge.js?v=48';
import { api, guard, me } from './session.js?v=48';
import { birthdayLine, firstBirthday } from './birthday.js?v=48';
import { statue } from './champion.js?v=48';
import { hundred } from './gold.js?v=48';
import { bringToLife, launch, refuse } from './sticker.js?v=48';
import { firstHoliday, holidayLine } from './banner.js?v=48';
import { markSeen, unlocked, visible } from './unread.js?v=48';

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
  if (m.event === 'holiday') return holidayLine(m, time);
  if (m.event === 'birthday') return birthdayLine(m, time);
  if (m.event === 'scores') return el('li', { className: 'event' }, el('p', {}, `🎳 New scores are up: ${m.text}`), time);
  if (m.event === 'photo') {
    return el('li', { className: 'event' }, avatar(m.by), el('p', {}, `${m.by} added a profile pic`), time);
  }
  if (m.event === 'sheet') return el('li', { className: 'event' }, avatar(m.by), el('p', {}, `📋 ${m.by} sent in the ${shortName(m.week)} scores`), time);
  if (m.event === 'album') return el('li', { className: 'event' }, avatar(m.by), el('p', {}, `📸 ${m.by} added ${m.n > 1 ? `${m.n} photos` : 'a photo'} to ${shortName(m.week)}`), time);
  if (m.event === 'honor') return el('li', { className: 'event honor' }, avatar(m.who), el('p', {}, `${m.who} ${m.text}`), time);
  if (['turkey', 'club', 'champion'].includes(m.event)) return turkeyLine(m, time);
  const sticker = m.sticker ? STICKERS.find((x) => x.emoji === m.sticker) : stickerIn(m.text) ?? (m.text === '🎳' && m.at < MARKED_SINCE ? STICKERS.find((x) => x.emoji === '🎳') : null);
  const body = sticker
    ? el('p', { className: sticker.gold ? `sticker golden ${{ '💯': 'hundred', '👑': 'winner' }[sticker.emoji] ?? ''}` : 'sticker', role: 'img', ariaLabel: `${sticker.name} sticker` }, face(sticker))
    : el('p', { className: 'text' }, m.text);
  if (sticker) bringToLife(body, m.id);
  return el('li', { className: m.by === me() ? 'mine' : '' }, avatar(m.by),
    el('div', { className: 'said' }, el('div', { className: 'by' }, el('strong', {}, m.by), time), body));
}

// A turkey's moment, or a new golden 💯. Plays the first time it's on screen, and again when tapped.
const turkeyLines = new Map();
function turkeyLine(m, time) {
  if (turkeyLines.has(m.id)) return turkeyLines.get(m.id);
  const club = m.event === 'club', champion = m.event === 'champion';
  const gold = club || champion || m.n % 5 === 0;
  // The pic shows the moment as it was: for a champion, n is the season they won
  const titles = champion ? Math.max(honorsOf(m.who).titles.filter((x) => x <= m.n).length, 1) : 0;
  const pic = avatar(m.who, { turkeys: club || champion ? 0 : m.n, clubs: club ? m.n : 0, titles });
  const says = champion ? `${m.who} has won Season ${m.n}!` : club ? (m.n > 1 ? `${m.who}: 200 Club ×${m.n}` : `${m.who} joined the 200 Club`) : `${m.who} unlocked ${gold ? 'gold' : 'something'}`;
  const play = () => (champion ? crown(pic) : club ? joinClub(pic) : celebrate(pic, m.n));
  const button = el('button', { type: 'button', className: gold ? 'unlocked gold' : 'unlocked' }, pic, champion ? el('span', { className: 'words' }, el('strong', {}, says), el('small', {}, 'Date TBD for the presentation of The Spirit of Ecstasy Trophy!')) : el('strong', {}, says));
  button.addEventListener('click', play);
  const item = el('li', { className: 'event newyear' }, button, time);
  const watch = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    if (m.preview || firstTime(m.who, `post-${champion ? 'title-' : club ? 'club-' : ''}${m.n}`)) setTimeout(play, 700);
  }, { threshold: 0.7 });
  watch.observe(button);
  turkeyLines.set(m.id, item);
  return item;
}

let shown = '';
let newest;
let all = [];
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
  if (!document.hidden) { firstHoliday(messages); firstBirthday(messages); }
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

const TEASES = ['🦃 The rarest badge in the league.', '🦃 Nope. This one has to be earned on the lanes.', '🦃 Keep bowling. You’ll know when it happens.'];
const face = (s) => (shiny(s) === 'gold100' ? hundred() : shiny(s) === 'statue' ? statue() : el('span', { className: s.gold ? 'goldbird' : '' }, s.emoji));
const shiny = (s) => (s.gold ? ({ '💯': 'gold100', '👑': 'statue' }[s.emoji] ?? 'goldbird') : '');
function stickers() {
  const { front, open, shut } = stickersFor(me());
  const tile = (s, kind) => el('button', { type: 'button', className: `tile ${kind}` }, face(s));
  const row = $('stickers');
  const at = row.scrollLeft;
  const mystery = (s) => {
    const b = tile(s, 'locked mystery');
    b.title = 'A rare one';
    b.setAttribute('aria-label', 'Turkey sticker, locked. The rarest badge in the league.');
    let asked = 0;
    b.addEventListener('click', () => { refuse(b); say(TEASES[asked++ % TEASES.length]); });
    return b;
  };
  const ready = (s) => {
    const b = tile(s, '');
    b.title = s.name;
    b.setAttribute('aria-label', `Send ${s.name} sticker`);
    b.addEventListener('click', () => { if (!busy) launch(b, s.emoji, shiny(s)); post(s.medal ? { sticker: s.emoji } : { text: s.text }); });
    return b;
  };
  const locked = (s) => {
    const b = tile(s, s.prize ? 'locked prize' : 'locked');
    b.title = `Unlocks by ${s.how}`;
    b.setAttribute('aria-label', `${s.name} sticker, locked. Unlocks by ${s.how}.`);
    b.addEventListener('click', () => { if (s.prize) refuse(b); say(s.says ?? `${s.emoji} unlocks by ${s.how}.`); });
    return b;
  };
  row.replaceChildren(...front.map((s) => (s.open ? ready(s) : s.rare ? mystery(s) : locked(s))), ...open.map(ready), ...shut.map(locked));
  row.scrollLeft = at;
}
document.addEventListener('newplayers', () => { if (me()) stickers(); }); // score sheets and photos arrive a moment later

if (guard()) {
  $('week').textContent = me() ? `Signed in as ${me()}` : '';
  log.append(el('li', { className: 'empty' }, 'Loading messages…'));
  stickers();
  refresh();
  setInterval(refresh, REFRESH);
  document.addEventListener('visibilitychange', refresh);
  setTimeout(() => draw(all), new Date().setHours(24, 0, 0, 50) - Date.now()); // holiday banners arrive on the stroke of midnight
}
escapeToClose();
