// Streaks, milestones and a secret, all worked out from the score sheets in games.js.
// Levels follow a pattern that never ends, so there is always a next one.
import { canceled, weeks } from './games.js?v=51';
import { calendar, champions, scoreLine } from './scoring.js?v=51';

// A few hand-picked levels, then the same step forever
const ladder = (first, step, top = Infinity) => (value) => {
  let reached = 0;
  for (let i = 0, at = first[0]; ; i++) {
    at = i < first.length ? first[i] : at + step;
    if (at > top) return { reached, next: null };
    if (value < at) return { reached, next: at };
    reached = at;
  }
};
const num = (n) => n.toLocaleString('en');

export const STATS = [
  { id: 'pins', emoji: '🎳', name: 'Pins', level: ladder([100, 500, 1000, 2500, 5000], 2500), says: (n) => `${num(n)} pins` },
  { id: 'strikes', emoji: '❌', name: 'Strikes', level: ladder([10, 20, 30, 40, 50, 75, 100], 50), says: (n) => `${num(n)} strikes` },
  { id: 'spares', emoji: '✂️', name: 'Spares', level: ladder([10, 20, 30, 40, 50, 75, 100], 50), says: (n) => `${num(n)} spares` },
  { id: 'best', emoji: '⭐', name: 'Best game', level: ladder([100], 25, 300), says: (n) => (n === 300 ? 'a perfect 300 game' : `a ${n} game`) },
];

const every = (step) => ladder([2, 3], step);
export const TITLES = [[100, 'Immortal', '♾️'], [50, 'Veteran', '🎖️'], [30, 'Landmark', '🗿'], [20, 'Anchor', '⚓'], [10, 'Pillar', '🏛️'], [5, 'Lock', '🔒'], [0, 'Regular', '📌']];
// The last but one, weeks, isn't a streak: it's every week someone has ever bowled, so a missed week costs nothing.
// In the order they win the spot on a profile pic. Only one shows there at a time.
export const STREAKS = [
  { id: 'fire', emoji: '🔥', name: 'On Fire', level: every(1), says: (n) => `won ${n} games in a row` },
  { id: 'iron', emoji: '🪨', name: 'Iron Man', level: ladder([4, 6, 8, 10], 2), says: (n) => `bowled all ${n} weeks of the season` },
  { id: 'century', emoji: '💯', name: 'Century Club', level: ladder([2, 3, 5], 5), says: (n) => `bowled 100 or more ${n} games in a row` },
  { id: 'clean', emoji: '🧹', name: 'Clean Up', level: ladder([4], 1), says: (n) => `made ${n} strikes or spares in a row` },
  { id: 'heating', emoji: '📈', name: 'Heating Up', level: ladder([3], 1), says: (n) => `beat the last score ${n} games in a row` },
  { id: 'weeks', emoji: '📌', name: 'Regular', level: ladder([3, 5, 10, 20, 30, 50, 100], 50), says: (n) => `bowled ${n} weeks in all`, title: (n) => TITLES.find(([from]) => n >= from) },
  { id: 'ice', emoji: '🧊', name: 'Ice Cold', level: ladder([8], 1, 10), says: (n) => `left ${n} open frames in one game` },
];
const dress = (s, n) => { const t = s.title?.(s.level(n).reached); return { id: s.id, n, name: t ? t[1] : s.name, emoji: t ? t[2] : s.emoji, ...s.level(n), says: s.says(n) }; };

// Every strike ball and every finished frame of one game, in order
function longest(list) { let best = 0, now = 0; for (const hit of list) { now = hit ? now + 1 : 0; best = Math.max(best, now); } return best; }
function turkeysIn(frames) { // three strikes in a row; six in a row is two
  let run = 0, found = 0;
  for (const ball of frames.flatMap((f, i) => (i < 9 ? [f] : [...f]))) {
    run = ball === 'X' ? run + 1 : 0;
    if (run && run % 3 === 0) found++;
  }
  return found;
}
const marked = (f) => /[X/]/.test(f);

export function honors(some = weeks) {
  const nights = calendar(some, canceled).filter((w) => !w.canceled);
  const all = new Map();
  const get = (name) => {
    if (!all.has(name)) all.set(name, { pins: 0, strikes: 0, spares: 0, best: 0, turkeys: 0, clubs: 0, now: {}, record: {} });
    return all.get(name);
  };
  const set = (p, id, n) => { p.now[id] = n; p.record[id] = Math.max(p.record[id] ?? 0, n); };
  nights.forEach((w, at) => {
    const here = new Set(w.games.flatMap((g) => Object.keys(g)));
    for (const name of here) {
      const p = get(name);
      set(p, 'clean', 0); set(p, 'ice', 0); // these two last until the next week someone bowls
      set(p, 'weeks', (p.now.weeks ?? 0) + 1); // a running total, never reset
      if (p.season !== w.season) { p.season = w.season; p.inSeason = 0; }
      p.inSeason++;
    }
    const held = nights.slice(0, at + 1).filter((x) => x.season === w.season).length;
    for (const [name, p] of all) {
      set(p, 'iron', p.season === w.season && p.inSeason === held ? held : 0);
    }
    for (const game of w.games) {
      const rows = Object.entries(game).map(([name, line]) => ({ name, ...scoreLine(line) }));
      const top = Math.max(0, ...rows.filter((r) => r.complete).map((r) => r.total));
      for (const r of rows) {
        const p = get(r.name);
        p.pins += r.pins; p.strikes += r.strikes; p.spares += r.spares;
        p.turkeys += turkeysIn(r.frames);
        set(p, 'clean', Math.max(p.now.clean, longest(r.frames.map(marked))));
        if (!r.complete) continue; // an unfinished game neither helps nor breaks a score streak
        p.best = Math.max(p.best, r.total);
        if (r.total >= 200) p.clubs++; // the 200 Club, one golden 💯 for every game
        set(p, 'ice', Math.max(p.now.ice, r.frames.filter((f) => !marked(f)).length));
        set(p, 'century', r.total >= 100 ? (p.now.century ?? 0) + 1 : 0);
        set(p, 'fire', r.total === top ? (p.now.fire ?? 0) + 1 : 0);
        set(p, 'heating', p.last !== undefined && r.total > p.last ? (p.now.heating ?? 0) + 1 : 0);
        p.last = r.total;
      }
    }
  });
  const titles = champions(nights);
  for (const [name, p] of all) {
    p.titles = titles.get(name) ?? []; // the seasons they won
    // Ice Cold is nobody else's business: it stays out of the lists and only shows on your own profile
    const earned = (from) => STREAKS.filter((s) => s.id !== 'ice' && s.level(from[s.id] ?? 0).reached).map((s) => dress(s, from[s.id]));
    p.live = earned(p.now);
    const ice = STREAKS.find((s) => s.id === 'ice');
    p.cold = ice.level(p.record.ice ?? 0).reached ? dress(ice, p.record.ice) : null;
    p.past = earned(p.record).filter((r) => !p.live.some((l) => l.id === r.id && l.n === r.n));
  }
  return all;
}

const today = honors();
export const honorsOf = (name) => today.get(name) ?? { pins: 0, strikes: 0, spares: 0, best: 0, turkeys: 0, clubs: 0, titles: [], now: {}, record: {}, live: [], past: [], cold: null };
