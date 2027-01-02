// The little window that pops out of a badge when it's tapped, saying what earns it. One at a time;
// another tap anywhere, or Escape, puts it away.
import { el } from './ui.js?v=50';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
let shown = null; // { button, box, dialog }

export function hide() {
  if (!shown) return;
  const { button, box, dialog } = shown;
  shown = null;
  button.setAttribute('aria-expanded', 'false');
  box.remove();
  dialog?.removeEventListener('click', away, true);
  dialog?.removeEventListener('keydown', escape, true);
}
function away(e) { // a tap beside the badges only closes the bubble, not the whole window
  if (e.target.closest('[aria-expanded="true"]')) return; // that badge's own tap puts it away
  if (e.target === shown.dialog) e.stopPropagation();
  hide();
}
function escape(e) {
  if (e.key !== 'Escape') return;
  e.preventDefault(); e.stopPropagation();
  shown.button.focus();
  hide();
}

// list: the badges, which the bubble is placed in. lines: title, how it's earned, and how it's going
export function toggle(button, list, [title, how, note]) {
  const again = shown?.button === button;
  hide();
  if (again) return;
  const box = el('li', { className: 'bubble-tip', role: 'status' }, el('b', {}, title), el('span', {}, how), note ? el('small', {}, note) : null);
  list.append(box);
  const dialog = list.closest('dialog');
  const tile = button.parentElement;
  const middle = tile.offsetLeft + tile.offsetWidth / 2;
  const half = box.offsetWidth / 2;
  const left = Math.min(Math.max(middle - half, 0), list.clientWidth - box.offsetWidth);
  // Above the badge, unless the top of the window is in the way
  const room = tile.getBoundingClientRect().top - (dialog?.getBoundingClientRect().top ?? 0);
  const under = room < box.offsetHeight + 24;
  box.classList.toggle('under', under);
  box.style.left = `${left}px`;
  box.style.top = `${under ? tile.offsetTop + tile.offsetHeight + 11 : tile.offsetTop - box.offsetHeight - 11}px`;
  box.style.setProperty('--point', `${middle - left}px`);
  box.style.transformOrigin = `${middle - left}px ${under ? '0' : '100%'}`;
  if (!calm.matches) box.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  button.setAttribute('aria-expanded', 'true');
  shown = { button, box, dialog };
  dialog?.addEventListener('click', away, true);
  dialog?.addEventListener('keydown', escape, true);
  if (under) box.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
}
