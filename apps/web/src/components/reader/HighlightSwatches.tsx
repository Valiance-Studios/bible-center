import type {HighlightColor} from '@bible-center/core';

import {HIGHLIGHT_COLORS} from '@bible-center/core';
import {CheckIcon, ColorSwatch, UnstyledButton} from '@mantine/core';
import {HIGHLIGHT_COLOR_NAMES, highlightCssColor} from '@/components/highlightColors';
import classes from './HighlightSwatches.module.scss';

interface HighlightSwatchesProps {
  /** The color the selection's highlights share, shown as chosen; null when it has none or they differ. */
  chosen: HighlightColor | null;
  disabled: boolean;
  onChoose: (color: HighlightColor) => void;
}

/** One button per highlight color, in the reader's tools. Choosing the chosen one again removes the highlight. */
export function HighlightSwatches({chosen, disabled, onChoose}: HighlightSwatchesProps) {
  return (
    <div className={classes.swatches} role="group" aria-label="Highlight color">
      <span className={classes.label} aria-hidden="true">
        Highlight
      </span>
      {HIGHLIGHT_COLORS.map((color) => {
        const name = `Highlight ${HIGHLIGHT_COLOR_NAMES[color].toLowerCase()}`;

        return (
          <UnstyledButton
            key={color}
            className={classes.swatch}
            aria-label={name}
            title={name}
            aria-pressed={chosen === color}
            disabled={disabled}
            onClick={() => onChoose(color)}
          >
            <ColorSwatch component="span" className={classes.dot} color={highlightCssColor(color)} size={28}>
              {chosen === color && <CheckIcon size={12} />}
            </ColorSwatch>
          </UnstyledButton>
        );
      })}
    </div>
  );
}
