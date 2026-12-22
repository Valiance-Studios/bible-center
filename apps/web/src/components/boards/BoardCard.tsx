import type {BoardSummary} from '@/firebase/boards';
import type {PreviewBlock} from './previewBlocks';

import {Link} from 'react-router';
import {useQuery} from '@tanstack/react-query';
import {ActionIcon, Menu} from '@mantine/core';
import {listPreviewItems} from '@/firebase/boardItems';
import {boardPath} from './boardPaths';
import {editedOn, itemCount} from './boardWords';
import {previewBlocks} from './previewBlocks';
import {tintClass} from './tints';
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

function blockClass(look: PreviewBlock['look']): string {
  switch (look) {
    case 'paper':
      return classes.paperBlock ?? '';
    case 'photo':
      return classes.photoBlock ?? '';
    case 'video':
      return classes.videoBlock ?? '';
    default:
      return tintClass(look);
  }
}

/** One board on the Boards page. The whole card opens it. */
export function BoardCard({board, now, onRename, onDelete}: BoardCardProps) {
  // A few items are read for the picture, as the card is shown. Without them it is blank paper.
  const preview = useQuery({
    queryKey: ['boardPreview', board.id],
    queryFn: () => listPreviewItems(board.id),
    enabled: board.itemCount > 0,
    staleTime: 0,
  });
  const blocks = board.itemCount > 0 ? previewBlocks(preview.data ?? []) : [];

  return (
    <article className={classes.card}>
      <div className={classes.cardPreview} aria-hidden="true">
        {blocks.map((block) => (
          <span
            key={block.id}
            className={[classes.block, blockClass(block.look)].join(' ')}
            style={{
              left: `${block.left}%`,
              top: `${block.top}%`,
              width: `${block.width}%`,
              height: `${block.height}%`,
            }}
          />
        ))}
      </div>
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
