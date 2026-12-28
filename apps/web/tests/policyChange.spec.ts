import {describe, expect, it} from 'vite-plus/test';
import {POLICY_CHANGE, POLICY_LAST_UPDATED, shouldTell} from '@/components/privacy/policyChange';

const CHANGE = {id: '2026-12-28', joinedBefore: new Date('2026-12-31T00:00:00Z'), summary: 'It changed.'};
const BEFORE = new Date('2026-12-01T00:00:00Z');

describe('the privacy policy notice', () => {
  it('is for those who joined before the change, until they have seen it', () => {
    expect(shouldTell({createdAt: BEFORE}, CHANGE)).toBe(true);
    expect(shouldTell({createdAt: BEFORE, policyChangeSeen: '2026-12-28'}, CHANGE)).toBe(false);
    expect(shouldTell({createdAt: new Date('2027-01-02T00:00:00Z')}, CHANGE)).toBe(false);
  });

  it('is shown again for a later change', () => {
    expect(shouldTell({createdAt: BEFORE, policyChangeSeen: '2026-11-16'}, CHANGE)).toBe(true);
  });

  it('is shown when the joining date was never recorded', () => {
    expect(shouldTell({}, CHANGE)).toBe(true);
    expect(shouldTell(null, CHANGE)).toBe(true);
  });

  it('names a change no later than the date the policy shows, with an id the rules accept', () => {
    expect(POLICY_CHANGE.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(new Date(`${POLICY_CHANGE.id}T00:00:00Z`).getTime()).toBeLessThanOrEqual(
      new Date(`${POLICY_LAST_UPDATED} UTC`).getTime(),
    );
  });
});
