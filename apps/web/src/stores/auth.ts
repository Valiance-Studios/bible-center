import type {MultiFactorResolver, User} from 'firebase/auth';
import type {Role} from '@bible-center/core';

import {create} from 'zustand';

// Loaded after the page shows, so reading does not wait for Firebase. Only a signed-in account needs Firestore.
const loadAuthClient = () => import('@/firebase/authClient');
type AuthClient = Awaited<ReturnType<typeof loadAuthClient>>;
const loadAccess = () => import('@/firebase/access');
const loadSettings = () => import('@/firebase/settings');

/**
 * Where the current visitor stands. Reading is open in every state; `allowed` is what will unlock
 * annotations and voting. The check is repeated here for the interface only, as the security rules enforce it.
 */
export type AuthStatus = 'loading' | 'signedOut' | 'unverified' | 'accessCheckFailed' | 'allowed';

export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

interface AuthState {
  status: AuthStatus;
  user: SessionUser | null;
  /** What the user can do once `allowed`. Only shapes the interface; the security rules check it. */
  role: Role;
  /** When an `allowed` user's account was first seen, which decides when they can vote; null if unknown. */
  accountCreatedAt: Date | null;
  /** Whether an admin blocked this `allowed` account, so it can read but not save anything. */
  isBlocked: boolean;
  /** Whether this sign-in used a second step, which the rules require for staff actions. */
  hasSecondFactor: boolean;
  /** Whether the account has two-step sign-in set up. */
  isEnrolled: boolean;
  /** Set while a sign-in waits for the code from the person's authenticator app. */
  twoStepResolver: MultiFactorResolver | null;
  /** Follows Firebase's auth state. Returns the function that stops following it. */
  init: () => () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  /** Re-reads the account and its access, as after confirming an email. Returns the new status. */
  recheckAccess: () => Promise<AuthStatus>;
  /** Checks again whether the account is blocked, as after a save is refused. Returns whether it is. */
  recheckBlocked: () => Promise<boolean>;
  /** Finishes a sign-in that is waiting for a code. Rejects with Firebase's error for a wrong one. */
  finishTwoStep: (code: string) => Promise<void>;
  /** Gives up on a sign-in that is waiting for a code. */
  cancelTwoStep: () => void;
  signOut: () => Promise<void>;
}

interface Access {
  status: AuthStatus;
  role: Role;
  accountCreatedAt: Date | null;
  isBlocked: boolean;
  hasSecondFactor: boolean;
  isEnrolled: boolean;
}

const NO_ACCESS = {
  role: 'member',
  accountCreatedAt: null,
  isBlocked: false,
  hasSecondFactor: false,
  isEnrolled: false,
} as const;

/** A failed check counts as not blocked: the rules still refuse a blocked account's writes. */
async function isBlockedOrUnknown(uid: string): Promise<boolean> {
  try {
    return await (await loadAccess()).isAccountBlocked(uid);
  } catch (error) {
    console.error('Could not check whether the account is blocked', error);

    return false;
  }
}

/** A failure here only leaves the account's age unknown, so it must not cost the person their access. */
async function accountCreatedAtOf(uid: string): Promise<Date | null> {
  try {
    return await (await loadSettings()).recordFirstSignIn(uid);
  } catch (error) {
    console.error('Could not record the first sign-in', error);

    return null;
  }
}

async function accessFor(user: User): Promise<Access> {
  if (!user.emailVerified) {
    return {status: 'unverified', ...NO_ACCESS};
  }

  let role: Role | null;

  try {
    role = await (await loadAccess()).getAccess(user);
  } catch (error) {
    console.error('Could not check access', error);

    return {status: 'accessCheckFailed', ...NO_ACCESS};
  }

  // getAccess only answers null for an unverified email, which was checked above.
  if (!role) {
    return {status: 'unverified', ...NO_ACCESS};
  }

  const {hasEnrolledSecondFactor, signedInWithSecondFactor} = await loadAuthClient();
  const isBlocked = await isBlockedOrUnknown(user.uid);
  const twoStep = {hasSecondFactor: await signedInWithSecondFactor(user), isEnrolled: hasEnrolledSecondFactor(user)};

  // A blocked account cannot save its first sign-in, and cannot vote either way.
  return {
    status: 'allowed',
    role,
    isBlocked,
    ...twoStep,
    accountCreatedAt: isBlocked ? null : await accountCreatedAtOf(user.uid),
  };
}

