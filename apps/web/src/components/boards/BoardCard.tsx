import type {BoardSummary} from '@/firebase/boards';

import {Link} from 'react-router';
import {ActionIcon, Menu} from '@mantine/core';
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

const MoreIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

/** One board on the Boards page. The whole card opens it. */
export function BoardCard({board, now, onRename, onDelete}: BoardCardProps) {
  return (
    <article className={classes.card}>
      <BoardPreview boardId={board.id} itemCount={board.itemCount} className={classes.cardPreview} />
      <div className={classes.cardBody}>
        <div className={classes.cardText}>
          <Link className={classes.cardTitle} to={boardPath(board.id)}>
            {board.title}
          </Link>
          <p className={classes.cardMeta}>
            {itemCount(board.itemCount)} · Edited {editedOn(board.updatedAt, now)}
          </p>
        </div>
        {onRename && onDelete && (
          <Menu position="bottom-end" width={200}>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                size={44}
                className={classes.cardActions}
                aria-label={`Actions for ${board.title}`}
              >
                {MoreIcon}
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item className={classes.option} onClick={onRename}>
                Rename
              </Menu.Item>
              <Menu.Item className={classes.danger} onClick={onDelete}>
                Delete board
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        )}
      </div>
    </article>
  );
}
