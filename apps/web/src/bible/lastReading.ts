import type {ChapterRef} from '@bible-center/core';

import {parseChapterRef} from '@bible-center/core';

const STORAGE_KEY = 'bible-center-last-reading';

/** The chapter last opened in this browser, or null if there is none. */
export function lastReading(): ChapterRef | null {
  // Storage can be turned off, or hold something other than what this file writes.
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as {book?: string; chapter?: string} | null;

    return parseChapterRef(saved?.book, saved?.chapter);
  } catch {
    return null;
  }
}

/** Keeps the chapter in this browser, in place of the one before it, as where Read opens next. */
export function saveLastReading({book, chapter}: ChapterRef): void {
  // Without storage, Read opens the start of the reader each time.
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({book: book.slug, chapter: String(chapter)}));
  } catch {
    // Nothing to do.
  }
}
