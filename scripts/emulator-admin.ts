/**
 * Admin access to the local Auth and Firestore emulators, for seeding and tests.
 *
 * Talks to the emulators' REST APIs as an admin, so writes bypass the security rules the same way
 * a change made in the Firebase console would. The project and ports come from the dev configuration
 * (`apps/web/.env.development` and `firebase.json`), so this always targets the same emulators the dev server
 * and the E2E tests use.
 */
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadEnv} from 'vite-plus';

export interface EmulatorAccount {
  email: string;
  displayName: string;
}

interface EmulatorPorts {
  auth: number;
  firestore: number;
  storage: number;
}

const env = loadEnv('development', fileURLToPath(new URL('../apps/web', import.meta.url)), 'VITE_');
const projectId = env.VITE_FIREBASE_PROJECT_ID ?? '';

// The `demo-` prefix is what keeps the emulators from ever reaching real Firebase resources.
if (!projectId.startsWith('demo-')) {
  throw new Error(`Refusing to administer project "${projectId}": the emulator project id must start with "demo-".`);
}

function readEmulatorPorts(): EmulatorPorts {
  const config = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')) as {
    emulators: {auth: {port: number}; firestore: {port: number}; storage: {port: number}};
  };

  return {
    auth: config.emulators.auth.port,
    firestore: config.emulators.firestore.port,
    storage: config.emulators.storage.port,
  };
}

const ports = readEmulatorPorts();
/** The emulators accept "owner" as an admin token that bypasses the security rules. */
const ADMIN_HEADERS = {'Authorization': 'Bearer owner', 'Content-Type': 'application/json'};

async function request(url: string, init: RequestInit, action: string): Promise<unknown> {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(`Could not ${action}: ${response.status} ${await response.text()}`);
  }

  return response.json();
}

/** The Firestore emulator's REST address for a document or collection path. */
function documentsUrl(path: string): string {
  return `http://127.0.0.1:${ports.firestore}/v1/projects/${projectId}/databases/(default)/documents/${path}`;
}

/** A role from `packages/core/src/roles.ts`. */
export type EmulatorRole = 'member' | 'reviewer' | 'admin';

/** Gives an email a role, as an admin would on the People page. Members have no entry in `roles`. Safe to repeat. */
export async function setRole(email: string, role: EmulatorRole = 'member'): Promise<void> {
  const url = documentsUrl(`roles/${encodeURIComponent(email.toLowerCase())}`);

  await (role === 'member'
    ? request(url, {method: 'DELETE', headers: ADMIN_HEADERS}, `clear the role of ${email}`)
    : request(
        url,
        {method: 'PATCH', headers: ADMIN_HEADERS, body: JSON.stringify({fields: {role: {stringValue: role}}})},
        `make ${email} ${role}`,
      ));
}

/** Opens the confirmation link the Auth emulator would have emailed, as the person would from their inbox. */
export async function confirmEmail(email: string): Promise<void> {
  const url = `http://127.0.0.1:${ports.auth}/emulator/v1/projects/${projectId}/oobCodes`;
  const {oobCodes} = (await request(url, {headers: ADMIN_HEADERS}, 'list emailed links')) as {
    oobCodes: {email: string; requestType: string; oobLink: string}[];
  };
  const code = oobCodes.findLast((candidate) => candidate.email === email && candidate.requestType === 'VERIFY_EMAIL');

  if (!code) {
    throw new Error(`No confirmation link was sent to ${email}.`);
  }

  await request(code.oobLink, {}, `confirm ${email}`).catch(() => {
    // The link answers with a web page rather than JSON once it has done its work.
  });
}

/** The unsigned Google ID token the Auth emulator accepts for this account: just the claims, as JSON. */
export function googleIdTokenOf(account: EmulatorAccount): string {
  return JSON.stringify({sub: account.email, email: account.email, email_verified: true, name: account.displayName});
}

/**
 * Creates a verified Google account in the Auth emulator, the way its sign-in popup does, so the popup
 * then offers it under "Choose an account". Signing in again with the same email reuses the account.
 * Returns a Firebase ID token for it.
 */
