// Bowlin' Boys profile photos. Runs in your Google account and keeps the photos in your Drive folder.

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
const MAX_WRONG = 10;         // wrong codes for one player...
const LOCK_SECONDS = 15 * 60; // ...before that player is locked for this long

function setup() {
  folder_();
  const props = PropertiesService.getScriptProperties();
  names_().forEach((name) => {
    const key = 'code-' + id_(name);
    if (PLAYERS[name]) props.setProperty(key, PLAYERS[name]);
    else if (!props.getProperty(key)) props.setProperty(key, name.toUpperCase() + Math.floor(100 + Math.random() * 900));
    console.log(name + ': ' + props.getProperty(key));
  });
}

// The scoreboard asks for every photo at once
function doGet() {
  const photos = {};
  const folder = folder_();
  names_().forEach((name) => {
    const files = folder.getFilesByName(fileName_(name));
    if (!files.hasNext()) return;
    const file = files.next();
    if (file.getSize() > MAX_IMAGE) return;
    photos[id_(name)] = 'data:image/jpeg;base64,' + Utilities.base64Encode(file.getBlob().getBytes());
  });
  return reply_({ photos: photos });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const ask = JSON.parse(e.postData.contents);
    const name = names_().find((p) => id_(p) === ask.player);
    if (!name) return reply_({ error: 'That player has no code yet.' });

    const cache = CacheService.getScriptCache();
    const wrongKey = 'wrong-' + id_(name);
    const wrong = Number(cache.get(wrongKey) || 0);
    if (wrong >= MAX_WRONG) return reply_({ error: 'Too many wrong codes. Try again in 15 minutes.' });
    const code = PropertiesService.getScriptProperties().getProperty('code-' + id_(name));
    if (!code || plain_(ask.code) !== plain_(code)) {
      cache.put(wrongKey, String(wrong + 1), LOCK_SECONDS);
      return reply_({ error: "That code doesn't match this player." });
    }

    if (ask.action === 'check') return reply_({ ok: true });
    if (ask.action === 'remove') { clear_(name); return reply_({ ok: true }); }
    if (ask.action === 'save') {
      const text = String(ask.image || '');
      if (text.length > MAX_IMAGE * 1.4) return reply_({ error: 'That photo is too large.' });
      const bytes = Utilities.base64Decode(text);
      const jpeg = (bytes[0] & 255) === 0xff && (bytes[1] & 255) === 0xd8 && (bytes[2] & 255) === 0xff;
      if (!jpeg || bytes.length > MAX_IMAGE) return reply_({ error: 'Photos must be JPEG.' });
      clear_(name);
      folder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', fileName_(name)));
      return reply_({ ok: true });
    }
    return reply_({ error: 'Something went wrong. Try again.' });
  } catch (err) {
    console.error(err);
    return reply_({ error: 'Something went wrong. Try again.' });
  } finally {
    lock.releaseLock();
  }
}

// Old photos go to the Drive trash, so they can be recovered for 30 days
function clear_(name) {
  const files = folder_().getFilesByName(fileName_(name));
  while (files.hasNext()) files.next().setTrashed(true);
}
function folder_() {
  const match = FOLDER_LINK.match(/folders\/([\w-]+)/);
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
