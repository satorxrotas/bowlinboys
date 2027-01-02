// Reads a photo from the phone and makes it a sensible size. Redrawing it also drops its hidden
// details, such as where it was taken, so those never leave the phone.
export async function open(file) {
  const picture = new Image();
  const url = URL.createObjectURL(file);
  picture.src = url;
  try { await picture.decode(); } catch { throw new Error(`"${file.name}" can't be opened as a photo. Try a JPEG or PNG.`); } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
  return picture;
}
export function shrink(picture, longest, quality) {
  const scale = Math.min(1, longest / Math.max(picture.naturalWidth, picture.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality).split(',')[1];
}
export function square(picture, side, quality) { // the middle of the photo, for the grid
  const from = Math.min(picture.naturalWidth, picture.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, (picture.naturalWidth - from) / 2, (picture.naturalHeight - from) / 2, from, from, 0, 0, side, side);
  return canvas.toDataURL('image/jpeg', quality).split(',')[1];
}
