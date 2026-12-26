/** The hashed main script a built page loads; null for a dev page that has none. */
export function findEntryScript(html: string): string | null {
  return html.match(/<script[^>]+src="[^"]*(\/assets\/[^"]+\.js)"/)?.[1] ?? null;
}

const CHECK_EVERY_MS = 30 * 60 * 1000;

/**
 * Tells a tab that has been open for days that a newer build is online. It only asks our own
 * site for its own index.html, at most every 30 minutes and only while the tab is visible.
 */
export function watchForNewVersion(onFound: () => void): () => void {
  const current = findEntryScript(document.documentElement.outerHTML);
  if (!current) return () => {};
  let lastCheck = Date.now();
  let found = false;
  const check = async () => {
    if (found || document.visibilityState !== 'visible' || Date.now() - lastCheck < CHECK_EVERY_MS) return;
    lastCheck = Date.now();
    try {
      const res = await fetch('./index.html', { cache: 'no-store' });
      const latest = res.ok ? findEntryScript(await res.text()) : null;
      if (latest && latest !== current) {
        found = true;
        onFound();
      }
    } catch {
      // Offline at the table: ask again next time
    }
  };
  const timer = window.setInterval(check, CHECK_EVERY_MS + 1000);
  document.addEventListener('visibilitychange', check);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
  };
}
