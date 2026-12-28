import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

/** Loaded on first use, since signed-out visitors open the Boards page too. */
const repository = () => import('@/firebase/settings');

/** Whether a user hid the sample board from their Boards page, and the way to change it, shown at once. */
export function useSampleBoardHidden(uid: string) {
  const queryClient = useQueryClient();
  const queryKey = ['sampleBoardHidden', uid] as const;
  const hidden = useQuery({
    queryKey,
    queryFn: async () => (await (await repository()).loadUserSettings(uid))?.isSampleBoardHidden ?? false,
  });
  const save = useMutation({
    mutationFn: async (isHidden: boolean) => (await repository()).saveSampleBoardHidden(uid, isHidden),
    onMutate: (isHidden) => queryClient.setQueryData(queryKey, isHidden),
    onError: (_error, isHidden) => queryClient.setQueryData(queryKey, !isHidden),
  });

  return {
    /** Undefined until read, so a hidden sample never shows for a moment. If it cannot be read, the sample shows. */
    isHidden: hidden.isError ? (hidden.data ?? false) : hidden.data,
    /** Rejects if it could not be saved, with the sample as it was before. */
    setHidden: save.mutateAsync,
  };
}
