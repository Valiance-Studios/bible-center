import type {Annotation, BookmarkCollection, ChapterRef} from '@bible-center/core';
import type {HighlightWrites, NewAnnotation} from '@/firebase/annotations';
import type {NewBookmark} from '@/firebase/collections';

import {
  addAnnotation,
  listChapterAnnotations,
  removeAnnotations,
  updateNoteText,
  writeHighlights,
} from '@/firebase/annotations';

import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {chapterIdOf} from '@bible-center/core';
import {saveBookmarks} from '@/firebase/collections';
import {limitOf} from '@/firebase/userRecord';
import {annotationQueryKeys} from '@/components/annotationQueryKeys';

const NO_ANNOTATIONS: Annotation[] = [];

/** A user's annotations on one chapter, and the ways to change them. With no user, there are none. */
export function useChapterAnnotations(uid: string | undefined, reference: ChapterRef) {
  const queryClient = useQueryClient();
  const chapterId = chapterIdOf(reference);
  const {
    data = NO_ANNOTATIONS,
    isError: hasLoadError,
    isLoading,
  } = useQuery({
    queryKey: annotationQueryKeys.chapter(uid, chapterId),
    queryFn: () => listChapterAnnotations(uid ?? '', chapterId),
    enabled: uid !== undefined,
    // Unlike Bible text, annotations change, and this browser may not be the only one changing them.
    staleTime: 0,
    // Being offline counts as a failure here (see listChapterAnnotations), so give a brief one time to pass.
    retry: 4,
  });
  const change = useMutation({
    mutationFn: async (run: (userId: string) => Promise<unknown>) => {
      if (uid) {
        await run(uid);
      }
    },
    onSettled: () => queryClient.invalidateQueries({queryKey: annotationQueryKeys.forUser(uid)}),
  });

  const limit = limitOf(change.error);

  return {
    annotations: data,
    hasLoadError,
    isLoading,
    isSaving: change.isPending,
    hasError: change.isError,
    /** What the user keeps as many of as one account may, if that is why the last change failed. */
    fullKind: limit?.type === 'count' ? limit.kind : null,
    add: (annotation: NewAnnotation) => change.mutateAsync((userId) => addAnnotation(userId, annotation)),
    saveBookmarks: (bookmark: NewBookmark, addTo: BookmarkCollection[], removes: string[]) =>
      change.mutateAsync((userId) => saveBookmarks(userId, bookmark, addTo, removes)),
    removeAll: (ids: string[]) => change.mutateAsync((userId) => removeAnnotations(userId, ids)),
    changeHighlights: (writes: HighlightWrites) => change.mutateAsync((userId) => writeHighlights(userId, writes)),
    updateNote: (id: string, text: string) => change.mutateAsync((userId) => updateNoteText(userId, id, text)),
  };
}
