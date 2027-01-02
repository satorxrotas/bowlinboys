// Adds a week of scores to scores/games.js, after checking it.
//
//   node tools/add-week.mjs draft.json          checks the draft and prints every total; changes nothing
//   node tools/add-week.mjs draft.json --add    adds it, refreshes the version tags, and prepares the alerts
//
// draft.json: { "season": 1, "week": "IV", "place": "Bryant Lake Bowl, Minneapolis, MN",
//               "games": [ { "Joe": { "frames": "9/ -/ X 9- 44 8- 81 X 8- 6/7", "paper": 126 }, ... }, ... ] }
// "paper" is the total written on the sheet. Leave it out if it can't be read.
import fs from 'fs';
import { execFileSync } from 'child_process';
const at = (p) => new URL(`../${p}`, import.meta.url);
const version = Number(/\?v=(\d+)/.exec(fs.readFileSync(at('index.html'), 'utf8'))[1]);
const { HOME, canceled, roster, weeks } = await import(at(`scores/games.js?v=${version}`));
const { nextWeek, calendar, scoreLine } = await import(at(`scores/scoring.js?v=${version}`));

const [file, flag] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const stop = [], look = [];
if (!Number.isInteger(d.season) || !/^[IVXLC]+$/.test(d.week)) stop.push('Season must be a number and week a Roman numeral.');
if (weeks.some((w) => w.season === d.season && w.week === d.week)) stop.push(`Week ${d.week}, Season ${d.season} is already on the site.`);
const next = nextWeek(calendar(weeks, canceled));
if (d.season !== next.season || d.week !== next.week) look.push(`The next week would be Week ${next.week}, Season ${next.season}.`);
if (!d.games?.length) stop.push('No games.');
d.games?.forEach((game, g) => {
  console.log(`\nGame ${g + 1}`);
  for (const [name, line] of Object.entries(game)) {
    const frames = line.frames.trim().split(/\s+/);
    if (!roster.includes(name)) look.push(`${name} isn't in the roster list (fine for a new player; check the spelling).`);
    let s;
    try { s = scoreLine(line.frames); } catch (err) { stop.push(`Game ${g + 1}, ${name}: ${err.message}`); continue; }
    if (frames.length > 10) stop.push(`Game ${g + 1}, ${name}: ${frames.length} frames.`);
    frames.slice(0, 9).forEach((f, i) => { if (!/^(X|[1-9-][1-9/-])$/.test(f) && i < frames.length - 1) stop.push(`Game ${g + 1}, ${name}, frame ${i + 1}: "${f}" isn't a finished frame.`); });
    if (!s.complete) look.push(`Game ${g + 1}, ${name}: unfinished (${frames.length} frames). Right?`);
    const match = line.paper === undefined ? 'paper total not read' : line.paper === s.total ? 'matches the paper' : `PAPER SAYS ${line.paper}`;
    if (line.paper !== undefined && line.paper !== s.total) look.push(`Game ${g + 1}, ${name}: frames add up to ${s.total}, the paper says ${line.paper}. Either a frame was misread or the paper was added up wrong.`);
    console.log(`  ${name.padEnd(8)} ${line.frames.padEnd(36)} ${String(s.total).padStart(3)}  ${match}   running: ${s.running.map((r) => r ?? '?').join(' ')}`);
  }
});
if (look.length) console.log(`\nLook at:\n- ${look.join('\n- ')}`);
if (stop.length) { console.log(`\nCan't be added:\n- ${stop.join('\n- ')}`); process.exit(1); }
if (flag !== '--add') { console.log('\nNothing changed. Run again with --add to add it.'); process.exit(0); }

const quote = (t) => `'${String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const [name, ...city] = (d.place ?? '').split(',').map((t) => t.trim());
const place = !name || name === HOME.name ? 'HOME' : `{ name: ${quote(name)}, city: ${quote(city.join(', '))} }`;
const key = (n) => (/^[A-Za-z_]\w*$/.test(n) ? n : quote(n));
const text = `  {\n    season: ${d.season},\n    week: '${d.week}',\n    place: ${place},\n    games: [\n${d.games.map((g) => `      {\n${Object.entries(g).map(([n, l]) => `        ${key(n)}: ${quote(l.frames.trim().split(/\s+/).join(' '))},\n`).join('')}      },\n`).join('')}    ],\n  },\n`;
const games = fs.readFileSync(at('scores/games.js'), 'utf8');
if (!/\n\];\s*$/.test(games)) throw new Error('games.js no longer ends with the list of weeks.');
fs.writeFileSync(at('scores/games.js'), games.replace(/\];\s*$/, `${text}];\n`));
const walk = (dir) => fs.readdirSync(at(dir), { withFileTypes: true }).flatMap((f) => (['.git', 'vendor', 'node_modules'].includes(f.name) ? [] : f.isDirectory() ? walk(`${dir}${f.name}/`) : [`${dir}${f.name}`]));
for (const f of walk('./')) { // phones keep old copies until this number changes
  if (!/\.(html|js|mjs)$/.test(f)) continue;
  const was = fs.readFileSync(at(f), 'utf8'), now = was.replaceAll(`?v=${version}`, `?v=${version + 1}`);
  if (now !== was) fs.writeFileSync(at(f), now);
}
console.log('\nAdded. These go out within about an hour of publishing:');
console.log(execFileSync(process.execPath, [...process.execArgv, new URL('make-news.mjs', import.meta.url).pathname], { encoding: 'utf8' }));
