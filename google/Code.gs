// Bowlin' Boys sign-in, profile photos and message board.
// Runs in your Google account and keeps everything in your Drive folder.

// 1. Paste the link to your Drive folder between the quotes:
const FOLDER_LINK = '';

// 2. Everyone who gets a code. To add a player, add a line, then run "setup" again.
//    Leave a code empty ('') to have one made up. Capitals, spaces and dashes don't matter.
//    Never put real codes in the public GitHub copy of this file.
const PLAYERS = {
  Joe: '',
  Coop: '',
  Matt: '',
  Max: '',
  Sadie: '',
  Bill: '',
};

// 3. Choose "setup" in the toolbar and press Run. The codes appear in the log below.

const MAX_IMAGE = 300 * 1024; // bytes
const MAX_TEXT = 500;         // letters in one message
const KEEP_MESSAGES = 1000;   // older messages drop off the end
const STICKERS = ['🏆', '🥈', '🥉'];
const MAX_WRONG = 10;         // wrong codes for one player...
const LOCK_SECONDS = 15 * 60; // ...before that player is locked for this long

function setup() {
  folder_();
  const props = PropertiesService.getScriptProperties();
  if (FOLDER_LINK) props.setProperty('folder', FOLDER_LINK); // so later versions of this script don't need it again
  names_().forEach((name) => {
    const key = 'code-' + id_(name);
    if (PLAYERS[name]) props.setProperty(key, PLAYERS[name]);
    else if (!props.getProperty(key)) props.setProperty(key, name.toUpperCase() + Math.floor(100 + Math.random() * 900));
    console.log(name + ': ' + props.getProperty(key));
  });
}

// Nothing private here: photos and messages need a signed-in player
function doGet() {
  return reply_({ version: 2 });
}

function doPost(e) {
  try {
    const ask = JSON.parse(e.postData.contents);
    if (ask.action === 'login') return reply_(login_(ask.code));

    const name = whoIs_(ask);
    if (!name) return reply_({ error: 'Please sign in again.', signin: true });
    if (ask.action === 'me') return reply_({ player: name });
    if (ask.action === 'photos') return reply_({ photos: photos_() });
    if (ask.action === 'board') return reply_({ messages: messages_().slice(-200) });
    if (ask.action === 'save') return reply_(locked_(() => save_(name, ask.image)));
    if (ask.action === 'remove') return reply_(locked_(() => { clear_(name); return { ok: true }; }));
    if (ask.action === 'post') return reply_(locked_(() => post_(name, ask)));
    return reply_({ error: 'Something went wrong. Try again.' });
  } catch (err) {
    console.error(err);
    return reply_({ error: 'Something went wrong. Try again.' });
  }
}

// ---- Signing in ----
function login_(typed) {
  return locked_(() => {
    const code = plain_(typed);
    if (!code) return { error: 'Enter your player code.' };
    // Wrong tries are counted against the player whose name the code starts with
    const aimed = names_().find((n) => code.indexOf(plain_(n)) === 0);
    const cache = CacheService.getScriptCache();
    const wrongKey = 'wrong-' + (aimed ? id_(aimed) : 'other');
    const wrong = Number(cache.get(wrongKey) || 0);
    if (wrong >= MAX_WRONG) return { error: 'Too many wrong codes. Try again in 15 minutes.' };
    const name = names_().find((n) => plain_(code_(n)) === code);
    if (!name) {
      cache.put(wrongKey, String(wrong + 1), LOCK_SECONDS);
      return { error: "That code isn't right." };
    }
    return { player: name, token: token_(name) };
  });
}
// A pass the browser keeps instead of the code. Changing a player's code cancels it.
function token_(name) {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty('secret');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('secret', secret);
  }
  return id_(name) + '.' + Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(id_(name) + ':' + plain_(code_(name)), secret));
}
function whoIs_(ask) {
  const token = String(ask.token || '');
  const name = names_().find((n) => id_(n) === token.split('.')[0]);
  return name && code_(name) && token === token_(name) ? name : null;
}

