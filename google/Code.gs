// Bowlin' Boys sign-in, profile photos, message board, notifications and birthdays.
// Runs in your Google account and keeps everything in your Drive.
//
// Players, birthdays and codes live in a private Google Sheet called "Bowlin' Boys players".
// To add someone, type their name and birthday in the next empty row. Their code appears by itself.
// Nothing in this script needs changing for that.

// 1. Paste the link to your Drive folder between the quotes. Leave it empty if "setup" has run before.
const FOLDER_LINK = '';

// 2. Only used to fill in the sheet the first time.
const FIRST_PLAYERS = [
  ['Joe', ''],
  ['Coop', ''],
  ['Matt', ''],
  ['Max', ''],
  ['Sadie', ''],
  ['Bill', ''],
];

// 3. Choose "setup" in the toolbar and press Run.

const ZONE = 'America/Chicago'; // whose midnight counts for birthdays
const HEADS_UP_HOUR = 10;       // "one week" and "tomorrow" alerts go out from 10 in the morning
const MAX_BANNER = 2 * 1024 * 1024; // bytes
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
  const book = book_(true);
  locked_(sync_);
  console.log('Players: ' + names_().join(', '));
  console.log('Your players sheet (keep it private): ' + book.getUrl());
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('playersChanged').forSpreadsheet(book).onChange().create();
  ScriptApp.newTrigger('everyFiveMinutes').timeBased().everyMinutes(5).create();
  try { locked_(news_); } catch (err) { console.error(err); } // the site couldn't be read: the hourly check will
  const next = nextBirthday_();
  console.log(next ? 'Birthdays: ready. Next is ' + next + '.' : 'Birthdays: none in the sheet yet.');
  pushCheck_();
}

// Nothing private here: photos and messages need a signed-in player
function doGet() {
  return reply_({ version: 7 });
}

