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
import type {CollectionSummary, NewBookmark} from '@/firebase/collections';
import type {BookmarkChoice} from './BookmarkChoices';

import {
  chapterIdOf,
  collectionsHolding,
  DEFAULT_COLLECTION_ID,
  DEFAULT_COLLECTION_NAME,
  formatReference,
  highlightColorOf,
  needsDefaultCollection,
  paintHighlights,
  planBookmarkSave,
  selectionHighlightColor,
  selectVerse,
  spanContains,
  spanOf,
  spansOverlap,
  verseIdIn,
  WRITE_LIMITS,
} from '@bible-center/core';

import {useId, useState} from 'react';
import {Link} from 'react-router';
import {Alert, Drawer, Popover} from '@mantine/core';
import {memorizePath} from '@/bible/paths';
import {BlockedNotice} from '@/components/BlockedNotice';
import {collectionNameOf, joinNames} from '@/components/collections/collectionNames';
import {useCollections} from '@/components/collections/useCollections';
import {HIGHLIGHT_COLOR_NAMES} from '@/components/highlightColors';
import {VerseText} from '@/components/VerseText';
import {newCollectionId} from '@/firebase/collections';
import {useAuthStore} from '@/stores/auth';
import {BookmarkChoices} from './BookmarkChoices';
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
  /** Phones choose bookmark collections in a sheet rather than a popover. */
  isPhone: boolean;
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
  isPhone,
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
    fullKind,
    add,
    saveBookmarks,
    removeAll,
    changeHighlights,
    updateNote,
  } = useChapterAnnotations(isAllowed ? user?.uid : undefined, reference);
  const collections = useCollections(isAllowed ? user?.uid : undefined);
  // Until annotations load, an action cannot know what is already marked, and could add a duplicate instead of removing.
  const areActionsDisabled = isLoading || isSaving || hasLoadError;
  const [noteEditor, setNoteEditor] = useState<NoteEditor | null>(null);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const bookmarkTitleId = useId();
  const highlights = ofType(annotations, 'highlight');
  const bookmarks = ofType(annotations, 'bookmark');
  const notes = ofType(annotations, 'note');
  // The default collection is offered before it exists, so a first bookmark can create it.
  const offeredCollections: CollectionSummary[] = needsDefaultCollection(collections.collections, bookmarks)
    ? [{id: DEFAULT_COLLECTION_ID, name: DEFAULT_COLLECTION_NAME, bookmarkCount: 0}, ...collections.collections]
    : collections.collections;
  const isBookmarkDisabled = areActionsDisabled || collections.isLoading || collections.hasLoadError;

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
    setIsBookmarking(false);
    onSelectionChange(null, {keepWords: true});
  }

  function tapVerse(verse: number): void {
    // Dragging across words to copy them should not also select the verse.
    if (!window.getSelection()?.toString()) {
      setIsBookmarking(false);
      onSelectionChange(selectVerse(selection, verse));
    }
  }

  function clearSelection(): void {
    setIsBookmarking(false);
    onSelectionChange(null);
  }

  function versesOf({start, end}: VerseSpan): NewBookmark {
    return {
      chapterId: chapterIdOf(reference),
      startVerse: verseIdIn(reference, start),
      endVerse: verseIdIn(reference, end),
    };
  }

  function toNewAnnotation(type: AnnotationType, span: VerseSpan): NewAnnotation {
    return {type, ...versesOf(span)};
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

  /** The offered collections holding a bookmark that overlaps the selection, which start checked. */
  function holdingCollections(span: VerseSpan): string[] {
    return collectionsHolding(bookmarks, span).filter((id) => offeredCollections.some((each) => each.id === id));
  }

  /**
   * Saves the bookmark popover: the selection goes into each newly checked collection, including any named there, and
   * leaves each unchecked one; see `planBookmarkSave`.
   */
  async function saveBookmarkChoice(span: VerseSpan, {checked, newNames}: BookmarkChoice): Promise<void> {
    const plan = planBookmarkSave(bookmarks, span, checked);
    const addTo = [
      ...offeredCollections.filter(({id}) => plan.addTo.includes(id)),
      ...newNames.map((name) => ({id: newCollectionId(user?.uid ?? ''), name})),
    ];
    // Closes the tools, and the popover with them, once saved.
    await change(() => saveBookmarks(versesOf(span), addTo, plan.removes));
  }

  /**
   * "Bookmarks and Comfort", the collections a selection is bookmarked in, in the popover's order, or null when it is
   * in none.
   */
  function bookmarkedIn(span: VerseSpan): string | null {
    const order = (id: string) => {
      const index = offeredCollections.findIndex((each) => each.id === id);

      return index === -1 ? offeredCollections.length : index;
    };
    const names = collectionsHolding(bookmarks, span)
      .sort((a, b) => order(a) - order(b))
      .map((id) => collectionNameOf(offeredCollections, id));

    return names.length > 0 ? joinNames(names) : null;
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

  /** What the tools say about the selection's highlight, and how to change it. */
  function describeHighlight(span: VerseSpan): string | null {
    const shared = selectionHighlightColor(highlights, span);

    if (shared) {
      const name = HIGHLIGHT_COLOR_NAMES[shared].toLowerCase();

      return `${describe(span)} is highlighted ${name}. Choose another color to change it, or ${name} again to remove it.`;
    }

    if (overlapping(highlights, span).length > 0) {
      return `${describe(span)} is partly highlighted, or in more than one color. Choose a color to highlight all of it.`;
    }

    return null;
  }

  /** What the tools say about the selection: its highlight and the collections it is bookmarked in. */
  function describeSelection(span: VerseSpan): string {
    if (!canAnnotate) {
      return `${describe(span)} selected.`;
    }

    const highlight = describeHighlight(span);
    const collectionNames = bookmarkedIn(span);

    if (highlight && collectionNames) {
      return `${highlight} It is bookmarked in ${collectionNames}.`;
    }

    if (highlight) {
      return highlight;
    }

    if (collectionNames) {
      return `${describe(span)} is bookmarked in ${collectionNames}.`;
    }

    return span.start === span.end
      ? `${describe(span)} selected. Select another verse to make a range.`
      : `${describe(span)} selected.`;
  }

  /** The bookmark popover's contents, for a popover or, on phones, a sheet. */
  function bookmarkChoices(span: VerseSpan) {
    return (
      <BookmarkChoices
        heading={isPhone ? undefined : {id: bookmarkTitleId, text: `Save ${describe(span)} to`}}
        collections={offeredCollections}
        initiallyChecked={holdingCollections(span)}
        isSaving={isSaving}
        onSave={(choice) => void saveBookmarkChoice(span, choice)}
        onCancel={() => setIsBookmarking(false)}
        isSheet={isPhone}
      />
    );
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
                      <Popover
                        opened={isBookmarking && !isPhone}
                        onChange={setIsBookmarking}
                        position="bottom-start"
                        width={340}
                        shadow="md"
                        trapFocus
                        returnFocus
                      >
                        <Popover.Target>
                          <button
                            type="button"
                            className={isBookmarking ? classes.toolOpen : classes.tool}
                            aria-haspopup="dialog"
                            aria-expanded={isBookmarking}
                            disabled={isBookmarkDisabled}
                            onClick={() => setIsBookmarking((open) => !open)}
                          >
                            {overlapping(bookmarks, selection).length > 0 ? 'Bookmarked' : 'Bookmark'}
                          </button>
                        </Popover.Target>
                        <Popover.Dropdown className={classes.bookmarkPopover} aria-labelledby={bookmarkTitleId}>
                          {isBookmarking && !isPhone && bookmarkChoices(selection)}
                        </Popover.Dropdown>
                      </Popover>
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
                  <button type="button" className={classes.tool} onClick={clearSelection}>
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
        (fullKind === 'annotations' ? (
          <Alert color="red" mt="md">
            {`You have ${WRITE_LIMITS.annotations.toLocaleString('en-US')} highlights, bookmarks and notes, the most one account can keep. Remove some in `}
            <Link to="/my-verses">My verses</Link>
            {' to add more.'}
          </Alert>
        ) : fullKind === 'collections' ? (
          <Alert color="red" mt="md">
            {`You have ${WRITE_LIMITS.collections.toLocaleString('en-US')} collections, the most one account can keep. Delete some in `}
            <Link to="/my-verses?show=bookmark">My verses</Link>
            {' to add more.'}
          </Alert>
        ) : (
          <Alert color="red" mt="md">
            Your change could not be saved. Check your connection and try again.
          </Alert>
        ))}

      {isPhone && selection && (
        <Drawer
          opened={isBookmarking}
          onClose={() => setIsBookmarking(false)}
          position="bottom"
          size="auto"
          title={`Save ${describe(selection)} to`}
          classNames={{
            content: classes.bookmarkSheet,
            body: classes.bookmarkSheetBody,
            title: classes.bookmarkSheetTitle,
          }}
        >
          {isBookmarking && bookmarkChoices(selection)}
        </Drawer>
      )}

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