export async function createGoogleAccount(account: EmulatorAccount): Promise<string> {
  const url = `http://127.0.0.1:${ports.auth}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${env.VITE_FIREBASE_API_KEY}`;
  const body = {
    requestUri: 'http://localhost',
    postBody: new URLSearchParams({id_token: googleIdTokenOf(account), providerId: 'google.com'}).toString(),
    returnSecureToken: true,
  };
  const {idToken} = (await request(
    url,
    {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)},
    `create ${account.email}`,
  )) as {idToken: string};

  return idToken;
}

/** The latest SMS code the Auth emulator would have sent to this number. */
export async function latestSmsCode(phoneNumber: string): Promise<string> {
  const url = `http://127.0.0.1:${ports.auth}/emulator/v1/projects/${projectId}/verificationCodes`;
  const {verificationCodes} = (await request(url, {headers: ADMIN_HEADERS}, 'list SMS codes')) as {
    verificationCodes: {phoneNumber: string; code: string}[];
  };
  const code = verificationCodes.findLast((candidate) => candidate.phoneNumber === phoneNumber)?.code;

  if (!code) {
    throw new Error(`No SMS code was sent to ${phoneNumber}.`);
  }

  return code;
}

/**
 * Enrolls an SMS second factor for the account, the only kind the Auth emulator offers. Staff need a second factor
 * for the rules to let them act; the hosted project offers only authenticator apps, which the emulator cannot.
 */
export async function enrollSmsSecondFactor(idToken: string, phoneNumber: string): Promise<void> {
  const base = `http://127.0.0.1:${ports.auth}/identitytoolkit.googleapis.com/v2/accounts/mfaEnrollment`;
  const post = (path: string, body: object) =>
    request(
      `${base}:${path}?key=${env.VITE_FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      },
      `${path} SMS second factor`,
    );
  const {phoneSessionInfo} = (await post('start', {idToken, phoneEnrollmentInfo: {phoneNumber}})) as {
    phoneSessionInfo: {sessionInfo: string};
  };

  await post('finalize', {
    idToken,
    phoneVerificationInfo: {sessionInfo: phoneSessionInfo.sessionInfo, code: await latestSmsCode(phoneNumber)},
  });
}

/** The Auth emulator's user id for an email, as the security rules see it. */
export async function uidOf(email: string): Promise<string> {
  const url = `http://127.0.0.1:${ports.auth}/identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:lookup`;
  const {users} = (await request(
    url,
    {method: 'POST', headers: ADMIN_HEADERS, body: JSON.stringify({email: [email]})},
    `look up ${email}`,
  )) as {
    users?: {localId: string}[];
  };
  const uid = users?.[0]?.localId;

  if (!uid) {
    throw new Error(`No account exists for ${email}.`);
  }

  return uid;
}

/** Fields of `users/{uid}` a test can preset. See `isValidUserRecord` in `firestore.rules`. */
export interface SeedUserRecord {
  createdAt?: Date;
  annotationCount?: number;
  memoryVerseCount?: number;
  boardCount?: number;
  photoBytes?: number;
  lastReportAt?: Date;
  lastTopicAt?: Date;
}

/** Sets these fields on a user's record, leaving the others. */
export async function updateUserRecord(uid: string, record: SeedUserRecord): Promise<void> {
  const fields = Object.fromEntries(
    Object.entries(record).map(([name, value]) => [
      name,
      value instanceof Date ? {timestampValue: value.toISOString()} : {integerValue: String(value)},
    ]),
  );
  const mask = Object.keys(fields)
    .map((name) => `updateMask.fieldPaths=${name}`)
    .join('&');

  await request(
    `${documentsUrl(`users/${uid}`)}?${mask}`,
    {method: 'PATCH', headers: ADMIN_HEADERS, body: JSON.stringify({fields})},
    `update the record of ${uid}`,
  );
}

/** Records an account as first seen `daysAgo` days ago, so it is old enough to vote. */
export async function setAccountAge(uid: string, daysAgo: number): Promise<void> {
  await updateUserRecord(uid, {createdAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)});
}

