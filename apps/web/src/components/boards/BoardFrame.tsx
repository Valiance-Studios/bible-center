import type {ReactNode} from 'react';

import {Link} from 'react-router';
import {BOARDS_PATH} from './boardPaths';
import classes from './Board.module.scss';

const BackIcon = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 18l-6-6 6-6" />
  </svg>
);

/** The way back to the Boards page, at the start of a board's bar. */
export function BackLink({isPhone = false}: {isPhone?: boolean}) {
  return (
    <Link
      className={isPhone ? classes.phoneBack : classes.back}
      to={BOARDS_PATH}
      aria-label={isPhone ? 'Back to boards' : 'Back to all boards'}
    >
      {BackIcon}
      {!isPhone && <span>Boards</span>}
    </Link>
  );
}

/** The page around a board that could not be shown, with a way back to the boards. */
export function BoardMessage({children}: {children: ReactNode}) {
  return (
    <div className={classes.page}>
      <header className={classes.bar}>
        <BackLink />
      </header>
      <main className={classes.message}>{children}</main>
    </div>
  );
}
