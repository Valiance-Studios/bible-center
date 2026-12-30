/**
 * Opens the browser's print window.
 *
 * In Safari, and every browser on an iPhone, `window.print` silently waits while the page has a request open, and
 * Firestore keeps its connection open for a minute after each read or save. The older print command does not wait.
 * WebKit fixed this in November 2026 (https://bugs.webkit.org/show_bug.cgi?id=136335), so this can go back to
 * `window.print()` alone once the Safari versions in use have that fix.
 */
export function openPrintWindow(): void {
  // Only WebKit has gesture events.
  const isWebKit = 'GestureEvent' in window;

  if (isWebKit && document.execCommand('print')) {
    return;
  }

  window.print();
}
