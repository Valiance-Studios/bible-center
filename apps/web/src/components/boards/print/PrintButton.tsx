import {ActionIcon} from '@mantine/core';
import {PrintIcon} from './PrintIcon';
import classes from './PrintDialog.module.scss';

/** In a board's bar, or beside its search on a phone: asks how to print the whole board. */
export function PrintButton({onClick, isDisabled}: {onClick: () => void; isDisabled: boolean}) {
  return (
    <ActionIcon
      variant="default"
      size={44}
      radius="xl"
      className={classes.button}
      aria-label="Print this board"
      title="Print this board"
      aria-haspopup="dialog"
      disabled={isDisabled}
      onClick={onClick}
    >
      <PrintIcon size={20} />
    </ActionIcon>
  );
}
