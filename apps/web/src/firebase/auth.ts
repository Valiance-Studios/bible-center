import {connectAuthEmulator, getAuth} from 'firebase/auth';
import {firebaseApp} from './app';
import {emulatorHosts, useEmulators} from './config';

export const auth = getAuth(firebaseApp);

if (useEmulators) {
  connectAuthEmulator(auth, emulatorHosts.auth, {disableWarnings: true});
}
