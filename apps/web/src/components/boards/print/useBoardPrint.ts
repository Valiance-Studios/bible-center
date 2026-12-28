import type {PlacedItem} from '@/firebase/boardItems';
import type {LoadedKind, PrintLayout, PrintSource, PrintSubject} from './printContents';

import {useCallback, useContext, useRef, useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {PhotoLoaderContext} from '../usePhotoFile';
import {loadContents, printedContents} from './printContents';

export interface PrintJob {
  id: number;
  subject: PrintSubject;
  /** Choosing how to print a board, reading what is on it, some of that could not be read, or on its way to paper. */
  stage: 'choosing' | 'loading' | 'failed' | 'printing';
  missing: readonly LoadedKind[];
}

/** Printing a board or one of its items, from asking for it to the browser's print window. `BoardPrint` shows it. */
export function useBoardPrint() {
  const queryClient = useQueryClient();
  const loadPhoto = useContext(PhotoLoaderContext);
  const [job, setJob] = useState<PrintJob | null>(null);
  /** The latest job, so that one closed or replaced while it was loading goes no further. */
  const latestId = useRef(0);

  function newJob(subject: PrintSubject, stage: PrintJob['stage']): PrintJob {
    latestId.current += 1;

    const created: PrintJob = {id: latestId.current, subject, stage, missing: []};

    setJob(created);

    return created;
  }

  async function print(source: PrintSource, subject: PrintSubject) {
    const {id} = newJob(subject, 'loading');
    const missing = await loadContents(printedContents(source, subject), source, queryClient, loadPhoto);

    if (latestId.current === id) {
      setJob({id, subject, stage: missing.length > 0 ? 'failed' : 'printing', missing});
    }
  }

  return {
    job,
    /** Asks how to print the whole board. Also changes the answer, which stops one already loading. */
    choose: (layout: PrintLayout = 'picture') => void newJob({layout}, 'choosing'),
    print: (source: PrintSource, subject: PrintSubject) => void print(source, subject),
    printItem: (source: PrintSource, item: PlacedItem) => void print(source, {item}),
    /** Prints without what could not be read. */
    printAnyway: () => setJob((current) => current && {...current, stage: 'printing'}),
    close: useCallback(() => {
      latestId.current += 1;
      setJob(null);
    }, []),
  };
}

export type BoardPrinting = ReturnType<typeof useBoardPrint>;
