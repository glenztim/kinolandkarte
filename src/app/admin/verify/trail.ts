/**
 * The "trail": the ids of the cinemas you have just left (saved or skipped),
 * oldest first. It powers the Back button. It lives in sessionStorage, so it is
 * per browser tab and disappears when the tab is closed; nothing of it goes to
 * the database. Every access is wrapped in try/catch because sessionStorage can
 * be blocked (private windows); the tool then simply has no Back button.
 */
const KEY = "verify-trail";
const MAX_LENGTH = 200;

function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** The raw stored string; React reads this through useSyncExternalStore. */
export function readTrailRaw(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

/** The cinema Back would go to: the most recent trail entry that isn't `currentId`. */
export function previousInTrail(raw: string, currentId: string): string | null {
  return [...parse(raw)].reverse().find((id) => id !== currentId) ?? null;
}

/** Remember that we are leaving this cinema. */
export function pushTrail(id: string): void {
  try {
    const trail = parse(readTrailRaw());
    if (trail[trail.length - 1] !== id) trail.push(id);
    sessionStorage.setItem(KEY, JSON.stringify(trail.slice(-MAX_LENGTH)));
  } catch {
    // no storage: Back just won't be available
  }
}

/** Going back to `id`: drop it, and everything after it, from the trail. */
export function cutTrailAt(id: string): void {
  try {
    const trail = parse(readTrailRaw());
    const index = trail.lastIndexOf(id);
    if (index >= 0) sessionStorage.setItem(KEY, JSON.stringify(trail.slice(0, index)));
  } catch {
    // ignore
  }
}

/** useSyncExternalStore needs a subscribe function; the trail only changes right before we navigate. */
export function subscribeToNothing(): () => void {
  return () => {};
}
