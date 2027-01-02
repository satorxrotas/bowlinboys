// Which board messages this player hasn't seen yet. Shared by the board and the home page bubble.
import { weeks } from './games.js?v=45';
import { MEDALS, medals } from './scoring.js?v=45';
import { banners } from './holidays.js?v=45';
import { me } from './session.js?v=45';

const earned = medals(weeks);
export const unlocked = (name, i) => !!earned.get(name)?.[i];

// Matt's photo went up before the board opened, so his line is added here
const EARLIER = [{ id: 'matt-photo', at: 1798703393000, by: 'Matt', event: 'photo' }];

// A birthday banner to look at before the day: board/?preview=birthday&who=Coop
const ask = new URLSearchParams(location.search);
const SAMPLE = ask.get('preview') === 'birthday' ? [{ id: 'birthday-preview', at: Date.now(), by: '', event: 'birthday', who: (ask.get('who') || 'Coop').slice(0, 30), preview: true }]
  // The secret badge: board/?preview=turkey&n=3, or n=5 for gold
  // and the 200 Club: board/?preview=club&n=1, and a season won: board/?preview=champion&n=1
  : ['turkey', 'club', 'champion'].includes(ask.get('preview')) ? [{ id: 'turkey-preview', at: Date.now(), by: '', event: ask.get('preview'), who: (ask.get('who') || 'Coop').slice(0, 30), n: Math.min(Math.max(parseInt(ask.get('n'), 10) || 1, 1), 24), preview: true }] : [];

// Everything the board shows, oldest first. A sticker only counts if its sender has earned it.
export function visible(messages) {
  const full = messages.length >= 200; // the oldest ones have dropped off
  const own = [...EARLIER, ...banners(), ...SAMPLE].filter((m) => m.at <= Date.now() && (!full || m.at > messages[0].at));
  const all = [...own, ...messages].sort((a, b) => a.at - b.at);
  return all.filter((m) => !m.sticker || unlocked(m.by, MEDALS.findIndex((x) => x.emoji === m.sticker)));
}

const key = () => `bowlinboys-seen-${me()}`;
let memory = 0; // used when the browser blocks storage
function seen() {
  try { return Number(localStorage.getItem(key())) || memory; } catch { return memory; }
}
export function markSeen(messages) {
  const newest = visible(messages).pop()?.at ?? 0;
  if (newest <= seen()) return;
  memory = newest;
  try { localStorage.setItem(key(), String(newest)); } catch {}
}
export const unread = (messages) => visible(messages).filter((m) => m.at > seen() && m.by !== me()).length;
