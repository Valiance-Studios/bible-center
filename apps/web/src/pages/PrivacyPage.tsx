import {Link} from 'react-router';
import {POLICY_LAST_UPDATED} from '@/components/privacy/policyChange';
import {SUPPORT_EMAIL} from '@/components/SupportContact';
import classes from './PrivacyPage.module.scss';

/** The minimum age to create an account, as the register screen says too. */
export const MINIMUM_AGE = 13;

/** What Bible Center keeps about people, why, who sees it, and how to delete it. See `policyChange.ts` when changing it. */
export function PrivacyPage() {
  return (
    <main className={classes.content}>
      <title>Privacy policy | Bible Center</title>
      <h1 className={classes.title}>Privacy policy</h1>
      <p className={classes.updated}>{`Last updated ${POLICY_LAST_UPDATED}`}</p>
      <p className={classes.summary}>
        Reading and searching need no account, and nothing about them is stored except the last chapter you opened,
        which stays in your browser. With an account, Bible Center keeps only what it needs to save your verses and your
        part in topics. There are no ads, Bible Center does not track you, and nothing is sold. Videos on boards come
        from other services, described below.
      </p>

      <h2>What is kept, and why</h2>
      <ul>
        <li>
          <strong>Your account:</strong>
          {
            ' your email address and name, how you sign in, and when you joined. Passwords are stored by Firebase as a one-way hash; Bible Center never sees them.'
          }
        </li>
        <li>
          <strong>Your verses:</strong>
          {' your highlights, bookmarks and notes, and your memory list with when you last practiced each verse.'}
        </li>
        <li>
          <strong>Your boards:</strong>
          {
            ' their titles and what you put on them: photos with their descriptions and captions, links to videos, notes, verses, links between boards, and tags. Before a photo is uploaded, details hidden in its file, such as where it was taken, are removed.'
          }
        </li>
        <li>
          <strong>Your settings:</strong>
          {
            ' the translation you read in, whether you hid the sample board, and the last change to this policy you were shown, so they follow you between devices.'
          }
        </li>
        <li>
          <strong>Your part in topics:</strong>
          {
            " your upvotes, the verses you add, the topics you start and the reports you send, each with your account's id, and the times of your last report and topic, to limit how often they can be sent."
          }
        </li>
        <li>
          <strong>On your device:</strong>
          {' your translation, light or dark mode and the last chapter you opened, kept in your browser.'}
        </li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>Your highlights, bookmarks, notes, memory list, boards, settings and upvotes are private to you.</li>
        <li>Verses you add and topics you start are shown to everyone, without your name or email.</li>
        <li>
          Reports are read only by reviewers. Admins can see when an account joined, to deal with misuse, and can block
          an account.
        </li>
        <li>
          The people who run Bible Center can reach stored data through Google&apos;s console when they need to fix a
          problem.
        </li>
      </ul>

      <h2>Services Bible Center uses</h2>
      <p>
        {
          "Bible Center runs on Google Firebase, which hosts the site and stores the data above in the United States. Google's reCAPTCHA checks each visit to tell people from automated programs. If you sign in with Google, Google tells Bible Center your name and email. These services follow "
        }
        <a href="https://policies.google.com/privacy">Google&apos;s privacy policy</a>.
      </p>
      <p>
        {
          "Boards, including the sample board anyone can open, can show videos from YouTube, Vimeo and Facebook. A YouTube video's still image loads from YouTube as soon as its board is opened. Any other contact with these services starts only when you press Play. They then receive your IP address and details of your browser, and may use cookies, under their own privacy policies: "
        }
        <a href="https://policies.google.com/privacy">Google&apos;s</a>
        {' (for YouTube), '}
        <a href="https://vimeo.com/privacy">Vimeo&apos;s</a>
        {' and '}
        <a href="https://www.facebook.com/privacy/policy/">Meta&apos;s</a>
        {' (for Facebook).'}
      </p>

      <h2>Deleting your account</h2>
      <p>
        You can delete your account at any time from the account menu. That removes your account, your highlights,
        bookmarks, notes, memory list, boards and their photos, settings, upvotes and reports from Bible Center at once.
        Verses you added and topics you started stay for others, with nothing linking them to you.
      </p>
      <p>
        Anything you delete can remain in backups for a time, kept only to recover from a problem: up to 7 days for
        photos, and up to 14 weeks for everything else saved to your account.
      </p>

      <h2>Age</h2>
      <p>{`You must be ${MINIMUM_AGE} or older to create an account. If we learn that an account belongs to someone younger, we delete it.`}</p>

      <h2>Questions and changes</h2>
      <p>
        {'Write to '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        {
          ' with any question about your data. If this policy changes, the date at the top changes too, and a change that affects what is kept will be shown when you next sign in.'
        }
      </p>
      <p>
        <Link to="/">Back to the home page</Link>
      </p>
    </main>
  );
}
