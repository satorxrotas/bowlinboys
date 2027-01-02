// Holidays the site celebrates: a banner on the message board at midnight, and a show behind the chrome figure
// that runs all day, midnight to midnight, by each phone's own clock. They come back every year unless a year is set.
// To see one early, on the front page or the board: ?preview=july4 or ?preview=halloween or ?preview=newyear
const SINCE = 2027;
const LIST = [
  { key: 'newyear', month: 1, day: 1, year: 2027, text: 'Happy New Year!', show: 'fireworks' },
  { key: 'july4', month: 7, day: 4, text: 'Happy Independence Day!', show: 'fireworks' },
  { key: 'halloween', month: 10, day: 31, text: 'Happy Halloween!', show: 'spooky' },
];
const PREVIEW = new URLSearchParams(location.search).get('preview');
const ID = { newyear: 'new-year' };
const on = (h, year) => {
  const at = new Date(year, h.month - 1, h.day).getTime();
  return { ...h, id: `${ID[h.key] ?? h.key}-${year}`, at, until: new Date(year, h.month - 1, h.day + 1).getTime() };
};
const sample = LIST.filter((h) => h.key === PREVIEW).map((h) => ({ ...on(h, SINCE), id: `${h.key}-preview`, at: Date.now(), until: Infinity, preview: true }));
function dates() {
  const now = new Date().getFullYear(), all = [];
  for (let y = SINCE; y <= now; y++) for (const h of LIST) if (!h.year || h.year === y) all.push(on(h, y));
  return all;
}

// The one being celebrated right now, if any
export const today = () => sample[0] ?? dates().find((h) => Date.now() >= h.at && Date.now() < h.until);
// Every banner so far, as board messages
export const banners = () => [...dates(), ...sample].filter((h) => h.at <= Date.now()).map((h) => ({ ...h, event: 'holiday', by: '' }));
// The right show for a canvas. Loaded only when it's needed.
export async function play(canvas, show, size) {
  if (show === 'spooky') return (await import('./spooky.js?v=49')).spooky(canvas, size);
  const { fireworks } = await import('./fireworks.js?v=49');
  return fireworks(canvas, { sky: { every: 620, sparks: 90 }, card: { every: 620, sparks: 60 }, full: { every: 360, sparks: 110 } }[size]);
}
