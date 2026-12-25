# Development Guide

Setting up a machine, running the app, testing, and known quirks. The diagram under "Environments and Delivery" in [ARCHITECTURE.md](../ARCHITECTURE.md#environments-and-delivery) shows which command talks to which backend.

## Setup

- Requires Java 25+ for the Firestore emulator. `firebase-tools` is a dev dependency.
- New machine: `nvm install 26`, `nvm use 26`, `npm ci`, then `npx playwright install chromium`. The first emulator run downloads the emulator binaries.

## Repository Conventions

Run every command from the repository root. The root holds the commands, shared tool config (Vite+, the base `tsconfig`) and Firebase project files. Anything specific to one workspace, such as its Vite and Playwright config, env files and tests, lives in that workspace.

## Running Locally

- `npm run emulators` in one terminal and `npm run dev` in another. The app is at http://localhost:5173 and the Emulator UI at http://127.0.0.1:4000. It builds the Cloud Functions first, and the Functions emulator reloads them whenever `apps/functions/lib` changes, so run `npm run watch:functions` in a third terminal while working on one. Their logs are in the Emulator UI's Logs tab.
- Development runs against the **Firebase Local Emulator Suite** using the `demo-bible-center` project. The `demo-` prefix guarantees no real Firebase resources are touched.
- `npm run dev:staging` runs the dev server against staging (`apps/web/.env.staging`), with its real accounts and roles. It needs an App Check debug token in `apps/web/.env.staging.local` (see [Debug Token](DEPLOYMENT.md#debug-token)). It must run on port 5173, the only local port allowed on the API key (see [API Key Restrictions](DEPLOYMENT.md#api-key-restrictions)).

### Seed Data

`npm run emulators` seeds **Dev User (`dev@example.com`)**, a verified Google account with the admin role, on every start, since emulator data is not kept between runs. Pick it under "Choose an account" in the sign-in popup. The rules are not relaxed for local work.

To try another account, choose "Add new account" in the sign-in popup with any made-up email; anyone verified can sign in. To give it a role, use the People page, or add `roles/<lowercase email>` in the Emulator UI with a `role` of `reviewer` or `admin`.

### Emulator Scripts

- `scripts/emulator-admin.ts` holds admin helpers for seeding and tests. It refuses to run against a project id without the `demo-` prefix.
- `scripts/with-emulators.ts` runs a command against the emulators and then stops them. `npm run test:emulator` and `npm run test:e2e` use it, so stop any `npm run emulators` session first, as they share ports.
- `npm run emulators:stop` stops this project's emulators, including leftovers from a crashed run. It never stops an unrelated server on a shared port; it reports it instead.

## Generated Files

All are committed, so a normal build does not regenerate them.

- `npm run bible-data` rebuilds `apps/web/public/bible` from its online sources. Only add public-domain text; see [Translations](../ARCHITECTURE.md#translations).
- `npm run topic-data` rebuilds `apps/web/public/topic-data` from OpenBible.info's topic votes; see [OpenBible Data](../ARCHITECTURE.md#openbible-data).
- `npm run daily-verses` rebuilds `apps/web/public/daily-verses.json`, the Verse of the Day's automatic list, from the committed topic data and BSB text, so run it after `npm run topic-data`; see [Verse of the Day](../ARCHITECTURE.md#verse-of-the-day).
- `npm run word-data` rebuilds `apps/web/public/word-data` from a pinned commit of STEPBible's data; see [Original Languages](../ARCHITECTURE.md#original-languages).
- `npm run icons` rebuilds the icon PNGs in `apps/web/public` from `favicon.svg`.

## Environment Files

The files live in `apps/web`, since only the web app reads `VITE_` variables. There is one file per Vite mode and no bare `.env`, since Vite loads that in every mode and could point `npm run dev` and the E2E tests at real Firebase. Vite does not layer modes, so each file holds a complete config.

| File | Committed | Used for |
| --- | --- | --- |
| `.env.development` | Yes | The emulators (`demo-bible-center`): `npm run dev`, the seed, and the E2E tests. Vite's default mode. |
| `.env.staging` | Yes | Staging (`vs-bible-center-dev`): `npm run dev:staging` and staging deploys. Firebase web config is compiled into the public site, so it is not secret. |
| `.env.production` | Yes | Production (`vs-bible-center-prod`): production deploys, and `npm run build`, which CI runs as a bundle check. |
| `.env.example` | Yes | Template for a new env file. |
| `.env.<mode>.local` | No | Personal, machine-specific overrides, such as the App Check debug token in `.env.staging.local`. |

Never put real secrets in `VITE_` variables, as they end up in the bundle. The project uses Firestore's `(default)` database because it has its own Firebase project, so there is no `VITE_FIREBASE_DATABASE_ID`.

## Testing

Before opening a pull request, run `npm run check`, `npm run type-check`, `npm run build`, `npm run test:unit`, `npm run test:emulator`, and `npm run test:e2e`.

| Command | Runs | Where |
| --- | --- | --- |
| `npm run test:unit` (`npx vp test watch` to watch) | Unit tests in jsdom (web) or Node (others) | `apps/web/tests`, `packages/core/tests`, `tests/scripts` |
| `npm run test:emulator` | Firestore and Cloud Storage security rules, and the Cloud Functions' and data migrations' code through the Admin SDK, against the Auth, Firestore and Storage emulators | `tests/rules`, `tests/functions`, `tests/migrations` |
| `npm run test:e2e` | Playwright against the dev server and emulators, configured by `apps/web/playwright.config.ts` | `apps/web/e2e` |

GitHub Actions runs the same checks on every pull request (`.github/workflows/ci.yml`). The `checks` job runs formatting and lint, type-check, build and unit tests. The `emulator-tests` job installs Java for the Firestore emulator, caches the emulator downloads, and runs the rules and E2E tests. When it fails, the Playwright HTML report, with traces from retried tests, is attached to the run as the `playwright-report` artifact. Pushes to `main` are not tested again; `.github/workflows/release.yml` releases them to staging and production. See [Releasing](DEPLOYMENT.md#releasing).

**Keep copyrighted text out of tests.** Fixtures must use public-domain translations or invented text. See [Copyrighted Text](../ARCHITECTURE.md#copyrighted-text).

## Linting and Formatting

Oxlint lints, with type-aware rules and the React hooks rules, and Oxfmt formats everything except Markdown and generated files. Both come with Vite+ and are configured in `vite.config.ts`. Run `npm run check` (formatting, lint and types, as CI does), `npm run lint`, `npm run lint:fix` or `npm run fmt`. Other conventions are in [CLAUDE.md](../CLAUDE.md#code-style).

## Known Quirks

- **E2E tests never reuse a running dev server.** They start their own on port 5174 in development mode, so they always use the emulators, even with `npm run dev:staging` running. Reusing a staging server once made them create real accounts in staging.
- **Deleting a Google account in the Auth emulator can break its sign-in popup.** In firebase-tools 15.35.0, choosing "Add new account" for an email that already exists gives that account a second Google id. Once the account is deleted, the extra id still points at it, and every later popup fails with "Internal state invariant broken". Pick existing accounts under "Choose an account" instead, as the E2E helper does, or restart the emulators to clear it.
- **The Auth emulator has no authenticator apps (TOTP).** It offers only SMS as a second step, which the rules accept too, so E2E tests give reviewer and admin accounts an SMS second factor (`enrollSmsSecondFactor`) and sign them in through `apps/web/e2e/support/browserSignIn.ts`, a test-only module the dev server serves to the page. The authenticator-app screens are covered by unit tests instead. To act as staff by hand locally, add the same SMS second factor in the Emulator UI, or use the hosted project.
- **A function's first call in the emulator is slow.** The Functions emulator starts a new Node worker for each function's first call, which can take over 5 seconds, Playwright's default wait, while the whole E2E suite runs at once. Assertions that wait on a Cloud Function's result pass `FUNCTION_RESULT_TIMEOUT_MS` from `apps/web/e2e/support/functions.ts`, so do the same in new tests that call one.
- **"Refused to…" or "violates the following Content Security Policy directive" in the console** means the page used an outside address the policy does not list, and the hosted site would block it too. See [Content Security Policy](../ARCHITECTURE.md#content-security-policy). Browser extensions can cause these messages as well.
- **Firestore indexes are not checked locally.** The emulators answer any query, including ones the hosted project rejects for lack of a composite index. When adding a query that filters on one field and orders by another, or orders by more than one, add its index to `firestore.indexes.json` and deploy it with `npm run deploy:staging -- --only firestore`, and to production with the next release.
- **Deploy hooks in `firebase.json` must not need forward slashes.** On Windows, the Firebase CLI runs them through `cross-env`, which turns every `/` into `\`. File paths survive that, but a workspace name such as `@bible-center/functions` does not, so hooks call root scripts such as `build:functions` instead.
- **npm audit:** `npm audit` is clean. Two `overrides` in `package.json` keep it that way: a newer `@grpc/grpc-js` under the Firestore SDK, and `glob` 14 in place of the vulnerable `glob` 10 that `archiver-utils` and `exegesis` (both under `firebase-tools`) ask for. Remove each once those packages ask for a patched version themselves.
- **Install scripts:** npm does not run dependencies' install scripts unless approved. The test suites and build pass without them.
- **Vite+:** the npm scripts use the local copy, so a global `vp` is optional. `vite` is an alias for `@voidzero-dev/vite-plus-core`, in both `devDependencies` and `overrides`: to upgrade, change `vite-plus` and both aliases together, to the core version that `vite-plus` depends on.
- **TypeScript:** `npm run check` type-checks with Vite+'s checker, a beta port of TypeScript 7, and `npm run type-check` with the installed TypeScript 6.0, which also builds the Cloud Functions. `type-check` is the authority if they differ.
- **Workspace packages:** `packages/core` exports TypeScript source and has no build step, so Vite compiles it as part of the app. Its `tsconfig` has no project reference from `apps/web`, because `tsc --build` rejects references to projects that use `noEmit`.
