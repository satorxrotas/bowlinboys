// Photos from a week of bowling. Anyone signed in can add them; whoever added one can remove it.
import { slideOpen, slideClose } from '../slide.js?v=45';
import { weekKey } from './scoring.js?v=45';
import { el } from './ui.js?v=45';
import { avatar, loadPhotos } from './players.js?v=45';
import { open, shrink, square } from './pictures.js?v=45';
import { api, me } from './session.js?v=45';

const CAPTAIN = 'Matt'; // can remove any photo, as in google/Code.gs
const day = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' });
const src = (data) => `data:image/jpeg;base64,${data}`;
const known = new Map(); // week -> photos, so switching tabs is instant
const full = new Map(); // photo id -> full-size picture

export function album(w, ready) {
  const week = weekKey(w);
  const grid = el('ul', { className: 'grid' });
  const status = el('p', { className: 'note' });
  status.setAttribute('role', 'status');
  const file = el('input', { type: 'file', accept: 'image/*', multiple: true, className: 'sr', tabIndex: -1 });
  const add = el('button', { type: 'button', className: 'change' }, '📸 Add photos');
  const section = el('section', { className: 'album', hidden: true }, el('div', { className: 'top' }, el('h2', {}, 'Photos'), add, file), status, grid);
  const draw = () => {
    const photos = known.get(week) ?? [];
    section.hidden = false;
    ready();
    grid.replaceChildren(...photos.map((p, i) => {
      const b = el('button', { type: 'button' }, el('img', { src: src(p.thumb), alt: `Photo by ${p.by}`, loading: 'lazy' }));
      b.addEventListener('click', () => view(week, i, draw));
      return el('li', {}, b);
    }));
    if (!photos.length && !status.textContent) status.textContent = 'No photos from this week yet.';
    else if (photos.length && status.textContent.startsWith('No photos')) status.textContent = '';
  };
  if (known.has(week)) queueMicrotask(draw);
  api('album', { week }).then(({ photos }) => { known.set(week, photos); draw(); }).catch(() => {}); // not switched on yet, or offline: stays hidden
  add.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const files = [...file.files];
    file.value = '';
    if (!files.length) return;
    add.disabled = true;
    const trouble = [];
    for (const [i, f] of files.entries()) {
      status.textContent = files.length > 1 ? `Adding ${i + 1} of ${files.length}…` : 'Adding…';
      try {
        const picture = await open(f);
        const { photo } = await api('album-add', { week, image: shrink(picture, 1800, 0.84), thumb: square(picture, 320, 0.72) });
        known.set(week, [...(known.get(week) ?? []), photo]);
        draw();
      } catch (err) { trouble.push(err.message); }
    }
    status.textContent = trouble[0] ?? '';
    add.disabled = false;
    loadPhotos(); // brings back the new badge count
  });
  return section;
}

let box;
function view(week, start, redraw) {
  let at = start;
  box?.remove();
  box = el('dialog', { className: 'viewer' });
  box.setAttribute('aria-label', 'Photo');
  const picture = el('img', { alt: '' });
  const who = el('p', { className: 'whose' });
  const button = (name, label, text) => { const b = el('button', { type: 'button', className: name }, text); b.setAttribute('aria-label', label); return b; };
  const close = button('close', 'Close', '×'), back = button('step back', 'Previous photo', '‹'), on = button('step on', 'Next photo', '›'), remove = button('plain', 'Remove this photo', 'Remove');
  box.append(close, picture, back, on, el('div', { className: 'foot' }, who, remove));
  const list = () => known.get(week) ?? [];
  async function show() {
    const p = list()[at];
    if (!p) return slideClose(box);
    picture.src = full.get(p.id) ?? src(p.thumb);
    picture.alt = `Photo by ${p.by}`;
    picture.classList.toggle('soft', !full.has(p.id));
    who.replaceChildren(avatar(p.by), ` ${p.by}, ${day.format(new Date(p.at))}`);
    back.hidden = at === 0;
    on.hidden = at === list().length - 1;
    remove.hidden = p.by !== me() && me() !== CAPTAIN;
    remove.textContent = 'Remove';
    if (full.has(p.id)) return;
    try {
      full.set(p.id, src((await api('album-photo', { week, id: p.id })).image));
      if (list()[at]?.id === p.id) { picture.src = full.get(p.id); picture.classList.remove('soft'); }
    } catch (err) { who.append(`. ${err.message}`); }
  }
  const step = (d) => { const to = at + d; if (to >= 0 && to < list().length) { at = to; show(); } };
  back.addEventListener('click', () => step(-1));
  on.addEventListener('click', () => step(1));
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  let from = null;
  picture.addEventListener('pointerdown', (e) => { from = e.clientX; });
  picture.addEventListener('pointerup', (e) => { if (from !== null && Math.abs(e.clientX - from) > 45) step(e.clientX < from ? 1 : -1); from = null; });
  picture.draggable = false;
  remove.addEventListener('click', async () => {
    if (remove.textContent !== 'Remove for good?') { remove.textContent = 'Remove for good?'; return; }
    remove.disabled = true;
    try {
      const { id } = list()[at];
      await api('album-remove', { week, id });
      known.set(week, list().filter((p) => p.id !== id));
      at = Math.min(at, list().length - 1);
      redraw();
      loadPhotos();
      show();
    } catch (err) { who.append(`. ${err.message}`); }
    remove.disabled = false;
  });
  close.addEventListener('click', () => slideClose(box));
  box.addEventListener('click', (e) => { if (e.target === box) slideClose(box); });
  document.body.append(box);
  show();
  slideOpen(box);
}
