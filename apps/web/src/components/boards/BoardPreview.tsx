import type {PreviewBlock} from './previewBlocks';

import {useQuery} from '@tanstack/react-query';
import {listPreviewItems} from '@/firebase/boardItems';
import {previewBlocks} from './previewBlocks';
import {tintClass} from './tints';
import classes from './BoardPreview.module.scss';

interface BoardPreviewProps {
  boardId: string;
  itemCount: number;
  /** Sizes the picture where it is shown, such as a card's top or a small one in a list. */
  className?: string;
}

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

/**
 * A small picture of a board: its dotted paper with a few of its items drawn as blocks, read as it is shown. Without
 * them it is blank paper.
 */
export function BoardPreview({boardId, itemCount, className = ''}: BoardPreviewProps) {
  const preview = useQuery({
    queryKey: ['boardPreview', boardId],
    queryFn: () => listPreviewItems(boardId),
    enabled: itemCount > 0,
    staleTime: 0,
  });
  const blocks = itemCount > 0 ? previewBlocks(preview.data ?? []) : [];

  return (
    <div className={[classes.preview, className].join(' ')} aria-hidden="true">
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
  );
}
