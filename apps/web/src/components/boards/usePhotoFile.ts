import {useQuery} from '@tanstack/react-query';
import {downloadPhoto} from '@/firebase/photos';

export function photoKey(boardId: string, itemId: string) {
  return ['photo', boardId, itemId] as const;
}

/**
 * One of the board's photos, read once and kept. A photo just added or replaced is already in the cache (see
 * `useBoard`), so it is not read again. Leave `isEnabled` false for a photo not saved yet.
 */
export function usePhotoFile(boardId: string, itemId: string, isEnabled = true) {
  const photo = useQuery({
    queryKey: photoKey(boardId, itemId),
    queryFn: () => downloadPhoto(boardId, itemId),
    enabled: isEnabled,
    staleTime: Infinity,
    retry: 2,
  });

  return {file: photo.data, isError: photo.isError};
}
