// After signing in on an iPhone: how to put the site on the Home Screen.
// Shown once per device, and never when already opened from the Home Screen icon.
import { slideOpen, slideClose } from './slide.js?v=33';

const KEEP = 'bowlinboys-homescreen';
const SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 6.5 12 2.5l4 4M8.5 10H6v11h12V10h-2.5"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>';

const FIRST = {
  safari: `Tap <b>•••</b> next to the address bar, then <b>Share</b> ${SHARE}<small>No ••• button? Tap ${SHARE} at the bottom of the screen.</small>`,
  chrome: `Tap <b>Share</b> ${SHARE} at the top right, in the address bar`,
};

// asked: opened from the menu's Notifications switch, so show it even if seen before
export function homeScreen(asked = false) {
  const ua = navigator.userAgent;
  const opened = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  let seen = false;
  try { seen = !!localStorage.getItem(KEEP); } catch {}
  if (!/iPhone/.test(ua) || opened || (seen && !asked)) return Promise.resolve();

  const box = document.createElement('dialog');
  box.className = 'homescreen';
  box.setAttribute('aria-labelledby', 'homescreen-title');
  box.innerHTML = `
    <button type="button" class="close" aria-label="Close">&times;</button>
    <img src="apple-touch-icon.png" alt="" width="76" height="76">
    <h2 id="homescreen-title">Put Bowlin' Boys on your Home Screen</h2>
    <ol>
      <li><div>${/CriOS/.test(ua) ? FIRST.chrome : FIRST.safari}</div></li>
      <li><div>Scroll down and tap <b>Add to Home Screen</b> ${PLUS}</div></li>
      <li><div>Tap <b>Add</b></div></li>
    </ol>
    <p>${asked ? 'Notifications only work from the Home Screen icon. Open it from there, enter your player code, and turn them on in the menu.' : 'The first time you open it from there, enter your player code again.'}</p>
    <button type="button" class="done">Done</button>`;
  document.body.append(box);
  slideOpen(box);
  return new Promise((resolve) => {
    box.addEventListener('close', () => {
      try { localStorage.setItem(KEEP, '1'); } catch {}
      box.remove();
      resolve();
    });
    for (const b of box.querySelectorAll('.close, .done')) b.addEventListener('click', () => slideClose(box));
  });
}
