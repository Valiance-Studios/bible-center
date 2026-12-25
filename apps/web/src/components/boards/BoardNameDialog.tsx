import type {FormEvent} from 'react';
import type {BoardSummary} from '@/firebase/boards';

import {useState} from 'react';
import {BOARD_TEXT_LIMITS, isBoardTitle, normalizeBoardTitle, WRITE_LIMITS} from '@bible-center/core';
import {Alert, Button, Group, Modal, TextInput} from '@mantine/core';
import {limitOf} from '@/firebase/writeLimit';
import classes from './Boards.module.scss';

interface BoardNameDialogProps {
  /** The board to rename, or none to create one. */
  board?: BoardSummary;
  /** Whether the account already has as many boards as it can keep, so no more can be created. */
  isFull: boolean;
  /** Resolves once saved, which closes the dialog, or rejects to show an error. */
  onSave: (title: string) => Promise<unknown>;
  onClose: () => void;
}

/** Names a new board, or renames one. */
export function BoardNameDialog({board, isFull, onSave, onClose}: BoardNameDialogProps) {
  const [draft, setDraft] = useState(board?.title ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<'limit' | 'other' | null>(null);
  const title = normalizeBoardTitle(draft);
  const isRefused = !board && (isFull || error === 'limit');
  const canSave = isBoardTitle(title) && title !== board?.title && !isRefused;

  async function save(event: FormEvent) {
    event.preventDefault();

    if (!canSave) {
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await onSave(title);
      onClose();
    } catch (saveError) {
      setError(limitOf(saveError) ? 'limit' : 'other');
      setIsSaving(false);
    }
  }

  return (
    <Modal opened onClose={onClose} title={board ? `Rename ${board.title}` : 'New board'}>
      <form onSubmit={(event) => void save(event)}>
        <TextInput
          label="Title"
          size="md"
          maxLength={BOARD_TEXT_LIMITS.title}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          data-autofocus
        />
        {isRefused && (
          <p className={classes.limit} role="status">
            {`You have ${WRITE_LIMITS.boards} boards, the most one account can keep. Delete one you no longer need to start another.`}
          </p>
        )}
        {error === 'other' && (
          <Alert color="red" mt="md">
            {board ? 'The board could not be renamed.' : 'The board could not be created.'} Check your connection and
            try again.
          </Alert>
        )}
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" disabled={!canSave} loading={isSaving}>
            {board ? 'Save' : 'Create board'}
          </Button>
        </Group>
      </form>
    </Modal>
  );
}
