// A birthday cake on a canvas: bowling pins for candles, flickering flames, and falling confetti
const PAPER = ['#ffce70', '#ffffff', '#e0262f', '#a4c8ff', '#8d8d96'];
const rand = (a, b) => a + Math.random() * (b - a);

// place() says where the cake goes: { x: middle, y: bottom edge, w: width }
export function cake(canvas, place, { paper = 40 } = {}) {
  const ctx = canvas.getContext('2d');
  let w, h, bits = [], frame = 0, last = 0, clock = 0, on = false, falling = true;
  const pins = [-0.24, -0.12, 0, 0.12, 0.24].map((x, i) => ({ x, beat: i * 1.7, tall: i % 2 ? 0.96 : 1.06 }));

  const scrap = (fresh) => ({
    x: rand(0, w), y: fresh ? rand(-h * 0.25, -10) : rand(-h, h), size: rand(4, 8), fall: rand(38, 90), sway: rand(0.8, 2.2), turn: rand(0, 6), spin: rand(-4, 4), colour: PAPER[Math.floor(rand(0, PAPER.length))],
  });
  function confetti(dt) {
    for (const b of bits) {
      b.y += b.fall * dt; b.turn += b.spin * dt; b.x += Math.sin(clock * b.sway + b.size) * 14 * dt;
      if (b.y > h + 10) { if (falling) Object.assign(b, scrap(true)); else b.gone = true; }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      ctx.scale(1, Math.abs(Math.cos(b.turn * 1.3)) * 0.9 + 0.1);
      ctx.fillStyle = b.colour;
      ctx.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
      ctx.restore();
    }
    bits = bits.filter((b) => !b.gone);
  }

  const across = (x0, x1, stops) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); stops.forEach(([at, c]) => g.addColorStop(at, c)); return g; };
  const chrome = (x0, x1) => across(x0, x1, [[0, '#3a3a40'], [0.12, '#f5f6f8'], [0.26, '#8a8b92'], [0.45, '#ffffff'], [0.6, '#56575e'], [0.78, '#dfe1e6'], [0.92, '#6b6c73'], [1, '#26262a']]);
  const oval = (x, y, rx, ry) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); };

  // One round layer: sides, icing running down from the top edge, piped beads round the bottom
  function layer(x, bottom, r, tall, side, icing, drops) {
    const flat = r * 0.2, top = bottom - tall;
    ctx.beginPath();
    ctx.moveTo(x - r, top);
    ctx.lineTo(x - r, bottom);
    ctx.ellipse(x, bottom, r, flat, 0, Math.PI, 0, true);
    ctx.lineTo(x + r, top);
    ctx.closePath();
    ctx.fillStyle = side;
    ctx.fill();
    ctx.beginPath(); // icing
    ctx.moveTo(x - r, top);
    for (let i = 0; i < drops; i++) {
      const a0 = Math.PI - (i / drops) * Math.PI, a1 = Math.PI - ((i + 1) / drops) * Math.PI, mid = (a0 + a1) / 2;
      const long = tall * (0.26 + 0.2 * Math.abs(Math.sin(i * 2.4 + drops)));
      const sx = x + Math.cos(a0) * r, ex = x + Math.cos(a1) * r, sy = top + Math.sin(a0) * flat, ey = top + Math.sin(a1) * flat, my = top + Math.sin(mid) * flat + long;
      ctx.lineTo(sx, sy + tall * 0.1);
      ctx.bezierCurveTo(sx + (ex - sx) * 0.12, my + tall * 0.06, ex - (ex - sx) * 0.12, my + tall * 0.06, ex, ey + tall * 0.1);
    }
    ctx.lineTo(x + r, top);
    ctx.ellipse(x, top, r, flat, 0, 0, Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = icing;
    ctx.fill();
    oval(x, top, r, flat);
    ctx.fillStyle = across(x - r, x + r, [[0, '#dcdde2'], [0.45, '#ffffff'], [1, '#c5c6cd']]);
    ctx.fill();
    const beads = Math.round(drops * 1.6);
    for (let i = 0; i <= beads; i++) {
      const a = Math.PI - (i / beads) * Math.PI, bx = x + Math.cos(a) * r * 0.99, by = bottom + Math.sin(a) * flat, s = (r / beads) * 1.25;
      const g = ctx.createRadialGradient(bx - s * 0.3, by - s * 0.4, 0, bx, by, s);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#a9abb4');
      oval(bx, by, s, s * 0.9);
      ctx.fillStyle = g;
      ctx.fill();
    }
  }
  function pin(x, y, tall) {
    const s = tall / 100;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(x - 9 * s, y);
      ctx.bezierCurveTo(x - 24 * s, y - 24 * s, x - 19 * s, y - 44 * s, x - 8 * s, y - 62 * s);
      ctx.bezierCurveTo(x - 5 * s, y - 70 * s, x - 11 * s, y - 78 * s, x - 11 * s, y - 88 * s);
      ctx.bezierCurveTo(x - 11 * s, y - 104 * s, x + 11 * s, y - 104 * s, x + 11 * s, y - 88 * s);
      ctx.bezierCurveTo(x + 11 * s, y - 78 * s, x + 5 * s, y - 70 * s, x + 8 * s, y - 62 * s);
      ctx.bezierCurveTo(x + 19 * s, y - 44 * s, x + 24 * s, y - 24 * s, x + 9 * s, y);
      ctx.closePath();
    };
    shape();
    ctx.fillStyle = across(x - 20 * s, x + 20 * s, [[0, '#b9bac2'], [0.38, '#ffffff'], [0.7, '#f1f1f4'], [1, '#9c9da6']]);
    ctx.fill();
    ctx.save();
    shape();
    ctx.clip();
    ctx.fillStyle = '#d8121c';
    ctx.fillRect(x - 20 * s, y - 76 * s, 40 * s, 5 * s);
    ctx.fillRect(x - 20 * s, y - 67 * s, 40 * s, 5 * s);
    ctx.restore();
    ctx.strokeStyle = '#2b2b30';
    ctx.lineWidth = Math.max(1, 2.4 * s);
    ctx.beginPath(); ctx.moveTo(x, y - 99 * s); ctx.lineTo(x, y - 108 * s); ctx.stroke();
    return y - 106 * s;
  }
  function flame(x, y, size, beat) {
    const t = clock * 7 + beat * 3;
    const lean = (Math.sin(t) * 0.5 + Math.sin(t * 1.9 + 1) * 0.3) * size * 0.16;
    const tall = size * (1 + Math.sin(t * 1.4) * 0.07 + Math.sin(t * 3.1) * 0.05);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(x, y - tall * 0.4, 0, x, y - tall * 0.4, size * 2.6);
    halo.addColorStop(0, `rgba(255,170,60,${0.34 + Math.sin(t * 2.2) * 0.04})`);
    halo.addColorStop(1, 'rgba(255,140,30,0)');
    oval(x, y - tall * 0.4, size * 2.6, size * 2.6);
    ctx.fillStyle = halo;
    ctx.fill();
    ctx.restore();
    const drop = (k, colour) => {
      const r = size * 0.27 * k, top = y - tall * k;
      ctx.beginPath();
      ctx.moveTo(x + lean * k, top);
      ctx.bezierCurveTo(x + lean * 0.5 + r * 0.5, top + tall * k * 0.4, x + r * 1.25, y - r * 0.6, x, y);
      ctx.bezierCurveTo(x - r * 1.25, y - r * 0.6, x + lean * 0.5 - r * 0.5, top + tall * k * 0.4, x + lean * k, top);
      ctx.fillStyle = colour;
      ctx.fill();
    };
    drop(1, '#ff9a2e'); drop(0.74, '#ffd25e'); drop(0.42, '#fffbe6');
  }
  function bake() {
    const { x, y, w: wide } = place();
    const s = wide / 200; // drawn for a cake 200 wide, about 190 tall
    const r1 = 78 * s, r2 = 54 * s;
    const foot = y - 7 * s, plate = y - 24 * s;
    oval(x, foot, 40 * s, 6.5 * s); ctx.fillStyle = chrome(x - 40 * s, x + 40 * s); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 9 * s, plate); ctx.quadraticCurveTo(x - 6 * s, foot - 6 * s, x - 22 * s, foot - 2 * s); ctx.lineTo(x + 22 * s, foot - 2 * s); ctx.quadraticCurveTo(x + 6 * s, foot - 6 * s, x + 9 * s, plate); ctx.fillStyle = chrome(x - 20 * s, x + 20 * s); ctx.fill();
    oval(x, plate + 3 * s, 100 * s, 17 * s); ctx.fillStyle = chrome(x - 100 * s, x + 100 * s); ctx.fill();
    oval(x, plate, 100 * s, 17 * s); ctx.fillStyle = across(x - 100 * s, x + 100 * s, [[0, '#55565d'], [0.4, '#c9cbd2'], [1, '#3c3d43']]); ctx.fill();
    const black = (r) => across(x - r, x + r, [[0, '#0e0e10'], [0.2, '#3d3e45'], [0.5, '#232327'], [0.8, '#34353b'], [1, '#09090a']]);
    const white = (r) => across(x - r, x + r, [[0, '#b4b5be'], [0.3, '#ffffff'], [0.65, '#eceef2'], [1, '#9b9ca6']]);
    layer(x, plate - 2 * s, r1, 44 * s, black(r1), white(r1), 9);
    layer(x, plate - 47 * s, r2, 36 * s, across(x - r2, x + r2, [[0, '#6d070d'], [0.3, '#e0262f'], [0.6, '#b90f18'], [1, '#56050a']]), white(r2), 7);
    const top = plate - 84 * s;
    for (const p of pins) {
      const back = (1 - Math.abs(p.x) / 0.24) * 3.5 * s;
      const wick = pin(x + p.x * 168 * s, top + back, 44 * s * p.tall);
      flame(x + p.x * 168 * s, wick, 17 * s, p.beat);
    }
  }
  function paint(dt) {
    clock += dt;
    ctx.clearRect(0, 0, w, h);
    bake();
    confetti(dt);
  }
  function size() {
    const sharp = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  }
  const tick = (now) => {
    paint(Math.min(Math.max((now - last) / 1000, 0), 0.05));
    last = now;
    frame = on ? requestAnimationFrame(tick) : 0;
  };
  const begin = (fresh) => { size(); if (!bits.length) bits = Array.from({ length: paper }, () => scrap(fresh)); };
  return {
    start(fresh = false) { if (on) return; on = true; falling = true; begin(fresh); last = performance.now(); if (!frame) frame = requestAnimationFrame(tick); },
    stop() { on = false; },
    settle() { falling = false; }, // no new confetti; what's in the air comes down
    still() { begin(false); paint(0.2); },
  };
}
