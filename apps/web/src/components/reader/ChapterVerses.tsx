import type {
  Annotation,
  AnnotationType,
  ChapterRef,
  HighlightColor,
  Verse,
  VerseReference,
  VerseSpan,
} from '@bible-center/core';

import type {HighlightWrites, NewAnnotation} from '@/firebase/annotations';

import {
  chapterIdOf,
  formatReference,
  highlightColorOf,
  paintHighlights,
  selectionHighlightColor,
  selectVerse,
  spanContains,
  spanOf,
  spansOverlap,
  verseIdIn,
  WRITE_LIMITS,
} from '@bible-center/core';

import {useState} from 'react';
import {Link} from 'react-router';
import {Alert} from '@mantine/core';
import {memorizePath} from '@/bible/paths';
import {BlockedNotice} from '@/components/BlockedNotice';
import {HIGHLIGHT_COLOR_NAMES} from '@/components/highlightColors';
import {VerseText} from '@/components/VerseText';
import {useAuthStore} from '@/stores/auth';
import {HighlightSwatches} from './HighlightSwatches';
import {NoteDialog} from './NoteDialog';
import {useChapterAnnotations} from './useChapterAnnotations';
import classes from './ChapterVerses.module.scss';

interface ChapterVersesProps {
  reference: ChapterRef;
  verses: Verse[];
  /** The verse a link pointed to, if any. */
  targetVerse: number | null;
  selection: VerseSpan | null;
  /** The verse the word panel is on, marked when it steps through a range; null when it is not. */
  studiedVerse: number | null;
  /** Called with the new selection. `keepWords` is set when the tools clear it after a change, so the word panel stays. */
  onSelectionChange: (selection: VerseSpan | null, options?: {keepWords?: boolean}) => void;
  /** A button among the selection's tools that shows the original words, such as "Hebrew words", on phones. */
  wordsTool?: {label: string; onClick: () => void};
}

interface NoteEditor {
  span: VerseSpan;
  note: Annotation | null;
}

function ofType(annotations: Annotation[], type: AnnotationType): Annotation[] {
  return annotations.filter((annotation) => annotation.type === type);
}

function overlapping(annotations: Annotation[], span: VerseSpan): Annotation[] {
  return annotations.filter((annotation) => spansOverlap(spanOf(annotation), span));
}

const RibbonIcon = (
  <svg width="13" height="16" viewBox="0 0 13 16" fill="currentColor" role="img" aria-label="Bookmarked">
    <path d="M0 0h13v16l-6.5-4L0 16z" />
  </svg>
);

/**
 * A chapter's verses. Anyone can select a verse, alone or as a range, to study its original words.
 * Allowlisted users can also annotate the selection.
 */
