import type {HighlightColor} from '@bible-center/core';
import type {ReactNode} from 'react';

import {highlightCssColor} from './highlightColors';
import classes from './HighlightMark.module.scss';

interface HighlightMarkProps {
  color: HighlightColor;
  children: ReactNode;
}

/** Highlighted Scripture, in the color the person chose. */
export function HighlightMark({color, children}: HighlightMarkProps) {
  return (
    <mark className={classes.highlight} style={{backgroundColor: highlightCssColor(color)}}>
      {children}
    </mark>
  );
}
