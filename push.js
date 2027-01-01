// Notifications: the switch in the menu, and a one-time invitation in the Home Screen app.
// The Google script sends them (see "Notifications" in google/Code.gs); sw.js shows them.
import { api, session } from './scores/session.js?v=29';
import { homeScreen } from './homescreen.js?v=29';
import { slideOpen, slideClose } from './slide.js?v=29';

const WANT = 'bowlinboys-push';        // the player this device gets notifications for
const ASKED = 'bowlinboys-push-asked'; // invitation already shown
const keep = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
const kept = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

const iphone = /iPhone/.test(navigator.userAgent);
const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const able = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

let worker, key, item;
let on = false;
const draw = () => {
  item.hidden = false;
  item.setAttribute('aria-checked', String(on));
  item.lastChild.textContent = on ? 'On' : 'Off';
};

// The menu item. If something is in the way, tapping it says what.
export function pushItem() {
  item = document.createElement('button');
  item.type = 'button';
  item.className = 'switch';
  item.hidden = true;
  item.setAttribute('role', 'switch');
  item.append('Notifications', document.createElement('span'));
  item.addEventListener('click', () => {
    if (!able && !app) return homeScreen(true); // iPhone, in the browser: only works from the Home Screen icon
    if (!able) return note({ title: 'Update your iPhone', text: 'Notifications need iOS 16.4 or newer. Open Settings, then General, then Software Update.', button: 'OK' });
    if (!worker || !key) return retry();
    if (on) return turnOff();
    return turnOn();
  });
  document.addEventListener('entered', ready);
  return item;
}

let problem = ''; // why it can't be turned on yet, in words for the player
async function ready() {
  if (!session() || (!able && !iphone)) return; // a browser that has no notifications
  draw();
  if (!able) return;
  try {
    problem = '';
    ({ key } = await api('push-key'));
    await navigator.serviceWorker.register('sw.js');
    worker = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => { setTimeout(() => no(new Error('The phone took too long to get ready. Close the app, open it again and retry.')), 10000); })]);
    const sub = await worker.pushManager.getSubscription();
    on = !!sub && Notification.permission === 'granted' && !!kept(WANT);
    if (on) { // keeps the script up to date, including when another player signs in on this device
      await api('push-on', { sub });
      keep(WANT, session().player);
    }
  } catch (err) { console.warn(err); problem = err.message || String(err); }
  draw();
  if (app && !problem && !on && Notification.permission === 'default' && !kept(ASKED)) setTimeout(() => invite(), 2500);
}
// Coming back to an app that was left open: try again if it wasn't ready
document.addEventListener('visibilitychange', () => { if (!document.hidden && problem && !item?.disabled) ready(); });

// The switch was tapped before everything was ready: try once more, then say what is wrong
async function retry() {
  item.disabled = true;
  await ready();
  item.disabled = false;
  if (problem) return note({ title: 'Notifications aren\'t ready', text: problem, button: 'OK' });
  if (!on) invite(true);
}

// Apple only shows its "Allow" question if this runs straight from the tap, so nothing waits before subscribe
async function turnOn() {
  if (Notification.permission === 'denied') return blocked();
  item.disabled = true;
  try {
    const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const sub = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
    await api('push-on', { sub, hello: true });
    on = true;
    keep(WANT, session().player);
  } catch (err) {
    if (Notification.permission === 'denied') blocked();
    else if (err.name !== 'NotAllowedError') note({ title: "That didn't work", text: err.message, button: 'OK' });
  }
  keep(ASKED, '1');
  item.disabled = false;
  draw();
}
async function turnOff() {
  item.disabled = true;
  try {
    const sub = await worker.pushManager.getSubscription();
    if (sub) {
      await api('push-off', { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe(); // enough by itself: the script forgets phones that stop answering
    }
    on = false;
    keep(WANT, '');
  } catch (err) { note({ title: "That didn't work", text: err.message, button: 'OK' }); }
  item.disabled = false;
  draw();
}

function invite(tapped = false) {
  if (!tapped && (kept(ASKED) || document.querySelector('dialog[open]') || document.hidden)) return; // busy: ask next time
  keep(ASKED, '1');
  note({
    title: 'Turn on notifications?', text: 'Get a heads-up when someone posts on the message board. You can turn it off in the menu any time.',
    button: 'Turn on', action: turnOn, later: 'Not now',
  });
}
const blocked = () => note({
  title: 'Notifications are blocked',
  text: iphone ? "On your iPhone, open Settings, then Notifications, then Bowlin' Boys, and turn on Allow Notifications." : "Allow notifications for this site in your browser's settings, then try again.",
  button: 'OK',
});

function note({ title, text, button, action, later }) {
  const box = document.createElement('dialog');
  box.className = 'homescreen ask';
  box.setAttribute('aria-labelledby', 'ask-title');
  box.innerHTML = '<img src="apple-touch-icon.png" alt="" width="76" height="76"><h2 id="ask-title"></h2><p></p><button type="button" class="done"></button>';
  box.querySelector('h2').textContent = title;
  box.querySelector('p').textContent = text;
  const go = box.querySelector('.done');
  go.textContent = button;
  go.addEventListener('click', () => { action?.(); slideClose(box); });
  if (later) {
    const no = document.createElement('button');
    no.type = 'button';
    no.className = 'later';
    no.textContent = later;
    no.addEventListener('click', () => slideClose(box));
    box.append(no);
  }
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  slideOpen(box);
}
