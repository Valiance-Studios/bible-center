import type {MemoryVerse} from '@bible-center/core';

import {topicVerseKey} from '@bible-center/core';

// Kept apart from `memoryVerses.ts`, which needs Firestore, so the memorize pages can show without loading it.

/** A passage by its first and last verse ids. */
export type MemorySpan = Pick<MemoryVerse, 'startVerse' | 'endVerse'>;

/** The key a passage is stored under, such as `19023001-19023002`. */
export function memoryKeyOf({startVerse, endVerse}: MemorySpan): string {
  return topicVerseKey(startVerse, endVerse);
}
