/**
 * The Content Security Policy in firebase.json, which Hosting sends with every page, and the form of it the dev server
 * sends. Local runs and E2E tests then block what the hosted site would, so a new outside origin fails before a deploy.
 */
import {readFileSync} from 'node:fs';

const POLICY_HEADER = 'Content-Security-Policy';

interface FirebaseConfig {
  hosting: {headers: Array<{source: string; headers: Array<{key: string; value: string}>}>};
}

/** What only the dev server needs: Vite's inline script for hot reloading, and the emulators. */
const DEV_SOURCES: Readonly<Record<string, string>> = {
  'script-src': "'unsafe-inline'",
  'connect-src': 'http://127.0.0.1:*',
  'frame-src': 'http://127.0.0.1:*',
};

/** The policy Hosting sends with every page. */
export function hostedPolicy(): string {
  const config = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')) as FirebaseConfig;
  const everyPage = config.hosting.headers.find(({source}) => source === '**');
  const policy = everyPage?.headers.find(({key}) => key === POLICY_HEADER)?.value;

  if (!policy) {
    throw new Error(`firebase.json sends no ${POLICY_HEADER} header with every page.`);
  }

  return policy;
}

/** A policy's directives, each with the sources it allows. */
export function directivesOf(policy: string): Map<string, string[]> {
  return new Map(
    policy.split(';').map((directive) => {
      const [name = '', ...sources] = directive.trim().split(/\s+/);

      return [name, sources];
    }),
  );
}

/** The headers the dev server sends: the hosted policy, with what only local development needs. */
export function devPolicyHeaders(): Record<string, string> {
  const directives = [...directivesOf(hostedPolicy())].map(([name, sources]) =>
    [name, ...sources, ...(DEV_SOURCES[name] ? [DEV_SOURCES[name]] : [])].join(' '),
  );

  return {[POLICY_HEADER]: directives.join('; ')};
}
