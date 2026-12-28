import type {ItemPlacement} from '@bible-center/core';
import type {PlacedItem} from '@/firebase/boardItems';
import type {Size} from '../canvasView';

import {inReadingOrder} from '../placedItems';

/** Where a board drawn as a picture goes on its page, in CSS pixels. */
export interface PictureFit {
  isLandscape: boolean;
  /** The room for the picture, above the footer. */
  page: Size;
  /** The board point at the picture's top left corner. */
  left: number;
  top: number;
  /** How far in the picture starts, to sit in the middle of the page. */
  offsetX: number;
  offsetY: number;
  scale: number;
}

/**
 * The room for the picture inside half-inch margins, above the footer. It is what US Letter and A4 both have, so it
 * fits one page of either.
 */
const LANDSCAPE: Size = {w: 960, h: 660};
const PORTRAIT: Size = {w: 690, h: 910};

/** The board's text, 16 pixels, prints at 12 points at full size. Below 7 it is hard to read. */
const SMALL_PRINT_SCALE = 7 / 12;

/** The items fitted onto one page, turned sideways when that shows them larger, and never larger than on the board. */
export function fitPicture(items: readonly PlacedItem[]): PictureFit {
  const left = Math.min(...items.map(({x}) => x));
  const top = Math.min(...items.map(({y}) => y));
  const width = Math.max(...items.map(({x, w}) => x + w)) - left;
  const height = Math.max(...items.map(({y, h}) => y + h)) - top;
  const scaleOn = (page: Size) => Math.min(page.w / width, page.h / height);
  const isLandscape = scaleOn(LANDSCAPE) > scaleOn(PORTRAIT);
  const page = isLandscape ? LANDSCAPE : PORTRAIT;
  const scale = Math.min(1, scaleOn(page));

  return {
    isLandscape,
    page,
    left,
    top,
    offsetX: (page.w - width * scale) / 2,
    offsetY: (page.h - height * scale) / 2,
    scale,
  };
}

/** Whether a board's text would print too small to read comfortably as a picture. */
export function isSmallPrint({scale}: PictureFit): boolean {
  return scale < SMALL_PRINT_SCALE;
}

/** The items in groups with a clear gap between them, along one side of the board. */
function groupsAlong(items: readonly PlacedItem[], start: 'x' | 'y', size: 'w' | 'h'): PlacedItem[][] {
  const groups: PlacedItem[][] = [];
  const endOf = (item: ItemPlacement) => item[start] + item[size];
  let end = -Infinity;

  for (const item of [...items].sort((a, b) => a[start] - b[start])) {
    const group = groups.at(-1);

    if (group && item[start] < end) {
      group.push(item);
    } else {
      groups.push([item]);
    }

    end = Math.max(end, endOf(item));
  }

  return groups;
}

/**
 * The items in the order the board is laid out in: row by row where a clear gap runs across it, or column by column
 * where one runs down it, and so on within each part. Items with no gap between them go from the top down.
 */
export function inLayoutOrder(items: readonly PlacedItem[]): PlacedItem[] {
  const rows = groupsAlong(items, 'y', 'h');
  const parts = rows.length > 1 ? rows : groupsAlong(items, 'x', 'w');

  return parts.length > 1 ? parts.flatMap(inLayoutOrder) : inReadingOrder(items);
}
