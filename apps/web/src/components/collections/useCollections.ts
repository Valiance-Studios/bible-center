import type {CollectionSummary} from '@/firebase/collections';

import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {annotationQueryKeys} from '@/components/annotationQueryKeys';
import {createCollection, deleteCollection, listCollections, renameCollection} from '@/firebase/collections';

const NO_COLLECTIONS: CollectionSummary[] = [];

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
    queryFn: () => listCollections(uid ?? ''),
    enabled: uid !== undefined,
    // Counts change with bookmarks, and this browser may not be the only one changing them.
    staleTime: 0,
    // Being offline counts as a failure here (see fetchFromServer), so give a brief one time to pass.
    retry: 4,
  });
  // Every change refreshes the counts, the reader's chapters and My verses' lists.
  const onSettled = () => queryClient.invalidateQueries({queryKey: annotationQueryKeys.forUser(uid)});
  const create = useMutation({mutationFn: (name: string) => createCollection(uid ?? '', name), onSettled});
  const rename = useMutation({
    mutationFn: ({id, name}: {id: string; name: string}) => renameCollection(uid ?? '', id, name),
    onSettled,
  });
  const remove = useMutation({mutationFn: deleteCollection, onSettled});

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
