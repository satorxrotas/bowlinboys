// The season champion's badge: the chrome figure from the front page, side on and cut out like a sticker.
// It holds a crown as text, just see-through, so it can be sent, copied and read out.
export function statue(tag = 'span', kind = '') {
  const node = document.createElement(tag), text = document.createElement('span');
  node.className = `${kind} statue`.trim();
  text.textContent = '👑';
  node.append(text);
  return node;
}
