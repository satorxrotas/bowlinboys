// Writes scores/news.json: what the newest week of scores brought. The Google script reads it every hour and
// posts anything it hasn't seen. Run this after adding a week to scores/games.js:   node tools/make-news.mjs
import fs from 'fs';
const load = (f) => import(new URL(`../scores/${f}?v=${/\?v=(\d+)/.exec(fs.readFileSync(new URL('../scores/honors.js', import.meta.url), 'utf8'))[1]}`, import.meta.url));
const { weeks } = await load('games.js');
const { calendar } = await load('scoring.js');
const { honors, STATS, STREAKS } = await load('honors.js');

export function news(all) {
  const nights = calendar(all, []);
  const w = nights[nights.length - 1];
  const before = honors(nights.slice(0, -1)), after = honors(nights);
  const key = `s${w.season}-${w.week}`.toLowerCase();
  const list = (x) => (x.length > 2 ? `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}` : x.join(' and '));
  const items = [{ id: `scores-${key}`, post: { event: 'scores', text: `Week ${w.week}, Season ${w.season}` } }];
  const extra = [];
  for (const [name, p] of after) {
    const old = before.get(name) ?? { record: {}, turkeys: 0, clubs: 0, titles: [] };
    const stats = STATS.filter((s) => s.level(p[s.id]).reached > s.level(old[s.id] ?? 0).reached).map((s) => s.says(s.level(p[s.id]).reached));
    const streaks = STREAKS.filter((s) => s.id !== 'ice' && s.level(p.now[s.id] ?? 0).reached > s.level(old.now?.[s.id] ?? 0).reached).map((s) => `${p.live.find((l) => l.id === s.id).emoji} ${p.live.find((l) => l.id === s.id).name}`);
    const parts = [stats.length ? `reached ${list(stats)}` : '', streaks.length ? `earned ${list(streaks)}` : ''].filter(Boolean);
    if (parts.length) extra.push({ id: `honor-${key}-${name}`.toLowerCase(), to: name, post: { event: 'honor', who: name, text: parts.join(', and ') }, say: { title: '🏅 Nice one, ' + name, body: `You ${parts.join(', and ')}.` } });
    if (p.turkeys > old.turkeys) {
      extra.push({ id: `turkey-${key}-${name}`.toLowerCase(), to: 'all', post: { event: 'turkey', who: name, n: p.turkeys }, say: { title: `🦃 ${name} unlocked something`, body: 'Open the message board to see it.' } });
    }
    const season = p.titles.find((x) => !old.titles.includes(x));
    if (season) extra.push({ id: `champion-s${season}-${name}`.toLowerCase(), to: 'all', post: { event: 'champion', who: name, n: season }, say: { title: `🏆 ${name} wins Season ${season}!`, body: 'Open the message board to see the new badge. The next week starts a new season.' } });
    if (p.clubs > old.clubs) {
      extra.push({ id: `club-${key}-${name}`.toLowerCase(), to: 'all', post: { event: 'club', who: name, n: p.clubs }, say: { title: old.clubs ? `💯 ${name} bowled another 200` : `💯 ${name} joined the 200 Club`, body: p.clubs > 1 ? `That makes ${p.clubs} games of 200 or more.` : 'Open the message board to see it.' } });
    }
  }
  items[0].to = 'all';
  items[0].say = { title: '🎳 New scores are up', body: `Week ${w.week}, Season ${w.season}. See where you landed.`, count: 1 + extra.length };
  return [...items, ...extra];
}
if (process.argv[1]?.endsWith('make-news.mjs')) {
  const out = news(weeks);
  fs.writeFileSync(new URL('../scores/news.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
  console.log(out.map((x) => `${x.to}: ${x.say.title} / ${x.say.body}`).join('\n'));
}
