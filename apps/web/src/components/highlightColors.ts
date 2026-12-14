import type {HighlightColor} from '@bible-center/core';

/** Each highlight color's name, as people see and hear it. */
export const HIGHLIGHT_COLOR_NAMES: Record<HighlightColor, string> = {
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  orange: 'Orange',
  purple: 'Purple',
};

/** The CSS color of a highlight, from the `--bc-highlight-*` tokens in `styles/main.scss`. */
export function highlightCssColor(color: HighlightColor): string {
  return `var(--bc-highlight-${color})`;
}