function doPost(e) {
  try {
    const ask = JSON.parse(e.postData.contents);
    if (ask.action === 'login') return reply_(login_(ask.code));

    const name = whoIs_(ask);
    if (!name) return reply_({ error: 'Please sign in again.', signin: true });
    if (ask.action === 'me') return reply_({ player: name });
    if (ask.action === 'photos') return reply_({ photos: photos_(), players: names_(), uploads: uploads_() });
    if (ask.action === 'sheet') return reply_(sheetAdd_(name, ask));
    if (ask.action === 'sheets') return reply_({ sheets: sheets_() });
    if (ask.action === 'album') return reply_(album_(ask));
    if (ask.action === 'album-add') return reply_(albumAdd_(name, ask));
    if (ask.action === 'album-photo') return reply_(albumPhoto_(ask));
    if (ask.action === 'album-remove') return reply_(locked_(() => albumRemove_(name, ask)));
    if (ask.action === 'board') return reply_({ messages: messages_().slice(-200) });
    if (ask.action === 'save') {
      const saved = locked_(() => save_(name, ask.image));
      if (saved.message) tell_(saved.message);
      return reply_(saved);
    }
    if (ask.action === 'banner') return reply_({ image: banner_(String(ask.who || '')) });
    if (ask.action === 'remove') return reply_(locked_(() => { clear_(name); return { ok: true }; }));
    if (ask.action === 'post') {
      const posted = locked_(() => post_(name, ask));
      if (posted.message) tell_(posted.message);
      return reply_(posted);
    }
    if (ask.action === 'push-key') return reply_({ key: locked_(pushKeys_).open });
    if (ask.action === 'push-on') return reply_(phoneOn_(name, ask));
    if (ask.action === 'push-off') return reply_(phoneOff_(ask));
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
  if (!last || Date.now() - last.at > 10 * 60 * 1000) return { ok: true, message: add_({ by: name, event: 'photo' }) };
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
  keepBoard_(all);
  return message;
}
function keepBoard_(all) {
  const kept = all.slice(-KEEP_MESSAGES);
  boardFile_(true).setContent(JSON.stringify(kept));
  remember_(kept);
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

// ---- Players ----
// The sheet is read when it changes and remembered as the "players" property, so signing in stays fast.
let league;
function league_() {
  if (!league) {
    const props = PropertiesService.getScriptProperties();
    const saved = props.getProperty('players');
    league = saved ? JSON.parse(saved) : FIRST_PLAYERS.map((p) => ({ name: p[0], code: props.getProperty('code-' + id_(p[0])) || '' }));
  }
  return league;
}
function names_() { return league_().map((p) => p.name); }
function code_(name) { return (league_().find((p) => p.name === name) || {}).code; }

function book_(create) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('book');
  if (id) {
    try { if (!DriveApp.getFileById(id).isTrashed()) return SpreadsheetApp.openById(id); } catch (err) { console.error(err); }
  }
  if (!create) return null;
  const known = league_();
  const birthdays = {};
  FIRST_PLAYERS.forEach((p) => { birthdays[p[0]] = p[1]; });
  const book = SpreadsheetApp.create("Bowlin' Boys players"); // lands in My Drive, where only you can see it
  const sheet = book.getSheets()[0];
  const rows = known.map((p) => [p.name, p.month ? MONTHS[p.month - 1] + ' ' + p.day : birthdays[p.name] || '', p.code, '', '']);
  sheet.getRange(1, 1, 500, 5).setNumberFormat('@'); // plain text, so "May 25" stays as typed
  sheet.getRange(1, 1, rows.length + 1, 5).setValues([['Name', 'Birthday', 'Code', 'Status', 'Birthday banner']].concat(rows));
  sheet.getRange(1, 1, 1, 5).setFontWeight('bold');
  sheet.setFrozenRows(1);
  sheet.setColumnWidths(1, 3, 130);
  sheet.setColumnWidths(4, 2, 340);
  props.setProperty('book', book.getId());
  return book;
}
function playersChanged() { locked_(sync_); }

// Reads the sheet, makes up missing codes, and writes back how each row came out
function sync_() {
  const book = book_(false);
  if (!book) return;
  const sheet = book.getSheets()[0];
  const rows = sheet.getDataRange().getDisplayValues().slice(1);
  const found = [];
  const banners = bannerFiles_();
  const typed = rows.map((r) => plain_(r[2])).filter(Boolean);
  rows.forEach((row, i) => {
    const name = String(row[0]).trim();
    const write = (column, text) => { if (String(row[column - 1] || '') !== text) sheet.getRange(i + 2, column).setValue(text); };
    if (!name) { write(4, ''); write(5, ''); return; }
    const stop = (why) => { write(4, why); write(5, ''); };
    if (!/[a-z0-9]/i.test(name) || name.length > 30) return stop("Can't use this name. Keep it to letters and numbers, 30 at most.");
    if (found.some((p) => id_(p.name) === id_(name))) return stop('This name is already in the list. Add an initial, like "' + name + ' B".');
    let code = String(row[2]).trim();
    if (!code) {
      do { code = plain_(name).slice(0, 12) + Math.floor(100 + Math.random() * 900); } while (typed.indexOf(code) >= 0);
      typed.push(code);
      write(3, code);
    }
    if (plain_(code).length < 4) return stop('That code is too short. Clear it to get a new one.');
    if (found.some((p) => plain_(p.code) === plain_(code))) return stop('Someone else has this code. Clear it to get a new one.');
    const born = birthday_(row[1]);
    found.push(Object.assign({ name: name, code: code }, born || {}));
    write(4, born ? 'Ready. Birthday ' + MONTHS[born.month - 1] + ' ' + born.day : String(row[1]).trim() ? "Can sign in, but the birthday isn't clear. Write it like May 25" : 'Ready. No birthday yet');
    const file = banners.find((f) => bannerFor_(f, name));
    write(5, !file ? 'Uses profile pic. For a banner, add a photo called "' + name + ' birthday" to the Drive folder'
      : goodBanner_(file) ? 'Ready: ' + file.getName() : 'Needs to be a JPEG or PNG under 2 MB: ' + file.getName());
  });
  if (!found.length) return; // an emptied sheet doesn't lock everyone out
  PropertiesService.getScriptProperties().setProperty('players', JSON.stringify(found));
  league = found;
}

// ---- Birthdays ----
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// "May 25", "25 May", "5/25", with or without a year
function birthday_(typed) {
  const text = String(typed || '').trim().toLowerCase();
  const at = (word) => MONTHS.findIndex((m) => m.slice(0, 3).toLowerCase() === word.slice(0, 3)) + 1;
  let m = text.match(/^([a-z]{3,})\.?\s*(\d{1,2})(?!\d)/), month = 0, day = 0;
  if (m) { month = at(m[1]); day = Number(m[2]); }
  else if ((m = text.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3,})/))) { month = at(m[2]); day = Number(m[1]); }
  else if ((m = text.match(/^(\d{1,2})[\/.-](\d{1,2})(?!\d)/))) { month = Number(m[1]); day = Number(m[2]); }
  const real = month >= 1 && month <= 12 && day >= 1 && day <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return real ? { month: month, day: day } : null;
}
function now_() {
  const n = Utilities.formatDate(new Date(), ZONE, 'yyyy-M-d-H').split('-').map(Number);
  return { year: n[0], month: n[1], day: n[2], hour: n[3] };
}
// Whose birthday is so many days from now? February 29 is kept on the 28th in other years.
function birthdaysIn_(days, now) {
  const on = new Date(Date.UTC(now.year, now.month - 1, now.day + days));
  const month = on.getUTCMonth() + 1, day = on.getUTCDate(), year = on.getUTCFullYear();
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return league_().filter((p) => p.month === month && (p.day === day || (month === 2 && day === 28 && p.day === 29 && !leap)))
    .map((p) => ({ name: p.name, date: MONTHS[month - 1] + ' ' + day, key: year + ':' + id_(p.name) + ':' + days }));
}
function nextBirthday_() {
  const now = now_();
  for (let d = 0; d < 366; d++) {
    const who = birthdaysIn_(d, now);
    if (who.length) return who.map((w) => w.name).join(' and ') + ' on ' + who[0].date;
  }
  return '';
}
function everyFiveMinutes() {
  const news = locked_(() => birthdays_().concat(hourly_()));
  news.forEach((n) => { try { push_(livePhones_().filter(n.to), n.say); } catch (err) { console.error(err); } });
}
// Works out what is due, notes it as done, and posts the banner. Each one goes out once.
function birthdays_() {
  const props = PropertiesService.getScriptProperties();
  const now = now_();
  const done = JSON.parse(props.getProperty('birthdays-done') || '[]');
  const due = [];
  [0, 1, 7].forEach((days) => {
    if (days && now.hour < HEADS_UP_HOUR) return;
    birthdaysIn_(days, now).forEach((b) => { if (done.indexOf(b.key) < 0) { done.push(b.key); due.push({ days: days, name: b.name, date: b.date }); } });
  });
  if (!due.length) return [];
  props.setProperty('birthdays-done', JSON.stringify(done.slice(-60)));
  const news = [];
  due.forEach((b) => {
    const others = (p) => p.name !== b.name;
    if (b.days) {
      news.push({ to: others, say: { title: '🎂 ' + b.name + "'s birthday", body: (b.days === 1 ? 'Tomorrow, ' : 'One week from today, ') + b.date + '.' } });
      return;
    }
    add_({ by: '', event: 'birthday', who: b.name });
    news.push({ to: others, say: { title: "🎂 It's " + b.name + "'s birthday!", body: 'Say happy birthday on the message board.', count: 1 } });
    news.push({ to: (p) => p.name === b.name, say: { title: '🎂 Happy birthday, ' + b.name + '!', body: "The boys have something for you on the message board.", count: 1 } });
  });
  return news;
}
// Birthday banners: a photo in the Drive folder called "Coop birthday" (or "Coop birthday 2027", and so on)
function bannerFiles_() {
  const files = folder_().getFiles();
  const list = [];
  while (files.hasNext()) { const f = files.next(); if (/birthday/i.test(f.getName())) list.push(f); }
  return list;
}
function bannerFor_(file, name) { return id_(file.getName()).indexOf(id_(name) + '-birthday') === 0; }
function goodBanner_(file) { return /^image\/(jpeg|png)$/.test(file.getMimeType()) && file.getSize() <= MAX_BANNER; }
function banner_(name) {
  if (names_().indexOf(name) < 0) return '';
  const file = bannerFiles_().find((f) => bannerFor_(f, name) && goodBanner_(f));
  return file ? 'data:' + file.getMimeType() + ';base64,' + Utilities.base64Encode(file.getBlob().getBytes()) : '';
}

