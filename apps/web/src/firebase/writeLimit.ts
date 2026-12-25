import type {CooldownKind, CountedKind} from '@bible-center/core';

// Kept apart from `userRecord.ts`, which needs Firestore, so pages can explain a limit without loading it.

/** What stopped a write: a full count, or a cooldown still running. */
export type WriteLimit = {type: 'count'; kind: CountedKind} | {type: 'cooldown'; kind: CooldownKind; endsAt: Date};

export class WriteLimitError extends Error {
  readonly limit: WriteLimit;

  constructor(limit: WriteLimit) {
    super(limit.type === 'count' ? `The ${limit.kind} limit is reached.` : `Wait until ${limit.endsAt.toISOString()}.`);
    this.limit = limit;
  }
}

/** The limit that stopped a write, or null if it failed for another reason. */
export function limitOf(error: unknown): WriteLimit | null {
  return error instanceof WriteLimitError ? error.limit : null;
}
