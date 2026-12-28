import type {BoardSummary} from '@/firebase/boards';

import {Menu} from '@mantine/core';
import {BoardCardLayout} from './BoardCardLayout';
import {boardPath} from './boardPaths';
import {BoardPreview} from './BoardPreview';
import {editedOn, itemCount} from './boardWords';
import classes from './Boards.module.scss';

interface BoardCardProps {
  board: BoardSummary;
  now: Date;
  /** Leave out both for an account that cannot change its boards. */
  onRename?: () => void;
  onDelete?: () => void;
}

/** One of the user's boards on the Boards page. */
export function BoardCard({board, now, onRename, onDelete}: BoardCardProps) {
  return (
    <BoardCardLayout
      title={board.title}
      to={boardPath(board.id)}
      preview={<BoardPreview boardId={board.id} itemCount={board.itemCount} className={classes.cardPreview} />}
      meta={`${itemCount(board.itemCount)} · Edited ${editedOn(board.updatedAt, now)}`}
      actionsLabel={`Actions for ${board.title}`}
      actions={
        onRename &&
        onDelete && (
          <>
            <Menu.Item className={classes.option} onClick={onRename}>
              Rename
            </Menu.Item>
            <Menu.Item className={classes.danger} onClick={onDelete}>
              Delete board
            </Menu.Item>
          </>
        )
      }
    />
  );
}