// ---- Uploads: score sheets and week photos ----
// Both are kept in the Drive folder, in "Score sheets" and "Week photos". A week is written like "s1-iv".
const CAPTAIN = 'Matt';               // hears about new score sheets, and can remove any photo
// Starts Claude's score check the moment a sheet arrives. Its key is private: it goes in Project Settings >
// Script Properties under the name "wake-key", never in this file.
const WAKE_URL = '';
const MAX_UPLOAD = 4 * 1024 * 1024;   // bytes
const MAX_THUMB = 60 * 1024;
const MAX_ALBUM = 150;                // photos per week

function week_(key) {
  const m = String(key || '').match(/^s(\d{1,2})-([ivxlc]{1,8})$/);
  return m ? { key: m[0], name: 'Week ' + m[2].toUpperCase() + ', Season ' + m[1], short: 'Week ' + m[2].toUpperCase() } : null;
}
function jpeg_(text, max) {
  const data = String(text || '');
  if (!data || data.length > max * 1.4) return null;
  const bytes = Utilities.base64Decode(data);
  return (bytes[0] & 255) === 0xff && (bytes[1] & 255) === 0xd8 && (bytes[2] & 255) === 0xff && bytes.length <= max ? bytes : null;
}
function inside_(name) {
  const found = folder_().getFoldersByName(name);
  return found.hasNext() ? found.next() : folder_().createFolder(name);
}
function list_(folder, name) { // a small list kept as a file
  const files = folder.getFilesByName(name);
  const file = files.hasNext() ? files.next() : null;
  return {
    items: file ? JSON.parse(file.getBlob().getDataAsString() || '[]') : [],
    save(items) { const text = JSON.stringify(items); if (file) file.setContent(text); else folder.createFile(name, text, 'application/json'); },
  };
}
// How much each player has sent in, for their badges
function uploads_() { return JSON.parse(PropertiesService.getScriptProperties().getProperty('uploads') || '{}'); }
function count_(name, change) {
  const all = uploads_();
  all[name] = Object.assign({ sheets: [], photos: 0 }, all[name]);
  change(all[name]);
  PropertiesService.getScriptProperties().setProperty('uploads', JSON.stringify(all));
}

