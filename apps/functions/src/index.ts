/**
 * Bible Center's Cloud Functions. Each runs as its own service account with only the roles it needs; the accounts
 * are named in `.env.<project id>` (see docs/DEPLOYMENT.md).
 */
import {onCall} from 'firebase-functions/v2/https';
import {beforeUserCreated} from 'firebase-functions/v2/identity';
import {defineString} from 'firebase-functions/params';
import {blockAccount as block, parseBlockAccountRequest} from './blockAccount.ts';
import {requireAdmin, requireSignedIn, requireWriter} from './caller.ts';
import {checkSignUpEmail as checkEmail} from './checkSignUpEmail.ts';
import {deleteAccount as deleteOwnAccount} from './deleteAccount.ts';
import {deleteBoard as deleteOwnBoard, parseDeleteBoardRequest} from './deleteBoard.ts';
import {deleteCollection as deleteOwnCollection, parseDeleteCollectionRequest} from './deleteCollection.ts';

/** The emulators do not check App Check, so requests there carry no token to enforce. */
const enforceAppCheck = process.env.FUNCTIONS_EMULATOR !== 'true';

/** Admins block an account, by email from the People page or by id from the Review page. */
export const blockAccount = onCall(
  {serviceAccount: defineString('BLOCK_ACCOUNT_SERVICE_ACCOUNT'), enforceAppCheck},
  async (request) => block(await requireAdmin(request.auth), parseBlockAccountRequest(request.data)),
);

/** Anyone signed in deletes their own account and everything kept for it, from the account menu. */
export const deleteAccount = onCall(
  {serviceAccount: defineString('DELETE_ACCOUNT_SERVICE_ACCOUNT'), enforceAppCheck},
  async (request) => deleteOwnAccount(requireSignedIn(request.auth)),
);

/** Anyone who can save deletes one of their own bookmark collections, with its bookmarks, from My verses. */
export const deleteCollection = onCall(
  {serviceAccount: defineString('DELETE_COLLECTION_SERVICE_ACCOUNT'), enforceAppCheck},
  async (request) => deleteOwnCollection(await requireWriter(request.auth), parseDeleteCollectionRequest(request.data)),
);

/** Anyone who can save deletes one of their own boards, with its items and photos, from the Boards page. */
export const deleteBoard = onCall(
  {serviceAccount: defineString('DELETE_BOARD_SERVICE_ACCOUNT'), enforceAppCheck},
  async (request) => deleteOwnBoard(await requireWriter(request.auth), parseDeleteBoardRequest(request.data)),
);

/** Turns away sign-ups from temporary email services. Identity Platform calls it before creating any account. */
export const checkSignUpEmail = beforeUserCreated(
  {serviceAccount: defineString('CHECK_SIGNUP_EMAIL_SERVICE_ACCOUNT')},
  (event) => checkEmail(event.data?.email),
);
