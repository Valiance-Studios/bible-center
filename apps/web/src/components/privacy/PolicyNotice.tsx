import {Link} from 'react-router';
import {Button} from '@mantine/core';
import {useAuthStore} from '@/stores/auth';
import {POLICY_CHANGE} from './policyChange';
import {usePolicyNotice} from './usePolicyNotice';
import classes from './PolicyNotice.module.scss';

function NoticeFor({uid, isBlocked}: {uid: string; isBlocked: boolean}) {
  const {isDue, dismiss} = usePolicyNotice(uid, isBlocked);

  if (!isDue) {
    return null;
  }

  return (
    <section className={classes.notice} aria-label="Privacy policy change">
      <p className={classes.text}>
        <strong>Our privacy policy has changed.</strong> {POLICY_CHANGE.summary}
      </p>
      <div className={classes.actions}>
        <Link className={classes.link} to="/privacy">
          Read the policy
        </Link>
        <Button className={classes.button} variant="default" onClick={dismiss}>
          Got it
        </Button>
      </div>
    </section>
  );
}

/** Tells someone who joined before the privacy policy last changed what is new in it, until they press "Got it". */
export function PolicyNotice() {
  const {status, user, isBlocked} = useAuthStore();

  return status === 'allowed' && user ? <NoticeFor uid={user.uid} isBlocked={isBlocked} /> : null;
}