function sheetAdd_(name, ask) {
  const week = week_(ask.week);
  const bytes = jpeg_(ask.image, MAX_UPLOAD);
  if (!week) return { error: 'Pick a week first.' };
  if (!bytes) return { error: "That photo couldn't be read. Try a different one." };
  const part = Math.min(Math.max(Number(ask.part) || 1, 1), 20), of = Math.min(Math.max(Number(ask.of) || 1, part), 20);
  const place = String(ask.place || '').replace(/[^\w ,.'&-]/g, '').trim().slice(0, 80);
  const folder = inside_('Score sheets');
  const day = Utilities.formatDate(new Date(), ZONE, 'yyyy-MM-dd HH.mm');
  const title = [week.name, of > 1 ? part + ' of ' + of : '', place, 'from ' + name, day].filter(Boolean).join(' - ') + '.jpg';
  folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', title));
  if (part < of) return { ok: true };
  locked_(() => {
    const log = list_(folder, 'sheets.json');
    log.save(log.items.concat({ week: week.key, by: name, at: Date.now(), place: place, photos: of }).slice(-200));
    count_(name, (c) => { if (c.sheets.indexOf(week.key) < 0) c.sheets.push(week.key); });
    add_({ by: name, event: 'sheet', week: week.key });
  });
  const others = { title: name, body: 'sent in the ' + week.short + ' scores 📋', count: 1 };
  const reading = wake_(week, name);
  const captain = { title: '📋 ' + week.short + ' scores are in', body: name + (reading ? ' uploaded the sheet. Claude is reading it now and will send you the scores to approve.' : ' uploaded the sheet. Ready to be added.'), count: 1 };
  quietly_(() => {
    push_(livePhones_().filter((p) => p.name !== name && p.name !== CAPTAIN), others);
    push_(livePhones_().filter((p) => p.name === CAPTAIN), captain);
  });
  return { ok: true };
}
// Once per week of scores in any 10 minutes, so a few uploads in a row start one check, not several
function wake_(week, name) {
  const key = PropertiesService.getScriptProperties().getProperty('wake-key');
  if (!WAKE_URL || !key) return false;
  const cache = CacheService.getScriptCache();
  if (cache.get('woke-' + week.key)) return true;
  try {
    const answer = UrlFetchApp.fetch(WAKE_URL, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + key.trim(), 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01' },
      payload: JSON.stringify({ text: 'A score sheet was just uploaded for ' + week.name + ' by ' + name + '.' }),
    });
    if (answer.getResponseCode() !== 200) { console.error('Score check not started: ' + answer.getResponseCode() + ' ' + answer.getContentText().slice(0, 200)); return false; }
    cache.put('woke-' + week.key, '1', 600);
    return true;
  } catch (err) { console.error(err); return false; }
}
// Run this by hand to see whether the score check can be started
function testScoreCheck() {
  const ok = wake_({ key: 'test-' + Date.now(), name: 'a connection test (no new sheet)' }, CAPTAIN);
  console.log(ok ? 'It works: a score check was started. It will find nothing new and stop.' : 'Not connected. Check that wake-key is in Script Properties, then look at the error above.');
}
function sheets_() {
  return list_(inside_('Score sheets'), 'sheets.json').items.map((s) => ({ week: s.week, by: s.by, at: s.at }));
}

function albumName_(week) { return 'album-' + week.key + '.json'; }
function album_(ask) {
  const week = week_(ask.week);
  if (!week) return { photos: [] };
  return { photos: list_(inside_('Week photos'), albumName_(week)).items.map((p) => ({ id: p.id, by: p.by, at: p.at, thumb: p.thumb })) };
}
function albumAdd_(name, ask) {
  const week = week_(ask.week);
  const bytes = jpeg_(ask.image, MAX_UPLOAD);
  if (!week || !bytes || !jpeg_(ask.thumb, MAX_THUMB)) return { error: "That photo couldn't be read. Try a different one." };
  const folder = inside_('Week photos');
  if (list_(folder, albumName_(week)).items.length >= MAX_ALBUM) return { error: 'This week is full. Remove a photo first.' };
  const day = Utilities.formatDate(new Date(), ZONE, 'yyyy-MM-dd HH.mm.ss');
  const file = folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', week.name + ' - from ' + name + ' - ' + day + '.jpg'));
  const photo = { id: Utilities.getUuid().slice(0, 8), by: name, at: Date.now(), file: file.getId(), thumb: ask.thumb };
  const first = locked_(() => {
    const album = list_(folder, albumName_(week));
    album.save(album.items.concat(photo));
    count_(name, (c) => { c.photos++; });
    // Several photos in a row share one line on the board
    const all = messages_();
    const last = all.filter((m) => m.event === 'album' && m.by === name && m.week === week.key).pop();
    if (last && Date.now() - last.at < 30 * 60 * 1000) { last.n++; keepBoard_(all); return false; }
    add_({ by: name, event: 'album', week: week.key, n: 1 });
    return true;
  });
  if (first) quietly_(() => push_(livePhones_().filter((p) => p.name !== name), { title: name, body: 'added photos to ' + week.short + ' 📸', count: 1 }));
  return { photo: { id: photo.id, by: name, at: photo.at, thumb: photo.thumb } };
}
function albumPhoto_(ask) {
  const week = week_(ask.week);
  const photo = week && list_(inside_('Week photos'), albumName_(week)).items.find((p) => p.id === ask.id);
  if (!photo) return { error: 'This photo is gone.' };
  return { image: Utilities.base64Encode(DriveApp.getFileById(photo.file).getBlob().getBytes()) };
}
function albumRemove_(name, ask) {
  const week = week_(ask.week);
  if (!week) return { error: 'This photo is gone.' };
  const album = list_(inside_('Week photos'), albumName_(week));
  const photo = album.items.find((p) => p.id === ask.id);
  if (!photo) return { ok: true };
  if (photo.by !== name && name !== CAPTAIN) return { error: 'Only ' + photo.by + ' can remove this one.' };
  album.save(album.items.filter((p) => p.id !== ask.id));
  count_(photo.by, (c) => { c.photos = Math.max(c.photos - 1, 0); });
  try { DriveApp.getFileById(photo.file).setTrashed(true); } catch (err) { console.error(err); }
  return { ok: true };
}
function quietly_(job) { try { job(); } catch (err) { console.error(err); } } // a problem with alerts never stops an upload

// ---- News from the site ----
function hourly_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('hourly')) return [];
  cache.put('hourly', '1', 55 * 60);
  try { return news_(); } catch (err) { console.error(err); return []; } // the site couldn't be reached: next hour
}
// Reads the site's news list (scores/news.json): new scores, milestones, streaks and so on.
// Anything that wasn't there before goes on the board and out as a notification.
function news_() {
  const page = UrlFetchApp.fetch(SITE + 'scores/news.json?' + Date.now(), { muteHttpExceptions: true });
  if (page.getResponseCode() !== 200) return [];
  const items = JSON.parse(page.getContentText()).slice(0, 60);
  if (!items.length) return [];
  const props = PropertiesService.getScriptProperties();
  const before = props.getProperty('news');
  const known = JSON.parse(before || '[]');
  const fresh = items.filter((x) => x.id && known.indexOf(x.id) < 0);
  if (!fresh.length) return [];
  props.setProperty('news', JSON.stringify(known.concat(fresh.map((x) => String(x.id).slice(0, 60))).slice(-120)));
  if (!before) return []; // first look: what's already there isn't news
  fresh.forEach((x) => {
    if (!x.post) return;
    const post = { by: '', event: String(x.post.event).slice(0, 20) };
    if (x.post.who) post.who = String(x.post.who).slice(0, 30);
    if (x.post.text) post.text = String(x.post.text).slice(0, 300);
    if (x.post.n) post.n = Number(x.post.n);
    add_(post);
  });
  return fresh.filter((x) => x.say).map((x) => ({
    to: (p) => x.to === 'all' || p.name === x.to,
    say: { title: String(x.say.title).slice(0, 80), body: String(x.say.body).slice(0, 300), count: Number(x.say.count) || 0 },
  }));
}

