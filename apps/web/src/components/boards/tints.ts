import type {HighlightColor} from '@bible-center/core';

import classes from './Board.module.scss';

/** The class that colors a note, or its form's text box, in one of the highlight colors. */
export function tintClass(color: HighlightColor): string {
  const tints: Record<HighlightColor, string | undefined> = {
    yellow: classes.tintYellow,
    green: classes.tintGreen,
    blue: classes.tintBlue,
    orange: classes.tintOrange,
    purple: classes.tintPurple,
  };

  return tints[color] ?? '';
}
