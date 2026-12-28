import type {BoardSummary} from '@/firebase/boards';

import {queryOptions, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

/** Loaded on first use, since signed-out visitors open the Boards page too, for the sample board. */
const repository = () => import('@/firebase/boards');

const NO_BOARDS: BoardSummary[] = [];

/** A user's boards, most recently edited first: for the Boards page, and for board links and their form. */
export function boardsQuery(uid: string) {
  return queryOptions({
    queryKey: ['boards', uid] as const,
    queryFn: async () => (await repository()).listBoards(uid),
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
  const create = useMutation({
    mutationFn: async (title: string) => (await repository()).createBoard(uid, title),
    onSettled,
  });
  const rename = useMutation({
    mutationFn: async ({id, title}: {id: string; title: string}) => (await repository()).renameBoard(id, title),
    onSettled,
  });
  const remove = useMutation({mutationFn: async (id: string) => (await repository()).deleteBoard(id), onSettled});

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
