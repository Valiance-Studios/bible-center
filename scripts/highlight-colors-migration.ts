/**
 * Gives every highlight saved before there was a choice of color the default one, yellow. The reader treats a
 * highlight without a color as yellow, so this only makes the stored data match what people already see.
 * `migrate-highlight-colors.ts` runs it against a hosted project.
 */
import type {Firestore} from 'firebase-admin/firestore';

import {DEFAULT_HIGHLIGHT_COLOR} from '../packages/core/src/annotations.ts';

/** The gRPC status Firestore answers with when a write's precondition fails. */
const FAILED_PRECONDITION = 9;

export interface HighlightColorsResult {
  /** Highlights that had no color. */
  found: number;
  /** Of those, the ones given the default color. Zero on a dry run. */
  updated: number;
  /** Ones that changed while this ran, such as a person recoloring it, and were left as they are. */
  skipped: number;
}

/** Finds the highlights with no color, and colors them when `write` is set. */
export async function addHighlightColors(db: Firestore, write: boolean): Promise<HighlightColorsResult> {
  // Listing document references also finds users whose own record was never written.
  const users = await db.collection('users').listDocuments();
  const writer = db.bulkWriter();
  const result: HighlightColorsResult = {found: 0, updated: 0, skipped: 0};

  writer.onWriteError((error) => {
    // A failed precondition means the person changed it meanwhile; their change stands.
    if (error.code === FAILED_PRECONDITION) {
      result.skipped += 1;

      return false;
    }

    return error.failedAttempts < 5;
  });

  for (const user of users) {
    const highlights = await user.collection('annotations').where('type', '==', 'highlight').get();

    for (const highlight of highlights.docs) {
      if (highlight.get('color') !== undefined) {
        continue;
      }

      result.found += 1;

      if (write) {
        // Only if it is unchanged since it was read, so a color someone just chose is never overwritten.
        void writer
          .update(highlight.ref, {color: DEFAULT_HIGHLIGHT_COLOR}, {lastUpdateTime: highlight.updateTime})
          .then(() => {
            result.updated += 1;
          })
          .catch(() => {});
      }
    }
  }

  await writer.close();

  return result;
}