export function ChapterVerses({
  reference,
  verses,
  targetVerse,
  selection,
  studiedVerse,
  onSelectionChange,
  wordsTool,
}: ChapterVersesProps) {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const isAllowed = status === 'allowed';
  // A blocked account still sees its annotations, but cannot change them.
  const isBlocked = useAuthStore((state) => isAllowed && state.isBlocked);
  const canAnnotate = isAllowed && !isBlocked;
  const {
    annotations,
    hasLoadError,
    isLoading,
    isSaving,
    hasError,
    isFull,
    add,
    removeAll,
    changeHighlights,
    updateNote,
  } = useChapterAnnotations(isAllowed ? user?.uid : undefined, reference);
  // Until annotations load, an action cannot know what is already marked, and could add a duplicate instead of removing.
  const areActionsDisabled = isLoading || isSaving || hasLoadError;
  const [noteEditor, setNoteEditor] = useState<NoteEditor | null>(null);
  const highlights = ofType(annotations, 'highlight');
  const bookmarks = ofType(annotations, 'bookmark');
  const notes = ofType(annotations, 'note');

  const referenceTo = ({start, end}: VerseSpan): VerseReference => ({
    book: reference.book,
    startChapter: reference.chapter,
    startVerse: start,
    endChapter: reference.chapter,
    endVerse: end,
  });
  const describe = (span: VerseSpan) => formatReference(referenceTo(span));

  /** Closes the tools once a change is made, leaving the word panel on the verse. */
  function finishSelection() {
    onSelectionChange(null, {keepWords: true});
  }

  function tapVerse(verse: number): void {
    // Dragging across words to copy them should not also select the verse.
    if (!window.getSelection()?.toString()) {
      onSelectionChange(selectVerse(selection, verse));
    }
  }

  function toNewAnnotation(type: AnnotationType, {start, end}: VerseSpan): NewAnnotation {
    return {
      type,
      chapterId: chapterIdOf(reference),
      startVerse: verseIdIn(reference, start),
      endVerse: verseIdIn(reference, end),
    };
  }

  /** Makes a change to the selection's annotations, then closes the tools. */
  async function change(run: () => Promise<unknown>): Promise<void> {
    try {
      await run();
    } catch {
      // The alert below the chapter says what went wrong, and the selection stays so they can try again.
      return;
    }

    finishSelection();
  }

  /** Removes the selection's bookmarks if it has any, and otherwise adds one. */
  function toggleBookmark(span: VerseSpan): Promise<void> {
    const covering = overlapping(bookmarks, span);

    return change(() =>
      covering.length > 0 ? removeAll(covering.map(({id}) => id)) : add(toNewAnnotation('bookmark', span)),
    );
  }

  /**
   * Highlights the selected verses in a color, or clears them when it is the color they already share. Only the
   * selected verses change; see `paintHighlights`.
   */
  function chooseHighlight(color: HighlightColor, span: VerseSpan): Promise<void> {
    const plan = paintHighlights(highlights, span, selectionHighlightColor(highlights, span) === color ? null : color);
    const writes: HighlightWrites = {
      updates: plan.updates.map(({id, piece}) => ({
        id,
        startVerse: verseIdIn(reference, piece.start),
        endVerse: verseIdIn(reference, piece.end),
        color: piece.color,
      })),
      creates: plan.creates.map((piece) => ({...toNewAnnotation('highlight', piece), color: piece.color})),
      removes: plan.removes,
    };

    return change(() => changeHighlights(writes));
  }

  /** What the tools say about the selection, and how to change its highlight. */
  function describeSelection(span: VerseSpan): string {
    const shared = selectionHighlightColor(highlights, span);

    if (canAnnotate && shared) {
      const name = HIGHLIGHT_COLOR_NAMES[shared].toLowerCase();

      return `${describe(span)} is highlighted ${name}. Choose another color to change it, or ${name} again to remove it.`;
    }

    if (canAnnotate && overlapping(highlights, span).length > 0) {
      return `${describe(span)} is partly highlighted, or in more than one color. Choose a color to highlight all of it.`;
    }

    return span.start === span.end && canAnnotate
      ? `${describe(span)} selected. Select another verse to make a range.`
      : `${describe(span)} selected.`;
  }

  async function saveNote(text: string): Promise<void> {
    if (!noteEditor) {
      return;
    }

    if (noteEditor.note) {
      await updateNote(noteEditor.note.id, text);
    } else {
      await add({...toNewAnnotation('note', noteEditor.span), text});
    }

    setNoteEditor(null);
    finishSelection();
  }

  async function deleteNote(): Promise<void> {
    if (noteEditor?.note) {
      await removeAll([noteEditor.note.id]);
    }

    setNoteEditor(null);
    finishSelection();
  }

  return (
    <>
      {bookmarks.length > 0 && <div className={classes.ribbon} aria-hidden="true" />}

      {status === 'signedOut' && (
        <p className={classes.signInHint}>
          <Link to="/sign-in">Sign in</Link>
          {' to highlight, bookmark and add notes to verses.'}
        </p>
      )}

      {/* Without this, a failed load would look like having no annotations. */}
      {hasLoadError && (
        <Alert color="red" mb="md">
          Your highlights, bookmarks and notes could not be loaded. Check your connection and refresh the page.
        </Alert>
      )}

      {verses.map(({verse, text}) => {
        const isSelected = selection !== null && spanContains(selection, verse);
        const isBookmarkStart = bookmarks.some((bookmark) => spanOf(bookmark).start === verse);
        const highlight = highlights.find((each) => spanContains(spanOf(each), verse));
        const verseNotes = notes.filter((note) => spanOf(note).end === verse);

        return (
          <div key={verse}>
            <VerseText
              id={`v${verse}`}
              verse={verse}
              text={text}
              isMarked={isSelected || targetVerse === verse}
              highlightColor={highlight ? highlightColorOf(highlight) : null}
              marker={isBookmarkStart ? <span className={classes.bookmarkMarker}>{RibbonIcon}</span> : null}
              onSelect={() => tapVerse(verse)}
              isSelected={isSelected}
              isStudied={studiedVerse === verse}
            />

            {verseNotes.map((note) => (
              <div key={note.id} className={classes.note}>
                <p className={classes.noteText}>{note.text}</p>
                {canAnnotate && (
                  <button
                    type="button"
                    className={classes.noteEdit}
                    onClick={() => setNoteEditor({span: spanOf(note), note})}
                  >
                    {`Edit note on ${describe(spanOf(note))}`}
                  </button>
                )}
              </div>
            ))}

            {selection?.end === verse && (
              <div className={classes.tools} role="group" aria-label={`Actions for ${describe(selection)}`}>
                <p className={classes.toolsLabel}>{describeSelection(selection)}</p>
                <div className={classes.toolButtons}>
                  {canAnnotate && (
                    <>
                      <HighlightSwatches
                        chosen={selectionHighlightColor(highlights, selection)}
                        disabled={areActionsDisabled}
                        onChoose={(color) => void chooseHighlight(color, selection)}
                      />
                      <button
                        type="button"
                        className={classes.tool}
                        disabled={areActionsDisabled}
                        onClick={() => void toggleBookmark(selection)}
                      >
                        {overlapping(bookmarks, selection).length > 0 ? 'Remove bookmark' : 'Bookmark'}
                      </button>
                      <button
                        type="button"
                        className={classes.tool}
                        disabled={areActionsDisabled}
                        onClick={() => setNoteEditor({span: selection, note: overlapping(notes, selection)[0] ?? null})}
                      >
                        {overlapping(notes, selection).length > 0 ? 'Edit note' : 'Add note'}
                      </button>
                    </>
                  )}
                  {wordsTool && (
                    <button type="button" className={classes.tool} onClick={wordsTool.onClick}>
                      {wordsTool.label}
                    </button>
                  )}
                  <Link className={classes.tool} to={memorizePath(referenceTo(selection))}>
                    Memorize
                  </Link>
                  <button type="button" className={classes.tool} onClick={() => onSelectionChange(null)}>
                    Clear selection
                  </button>
                </div>
                {isBlocked && (
                  <BlockedNotice>
                    {
                      'Your account is blocked, so you cannot highlight, bookmark or add notes. Your saved verses are still in '
                    }
                    <Link to="/my-verses">My verses</Link>.
                  </BlockedNotice>
                )}
              </div>
            )}
          </div>
        );
      })}

      {hasError &&
        (isFull ? (
          <Alert color="red" mt="md">
            {`You have ${WRITE_LIMITS.annotations.toLocaleString('en-US')} highlights, bookmarks and notes, the most one account can keep. Remove some in `}
            <Link to="/my-verses">My verses</Link>
            {' to add more.'}
          </Alert>
        ) : (
          <Alert color="red" mt="md">
            Your change could not be saved. Check your connection and try again.
          </Alert>
        ))}

      {noteEditor && (
        <NoteDialog
          title={`Note on ${describe(noteEditor.span)}`}
          initialText={noteEditor.note?.text ?? ''}
          isExisting={noteEditor.note !== null}
          isSaving={isSaving}
          onSave={(text) => void saveNote(text)}
          onDelete={() => void deleteNote()}
          onClose={() => setNoteEditor(null)}
        />
      )}
    </>
  );
}
