import type {ItemPlacement} from '@bible-center/core';
import type {PlacedItem} from '@/firebase/boardItems';
import type {KeyChange} from './BoardItemView';

import {itemSize} from './canvasView';

/** Where an item goes, or how to work it out from where it is now. */
export type PlacementChange = Partial<ItemPlacement> | ((item: PlacedItem) => Partial<ItemPlacement>);

/** Items top to bottom, then left to right, so Tab reaches them in reading order. */
export function inReadingOrder(items: readonly PlacedItem[]): PlacedItem[] {
  return [...items].sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The items with one of them somewhere else, or at another size. */
export function withPlacement(items: readonly PlacedItem[], id: string, change: PlacementChange): PlacedItem[] {
  return items.map((item) =>
    item.id === id ? {...item, ...(typeof change === 'function' ? change(item) : change)} : item,
  );
}

/** Where an arrow key puts an item, or the size it gives it. */
export function keyPlacement(item: ItemPlacement, change: KeyChange): Partial<ItemPlacement> {
  return 'move' in change
    ? {x: item.x + change.move.dx, y: item.y + change.move.dy}
    : itemSize(item.w + change.resize.dw, item.h + change.resize.dh);
}

/** The highest `z` among the items, or 0 for none. One more puts an item in front of them all. */
export function topOf(items: readonly PlacedItem[]): number {
  return items.reduce((highest, {z}) => Math.max(highest, z), 0);
}
