// Explore controls: drag to turn and tilt, scroll or pinch to zoom, click/tap to
// focus a spot (again to step back). The page itself never scrolls or zooms.
const MAX_ZOOM = 4;
const FOCUS_ZOOM = 2.5;
const TILT = [-0.35, 0.6];
const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

// pick(ndcX, ndcY) -> {x, y} of the clicked spot in scene units, or null
// half() -> {x, y} visible half-size in scene units at zoom 1
export function createControls(el, { pick, half, extent }) {
  const goal = { zoom: 1, x: 0, y: 0, tilt: 0 };
  const view = { zoom: 1, x: 0, y: 0, tilt: 0, yaw: 0 };
  const pointers = new Map();
  let spinVelocity = 0;  // leftover turn after letting go, radians/sec
  let turned = 0;        // dragged turn not yet applied
  let idle = 99;         // seconds since last touched
  let press = null;
  let pinch = null;

  const ndc = (e) => {
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 };
  };
  const limit = () => {
    const room = Math.min(1, (goal.zoom - 1) * 1.2);
    goal.x = clamp(goal.x, -extent.x * room, extent.x * room);
    goal.y = clamp(goal.y, -extent.y * room, extent.y * room);
  };
  const reset = () => { goal.zoom = 1; goal.x = goal.y = goal.tilt = 0; };
  // Zoom while keeping whatever is under the pointer in place
  const zoomAt = (p, zoom) => {
    const next = clamp(zoom, 1, MAX_ZOOM);
    const h = half();
    const k = 1 / goal.zoom - 1 / next;
    goal.x += p.x * h.x * k;
    goal.y += p.y * h.y * k;
    goal.zoom = next;
    limit();
  };
  const slide = (dx, dy) => { // pixels
    const h = half();
    goal.x -= (dx / el.clientWidth) * 2 * h.x / goal.zoom;
    goal.y += (dy / el.clientHeight) * 2 * h.y / goal.zoom;
    limit();
  };
  const turn = (dx, dy) => { // pixels
    const perPixel = 5 / Math.min(el.clientWidth, 700) / Math.sqrt(goal.zoom);
    turned += dx * perPixel;
    // Zoomed out, up/down tilts. Zoomed in, it travels along the figure.
    if (goal.zoom > 1.15) slide(0, dy);
    else goal.tilt = clamp(goal.tilt + dy * perPixel * 0.6, ...TILT);
    return dx * perPixel;
  };
  const pair = () => {
    const [a, b] = [...pointers.values()];
    return { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2,
      gap: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 };
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    spinVelocity = 0;
    idle = 0;
    press = pointers.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    pinch = pointers.size === 2 ? pair() : null;
    el.classList.add('grabbing');
  });
  el.addEventListener('pointermove', (e) => {
    const was = pointers.get(e.pointerId);
    if (!was) return;
    pointers.set(e.pointerId, e);
    idle = 0;
    if (pointers.size === 1) {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
      if (press) return pointers.set(e.pointerId, was); // still a click; keep the start point
      const dt = Math.max(e.timeStamp - was.timeStamp, 1) / 1000;
      const moved = turn(e.clientX - was.clientX, e.clientY - was.clientY);
      spinVelocity = clamp(spinVelocity * 0.6 + (moved / dt) * 0.4, -5, 5);
    } else if (pointers.size === 2 && pinch) {
      const now = pair();
      slide(now.clientX - pinch.clientX, now.clientY - pinch.clientY);
      zoomAt(ndc(now), goal.zoom * (now.gap / pinch.gap));
      pinch = now;
    }
  });
  const release = (e) => {
    const was = pointers.get(e.pointerId);
    if (!pointers.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && press && e.timeStamp - press.t < 400) {
      if (goal.zoom > 1.15) reset();
      else {
        const spot = pick(ndc(e));
        if (spot) { goal.zoom = FOCUS_ZOOM; goal.x = spot.x; goal.y = spot.y; limit(); }
      }
    }
    if (was && e.timeStamp - was.timeStamp > 80) spinVelocity = 0; // held still before letting go
    press = pinch = null;
    if (!pointers.size) el.classList.remove('grabbing');
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);

  window.addEventListener('wheel', (e) => {
    e.preventDefault(); // also stops trackpad pinch from zooming the page
    if (e.target !== el) return;
    idle = 0;
    const px = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1);
    zoomAt(ndc(e), goal.zoom * Math.exp(-clamp(px, -150, 150) * (e.ctrlKey ? 0.01 : 0.0022)));
  }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange']) {
    document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); // Safari
  }

  el.addEventListener('keydown', (e) => {
    const act = {
      ArrowLeft: () => turn(-40, 0), ArrowRight: () => turn(40, 0),
      ArrowUp: () => turn(0, goal.zoom > 1.15 ? 40 : -40), ArrowDown: () => turn(0, goal.zoom > 1.15 ? -40 : 40),
      '+': () => zoomAt({ x: 0, y: 0 }, goal.zoom * 1.3), '=': () => zoomAt({ x: 0, y: 0 }, goal.zoom * 1.3),
      '-': () => zoomAt({ x: 0, y: 0 }, goal.zoom / 1.3), Escape: reset,
    }[e.key];
    if (!act || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    idle = 0;
    act();
  });

  return {
    view,
    // autoSpin: radians/sec the figure turns by itself
    update(dt, autoSpin) {
      idle += dt;
      const held = pointers.size > 0;
      const ease = (rate) => 1 - Math.exp(-rate * dt);
      if (idle > 5 && goal.zoom <= 1.02) reset(); // settle upright again when left alone
      for (const k of ['zoom', 'x', 'y', 'tilt']) view[k] += (goal[k] - view[k]) * ease(idle > 5 ? 2 : 9);
      const applied = turned * ease(18);
      turned -= applied;
      view.yaw += applied;
      if (!held) {
        view.yaw += spinVelocity * dt;
        spinVelocity *= Math.exp(-2.5 * dt);
        // Nearly still when zoomed in, so the detail being looked at stays put
        const calm = 1 - 0.9 * clamp((view.zoom - 1) / 0.6, 0, 1);
        view.yaw += autoSpin * calm * clamp(idle / 1.2, 0, 1) * dt;
      }
    },
  };
}
