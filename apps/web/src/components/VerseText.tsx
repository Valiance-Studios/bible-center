import type {HighlightColor} from '@bible-center/core';
import type {ReactNode} from 'react';

import {HighlightMark} from './HighlightMark';
import classes from './VerseText.module.scss';

interface VerseTextProps {
  verse: number;
  text: string;
  id?: string;
  /** Outlines the verse, for a selection or the verse a link pointed to. */
  isMarked?: boolean;
  /** The color of a highlight on this verse, if it has one. */
  highlightColor?: HighlightColor | null;
  /** Shown just before the verse number, such as a bookmark. */
  marker?: ReactNode;
  /** Makes the verse selectable. The number is a real button, so this also works from a keyboard. */
  onSelect?: () => void;
  isSelected?: boolean;
  /** Marks the number of the verse whose words the word panel shows, when a range is selected. */
  isStudied?: boolean;
}

/** One verse of Scripture with its number, as the reader and search results show it. */
export function VerseText({
  verse,
  text,
  id,
  isMarked = false,
  highlightColor = null,
  marker,
  onSelect,
  isSelected,
  isStudied = false,
}: VerseTextProps) {
  const paragraphClass = [isMarked ? classes.markedVerse : classes.verse, onSelect ? classes.selectable : ''].join(' ');

  return (
    <p id={id} className={paragraphClass} onClick={onSelect}>
      {marker}
      {onSelect ? (
        <button
          type="button"
          className={isStudied ? classes.studiedNumberButton : classes.numberButton}
          aria-label={`Select verse ${verse}`}
          aria-pressed={isSelected}
          onClick={(event) => {
            // The paragraph's own click would otherwise select it a second time.
            event.stopPropagation();
            onSelect();
          }}
        >
          {verse}
        </button>
      ) : (
        <sup className={classes.number}>{verse}</sup>
      )}
      {highlightColor ? <HighlightMark color={highlightColor}>{text}</HighlightMark> : text}
    </p>
  );
}
