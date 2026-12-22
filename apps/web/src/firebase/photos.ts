import type {PhotoType} from '@bible-center/core';

import {connectStorageEmulator, deleteObject, getBlob, getStorage, ref, uploadBytes} from 'firebase/storage';
import {photoPath} from '@bible-center/core';
import {emulatorHosts, useEmulators} from './config';
import {firebaseApp} from './index';

// App Check is already running (see ./index), so Storage requests carry its tokens.
const storage = getStorage(firebaseApp);

if (useEmulators) {
  connectStorageEmulator(storage, emulatorHosts.storage.host, emulatorHosts.storage.port);
}

/**
 * Uploads a photo's file, after its item reserved its size. `storage.rules` accepts it only at or below that size,
 * and of the item's type.
 */
export async function uploadPhoto(boardId: string, itemId: string, file: Blob, contentType: PhotoType): Promise<void> {
  await uploadBytes(ref(storage, photoPath(boardId, itemId)), file, {contentType});
}

/**
 * A photo's file, read through the Storage rules, so only the board's owner can. A download URL would work for
 * anyone holding it. Needs the bucket's CORS setting (see DEPLOYMENT.md).
 */
export function downloadPhoto(boardId: string, itemId: string): Promise<Blob> {
  return getBlob(ref(storage, photoPath(boardId, itemId)));
}

/**
 * Deletes a photo's file once its item is gone. If this fails the file is left behind, unreachable, until
 * `deleteBoard` or `deleteAccount` deletes everything under the board.
 */
export async function deletePhotoFile(boardId: string, itemId: string): Promise<void> {
  try {
    await deleteObject(ref(storage, photoPath(boardId, itemId)));
  } catch {
    // Already gone, or offline: see above.
  }
}
