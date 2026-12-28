import {getDoc, runTransaction, serverTimestamp, setDoc, Timestamp} from 'firebase/firestore';
import {db} from './firestore';
import {userRecordRef as userRef} from './userRecord';

/** Mirrors `users/{uid}` in `firestore.rules`. */
export interface UserSettings {
  translationId?: string;
  /** Whether the user hid the sample board from their Boards page. */
  isSampleBoardHidden?: boolean;
  /** The last privacy policy change whose notice the user has seen, by its `id` in `policyChange.ts`. */
  policyChangeSeen?: string;
  /** When the account was first seen, unless it has not signed in since that was first kept. */
  createdAt?: Date;
}

export async function loadUserSettings(uid: string): Promise<UserSettings | null> {
  const snapshot = await getDoc(userRef(uid));
  const createdAt: unknown = snapshot.get('createdAt');

  return snapshot.exists()
    ? {
        translationId: snapshot.get('translationId') as string | undefined,
        isSampleBoardHidden: snapshot.get('isSampleBoardHidden') === true,
        policyChangeSeen: snapshot.get('policyChangeSeen') as string | undefined,
        createdAt: createdAt instanceof Timestamp ? createdAt.toDate() : undefined,
      }
    : null;
}

/** Merges, so the rest of the user's record, such as `createdAt`, stays. */
export async function saveTranslationChoice(uid: string, translationId: string): Promise<void> {
  await setDoc(userRef(uid), {translationId}, {merge: true});
}

/** Hides the sample board from the user's Boards page, or shows it again. */
export async function saveSampleBoardHidden(uid: string, isSampleBoardHidden: boolean): Promise<void> {
  await setDoc(userRef(uid), {isSampleBoardHidden}, {merge: true});
}

/** Remembers that the user has seen the notice of a privacy policy change. */
export async function savePolicyChangeSeen(uid: string, policyChangeSeen: string): Promise<void> {
  await setDoc(userRef(uid), {policyChangeSeen}, {merge: true});
}

/**
 * When this account was first seen, recording it as now on its first sign-in. The server sets the time, so for a
 * new record this returns the browser's clock, which is close enough for the interface.
 */
export async function recordFirstSignIn(uid: string): Promise<Date> {
  return runTransaction(db, async (transaction) => {
    const createdAt: unknown = (await transaction.get(userRef(uid))).get('createdAt');

    if (createdAt instanceof Timestamp) {
      return createdAt.toDate();
    }

    transaction.set(userRef(uid), {createdAt: serverTimestamp()}, {merge: true});

    return new Date();
  });
}
