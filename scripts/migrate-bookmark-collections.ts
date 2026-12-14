/**
 * Puts bookmarks saved before collections into each user's default collection, "Bookmarks"; see
 * `bookmark-collections-migration.ts`. Safe to run more than once: it only changes bookmarks with no collection.
 *
 * Usage, with Google Cloud credentials for the project (gcloud auth application-default login):
 *   node scripts/migrate-bookmark-collections.ts --project vs-bible-center-dev            (dry run)
 *   node scripts/migrate-bookmark-collections.ts --project vs-bible-center-dev --write
 */
import {parseArgs} from 'node:util';
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {addBookmarkCollections} from './bookmark-collections-migration.ts';
import {HOSTED_PROJECTS} from './environments.ts';

/** The projects this may change. */
const PROJECTS = new Set(HOSTED_PROJECTS.keys());
const {values} = parseArgs({options: {project: {type: 'string'}, write: {type: 'boolean', default: false}}});

if (!values.project || !PROJECTS.has(values.project)) {
  console.error(
    `Usage: node scripts/migrate-bookmark-collections.ts --project <${[...PROJECTS].join(' | ')}> [--write]`,
  );
  process.exit(1);
}

initializeApp({credential: applicationDefault(), projectId: values.project});

const {found, updated, skipped, collectionsCreated} = await addBookmarkCollections(getFirestore(), values.write);

if (!values.write) {
  console.log(`${found} bookmarks in ${values.project} have no collection. Dry run: pass --write to move them.`);
  process.exit(0);
}

console.log(
  `Put ${updated} of ${found} bookmarks in ${values.project} in Bookmarks, making ${collectionsCreated} of those collections.`,
);

if (skipped > 0) {
  console.log(`${skipped} changed while this ran and were left as they are. Run it again to check them.`);
}

if (updated + skipped < found) {
  console.error('Some could not be written. Run it again to retry them.');
  process.exit(1);
}
