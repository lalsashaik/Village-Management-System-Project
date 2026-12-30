/**
 * Fetches JSON from an API URL, returning `null` if the server is offline OR if
 * Firebase Hosting SPA rewrite returns `text/html` (`index.html`) instead of JSON.
 */
export async function fetchApiJsonOrNull(url, options = {}) {
  try {
    const res = await fetch(url, options);
    if (!res.ok) return null;
    const ct = String(res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) return null;
    return await res.json();
  } catch {
    return null;
  }
}
