// Profile photos: shows them beside names, and lets a player change their own.
import { API, MEMBERS } from './config.js?v=49';
import { slideOpen, slideClose } from '../slide.js?v=49';
import { api, me, session } from './session.js?v=49';

import { honorsOf } from './honors.js?v=49';
import { setUploads } from './uploads.js?v=49';
import { times } from './ui.js?v=49';
import { statue } from './champion.js?v=49';
import { shelf } from './shelf.js?v=49';
import { celebrate, crown, firstTime, joinClub, stack } from './turkey.js?v=49';

const SIZE = 384;
export const enabled = !!API;
let photos = {}; // id -> image
const KEEP = 'bowlinboys-photos'; // last seen photos, so they show at once on the next visit
try { if (enabled) photos = JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch {}
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(photos)); } catch {} };

// Everyone with a player code, from the league's private sheet. Falls back to the list in games.js.
const NAMES = 'bowlinboys-names';
export function everyone(roster) {
  try { return JSON.parse(localStorage.getItem(NAMES)) ?? roster; } catch { return roster; }
}

const idOf = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function paint(node) {
  const { name } = node.dataset;
  const id = idOf(name);
  node.textContent = photos[id] ? '' : name[0];
  node.style.backgroundImage = photos[id] ? `url("${photos[id]}")` : '';
  adorn(node);
}
// What a pic wears: turkeys, golden 💯s and season titles for good, and a ring and badge for as long as a streak lasts
function adorn(node) {
  const p = honorsOf(node.dataset.name);
  const turkeys = Number(node.dataset.turkeys ?? p.turkeys), clubs = Number(node.dataset.clubs ?? p.clubs);
  const [streak] = p.live;
  if (streak) {
    node.dataset.streak = streak.id;
    const b = document.createElement('span');
    b.className = 'streak';
    b.textContent = streak.emoji;
    const many = times(streak.n);
    node.append(b);
    if (many) node.append(many);
  }
  if (turkeys || clubs) node.append(stack(turkeys, clubs));
  const titles = Number(node.dataset.titles ?? p.titles.length);
  node.classList.toggle('titled', titles > 0); // the streak's count moves up to make room
  if (titles) {
    node.append(statue('b'));
    const many = times(titles);
    if (many) { many.classList.add('seasons'); node.append(many); }
  }
}
const repaint = () => document.querySelectorAll('.avatar').forEach(paint);

export const hasPhoto = (name) => !!photos[idOf(name)];

export function avatar(name, wears = {}) { // wears: { turkeys, clubs, titles } to show a moment as it was
  const node = document.createElement('span');
  node.className = 'avatar';
  node.dataset.name = name;
  Object.assign(node.dataset, wears);
  node.setAttribute('aria-hidden', 'true');
  paint(node);
  return node;
}

// A player's name that opens their profile
export function playerButton(name) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'player';
  b.append(avatar(name), name);
  b.addEventListener('click', () => openProfile(name));
  return b;
}

// Before sign-in is switched on, each photo change sends the code itself
const send = (action, id, code, image) => (MEMBERS ? api(action, { image }) : api(action, { player: id, code, image }));

let dialog;
function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'profile';
  dialog.setAttribute('aria-labelledby', 'profile-name');
  dialog.innerHTML = `
    <button type="button" class="close" aria-label="Close">&times;</button>
    <h2 id="profile-name"></h2>
    <div class="view"><span class="avatar big" aria-hidden="true"></span>
      <canvas width="${SIZE}" height="${SIZE}" tabindex="0" aria-label="Photo preview. Drag or use the arrow keys to position it." hidden></canvas></div>
    <form class="unlock">
      <label for="player-code">Player code</label>
      <input id="player-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" required>
      <button>Unlock</button>
    </form>
    <div class="edit" hidden>
      <label class="zoom" hidden>Zoom <input type="range" min="1" max="4" step="0.01" value="1"></label>
      <input type="file" accept="image/*" class="sr" id="player-file" tabindex="-1">
      <button type="button" class="choose">Choose photo</button>
      <button type="button" class="save" hidden>Save photo</button>
      <button type="button" class="remove" hidden>Remove photo</button>
    </div>
    <p class="status" role="status"></p>`;
  // Trophy shelf goes last, see openProfile
  document.body.append(dialog);
}

