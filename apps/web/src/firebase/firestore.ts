import {connectFirestoreEmulator, getFirestore} from 'firebase/firestore';
import {firebaseApp} from './app';
import {emulatorHosts, useEmulators} from './config';

export const db = getFirestore(firebaseApp);

if (useEmulators) {
  connectFirestoreEmulator(db, emulatorHosts.firestore.host, emulatorHosts.firestore.port);
}
