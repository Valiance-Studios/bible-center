/**
 * Everything the auth store needs from Firebase Auth, in one module it can load after the page shows. It names each
 * function, since importing all of `firebase/auth` dynamically would bundle the parts the app does not use.
 */
export {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';

export {auth} from './auth';
export {finishTwoStepSignIn, hasEnrolledSecondFactor, signedInWithSecondFactor, twoStepResolverFor} from './twoStep';
