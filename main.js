// Loading sequence: fetches the model and the 3D scene side by side,
// drives the percentage, then hands over to the scene.
import { MEMBERS } from './scores/config.js?v=51';
import { api, session, signIn } from './scores/session.js?v=51';
import { homeScreen } from './homescreen.js?v=51';

const MODEL_URL = 'assets/spirit.glb?v=19';
// Shortest time the counter takes to run 0-100. Quicker when coming back from the scoreboard.
let seen = false;
try { seen = !!sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); } catch {}
const MIN_COUNT_MS = seen ? 600 : 1800;

const root = document.documentElement;
const meter = document.getElementById('meter');
const digits = [...meter.querySelectorAll('.d')];
const canvas = document.getElementById('stage');

const progress = { model: 0, code: 0, ready: 0 };
const target = () => progress.model * 80 + progress.code * 10 + progress.ready * 10;

async function fetchModel() {
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Model request failed: ${res.status}`);
  // Content-Length is the compressed size when the host gzips, so use the known size then.
  const header = res.headers.get('content-encoding') ? 0 : +res.headers.get('content-length');
  const total = header || +canvas.dataset.modelBytes;
  if (!res.body) { const b = await res.arrayBuffer(); progress.model = 1; return b; }
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
    progress.model = Math.min(size / total, 0.99);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  progress.model = 1;
  return out.buffer;
}

let failed = false;
function runCounter() {
  return new Promise((resolve) => {
    let shown = 0;
    let last = performance.now();
    const show = (n) => {
      const s = String(n).split('');
      digits.forEach((el, i) => { el.textContent = s[i] ?? ''; el.hidden = s[i] === undefined; });
      meter.setAttribute('aria-valuenow', n);
    };
    const tick = (now) => {
      if (failed) return;
      const dt = Math.min(now - last, 100);
      last = now;
      shown = Math.min(shown + (dt / MIN_COUNT_MS) * 100, target());
      show(Math.floor(shown + 1e-6));
      if (shown >= 100) return resolve();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// The front door: asks for a player code once, then remembers this device
async function door() {
  if (!MEMBERS) return;
  const to = new URLSearchParams(location.search).get('to');
  if (session()) {
    api('me').catch(() => {}); // signs out here if the player's code has since changed
    await homeScreen();
    return;
  }
  const form = document.getElementById('door');
  const input = form.querySelector('input');
  const button = form.querySelector('button');
  const status = form.querySelector('p');
  form.hidden = false;
  root.classList.add('door');
  if (matchMedia('(hover: hover)').matches) input.focus();
  await new Promise((resolve) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      button.disabled = true;
      status.textContent = 'Checking…';
      try {
        const player = await signIn(input.value);
        input.blur();
        status.textContent = `Welcome, ${player}`;
        resolve();
      } catch (err) {
        status.textContent = err.message;
        input.select();
      } finally { button.disabled = false; }
    });
  });
  // The Home Screen icon opens whatever address is showing, so make that the front page
  history.replaceState(null, '', location.pathname);
  await wait(500);
  await homeScreen();
  // Someone sent straight to a page inside goes there now
  if (/^(scores|leaderboard|players|board|guide)\/(#[\w-]*)?$/.test(to ?? '')) {
    location.replace(to);
    await new Promise(() => {});
  }
  await wait(100);
  root.classList.remove('door');
  form.hidden = true;
}

// Corner logo: tap or click to swell it for a few seconds
const brand = document.querySelector('.brand');
let settle;
brand.addEventListener('click', () => {
  if (!root.classList.contains('loaded')) return;
  brand.classList.add('swell');
  clearTimeout(settle);
  settle = setTimeout(() => brand.classList.remove('swell'), 3000);
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const counted = runCounter();
  const code = import('./scene.js?v=51').then((m) => { progress.code = 1; return m; });
  const [buffer, { createScene }] = await Promise.all([fetchModel(), code]);
  const scene = await createScene(canvas, buffer);
  progress.ready = 1;
  await counted;
  await wait(350);
  await door();
  root.classList.add('loaded'); // CSS moves the logo to the corner
  document.dispatchEvent(new Event('entered'));
  await wait(450);
  scene.start();
} catch (err) {
  // No WebGL or a failed download: leave the logo centred on black, without the counter.
  failed = true;
  console.error(err);
  meter.hidden = true;
  await door();
  root.classList.add('failed');
  document.dispatchEvent(new Event('entered'));
}
