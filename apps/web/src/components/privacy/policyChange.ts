import type {UserSettings} from '@/firebase/settings';

/** When the privacy policy last changed, as the policy shows it. Change it with any change to its text. */
export const POLICY_LAST_UPDATED = 'December 28, 2026';

export interface PolicyChange {
  /** The day of the change, saved on the record of each user who has seen its notice. */
  id: string;
  /** Accounts first seen before this are told. A little after the release, so nobody who joined just before is missed. */
  joinedBefore: Date;
  /** What changed, in a sentence. */
  summary: string;
}

/**
 * The last change to what the policy says is kept, which the policy promises to show at the next sign-in. Replace all
 * of it for the next such change. A change to the wording alone needs only `POLICY_LAST_UPDATED`.
 */
export const POLICY_CHANGE: PolicyChange = {
  id: '2026-12-28',
  joinedBefore: new Date('2026-12-31T00:00:00Z'),
  summary:
    'It now covers boards and the photos on them, videos from other services, and how long backups keep what you delete.',
};

/**
 * Whether to tell a user of a change: they joined before it and have not seen its notice. A record without a joining
 * date is from before those were kept.
 */
export function shouldTell(settings: UserSettings | null, change: PolicyChange): boolean {
  return settings?.policyChangeSeen !== change.id && (!settings?.createdAt || settings.createdAt < change.joinedBefore);
}