export function openProfile(name) {
  dialog?.remove();
  build();
  const $ = (q) => dialog.querySelector(q);
  const id = idOf(name);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const zoom = $('.zoom input');
  const status = (text = '') => { $('.status').textContent = text; };
  let code = '';
  let image = null;
  let at = { x: 0.5, y: 0.5 }; // centre of the crop, as a share of the photo

  $('#profile-name').textContent = name;
  const face = $('.avatar');
  face.dataset.name = name;
  paint(face);
  dialog.append(shelf(name));
  const { turkeys, clubs, titles } = honorsOf(name);
  const bird = turkeys && firstTime(name, turkeys), club = clubs && firstTime(name, `club-${clubs}`), title = titles.length && firstTime(name, `title-${titles.length}`);
  setTimeout(async () => { if (bird) await celebrate(face, turkeys); if (club) await joinClub(face); if (title) await crown(face); }, 800);

  const span = () => Math.min(image.naturalWidth, image.naturalHeight) / zoom.value; // crop width in photo pixels
  function draw() {
    const s = span();
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    at.x = Math.min(Math.max(at.x, s / 2 / w), 1 - s / 2 / w);
    at.y = Math.min(Math.max(at.y, s / 2 / h), 1 - s / 2 / h);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, at.x * w - s / 2, at.y * h - s / 2, s, s, 0, 0, SIZE, SIZE);
  }
  const move = (dx, dy) => { // in shares of the preview
    if (!image) return;
    at.x -= (dx * span()) / image.naturalWidth;
    at.y -= (dy * span()) / image.naturalHeight;
    draw();
  };
  function editing(on) {
    canvas.hidden = !on;
    face.hidden = on;
    $('.zoom').hidden = !on;
    $('.save').hidden = !on;
    $('.remove').hidden = on || !photos[id];
    $('.choose').textContent = on || photos[id] ? 'Choose another photo' : 'Choose photo';
  }
  async function run(button, busy, job) {
    status(busy);
    button.disabled = true;
    try { await job(); } catch (err) { status(err.message); } finally { button.disabled = false; }
  }

  $('.unlock').addEventListener('submit', (e) => {
    e.preventDefault();
    run($('.unlock button'), 'Checking…', async () => {
      const typed = $('#player-code').value.trim();
      await send('check', id, typed);
      code = typed;
      $('.unlock').hidden = true;
      $('.edit').hidden = false;
      editing(false);
      status();
      $('.choose').focus();
    });
  });
  $('.choose').addEventListener('click', () => $('#player-file').click());
  $('#player-file').addEventListener('change', async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    const next = new Image();
    const url = URL.createObjectURL(file);
    next.src = url;
    try { await next.decode(); } catch { status("That file can't be opened as a photo. Try a JPEG or PNG."); return; } finally { URL.revokeObjectURL(url); }
    image = next;
    at = { x: 0.5, y: 0.5 };
    zoom.value = 1;
    editing(true);
    draw();
    status('Drag to position it.');
  });
  zoom.addEventListener('input', draw);
  let last = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); last = e; });
  canvas.addEventListener('pointermove', (e) => {
    if (!last || e.pointerId !== last.pointerId) return;
    move((e.clientX - last.clientX) / canvas.clientWidth, (e.clientY - last.clientY) / canvas.clientHeight);
    last = e;
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { last = null; });
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04] }[e.key];
    if (d) { e.preventDefault(); move(...d); }
  });
  $('.save').addEventListener('click', () => run($('.save'), 'Saving…', async () => {
    // Redrawn from the canvas, so location and other hidden photo data is never uploaded
    const picture = canvas.toDataURL('image/jpeg', 0.86);
    await send('save', id, code, picture.split(',')[1]);
    photos[id] = picture;
    keep();
    image = null;
    repaint();
    editing(false);
    status('Photo saved.');
    document.dispatchEvent(new Event('photochange'));
  }));
  $('.remove').addEventListener('click', () => run($('.remove'), 'Removing…', async () => {
    await send('remove', id, code);
    delete photos[id];
    keep();
    repaint();
    editing(false);
    status('Photo removed.');
    document.dispatchEvent(new Event('photochange'));
  }));
  $('.close').addEventListener('click', () => slideClose(dialog));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) slideClose(dialog); });
  slideOpen(dialog);
  if (!MEMBERS) return $('#player-code').focus();
  // Signed in: your own profile opens ready to edit, everyone else's is just their photo
  $('.unlock').hidden = true;
  if (me() !== name) return;
  $('.edit').hidden = false;
  editing(false);
}

export function loadPhotos() {
  if (!enabled || (MEMBERS && !session())) return;
  (MEMBERS ? api('photos') : fetch(API).then((r) => r.json())).then((d) => {
    if (d.photos) { photos = d.photos; keep(); repaint(); }
    if (setUploads(d.uploads)) document.dispatchEvent(new Event('newplayers'));
    const names = JSON.stringify(d.players ?? null);
    let before = null;
    try { before = localStorage.getItem(NAMES); if (d.players?.length) localStorage.setItem(NAMES, names); } catch {}
    if (d.players?.length && names !== before) document.dispatchEvent(new Event('newplayers'));
  }).catch(() => {});
}
loadPhotos();
