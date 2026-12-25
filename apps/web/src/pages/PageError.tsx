import {useEffect, useState} from 'react';
import {useRouteError} from 'react-router';
import {Alert, Button} from '@mantine/core';
import {PageLoading} from './PageLoading';
import {claimReload, PageLoadError} from './pageReload';
import classes from './PageStatus.module.scss';

/**
 * Shown in place of a page that could not be loaded or failed while showing. A page usually fails to load because a
 * release replaced its files while this tab was open, so the first failure reloads the tab, which gets the new ones.
 */
export function PageError() {
  const error = useRouteError();
  const [isReloading] = useState(() => error instanceof PageLoadError && claimReload());

  useEffect(() => {
    if (isReloading) {
      window.location.reload();
    }
  }, [isReloading]);

  if (isReloading) {
    return <PageLoading />;
  }

  return (
    <main className={classes.content}>
      <Alert color="red" title="Could not show this page">
        <p className={classes.text}>Check your connection and try again.</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </Alert>
    </main>
  );
}
