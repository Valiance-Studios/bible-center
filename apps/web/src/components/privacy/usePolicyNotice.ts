import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {POLICY_CHANGE, shouldTell} from './policyChange';

/** Loaded on first use, since only a signed-in account needs Firestore. */
const repository = () => import('@/firebase/settings');

/**
 * Whether a user still has to be told of the last privacy policy change, and the way to say they have seen it. The
 * notice goes at once, and comes back on their next visit if that could not be saved, as for a blocked account.
 */
export function usePolicyNotice(uid: string, isBlocked: boolean) {
  const queryClient = useQueryClient();
  const queryKey = ['policyNotice', uid] as const;
  const isDue = useQuery({
    queryKey,
    queryFn: async () => shouldTell(await (await repository()).loadUserSettings(uid), POLICY_CHANGE),
    // So the notice does not come back during the visit.
    gcTime: Infinity,
  });
  const save = useMutation({
    mutationFn: async () => {
      if (!isBlocked) {
        await (await repository()).savePolicyChangeSeen(uid, POLICY_CHANGE.id);
      }
    },
    onMutate: () => queryClient.setQueryData(queryKey, false),
    onError: (error) => console.error('Could not save that the policy notice was seen', error),
  });

  return {isDue: isDue.data ?? false, dismiss: () => save.mutate()};
}
