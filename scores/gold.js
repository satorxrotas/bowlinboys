// The golden 💯: this device's own 💯, poured in gold. The emoji is still there as text, just see-through,
// so everything that reads or copies it keeps working.
const GOLD = [[0, '#fff6cf'], [0.3, '#ffd976'], [0.52, '#f0a92a'], [0.7, '#c97c10'], [0.84, '#ffc64d'], [1, '#ffe9a8']];
let poured = false;
function pour() {
  poured = true;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.font = '206px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('💯', 128, 138);
  x.globalCompositeOperation = 'source-in';
  const g = x.createLinearGradient(60, 20, 190, 240);
  for (const [at, colour] of GOLD) g.addColorStop(at, colour);
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  document.documentElement.style.setProperty('--gold100', `url(${c.toDataURL()})`);
}
export function hundred(tag = 'span', kind = '') {
  if (!poured) pour();
  const node = document.createElement(tag), text = document.createElement('span');
  node.className = `${kind} gold100`.trim();
  text.textContent = '💯';
  node.append(text);
  return node;
}
