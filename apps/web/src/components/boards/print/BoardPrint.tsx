import type {PrintedBoard} from './PrintSheet';
import type {BoardPrinting} from './useBoardPrint';

import {PrintDialog} from './PrintDialog';
import {PrintSheet} from './PrintSheet';
import classes from '../Board.module.scss';

/** What printing shows: how to print a board, that an item is being got ready, and then the pages themselves. */
export function BoardPrint({board, printing}: {board: PrintedBoard; printing: BoardPrinting}) {
  const {job, close} = printing;

  if (!job) {
    return null;
  }

  const {id, subject, stage} = job;

  if (stage === 'printing') {
    return <PrintSheet key={id} board={board} subject={subject} onDone={close} />;
  }

  if (subject.item && stage === 'loading') {
    return (
      <p className={classes.toast} role="status">
        Getting it ready to print.
      </p>
    );
  }

  return (
    <PrintDialog
      job={job}
      items={board.items}
      translation={board.translation.abbreviation}
      onChoose={printing.choose}
      onPrint={() => printing.print(board, subject)}
      onPrintAnyway={printing.printAnyway}
      onClose={close}
    />
  );
}