/** Blocks an account directly, as the blockAccount function would, without removing anything. */
export async function blockAccount(uid: string, email: string): Promise<void> {
  const fields = {
    email: {stringValue: email},
    blockedBy: {stringValue: 'e2e-seed'},
    blockedByEmail: {stringValue: 'e2e-seed@example.com'},
    blockedAt: {timestampValue: new Date().toISOString()},
    contentRemoved: {booleanValue: false},
  };

  await request(
    documentsUrl(`blockedUsers/${uid}`),
    {method: 'PATCH', headers: ADMIN_HEADERS, body: JSON.stringify({fields})},
    `block ${email}`,
  );
}

export interface SeedAnnotation {
  type: 'highlight' | 'bookmark' | 'note';
  /** `bbcccvvv`, as in `packages/core/src/verseId.ts`. */
  startVerse: string;
  endVerse: string;
  /** Highlights only: one of `HIGHLIGHT_COLORS`. */
  color?: string;
  /** Notes only. */
  text?: string;
  createdAt: Date;
}

/** Writes annotations straight to Firestore, for tests that need more than are quick to make in the reader. */
export async function addAnnotations(uid: string, annotations: SeedAnnotation[]): Promise<void> {
  const url = documentsUrl(`users/${uid}/annotations`);

  await Promise.all(
    annotations.map(({type, startVerse, endVerse, color, text, createdAt}) => {
      const fields = {
        type: {stringValue: type},
        chapterId: {stringValue: startVerse.slice(0, 5)},
        startVerse: {stringValue: startVerse},
        endVerse: {stringValue: endVerse},
        ...(color === undefined ? {} : {color: {stringValue: color}}),
        ...(text === undefined ? {} : {text: {stringValue: text}}),
        createdAt: {timestampValue: createdAt.toISOString()},
        updatedAt: {timestampValue: createdAt.toISOString()},
      };

      return request(
        url,
        {method: 'POST', headers: ADMIN_HEADERS, body: JSON.stringify({fields})},
        `add a ${type} for ${uid}`,
      );
    }),
  );
}

/**
 * Starts a topic, pending review, with one verse at one upvote, as someone adding its first verse would.
 * The vote itself is left out, since nothing here reads it.
 */
export async function startTopic(slug: string, name: string, verseId: string, createdAt: Date): Promise<void> {
  const by = {stringValue: 'e2e-seed'};
  const at = {timestampValue: createdAt.toISOString()};

  await request(
    documentsUrl(`topics/${slug}`),
    {
      method: 'PATCH',
      headers: ADMIN_HEADERS,
      body: JSON.stringify({
        fields: {name: {stringValue: name}, status: {stringValue: 'pending'}, createdBy: by, createdAt: at},
      }),
    },
    `start ${name}`,
  );
  await request(
    documentsUrl(`topics/${slug}/verses/${verseId}`),
    {
      method: 'PATCH',
      headers: ADMIN_HEADERS,
      body: JSON.stringify({
        fields: {
          startVerse: {stringValue: verseId},
          endVerse: {stringValue: verseId},
          upvotes: {integerValue: '1'},
          createdBy: by,
          createdAt: at,
        },
      }),
    },
    `add ${verseId} to ${name}`,
  );
}

export interface SeedReport {
  topic: string;
  verseKey: string;
  reason: 'fit' | 'reference' | 'other';
  details?: string;
  createdAt: Date;
  /** The reporter's account id. A placeholder that matches no account when left out. */
  reportedBy?: string;
}

/** Files an open report, as someone reporting a verse on a topic would. */
export async function addReport({
  topic,
  verseKey,
  reason,
  details,
  createdAt,
  reportedBy = 'e2e-seed',
}: SeedReport): Promise<void> {
  const fields = {
    topic: {stringValue: topic},
    verseKey: {stringValue: verseKey},
    reason: {stringValue: reason},
    ...(details === undefined ? {} : {details: {stringValue: details}}),
    reportedBy: {stringValue: reportedBy},
    createdAt: {timestampValue: createdAt.toISOString()},
    status: {stringValue: 'open'},
  };

  await request(
    documentsUrl('reports'),
    {method: 'POST', headers: ADMIN_HEADERS, body: JSON.stringify({fields})},
    `report ${verseKey} on ${topic}`,
  );
}

