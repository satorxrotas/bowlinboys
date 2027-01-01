// The red number on the Home Screen icon. Matches the red bubble once the site is open.
export async function badge(n) {
  try {
    await (await caches.open('bowlinboys')).put(new URL('badge', import.meta.url), new Response(String(n)));
    await (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.());
    if (n) return;
    const worker = await navigator.serviceWorker?.getRegistration(new URL('./', import.meta.url)); // all read: clear the old ones away
    for (const note of (await worker?.getNotifications?.()) ?? []) if (note.data?.board) note.close();
  } catch {} // no badge on this device
}
