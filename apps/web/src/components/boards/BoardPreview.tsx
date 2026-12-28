import type {PlacedItem} from '@/firebase/boardItems';
import type {PreviewBlock} from './previewBlocks';

import {useQuery} from '@tanstack/react-query';
import {previewBlocks} from './previewBlocks';
import {tintClass} from './tints';
import classes from './BoardPreview.module.scss';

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

interface ItemsPreviewProps {
  items: readonly PlacedItem[];
  /** Sizes the picture where it is shown, such as a card's top or a small one in a list. */
  className?: string;
  /** Its shape, width over height, if not a card's. */
  ratio?: number;
}

/** A small picture of a board: its dotted paper with these items drawn as blocks. Without any it is blank paper. */
export function ItemsPreview({items, className = '', ratio}: ItemsPreviewProps) {
  return (
    <div className={[classes.preview, className].join(' ')} aria-hidden="true">
      {previewBlocks(items, ratio).map((block) => (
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

const NO_ITEMS: PlacedItem[] = [];

interface BoardPreviewProps {
  boardId: string;
  itemCount: number;
  className?: string;
}

/** The picture of one of the user's boards, with a few of its items, read as it is shown. */
export function BoardPreview({boardId, itemCount, className}: BoardPreviewProps) {
  const preview = useQuery({
    queryKey: ['boardPreview', boardId],
    // Loaded on first use, as the sample boards share this module and need no Firebase.
    queryFn: async () => (await import('@/firebase/boardItems')).listPreviewItems(boardId),
    enabled: itemCount > 0,
    staleTime: 0,
  });

  return <ItemsPreview items={itemCount > 0 ? (preview.data ?? NO_ITEMS) : NO_ITEMS} className={className} />;
}
