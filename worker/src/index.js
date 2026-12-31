// Bowlin' Boys players service (Cloudflare Worker + D1).
// Player codes live in the PLAYER_CODES secret, e.g. {"joe":"ABC123"}. Never put them in this repo.
const MAX_BYTES = 400 * 1024;
const WINDOW = 15 * 60; // seconds
const TRIES_PER_VISITOR = 8;  // wrong codes per window, from one connection
const TRIES_PER_PLAYER = 40;  // wrong codes per window, against one player

const now = () => Math.floor(Date.now() / 1000);

async function sameCode(a, b) {
  const digest = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [x, y] = (await Promise.all([digest(a), digest(b)])).map((d) => new Uint8Array(d));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// Returns null when the code is right, or the refusal to send back
async function checkCode(request, env, id) {
  const codes = JSON.parse(env.PLAYER_CODES || '{}');
  const visitor = `v:${request.headers.get('cf-connecting-ip') ?? 'local'}`;
  const player = `p:${id}`;
  const since = now() - WINDOW;
  const { results } = await env.DB.prepare('SELECT who, COUNT(*) AS n FROM misses WHERE who IN (?, ?) AND at > ? GROUP BY who')
    .bind(visitor, player, since).all();
  const n = Object.fromEntries(results.map((r) => [r.who, r.n]));
  if ((n[visitor] ?? 0) >= TRIES_PER_VISITOR || (n[player] ?? 0) >= TRIES_PER_PLAYER) {
    return { status: 429, error: 'Too many wrong codes. Try again in 15 minutes.' };
  }
  const given = (request.headers.get('x-player-code') ?? '').trim().toUpperCase();
  const expected = Object.hasOwn(codes, id) ? String(codes[id]).toUpperCase() : '';
  if (expected && given && (await sameCode(given, expected))) return null;
  const add = env.DB.prepare('INSERT INTO misses (who, at) VALUES (?, ?)');
  await env.DB.batch([add.bind(visitor, now()), add.bind(player, now()),
    env.DB.prepare('DELETE FROM misses WHERE at < ?').bind(since)]);
  return { status: 403, error: "That code doesn't match this player." };
}

async function handle(request, env) {
  const url = new URL(request.url);
  const [, kind, rawId, extra] = url.pathname.split('/');
  const { method } = request;

  if (method === 'GET' && kind === 'players' && !rawId) {
    const { results } = await env.DB.prepare('SELECT id, updated FROM photos').all();
    return Response.json(Object.fromEntries(results.map((r) => [r.id, r.updated])), { headers: { 'cache-control': 'no-store' } });
  }
  const id = rawId ?? '';
  if (!['photo', 'check'].includes(kind) || extra !== undefined || !/^[a-z0-9-]{1,40}$/.test(id)) return Response.json({ error: 'Not found' }, { status: 404 });

  if (method === 'GET' && kind === 'photo') {
    const row = await env.DB.prepare('SELECT image FROM photos WHERE id = ?').bind(id).first();
    if (!row) return Response.json({ error: 'No photo' }, { status: 404 });
    return new Response(new Uint8Array(row.image), {
      headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' },
    });
  }

  const allowed = kind === 'check' ? ['POST'] : ['PUT', 'DELETE'];
  if (!allowed.includes(method)) return Response.json({ error: 'Not allowed' }, { status: 405 });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return Response.json({ error: 'That photo is too large.' }, { status: 413 });
  const refusal = await checkCode(request, env, id);
  if (refusal) return Response.json({ error: refusal.error }, { status: refusal.status });

  if (kind === 'check') return Response.json({ ok: true });
  if (method === 'DELETE') {
    await env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
    return Response.json({ ok: true });
  }
  const image = await request.arrayBuffer();
  const b = new Uint8Array(image);
  if (b.length > MAX_BYTES) return Response.json({ error: 'That photo is too large.' }, { status: 413 });
  if (!(b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)) return Response.json({ error: 'Photos must be JPEG.' }, { status: 415 });
  const updated = Date.now();
  await env.DB.prepare('INSERT INTO photos (id, image, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET image = ?2, updated = ?3')
    .bind(id, image, updated).run();
  return Response.json({ ok: true, updated });
}

export default {
  async fetch(request, env) {
    const cors = {
      'access-control-allow-origin': env.SITE_ORIGIN,
      'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'access-control-allow-headers': 'content-type, x-player-code',
      'access-control-max-age': '86400',
      vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res;
    try { res = await handle(request, env); }
    catch (err) { console.error(err); res = Response.json({ error: 'Something went wrong. Try again.' }, { status: 500 }); }
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  },
};
