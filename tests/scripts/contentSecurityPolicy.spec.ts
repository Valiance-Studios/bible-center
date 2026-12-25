import {fileURLToPath} from 'node:url';
import {loadEnv} from 'vite-plus';
import {describe, expect, it} from 'vite-plus/test';
import {devPolicyHeaders, directivesOf, hostedPolicy} from '../../scripts/content-security-policy';
import {HOSTED_PROJECTS} from '../../scripts/environments';

const WEB_APP_DIR = fileURLToPath(new URL('../../apps/web', import.meta.url));

describe('hostedPolicy', () => {
  const directives = directivesOf(hostedPolicy());

  it.each([...HOSTED_PROJECTS])('allows the sign-in frame and Cloud Functions of %s', (projectId, mode) => {
    const {VITE_FIREBASE_AUTH_DOMAIN: authDomain} = loadEnv(mode, WEB_APP_DIR, 'VITE_');

    expect(directives.get('frame-src')).toContain(`https://${authDomain}`);
    expect(directives.get('connect-src')).toContain(`https://us-central1-${projectId}.cloudfunctions.net`);
  });

  it('allows no inline or evaluated scripts, and nothing local', () => {
    expect(directives.get('script-src')).not.toContain("'unsafe-inline'");
    expect(directives.get('script-src')).not.toContain("'unsafe-eval'");
    expect(hostedPolicy()).not.toMatch(/127\.0\.0\.1|localhost/);
  });

  it('allows no whole scheme or any host where scripts, requests or frames come from', () => {
    for (const name of ['default-src', 'script-src', 'connect-src', 'frame-src']) {
      expect(directives.get(name)?.filter((source) => /^(\*|https?:|data:|blob:)$/.test(source))).toEqual([]);
    }
  });
});

describe('devPolicyHeaders', () => {
  it('only adds to the hosted policy', () => {
    const dev = directivesOf(devPolicyHeaders()['Content-Security-Policy'] ?? '');

    for (const [name, sources] of directivesOf(hostedPolicy())) {
      expect(dev.get(name)?.slice(0, sources.length)).toEqual(sources);
    }

    expect(dev.get('connect-src')).toContain('http://127.0.0.1:*');
  });
});
