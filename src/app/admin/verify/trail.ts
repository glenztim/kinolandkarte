/**
 * The "trail": the ids of the cinemas you have just left (saved or skipped),
 * oldest first. It powers the Back button. It lives in sessionStorage, so it is
 * per browser tab and disappears when the tab is closed; nothing of it goes to
 * the database. Every access is wrapped in try/catch because sessionStorage can
 * be blocked (private windows); the tool then simply has no Back button.
 *
 * There is one trail per filter combination (`scope` = the filters' URL), so Back only
 * ever leads to cinemas that you saw under the filters you have now. Changing a filter
 * starts a fresh trail; going back to the old filters finds the old trail again.
 */
const KEY_PREFIX = "verify-trail:";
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
export function readTrailRaw(scope: string): string {
  try {
    return sessionStorage.getItem(KEY_PREFIX + scope) ?? "";
  } catch {
    return "";
  }
}

/** The cinema Back would go to: the most recent trail entry that isn't `currentId`. */
export function previousInTrail(raw: string, currentId: string): string | null {
  return [...parse(raw)].reverse().find((id) => id !== currentId) ?? null;
}

/** Remember that we are leaving this cinema. */
export function pushTrail(scope: string, id: string): void {
  try {
    const trail = parse(readTrailRaw(scope));
    if (trail[trail.length - 1] !== id) trail.push(id);
    sessionStorage.setItem(KEY_PREFIX + scope, JSON.stringify(trail.slice(-MAX_LENGTH)));
  } catch {
    // no storage: Back just won't be available
  }
}

/** Going back to `id`: drop it, and everything after it, from the trail. */
export function cutTrailAt(scope: string, id: string): void {
  try {
    const trail = parse(readTrailRaw(scope));
    const index = trail.lastIndexOf(id);
    if (index >= 0) sessionStorage.setItem(KEY_PREFIX + scope, JSON.stringify(trail.slice(0, index)));
  } catch {
    // ignore
  }
}

/** useSyncExternalStore needs a subscribe function; the trail only changes right before we navigate. */
export function subscribeToNothing(): () => void {
  return () => {};
}