export interface SeedMemoryVerse {
  /** `bbcccvvv`, as in `packages/core/src/verseId.ts`. */
  startVerse: string;
  endVerse: string;
  status: 'learning' | 'memorized';
  createdAt: Date;
  practicedAt: Date;
}

/** Puts verses on someone's memory list, for tests that need them practiced in the past. */
export async function addMemoryVerses(uid: string, verses: SeedMemoryVerse[]): Promise<void> {
  await Promise.all(
    verses.map(({startVerse, endVerse, status, createdAt, practicedAt}) => {
      const key = startVerse === endVerse ? startVerse : `${startVerse}-${endVerse}`;
      const fields = {
        startVerse: {stringValue: startVerse},
        endVerse: {stringValue: endVerse},
        status: {stringValue: status},
        createdAt: {timestampValue: createdAt.toISOString()},
        practicedAt: {timestampValue: practicedAt.toISOString()},
      };

      return request(
        documentsUrl(`users/${uid}/memoryVerses/${key}`),
        {method: 'PATCH', headers: ADMIN_HEADERS, body: JSON.stringify({fields})},
        `add ${key} to ${uid}'s memory list`,
      );
    }),
  );
}

/** Where an item sits on a board and how large it is, as saved. */
export async function savedPlacement(
  boardId: string,
  itemId: string,
): Promise<{x: number; y: number; w: number; h: number}> {
  const document = (await request(
    documentsUrl(`boards/${boardId}/items/${itemId}`),
    {headers: ADMIN_HEADERS},
    `read item ${itemId}`,
  )) as {fields: Record<string, {integerValue?: string}>};
  const number = (name: string) => Number(document.fields[name]?.integerValue);

  return {x: number('x'), y: number('y'), w: number('w'), h: number('h')};
}

/** Sets how many items a board counts, as if it held that many. */
export async function setItemCount(boardId: string, itemCount: number): Promise<void> {
  await request(
    `${documentsUrl(`boards/${boardId}`)}?updateMask.fieldPaths=itemCount`,
    {
      method: 'PATCH',
      headers: ADMIN_HEADERS,
      body: JSON.stringify({fields: {itemCount: {integerValue: String(itemCount)}}}),
    },
    `set the item count of ${boardId}`,
  );
}

/** The size reserved for a user's photos, as their record keeps it. */
export async function savedPhotoBytes(uid: string): Promise<number> {
  const document = (await request(documentsUrl(`users/${uid}`), {headers: ADMIN_HEADERS}, `read ${uid}`)) as {
    fields: Record<string, {integerValue?: string}>;
  };

  return Number(document.fields.photoBytes?.integerValue ?? 0);
}

/** Whether a user hid the sample board, as their record keeps it. */
export async function savedSampleBoardHidden(uid: string): Promise<boolean> {
  const document = (await request(documentsUrl(`users/${uid}`), {headers: ADMIN_HEADERS}, `read ${uid}`)) as {
    fields: Record<string, {booleanValue?: boolean}>;
  };

  return document.fields.isSampleBoardHidden?.booleanValue ?? false;
}

/** The last privacy policy change a user has seen the notice of, as their record keeps it. */
export async function savedPolicyChangeSeen(uid: string): Promise<string | null> {
  const document = (await request(documentsUrl(`users/${uid}`), {headers: ADMIN_HEADERS}, `read ${uid}`)) as {
    fields: Record<string, {stringValue?: string}>;
  };

  return document.fields.policyChangeSeen?.stringValue ?? null;
}

/** A photo's file in the Storage emulator, or null if there is none. */
export async function storedPhoto(
  boardId: string,
  itemId: string,
): Promise<{size: number; contentType: string} | null> {
  const bucket = env.VITE_FIREBASE_STORAGE_BUCKET ?? '';
  const path = encodeURIComponent(`boards/${boardId}/${itemId}`);
  const response = await fetch(`http://127.0.0.1:${ports.storage}/v0/b/${bucket}/o/${path}`, {headers: ADMIN_HEADERS});

  if (response.status === 404) {
    return null;
  }

  const metadata = (await response.json()) as {size: string; contentType: string};

  return {size: Number(metadata.size), contentType: metadata.contentType};
}
