import type {Dispatch, PointerEvent, ReactNode, SetStateAction} from 'react';
import type {ItemPlacement} from '@bible-center/core';
import type {TranslationProvider} from '@/bible/translations';
import type {PlacedItem, SlotItem} from '@/firebase/boardItems';
import type {KeyChange} from './BoardItemView';
import type {CanvasView, Size} from './canvasView';
import type {LinkTargets} from './useLinkedBoards';

import {useRef, useState} from 'react';
import {UnstyledButton} from '@mantine/core';
import {BoardItemView} from './BoardItemView';
import {fitView, itemSize, ZOOM_STEP, zoomAround} from './canvasView';
import {childrenIn} from './itemWords';
import classes from './Board.module.scss';

/** What a pointer pressed on the board is doing until it lets go. */
type Drag =
  | {mode: 'pan'; startX: number; startY: number; origin: CanvasView['pan']}
  | {mode: 'move' | 'resize'; startX: number; startY: number; origin: PlacedItem; hasMoved: boolean};

/** Two fingers on the board, zooming around the point between them. */
interface Pinch {
  distance: number;
  middle: {x: number; y: number};
  view: CanvasView;
}

/** The handles and actions an item has, for someone who can change the board, or try a sample one. */
export interface ItemEditing {
  /** Shows an item moved or resized, without saving it yet. */
  onMove: (id: string, placement: Partial<ItemPlacement>) => void;
  /** Saves where a dragged item ended up. */
  onMoved: (id: string) => void;
  onKey: (item: PlacedItem, change: KeyChange) => void;
  onFront: (item: PlacedItem) => void;
  onPrint: (item: PlacedItem) => void;
  /** Leave out both on a sample board, whose items stay what they are. */
  onEdit?: (item: PlacedItem) => void;
  onDelete?: (item: PlacedItem) => void;
}

interface BoardCanvasProps {
  boardId: string;
  items: readonly PlacedItem[];
  /** The items in the board's carousels. */
  slots: readonly SlotItem[];
  /** Which item each carousel shows, by its place in it; the first if not set. */
  carouselIndexes: Readonly<Record<string, number>>;
  onCarouselShow: (carouselId: string, index: number) => void;
  translation: TranslationProvider;
  /** What the board's links open, for their cards. */
  linkedBoards: LinkTargets;
  view: CanvasView;
  setView: Dispatch<SetStateAction<CanvasView>>;
  viewportRef: (element: HTMLElement | null) => void;
  viewportSize: () => Size;
  zoomBy: (factor: number) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Leave out for an account that cannot change its boards. */
  editing?: ItemEditing;
  /** Shown over the board, such as its empty state or a note of what was done. */
  children?: ReactNode;
}

const MinusIcon = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M5 12h14" />
  </svg>
);

const PlusIcon = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const FitIcon = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);

/** The distance between two points, and the point halfway. */
function spread(a: {x: number; y: number}, b: {x: number; y: number}) {
  return {distance: Math.hypot(a.x - b.x, a.y - b.y), middle: {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}};
}

/**
 * The board's paper, which goes on in every direction. Dragging empty space pans it, dragging an item moves it,
 * and its corner handle resizes it. Two fingers pinch to zoom.
 */
