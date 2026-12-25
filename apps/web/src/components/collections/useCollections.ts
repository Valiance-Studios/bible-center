import type {CollectionSummary} from '@/firebase/collections';

import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {annotationQueryKeys} from '@/components/annotationQueryKeys';

const NO_COLLECTIONS: CollectionSummary[] = [];

/** Loaded on first use, so the page shows without waiting for Firestore. */
const repository = () => import('@/firebase/collections');

/** A user's bookmark collections with their counts, and the ways to change them. With no user, there are none. */
export function useCollections(uid: string | undefined) {
  const queryClient = useQueryClient();
  const {
    data = NO_COLLECTIONS,
    isError,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: annotationQueryKeys.collections(uid),
    queryFn: async () => (await repository()).listCollections(uid ?? ''),
    enabled: uid !== undefined,
    // Counts change with bookmarks, and this browser may not be the only one changing them.
    staleTime: 0,
    // Being offline counts as a failure here (see fetchFromServer), so give a brief one time to pass.
    retry: 4,
  });
  // Every change refreshes the counts, the reader's chapters and My verses' lists.
  const onSettled = () => queryClient.invalidateQueries({queryKey: annotationQueryKeys.forUser(uid)});
  const create = useMutation({
    mutationFn: async (name: string) => (await repository()).createCollection(uid ?? '', name),
    onSettled,
  });
  const rename = useMutation({
    mutationFn: async ({id, name}: {id: string; name: string}) =>
      (await repository()).renameCollection(uid ?? '', id, name),
    onSettled,
  });
  const remove = useMutation({mutationFn: async (id: string) => (await repository()).deleteCollection(id), onSettled});

  return {
    collections: data,
    isLoading,
    hasLoadError: isError,
    reload: () => void refetch(),
    /** Resolves with the new collection's id. */
    create: create.mutateAsync,
    rename: (id: string, name: string) => rename.mutateAsync({id, name}),
    /** Resolves with how many bookmarks went with it. */
    remove: remove.mutateAsync,
  };
}
