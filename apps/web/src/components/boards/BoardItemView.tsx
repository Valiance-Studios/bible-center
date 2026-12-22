import type {KeyboardEvent} from 'react';
import type {TranslationProvider} from '@/bible/translations';
import type {PlacedItem} from '@/firebase/boardItems';

import {Link} from 'react-router';
import {referenceOf} from '@bible-center/core';
import {UnstyledButton} from '@mantine/core';
import {referencePath} from '@/bible/paths';
import {useSpanText} from '@/bible/useSpanText';
import {KEY_STEP} from './canvasView';
import {itemLabel, verseItemReference} from './itemWords';
import {tintClass} from './tints';
import {VersePassage} from './VersePassage';
import classes from './Board.module.scss';

/** What the keyboard asks of an item: to move or resize by so many board pixels. */
export type KeyChange = {move: {dx: number; dy: number}} | {resize: {dw: number; dh: number}};

interface BoardItemViewProps {
  item: PlacedItem;
  translation: TranslationProvider;
  isSelected: boolean;
  /** The board's zoom, so the tools above a selected item stay the same size on screen. */
  zoom: number;
  /** Leave out for an account that cannot change its boards. */
  actions?: {
    onSelect: () => void;
    onDeselect: () => void;
    onKey: (change: KeyChange) => void;
    onEdit: () => void;
    onFront: () => void;
    onDelete: () => void;
  };
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const GripIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="9" cy="6" r="1.6" />
    <circle cx="15" cy="6" r="1.6" />
    <circle cx="9" cy="12" r="1.6" />
    <circle cx="15" cy="12" r="1.6" />
    <circle cx="9" cy="18" r="1.6" />
    <circle cx="15" cy="18" r="1.6" />
  </svg>
);

const PencilIcon = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </svg>
);

function VerseBody({item, translation}: {item: PlacedItem & {kind: 'verse'}; translation: TranslationProvider}) {
  const {passage} = useSpanText(item, translation);
  const reference = referenceOf(item);

  return (
    <div className={classes.verse}>
      <VersePassage
        reference={
          reference ? (
            <Link className={classes.verseReference} to={referencePath(reference)}>
              {verseItemReference(item)}
            </Link>
          ) : null
        }
        translation={translation.abbreviation}
        sections={passage.sections}
        isPending={passage.isPending}
        isError={passage.isError}
      />
    </div>
  );
}

/** One item on the board. Selecting it shows its tools and the handle that resizes it. */
export function BoardItemView({item, translation, isSelected, zoom, actions}: BoardItemViewProps) {
  const label = itemLabel(item);
  const tint = item.kind === 'text' ? tintClass(item.color) : '';
  const counterZoom = {transform: `scale(${(1 / zoom).toFixed(3)})`};

  function keyChange(event: KeyboardEvent, resizeOnly: boolean) {
    const arrow = ARROWS[event.key];

    if (arrow) {
      event.preventDefault();
      const [x, y] = arrow;

      actions?.onKey(
        event.shiftKey || resizeOnly
          ? {resize: {dw: x * KEY_STEP, dh: y * KEY_STEP}}
          : {move: {dx: x * KEY_STEP, dy: y * KEY_STEP}},
      );
    } else if (event.key === 'Escape') {
      if (event.currentTarget instanceof HTMLElement) {
        event.currentTarget.blur();
      }

      actions?.onDeselect();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      actions?.onDelete();
    }
  }

  return (
    <article
      className={[classes.item, tint, isSelected ? classes.selected : ''].join(' ')}
      data-item={item.id}
      aria-label={label}
      style={{left: item.x, top: item.y, width: item.w, height: item.h, zIndex: item.z}}
    >
      {actions && (
        <UnstyledButton
          className={classes.grip}
          data-grip
          aria-label={`Move ${label}. Arrow keys move it, Shift and arrow keys resize it.`}
          onFocus={actions.onSelect}
          onKeyDown={(event) => keyChange(event, false)}
        >
          {GripIcon}
        </UnstyledButton>
      )}

      <div className={classes.clip}>
        {item.kind === 'text' ? (
          <p className={classes.note}>{item.text}</p>
        ) : (
          <VerseBody item={item} translation={translation} />
        )}
      </div>

      {actions && isSelected && (
        <>
          <div className={classes.tools} role="toolbar" aria-label={`Actions for ${label}`} style={counterZoom}>
            <UnstyledButton className={classes.tool} onClick={actions.onEdit}>
              {PencilIcon}
              Edit and tag
            </UnstyledButton>
            <UnstyledButton className={classes.tool} onClick={actions.onFront}>
              Bring to front
            </UnstyledButton>
            <UnstyledButton className={classes.dangerTool} onClick={actions.onDelete}>
              Delete
            </UnstyledButton>
          </div>
          <UnstyledButton
            className={classes.resize}
            data-resize
            aria-label={`Resize ${label}`}
            style={counterZoom}
            onKeyDown={(event) => keyChange(event, true)}
          >
            <span />
          </UnstyledButton>
        </>
      )}
    </article>
  );
}
