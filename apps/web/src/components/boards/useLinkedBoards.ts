import type {BoardSummary} from '@/firebase/boards';
import type {BoardTitles} from './itemWords';
import type {SampleBoard} from './sample/sampleBoards';

import {useQuery} from '@tanstack/react-query';
import {boardsQuery} from './useBoards';

/** What a board link opens: the board, a sample board, or why it cannot be shown yet. */
export type LinkTarget = {board: BoardSummary} | {sample: SampleBoard} | {problem: 'loading' | 'failed' | 'deleted'};

/** What a board's links open, as its cards and its search show them. */
export interface LinkTargets {
  titles: BoardTitles;
  targetOf: (boardId: string) => LinkTarget;
}

/** The owner's boards, which board links show and their form lists. */
export interface LinkedBoards extends LinkTargets {
  /** Every one of the owner's boards, most recently edited first, once read. */
  boards: readonly BoardSummary[];
  isLoading: boolean;
  isError: boolean;
  reload: () => void;
}

const NO_BOARDS: BoardSummary[] = [];

/**
 * The owner's boards, read in one query only while the board has a link or the link form is open, so a card needs
 * no read of its own beyond its picture.
 */
export function useLinkedBoards(uid: string, isNeeded: boolean): LinkedBoards {
  const query = useQuery({...boardsQuery(uid), enabled: Boolean(uid) && isNeeded});
  const boards = query.data ?? NO_BOARDS;
  const byId = new Map(boards.map((board) => [board.id, board]));

  return {
    boards,
    titles: new Map(boards.map(({id, title}) => [id, title])),
    isLoading: query.isPending,
    isError: query.isError,
    reload: () => void query.refetch(),
    targetOf(boardId) {
      const board = byId.get(boardId);

      if (board) {
        return {board};
      }

      if (query.isError) {
        return {problem: 'failed'};
      }

      return {problem: query.isSuccess ? 'deleted' : 'loading'};
    },
  };
}
