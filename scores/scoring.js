// Ten-pin scoring from a line of frames.
export function scoreLine(line) {
  const frames = line.trim().split(/\s+/);
  const balls = [];
  const starts = [];
  let strikes = 0;
  let spares = 0;
  frames.forEach((frame, i) => {
    starts.push(balls.length);
    let up = 10; // pins standing
    for (const mark of frame) {
      let pins;
      if (mark === 'X') { pins = 10; strikes++; }
      else if (mark === '/') { pins = up; spares++; }
      else if (mark === '-') pins = 0;
      else if (/[1-9]/.test(mark)) pins = +mark;
      else throw new Error(`Unknown mark "${mark}" in frame ${i + 1} of "${line}"`);
      if (pins > up) throw new Error(`Too many pins in frame ${i + 1} of "${line}"`);
      up -= pins;
      if (up === 0) up = 10; // 10th frame: pins are set again
      balls.push(pins);
    }
  });
  let total = 0;
  const running = frames.map((frame, i) => {
    const s = starts[i];
    const count = i === 9 ? 3 : frame === 'X' || frame.endsWith('/') ? 3 : 2;
    const own = balls.slice(s, s + count);
    // A strike or spare can't be scored until its bonus balls are thrown
    if (total === null || (i < 9 && own.length < count)) return (total = null);
    return (total += own.reduce((a, b) => a + b, 0));
  });
  const tenth = frames[9] ?? '';
  const complete = frames.length === 10 && tenth.length === (/[X/]/.test(tenth) ? 3 : 2);
  const known = running.filter((r) => r !== null);
  return { frames, running, total: known[known.length - 1] ?? 0, complete, strikes, spares,
    pins: balls.reduce((a, b) => a + b, 0) }; // pins actually knocked down, without bonuses
}

// Address of a week, e.g. s1-week-iii
// Every week in order, with the canceled ones marked
const number = (roman) => [...roman].reduce((n, c, i, all) => {
  const v = { I: 1, V: 5, X: 10, L: 50 };
  return n + (v[c] < v[all[i + 1]] ? -v[c] : v[c]);
}, 0);
export const calendar = (weeks, canceled) => [
  ...weeks,
  ...canceled.filter((x) => !weeks.some((w) => w.season === x.season && w.week === x.week)).map((x) => ({ ...x, canceled: true })),
].sort((a, b) => a.season - b.season || number(a.week) - number(b.week));
const ROMAN = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const roman = (n) => { let text = ''; for (const [v, r] of ROMAN) while (n >= v) { text += r; n -= v; } return text; };
// A season is over at the end of the night its 24th game is bowled. The next week starts a new one.
export const SEASON_GAMES = 24;
export const gamesIn = (weeks, season) => weeks.filter((w) => w.season === season).reduce((n, w) => n + (w.games?.length ?? 0), 0);
// The week after the last one on the list
export const nextWeek = (list) => { const last = list[list.length - 1]; if (last && gamesIn(list, last.season) >= SEASON_GAMES) return { season: last.season + 1, week: 'I' }; return last ? { season: last.season, week: roman(number(last.week) + 1) } : { season: 1, week: 'I' }; };
// How a week is written in uploads, e.g. s1-iii
export const weekKey = (w) => `s${w.season}-${w.week.toLowerCase()}`;
export const weekName = (w) => `Week ${w.week}, Season ${w.season}`;
export const shortName = (key) => `Week ${key.split('-')[1].toUpperCase()}`;
export const slug = (w) => `s${w.season}-week-${w.week.toLowerCase()}`;

export function standings(games, roster = []) {
  const players = new Map();
  const fresh = (name) => ({ name, scores: [], strikes: 0, spares: 0, pins: 0, series: 0, played: 0, high: 0 });
  games.forEach((game, g) => {
    for (const [name, line] of Object.entries(game)) {
      const s = scoreLine(line);
      const p = players.get(name) ?? fresh(name);
      p.scores[g] = s;
      p.strikes += s.strikes;
      p.spares += s.spares;
      p.pins += s.pins;
      if (s.complete) { p.series += s.total; p.played++; p.high = Math.max(p.high, s.total); }
      players.set(name, p);
    }
  });
  for (const name of roster) if (!players.has(name)) players.set(name, fresh(name));
  return [...players.values()].sort((a, b) => b.series - a.series);
}

// Games won, strikes, spares and pins per player over any set of weeks.
// The top finished score wins a game; if it is shared, everyone who bowled it gets the win.
export function tally(weeks, roster = []) {
  const players = new Map();
  const get = (name) => {
    if (!players.has(name)) players.set(name, { name, wins: 0, strikes: 0, spares: 0, pins: 0 });
    return players.get(name);
  };
  for (const game of weeks.flatMap((w) => w.games)) {
    const rows = Object.entries(game).map(([name, line]) => ({ name, ...scoreLine(line) }));
    const best = Math.max(...rows.filter((r) => r.complete).map((r) => r.total));
    for (const r of rows) {
      const p = get(r.name);
      p.strikes += r.strikes;
      p.spares += r.spares;
      p.pins += r.pins;
      if (r.complete && r.total === best) p.wins++;
    }
  }
  roster.forEach(get);
  return [...players.values()];
}

// The order of the leaderboard: most games won, then strikes, spares and pins
export const RANK = ['wins', 'strikes', 'spares', 'pins'];
export const ranked = (list, order = RANK) => [...list].sort((a, b) => order.reduce((d, k) => d || b[k] - a[k], 0) || a.name.localeCompare(b.name));
// Who finished top of each completed season. A dead heat on everything shares the title.
export function champions(weeks) {
  const won = new Map();
  for (const season of new Set(weeks.map((w) => w.season))) {
    if (gamesIn(weeks, season) < SEASON_GAMES) continue;
    const order = ranked(tally(weeks.filter((w) => w.season === season)));
    for (const p of order) if (RANK.every((k) => p[k] === order[0][k])) won.set(p.name, [...(won.get(p.name) ?? []), season]);
  }
  return won;
}

// How many times each player finished 1st, 2nd and 3rd. Shared scores share the place.
export function medals(weeks) {
  const players = new Map();
  for (const game of weeks.flatMap((w) => w.games)) {
    const done = Object.entries(game).map(([name, line]) => ({ name, ...scoreLine(line) })).filter((r) => r.complete);
    for (const r of done) {
      const place = done.filter((o) => o.total > r.total).length; // 0 = won
      const m = players.get(r.name) ?? [0, 0, 0];
      if (place < 3) m[place]++;
      players.set(r.name, m);
    }
  }
  return players;
}
export const MEDALS = [
  { emoji: '🏆', name: 'Trophy', how: 'winning a game' },
  { emoji: '🥈', name: 'Silver medal', how: 'finishing 2nd in a game' },
  { emoji: '🥉', name: 'Bronze medal', how: 'finishing 3rd in a game' },
];
