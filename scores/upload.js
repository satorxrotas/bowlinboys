// Upload scores: a player sends in photos of the paper sheet, and says which week it was.
// The Google script keeps them in Drive, where they are read and added to games.js.
import { HOME, canceled, weeks } from './games.js?v=36';
import { calendar, nextWeek, weekKey, weekName } from './scoring.js?v=36';
import { el, escapeToClose } from './ui.js?v=36';
import { loadPhotos } from './players.js?v=36';
import { open, shrink } from './pictures.js?v=36';
import { api, guard, me } from './session.js?v=36';

const MAX = 8;
const main = document.getElementById('upload');
let chosen = []; // { file, picture }

function form(sent) {
  const next = nextWeek(calendar(weeks, canceled));
  const after = nextWeek([next]);
  const option = (w, note = '') => el('option', { value: weekKey(w) }, weekName(w) + note);
  const week = el('select', { id: 'for-week' },
    el('optgroup', { label: 'Next up' }, option(next), option(after), option({ season: next.season + 1, week: 'I' })),
    el('optgroup', { label: 'Already added (for corrections)' }, ...[...weeks].reverse().map((w) => option(w))));
  const place = el('input', { id: 'for-place', maxLength: 80, autocomplete: 'off', value: `${HOME.name}, ${HOME.city}` });
  const file = el('input', { type: 'file', accept: 'image/*', multiple: true, className: 'sr', id: 'sheet-file', tabIndex: -1 });
  const pick = el('button', { type: 'button', className: 'drop' });
  const strip = el('div', { className: 'strip' });
  const send = el('button', { className: 'go', disabled: true }, 'Send scores');
  const status = el('p', { className: 'status' });
  status.setAttribute('role', 'status');
  const already = el('p', { className: 'already' });
  const tell = () => {
    const last = sent.filter((s) => s.week === week.value).pop();
    already.textContent = last ? `${last.by === me() ? 'You' : last.by} already sent this one in. You can still add more.` : '';
  };
  function draw() {
    pick.replaceChildren(el('span', { className: 'icon' }, '📋'), el('span', {}, chosen.length ? 'Add another photo' : 'Choose photos of the score sheet'));
    pick.classList.toggle('small', !!chosen.length);
    strip.replaceChildren(...chosen.map((c, i) => {
      const remove = el('button', { type: 'button', className: 'drop-one' }, '×');
      remove.setAttribute('aria-label', `Remove photo ${i + 1}`);
      remove.addEventListener('click', () => { chosen.splice(i, 1); draw(); });
      return el('figure', {}, el('img', { src: c.preview, alt: `Photo ${i + 1}` }), remove);
    }));
    send.disabled = !chosen.length;
  }
  pick.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const files = [...file.files];
    file.value = '';
    status.textContent = files.length ? 'Opening…' : '';
    try {
      for (const f of files) {
        if (chosen.length >= MAX) throw new Error(`That's ${MAX} photos, the most you can send at once.`);
        const picture = await open(f);
        chosen.push({ picture, preview: `data:image/jpeg;base64,${shrink(picture, 360, 0.7)}` });
      }
      status.textContent = '';
    } catch (err) { status.textContent = err.message; }
    draw();
  });
  week.addEventListener('change', tell);
  const box = el('form', { className: 'upload' },
    el('label', { htmlFor: 'for-week' }, 'Which week?'), week, already,
    el('label', { htmlFor: 'for-place' }, 'Where did you bowl?'), place,
    file, pick, strip, send, status);
  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!chosen.length || send.dataset.busy) return;
    send.dataset.busy = '1';
    for (const c of box.elements) c.disabled = true;
    try {
      while (chosen.length) {
        const of = Number(box.dataset.of ?? chosen.length);
        box.dataset.of = of; // kept if sending is interrupted, so a second try carries on where it stopped
        const part = of - chosen.length + 1;
        status.textContent = of > 1 ? `Sending ${part} of ${of}…` : 'Sending…';
        await api('sheet', { week: week.value, place: place.value, part, of, image: shrink(chosen[0].picture, 2200, 0.85) });
        chosen.shift();
      }
      done(week.selectedOptions[0].textContent);
    } catch (err) {
      for (const c of box.elements) c.disabled = false;
      delete send.dataset.busy;
      draw();
      status.textContent = err.message;
    }
  });
  main.replaceChildren(box);
  draw();
  tell();
}
function done(week) {
  loadPhotos(); // brings back the new badge count
  const again = el('button', { type: 'button', className: 'plain' }, 'Send another');
  again.addEventListener('click', start);
  main.replaceChildren(el('div', { className: 'sent' }, el('span', { className: 'icon', ariaHidden: 'true' }, '📋'), el('h2', {}, 'Got it. Thanks!'),
    el('p', {}, `The ${week} sheet is in. Scores show up once they've been read and added, and you've earned a badge for it.`), again));
}
async function start() {
  chosen = [];
  main.replaceChildren(el('p', { className: 'sent' }, 'One moment…'));
  try {
    form((await api('sheets')).sheets);
  } catch (err) {
    main.replaceChildren(el('p', { className: 'sent' }, /went wrong/.test(err.message) ? "Uploads aren't switched on yet. Try again soon." : err.message));
  }
}
if (guard()) {
  document.getElementById('week').textContent = 'Send in a photo of the score sheet';
  start();
}
escapeToClose();
