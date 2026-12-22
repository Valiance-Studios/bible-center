import type {PlacedItem, SlotItem} from '@/firebase/boardItems';

import {useState} from 'react';
import {Alert, Button, Group, Modal, Text} from '@mantine/core';
import {ITEM_KIND_NAMES, whatDeletingTakes} from './itemWords';

interface DeleteItemDialogProps {
  item: PlacedItem;
  /** A carousel's items, which go with it. */
  carouselItems: readonly SlotItem[];
  /** Resolves once deleted, which closes the dialog, or rejects to show an error. */
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

/** Asks before taking an item off the board. */
export function DeleteItemDialog({item, carouselItems, onConfirm, onClose}: DeleteItemDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasError, setHasError] = useState(false);

  async function confirm() {
    setIsDeleting(true);
    setHasError(false);

    try {
      await onConfirm();
      onClose();
    } catch {
      setHasError(true);
      setIsDeleting(false);
    }
  }

  return (
    <Modal opened onClose={onClose} title={`Delete this ${ITEM_KIND_NAMES[item.kind].toLowerCase()}?`}>
      <Text>{whatDeletingTakes(item, carouselItems)} This cannot be undone.</Text>
      {hasError && (
        <Alert color="red" mt="md">
          It could not be deleted. Check your connection and try again.
        </Alert>
      )}
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose} disabled={isDeleting} data-autofocus>
          Cancel
        </Button>
        <Button color="red" onClick={() => void confirm()} loading={isDeleting}>
          Delete
        </Button>
      </Group>
    </Modal>
  );
}
