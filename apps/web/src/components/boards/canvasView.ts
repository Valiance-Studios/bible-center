import type {ItemPlacement} from '@bible-center/core';

/** How the board is seen: board point (0, 0) sits `pan` pixels into the view, drawn at `zoom`. */
export interface CanvasView {
  pan: {x: number; y: number};
  zoom: number;
}

export interface Size {
  w: number;
  h: number;
}

type Box = Pick<ItemPlacement, 'x' | 'y' | 'w' | 'h'>;

export const ZOOM_LIMITS = {min: 0.25, max: 2} as const;

/** How far the zoom buttons step in or out. */
export const ZOOM_STEP = 1.25;

/** The smallest an item can be made in the app. The rules allow down to 80. */
export const MIN_ITEM_SIZE: Size = {w: 180, h: 120};

/** How far the arrow keys move or resize an item, in board pixels. */
export const KEY_STEP = 16;

/** Where the board starts: its origin a little in from the top left, with room above for handles, at full size. */
export const START_VIEW: CanvasView = {pan: {x: 70, y: 76}, zoom: 1};

/** On a phone, zoomed out, so more of the board fits on its narrow screen. */
export const PHONE_START_VIEW: CanvasView = {pan: {x: -4, y: 68}, zoom: 0.6};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** The view zoomed to `zoom`, keeping the board point under view point (`x`, `y`) where it is. */
export function zoomAround(view: CanvasView, zoom: number, x: number, y: number): CanvasView {
  const next = clamp(zoom, ZOOM_LIMITS.min, ZOOM_LIMITS.max);
  const scale = next / view.zoom;

  return {zoom: next, pan: {x: x - (x - view.pan.x) * scale, y: y - (y - view.pan.y) * scale}};
}

/** The view moved so the box is in the middle of a viewport, at the same zoom. */
export function centerOn(view: CanvasView, box: Box, viewport: Size): CanvasView {
  return {
    zoom: view.zoom,
    pan: {
      x: Math.round(viewport.w / 2 - (box.x + box.w / 2) * view.zoom),
      y: Math.round(viewport.h / 2 - (box.y + box.h / 2) * view.zoom),
    },
  };
}

/** The view that shows every box, with a margin that has room for the handles above, or null when there are none. */
export function fitView(boxes: readonly Box[], viewport: Size): CanvasView | null {
  if (boxes.length === 0) {
    return null;
  }

  const left = Math.min(...boxes.map(({x}) => x));
  const top = Math.min(...boxes.map(({y}) => y));
  const width = Math.max(...boxes.map(({x, w}) => x + w)) - left;
  const height = Math.max(...boxes.map(({y, h}) => y + h)) - top;
  const zoom = clamp(Math.min((viewport.w - 64) / width, (viewport.h - 136) / height), ZOOM_LIMITS.min, 1.5);

  return {
    zoom,
    pan: {x: (viewport.w - width * zoom) / 2 - left * zoom, y: (viewport.h - height * zoom) / 2 - top * zoom},
  };
}

/** Where a new item of this size goes: the middle of the view, nudged so several added in a row don't stack exactly. */
export function placeInView(view: CanvasView, viewport: Size, size: Size, nudge: number): Box {
  return {
    x: Math.round((viewport.w / 2 - view.pan.x) / view.zoom - size.w / 2 + nudge),
    y: Math.round((viewport.h / 2 - view.pan.y) / view.zoom - size.h / 2 + nudge),
    ...size,
  };
}

/** The largest an item can be, as the rules allow. */
const MAX_ITEM_SIDE = 4000;

/** A size within `MIN_ITEM_SIZE` and what the rules allow. */
export function itemSize(w: number, h: number): Size {
  return {
    w: clamp(Math.round(w), MIN_ITEM_SIZE.w, MAX_ITEM_SIDE),
    h: clamp(Math.round(h), MIN_ITEM_SIZE.h, MAX_ITEM_SIDE),
  };
}
