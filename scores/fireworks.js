// Fireworks on a canvas: rockets rise from the bottom and burst into falling sparks
const COLOURS = ['255,206,112', '255,255,255', '255,64,74', '164,200,255'];
const rand = (a, b) => a + Math.random() * (b - a);

export function fireworks(canvas, { every = 700, sparks = 60 } = {}) {
  const ctx = canvas.getContext('2d');
  let w, h, rockets = [], bits = [], glows = [], frame = 0, last = 0, next = 0, launching = false, turn = 0;

  const launch = () => {
    const top = rand(0.14, 0.46) * h;
    const x = w * [0.24, 0.74, 0.5, 0.86, 0.12][turn % 5] + rand(-0.07, 0.07) * w;
    const gravity = h * 0.9;
    rockets.push({ x, y: h, vx: rand(-0.03, 0.03) * w, vy: -Math.sqrt(2 * gravity * (h - top)), gravity, colour: COLOURS[turn++ % COLOURS.length] });
  };
  const burst = ({ x, y, colour }) => {
    glows.push({ x, y, colour, age: 0 });
    const reach = Math.min(Math.min(w, h) * 0.95, 430) * rand(0.8, 1.1);
    const second = Math.random() < 0.4 ? COLOURS[1] : colour;
    for (let i = 0; i < sparks; i++) {
      const a = (i / sparks) * Math.PI * 2 + rand(-0.06, 0.06);
      const s = reach * (i % 3 ? rand(0.82, 1) : rand(0.25, 0.7));
      bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: rand(1.1, 1.9), colour: i % 3 ? colour : second });
    }
  };
  const streak = (x, y, vx, vy, colour, alpha, width) => {
    ctx.strokeStyle = `rgba(${colour},${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - vx * 0.15, y - vy * 0.15);
    ctx.stroke();
  };
  function paint(dt) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const r of rockets) {
      r.vy += r.gravity * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.vy > -h * 0.06) { r.done = true; burst(r); } else streak(r.x, r.y, r.vx, r.vy, r.colour, 0.9, 2);
    }
    for (const g of glows) { // soft light where each one bursts
      g.age += dt;
      const r = Math.min(w, h) * 0.5;
      const light = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, r);
      light.addColorStop(0, `rgba(${g.colour},${0.3 * Math.max(1 - g.age / 0.9, 0)})`);
      light.addColorStop(1, `rgba(${g.colour},0)`);
      ctx.fillStyle = light;
      ctx.fillRect(g.x - r, g.y - r, r * 2, r * 2);
    }
    glows = glows.filter((g) => g.age < 0.9);
    const drag = Math.exp(-2.1 * dt);
    for (const b of bits) {
      b.age += dt; b.vx *= drag; b.vy = b.vy * drag + 75 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const left = 1 - b.age / b.life;
      if (left <= 0) continue;
      const glint = left < 0.45 ? rand(0.45, 1) : 1;
      // the tail never reaches back past where it burst
      const k = Math.min(1, b.age / 0.15);
      const vx = b.vx * k, vy = (b.vy + 16) * k;
      streak(b.x, b.y, vx, vy, b.colour, 0.16 * left, 5);
      streak(b.x, b.y, vx, vy, b.colour, 0.55 * left, 1.6);
      ctx.fillStyle = `rgba(${b.colour},${Math.min(left * 1.8, 1) * glint})`;
      ctx.beginPath(); ctx.arc(b.x, b.y, 1.5, 0, 7); ctx.fill();
    }
    rockets = rockets.filter((r) => !r.done);
    bits = bits.filter((b) => b.age < b.life);
  }
  function size() {
    const box = canvas.getBoundingClientRect();
    const sharp = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth || box.width; h = canvas.clientHeight || box.height;
    canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  }
  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (launching && now >= next) { launch(); next = now + every * rand(0.75, 1.25); }
    paint(Math.max(dt, 0));
    frame = launching || rockets.length || bits.length ? requestAnimationFrame(tick) : 0;
  }
  return {
    size,
    start() {
      if (launching) return;
      size();
      launching = true;
      last = performance.now();
      next = 0;
      if (!frame) frame = requestAnimationFrame(tick);
    },
    finish() { launching = false; }, // lets what's in the air burn out
    still() { // one frozen moment, for people who turned motion off
      size(); bits = []; glows = [];
      for (const [x, y, c] of [[0.2, 0.4, 0], [0.8, 0.36, 2], [0.52, 0.3, 1]]) burst({ x: x * w, y: y * h, colour: COLOURS[c] });
      for (let i = 0; i < 22; i++) paint(0.016);
    },
  };
}
