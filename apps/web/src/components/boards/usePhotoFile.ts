import {createContext, useContext} from 'react';
import {useQuery} from '@tanstack/react-query';

/** Reads one of a board's photos. */
export type PhotoLoader = (boardId: string, itemId: string) => Promise<Blob>;

/**
 * Where a board's photos are read from: Cloud Storage, unless a page gives its own, as the sample boards do. Firebase
 * loads on first use, since the sample boards show this without it.
 */
export const PhotoLoaderContext = createContext<PhotoLoader>(async (boardId, itemId) =>
  (await import('@/firebase/photos')).downloadPhoto(boardId, itemId),
);

export function photoKey(boardId: string, itemId: string) {
  return ['photo', boardId, itemId] as const;
}

/** Reads one of the board's photos, or gives the one already read. */
export function photoQuery(loadPhoto: PhotoLoader, boardId: string, itemId: string) {
  return {
    queryKey: photoKey(boardId, itemId),
    queryFn: () => loadPhoto(boardId, itemId),
    staleTime: Infinity,
    retry: 2,
  };
}

/**
 * One of the board's photos, read once and kept. A photo just added or replaced is already in the cache (see
 * `useBoard`), so it is not read again. Leave `isEnabled` false for a photo not saved yet, or to
 * show it only if it is already read.
 */
export function usePhotoFile(boardId: string, itemId: string, isEnabled = true) {
  const loadPhoto = useContext(PhotoLoaderContext);
  const photo = useQuery({...photoQuery(loadPhoto, boardId, itemId), enabled: isEnabled});

  return {file: photo.data, isError: photo.isError};
}
