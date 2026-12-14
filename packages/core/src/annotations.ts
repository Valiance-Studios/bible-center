import type {ChapterRef} from './bibleBooks.ts';
import type {VerseId} from './verseId.ts';

import {BIBLE_BOOKS} from './bibleBooks.ts';
import {formatVerseId, parseVerseId} from './verseId.ts';

/** Keep in sync with `isValidAnnotation` in `firestore.rules`. */
export const NOTE_MAX_LENGTH = 2000;

export type AnnotationType = 'highlight' | 'bookmark' | 'note';

/** The colors a highlight can be, in the order the reader offers them. Keep in sync with `firestore.rules`. */
export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'orange', 'purple'] as const;

export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** Highlights saved before there was a choice of color are yellow. */
export const DEFAULT_HIGHLIGHT_COLOR: HighlightColor = 'yellow';

/** A verse or range of verses within one chapter, by verse number. */
export interface VerseSpan {
  start: number;
  end: number;
}

/**
 * Something a user marked on a verse or range. It stores verse ids rather than text,
 * so it appears in every translation and copies no scripture.
 */
export interface Annotation {
  id: string;
  type: AnnotationType;
  /** The `bbccc` start of its verse ids, for finding a chapter's annotations. */
  chapterId: string;
  startVerse: VerseId;
  endVerse: VerseId;
  /** Only on notes. */
  text?: string;
  /** Only on highlights. Read it through `highlightColorOf`, since highlights saved before colors have none. */
  color?: HighlightColor;
  /** Only on bookmarks. Read it through `collectionIdOf`, since bookmarks saved before collections have none. */
  collectionId?: string;
}

/** How My verses orders a user's annotations: newest first, or as they appear in the Bible. */
export type AnnotationOrder = 'recent' | 'bible';

export function isHighlightColor(value: unknown): value is HighlightColor {
  return HIGHLIGHT_COLORS.includes(value as HighlightColor);
}

/** A highlight's color, or the default for one saved before there was a choice. */
export function highlightColorOf({color}: Pick<Annotation, 'color'>): HighlightColor {
  return color ?? DEFAULT_HIGHLIGHT_COLOR;
}

export function verseIdIn({book, chapter}: ChapterRef, verse: number): VerseId {
  return formatVerseId({book: BIBLE_BOOKS.indexOf(book) + 1, chapter, verse});
}

export function chapterIdOf(reference: ChapterRef): string {
  return verseIdIn(reference, 1).slice(0, 5);
}

export function spanOf({startVerse, endVerse}: Pick<Annotation, 'startVerse' | 'endVerse'>): VerseSpan {
  return {start: parseVerseId(startVerse)?.verse ?? 0, end: parseVerseId(endVerse)?.verse ?? 0};
}

export function spanContains({start, end}: VerseSpan, verse: number): boolean {
  return verse >= start && verse <= end;
}

export function spansOverlap(a: VerseSpan, b: VerseSpan): boolean {
  return a.start <= b.end && b.start <= a.end;
}

/**
 * The selection after tapping a verse. The first tap selects it, tapping it again clears it,
 * tapping another verse makes a range between them, and tapping after a range starts over.
 */
export function selectVerse(current: VerseSpan | null, verse: number): VerseSpan | null {
  if (!current || current.start !== current.end) {
    return {start: verse, end: verse};
  }

  if (current.start === verse) {
    return null;
  }

  return {start: Math.min(current.start, verse), end: Math.max(current.start, verse)};
}

/**
 * The color every verse of a selection is highlighted in, or null when any verse has no highlight or the colors
 * differ. The reader marks this color's swatch as chosen.
 */
export function selectionHighlightColor(highlights: readonly Annotation[], span: VerseSpan): HighlightColor | null {
  let shared: HighlightColor | null = null;

  for (let verse = span.start; verse <= span.end; verse += 1) {
    const covering = highlights.find((highlight) => spanContains(spanOf(highlight), verse));
    const color = covering ? highlightColorOf(covering) : null;

    if (!color || (shared && color !== shared)) {
      return null;
    }

    shared = color;
  }

  return shared;
}

/** A run of verses highlighted in one color. */
export interface HighlightPiece extends VerseSpan {
  color: HighlightColor;
}

/** The writes that make a chapter's highlights match a change: one document per piece. */
export interface HighlightPlan {
  /** Existing highlights given new verses or a new color. */
  updates: Array<{id: string; piece: HighlightPiece}>;
  creates: HighlightPiece[];
  removes: string[];
}

/** Joins pieces that touch and share a color, so painting a gap back in leaves one highlight, not three. */
function mergePieces(pieces: HighlightPiece[]): HighlightPiece[] {
  const merged: HighlightPiece[] = [];

  for (const piece of [...pieces].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);

    if (last && last.color === piece.color && last.end + 1 >= piece.start) {
      last.end = Math.max(last.end, piece.end);
    } else {
      merged.push({...piece});
    }
  }

  return merged;
}

/**
 * Paints a selection's verses in a color, or clears them with null, like a highlighter pen: only the selected verses
 * change. A highlight reaching past the selection keeps its other verses, so clearing the middle of one splits it
 * in two, and pieces of one color that end up side by side join into one. The plan reuses the existing documents
 * where it can, and adds one only when a highlight is split.
 */
export function paintHighlights(
  highlights: readonly Annotation[],
  span: VerseSpan,
  color: HighlightColor | null,
): HighlightPlan {
  // Highlights just beside the selection count too, so a piece painted their color joins them.
  const reach = {start: span.start - 1, end: span.end + 1};
  const touching = highlights
    .filter((highlight) => spansOverlap(spanOf(highlight), reach))
    .sort((a, b) => spanOf(a).start - spanOf(b).start);
  const pieces: HighlightPiece[] = [];

  for (const highlight of touching) {
    const {start, end} = spanOf(highlight);
    const kept = highlightColorOf(highlight);

    if (start < span.start) {
      pieces.push({start, end: span.start - 1, color: kept});
    }

    if (end > span.end) {
      pieces.push({start: span.end + 1, end, color: kept});
    }
  }

  if (color) {
    pieces.push({...span, color});
  }

  const merged = mergePieces(pieces);
  const plan: HighlightPlan = {updates: [], creates: merged.slice(touching.length), removes: []};

  touching.forEach((highlight, index) => {
    const piece = merged[index];

    if (!piece) {
      plan.removes.push(highlight.id);

      return;
    }

    const {start, end} = spanOf(highlight);

    if (start !== piece.start || end !== piece.end || highlight.color !== piece.color) {
      plan.updates.push({id: highlight.id, piece});
    }
  });

  return plan;
}
