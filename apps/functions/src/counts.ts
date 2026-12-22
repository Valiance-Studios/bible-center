/** A count lowered by `by`, never below 0, as for documents made before counts. */
export function lowered(count: unknown, by: number): number {
  return typeof count === 'number' ? Math.max(0, count - by) : 0;
}
