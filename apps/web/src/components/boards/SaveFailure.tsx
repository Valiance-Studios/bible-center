import {Link} from 'react-router';
import {Alert} from '@mantine/core';
import {SupportContact} from '@/components/SupportContact';
import {boardLimitOf} from '@/firebase/boardItems';
import {wasRefusedForBlock} from '@/stores/auth';
import {BOARDS_PATH} from './boardPaths';
import classes from './Board.module.scss';

/** Why an item could not be saved. */
export type SaveFailureKind = 'blocked' | 'items' | 'photoBytes' | 'error';

export async function saveFailureOf(error: unknown): Promise<SaveFailureKind> {
  if (await wasRefusedForBlock(error)) {
    return 'blocked';
  }

  return boardLimitOf(error) ?? 'error';
}

/** At the limit of items on one board, as the Add item menu and the forms say it. */
export function ItemsFullText() {
  return (
    <>
      This board has 500 items, the most one board can hold. Delete some, or start{' '}
      <Link className={classes.limitLink} to={BOARDS_PATH}>
        another board
      </Link>
      .
    </>
  );
}

export const PHOTOS_FULL_TEXT =
  'Your photos take up 1 GB, the most one account can keep. Delete some photos from your boards to add more. You can still add videos, text and verses.';

/** What a form says when its item could not be saved. */
export function SaveFailure({kind}: {kind: SaveFailureKind}) {
  return (
    <Alert color="red" role="alert">
      {kind === 'blocked' && (
        <>
          Your account has been blocked, so this could not be saved.
          <SupportContact />
        </>
      )}
      {kind === 'items' && <ItemsFullText />}
      {kind === 'photoBytes' && PHOTOS_FULL_TEXT}
      {kind === 'error' && 'It could not be saved. Check your connection and try again.'}
    </Alert>
  );
}
