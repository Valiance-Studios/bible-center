import type {CollectionSummary} from '@/firebase/collections';

import {useState} from 'react';
import {Alert, Button, Group, Modal, Text} from '@mantine/core';
import {bookmarkCount} from '@/components/collections/collectionNames';

interface DeleteCollectionDialogProps {
  collection: CollectionSummary;
  /** Resolves once deleted, which closes the dialog, or rejects to show an error. */
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

/** Asks before deleting a collection, saying how many bookmarks go with it. */
export function DeleteCollectionDialog({collection, onConfirm, onClose}: DeleteCollectionDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasError, setHasError] = useState(false);
  const count = collection.bookmarkCount;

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
    <Modal opened onClose={onClose} title={`Delete ${collection.name}?`}>
      <Text mb="sm">
        {count > 0
          ? `This deletes the collection and the ${bookmarkCount(count)} in it. Verses you also saved to other collections stay in those.`
          : 'This collection has no bookmarks.'}
      </Text>
      <Text>This cannot be undone.</Text>
      {hasError && (
        <Alert color="red" mt="md">
          The collection could not be deleted. Check your connection and try again.
        </Alert>
      )}
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose} disabled={isDeleting} data-autofocus>
          Cancel
        </Button>
        <Button color="red" onClick={() => void confirm()} loading={isDeleting}>
          Delete collection
        </Button>
      </Group>
    </Modal>
  );
}