// ---- Photos ----
function photos_() {
  const photos = {};
  const folder = folder_();
  names_().forEach((name) => {
    const files = folder.getFilesByName(fileName_(name));
    if (!files.hasNext()) return;
    const file = files.next();
    if (file.getSize() > MAX_IMAGE) return;
    photos[id_(name)] = 'data:image/jpeg;base64,' + Utilities.base64Encode(file.getBlob().getBytes());
  });
  return photos;
}
function save_(name, image) {
  const text = String(image || '');
  if (text.length > MAX_IMAGE * 1.4) return { error: 'That photo is too large.' };
  const bytes = Utilities.base64Decode(text);
  const jpeg = (bytes[0] & 255) === 0xff && (bytes[1] & 255) === 0xd8 && (bytes[2] & 255) === 0xff;
  if (!jpeg || bytes.length > MAX_IMAGE) return { error: 'Photos must be JPEG.' };
  clear_(name);
  folder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', fileName_(name)));
  // Tell the board, but only once if someone tries a few photos in a row
  const last = messages_().filter((m) => m.event === 'photo' && m.by === name).pop();
  if (!last || Date.now() - last.at > 10 * 60 * 1000) add_({ by: name, event: 'photo' });
  return { ok: true };
}

// ---- Message board ----
function post_(name, ask) {
  if (ask.sticker) {
    if (STICKERS.indexOf(ask.sticker) < 0) return { error: 'That sticker isn\'t available.' };
    return { message: add_({ by: name, sticker: ask.sticker }) };
  }
  const text = String(ask.text || '').trim().slice(0, MAX_TEXT);
  if (!text) return { error: 'Write something first.' };
  return { message: add_({ by: name, text: text }) };
}
function add_(message) {
  const all = messages_();
  message.at = Date.now();
  message.id = Utilities.getUuid().slice(0, 8);
  all.push(message);
  const kept = all.slice(-KEEP_MESSAGES);
  boardFile_(true).setContent(JSON.stringify(kept));
  remember_(kept);
  return message;
}
function messages_() {
  const saved = CacheService.getScriptCache().get('board');
  if (saved) return JSON.parse(saved);
  const file = boardFile_(false);
  const all = file ? JSON.parse(file.getBlob().getDataAsString() || '[]') : [];
  remember_(all);
  return all;
}
function remember_(all) {
  const cache = CacheService.getScriptCache();
  try { cache.put('board', JSON.stringify(all), 600); } catch (err) { cache.remove('board'); } // too long to keep handy
}
function boardFile_(create) {
  const title = 'Bowlin Boys message board.json';
  const files = folder_().getFilesByName(title);
  if (files.hasNext()) return files.next();
  return create ? folder_().createFile(title, '[]', 'application/json') : null;
}

// ---- Helpers ----
// One change at a time, so two people posting at once can't overwrite each other
function locked_(job) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return job(); } finally { lock.releaseLock(); }
}
function code_(name) { return PropertiesService.getScriptProperties().getProperty('code-' + id_(name)); }
// Old photos go to the Drive trash, so they can be recovered for 30 days
function clear_(name) {
  const files = folder_().getFilesByName(fileName_(name));
  while (files.hasNext()) files.next().setTrashed(true);
}
function folder_() {
  const link = FOLDER_LINK || PropertiesService.getScriptProperties().getProperty('folder') || '';
  const match = link.match(/folders\/([\w-]+)/);
  if (!match) throw new Error('Paste your Drive folder link at the top of the script first.');
  return DriveApp.getFolderById(match[1]);
}
function names_() { return Object.keys(PLAYERS); }
function plain_(code) { return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function fileName_(name) { return name + ' - Bowlin Boys profile photo.jpg'; }
function id_(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
