// Numbers that count up from zero the first time they come into view
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const START = performance.now() + (window.parent !== window ? 450 : 150); // let the window finish sliding up first
const write = (node, n) => { node.firstChild.data = n.toLocaleString('en'); };
let watcher;

function run(node, { to, time, wait }) {
  const begin = Math.max(performance.now(), START) + wait;
  const step = (now) => {
    const t = Math.min(Math.max((now - begin) / time, 0), 1);
    write(node, Math.round(to * (1 - (1 - t) ** 3.2))); // fast, then slowing into the final number
    if (t < 1) return requestAnimationFrame(step);
    node.style.width = '';
    node.classList.remove('counting'); // the winner's circle appears now
  };
  requestAnimationFrame(step);
}

// items: { node, to, time, wait }. Each node's first child is the number as text, already final.
export function countUp(items) {
  watcher?.disconnect();
  if (calm.matches) return;
  const todo = new Map(items.filter((i) => i.to > 0).map((i) => [i.node, i]));
  watcher = new IntersectionObserver((seen) => {
    for (const { isIntersecting, target } of seen) {
      if (!isIntersecting) continue;
      watcher.unobserve(target);
      run(target, todo.get(target));
    }
  }, { threshold: 0.6 });
  const widths = [...todo.keys()].map((n) => n.getBoundingClientRect().width);
  [...todo.keys()].forEach((node, i) => { // hold the final width, so nothing shifts while counting
    node.style.width = `${Math.ceil(widths[i])}px`;
    node.classList.add('counting');
    write(node, 0);
    watcher.observe(node);
  });
}
