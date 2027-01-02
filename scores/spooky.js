// Halloween on a canvas: a low orange moon with bats, ghosts drifting through, spiders on threads, webs and glowing pumpkins
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const CAST = {
  sky: { moon: 1, moonAt: [0.5, 0.42], ghosts: 5, spiders: 4, pumpkins: 5, bats: 7, size: 0.135, hop: 0.5 },
  card: { moon: 0.62, moonAt: [0.5, 0.5], ghosts: 3, spiders: 3, pumpkins: 4, bats: 4, size: 0.24, hop: 0.3 },
  full: { moon: 0.7, moonAt: [0.5, 0.42], ghosts: 11, spiders: 7, pumpkins: 6, bats: 12, size: 0.17, hop: 1, rush: 2.2 },
};

// Each emoji is drawn once, then stamped
const drawn = new Map();
function sprite(emoji) {
  if (drawn.has(emoji)) return drawn.get(emoji);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.font = '190px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  x.fillText(emoji, 128, 138);
  drawn.set(emoji, c);
  return c;
}

export function spooky(canvas, size = 'sky') {
  const cast = CAST[size];
  const rush = cast.rush ?? 1;
  const ctx = canvas.getContext('2d');
  let w, h, unit, frame = 0, last = 0, t = rand(3, 9), light = 0, on = false;
  const many = (n, make) => Array.from({ length: n }, (_, i) => make(i, n));
  const ghosts = many(cast.ghosts, (i, n) => ({ phase: i / n + rand(-0.04, 0.04), lap: rand(15, 22) / rush, y: 0.16 + 0.56 * ((i * 0.618) % 1), way: i % 2 ? 1 : -1, near: rand(0.75, 1.3), sway: rand(0, TAU) }));
  const spiders = many(cast.spiders, (i, n) => ({ x: [0.13, 0.87, 0.3, 0.72, 0.5, 0.05, 0.95][i % 7], drop: rand(0.24, 0.5), pace: rand(0.35, 0.6) * Math.sqrt(rush), phase: (i / n) * TAU, near: rand(0.42, 0.6) }));
  const pumpkins = many(cast.pumpkins, (i, n) => ({ x: (i + 0.5) / n + rand(-0.03, 0.03), near: i % 2 ? rand(0.8, 0.95) : rand(1.1, 1.3), phase: rand(0, TAU), pace: rand(1.7, 2.3) }));
  const bats = many(cast.bats, (i, n) => ({ phase: i / n, lap: rand(9, 14) / rush, y: rand(0.1, 0.5), way: i % 3 ? 1 : -1, near: rand(0.5, 1.1), flap: rand(11, 16), sway: rand(0, TAU) }));

  function stamp(emoji, x, y, s, turn = 0, alpha = 1, sx = 1, sy = 1) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha) * light;
    ctx.translate(x, y); ctx.rotate(turn); ctx.scale(sx, sy);
    ctx.drawImage(sprite(emoji), -s * 0.64, -s * 0.64, s * 1.28, s * 1.28);
    ctx.restore();
  }
  function glow(x, y, r, colour, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${colour},${alpha * light})`); g.addColorStop(1, `rgba(${colour},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function moon() {
    const x = w * cast.moonAt[0], y = h * cast.moonAt[1], r = Math.min(w * 0.4, h * (size === 'card' ? 0.4 : 0.31));
    glow(x, y, r * 2.3, '255,122,24', 0.34 * cast.moon);
    ctx.save();
    ctx.globalAlpha = light * cast.moon;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffd08a'); g.addColorStop(0.6, '#f0913a'); g.addColorStop(1, '#a8480f');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(120,46,8,0.22)';
    for (const [cx, cy, cr] of [[-0.42, 0.1, 0.2], [0.3, -0.42, 0.14], [0.46, 0.3, 0.24], [-0.1, 0.56, 0.13], [-0.2, -0.5, 0.1]]) { ctx.beginPath(); ctx.arc(x + cx * r, y + cy * r, cr * r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function bat(b) {
    const k = (b.phase + t / b.lap) % 1;
    const s = unit * 0.5 * b.near, x = (b.way > 0 ? k : 1 - k) * (w + s * 4) - s * 2;
    const y = h * b.y + Math.sin(t * 1.7 + b.sway) * h * 0.05, wing = Math.sin(t * b.flap + b.sway);
    ctx.save();
    ctx.globalAlpha = light;
    ctx.translate(x, y + wing * s * 0.08);
    ctx.rotate(Math.sin(t * 1.3 + b.sway) * 0.15);
    ctx.fillStyle = '#35204f'; ctx.strokeStyle = 'rgba(178,132,235,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.1);
    for (const d of [1, -1]) {
      const up = -s * 0.42 * wing;
      if (d < 0) ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(d * s * 0.1, -s * 0.24); ctx.lineTo(d * s * 0.14, -s * 0.06);
      ctx.quadraticCurveTo(d * s * 0.5, up - s * 0.3, d * s, up);
      ctx.quadraticCurveTo(d * s * 0.78, up * 0.6, d * s * 0.66, up * 0.5 + s * 0.16);
      ctx.quadraticCurveTo(d * s * 0.48, s * 0.02, d * s * 0.36, s * 0.16);
      ctx.quadraticCurveTo(d * s * 0.18, s * 0.06, 0, s * 0.28);
    }
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function ghost(g) {
    const k = (g.phase + t / g.lap) % 1;
    const s = unit * g.near, x = (g.way > 0 ? k : 1 - k) * (w + s * 2) - s;
    const y = h * g.y + Math.sin(t * 1.1 + g.sway) * h * 0.06;
    const seen = 0.62 + 0.34 * Math.sin(t * 0.9 + g.sway); // fades in and out as it goes
    glow(x, y, s, '190,205,255', 0.16 * seen);
    stamp('👻', x, y, s, Math.sin(t * 1.4 + g.sway) * 0.16 + g.way * 0.08, seen, 1, 1 + Math.sin(t * 2.2 + g.sway) * 0.05);
  }
  function spider(p) {
    const s = unit * p.near, swing = Math.sin(t * 0.8 + p.phase) * 0.07;
    const long = h * (p.drop * (0.55 + 0.45 * Math.sin(t * p.pace + p.phase)) + 0.05);
    const x = w * p.x + Math.sin(swing) * long, y = Math.cos(swing) * long;
    ctx.strokeStyle = `rgba(225,225,235,${0.4 * light})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(w * p.x, 0); ctx.lineTo(x, y - s * 0.3); ctx.stroke();
    glow(x, y, s * 0.9, '170,110,255', 0.34); // so the dark ones show up against the night
    stamp('🕷️', x, y, s, Math.PI + Math.sin(t * 5 + p.phase) * 0.08 - swing);
  }
  function pumpkin(p) {
    const s = unit * p.near, beat = Math.abs(Math.sin(t * p.pace + p.phase)), hop = beat * s * 0.5 * cast.hop;
    const squash = beat < 0.22 ? (0.22 - beat) * 0.5 * cast.hop : 0;
    const x = w * p.x, y = h - s * 0.5 - hop + s * squash * 0.5;
    glow(x, y, s * 1.5, '255,128,20', 0.3 + 0.1 * Math.sin(t * 13 + p.phase) * Math.sin(t * 7.3)); // candlelight
    stamp('🎃', x, y, s, Math.sin(t * p.pace + p.phase) * 0.12, 1, 1 + squash, 1 - squash);
  }
  function paint() {
    ctx.clearRect(0, 0, w, h);
    if (light <= 0) return;
    moon();
    const web = Math.min(w, h) * (size === 'card' ? 0.8 : 0.52);
    stamp('🕸️', web * 0.2, web * 0.2, web, -0.2 + Math.sin(t * 0.6) * 0.015, 0.42);
    stamp('🕸️', w - web * 0.2, web * 0.2, web, 0.3 + Math.sin(t * 0.5) * 0.015, 0.42);
    bats.forEach(bat);
    ghosts.forEach((g) => g.near < 1 && ghost(g));
    for (let i = 0; i < 4; i++) { // mist along the ground
      const r = Math.max(w * 0.34, h * 0.24);
      glow(((i * 0.31 + t * 0.018 * (i % 2 ? 1 : -1)) % 1 + 1) % 1 * (w + r) - r / 2, h * 1.02, r, i % 2 ? '120,70,190' : '80,110,90', 0.3);
    }
    spiders.forEach(spider);
    ghosts.forEach((g) => g.near >= 1 && ghost(g));
    pumpkins.forEach(pumpkin);
  }
  function measure() {
    const sharp = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    unit = Math.min(Math.sqrt(w * h) * cast.size, Math.min(w, h) * 0.3);
    canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  }
  function tick(now) {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now; t += dt;
    light = Math.min(1, Math.max(0, light + (on ? dt / 1.4 : -dt / 1.6)));
    paint();
    frame = on || light > 0 ? requestAnimationFrame(tick) : 0;
  }
  return {
    size() { measure(); paint(); },
    start() {
      if (on) return;
      measure();
      on = true;
      last = performance.now();
      if (!frame) frame = requestAnimationFrame(tick);
    },
    finish() { on = false; }, // everything fades into the night
    still() { measure(); light = 1; paint(); }, // one frozen moment, for people who turned motion off
  };
}
