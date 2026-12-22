import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {getStorage} from 'firebase-admin/storage';

/**
 * The project and its default Storage bucket come from the environment (`FIREBASE_CONFIG`): the deployed function's
 * own, or the emulators' in tests.
 */
const app = initializeApp();

export const db = getFirestore(app);
export const auth = getAuth(app);

/** The default bucket, which holds the photos on boards. Found when first needed, so functions without it still load. */
export function photoBucket() {
  return getStorage(app).bucket();
}
