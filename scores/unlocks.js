// Which message board stickers a player has earned. Once earned, a sticker is theirs for good.
// Ice Cold is private, so it never gets one.
// The turkey sits first for everyone, locked, as a teaser: it never says how it's earned. The gold one isn't even hinted at.
import { STREAKS, TITLES, honorsOf } from './honors.js?v=46';
import { MEDALS } from './scoring.js?v=46';
import { photosBy, sheetsBy } from './uploads.js?v=46';
import { unlocked } from './unread.js?v=46';

const HOW = {
  fire: 'winning 2 games in a row', iron: 'bowling the first 4 weeks of a season without a miss', century: 'bowling 100 or more 2 games in a row',
  clean: 'making 4 strikes or spares in a row', heating: 'beating your last score 3 games in a row',
};
const streak = (id) => STREAKS.find((s) => s.id === id);
const record = (name, id) => honorsOf(name).record[id] ?? 0;
const MARK = '\u200b'; // an invisible mark tells a sticker apart from the same emoji typed into a message

// The medals go to the Google script as stickers; the rest as a marked message, so the script needs no change
export const STICKERS = [
  { emoji: '🦃', name: 'Turkey', rare: true, has: (name) => honorsOf(name).turkeys > 0 },
  { emoji: '🦃', name: 'Gold turkey', secret: true, gold: true, has: (name) => honorsOf(name).turkeys >= 5 },
  { emoji: '💯', name: '200 Club', prize: true, gold: true, how: 'bowling a 200 game', says: '200 Club must be earned on the lanes!\nScore 200+ to unlock', has: (name) => honorsOf(name).clubs > 0 },
  { emoji: '👑', name: 'Season champion', prize: true, gold: true, how: 'winning a season', says: 'The Spirit of Ecstasy Trophy Badge is unlocked to the winner of a season', has: (name) => honorsOf(name).titles.length > 0 },
  { emoji: '🎳', name: 'Bowling', has: () => true },
  ...MEDALS.map((m, i) => ({ ...m, medal: true, has: (name) => unlocked(name, i) })),
  { emoji: '⭐', name: 'Star', how: 'bowling a 100 game', has: (name) => honorsOf(name).best >= 100 },
  ...Object.keys(HOW).map((id) => ({ emoji: streak(id).emoji, name: streak(id).name, how: HOW[id], has: (name) => streak(id).level(record(name, id)).reached > 0 })),
  ...[...TITLES].reverse().map(([from, name, emoji]) => ({ emoji, name, title: true, how: `bowling ${from || 3} weeks in a row`, has: (who) => record(who, 'weeks') >= (from || 3) })),
  { emoji: '📋', name: 'Score sheet', how: 'sending in a score sheet', has: (name) => sheetsBy(name) > 0 },
  { emoji: '📸', name: 'Camera', how: 'adding a photo to a week', has: (name) => photosBy(name) > 0 },
].map((s) => ({ ...s, text: s.emoji + MARK + (s.gold ? MARK : '') }));

// The turkey, the golden 💯 and the season champion always lead, earned or not. Then the earned ones, then what's left to go for. Only the next attendance title is shown.
export function stickersFor(name) {
  const front = STICKERS.filter((s) => (s.rare || s.prize || s.secret) && (!s.secret || s.has(name))).map((s) => ({ ...s, open: s.has(name) }));
  const rest = STICKERS.filter((s) => !s.rare && !s.prize && !s.secret);
  const open = rest.filter((s) => s.has(name)), shut = rest.filter((s) => !s.has(name));
  const title = shut.find((s) => s.title);
  return { front, open, shut: shut.filter((s) => !s.title || s === title) };
}
// The sticker a message holds, if it is one. Ice Cold was briefly a sticker, so old ones still show.
const OLD = { emoji: '🧊', name: 'Ice', text: `🧊${MARK}` };
export const stickerIn = (text) => [...STICKERS, OLD].find((s) => s.text === text);
