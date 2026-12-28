import type {HighlightColor} from '@bible-center/core';
import type {PlacedItem} from '@/firebase/boardItems';

/** One item drawn on a board's card, in percent of the preview, with what to paint it. */
export interface PreviewBlock {
  id: string;
  /** A note's color, a photo or video, or paper for a verse, carousel or board link. */
  look: HighlightColor | 'photo' | 'video' | 'paper';
  left: number;
  top: number;
  width: number;
  height: number;
}

function lookOf(item: PlacedItem): PreviewBlock['look'] {
  if (item.kind === 'text') {
    return item.color;
  }

  return item.kind === 'photo' || item.kind === 'video' ? item.kind : 'paper';
}

/** The share of the preview left clear around the items, on each side. */
const MARGIN = 6;

/** The preview's usual shape, width over height, as a board's card draws it. */
const PREVIEW_RATIO = 16 / 10;

/**
 * The items as small blocks on a board's card: all of them fitted into the preview, keeping their shapes and
 * where they sit, and centered. `ratio` is the preview's shape, width over height.
 */
export function previewBlocks(items: readonly PlacedItem[], ratio = PREVIEW_RATIO): PreviewBlock[] {
  if (items.length === 0) {
    return [];
  }

  const left = Math.min(...items.map(({x}) => x));
  const top = Math.min(...items.map(({y}) => y));
  const width = Math.max(...items.map(({x, w}) => x + w)) - left;
  const height = Math.max(...items.map(({y, h}) => y + h)) - top;
  const room = 100 - 2 * MARGIN;
  // Percent across per board pixel; down the preview, one percent is shorter by its ratio.
  const scale = Math.min(room / width, room / (height * ratio));
  const offsetX = (100 - width * scale) / 2;
  const offsetY = (100 - height * scale * ratio) / 2;
  const round = (value: number) => Math.round(value * 10) / 10;

  return [...items]
    .sort((a, b) => a.z - b.z)
    .map((item) => ({
      id: item.id,
      look: lookOf(item),
      left: round(offsetX + (item.x - left) * scale),
      top: round(offsetY + (item.y - top) * scale * ratio),
      width: round(item.w * scale),
      height: round(item.h * scale * ratio),
    }));
}
