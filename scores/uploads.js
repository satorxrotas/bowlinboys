// What each player has sent in, from the Google script: score sheets by week, and how many photos
const KEEP = 'bowlinboys-uploads';
let all = {};
try { all = JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch {}
export function setUploads(next) {
  if (!next || JSON.stringify(next) === JSON.stringify(all)) return false;
  all = next;
  try { localStorage.setItem(KEEP, JSON.stringify(all)); } catch {}
  return true;
}
export const sheetsBy = (name) => all[name]?.sheets?.length ?? 0;
export const photosBy = (name) => all[name]?.photos ?? 0;
