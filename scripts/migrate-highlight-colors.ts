/**
 * Gives highlights saved before there was a choice of color the default one, yellow; see
 * `highlight-colors-migration.ts`. Safe to run more than once: it only changes highlights with no color.
 *
 * Usage, with Google Cloud credentials for the project (gcloud auth application-default login):
 *   node scripts/migrate-highlight-colors.ts --project vs-bible-center-dev            (dry run)
 *   node scripts/migrate-highlight-colors.ts --project vs-bible-center-dev --write
 */
import {parseArgs} from 'node:util';
import {applicationDefault, initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {HOSTED_PROJECTS} from './environments.ts';
import {addHighlightColors} from './highlight-colors-migration.ts';

/** The projects this may change. */
const PROJECTS = new Set(HOSTED_PROJECTS.keys());
const {values} = parseArgs({options: {project: {type: 'string'}, write: {type: 'boolean', default: false}}});

if (!values.project || !PROJECTS.has(values.project)) {
  console.error(`Usage: node scripts/migrate-highlight-colors.ts --project <${[...PROJECTS].join(' | ')}> [--write]`);
  process.exit(1);
}

initializeApp({credential: applicationDefault(), projectId: values.project});

const {found, updated, skipped} = await addHighlightColors(getFirestore(), values.write);

if (!values.write) {
  console.log(`${found} highlights in ${values.project} have no color. Dry run: pass --write to make them yellow.`);
  process.exit(0);
}

console.log(`Made ${updated} of ${found} highlights in ${values.project} yellow.`);

if (skipped > 0) {
  console.log(`${skipped} changed while this ran and were left as they are. Run it again to check them.`);
}

if (updated + skipped < found) {
  console.error('Some could not be written. Run it again to retry them.');
  process.exit(1);
}