export const useAuthStore = create<AuthState>((set) => {
  /** Identifies the newest update, so a slow access check cannot overwrite a later sign-in or sign-out. */
  let latestUpdate = 0;
  /** Whether the app wants the auth state followed, which starts once Firebase Auth loads. */
  let isFollowing = false;
  let stopListening: (() => void) | null = null;

  async function applyUser(user: User | null): Promise<AuthStatus> {
    const update = ++latestUpdate;

    if (!user) {
      set({status: 'signedOut', user: null, ...NO_ACCESS});

      return 'signedOut';
    }

    const access = await accessFor(user);

    if (update === latestUpdate) {
      set({...access, user: {uid: user.uid, email: user.email, displayName: user.displayName}});
    }

    return access.status;
  }

  /** Starts following the auth state, unless that has started already or is no longer wanted. */
  async function follow(): Promise<void> {
    const {auth, onAuthStateChanged} = await loadAuthClient();

    if (isFollowing && !stopListening) {
      stopListening = onAuthStateChanged(auth, (user) => {
        void applyUser(user);
      });
    }
  }

  /** Runs a sign-in, keeping it waiting for a code when the account has two-step sign-in. */
  async function signInWith(attempt: (client: AuthClient) => Promise<unknown>): Promise<void> {
    const client = await loadAuthClient();

    try {
      await attempt(client);
    } catch (error) {
      const twoStepResolver = client.twoStepResolverFor(error);

      if (!twoStepResolver) {
        throw error;
      }

      set({twoStepResolver});
    }
  }

  return {
    status: 'loading',
    user: null,
    twoStepResolver: null,
    ...NO_ACCESS,

    init: () => {
      isFollowing = true;
      follow().catch((error: unknown) => {
        console.error('Could not load Firebase Auth', error);
        // Reading still works, and the sign-in page offers to try again, through recheckAccess.
        set({status: 'accessCheckFailed', user: null, ...NO_ACCESS});
      });

      return () => {
        isFollowing = false;
        stopListening?.();
        stopListening = null;
      };
    },

    signInWithGoogle: () =>
      signInWith(({auth, GoogleAuthProvider, signInWithPopup}) => signInWithPopup(auth, new GoogleAuthProvider())),

    signInWithEmail: (email, password) =>
      signInWith(({auth, signInWithEmailAndPassword}) => signInWithEmailAndPassword(auth, email, password)),

    finishTwoStep: async (code) => {
      const resolver = useAuthStore.getState().twoStepResolver;

      if (resolver) {
        const {finishTwoStepSignIn} = await loadAuthClient();

        await finishTwoStepSignIn(resolver, code);
        set({twoStepResolver: null});
      }
    },

    cancelTwoStep: () => set({twoStepResolver: null}),

    register: async (name, email, password) => {
      const {auth, createUserWithEmailAndPassword, sendEmailVerification, updateProfile} = await loadAuthClient();
      const {user} = await createUserWithEmailAndPassword(auth, email, password);

      await updateProfile(user, {displayName: name});
      await sendEmailVerification(user);
      // The auth state listener ran before the name was set.
      await applyUser(user);
    },

    sendPasswordReset: async (email) => {
      const {auth, sendPasswordResetEmail} = await loadAuthClient();

      await sendPasswordResetEmail(auth, email);
    },

    resendVerificationEmail: async () => {
      const {auth, sendEmailVerification} = await loadAuthClient();

      if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
      }
    },

    recheckAccess: async () => {
      const {auth} = await loadAuthClient();

      // Following has not started if Firebase Auth could not be loaded before.
      await follow();
      await auth.authStateReady();

      const user = auth.currentUser;

      if (!user) {
        return applyUser(null);
      }

      await user.reload();
      // The security rules read `email_verified` from the token, which only updates when refreshed.
      await user.getIdToken(true);

      return applyUser(user);
    },

    recheckBlocked: async () => {
      const {auth} = await loadAuthClient();
      const uid = auth.currentUser?.uid;
      const isBlocked = uid ? await isBlockedOrUnknown(uid) : false;

      set({isBlocked});

      return isBlocked;
    },

    signOut: async () => {
      const {auth, signOut: signOutFirebase} = await loadAuthClient();

      await signOutFirebase(auth);
    },
  };
});

/**
 * Whether a refused save was refused because an admin blocked the account during this visit. Checks again only
 * when the rules refused it, and updates the store so the pages show the blocked notice.
 */
export async function wasRefusedForBlock(error: unknown): Promise<boolean> {
  const {FirebaseError} = await import('firebase/app');

  return (
    error instanceof FirebaseError && error.code === 'permission-denied' && useAuthStore.getState().recheckBlocked()
  );
}
