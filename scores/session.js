// Who is signed in on this device, and talking to the Google script.
// The browser keeps a pass from the script, never the player's code.
import { API, MEMBERS } from './config.js?v=50';

const KEEP = 'bowlinboys-player';
export function session() {
  try { return JSON.parse(localStorage.getItem(KEEP)); } catch { return memory; }
}
let memory = null; // used when the browser blocks storage
function store(value) {
  memory = value;
  try { value ? localStorage.setItem(KEEP, JSON.stringify(value)) : localStorage.removeItem(KEEP); } catch {}
}
export const me = () => (MEMBERS ? session()?.player ?? null : null);

export async function api(action, extra = {}) {
  let data;
  try {
    // Sent as plain text on purpose: Google scripts don't answer the browser's pre-check for JSON
    const res = await fetch(API, { method: 'POST', body: JSON.stringify({ action, token: session()?.token, ...extra }) });
    data = await res.json();
  } catch { throw new Error("Couldn't reach the server. Check your connection and try again."); }
  if (data.signin && MEMBERS) signOut();
  if (data.error) throw new Error(data.error);
  return data;
}

export async function signIn(code) {
  const { player, token } = await api('login', { code });
  store({ player, token });
  return player;
}
export function signOut() {
  // Stop this device's notifications for the player who is leaving; the next one to sign in takes them over
  const token = session()?.token;
  navigator.serviceWorker?.getRegistration(new URL('../', import.meta.url)).then((r) => r?.pushManager?.getSubscription()).then((sub) => {
    if (sub && token) fetch(API, { method: 'POST', keepalive: true, body: JSON.stringify({ action: 'push-off', token, endpoint: sub.endpoint }) }).catch(() => {});
  }).catch(() => {});
  store(null);
  try { localStorage.removeItem('bowlinboys-photos'); } catch {}
  window.top.location.href = new URL('../', import.meta.url); // back to the front door
}

// For every page behind the front door: send visitors to sign in, then bring them back here
export function guard() {
  if (!MEMBERS || session()) return true;
  const page = location.pathname.replace(/index\.html$/, '').split('/').filter(Boolean).pop();
  const door = new URL('../', import.meta.url);
  door.searchParams.set('to', `${page}/${location.hash}`);
  window.top.location.replace(door);
  return false;
}
