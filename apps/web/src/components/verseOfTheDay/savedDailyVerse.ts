import type {DailyVerse} from '@bible-center/core';

import {parseVerseId} from '@bible-center/core';

/** The last successful read of a date's chosen verse, kept in this browser. */
interface SavedDailyVerse {
  date: string;
  /** The verse an admin chose, or null when the date is left to the automatic list. */
  verse: DailyVerse | null;
}

const STORAGE_KEY = 'bible-center-verse-of-the-day';

function isDailyVerse(value: unknown): value is DailyVerse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const {startVerse, endVerse} = value as Record<string, unknown>;

  return (
    typeof startVerse === 'string' &&
    typeof endVerse === 'string' &&
    parseVerseId(startVerse) !== null &&
    parseVerseId(endVerse) !== null
  );
}

function readSaved(): SavedDailyVerse | null {
  // Storage can be turned off, or hold something other than what this file writes.
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<SavedDailyVerse> | null;

    if (typeof saved?.date !== 'string' || (saved.verse !== null && !isDailyVerse(saved.verse))) {
      return null;
    }

    return {date: saved.date, verse: saved.verse};
  } catch {
    return null;
  }
}

/** The verse saved for the date, or undefined if this browser has not read it yet. */
export function savedDailyVerseFor(date: string): DailyVerse | null | undefined {
  const saved = readSaved();

  return saved?.date === date ? saved.verse : undefined;
}

/** Saves the date's verse in place of any other date's, so only one day is ever kept. */
export function saveDailyVerse(date: string, verse: DailyVerse | null): void {
  const saved: SavedDailyVerse = {date, verse: verse && {startVerse: verse.startVerse, endVerse: verse.endVerse}};

  // Without storage, the home page reads Firestore on each visit, as it would anyway.
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // Nothing to do.
  }
}

/** Replaces the saved verse if it is for the date, so an admin's change shows in their own browser at once. */
export function updateSavedDailyVerse(date: string, verse: DailyVerse | null): void {
  if (savedDailyVerseFor(date) !== undefined) {
    saveDailyVerse(date, verse);
  }
}
