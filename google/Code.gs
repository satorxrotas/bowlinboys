// Bowlin' Boys sign-in, profile photos, message board and notifications.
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
  pushCheck_();
}

// Nothing private here: photos and messages need a signed-in player
function doGet() {
  return reply_({ version: 3 });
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
// A new message: tell everyone except the person who wrote it. A problem here never stops the message.
function tell_(message) {
  try {
    const others = phones_().filter((p) => p.name !== message.by && whoIs_({ token: p.pass }) === p.name);
    push_(others, { title: message.by, body: message.sticker ? 'sent ' + message.sticker : message.text.slice(0, 300), count: 1 });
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
