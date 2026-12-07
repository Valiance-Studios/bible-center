/**
 * How long to wait for what a Cloud Function call shows. The Functions emulator starts a new Node worker for a
 * function's first call, which takes over 5 seconds (Playwright's default) while the whole suite runs at once.
 */
export const FUNCTION_RESULT_TIMEOUT_MS = 20_000;