// ---- Notifications ----
// Web push straight to Apple, Google, Mozilla or Microsoft, with no outside service. Each phone that turns
// notifications on is kept as a "phone-..." script property. Apple and the others only accept messages that are
// signed and encrypted, and Apps Script has no tool for that, so the maths is below.
const SITE = 'https://satorxrotas.github.io/bowlinboys/';
const PUSH_HOSTS = /^https:\/\/([\w-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\/[\w\-.~:\/?=&%+]+$/;
const MAX_PHONES = 8; // per player

function phoneOn_(name, ask) {
  const sub = ask.sub || {};
  const keys = sub.keys || {};
  const endpoint = String(sub.endpoint || '');
  if (!PUSH_HOSTS.test(endpoint) || endpoint.length > 1500) return { error: "This browser's notifications aren't supported." };
  const phone = { name: name, pass: ask.token, endpoint: endpoint, key: String(keys.p256dh || ''), auth: String(keys.auth || ''), at: Date.now() };
  if (unb64_(phone.auth).length !== 16 || !point_(unb64_(phone.key))) return { error: "This browser's notifications aren't supported." };
  const props = PropertiesService.getScriptProperties();
  props.setProperty(phoneKey_(endpoint), JSON.stringify(phone));
  phones_().filter((p) => p.name === name).sort((a, b) => b.at - a.at).slice(MAX_PHONES)
    .forEach((p) => props.deleteProperty(phoneKey_(p.endpoint)));
  if (!ask.hello) return { ok: true };
  const sent = push_([phone], { title: "Bowlin' Boys", body: "You're in, " + name + '. New messages will show up here.' })[0];
  return sent === 201 || sent === 200 || sent === 202 ? { ok: true } : { error: "Apple or Google didn't accept the notification (" + sent + ').' };
}
function phoneOff_(ask) {
  const key = phoneKey_(String(ask.endpoint || ''));
  PropertiesService.getScriptProperties().deleteProperty(key);
  return { ok: true };
}
function phoneKey_(endpoint) { return 'phone-' + b64_(sha_(text_(endpoint))).slice(0, 24); }
function phones_() {
  const all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all).filter((k) => k.indexOf('phone-') === 0).map((k) => JSON.parse(all[k]));
}
// Phones whose player is still signed in
function livePhones_() { return phones_().filter((p) => whoIs_({ token: p.pass }) === p.name); }
// A new message: tell everyone except the person who wrote it. A problem here never stops the message.
function tell_(message) {
  try {
    const body = message.event === 'photo' ? 'added a profile pic' : message.sticker ? 'sent ' + message.sticker : message.text.slice(0, 300);
    push_(livePhones_().filter((p) => p.name !== message.by), { title: message.by, body: body, count: 1 });
  } catch (err) { console.error(err); }
}
// Sends to each phone and returns the answers (201 means accepted). Phones that are gone are forgotten.
function push_(phones, news) {
  if (!phones.length) return [];
  const body = text_(JSON.stringify(news));
  const answers = UrlFetchApp.fetchAll(phones.map((p) => ({
    url: p.endpoint,
    method: 'post',
    contentType: 'application/octet-stream',
    headers: { Authorization: pass_(p.endpoint.match(/^https:\/\/[^\/]+/)[0]), 'Content-Encoding': 'aes128gcm', TTL: '86400', Urgency: 'high' },
    payload: signed_(seal_(body, unb64_(p.key), unb64_(p.auth))),
    muteHttpExceptions: true,
  })));
  return answers.map((answer, i) => {
    const code = answer.getResponseCode();
    if (code === 404 || code === 410) PropertiesService.getScriptProperties().deleteProperty(phoneKey_(phones[i].endpoint));
    else if (code >= 300) console.error('Push refused: ' + code + ' ' + answer.getContentText().slice(0, 200));
    return code;
  });
}
// The signature that proves a notification comes from this site. Made once, then reused for 6 hours.
function pass_(host) {
  const cache = CacheService.getScriptCache();
  const saved = cache.get('pass-' + host);
  if (saved) return saved;
  const keys = pushKeys_();
  const part = (o) => b64_(text_(JSON.stringify(o)));
  const claim = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: host, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE });
  const pass = 'vapid t=' + claim + '.' + b64_(sign_(sha_(text_(claim)), keys.secret)) + ', k=' + keys.open;
  cache.put('pass-' + host, pass, 6 * 3600);
  return pass;
}
// This site's own key pair, made the first time and kept in the script's private storage
function pushKeys_() {
  const props = PropertiesService.getScriptProperties();
  const read = () => JSON.parse(props.getProperty('push-keys') || 'null');
  let keys = read();
  if (!keys) {
    const pair = pair_();
    keys = { secret: hex_(pair.secret), open: b64_(pair.open) };
    props.setProperty('push-keys', JSON.stringify(keys));
  }
  return { secret: big_(keys.secret), open: keys.open };
}
function pushCheck_() {
  const host = 'https://web.push.apple.com';
  const pass = pass_(host);
  const pair = pair_();
  seal_(text_('test'), pair.open, random_().slice(0, 16));
  const answer = UrlFetchApp.fetch(host + '/test', { method: 'post', headers: { Authorization: pass, TTL: '60' }, muteHttpExceptions: true });
  console.log('Notifications: ready. Apple answered (' + answer.getResponseCode() + ' is fine, this was only a knock on the door).');
}

