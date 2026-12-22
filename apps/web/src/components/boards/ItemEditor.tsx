import type {TranslationProvider} from '@/bible/translations';
import type {ChildContent, PlacedItem} from '@/firebase/boardItems';
import type {ChildKind} from './ContentForm';
import type {PreparedPhoto} from './photoFile';

import {BOARD_LIMITS} from '@bible-center/core';
import {ContentForm} from './ContentForm';
import {EditorModal} from './EditorModal';
import {ITEM_KIND_NAMES} from './itemWords';

const ADD_HEADINGS: Record<ChildKind, string> = {
  photo: 'Add a photo',
  video: 'Add a video',
  text: 'Add text',
  verse: 'Add a verse',
};

/** How the form for an item of a kind is headed: "Add a photo", or "Edit photo in Quiet waters". */
export function editorHeading(kind: ChildKind, isNew: boolean, carouselTitle?: string): string {
  const heading = isNew ? ADD_HEADINGS[kind] : `Edit ${ITEM_KIND_NAMES[kind].toLowerCase()}`;

  return carouselTitle === undefined ? heading : `${heading} ${isNew ? 'to' : 'in'} ${carouselTitle}`;
}

interface ItemEditorProps {
  boardId: string;
  kind: ChildKind;
  /** The item being edited; leave out to add one. */
  item?: PlacedItem & ChildContent;
  boardTags: readonly string[];
  translation: TranslationProvider;
  /** The size of the owner's photos, once read. */
  photoBytes: number | undefined;
  /** Resolves once saved, which closes the form, or rejects to say it could not be. */
  onSave: (content: ChildContent, tags: string[], photo?: PreparedPhoto) => Promise<unknown>;
  onClose: () => void;
}

/** The form that adds an item that is not a carousel to the board, or edits one and its tags. */
export function ItemEditor({kind, item, photoBytes, onSave, onClose, ...props}: ItemEditorProps) {
  const ownBytes = item?.kind === 'photo' ? item.bytes : 0;

  return (
    <EditorModal title={editorHeading(kind, !item)} onClose={onClose}>
      <ContentForm
        {...props}
        kind={kind}
        start={item && {id: item.id, content: item, tags: item.tags, isSaved: true}}
        photoRoom={photoBytes === undefined ? undefined : photoRoomLeft(photoBytes) + ownBytes}
        submitLabel={item ? 'Save' : 'Add to board'}
        cancelLabel="Cancel"
        onCancel={onClose}
        onSubmit={async (content, tags, photo) => {
          await onSave(content, tags, photo);
          onClose();
        }}
      />
    </EditorModal>
  );
}

/** How much more an account's photos can take, within the 1 GB it can keep. */
export function photoRoomLeft(photoBytes: number): number {
  return BOARD_LIMITS.photoBytes - photoBytes;
}
