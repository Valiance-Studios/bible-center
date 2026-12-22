import type {BoardSummary} from '@/firebase/boards';

import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Alert, Button, Group, Modal, Text} from '@mantine/core';
import {countPhotos} from '@/firebase/boards';
import {whatDeletingTakes} from './boardWords';

interface DeleteBoardDialogProps {
  board: BoardSummary;
  /** Resolves once deleted, which closes the dialog, or rejects to show an error. */
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}

/** Asks before deleting a board, saying how many items and photos go with it. */
export function DeleteBoardDialog({board, onConfirm, onClose}: DeleteBoardDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasError, setHasError] = useState(false);
  // An empty board has no photos to count. If counting fails, the question still names the items.
  const photos = useQuery({
    queryKey: ['boardPhotos', board.id],
    queryFn: () => countPhotos(board.id),
    enabled: board.itemCount > 0,
    staleTime: 0,
  });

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
    <Modal opened onClose={onClose} title={`Delete ${board.title}?`}>
      <Text mb="sm">{whatDeletingTakes(board.itemCount, photos.data ?? 0)}</Text>
      <Text>This cannot be undone.</Text>
      {hasError && (
        <Alert color="red" mt="md">
          The board could not be deleted. Check your connection and try again.
        </Alert>
      )}
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose} disabled={isDeleting} data-autofocus>
          Cancel
        </Button>
        <Button color="red" onClick={() => void confirm()} loading={isDeleting}>
          Delete board
        </Button>
      </Group>
    </Modal>
  );
}
