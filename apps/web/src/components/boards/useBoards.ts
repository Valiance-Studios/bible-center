import type {BoardSummary} from '@/firebase/boards';

import {queryOptions, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {createBoard, deleteBoard, listBoards, renameBoard} from '@/firebase/boards';

const NO_BOARDS: BoardSummary[] = [];

/** A user's boards, most recently edited first: for the Boards page, and for board links and their form. */
export function boardsQuery(uid: string) {
  return queryOptions({
    queryKey: ['boards', uid] as const,
    queryFn: () => listBoards(uid),
    // Boards change on the board itself, and this browser may not be the only one changing them.
    staleTime: 0,
    // Being offline counts as a failure here (see fetchFromServer), so give a brief one time to pass.
    retry: 4,
  });
}

/** A user's boards and the ways to change them. */
export function useBoards(uid: string) {
  const queryClient = useQueryClient();
  const options = boardsQuery(uid);
  const {data = NO_BOARDS, isError, isLoading, refetch} = useQuery(options);
  const onSettled = () => queryClient.invalidateQueries({queryKey: options.queryKey});
  const create = useMutation({mutationFn: (title: string) => createBoard(uid, title), onSettled});
  const rename = useMutation({
    mutationFn: ({id, title}: {id: string; title: string}) => renameBoard(id, title),
    onSettled,
  });
  const remove = useMutation({mutationFn: deleteBoard, onSettled});

  return {
    boards: data,
    isLoading,
    hasLoadError: isError,
    reload: () => void refetch(),
    /** Resolves with the new board's id, or rejects with `WriteLimitError` at the limit. */
    create: create.mutateAsync,
    rename: (id: string, title: string) => rename.mutateAsync({id, title}),
    remove: remove.mutateAsync,
  };
}
