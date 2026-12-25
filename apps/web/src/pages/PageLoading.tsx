import {Loader} from '@mantine/core';
import classes from './PageStatus.module.scss';

/** Shown in place of a page while its file loads. */
export function PageLoading() {
  return (
    <main className={classes.content}>
      <Loader aria-label="Loading" />
    </main>
  );
}