export function BoardCanvas({
  boardId,
  items,
  slots,
  carouselIndexes,
  onCarouselShow,
  translation,
  linkedBoards,
  view,
  setView,
  viewportRef,
  viewportSize,
  zoomBy,
  selectedId,
  onSelect,
  editing,
  children,
}: BoardCanvasProps) {
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const pinch = useRef<Pinch | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const zoomPercent = Math.round(view.zoom * 100);
  const grid = Math.round(24 * view.zoom * 100) / 100;

  function pointOf(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();

    return {x: event.clientX - rect.left, y: event.clientY - rect.top};
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    const target = event.target as Element;
    const handle = target.closest('[data-resize], [data-grip]');

    if (!handle && target.closest('button, a, input, select, textarea')) {
      return;
    }

    pointers.current.set(event.pointerId, pointOf(event));
    event.currentTarget.setPointerCapture(event.pointerId);

    if (pointers.current.size === 2) {
      const [first, second] = [...pointers.current.values()];

      // A second finger turns whatever the first was doing into a pinch.
      drag.current = null;
      pinch.current = first && second ? {...spread(first, second), view} : null;

      return;
    }

    const itemId = target.closest('[data-item]')?.getAttribute('data-item');
    const item = itemId ? items.find(({id}) => id === itemId) : undefined;
    const start = {startX: event.clientX, startY: event.clientY};

    if (item && editing) {
      drag.current = {
        ...start,
        mode: target.closest('[data-resize]') ? 'resize' : 'move',
        origin: item,
        hasMoved: false,
      };
      onSelect(item.id);
    } else {
      drag.current = {...start, mode: 'pan', origin: view.pan};
      onSelect(null);
    }

    setIsDragging(true);
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!pointers.current.has(event.pointerId)) {
      return;
    }

    pointers.current.set(event.pointerId, pointOf(event));

    const [first, second] = [...pointers.current.values()];

    if (pinch.current && first && second) {
      const start = pinch.current;
      const now = spread(first, second);
      const zoomed = zoomAround(
        start.view,
        (start.view.zoom * now.distance) / start.distance,
        start.middle.x,
        start.middle.y,
      );

      setView({
        zoom: zoomed.zoom,
        pan: {x: zoomed.pan.x + now.middle.x - start.middle.x, y: zoomed.pan.y + now.middle.y - start.middle.y},
      });

      return;
    }

    const current = drag.current;

    if (!current) {
      return;
    }

    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;

    if (current.mode === 'pan') {
      setView((before) => ({...before, pan: {x: current.origin.x + dx, y: current.origin.y + dy}}));
    } else if (editing) {
      const {origin} = current;

      current.hasMoved = true;
      editing.onMove(
        origin.id,
        current.mode === 'move'
          ? {x: Math.round(origin.x + dx / view.zoom), y: Math.round(origin.y + dy / view.zoom)}
          : itemSize(origin.w + dx / view.zoom, origin.h + dy / view.zoom),
      );
    }
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    pointers.current.delete(event.pointerId);

    const current = drag.current;

    if (current && current.mode !== 'pan' && current.hasMoved) {
      editing?.onMoved(current.origin.id);
    }

    drag.current = null;

    if (pointers.current.size < 2) {
      pinch.current = null;
    }

    if (pointers.current.size === 0) {
      setIsDragging(false);
    }
  }

  return (
    <section
      ref={viewportRef}
      className={isDragging ? classes.draggingViewport : classes.viewport}
      aria-label="Board. Drag empty space to move around."
      style={{backgroundSize: `${grid}px ${grid}px`, backgroundPosition: `${view.pan.x}px ${view.pan.y}px`}}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className={classes.world}
        style={{transform: `translate(${view.pan.x}px, ${view.pan.y}px) scale(${view.zoom})`}}
      >
        {items.map((item) => (
          <BoardItemView
            key={item.id}
            boardId={boardId}
            item={item}
            carousel={
              item.kind === 'carousel'
                ? {
                    items: childrenIn(slots, item.id),
                    index: carouselIndexes[item.id] ?? 0,
                    onShow: (index) => onCarouselShow(item.id, index),
                  }
                : undefined
            }
            translation={translation}
            linkedBoards={linkedBoards}
            isSelected={item.id === selectedId}
            zoom={view.zoom}
            actions={
              editing && {
                onSelect: () => onSelect(item.id),
                onDeselect: () => onSelect(null),
                onKey: (change) => editing.onKey(item, change),
                onFront: () => editing.onFront(item),
                onPrint: item.kind === 'video' || item.kind === 'boardLink' ? undefined : () => editing.onPrint(item),
                onEdit: editing.onEdit && (() => editing.onEdit?.(item)),
                onDelete: editing.onDelete && (() => editing.onDelete?.(item)),
              }
            }
          />
        ))}
      </div>

      {children}

      <div className={classes.zoom} role="group" aria-label="Zoom">
        <UnstyledButton aria-label="Zoom out" onClick={() => zoomBy(1 / ZOOM_STEP)}>
          {MinusIcon}
        </UnstyledButton>
        <UnstyledButton
          className={classes.zoomPercent}
          aria-label={`Zoom ${zoomPercent}%. Reset to 100%`}
          onClick={() => zoomBy(1 / view.zoom)}
        >
          {zoomPercent}%
        </UnstyledButton>
        <UnstyledButton aria-label="Zoom in" onClick={() => zoomBy(ZOOM_STEP)}>
          {PlusIcon}
        </UnstyledButton>
        <span className={classes.zoomDivider} aria-hidden="true" />
        <UnstyledButton
          aria-label="Show every item"
          onClick={() => {
            const fitted = fitView(items, viewportSize());

            if (fitted) {
              setView(fitted);
            }
          }}
        >
          {FitIcon}
        </UnstyledButton>
      </div>
    </section>
  );
}
