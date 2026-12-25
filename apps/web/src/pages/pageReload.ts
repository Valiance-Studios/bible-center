/** Set once this tab has reloaded for a page that would not load, until one loads, so it cannot reload forever. */
const RELOADED_KEY = 'bible-center-reloaded-for-page';

export class PageLoadError extends Error {}

/** Whether the tab may reload for a page that would not load, which it may once until a page loads. */
export function claimReload(): boolean {
  try {
    if (sessionStorage.getItem(RELOADED_KEY)) {
      return false;
    }

    sessionStorage.setItem(RELOADED_KEY, 'true');

    return true;
  } catch {
    // Without storage there is no way to tell a first failure from a repeated one.
    return false;
  }
}

/** Lets the tab reload again, now that a page loaded. */
export function clearReload(): void {
  try {
    sessionStorage.removeItem(RELOADED_KEY);
  } catch {
    // Nothing was stored.
  }
}