// -- Encryption for one phone (RFC 8291, aes128gcm) --
function seal_(body, theirKey, auth, test) {
  const mine = (test && test.pair) || pair_();
  const salt = (test && test.salt) || random_().slice(0, 16);
  const shared = bytes_(multiply_(point_(theirKey), mine.secret)[0]);
  const one = [1];
  const ikm = hmac_(hmac_(auth, shared), text_('WebPush: info').concat([0], theirKey, mine.open, one));
  const prk = hmac_(salt, ikm);
  const key = hmac_(prk, text_('Content-Encoding: aes128gcm').concat([0], one)).slice(0, 16);
  const nonce = hmac_(prk, text_('Content-Encoding: nonce').concat([0], one)).slice(0, 12);
  return salt.concat([0, 0, 16, 0, 65], mine.open, gcm_(key, nonce, body.concat([2])));
}
// AES-128-GCM
function gcm_(key, nonce, plain) {
  const box = aesBox_();
  const rounds = key.slice();
  for (let i = 16, r = 1; i < 176; i += 4) {
    let t = rounds.slice(i - 4, i);
    if (i % 16 === 0) { t = [box[t[1]] ^ r, box[t[2]], box[t[3]], box[t[0]]]; r = (r << 1) ^ (r & 128 ? 0x11b : 0); }
    for (let j = 0; j < 4; j++) rounds.push(rounds[i - 16 + j] ^ t[j]);
  }
  const twice = (x) => ((x << 1) ^ (x & 128 ? 0x11b : 0)) & 255;
  const block = (input) => {
    let s = input.map((x, i) => x ^ rounds[i]);
    for (let round = 1; round <= 10; round++) {
      const t = s.map((x, i) => box[s[(i + 4 * (i % 4)) % 16]]);
      s = t;
      if (round < 10) {
        s = t.map((x, i) => {
          const c = i - (i % 4);
          const a = t[i], b = t[c + ((i + 1) % 4)];
          return twice(a) ^ twice(b) ^ b ^ t[c + ((i + 2) % 4)] ^ t[c + ((i + 3) % 4)];
        });
      }
      s = s.map((x, i) => x ^ rounds[round * 16 + i]);
    }
    return s;
  };
  const counter = (n) => nonce.concat([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const out = [];
  for (let i = 0; i < plain.length; i += 16) {
    const pad = block(counter(2 + i / 16));
    for (let j = i; j < Math.min(i + 16, plain.length); j++) out.push(plain[j] ^ pad[j - i]);
  }
  // The seal at the end, so nothing can be changed on the way
  const words = (b) => [0, 4, 8, 12].map((i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0);
  const h = words(block(counter(0).map(() => 0)));
  const bits = out.length * 8;
  const padded = out.concat(new Array((16 - (out.length % 16)) % 16).fill(0), new Array(12).fill(0), [(bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255]);
  let y = [0, 0, 0, 0];
  for (let i = 0; i < padded.length; i += 16) {
    const x = words(padded.slice(i, i + 16)).map((w, k) => (w ^ y[k]) >>> 0);
    let z = [0, 0, 0, 0];
    let v = h.slice();
    for (let bit = 0; bit < 128; bit++) {
      if ((x[bit >> 5] >>> (31 - (bit & 31))) & 1) z = z.map((w, k) => (w ^ v[k]) >>> 0);
      const low = v[3] & 1;
      v = v.map((w, k) => ((w >>> 1) | (k ? (v[k - 1] & 1) << 31 : 0)) >>> 0);
      if (low) v[0] = (v[0] ^ 0xe1000000) >>> 0;
    }
    y = z;
  }
  const first = block(counter(1));
  const tag = [].concat.apply([], y.map((w) => [(w >>> 24) & 255, (w >>> 16) & 255, (w >>> 8) & 255, w & 255])).map((x, i) => x ^ first[i]);
  return out.concat(tag);
}
function aesBox_() {
  const box = new Array(256);
  let p = 1, q = 1;
  do {
    p = (p ^ (p << 1) ^ (p & 128 ? 0x11b : 0)) & 255;
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9;
    const turn = (x, n) => ((x << n) | (x >> (8 - n))) & 255;
    box[p] = q ^ turn(q, 1) ^ turn(q, 2) ^ turn(q, 3) ^ turn(q, 4) ^ 0x63;
  } while (p !== 1);
  box[0] = 0x63;
  return box;
}

// -- The P-256 curve --
let curve;
function curve_() {
  if (!curve) {
    const n = (h) => BigInt('0x' + h);
    curve = {
      p: n('ffffffff00000001000000000000000000000000ffffffffffffffffffffffff'),
      n: n('ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'),
      b: n('5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'),
      g: [n('6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), n('4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')],
      zero: BigInt(0), one: BigInt(1), two: BigInt(2), three: BigInt(3), four: BigInt(4), eight: BigInt(8),
    };
  }
  return curve;
}
function mod_(a, m) { const r = a % m; return r < curve_().zero ? r + m : r; }
function invert_(a, m) {
  const c = curve_();
  let x = mod_(a, m), y = m, u = c.one, v = c.zero;
  while (x > c.one) { const q = y / x; const t = y - q * x; y = x; x = t; const w = v - q * u; v = u; u = w; }
  return mod_(u, m);
}
// point x number, in coordinates that need only one division at the end
function multiply_(point, k) {
  const c = curve_(), p = c.p;
  const double = (a) => {
    if (!a || a[1] === c.zero) return null;
    const zz = (a[2] * a[2]) % p, yy = (a[1] * a[1]) % p, s = (c.four * a[0] * yy) % p;
    const m = mod_(c.three * (a[0] - zz) * (a[0] + zz), p), x = mod_(m * m - c.two * s, p);
    return [x, mod_(m * (s - x) - c.eight * yy * yy, p), (c.two * a[1] * a[2]) % p];
  };
  const add = (a, b) => { // b has z = 1
    if (!a) return [b[0], b[1], c.one];
    const zz = (a[2] * a[2]) % p, u = (b[0] * zz) % p, s = (((b[1] * zz) % p) * a[2]) % p;
    const h = mod_(u - a[0], p), r = mod_(s - a[1], p);
    if (h === c.zero) return r === c.zero ? double(a) : null;
    const hh = (h * h) % p, hhh = (hh * h) % p, v = (a[0] * hh) % p, x = mod_(r * r - hhh - c.two * v, p);
    return [x, mod_(r * (v - x) - a[1] * hhh, p), (a[2] * h) % p];
  };
  let sum = null;
  for (const bit of k.toString(2)) {
    sum = double(sum);
    if (bit === '1') sum = add(sum, point);
  }
  const z = invert_(sum[2], p), zz = (z * z) % p;
  return [(sum[0] * zz) % p, (((sum[1] * zz) % p) * z) % p];
}
// 65 bytes to a point, or null if it isn't on the curve
function point_(bytes) {
  const c = curve_();
  if (bytes.length !== 65 || bytes[0] !== 4) return null;
  const x = big_(hexOf_(bytes.slice(1, 33))), y = big_(hexOf_(bytes.slice(33)));
  if (x >= c.p || y >= c.p) return null;
  return mod_(y * y - (x * x * x - c.three * x + c.b), c.p) === c.zero ? [x, y] : null;
}
function pair_() {
  const c = curve_();
  let secret;
  do { secret = big_(hexOf_(random_())); } while (secret === c.zero || secret >= c.n);
  return { secret: secret, open: open_(secret) };
}
function open_(secret) { const q = multiply_(curve_().g, secret); return [4].concat(bytes_(q[0]), bytes_(q[1])); }
// ECDSA, with the one-time number worked out from the message and the key (RFC 6979)
function sign_(hash, secret) {
  const c = curve_();
  const z = big_(hexOf_(hash));
  const seed = bytes_(secret).concat(bytes_(z % c.n));
  let v = new Array(32).fill(1), k = new Array(32).fill(0);
  k = hmac_(k, v.concat([0], seed)); v = hmac_(k, v);
  k = hmac_(k, v.concat([1], seed)); v = hmac_(k, v);
  for (;;) {
    v = hmac_(k, v);
    const t = big_(hexOf_(v));
    if (t > c.zero && t < c.n) {
      const r = multiply_(c.g, t)[0] % c.n;
      const s = mod_(invert_(t, c.n) * (z + r * secret), c.n);
      if (r !== c.zero && s !== c.zero) return bytes_(r).concat(bytes_(s));
    }
    k = hmac_(k, v.concat([0])); v = hmac_(k, v);
  }
}

// -- Bytes. Google's own tools use -128 to 127, everything here uses 0 to 255. --
function signed_(bytes) { return bytes.map((b) => (b > 127 ? b - 256 : b)); }
function plainBytes_(bytes) { return Array.from(bytes, (b) => b & 255); }
function sha_(bytes) { return plainBytes_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed_(bytes))); }
function hmac_(key, bytes) { return plainBytes_(Utilities.computeHmacSha256Signature(signed_(bytes), signed_(key))); }
function random_() { return sha_(text_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid())); }
function text_(string) { return plainBytes_(Utilities.newBlob(string).getBytes()); }
function b64_(bytes) { return Utilities.base64EncodeWebSafe(signed_(bytes)).replace(/=+$/, ''); }
function unb64_(string) {
  if (!/^[\w-]{4,120}=*$/.test(string)) return [];
  const bare = string.replace(/=+$/, '');
  return plainBytes_(Utilities.base64DecodeWebSafe(bare + '==='.slice((bare.length + 3) % 4)));
}
function hex_(big) { const h = big.toString(16); return '0'.repeat(64 - h.length) + h; }
function hexOf_(bytes) { return bytes.map((b) => (b + 256).toString(16).slice(1)).join(''); }
function big_(hex) { return BigInt('0x' + hex); }
function bytes_(big) { return hex_(big).match(/../g).map((h) => parseInt(h, 16)); }

// ---- Helpers ----
// One change at a time, so two people posting at once can't overwrite each other
function locked_(job) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return job(); } finally { lock.releaseLock(); }
}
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
function plain_(code) { return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function fileName_(name) { return name + ' - Bowlin Boys profile photo.jpg'; }
function id_(name) { return name.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
function reply_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
